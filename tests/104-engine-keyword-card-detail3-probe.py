#!/usr/bin/env python3
"""M157 read-only second-level card inspection for PaulGo and Flickr."""
import asyncio,json,os,re
from datetime import datetime,timezone
from pathlib import Path
from urllib.parse import parse_qs,urlsplit,urlunsplit
from playwright.async_api import async_playwright

TARGETS=Path(os.environ.get("JING_SOU_CARD_DETAIL3_TARGETS","/tmp/jingsou-card-detail3-targets.json"))
OUTPUT=Path(os.environ.get("JING_SOU_CARD_DETAIL3_OUTPUT","/tmp/jingsou-card-detail3.json"))
QUERY="landscape architecture"
EXPECTED={
 "paulgo":("paulgo.io","/search",{"q":[QUERY]},[".result",".result-default",".category-general",".result_inner",".thumbnail_link",".url_header"]),
 "flickr":("www.flickr.com","/search/",{"text":[QUERY]},[".photo-list-photo-view",".photo-list-photo-container",".view",".main"])
}
IGNORED={"facebook.com","www.facebook.com","x.com","twitter.com","instagram.com","www.youtube.com","youtube.com","play.google.com","itunes.apple.com","apps.apple.com"}

def safe_path(value):
 try:
  p=urlsplit(value)
  if p.scheme not in ("http","https") or not p.netloc or p.username or p.password:return ""
  return urlunsplit((p.scheme,p.netloc,p.path,"",""))
 except Exception:return ""

def valid_targets(payload):
 if not isinstance(payload,dict) or set(payload)!={"schema","queryLabel","targets"} or payload.get("schema")!=1 or payload.get("queryLabel")!="neutral-english-keyword":return False
 rows=payload.get("targets")
 if not isinstance(rows,list) or len(rows)!=2 or {x.get("id") for x in rows if isinstance(x,dict)}!=set(EXPECTED):return False
 seen=set()
 for row in rows:
  try:
   if not isinstance(row,dict) or set(row)!={"id","name","url","origin","path","selectors"} or not isinstance(row["name"],str) or not row["name"]:return False
   host,path,query,selectors=EXPECTED[row["id"]];u=urlsplit(row["url"])
   if row["id"] in seen or u.scheme!="https" or u.netloc!=host or u.path!=path or u.username or u.password or u.port or u.fragment:return False
   if row["origin"]!="https://"+host or row["path"]!=path or row["selectors"]!=selectors or parse_qs(u.query,keep_blank_values=True)!=query:return False
   seen.add(row["id"])
  except (KeyError,TypeError,ValueError):return False
 return seen==set(EXPECTED)

def allowed_request(engine_id,method,value):
 try:
  u=urlsplit(value);host=EXPECTED[engine_id][0]
  return method=="GET" and u.scheme=="https" and u.netloc==host and not u.username and not u.password and not u.port
 except (KeyError,TypeError,ValueError):return False

def _host(path):
 try:return (urlsplit(path).hostname or "").lower()
 except Exception:return ""

def _is_real_image(engine_id,image):
 path=str(image.get("path") or "").lower()
 host=_host(path)
 if not path or any(x in path for x in ("/favicon","/logo","/brand","/avatar","/icon.")) or path.endswith(".svg"):return False
 if engine_id=="flickr":
  return host=="live.staticflickr.com" and bool(re.search(r"\.(?:jpg|jpeg|png|webp)$",urlsplit(path).path,re.I))
 width=max(int(image.get("width") or 0),int(image.get("naturalWidth") or 0))
 height=max(int(image.get("height") or 0),int(image.get("naturalHeight") or 0))
 if engine_id=="paulgo":
  # PaulGo serves thumbnails through its own /image proxy; measured image
  # dimensions, not host inequality, distinguish it from a favicon/logo.
  return bool(host) and (width>=40 or height>=40 or bool(image.get("alt")))
 return False

