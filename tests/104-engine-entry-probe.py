#!/usr/bin/env python3
"""Read-only public entry-surface probe for 43 priority regional and 4 specialist production records.

This is NOT an upload, submit, result-parser, pagination, or host-acceptance test.
It opens public landing/entry URLs only, uses an ephemeral browser context, stores
no cookies/body/screenshots, and never changes liveVerified in the rule matrix.
"""
import asyncio
import json
import os
import re
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlparse, urlunsplit

from playwright.async_api import async_playwright

FAMILIES = ("google", "bing", "yandex", "pinterest", "specialized")
EXPECTED = {"google": 8, "bing": 9, "yandex": 20, "pinterest": 6, "specialized": 4}
SPECIALIZED_IDS = {"lianty", "3d66-image", "znzmo-visual", "jjkjnet-visual"}
TIMEOUT_MS = 20000
CONCURRENCY = 3
OUTPUT = Path(os.environ.get("RUNNER_TEMP", "/tmp")) / "jingsou-104-entry-surface-probe.json"


def load_catalog():
    js = r"""
const fs=require('node:fs'),vm=require('node:vm');
const sandbox={URL,globalThis:{}};
vm.runInNewContext(fs.readFileSync('engines.js','utf8'),sandbox);
const rows=sandbox.globalThis.ENGINE_CATALOG || sandbox.ENGINE_CATALOG;
if(!Array.isArray(rows)) throw new Error('ENGINE_CATALOG unavailable');
process.stdout.write(JSON.stringify(rows));
"""
    raw = subprocess.run(["node", "-e", js], check=True, capture_output=True, text=True).stdout
    return json.loads(raw)


def choose_targets(rows):
    chosen = []
    for row in rows:
        ident = str(row.get("id", ""))
        category = row.get("category")
        family = None
        if ident.startswith("google-lens") and category == "reverse":
            family = "google"
        elif ident.startswith("bing-visual") and category == "reverse":
            family = "bing"
        elif ident.startswith("yandex") and category in ("reverse", "keyword"):
            family = "yandex"
        elif ident.startswith("pinterest-lens") and category == "reverse":
            family = "pinterest"
        if family is None and ident in SPECIALIZED_IDS and category == "reverse":
            family = "specialized"
        if family is None:
            continue
        raw_home = row.get("home")
        template = row.get("template")
        # Probe the provider's documented entry path without carrying any
        # image URL or query text payload into the request.
        use_template_path = bool(template) and (
            family in ("google", "yandex") or not raw_home
        )
        if use_template_path:
            parsed_template = urlparse(template)
            if parsed_template.scheme != "https" or not parsed_template.hostname:
                continue
            safe_query = [
                (key, value) for key, value in parse_qsl(parsed_template.query, keep_blank_values=True)
                if "{" not in value and "}" not in value
            ]
            url = urlunsplit((parsed_template.scheme, parsed_template.netloc,
                              parsed_template.path or "/", urlencode(safe_query), ""))
            entry_basis = "template-path-without-search-payload"
        elif raw_home:
            url = raw_home
            entry_basis = "catalog-home"
        elif template:
            parsed = urlparse(template)
            if parsed.scheme != "https" or not parsed.hostname:
                continue
            url = f"{parsed.scheme}://{parsed.netloc}/"
            entry_basis = "template-origin-root-fallback"
        else:
            continue
        parsed = urlparse(url)
        if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password:
            continue
        chosen.append({
            "id": ident, "name": row.get("name", ident),
            "category": category, "family": family,
            "url": url, "entryBasis": entry_basis,
        })
    return chosen


