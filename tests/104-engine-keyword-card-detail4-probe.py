#!/usr/bin/env python3
"""M158 read-only detail of PaulGo category controls and Flickr photo tile identity."""
import asyncio,importlib.util,json,os,re
from datetime import datetime,timezone
from pathlib import Path
from urllib.parse import urlsplit
from playwright.async_api import async_playwright
ROOT=Path(__file__).parent
spec=importlib.util.spec_from_file_location("m157_detail",ROOT/"104-engine-keyword-card-detail3-probe.py")
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
TARGETS=Path(os.environ.get("JING_SOU_CARD_DETAIL3_TARGETS","/tmp/jingsou-card-detail3-targets.json"))
OUTPUT=Path(os.environ.get("JING_SOU_CARD_DETAIL4_OUTPUT","/tmp/jingsou-keyword-card-detail4.json"))

def classify_detail(engine_id,detail):
 if engine_id=="paulgo":
  return "IMAGE_CATEGORY_CONTROL_CANDIDATE" if detail.get("categoryLinks") or detail.get("categoryButtons") else "GENERAL_WEB_RESULTS_ONLY"
 if engine_id=="flickr":
  return "PHOTO_DETAIL_LINKS_FOUND" if detail.get("tilePhotoRoutes") else "PHOTO_TILES_WITHOUT_DETAIL_LINK"
 return "UNCLASSIFIED"

