#!/usr/bin/env python3
"""Read-only keyword-result DOM surface probe for the third batch of five generic-fallback engines.

This sends one public GET query per site, reads the initial result-page DOM only,
and records structural selector candidates. It never clicks, scrolls, uploads,
submits forms, downloads images, stores page HTML, or marks an adapter verified.
"""
import asyncio
import json
import os
import re
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit

from playwright.async_api import async_playwright

TARGETS_FILE = Path(os.environ.get("JING_SOU_KEYWORD_PROBE_TARGETS", "/tmp/jingsou-104-keyword-targets.json"))
OUTPUT = Path(os.environ.get("JING_SOU_KEYWORD_PROBE_OUTPUT", "/tmp/jingsou-104-keyword-result-probe.json"))
TIMEOUT_MS = 30000
CONCURRENCY = 2
DEFAULT_EXPECTED_IDS = {"startpage", "dogpile", "qwant", "oscobo", "gibiru"}
_expected_ids_raw = os.environ.get("JING_SOU_KEYWORD_PROBE_EXPECTED_IDS")
if _expected_ids_raw is None:
    EXPECTED = DEFAULT_EXPECTED_IDS
else:
    _expected_ids_parts = [item.strip() for item in _expected_ids_raw.split(",")]
    if (
        not _expected_ids_parts
        or any(not item or not re.fullmatch(r"[a-z0-9][a-z0-9-]*", item) for item in _expected_ids_parts)
        or len(set(_expected_ids_parts)) != len(_expected_ids_parts)
    ):
        raise SystemExit("invalid JING_SOU_KEYWORD_PROBE_EXPECTED_IDS; expected comma-separated engine IDs")
    EXPECTED = set(_expected_ids_parts)


def safe_origin_path(value):
    try:
        parsed = urlsplit(value)
        return urlunsplit((parsed.scheme, parsed.netloc, parsed.path, "", ""))
    except Exception:
        return ""


def classify_probe_status(http_status, final_origin_path, dom):
    """Separate transport success from page structure; never call HTTP 200 a result page."""
    if not isinstance(http_status,int) or http_status<200 or http_status>=400:
        return "HTTP_ERROR"
    path=urlsplit(final_origin_path or "").path or "/"
    if "/blocked" in path.lower() or dom.get("challengeSignal"):
        return "ACCESS_BLOCKED"
    if dom.get("resultCardCandidates"):
        return "STRUCTURAL_CANDIDATES_UNVERIFIED"
    if path=="/":
        return "HOME_OR_SHELL_ONLY"
    return "NO_RESULT_STRUCTURE"


async def inspect_target(browser, target, semaphore):
    async with semaphore:
        context = await browser.new_context(locale="en-US", timezone_id="UTC", viewport={"width": 1365, "height": 900})
        page = await context.new_page()
        started = datetime.now(timezone.utc).isoformat()
        record = {
            "id": target["id"],
            "name": target["name"],
            "origin": target["origin"],
            "entryPath": target["path"],
            "checkedAt": started,
            "status": "NAVIGATION_PENDING",
            "navigationTimeoutMs": TIMEOUT_MS,
            "liveVerified": False,
            "siteAdapterAcceptance": False,
            "paginationEvidenceVerified": False,
        }
        try:
            response = await page.goto(target["url"], wait_until="domcontentloaded", timeout=TIMEOUT_MS)
            record["httpStatus"] = response.status if response else None
            record["status"] = "HTTP_OK_PENDING_DOM" if response and 200 <= response.status < 400 else "HTTP_ERROR"
            record["finalOriginPath"] = safe_origin_path(page.url)
            dom = await page.evaluate("""() => {
              const visible = el => { const r=el.getBoundingClientRect(), s=getComputedStyle(el); return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'; };
              const images=[...document.images].filter(el=>visible(el)&&el.naturalWidth>0&&el.naturalHeight>0);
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
              const paginationRegex=/\\b(next|next page|more|load more|show more|previous|prev)\\b|下一页|下页|后页|更多/i;
              const pagination=[];
              for(const el of document.querySelectorAll('a[href],button')){
                if(!visible(el))continue;
                const label=String(el.getAttribute('aria-label')||el.getAttribute('title')||el.innerText||'').replace(/\\s+/g,' ').trim().slice(0,48);
                if(!paginationRegex.test(label))continue;
                let hrefPath='';
                try{if(el.href){const u=new URL(el.href,location.href);hrefPath=u.origin+u.pathname;}}catch{}
                pagination.push({tag:el.tagName,label,className:String(el.className||'').slice(0,100),hrefPath,disabled:el.disabled===true||el.getAttribute('aria-disabled')==='true'});
                if(pagination.length>=12)break;
              }
              const body=String(document.body?.innerText||'');
              return {
                titleLength:String(document.title||'').length,
                bodyTextLength:body.length,
                visibleImageCount:images.length,
                visibleAnchorCount:anchors.length,
                articleCount:document.querySelectorAll('article').length,
                figureCount:document.querySelectorAll('figure').length,
                formCount:document.forms.length,
                challengeSignal:/captcha|verify you are human|robot check|access denied|unusual traffic|blocked/i.test(body),
                authSignal:/sign in|log in|登录|登入/i.test(body),
                classCandidates,
                resultCardCandidates:classCandidates.filter(x=>x.count>=3&&x.imageDescendants>0&&x.linkDescendants>0).slice(0,12),
                paginationCandidates:pagination
              };
            }""")
            record.update(dom)
            record["resultCardCandidateCount"] = len(dom.get("resultCardCandidates", []))
            record["status"] = classify_probe_status(record.get("httpStatus"), record.get("finalOriginPath"), dom)
        except Exception as exc:
            if record.get("httpStatus") and 200 <= record["httpStatus"] < 400:
                record["status"] = "DOM_INSPECTION_FAILED"
            record["errorClass"] = type(exc).__name__
            record["error"] = "navigation failed; URL and query redacted"
            record["finalOriginPath"] = safe_origin_path(page.url)
        finally:
            await page.close()
            await context.close()
        return record


async def main():
    payload = json.loads(TARGETS_FILE.read_text(encoding="utf-8"))
    targets = payload.get("targets", [])
    ids = {x.get("id") for x in targets}
    if payload.get("schema") != 1 or ids != EXPECTED or len(targets) != 5:
        raise SystemExit("keyword result probe target contract mismatch")
    semaphore = asyncio.Semaphore(CONCURRENCY)
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(headless=True)
        try:
            records = await asyncio.gather(*(inspect_target(browser, target, semaphore) for target in targets))
        finally:
            await browser.close()
    summary = {
        "schema": "jingsou-keyword-result-surface-probe",
        "version": 1,
        "scope": "third batch of five generic-fallback keyword engines; public GET only; no interaction",
        "targetCount": len(records),
        "countsByStatus": {status: sum(1 for row in records if row["status"] == status) for status in sorted({row["status"] for row in records})},
        "liveVerified": False,
        "siteAdapterAcceptance": False,
        "paginationEvidenceVerified": False,
        "records": records,
    }
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({k: v for k, v in summary.items() if k != "records"}, ensure_ascii=False))


if __name__ == "__main__":
    asyncio.run(main())
