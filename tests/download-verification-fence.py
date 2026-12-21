"""Exercise the actual verifier and IndexedDB using an isolated Chromium page."""
import argparse
import sys
import json
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
from host_browser import browser_options, launch_options



def wait_for_async_page(page, expression, timeout=5):
    deadline = time.monotonic() + timeout
    last = None
    while time.monotonic() < deadline:
        last = page.evaluate(expression)
        if last:
            return last
        page.wait_for_timeout(25)
    raise AssertionError(f"browser async predicate timed out; last={last!r}")

def run():
    args = browser_options(argparse.ArgumentParser(description=__doc__)).parse_args()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(**launch_options(args))
        try:
            page = browser.new_page()
            page.route("http://127.0.0.1:8765/**", lambda route: route.fulfill(
                content_type="text/html",
                body='<div id="qualityStats"></div><div id="qualityTasks"></div>',
            ))
            page.goto("http://127.0.0.1:8765/")
            page.evaluate("""() => {
                globalThis.chrome = {storage: {
                    local: {get: async () => ({})},
                    onChanged: {addListener() {}}
                }, downloads: {
                    search: async ({id}) => [{id, state: "complete", exists: true,
                        filename: id === 104 ? "/downloads/other.png" : "/downloads/image.png",
                        bytesReceived: id === 104 ? 10 : Number(globalThis.__fixtureSize || 0),
                        totalBytes: id === 104 ? 10 : Number(globalThis.__fixtureSize || 0)}]
                }};
            }""")
            for name in ("download-ledger.js", "quality-core.js", "quality-manager.js"):
                page.add_script_tag(path=str(ROOT / name))

            page.evaluate("""async () => {
                const canvas = Object.assign(document.createElement("canvas"), {width: 1, height: 1});
                const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
                globalThis.__fixtureFile = new File([blob], "image.png", {type: "image/png"});
                globalThis.__fixtureSize = globalThis.__fixtureFile.size;
                const ledger = JingSouDownloadLedger;
                for (const id of [101, 102]) {
                    await ledger.put({id, taskId: "t", taskCreatedAt: "1700000000000",
                        resultId: "r", sourceEngine: "google", status: "completed",
                        bytesReceived: globalThis.__fixtureSize, totalBytes: globalThis.__fixtureSize,
                        previewWidth: 1, previewHeight: 1});
                }
                document.dispatchEvent(new Event("DOMContentLoaded"));
            }""")
            page.locator("#qualityTasks input[type=file]").wait_for(state="attached")
            wait_for_async_page(page, """async () => {
                const stats = document.querySelector("#qualityStats")?.textContent || "";
                const snapshot = await JingSouDownloadLedger.snapshot();
                return stats.includes("下载任务 1") &&
                    snapshot.rows.filter(row => [101, 102].includes(row.id)).length === 2;
            }""", timeout=5)
            page.evaluate("""async () => {
                const select = document.querySelector("#qualityTasks select");
                const input = document.querySelector("#qualityTasks input");
                const file = globalThis.__fixtureFile;
                const transfer = new DataTransfer();
                transfer.items.add(file);
                input.files = transfer.files;
                const decode = createImageBitmap;
                globalThis.createImageBitmap = file => new Promise(resolve => {
                    globalThis.finishDecode = () => decode(file).then(resolve);
                });
                globalThis.confirm = message => {
                    globalThis.verificationPrompt = message;
                    return true;
                };
                select.value = "101";
                input.dispatchEvent(new Event("change"));
                select.value = "102";
            }""")
            page.wait_for_function("typeof finishDecode === 'function'")
            page.evaluate("finishDecode()")
            check_readback = wait_for_async_page(page, """async () => {
                const rows = await JingSouDownloadLedger.checks();
                if (rows.length === 1) return {ok:true, rows:rows.map(row => ({
                    downloadId: row.downloadId, type: typeof row.downloadId
                }))};
                const output = document.querySelector("#qualityTasks span")?.textContent || "";
                return output.startsWith("核验失败：") ? {ok:false, error:output} : null;
            }""", timeout=5)
            assert check_readback.get("ok"), check_readback
            check_readback = check_readback["rows"]
            assert "#101" in page.evaluate("verificationPrompt")
            check_readback = page.evaluate("""async () => (await JingSouDownloadLedger.checks()).map(row => ({
                downloadId: row.downloadId, type: typeof row.downloadId
            }))""")
            print("DOWNLOAD_VERIFICATION_CHECK_READBACK=" + json.dumps(check_readback, sort_keys=True))
            assert check_readback == [{"downloadId": 101, "type": "number"}], (
                "verification check must persist exact numeric download ID 101; "
                f"readback={check_readback!r}"
            )

            identity_fence = page.evaluate("""async () => {
                const ledger = JingSouDownloadLedger;
                const snapshot = await ledger.snapshot();
                const attempt = snapshot.rows.find(row => row.id === 101);
                const saved = snapshot.checks.find(row => row.downloadId === 101);
                if (!attempt || !saved) return {ok:false, reason:"BASELINE_OR_CHECK_MISSING"};
                const diskItem = {id:101, state:"complete", exists:true,
                    bytesReceived:attempt.bytesReceived, totalBytes:attempt.totalBytes};
                const fields = [
                    ["taskId", "tampered-task"],
                    ["taskCreatedAt", Number(attempt.taskCreatedAt) + 1],
                    ["resultId", "tampered-result"],
                    ["sourceEngine", "bing"]
                ];
                const rejected = [];
                for (const [field, value] of fields) {
                    try {
                        const changed = {...saved, [field]:value};
                        delete changed.verificationReceipt;
                        changed.verificationReceipt = JingSouQualityCore.verificationReceipt(changed);
                        await ledger.putCheck(changed, attempt, diskItem);
                        rejected.push({field, rejected:false});
                    } catch (error) {
                        rejected.push({field, rejected:error?.message === "VERIFICATION_IDENTITY_MISMATCH",
                            error:String(error?.message || error)});
                    }
                }
                const after = await ledger.snapshot();
                const retained = after.checks.filter(row => row.downloadId === 101);
                return {ok:rejected.every(row => row.rejected) && retained.length === 1 &&
                    retained[0].verificationReceipt === saved.verificationReceipt,
                    rejected, checkCount:retained.length};
            }""")
            assert identity_fence.get("ok"), (
                "each of taskId/taskCreatedAt/resultId/sourceEngine must reject a tampered "
                f"verification input without replacing the persisted receipt: {identity_fence!r}"
            )
            print("DOWNLOAD_VERIFICATION_IDENTITY_FENCE=" + json.dumps(identity_fence, sort_keys=True))

            rejected = page.evaluate("""async () => {
                const ledger = JingSouDownloadLedger;
                await ledger.remove([101]);
                await ledger.put({id: 103, status: "downloading"});
                const results = await Promise.allSettled(
                    [101, 103].map(downloadId => ledger.putCheck({downloadId, status: "verified-pass"}))
                );
                return results.every(result => result.status === "rejected") &&
                    (await ledger.checks()).length === 0;
            }""")
            assert rejected, "removed or unfinished attempts must never gain verification evidence"
            missing_baseline = page.evaluate("""async () => {
                const ledger = JingSouDownloadLedger;
                await ledger.put({id: 105, status: "completed", bytesReceived: 10});
                const result = await Promise.allSettled([
                    ledger.putCheck({downloadId: 105, status: "verified-pass"})
                ]);
                return result[0].status === "rejected" &&
                    !(await ledger.checks()).some(row => row.downloadId === 105);
            }""")
            assert missing_baseline, "completed attempt must not accept file verification without an exact expected snapshot"

            exact = page.evaluate("""async () => {
                const ledger = JingSouDownloadLedger;
                await ledger.put({id: 104, status: "completed", bytesReceived: 10, totalBytes: 10});
                const initial = await ledger.snapshot();
                const attempt = initial.rows.find(r => r.id === 104);
                await ledger.putCheck({downloadId: 104, status: "verified-pass"}, attempt,
                    {id: 104, state: "complete", exists: true, bytesReceived: 10, totalBytes: 10});
                const saved = await ledger.snapshot();
                const signature = ledger.signature([104], saved.rows, saved.checks);
                await ledger.put({id: 104, status: "completed", bytesReceived: 11});
                const failures = await Promise.allSettled([
                    ledger.putCheck({downloadId: 104, status: "verified-pass"}, attempt),
                    ledger.remove([104], signature)
                ]);
                const current = await ledger.snapshot();
                const stillPresent = current.rows.some(r => r.id === 104) &&
                    current.checks.some(r => r.downloadId === 104);
                const removed = await ledger.remove([104], ledger.signature([104], current.rows, current.checks));
                return failures.every(x => x.status === "rejected") && stillPresent && removed.deleted === 1;
            }""")
            assert exact, "same ID with changed source evidence cannot accept stale verification or deletion"
            print("PASS selection locked during decode; cleared and unfinished attempts rejected; exact ledger evidence binding")
        finally:
            browser.close()


if __name__ == "__main__":
    run()