def classify_sample(engine_id,sample):
 if not isinstance(sample,dict):return None
 images=[x for x in sample.get("imageRecords",[]) if _is_real_image(engine_id,x)]
 links=[str(x) for x in sample.get("sourceLinkPaths",[]) if isinstance(x,str) and x]
 if engine_id=="paulgo":
  if int(sample.get("textLength") or 0)<40:return None
  source=[x for x in links if _host(x) not in ("","paulgo.io") and _host(x) not in IGNORED]
  if images and source:
   return {"engineId":engine_id,"kind":"general-web-result-thumbnail","siteAdapterEligible":False,"previewPaths":[x["path"] for x in images[:3]],"sourcePagePaths":source[:4],"evidence":"ordinary web result card contains PaulGo image proxy and external publisher link; not an image-category result"}
 if engine_id=="flickr":
  photo_links=[x for x in links if _host(x)=="www.flickr.com" and (re.search(r"/photos/[^/]+/\d+",urlsplit(x).path) or urlsplit(x).path=="/photo.gne")]
  photo_id=str(sample.get("photoId") or "")
  if not photo_id:
   for value in photo_links:
    match=re.search(r"/photos/[^/]+/(\d+)",urlsplit(value).path)
    if match:photo_id=match.group(1);break
  if images and photo_links and photo_id:
   return {"engineId":engine_id,"kind":"photo-detail-bound-tile","siteAdapterEligible":False,"previewPaths":[x["path"] for x in images[:3]],"sourcePagePaths":photo_links[:3],"photoId":photo_id,"evidence":"Flickr photo preview binds to its own detail route"}
 return None

def unresolved_flickr_tile(sample):
 if not isinstance(sample,dict):return None
 images=[x for x in sample.get("imageRecords",[]) if _is_real_image("flickr",x)]
 links=[str(x) for x in sample.get("sourceLinkPaths",[]) if isinstance(x,str) and x]
 photo_links=[x for x in links if _host(x)=="www.flickr.com" and (re.search(r"/photos/[^/]+/\d+",urlsplit(x).path) or urlsplit(x).path=="/photo.gne")]
 if images and not photo_links:
  return {"previewPaths":[x["path"] for x in images[:3]],"photoId":str(sample.get("photoId") or ""),"evidence":"visible Flickr photo tile has a static preview but no attributable photo-detail link"}
 return None

def classify_status(status,path,dom):
 p=urlsplit(path or "").path or "/"
 if status in (401,403,407,429) or dom.get("challengeSignal") or "/blocked" in p.lower():return "ACCESS_BLOCKED"
 if not isinstance(status,int) or status<200 or status>=400:return "HTTP_ERROR"
 if dom.get("structuralCandidateCount"):return "STRUCTURAL_CANDIDATES_UNVERIFIED"
 if p=="/" or int(dom.get("bodyTextLength") or 0)<180:return "HOME_OR_SHELL_ONLY"
 return "NO_RESULT_CARD_EVIDENCE"

