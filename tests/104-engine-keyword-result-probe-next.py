#!/usr/bin/env python3
"""Read-only keyword result DOM probe for the fourth eight-engine batch.

A public HTTPS navigation and same-host GET resources per engine. The script inspects the initial visible DOM
and records candidate structure. It never clicks, scrolls, uploads, submits,
downloads images, logs in, stores page HTML, or promotes an adapter.
"""
import asyncio
import json
import os
import re
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import parse_qs, urlsplit, urlunsplit
from playwright.async_api import async_playwright

TARGETS_FILE=Path(os.environ.get("JING_SOU_KEYWORD_NEXT_TARGETS","/tmp/jingsou-keyword-next-targets.json"))
OUTPUT=Path(os.environ.get("JING_SOU_KEYWORD_NEXT_OUTPUT","/tmp/jingsou-keyword-next-probe.json"))
TIMEOUT_MS=30000
CONCURRENCY=2
EXPECTED={"swisscows","yahoo-tw","searxng-leptons","paulgo","naver","duckduckgo-images","flickr","yahoo-hk"}

def safe_origin_path(value):
    try:
        p=urlsplit(value)
        if p.scheme not in ("http","https") or not p.netloc or p.username or p.password:return ""
        return urlunsplit((p.scheme,p.netloc,p.path,"",""))
    except Exception:
        return ""

EXPECTED_TARGETS={
    "swisscows":("swisscows.com","/en/web"),
    "yahoo-tw":("tw.search.yahoo.com","/search"),
    "searxng-leptons":("search.leptons.xyz","/searxng/search"),
    "paulgo":("paulgo.io","/search"),
    "naver":("search.naver.com","/search.naver"),
    "duckduckgo-images":("duckduckgo.com","/"),
    "flickr":("www.flickr.com","/search/"),
    "yahoo-hk":("hk.search.yahoo.com","/search"),
}
EXPECTED_QUERY={
    "swisscows":{"query":["landscape architecture"]},
    "yahoo-tw":{"p":["landscape architecture"]},
    "searxng-leptons":{"q":["landscape architecture"]},
    "paulgo":{"q":["landscape architecture"]},
    "naver":{"where":["nexearch"],"query":["landscape architecture"]},
    "duckduckgo-images":{"q":["landscape architecture"],"iax":["images"],"ia":["images"]},
    "flickr":{"text":["landscape architecture"]},
    "yahoo-hk":{"p":["landscape architecture"]},
}

def valid_target_payload(payload):
    """Fail closed unless every request matches its exact reviewed HTTPS host/path."""
    if not isinstance(payload,dict) or payload.get("schema")!=1:
        return False
    targets=payload.get("targets",[])
    if not isinstance(targets,list) or len(targets)!=8 or any(not isinstance(x,dict) or set(x)!={"id","name","url","origin","path"} for x in targets) or any(not isinstance(x["id"],str) for x in targets) or {x["id"] for x in targets}!=EXPECTED:
        return False
    seen=set()
    for target in targets:
        try:
            engine_id=target["id"]
            host,path=EXPECTED_TARGETS[engine_id]
            parsed=urlsplit(target["url"])
            if engine_id in seen or not target.get("name") or parsed.scheme!="https" or parsed.netloc!=host:
                return False
            if parsed.username or parsed.password or parsed.port or parsed.fragment or not parsed.query:
                return False
            if parse_qs(parsed.query,keep_blank_values=True)!=EXPECTED_QUERY[engine_id]:
                return False
            if target.get("origin")!="https://"+host or target.get("path")!=path or parsed.path!=path:
                return False
            seen.add(engine_id)
        except (KeyError,TypeError,ValueError):
            return False
    return seen==EXPECTED

def allowed_final_host(engine_id,value):
    """A provider redirect may change path, but must stay on the exact reviewed HTTPS host."""
    try:
        host,_=EXPECTED_TARGETS[engine_id]
        parsed=urlsplit(value)
        return parsed.scheme=="https" and parsed.netloc==host and not parsed.username and not parsed.password and not parsed.port
    except (KeyError,TypeError,ValueError):
        return False

