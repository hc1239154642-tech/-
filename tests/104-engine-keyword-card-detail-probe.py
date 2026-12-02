#!/usr/bin/env python3
"""Read-only DOM candidate detail probe for Dogpile and Qwant.

Public GET only. It inspects bounded visible nodes under selectors previously
observed in the coarse probe. No clicks, scrolling, form submission, upload,
download, authentication, cookies or page HTML are captured.
"""
import asyncio
import json
import os
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit
from playwright.async_api import async_playwright

TARGETS_FILE=Path(os.environ.get("JING_SOU_CARD_DETAIL_TARGETS","/tmp/jingsou-keyword-card-detail-targets.json"))
OUTPUT=Path(os.environ.get("JING_SOU_CARD_DETAIL_OUTPUT","/tmp/jingsou-keyword-card-detail.json"))
TIMEOUT_MS=30000
EXPECTED={"dogpile","qwant"}

def safe_path(value):
    try:
        p=urlsplit(value)
        if p.scheme not in ("http","https") or not p.netloc:return ""
        return urlunsplit((p.scheme,p.netloc,p.path,"",""))
    except Exception:return ""

def classify_result_cards(candidates, origin):
    """Conservative evidence only; never treats a generic wrapper as a result card."""
    own_host=(urlsplit(origin).hostname or "").lower()
    ignored={"facebook.com","www.facebook.com","x.com","twitter.com","play.google.com",
             "itunes.apple.com","apps.apple.com","www.youtube.com"}
    accepted=[]
    for candidate in candidates or []:
        for sample in candidate.get("samples",[]):
            image_hosts=set()
            for value in sample.get("imagePaths",[]):
                host=(urlsplit(value).hostname or "").lower()
                if host and host!=own_host:
                    image_hosts.add(host)
            result_link_hosts=set()
            for value in sample.get("linkPaths",[]):
                host=(urlsplit(value).hostname or "").lower()
                if host and host!=own_host and host not in ignored:
                    result_link_hosts.add(host)
            if (int(sample.get("textLength",0))>=40 and int(sample.get("imageCount",0))>0
                    and int(sample.get("linkCount",0))>=2 and image_hosts and len(result_link_hosts)>=2):
                accepted.append({"selector":candidate.get("selector",""),
                                 "externalImageHosts":sorted(image_hosts),
                                 "externalResultLinkHosts":sorted(result_link_hosts)})
    return accepted


async def inspect(browser,target):
    context=await browser.new_context(locale="en-US",timezone_id="UTC",viewport={"width":1365,"height":900})
    page=await context.new_page()
    row={"id":target["id"],"checkedAt":datetime.now(timezone.utc).isoformat(),
         "status":"BLOCKED","liveVerified":False,"siteAdapterAcceptance":False,
         "paginationEvidenceVerified":False,"candidateSamples":[]}
    try:
        response=await page.goto(target["url"],wait_until="domcontentloaded",timeout=TIMEOUT_MS)
        row["httpStatus"]=response.status if response else None
        row["status"]="HTTP_OK_PENDING_DOM" if response and 200<=response.status<400 else "HTTP_ERROR"
        # A bounded wait allows SPA hydration but performs no user interaction.
        await page.wait_for_timeout(1200)
        row["finalOriginPath"]=safe_path(page.url)
        row["candidates"]=await page.evaluate("""(selectors)=> {
          const visible=el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none';};
          const safeUrl=value=>{try{const u=new URL(value,location.href);return ['http:','https:'].includes(u.protocol)?u.origin+u.pathname:'';}catch{return '';}};
          const out=[];
          for(const selector of selectors){
            let nodes=[];try{nodes=[...document.querySelectorAll(selector)];}catch{}
            const samples=[];
            for(const el of nodes){
              if(!visible(el))continue;
              const imgs=[...el.querySelectorAll('img')].filter(visible);
              const links=[...el.querySelectorAll('a[href]')].filter(visible);
              if(!imgs.length||!links.length)continue;
              const cls=typeof el.className==='string'?el.className:String(el.className?.baseVal||'');
              samples.push({tag:el.tagName,className:cls.slice(0,180),role:el.getAttribute('role')||'',
                dataTestId:el.getAttribute('data-testid')||el.getAttribute('data-test-id')||'',
                textLength:String(el.innerText||'').trim().length,childCount:el.children.length,
                imageCount:imgs.length,linkCount:links.length,
                imagePaths:imgs.slice(0,3).map(x=>safeUrl(x.currentSrc||x.src)).filter(Boolean),
                linkPaths:links.slice(0,3).map(x=>safeUrl(x.href)).filter(Boolean)});
              if(samples.length>=8)break;
            }
            out.push({selector,totalNodes:nodes.length,visibleSamples:samples.length,samples});
          }
          return out;
        }""",target["selectors"])
        row["titleLength"]=len(await page.title())
        row["bodyTextLength"]=len(await page.locator("body").inner_text(timeout=3000))
        accepted=classify_result_cards(row.get("candidates",[]),target["url"])
        row["resultCardCandidateCount"]=len(accepted)
        row["resultCardEvidence"]=accepted[:12]
        path=urlsplit(row.get("finalOriginPath","")).path or "/"
        if "/blocked" in path:
            row["status"]="ACCESS_BLOCKED"
        elif path=="/" and not accepted:
            row["status"]="HOME_OR_SHELL_ONLY"
        elif accepted:
            row["status"]="RESULT_CARD_CANDIDATES"
        else:
            row["status"]="NO_RESULT_CARD_EVIDENCE"
    except Exception as exc:
        if row.get("httpStatus") and 200<=row["httpStatus"]<400:
            row["status"]="DOM_INSPECTION_FAILED"
        row["errorClass"]=type(exc).__name__
        row["error"]="navigation or DOM inspection failed; URL query and page content omitted"
        row["finalOriginPath"]=safe_path(page.url)
    finally:
        await page.close()
        await context.close()
    return row

async def main():
    payload=json.loads(TARGETS_FILE.read_text(encoding="utf-8"))
    targets=payload.get("targets",[])
    if payload.get("schema")!=1 or {x.get("id") for x in targets}!=EXPECTED or len(targets)!=2:
        raise SystemExit("card detail probe target contract mismatch")
    async with async_playwright() as p:
        browser=await p.chromium.launch(headless=True)
        try: records=await asyncio.gather(*(inspect(browser,x) for x in targets))
        finally: await browser.close()
    summary={"schema":"jingsou-keyword-card-detail-probe","version":1,
      "scope":"Dogpile and Qwant; public GET plus bounded visible DOM sample inspection; no interaction",
      "targetCount":len(records),"countsByStatus":{s:sum(x["status"]==s for x in records) for s in sorted({x["status"] for x in records})},
      "liveVerified":False,"siteAdapterAcceptance":False,"paginationEvidenceVerified":False,"records":records}
    OUTPUT.parent.mkdir(parents=True,exist_ok=True)
    OUTPUT.write_text(json.dumps(summary,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(json.dumps({k:v for k,v in summary.items() if k!="records"},ensure_ascii=False))

if __name__=="__main__":asyncio.run(main())