async def inspect(browser,target):
 eid=target["id"];host=m.EXPECTED[eid][0]
 context=await browser.new_context(locale="en-US",timezone_id="UTC",viewport={"width":1365,"height":900},service_workers="block")
 async def guard(route):
  if m.allowed_request(eid,route.request.method,route.request.url):await route.continue_()
  else:await route.abort()
 await context.route("**/*",guard);page=await context.new_page()
 out={"id":eid,"checkedAt":datetime.now(timezone.utc).isoformat(),"status":"NAVIGATION_PENDING","liveVerified":False,"siteAdapterAcceptance":False,"paginationEvidenceVerified":False}
 try:
  response=await page.goto(target["url"],wait_until="domcontentloaded",timeout=30000)
  out["httpStatus"]=response.status if response else None;out["finalOriginPath"]=m.safe_path(page.url)
  u=urlsplit(page.url)
  if u.scheme!="https" or u.netloc!=host or u.username or u.password or u.port:
   out["status"]="UNEXPECTED_REDIRECT";return out
  await page.wait_for_timeout(700)
  detail=await page.evaluate(r"""(engineId)=>{
   const safe=v=>{try{const u=new URL(v,location.href);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u.origin+u.pathname:''}catch{return ''}};
   const visible=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.display!=='none'&&s.visibility!=='hidden'};
   const sameOrigin=p=>{try{return new URL(p).origin===location.origin}catch{return false}};
   const DATA_KEYS=new Set(['data-photo-id','data-photoid','data-photo-url','data-owner-id','data-owner','data-id','data-testid','data-test-id','data-view-id','data-action']);
   const attrs=e=>{const out={};for(const a of [...e.attributes])if(['id','class','role','title','aria-label','aria-controls','aria-expanded','type','name'].includes(a.name)||DATA_KEYS.has(a.name)){const value=a.name==='data-photo-url'?safe(a.value):String(a.value||'');out[a.name]=String(value||'').slice(0,120);}return out;};
   const chain=e=>{const rows=[];for(let n=e,depth=0;n&&depth<6;n=n.parentElement,depth++){const links=[...n.querySelectorAll('a[href]')].slice(0,8).map(a=>({path:safe(a.href),label:String(a.innerText||a.getAttribute('aria-label')||a.title||'').trim().slice(0,70)})).filter(x=>x.path&&sameOrigin(x.path));rows.push({depth,tag:n.tagName,attrs:attrs(n),directHref:n.matches?.('a[href]')?safe(n.href):'',textLength:String(n.innerText||'').length,links});}return rows;};
   const buttonInfo=(b)=>({tag:b.tagName,attrs:attrs(b),label:String(b.innerText||b.getAttribute('aria-label')||b.title||'').trim().slice(0,80),disabled:b.disabled===true||b.getAttribute('aria-disabled')==='true',ancestorChain:chain(b)});
   const sameOriginLinks=[...document.querySelectorAll('a[href]')].filter(visible).map(a=>({path:safe(a.href),label:String(a.innerText||a.getAttribute('aria-label')||a.title||'').replace(/\s+/g,' ').trim().slice(0,90),attrs:attrs(a)})).filter(x=>x.path&&sameOrigin(x.path));
   const forms=[...document.forms].filter(visible).slice(0,12).map(f=>({action:(()=>{const p=safe(f.action);return sameOrigin(p)?p:''})(),method:(f.method||'get').toUpperCase(),attrs:attrs(f),inputs:[...f.querySelectorAll('input,select,textarea')].slice(0,24).map(x=>({tag:x.tagName,name:x.name||'',type:x.type||'',attrs:attrs(x),optionLabels:x.tagName==='SELECT'?[...x.options].slice(0,12).map(o=>o.textContent.trim().slice(0,50)):[]}))}));
   const buttons=[...document.querySelectorAll('button,[role=button]')].filter(visible);
   const categoryButtons=buttons.filter(b=>/(?:images?|photos?|pictures?)/i.test(String(b.innerText||b.getAttribute('aria-label')||b.title||''))).slice(0,12).map(buttonInfo);
   const nextButtons=buttons.filter(b=>/^(?:next(?: page)?|more|load more|show more)$/i.test(String(b.innerText||b.getAttribute('aria-label')||b.title||'').trim())).slice(0,8).map(buttonInfo);
   const categoryLinks=sameOriginLinks.filter(x=>/(?:^|\b)(?:images?|photos?|pictures?)(?:\b|$)|图片|照片/i.test(x.label)).slice(0,30).map(x=>({...x,queryKeys:(()=>{try{return [...new Set(new URL(x.path).searchParams.keys())]}catch{return []}})()}));
   const photoRoutes=sameOriginLinks.filter(x=>/\/photos\/[^/]+\/\d+|\/photo\.gne/i.test(x.path)).slice(0,30);
   const tileSelector='.photo-list-photo-view,.photo-list-photo-container';
   const tiles=[...document.querySelectorAll(tileSelector)].filter(visible).slice(0,16).map(el=>{
    const img=el.querySelector('img'),src=img?(img.currentSrc||img.getAttribute('src')||img.getAttribute('data-src')||''):'';
    return {attrs:attrs(el),image:img?{path:safe(src),attrs:attrs(img),width:img.width,height:img.height,naturalWidth:img.naturalWidth,naturalHeight:img.naturalHeight}:null,ancestorChain:chain(el)};
   });
   const moreButtons=buttons.filter(b=>/^more$/i.test(String(b.innerText||b.getAttribute('aria-label')||b.title||'').trim())).slice(0,8).map(buttonInfo);
   const scriptHints={photoGne:0,photoPath:0,photoId:0,ownerId:0};
   for(const script of [...document.scripts].filter(x=>!x.src).slice(0,60)){const t=script.textContent||'';scriptHints.photoGne+=(t.match(/photo\.gne/g)||[]).length;scriptHints.photoPath+=(t.match(/\/photos\//g)||[]).length;scriptHints.photoId+=(t.match(/photo[_-]?id/ig)||[]).length;scriptHints.ownerId+=(t.match(/owner[_-]?id/ig)||[]).length;}
   const tilePhotoRoutes=tiles.flatMap(tile=>[...tile.ancestorChain.map(x=>x.directHref),...(tile.ancestorChain[0]?.links||[]).map(x=>x.path)].filter(path=>/\/photos\/[^/]+\/\d+|\/photo\.gne/i.test(path)));
   const resultRoot=document.querySelector('.search-photos-results');
   return {titleLength:String(document.title||'').length,bodyTextLength:String(document.body?.innerText||'').length,visibleImageCount:[...document.images].filter(visible).length,categoryLinks,categoryButtons,forms,nextButtons,photoRoutes,tilePhotoRoutes,tiles,moreButtons,resultRoot:resultRoot?{attrs:attrs(resultRoot),textLength:String(resultRoot.innerText||'').length,chain:chain(resultRoot)}:null,scriptHints};
  }""",eid)
  out.update(detail)
  out["classification"]=classify_detail(eid,detail)
  if eid=="flickr" and detail.get("moreButtons"):out["paginationCandidate"]="MORE_BUTTON_UNVERIFIED"
  out["status"]="DETAIL_INSPECTED"
 except Exception as exc:
  out["status"]="NAVIGATION_OR_DOM_ERROR";out["errorClass"]=type(exc).__name__
 finally:
  await page.close();await context.close()
 return out

async def main():
 payload=json.loads(TARGETS.read_text(encoding="utf-8"))
 if not m.valid_targets(payload):raise SystemExit("M158 target contract mismatch")
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  try:records=await asyncio.gather(*(inspect(browser,x) for x in payload["targets"]))
  finally:await browser.close()
 summary={"schema":"jingsou-keyword-card-detail4","version":1,"scope":"PaulGo category navigation and Flickr photo identity; exact production routes; same-host HTTPS GET; bounded DOM; no interaction","targetCount":len(records),"liveVerified":False,"siteAdapterAcceptance":False,"paginationEvidenceVerified":False,"records":records}
 OUTPUT.parent.mkdir(parents=True,exist_ok=True);OUTPUT.write_text(json.dumps(summary,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
 print(json.dumps({"targetCount":2,"statuses":{x["id"]:x["status"] for x in records},"classifications":{x["id"]:x.get("classification") for x in records}},ensure_ascii=False))
if __name__=="__main__":asyncio.run(main())