def allowed_request(engine_id, method, url):
    """Allow only GET requests to the reviewed provider host."""
    return method == "GET" and allowed_final_host(engine_id, url)

async def restrict_request(route, engine_id):
    request=route.request
    if allowed_request(engine_id, request.method, request.url):
        await route.continue_()
    else:
        await route.abort()

def classify_navigation_error(error):
    """Preserve a safe network error category without persisting the URL or query."""
    message=str(error)
    if "ERR_BLOCKED_BY_ADMINISTRATOR" in message or "ERR_NETWORK_ACCESS_DENIED" in message:
        return "ENVIRONMENT_BLOCKED"
    if "Timeout" in message or "timed out" in message.lower():
        return "NAVIGATION_TIMEOUT"
    return "NAVIGATION_ERROR"

def classify_probe_status(http_status,final_origin_path,dom):
    """Separate transport, access blocks, shells and unverified DOM candidates."""
    path=urlsplit(final_origin_path or "").path or "/"
    if http_status in (401,403,407,429) or dom.get("challengeSignal") or "/blocked" in path.lower():
        return "ACCESS_BLOCKED"
    if not isinstance(http_status,int) or http_status<200 or http_status>=400:
        return "HTTP_ERROR"
    if dom.get("resultCardCandidates"):
        return "STRUCTURAL_CANDIDATES_UNVERIFIED"
    if path=="/":
        return "HOME_OR_SHELL_ONLY"
    return "NO_RESULT_STRUCTURE"

