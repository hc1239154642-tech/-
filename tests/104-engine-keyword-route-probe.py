#!/usr/bin/env python3
"""M154 read-only route and visible-DOM probe for five keyword/design engines."""
import asyncio,json,os
from datetime import datetime,timezone
from pathlib import Path
from urllib.parse import parse_qs,urlsplit,urlunsplit
TARGETS=Path(os.environ.get("JING_SOU_ROUTE_PROBE_TARGETS","/tmp/jingsou-route-probe-targets.json"))
OUTPUT=Path(os.environ.get("JING_SOU_ROUTE_PROBE_OUTPUT","/tmp/jingsou-route-probe.json"))
QUERY="landscape architecture"
EXPECTED={
 "naver-image-route":("search.naver.com","/search.naver",{"where":["image"],"query":[QUERY]}),
 "swisscows-image-route":("swisscows.com","/en/images",{"query":[QUERY]}),
 "3d66":("www.3d66.com","/search.html",{"keyword":[QUERY]}),
 "jjkjnet":("www.jjkjnet.com","/search/index/keyword/landscape%20architecture.html",{}),
 "znzmo-picture":("www.znzmo.com","/picture.html",{"keyword":[QUERY]})
}
def safe_path(value):
 try:
  p=urlsplit(value)
  if p.scheme not in ("http","https") or not p.netloc or p.username or p.password:return ""
  return urlunsplit((p.scheme,p.netloc,p.path,"",""))
 except Exception:return ""
def valid_targets(payload):
 if not isinstance(payload,dict) or set(payload)!={"schema","queryLabel","targets"} or payload["schema"]!=1 or payload["queryLabel"]!="neutral-english-keyword":return False
 rows=payload["targets"]
 if not isinstance(rows,list) or len(rows)!=5 or {x.get("id") for x in rows if isinstance(x,dict)}!=set(EXPECTED):return False
 seen=set()
 for x in rows:
  try:
   if not isinstance(x,dict) or set(x)!={"id","name","url","origin","path"} or not isinstance(x["name"],str) or not x["name"]:return False
   host,path,query=EXPECTED[x["id"]];u=urlsplit(x["url"])
   if x["id"] in seen or u.scheme!="https" or u.netloc!=host or u.path!=path or u.username or u.password or u.port or u.fragment:return False
   if x["origin"]!="https://"+host or x["path"]!=path or parse_qs(u.query,keep_blank_values=True)!=query:return False
   seen.add(x["id"])
  except (KeyError,TypeError,ValueError):return False
 return seen==set(EXPECTED)
def allowed_request(engine_id,method,value):
 try:
  u=urlsplit(value)
  return method=="GET" and u.scheme=="https" and u.netloc==EXPECTED[engine_id][0] and not u.username and not u.password and not u.port
 except (KeyError,TypeError,ValueError):return False
def classify(http_status,final_path,dom):
 if not isinstance(http_status,int) or http_status<200 or http_status>=400:return "HTTP_ERROR"
 path=urlsplit(final_path or "").path.lower()
 if any(x in path for x in ("/blocked","/access-denied","/captcha","/home-error")) or dom.get("challengeSignal"):return "ACCESS_BLOCKED"
 if dom.get("authSignal"):return "AUTH_SIGNAL"
 candidates=dom.get("resultCardCandidates") or []
 if any(any(sample.get("imageCount",0)>0 and sample.get("linkCount",0)>0 and sample.get("textLength",0)>=40 for sample in candidate.get("samples",[])) for candidate in candidates):return "STRUCTURAL_CANDIDATES_UNVERIFIED"
 if path in ("","/") or dom.get("bodyTextLength",0)<180:return "HOME_OR_SHELL_ONLY"
 return "NO_RESULT_STRUCTURE"
