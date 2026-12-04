#!/usr/bin/env python3
"""Read-only delayed DOM probe for priority sites whose first entry snapshot had no file input.

This supplements (does not replace) tests/104-engine-entry-probe.py. It navigates
public entry URLs with an ephemeral context, waits for client rendering, then
observes the top document and child frames. It never clicks, uploads, submits,
collects results, stores cookies, or changes engine acceptance flags.
"""
import asyncio
import importlib.util
import json
import os
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse

from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[1]
BASE_PROBE = ROOT / "tests" / "104-engine-entry-probe.py"
OUTPUT = Path(os.environ.get("RUNNER_TEMP", "/tmp")) / "jingsou-104-dynamic-entry-probe.json"
TIMEOUT_MS = 20000
CONCURRENCY = 3
DELAY_MS = (700, 3200)
TARGET_IDS = {
    *(f"google-lens{suffix}" for suffix in ("", "-hk", "-jp", "-uk", "-de", "-fr", "-ca", "-au")),
    *(f"pinterest-lens{suffix}" for suffix in ("", "-us", "-uk", "-de", "-fr", "-jp")),
    "yandex-ge", "yandex-ge-images",
    "lianty", "3d66-image", "znzmo-visual", "jjkjnet-visual",
}


def load_base_probe():
    spec = importlib.util.spec_from_file_location("jingsou_entry_probe", BASE_PROBE)
    if spec is None or spec.loader is None:
        raise RuntimeError("base entry probe module unavailable")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def safe_page_path(raw):
    try:
        u = urlparse(raw)
        if u.scheme not in ("http", "https") or not u.hostname:
            return ""
        return f"{u.scheme}://{u.netloc}{u.path}"
    except Exception:
        return ""


async def frame_snapshot(frame):
    try:
        return await frame.evaluate("""() => {
          const visible = el => {
            const r=el.getBoundingClientRect(), s=getComputedStyle(el);
            return r.width>0 && r.height>0 && s.visibility!=='hidden' && s.display!=='none';
          };
          const files=[...document.querySelectorAll('input[type=file]')];
          const labels=el=>[...(el.labels||[])].map(x=>(x.innerText||x.textContent||'').trim()).filter(Boolean).slice(0,4);
          const inputs=files.slice(0,12).map(el=>({
            id:(el.id||'').slice(0,120),name:(el.getAttribute('name')||'').slice(0,120),
            accept:(el.getAttribute('accept')||'').slice(0,300),
            ariaLabel:(el.getAttribute('aria-label')||'').slice(0,120),
            title:(el.getAttribute('title')||'').slice(0,120),
            hidden:!!el.hidden,disabled:!!el.disabled,visible:visible(el),labels:labels(el)
          }));
          const controls=[...document.querySelectorAll('button,[role=button],label,a[role=button]')]
            .filter(visible).map(el=>({
              tag:el.tagName,
              text:(el.innerText||el.textContent||'').trim().slice(0,100),
              ariaLabel:(el.getAttribute('aria-label')||'').slice(0,120),
              title:(el.getAttribute('title')||'').slice(0,120),
              testId:(el.getAttribute('data-test-id')||el.getAttribute('data-testid')||'').slice(0,120),
              htmlFor:(el.getAttribute('for')||'').slice(0,120)
            })).filter(x=>/upload|image|visual|camera|photo|picture|lens|上传|图片|相机|照片/i.test(
              [x.text,x.ariaLabel,x.title,x.testId,x.htmlFor].join(' ')
            )).slice(0,24);
          const body=(document.body?.innerText||'').slice(0,5000);
          return {
            title:(document.title||'').slice(0,200),
            fileInputCount:files.length,
            visibleFileInputCount:files.filter(visible).length,
            fileInputs:inputs,
            uploadTriggers:controls,
            formCount:document.forms.length,
            authSignal:/sign in|log in|登录|注册/i.test(body),
            challengeSignal:/captcha|unusual traffic|verify you are human|access denied|robot check|验证您是真人|访问被拒绝/i.test(body),
            bodyTextLength:(document.body?.innerText||'').length
          };
        }""")
    except Exception as exc:
        return {"snapshotError": type(exc).__name__}