async def inspect(browser,target):
 engine_id=target["id"];host=EXPECTED[engine_id][0]
 context=await browser.new_context(locale="en-US",timezone_id="UTC",viewport={"width":1365,"height":900},service_workers="block")
 async def guard(route):
  req=route.request
  if allowed_request(engine_id,req.method,req.url):await route.continue_()
  else:await route.abort()
 await context.route("**/*",guard);page=await context.new_page()
 row={"id":engine_id,"name":target["name"],"checkedAt":datetime.now(timezone.utc).isoformat(),"status":"NAVIGATION_PENDING","liveVerified":False,"siteAdapterAcceptance":False,"paginationEvidenceVerified":False,"candidateSamples":[]}
 try:
  response=await page.goto(target["url"],wait_until="domcontentloaded",timeout=30000)
  row["httpStatus"]=response.status if response else None;row["finalOriginPath"]=safe_path(page.url)
  u=urlsplit(page.url)
  if u.scheme!="https" or u.netloc!=host or u.username or u.password or u.port:
   row["status"]="UNEXPECTED_REDIRECT";row["error"]="redirect left exact reviewed HTTPS host; DOM inspection skipped";return row
  await page.wait_for_timeout(1000)
  dom=await page.evaluate(r"""(arg)=>{
   const visible=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.display!=='none'&&s.visibility!=='hidden'};
   const safe=v=>{try{const u=new URL(v,location.href);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u.origin+u.pathname:''}catch{return ''}};
   const out=[];
   for(const selector of arg.selectors){
    let nodes=[];try{nodes=[...document.querySelectorAll(selector)]}catch{}
    const samples=[];
    for(const el of nodes){
     if(!visible(el))continue;
     const imageRecords=[];
     const addImage=(value,w,h,nw,nh,alt,kind)=>{
      const path=safe(value);if(path&&!imageRecords.some(x=>x.path===path))imageRecords.push({path,width:Number(w)||0,height:Number(h)||0,naturalWidth:Number(nw)||0,naturalHeight:Number(nh)||0,alt:String(alt||'').slice(0,100),kind});
     };
     for(const img of [...el.querySelectorAll('img')].filter(visible).slice(0,12)){
      const src=img.currentSrc||img.getAttribute('src')||img.getAttribute('data-src')||img.getAttribute('data-lazy-src')||'';
      addImage(src,img.getAttribute('width'),img.getAttribute('height'),img.naturalWidth,img.naturalHeight,img.getAttribute('alt'),'img');
      const srcset=img.getAttribute('srcset')||'';if(srcset){const first=srcset.split(',')[0].trim().split(/\s+/)[0];addImage(first,img.getAttribute('width'),img.getAttribute('height'),img.naturalWidth,img.naturalHeight,img.getAttribute('alt'),'srcset');}
     }
     for(const bg of [el,...el.querySelectorAll('[style]')].slice(0,12)){
      const value=getComputedStyle(bg).backgroundImage||bg.style?.backgroundImage||'';
      for(const m of value.matchAll(/url\(["']?(.*?)["']?\)/g))addImage(m[1],0,0,0,0,'','background');
     }
     const links=[],seenLinks=new Set();let scope=el;
     for(let level=0;scope&&level<4;level++,scope=scope.parentElement){
      const candidates=[];if(scope.matches?.('a[href]'))candidates.push(scope);candidates.push(...scope.querySelectorAll('a[href]'));
      for(const a of candidates){const path=safe(a.href);if(!path||seenLinks.has(path))continue;seenLinks.add(path);links.push({path,text:String(a.innerText||a.getAttribute('aria-label')||a.title||'').trim().slice(0,100)});if(links.length>=24)break;}
      if(links.length>=24)break;
     }
     let photoId='';for(let scope=el,level=0;scope&&level<4;level++,scope=scope.parentElement){photoId=scope.getAttribute?.('data-photo-id')||scope.getAttribute?.('data-photoid')||'';if(photoId)break;}
     const text=String(el.innerText||'').replace(/\s+/g,' ').trim();
     samples.push({tag:el.tagName,className:String(typeof el.className==='string'?el.className:el.className?.baseVal||'').slice(0,180),role:el.getAttribute('role')||'',testId:el.getAttribute('data-testid')||el.getAttribute('data-test-id')||'',photoId,textLength:text.length,textSample:text.slice(0,120),childCount:el.children.length,imageRecords:imageRecords.slice(0,12),sourceLinkPaths:links.map(x=>x.path),linkSamples:links.slice(0,12)});
     if(samples.length>=12)break;
    }
    out.push({selector,totalNodes:nodes.length,visibleSamples:samples.length,samples});
   }
   const body=String(document.body?.innerText||'');
   const pagination=[];const re=/\b(next|next page|more|load more|show more|previous|prev)\b|下一页|下页|更多/i;
   for(const el of document.querySelectorAll('a[href],button')){if(!visible(el))continue;const label=String(el.getAttribute('aria-label')||el.title||el.innerText||'').replace(/\s+/g,' ').trim().slice(0,48);if(!re.test(label))continue;pagination.push({tag:el.tagName,label,path:el.href?safe(el.href):'',disabled:el.disabled===true||el.getAttribute('aria-disabled')==='true'});if(pagination.length>=12)break;}
   return {titleLength:String(document.title||'').length,bodyTextLength:body.length,visibleImageCount:[...document.images].filter(visible).length,visibleAnchorCount:[...document.querySelectorAll('a[href]')].filter(visible).length,challengeSignal:/captcha|verify you are human|robot check|access denied|unusual traffic|blocked|验证码|访问受限/i.test(body),authSignal:/sign in|log in|登录|登入/i.test(body),selectors:out,paginationCandidates:pagination};
  }""",{"selectors":target["selectors"]})
  general_web=[];photo_cards=[];unresolved_tiles=[]
  for group in dom.get("selectors",[]):
   for sample in group.get("samples",[]):
    evidence=classify_sample(engine_id,sample)
    if evidence:
     target=general_web if evidence.get("kind")=="general-web-result-thumbnail" else photo_cards
     key=(tuple(evidence.get("sourcePagePaths",[])),tuple(evidence.get("previewPaths",[])),evidence.get("photoId",""))
     if not any(x.get("_key")==key for x in target):target.append({**evidence,"selector":group["selector"],"_key":key})
    if engine_id=="flickr":
     unresolved=unresolved_flickr_tile(sample)
     if unresolved:
      key=tuple(unresolved.get("previewPaths",[]))
      if not any(x.get("_key")==key for x in unresolved_tiles):unresolved_tiles.append({**unresolved,"selector":group["selector"],"_key":key})
  for group in (general_web,photo_cards,unresolved_tiles):
   for item in group:item.pop("_key",None)
  row.update({k:v for k,v in dom.items() if k!="selectors"})
  row["selectorSamples"]=dom.get("selectors",[])
  row["generalWebThumbnailCount"]=len(general_web)
  row["generalWebThumbnailCandidates"]=general_web[:20]
  row["photoDetailBoundTileCount"]=len(photo_cards)
  row["photoDetailBoundTiles"]=photo_cards[:20]
  row["unresolvedPhotoTileCount"]=len(unresolved_tiles)
  row["unresolvedPhotoTiles"]=unresolved_tiles[:20]
  row["structuralCandidateCount"]=len(general_web)+len(photo_cards)+len(unresolved_tiles)
  row["resultCardCandidateCount"]=len(photo_cards)
  row["resultCardCandidates"]=photo_cards[:20]
  row["status"]=classify_status(row.get("httpStatus"),row.get("finalOriginPath"),{**dom,"structuralCandidateCount":row["structuralCandidateCount"]})
 except Exception as exc:
  row["status"]="ENVIRONMENT_BLOCKED" if "ERR_BLOCKED_BY_ADMINISTRATOR" in str(exc) or "ERR_NETWORK_ACCESS_DENIED" in str(exc) else "NAVIGATION_OR_DOM_ERROR"
  row["errorClass"]=type(exc).__name__;row["error"]="navigation/DOM inspection failed; query and page content omitted";row["finalOriginPath"]=safe_path(page.url)
 finally:
  await page.close();await context.close()
 return row

async def main():
 payload=json.loads(TARGETS.read_text(encoding="utf-8"))
 if not valid_targets(payload):raise SystemExit("M157 target contract mismatch")
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  try:records=await asyncio.gather(*(inspect(browser,x) for x in payload["targets"]))
  finally:await browser.close()
 summary={"schema":"jingsou-keyword-card-detail3","version":1,"scope":"PaulGo and Flickr; exact production catalog routes; same-host HTTPS GET; bounded visible DOM only; no interaction","targetCount":len(records),"countsByStatus":{s:sum(x["status"]==s for x in records) for s in sorted({x["status"] for x in records})},"liveVerified":False,"siteAdapterAcceptance":False,"paginationEvidenceVerified":False,"records":records}
 OUTPUT.parent.mkdir(parents=True,exist_ok=True);OUTPUT.write_text(json.dumps(summary,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
 print(json.dumps({k:v for k,v in summary.items() if k!="records"},ensure_ascii=False))
if __name__=="__main__":asyncio.run(main())