async def inspect(browser,target):
 ctx=await browser.new_context(locale="en-US",timezone_id="UTC",viewport={"width":1365,"height":900},service_workers="block")
 async def guard(route):
  r=route.request
  await (route.continue_() if allowed_request(target["id"],r.method,r.url) else route.abort())
 await ctx.route("**/*",guard);page=await ctx.new_page()
 row={"id":target["id"],"name":target["name"],"checkedAt":datetime.now(timezone.utc).isoformat(),"status":"NAVIGATION_PENDING","liveVerified":False,"siteAdapterAcceptance":False,"paginationEvidenceVerified":False,"candidateSamples":[]}
 try:
  response=await page.goto(target["url"],wait_until="domcontentloaded",timeout=30000)
  row["httpStatus"]=response.status if response else None;row["finalOriginPath"]=safe_path(page.url)
  final=urlsplit(page.url);host=EXPECTED[target["id"]][0]
  if final.scheme!="https" or final.netloc!=host or final.username or final.password or final.port:row["status"]="UNEXPECTED_REDIRECT";return row
  await page.wait_for_timeout(1000)
  dom=await page.evaluate(r"""() => {
   const visible=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.display!=='none'&&s.visibility!=='hidden'};
   const path=v=>{try{const u=new URL(v,location.href);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u.origin+u.pathname:''}catch{return ''}};
   const tokens=new Map();
   for(const e of document.querySelectorAll('[class]'))for(const token of [...(e.classList||[])])if(/^[A-Za-z0-9_-]{1,80}$/.test(token)){const old=tokens.get(token)||{token,count:0,tags:{}};old.count++;old.tags[e.tagName]=(old.tags[e.tagName]||0)+1;tokens.set(token,old);}
   const repeated=[...tokens.values()].filter(x=>x.count>=3).sort((a,b)=>b.count-a.count).slice(0,30);
   const classCandidates=repeated.map(x=>{
    const nodes=[...document.querySelectorAll('.'+CSS.escape(x.token))].filter(visible).slice(0,8);
    const samples=nodes.map(e=>{const imgs=[...e.querySelectorAll('img')].filter(visible),links=[...e.querySelectorAll('a[href]')].filter(visible);return{
     tag:e.tagName,classTokens:[...(e.classList||[])].slice(0,8),childCount:e.children.length,textLength:String(e.innerText||'').trim().length,
     imageCount:imgs.length,linkCount:links.length,imagePaths:imgs.slice(0,3).map(x=>path(x.currentSrc||x.getAttribute('src')||x.getAttribute('data-src')||'')).filter(Boolean),
     linkPaths:links.slice(0,4).map(x=>path(x.href)).filter(Boolean)};});
    return{selector:'.'+x.token,totalCount:x.count,sampleCount:samples.length,hasImageAndLinkSameNode:samples.filter(x=>x.imageCount>0&&x.linkCount>0).length,samples};
   });
   const pagination=[],re=/\b(next|next page|more|load more|show more|previous|prev)\b|下一页|下页|后页|更多/i;
   for(const e of document.querySelectorAll('a[href],button')){if(!visible(e))continue;const label=String(e.getAttribute('aria-label')||e.getAttribute('title')||e.innerText||'').replace(/\s+/g,' ').trim().slice(0,48);if(!re.test(label))continue;pagination.push({tag:e.tagName,label,hrefPath:e.href?path(e.href):'',disabled:e.disabled===true||e.getAttribute('aria-disabled')==='true'});if(pagination.length>=12)break;}
   const body=String(document.body?.innerText||'');
   return{titleLength:String(document.title||'').length,bodyTextLength:body.length,visibleImageCount:[...document.images].filter(visible).length,
    visibleAnchorCount:[...document.querySelectorAll('a[href]')].filter(visible).length,articleCount:document.querySelectorAll('article').length,figureCount:document.querySelectorAll('figure').length,
    challengeSignal:/captcha|verify you are human|robot check|access denied|unusual traffic|blocked/i.test(body),
    authSignal:/sign in|log in|로그인|登录|登入/i.test(body),
    resultCardCandidates:classCandidates.filter(x=>x.totalCount>=3&&x.samples.some(s=>s.imageCount>0&&s.linkCount>0&&s.textLength>=40)).slice(0,12),
    classCandidates,paginationCandidates:pagination};
  }""")
  row.update(dom);row["candidateSamples"]=dom.get("resultCardCandidates",[])
  row["status"]=classify(row.get("httpStatus"),row.get("finalOriginPath"),dom)
 except Exception as exc:
  row["status"]="ENVIRONMENT_BLOCKED" if "ERR_BLOCKED_BY_ADMINISTRATOR" in str(exc) else "NAVIGATION_OR_DOM_ERROR"
  row["errorClass"]=type(exc).__name__;row["error"]="navigation/DOM inspection failed; URL and page content omitted";row["finalOriginPath"]=safe_path(page.url)
 finally:
  await page.close();await ctx.close()
 return row
async def main():
 from playwright.async_api import async_playwright
 payload=json.loads(TARGETS.read_text(encoding="utf-8"))
 if not valid_targets(payload):raise SystemExit("M154 route probe target contract mismatch")
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  try:records=await asyncio.gather(*(inspect(browser,x) for x in payload["targets"]))
  finally:await browser.close()
 counts={}
 for x in records:counts[x["status"]]=counts.get(x["status"],0)+1
 out={"schema":"jingsou-keyword-route-probe","version":1,"scope":"Naver image route, observed Swisscows images navigation route, and three design resource keyword routes; exact HTTPS hosts; same-host GET; bounded visible DOM only",
  "targetCount":5,"countsByStatus":counts,"liveVerified":False,"siteAdapterAcceptance":False,"paginationEvidenceVerified":False,"records":records}
 OUTPUT.parent.mkdir(parents=True,exist_ok=True);OUTPUT.write_text(json.dumps(out,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
 print(json.dumps({"targetCount":5,"countsByStatus":counts,"liveVerified":False,"siteAdapterAcceptance":False,"paginationEvidenceVerified":False}))
if __name__=="__main__":asyncio.run(main())