async def inspect_target(browser, target, semaphore):
    async with semaphore:
        context = await browser.new_context(
            locale="en-US", ignore_https_errors=False,
            service_workers="block", accept_downloads=False,
        )
        page = await context.new_page()
        # ZNZMO's public landing host was the only navigation timeout in the
        # previous read-only batch. Give that one host a longer GET-only window;
        # do not retry any click, upload, submit, collection or pagination.
        timeout_ms = 45000 if target["id"] == "znzmo-visual" else TIMEOUT_MS
        page.set_default_navigation_timeout(timeout_ms)
        started = datetime.now(timezone.utc).isoformat()
        record = {**target, "checkedAt": started, "status": "BLOCKED", "navigationTimeoutMs": timeout_ms}
        try:
            response = await page.goto(target["url"], wait_until="domcontentloaded", timeout=timeout_ms)
            await page.wait_for_timeout(700)
            snapshot = await page.evaluate("""() => {
              const visible = el => {
                const r=el.getBoundingClientRect(), s=getComputedStyle(el);
                return r.width>0 && r.height>0 && s.visibility!=='hidden' && s.display!=='none';
              };
              const files=[...document.querySelectorAll('input[type=file]')];
              const controls=[...document.querySelectorAll('button,[role=button],input[type=button],input[type=submit]')]
                .filter(visible).map(el => (el.innerText || el.getAttribute('aria-label') || el.value || '').trim())
                .filter(Boolean).filter(x => /upload|image|photo|picture|camera|上传|图片|照片|相机/i.test(x)).slice(0,12);
              const body=(document.body?.innerText || '').slice(0,5000);
              const visualEntryCandidates=[...document.querySelectorAll('button,[role=button],a[role=button]')]
                .filter(visible).map(el => ({
                  tag:el.tagName,
                  ariaLabel:(el.getAttribute('aria-label')||'').slice(0,120),
                  title:(el.getAttribute('title')||'').slice(0,120),
                  testId:(el.getAttribute('data-test-id')||el.getAttribute('data-testid')||'').slice(0,120),
                  id:(el.id||'').slice(0,120),
                  className:String(el.className||'').slice(0,180),
                  svgPaths:[...el.querySelectorAll('svg path')].slice(0,3).map(path=>String(path.getAttribute('d')||'').slice(0,100))
                })).filter(x=>/lens|image|visual|camera|search|upload|photo|picture/i.test(
                  [x.ariaLabel,x.title,x.testId,x.id,x.className].join(' ')
                )||x.svgPaths.some(d=>d.startsWith('M2 19c0 1.1.9 2 2 2h11v2H4'))).slice(0,20);
              return {
                title: document.title || '',
                visualEntryCandidates,
                fileInputCount: files.length,
                visibleFileInputCount: files.filter(visible).length,
                fileInputDetails: files.slice(0,12).map(el => ({
                  id: el.id || '',
                  name: el.getAttribute('name') || '',
                  accept: el.getAttribute('accept') || '',
                  ariaLabel: el.getAttribute('aria-label') || '',
                  className: String(el.className || '').slice(0,160),
                  visible: visible(el)
                })),
                formCount: document.forms.length,
                formRoutes: [...document.forms].slice(0,12).map(form => {
                  try { const u=new URL(form.action || location.href, location.href); return {method:(form.method || 'get').toUpperCase(), actionPath:u.origin+u.pathname}; }
                  catch { return {method:(form.method || 'get').toUpperCase(), actionPath:'INVALID'}; }
                }),
                uploadControlLabels: controls,
                challengeSignal: /captcha|unusual traffic|verify you are human|access denied|automated quer(?:y|ies)|robot check|验证您是真人|访问被拒绝/i.test(body),
                authSignal: /sign in|log in|登录|注册/i.test(body),
                bodyTextLength: (document.body?.innerText || '').length
              };
            }""")
            status_code = response.status if response else None
            record.update(snapshot)
            record["httpStatus"] = status_code
            record["finalUrl"] = page.url
            record["redirected"] = page.url.rstrip("/") != target["url"].rstrip("/")
            if snapshot["challengeSignal"]:
                record["status"] = "CHALLENGE_OR_BLOCKED"
            elif status_code is not None and status_code >= 400:
                record["status"] = "HTTP_ERROR"
            elif status_code is not None and 200 <= status_code < 400:
                record["status"] = "ENTRY_REACHABLE"
            else:
                record["status"] = "NO_HTTP_RECEIPT"
        except Exception as exc:
            message = str(exc).splitlines()[0][:220]
            record["status"] = "NETWORK_OR_NAVIGATION_BLOCKED"
            record["errorClass"] = type(exc).__name__
            record["error"] = message
            record["finalUrl"] = page.url
        finally:
            await context.close()
        return record


async def main():
    rows = load_catalog()
    targets = choose_targets(rows)
    counts = {family: sum(x["family"] == family for x in targets) for family in FAMILIES}
    if counts != EXPECTED:
        raise SystemExit(f"priority target count mismatch: expected={EXPECTED}, actual={counts}")
    observed_specialized={x["id"] for x in targets if x["family"]=="specialized"}
    if observed_specialized != SPECIALIZED_IDS:
        raise SystemExit(f"specialized target identity mismatch: {observed_specialized}")
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        sem = asyncio.Semaphore(CONCURRENCY)
        results = await asyncio.gather(*(inspect_target(browser, item, sem) for item in targets))
        await browser.close()
    summary = {
        "schema": "jingsou-readonly-entry-surface-probe-v1",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "commit": os.environ.get("GITHUB_SHA", "local-unpinned"),
        "scope": "public landing/entry URL GET only for 43 regional records plus 4 specialist reverse-search records; no upload, click, submit, collection, pagination or authentication",
        "countsByFamily": counts,
        "countsByStatus": {},
        "records": results,
        "acceptance": {
            "liveVerifiedChanged": False,
            "siteAdapterAcceptance": False,
            "windowsChromeAcceptance": False,
        },
    }
    for row in results:
        summary["countsByStatus"][row["status"]] = summary["countsByStatus"].get(row["status"], 0) + 1
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({
        "artifact": str(OUTPUT), "countsByFamily": counts,
        "countsByStatus": summary["countsByStatus"],
        "note": "Reachability only. File-input presence/absence is not upload acceptance; specialist records are prioritized gap probes, not live acceptance.",
    }, ensure_ascii=False))
    print("RESULTS", json.dumps([
        {"id": x["id"], "status": x["status"], "http": x.get("httpStatus"),
         "finalHost": urlparse(x.get("finalUrl", "")).hostname,
         "fileInputs": x.get("fileInputCount")}
        for x in results
    ], ensure_ascii=False))


if __name__ == "__main__":
    asyncio.run(main())