async def inspect_target(browser,target,semaphore):
    async with semaphore:
        context=await browser.new_context(locale="en-US",timezone_id="UTC",viewport={"width":1365,"height":900},service_workers="block")
        await context.route("**/*", lambda route, request: restrict_request(route,target["id"]))
        page=await context.new_page()
        row={"id":target["id"],"name":target["name"],"origin":target["origin"],
             "entryPath":target["path"],"checkedAt":datetime.now(timezone.utc).isoformat(),
             "status":"NAVIGATION_PENDING","navigationTimeoutMs":TIMEOUT_MS,
             "liveVerified":False,"siteAdapterAcceptance":False,"paginationEvidenceVerified":False}
        try:
            response=await page.goto(target["url"],wait_until="domcontentloaded",timeout=TIMEOUT_MS)
            row["httpStatus"]=response.status if response else None
            row["finalOriginPath"]=safe_origin_path(page.url)
            if not allowed_final_host(target["id"],page.url):
                row["status"]="UNEXPECTED_REDIRECT"
                row["error"]="final redirect left the reviewed provider host; DOM inspection skipped"
                return row
            # Bounded passive wait for client-rendered DOM; no interaction.
            await page.wait_for_timeout(1200)
            dom=await page.evaluate("""() => {
              const visible=el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none';};
              const images=[...document.images].filter(x=>visible(x)&&x.naturalWidth>0&&x.naturalHeight>0);
              const anchors=[...document.querySelectorAll('a[href]')].filter(visible);
              const tokens=new Map();
              for(const el of document.querySelectorAll('[class]')){
                for(const token of [...(el.classList||[])]){
                  if(!/^[A-Za-z0-9_-]{1,80}$/.test(token))continue;
                  const old=tokens.get(token)||{token,count:0,tags:{},sampleTag:el.tagName};
                  old.count++;old.tags[el.tagName]=(old.tags[el.tagName]||0)+1;tokens.set(token,old);
                }
              }
              const repeated=[...tokens.values()].filter(x=>x.count>=3).sort((a,b)=>b.count-a.count).slice(0,24);
              const classCandidates=repeated.map(x=>{
                const nodes=[...document.querySelectorAll('.'+CSS.escape(x.token))].slice(0,80);
                let imageDescendants=0,linkDescendants=0;
                for(const node of nodes){imageDescendants+=node.querySelectorAll('img').length;linkDescendants+=node.querySelectorAll('a[href]').length;}
                return {selector:'.'+x.token,count:x.count,sampleTag:x.sampleTag,imageDescendants,linkDescendants};
              });
              const paginationRegex=/\b(next|next page|more|load more|show more|previous|prev)\b|下一页|下页|后页|更多/i;
              const paginationCandidates=[];
              for(const el of document.querySelectorAll('a[href],button')){
                if(!visible(el))continue;
                const label=String(el.getAttribute('aria-label')||el.getAttribute('title')||el.innerText||'').replace(/\s+/g,' ').trim().slice(0,48);
                if(!paginationRegex.test(label))continue;
                let hrefPath='';
                try{if(el.href){const u=new URL(el.href,location.href);hrefPath=u.origin+u.pathname;}}catch{}
                paginationCandidates.push({tag:el.tagName,label,className:String(el.className||'').slice(0,100),hrefPath,disabled:el.disabled===true||el.getAttribute('aria-disabled')==='true'});
                if(paginationCandidates.length>=12)break;
              }
              const body=String(document.body?.innerText||'');
              return {titleLength:String(document.title||'').length,bodyTextLength:body.length,
                visibleImageCount:images.length,visibleAnchorCount:anchors.length,
                articleCount:document.querySelectorAll('article').length,figureCount:document.querySelectorAll('figure').length,
                formCount:document.forms.length,
                challengeSignal:/captcha|verify you are human|robot check|access denied|unusual traffic|blocked/i.test(body),
                authSignal:/sign in|log in|登录|登入/i.test(body),
                classCandidates,
                resultCardCandidates:classCandidates.filter(x=>x.count>=3&&x.imageDescendants>0&&x.linkDescendants>0).slice(0,12),
                paginationCandidates};
            }""")
            row.update(dom)
            row["resultCardCandidateCount"]=len(dom.get("resultCardCandidates",[]))
            row["status"]=classify_probe_status(row.get("httpStatus"),row.get("finalOriginPath"),dom)
        except Exception as exc:
            row["status"]="DOM_INSPECTION_FAILED" if row.get("httpStatus") and 200<=row["httpStatus"]<400 else classify_navigation_error(exc)
            row["errorClass"]=type(exc).__name__
            match=re.search(r"net::(ERR_[A-Z0-9_]+)",str(exc))
            if match:row["errorCode"]=match.group(1)
            row["error"]="navigation or DOM inspection failed; URL and query redacted"
            row["finalOriginPath"]=safe_origin_path(page.url)
        finally:
            await page.close()
            await context.close()
        return row

async def main():
    payload=json.loads(TARGETS_FILE.read_text(encoding="utf-8"))
    if not valid_target_payload(payload):
        raise SystemExit("fourth-batch keyword probe target contract mismatch")
    targets=payload["targets"]
    semaphore=asyncio.Semaphore(CONCURRENCY)
    async with async_playwright() as playwright:
        launch_options={"headless":True}
        local_executable=os.environ.get("PLAYWRIGHT_CHROMIUM_EXECUTABLE")
        if local_executable:launch_options["executable_path"]=local_executable
        browser=await playwright.chromium.launch(**launch_options)
        try:
            records=await asyncio.gather(*(inspect_target(browser,target,semaphore) for target in targets))
        finally:
            await browser.close()
    summary={"schema":"jingsou-keyword-result-surface-probe","version":1,
      "scope":"combined final eight generic-fallback keyword engines; public GET and bounded visible DOM only; no interaction",
      "targetCount":len(records),
      "countsByStatus":{status:sum(1 for row in records if row["status"]==status) for status in sorted({row["status"] for row in records})},
      "liveVerified":False,"siteAdapterAcceptance":False,"paginationEvidenceVerified":False,"records":records}
    OUTPUT.parent.mkdir(parents=True,exist_ok=True)
    OUTPUT.write_text(json.dumps(summary,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(json.dumps({k:v for k,v in summary.items() if k!="records"},ensure_ascii=False))

if __name__=="__main__":
    asyncio.run(main())
