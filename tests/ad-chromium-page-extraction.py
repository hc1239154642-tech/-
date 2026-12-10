"""Exercise webpage extraction with real Chromium tabs, scripting, storage and gallery startup.
All page/image fixtures are local data; provider traffic is blocked. This is not live-site or Windows acceptance.
"""
import base64, json, tempfile, time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
PNG = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=")
DATA = "data:image/png;base64," + base64.b64encode(PNG).decode()
HTML = """<!doctype html><html><head><title>Offline extraction fixture</title>
<style>#background-fixture{width:8px;height:8px;background-image:url('/fixture-background.png')}</style>
</head><body><h1>Offline fixture</h1><img id="inline-fixture" src="%s" alt="fixture"><div id="background-fixture"></div></body></html>""" % DATA

def until(context, fn, message, seconds=25):
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        value = fn()
        if value:
            return value
        if context.pages:
            context.pages[0].wait_for_timeout(100)
    raise AssertionError(message)

with tempfile.TemporaryDirectory() as profile, sync_playwright() as p:
    context = p.chromium.launch_persistent_context(
        profile, channel="chromium", headless=True,
        args=[
            "--disable-extensions-except=" + str(ROOT),
            "--load-extension=" + str(ROOT),
            "--no-sandbox",
            "--proxy-server=http://127.0.0.1:9",
            "--proxy-bypass-list=<-loopback>",
            "--disable-quic",
            "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1",
        ],
    )
    errors, external_requests = [], []
    def watch(page):
        page.on("pageerror", lambda error: errors.append({"url": page.url, "error": str(error)}))
    context.on("page", watch)
    def route(request):
        external_requests.append(request.request.url)
        if request.request.resource_type == "document" and "lens.google.com" in request.request.url:
            request.fulfill(status=200, content_type="text/html", body="<!doctype html><title>fixture host</title>")
        elif request.request.resource_type == "image" and request.request.url.endswith("/fixture-background.png"):
            request.fulfill(status=200, content_type="image/png", body=PNG)
        else:
            request.abort()
    context.route("https://**/*", route)
    worker = until(
        context,
        lambda: next((w for w in context.service_workers if w.url.endswith("/background.js")), None),
        "extension service worker did not start",
    )
    origin = worker.url.rsplit("/", 1)[0]
    worker.evaluate("async()=>{await recoveryStartup}")
    source = context.new_page()
    source.goto("https://lens.google.com/offline-extraction-fixture")
    source.set_content(HTML, wait_until="load")
    source.wait_for_function("()=>document.querySelector('#inline-fixture')?.complete")
    source_tab = worker.evaluate("""async()=>{
      const rows=await chrome.tabs.query({url:'https://lens.google.com/*'});
      const tab=rows.find(x=>x.url.includes('/offline-extraction-fixture'));
      if(!tab)throw Error('source tab missing');
      return tab;
    }""")
    assert source_tab["id"] >= 0 and source_tab["url"].startswith("https://lens.google.com/")
    result = worker.evaluate("""async tab=>{
      const receipt=await extractPageImages(tab);
      const saved=await chrome.storage.local.get(['extractedImages','pageImageExtractionDiagnostics']);
      const gallery=await chrome.tabs.get(receipt.galleryTabId);
      return {receipt,saved,gallery,expectedGallery:chrome.runtime.getURL('gallery.html')};
    }""", source_tab)
    assert result["receipt"]["count"] >= 2, result["receipt"]
    assert result["receipt"]["diagnosticPersisted"] is True, result["receipt"]
    assert result["gallery"]["id"] == result["receipt"]["galleryTabId"]
    actual_gallery_url = result["gallery"].get("url") or result["gallery"].get("pendingUrl")
    assert actual_gallery_url == result["expectedGallery"], {
        "galleryTabId": result["gallery"].get("id"),
        "url": result["gallery"].get("url"),
        "pendingUrl": result["gallery"].get("pendingUrl"),
        "expected": result["expectedGallery"],
    }
    payload = result["saved"]["extractedImages"]
    assert payload["sourceTabId"] == source_tab["id"]
    assert payload["pageUrl"] == source_tab["url"]
    assert payload["images"] and all(x.get("url") for x in payload["images"])
    traces = result["saved"]["pageImageExtractionDiagnostics"]
    assert len(traces) == 1 and traces[0]["status"] == "SUCCEEDED", traces
    assert [x["name"] for x in traces[0]["phases"]] == [
        "source_tab", "dom_extraction", "storage_lock", "storage_snapshot",
        "storage_write", "storage_readback", "gallery_tab_create", "gallery_tab_verify",
    ]
    assert all(x["status"] == "PASS" for x in traces[0]["phases"])
    trace_text = json.dumps(traces, ensure_ascii=False)
    for private in ["lens.google.com", "Offline extraction fixture", DATA, "fixture"]:
        assert private not in trace_text, private
    gallery_page = until(
        context,
        lambda: next((page for page in context.pages if page.url == result["expectedGallery"]), None),
        "verified gallery tab did not become a real Chromium page",
    )
    gallery_page.wait_for_load_state("domcontentloaded")
    assert not errors, errors
    assert all(url.startswith('https://lens.google.com/') for url in external_requests), external_requests
    print("PASS native Chromium extraction: real source tab -> scripting DOM collection -> chrome.storage write/readback -> exact gallery tab", flush=True)
    print("PASS native phase diagnostics: eight ordered PASS phases, no source URL/title/image bytes in diagnostic record", flush=True)
    print("PASS offline egress guard: only local fixture host requests were intercepted; provider and Windows acceptance not claimed", flush=True)
    context.close()
