#!/usr/bin/env python3
"""M151 read-only structural follow-up for the Dogpile keyword result surface.

Public GET + initial DOM inspection only. It records bounded structural metadata,
not page HTML, query strings, image bytes, or result text. It never clicks,
scrolls, submits forms, uploads files, downloads images, or promotes acceptance.
"""
import asyncio, json, os, re
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit
from playwright.async_api import async_playwright

TARGETS=Path(os.environ.get("JING_SOU_M151_TARGETS","/tmp/jingsou-m151-targets.json"))
OUTPUT=Path(os.environ.get("JING_SOU_M151_OUTPUT","/tmp/jingsou-m151-dogpile-structure.json"))
TIMEOUT_MS=30000

def safe_path(value):
    try:
        p=urlsplit(value)
        return urlunsplit((p.scheme,p.netloc,p.path,"",""))
    except Exception:
        return ""

async def inspect(browser,target):
    context=await browser.new_context(locale="en-US",timezone_id="UTC",viewport={"width":1365,"height":900})
    page=await context.new_page()
    record={"id":target["id"],"checkedAt":datetime.now(timezone.utc).isoformat(),
            "status":"BLOCKED","liveVerified":False,"siteAdapterAcceptance":False,
            "paginationEvidenceVerified":False}
    try:
        response=await page.goto(target["url"],wait_until="domcontentloaded",timeout=TIMEOUT_MS)
        await page.wait_for_timeout(1200)
        record["httpStatus"]=response.status if response else None
        record["finalOriginPath"]=safe_path(page.url)
        dom=await page.evaluate("""() => {
          const visible=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.display!=='none'&&s.visibility!=='hidden';};
          const pathOnly=value=>{try{const u=new URL(value,location.href);return u.origin+u.pathname;}catch{return '';}};
          const tokens=new Map();
          for(const el of document.querySelectorAll('[class]'))for(const token of [...(el.classList||[])]) {
            if(!/^[A-Za-z0-9_-]{1,80}$/.test(token))continue;
            const old=tokens.get(token)||{token,count:0};old.count++;tokens.set(token,old);
          }
          const candidates=[...tokens.values()].filter(x=>x.count>=3)
            .map(x=>({selector:'.'+CSS.escape(x.token),count:x.count}))
            .sort((a,b)=>b.count-a.count).slice(0,12);
          const structures=[];
          for(const c of candidates) {
            const nodes=[...document.querySelectorAll(c.selector)].filter(visible).slice(0,8);
            const samples=nodes.map(el=>{
              const childTags={};for(const child of [...el.children].slice(0,12))childTags[child.tagName]=(childTags[child.tagName]||0)+1;
              const imgs=[...el.querySelectorAll('img')].filter(visible).slice(0,4).map(img=>({
                altLength:String(img.alt||'').length,naturalWidth:img.naturalWidth,naturalHeight:img.naturalHeight,
                srcPath:pathOnly(img.currentSrc||img.src)
              }));
              const links=[...el.querySelectorAll('a[href]')].filter(visible).slice(0,5).map(a=>({
                textLength:String(a.innerText||'').trim().length,hrefPath:pathOnly(a.href),
                hasImage:a.querySelector('img')!==null
              }));
              const text=String(el.innerText||'').trim();
              return {tag:el.tagName,role:el.getAttribute('role')||'',ariaLabelLength:String(el.getAttribute('aria-label')||'').length,
                dataTestId:el.getAttribute('data-testid')||'',className:String(el.className||'').slice(0,120),
                textLength:text.length,childTags,imageCount:el.querySelectorAll('img').length,
                linkCount:el.querySelectorAll('a[href]').length,images:imgs,links};
            });
            structures.push({...c,visibleSampleCount:nodes.length,samples});
          }
          const pagination=[];
          for(const el of document.querySelectorAll('a[href],button,[role=button]')) {
            if(!visible(el))continue;
            const label=String(el.getAttribute('aria-label')||el.getAttribute('title')||el.innerText||'').replace(/\\s+/g,' ').trim().slice(0,60);
            if(!/next|more|previous|prev|page|下一页|更多/i.test(label))continue;
            pagination.push({tag:el.tagName,labelLength:label.length,disabled:el.disabled===true||el.getAttribute('aria-disabled')==='true',hrefPath:el.href?pathOnly(el.href):''});
            if(pagination.length>=12)break;
          }
          const body=String(document.body?.innerText||'');
          return {titleLength:String(document.title||'').length,bodyTextLength:body.length,
            visibleImageCount:[...document.images].filter(x=>visible(x)&&x.naturalWidth>0).length,
            visibleAnchorCount:[...document.querySelectorAll('a[href]')].filter(visible).length,
            challengeSignal:/captcha|verify you are human|robot check|access denied|unusual traffic|blocked/i.test(body),
            authSignal:/sign in|log in|登录|登入/i.test(body),structures,pagination};
        }""")
        record.update(dom)
        blocked=dom["challengeSignal"] or "/blocked" in record["finalOriginPath"]
        record["status"]="ACCESS_BLOCKED" if blocked else ("STRUCTURE_CANDIDATES" if any(x["visibleSampleCount"] for x in dom["structures"]) else "NO_STRUCTURAL_CANDIDATES")
    except Exception as exc:
        record["errorClass"]=type(exc).__name__
        record["error"]="navigation failed; URL and query redacted"
        record["finalOriginPath"]=safe_path(page.url)
    finally:
        await page.close();await context.close()
    return record

async def main():
    payload=json.loads(TARGETS.read_text(encoding="utf-8"))
    targets=payload.get("targets",[])
    if payload.get("schema")!=1 or [x.get("id") for x in targets]!=["dogpile"]:
        raise SystemExit("M151 target contract mismatch")
    async with async_playwright() as p:
        browser=await p.chromium.launch(headless=True)
        try: records=await asyncio.gather(*(inspect(browser,x) for x in targets))
        finally: await browser.close()
    out={"schema":"jingsou-m151-keyword-structure-probe","version":1,
         "scope":"Dogpile public GET and bounded read-only DOM structure inspection",
         "targetCount":len(records),"liveVerified":False,"siteAdapterAcceptance":False,
         "paginationEvidenceVerified":False,"records":records}
    OUTPUT.parent.mkdir(parents=True,exist_ok=True);OUTPUT.write_text(json.dumps(out,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(json.dumps({k:v for k,v in out.items() if k!="records"},ensure_ascii=False))
if __name__=="__main__": asyncio.run(main())
