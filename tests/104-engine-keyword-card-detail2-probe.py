#!/usr/bin/env python3
"""Read-only second-level DOM sample for Swisscows and Naver candidates."""
import asyncio,json,os
from datetime import datetime,timezone
from pathlib import Path
from urllib.parse import parse_qs,urlsplit,urlunsplit
from playwright.async_api import async_playwright
TARGETS=Path(os.environ.get("JING_SOU_CARD_DETAIL2_TARGETS","/tmp/jingsou-card-detail2-targets.json"))
OUTPUT=Path(os.environ.get("JING_SOU_CARD_DETAIL2_OUTPUT","/tmp/jingsou-card-detail2.json"))
EXPECTED={"swisscows":("swisscows.com","/en/web",{"query":["landscape architecture"]},[".container",".content"]),"naver":("search.naver.com","/search.naver",{"where":["nexearch"],"query":["landscape architecture"]},[".sds-comps-vertical-layout",".sds-comps-image",".item"])}
def safe_path(v):
 try:
  p=urlsplit(v)
  if p.scheme not in ("http","https") or not p.netloc or p.username or p.password:return ""
  return urlunsplit((p.scheme,p.netloc,p.path,"",""))
 except Exception:return ""
def valid_targets(p):
 if not isinstance(p,dict) or set(p)!={"schema","targets"} or p["schema"]!=1:return False
 rows=p["targets"]
 if not isinstance(rows,list) or len(rows)!=2 or {x.get("id") for x in rows if isinstance(x,dict)}!=set(EXPECTED):return False
 seen=set()
 for x in rows:
  try:
   if not isinstance(x,dict) or set(x)!={"id","name","url","origin","path","selectors"} or not isinstance(x["name"],str) or not x["name"]:return False
   host,path,query,selectors=EXPECTED[x["id"]];u=urlsplit(x["url"])
   if x["id"] in seen or u.scheme!="https" or u.netloc!=host or u.path!=path or u.username or u.password or u.port or u.fragment:return False
   if x["origin"]!="https://"+host or x["path"]!=path or parse_qs(u.query,keep_blank_values=True)!=query or x["selectors"]!=selectors:return False
   seen.add(x["id"])
  except (KeyError,TypeError,ValueError):return False
 return seen==set(EXPECTED)
def allowed_request(engine,method,value):
 try:
  u=urlsplit(value);return method=="GET" and u.scheme=="https" and u.netloc==EXPECTED[engine][0] and not u.username and not u.password and not u.port
 except (KeyError,TypeError,ValueError):return False
async def inspect(browser,t):
 host=EXPECTED[t["id"]][0];ctx=await browser.new_context(locale="en-US",timezone_id="UTC",viewport={"width":1365,"height":900},service_workers="block")
 async def guard(route):
  r=route.request;await (route.continue_() if allowed_request(t["id"],r.method,r.url) else route.abort())
 await ctx.route("**/*",guard);page=await ctx.new_page();row={"id":t["id"],"checkedAt":datetime.now(timezone.utc).isoformat(),"status":"NAVIGATION_PENDING","liveVerified":False,"siteAdapterAcceptance":False,"paginationEvidenceVerified":False,"samples":[]}
 try:
  response=await page.goto(t["url"],wait_until="domcontentloaded",timeout=30000);row["httpStatus"]=response.status if response else None;row["finalOriginPath"]=safe_path(page.url);u=urlsplit(page.url)
  if u.scheme!="https" or u.netloc!=host or u.username or u.password or u.port:row["status"]="UNEXPECTED_REDIRECT";return row
  await page.wait_for_timeout(1200)
  row["samples"]=await page.evaluate("""selectors=>{const visible=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.display!=='none'&&s.visibility!=='hidden'};const path=v=>{try{const u=new URL(v,location.href);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u.origin+u.pathname:''}catch{return ''}};return selectors.map(selector=>{const nodes=[...document.querySelectorAll(selector)],samples=[];for(const e of nodes){if(!visible(e))continue;const imgs=[...e.querySelectorAll('img')].filter(visible),links=[...e.querySelectorAll('a[href]')].filter(visible);if(!imgs.length&&!links.length)continue;samples.push({tag:e.tagName,role:e.getAttribute('role')||'',testId:e.getAttribute('data-testid')||e.getAttribute('data-test-id')||'',textLength:String(e.innerText||'').trim().length,childCount:e.children.length,imageCount:imgs.length,linkCount:links.length,imagePaths:imgs.slice(0,3).map(x=>path(x.currentSrc||x.src)).filter(Boolean),linkPaths:links.slice(0,4).map(x=>path(x.href)).filter(Boolean)});if(samples.length>=8)break}return{selector,totalNodes:nodes.length,visibleSamples:samples.length,samples}})}""",t["selectors"])
  row["titleLength"]=len(await page.title());row["bodyTextLength"]=len(await page.locator("body").inner_text(timeout=3000));row["status"]="HTTP_OK_CANDIDATES" if response and 200<=response.status<400 else "HTTP_ERROR"
 except Exception as e:
  row["status"]="ENVIRONMENT_BLOCKED" if "ERR_BLOCKED_BY_ADMINISTRATOR" in str(e) else "NAVIGATION_OR_DOM_ERROR";row["errorClass"]=type(e).__name__;row["error"]="navigation/DOM inspection failed; URL and page content omitted";row["finalOriginPath"]=safe_path(page.url)
 finally:await page.close();await ctx.close()
 return row
async def main():
 p=json.loads(TARGETS.read_text(encoding="utf-8"))
 if not valid_targets(p):raise SystemExit("second-level probe target contract mismatch")
 async with async_playwright() as a:
  b=await a.chromium.launch(headless=True)
  try:records=await asyncio.gather(*(inspect(b,x) for x in p["targets"]))
  finally:await b.close()
 out={"schema":"jingsou-keyword-card-detail2","version":1,"scope":"Swisscows and Naver; exact reviewed selectors; same-host GET and bounded visible DOM only","targetCount":2,"liveVerified":False,"siteAdapterAcceptance":False,"paginationEvidenceVerified":False,"records":records}
 OUTPUT.parent.mkdir(parents=True,exist_ok=True);OUTPUT.write_text(json.dumps(out,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
 print(json.dumps({"targetCount":2,"statuses":{x["id"]:x["status"] for x in records},"liveVerified":False,"siteAdapterAcceptance":False,"paginationEvidenceVerified":False}))
if __name__=="__main__":asyncio.run(main())