async def inspect(browser, target, semaphore):
    async with semaphore:
        context = await browser.new_context(
            locale="en-US", service_workers="block", accept_downloads=False,
            ignore_https_errors=False,
        )
        page = await context.new_page()
        page.set_default_navigation_timeout(TIMEOUT_MS)
        record = {
            "id": target["id"], "name": target.get("name", target["id"]),
            "family": target["family"], "entryBasis": target["entryBasis"],
            "entryUrl": target["url"], "checkedAt": datetime.now(timezone.utc).isoformat(),
            "status": "BLOCKED", "snapshots": [],
        }
        try:
            response = await page.goto(target["url"], wait_until="domcontentloaded", timeout=TIMEOUT_MS)
            record["httpStatus"] = response.status if response else None
            record["finalPath"] = safe_page_path(page.url)
            for delay in DELAY_MS:
                await page.wait_for_timeout(delay)
                main = await frame_snapshot(page.main_frame)
                frames = []
                for frame in page.frames:
                    if frame == page.main_frame:
                        continue
                    snap = await frame_snapshot(frame)
                    if snap.get("fileInputCount", 0) or snap.get("uploadTriggers") or snap.get("snapshotError"):
                        frames.append({
                            "path": safe_page_path(frame.url),
                            **snap,
                        })
                record["snapshots"].append({
                    "elapsedDelayMs": delay,
                    "mainFrame": main,
                    "childFramesWithSignals": frames[:12],
                    "frameCount": len(page.frames),
                })
            last = record["snapshots"][-1]["mainFrame"]
            record["status"] = (
                "CHALLENGE_OR_BLOCKED" if last.get("challengeSignal") else
                "HTTP_ERROR" if record["httpStatus"] is not None and record["httpStatus"] >= 400 else
                "ENTRY_REACHABLE" if record["httpStatus"] is not None and 200 <= record["httpStatus"] < 400 else
                "NO_HTTP_RECEIPT"
            )
        except Exception as exc:
            record["status"] = "NETWORK_OR_NAVIGATION_BLOCKED"
            record["errorClass"] = type(exc).__name__
            record["error"] = str(exc).splitlines()[0][:220]
            record["finalPath"] = safe_page_path(page.url)
        finally:
            await context.close()
        return record


async def main():
    base = load_base_probe()
    rows = base.choose_targets(base.load_catalog())
    targets = [row for row in rows if row["id"] in TARGET_IDS]
    actual = {row["id"] for row in targets}
    if actual != TARGET_IDS:
        raise SystemExit(f"dynamic probe target identity mismatch: missing={sorted(TARGET_IDS-actual)} extra={sorted(actual-TARGET_IDS)}")
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        semaphore = asyncio.Semaphore(CONCURRENCY)
        records = await asyncio.gather(*(inspect(browser, row, semaphore) for row in targets))
        await browser.close()
    summary = {
        "schema": "jingsou-dynamic-entry-probe-v1",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "commit": os.environ.get("GITHUB_SHA", "local-unpinned"),
        "scope": "20 priority public entry URLs; delayed DOM observation at 700ms and 3200ms; top document and child frames; GET only",
        "records": records,
        "acceptance": {
            "liveVerifiedChanged": False,
            "uploadVerified": False,
            "searchAccepted": False,
            "collectionVerified": False,
            "windowsChromeAcceptance": False,
        },
    }
    summary["countsByStatus"] = {}
    for row in records:
        summary["countsByStatus"][row["status"]] = summary["countsByStatus"].get(row["status"], 0) + 1
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({
        "artifact": str(OUTPUT),
        "countsByStatus": summary["countsByStatus"],
        "note": "Delayed DOM and iframe observations only; no upload, click, submit, or host acceptance.",
    }, ensure_ascii=False))
    for row in records:
        counts = [
            (s.get("mainFrame") or {}).get("fileInputCount", 0)
            for s in row["snapshots"]
        ]
        frame_counts = [
            sum(f.get("fileInputCount", 0) for f in s.get("childFramesWithSignals", []))
            for s in row["snapshots"]
        ]
        print(row["id"], row["status"], "mainInputs", counts, "frameInputs", frame_counts)


if __name__ == "__main__":
    asyncio.run(main())
