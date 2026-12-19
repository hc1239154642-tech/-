"""Exercise webpage extraction with real Chromium tabs, scripting, storage and gallery startup.
All page/image fixtures are local data; provider traffic is blocked. This is not live-site or Windows acceptance.
"""
import base64, json, tempfile, time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
PNG = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=")
DATA = "data:image/png;base64," + base64.b64encode(PNG).decode()
FRAME_HTML = """<!doctype html><html><head><title>Same-origin iframe fixture</title><style>#frame-bg{width:8px;height:8px;background-image:url('/fixture-frame-bg.png')}</style></head><body><div id="frame-bg"></div><img id="iframe-image" src="/fixture-frame.png" width="5" height="5" alt="iframe fixture"></body></html>"""
HTML = """<!doctype html><html><head><title>Offline extraction fixture</title>
<meta property="og:image" content="/fixture-og.png">
<script type="application/ld+json">{"@context":"https://schema.org","@type":"ImageObject","image":"/fixture-jsonld.png"}</script>
<style>#background-fixture{width:8px;height:8px;background-image:url('/fixture-background.png')}</style>
</head><body><h1>Offline fixture</h1><img id="inline-fixture" src="%s" alt="fixture">
<img id="lazy-fixture" data-src="/fixture-lazy.png" width="7" height="7" alt="lazy fixture">
<picture><source srcset="/fixture-picture.webp 1200w"><img id="picture-fixture" src="/fixture-picture-thumb.jpg" width="7" height="7" alt="picture fixture"></picture>
<img id="responsive-fixture" src="/fixture-responsive-small.jpg" srcset="/fixture-responsive-small.jpg 320w, /fixture-responsive-large.jpg 1200w" width="7" height="7" alt="responsive fixture">
<div id="background-fixture"></div><div id="shadow-host"></div>
<iframe id="same-origin-frame" src="/offline-iframe-document"></iframe>
<script>
const shadow=document.querySelector('#shadow-host').attachShadow({mode:'open'});
shadow.innerHTML='<style>.shadow-bg{width:8px;height:8px;background-image:url("/fixture-shadow-bg.png")}</style><img id="shadow-image" src="/fixture-shadow.png" width="6" height="6" alt="shadow fixture"><div class="shadow-bg"></div>';
</script></body></html>""" % DATA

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
        if request.request.resource_type == "document" and request.request.url.endswith("/offline-iframe-document"):
            request.fulfill(status=200, content_type="text/html", body=FRAME_HTML)
        elif request.request.resource_type == "document" and "lens.google.com" in request.request.url:
            request.fulfill(status=200, content_type="text/html", body="<!doctype html><title>fixture host</title>")
        elif request.request.resource_type == "document" and any(host in request.request.url for host in ("in.pinterest.com", "www.pinterest.com", "uk.pinterest.com", "de.pinterest.com", "fr.pinterest.com", "jp.pinterest.com")):
            request.fulfill(status=200, content_type="text/html", body="<!doctype html><title>offline Pinterest fixture</title>")
        elif request.request.resource_type == "image" and request.request.url.endswith((
            "/fixture-background.png", "/fixture-shadow.png", "/fixture-frame.png",
            "/fixture-shadow-bg.png", "/fixture-frame-bg.png", "/fixture-lazy.png",
            "/fixture-picture.webp", "/fixture-picture-thumb.jpg",
            "/fixture-responsive-small.jpg", "/fixture-responsive-large.jpg",
        )):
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
    source.wait_for_function("()=>document.querySelector('#inline-fixture')?.complete && document.querySelector('#same-origin-frame')?.contentDocument?.querySelector('#iframe-image')?.complete && document.querySelector('#shadow-host')?.shadowRoot?.querySelector('#shadow-image')")
    frame_probe = source.evaluate("""() => {
      const frame = document.querySelector('#same-origin-frame');
      const child = frame?.contentDocument;
      const image = child?.querySelector('#iframe-image');
      return {
        topOrigin: location.origin,
        frameSrc: frame?.src || '',
        childOrigin: (() => { try { return child?.location.origin || ''; } catch (error) { return 'blocked:' + String(error); } })(),
        childUrl: child?.URL || '',
        childBaseURI: child?.baseURI || '',
        imageSrc: image?.src || '',
        imageCurrentSrc: image?.currentSrc || '',
        imageComplete: image?.complete ?? false,
        imageNaturalWidth: image?.naturalWidth ?? 0
      };
    }""")
    print("SAME_ORIGIN_IFRAME_PROBE=" + json.dumps(frame_probe, ensure_ascii=False))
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
    image_urls = [row["url"] for row in payload["images"]]
    assert any("/fixture-shadow.png" in url for url in image_urls), image_urls
    assert any("/fixture-frame.png" in url for url in image_urls), image_urls
    assert any("/fixture-lazy.png" in url for url in image_urls), image_urls
    candidate_urls = [url for row in payload["images"] for url in row.get("originalCandidateUrls", [])]
    # Chromium promotes the selected <picture>/srcset resource to currentSrc.
    # It is then the collected image URL, not a distinct unverified candidate.
    observed_urls = image_urls + candidate_urls
    assert any("/fixture-picture.webp" in url for url in observed_urls), observed_urls
    assert any("/fixture-responsive-large.jpg" in url for url in observed_urls), observed_urls
    assert any("/fixture-shadow-bg.png" in url for url in image_urls), image_urls
    assert any("/fixture-frame-bg.png" in url for url in image_urls), image_urls
    metadata = [row for row in payload["images"] if row.get("publisherMetadataCandidate")]
    assert any("Open Graph/Twitter meta" in row.get("publisherMetadataSources", []) for row in metadata), metadata
    assert any("JSON-LD image" in row.get("publisherMetadataSources", []) for row in metadata), metadata
    assert all(row.get("candidateKind") == "publisher-metadata" and row.get("candidateConfidence") == "low" and row.get("originalUrl") == "" for row in metadata), metadata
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

    # Exercise the production Pinterest result-card parser on offline real Chromium pages.
    # Pin card selectors are historical contracts; generic home-page images must never leak.
    PINTEREST_HTML = """<!doctype html><html><body>
      <div data-test-id="pinWrapper"><a href="/pin/111111111/"><img id="pin-a"
        src="https://i.pinimg.com/236x/aa/bb/abcdefabcdefabcdefabcdefabcdefab.jpg"
        style="width:52px;height:18px" srcset="https://i.pinimg.com/236x/aa/bb/abcdefabcdefabcdefabcdefabcdefab.jpg 236w, https://i.pinimg.com/736x/aa/bb/abcdefabcdefabcdefabcdefabcdefab.jpg 736w, https://i.pinimg.com/originals/aa/bb/abcdefabcdefabcdefabcdefabcdefab.jpg 1600w"
        sizes="1px" width="240" height="360" alt="Pin A"></a></div>
      <div data-test-id="pin"><a href="/pin/222222222/"><img
        src="https://i.pinimg.com/236x/bb/cc/bcdefabcdefabcdefabcdefabcdefabc.jpg"
        width="240" height="360" style="width:52px;height:18px" alt="Pin B"></a></div>
      <a href="/pin/333333333/"><img
        src="https://i.pinimg.com/236x/cc/dd/cdefabcdefabcdefabcdefabcdefabcd.jpg"
        width="240" height="360" style="width:52px;height:18px" alt="Pin C"></a>
      <div data-test-id="pinWrapper"><a href="/pin/444444444/"><img
        src="https://i.pinimg.com/236x/dd/ee/defabcdefabcdefabcdefabcdefabcde.jpg"
        width="40" height="40" alt="small decoration"></a></div>
      <div data-test-id="pinWrapper"><a href="/pin/not-a-number/"><img
        src="https://i.pinimg.com/236x/ee/ff/efabcdefabcdefabcdefabcdefabcdef.jpg"
        width="240" height="360" alt="invalid pin"></a></div>
      <img id="unrelated-home-image" src="https://i.pinimg.com/236x/ff/aa/unrelated-home-image.jpg"
        width="300" height="400" alt="unrelated recommendation">
    </body></html>"""

    def collect_pinterest(url, engine_id, engine_name="Pinterest Lens"):
        pin_page = context.new_page()
        pin_page.goto(url, wait_until="domcontentloaded")
        pin_page.set_content(PINTEREST_HTML, wait_until="load")
        assert pin_page.url == url, (pin_page.url, url)
        result = worker.evaluate("""async ({url, engineId, engineName}) => {
          const tabs = await chrome.tabs.query({});
          const tab = tabs.find(item => item.url === url);
          if (!tab) throw new Error("PINTEREST_FIXTURE_TAB_NOT_FOUND");
          const rule = globalThis.JingSouResolveResultRule?.(engineId) ||
            globalThis.JingSouResultRules?.[engineId] || null;
          const [probe] = await chrome.scripting.executeScript({
            target: {tabId: tab.id},
            func: selector => ({
              href: location.href, hostname: location.hostname, pathname: location.pathname,
              cardCount: selector ? document.querySelectorAll(selector).length : -1,
              pinLinks: document.querySelectorAll("a[href*='/pin/']").length,
              imageCount: document.images.length,
              pinHrefs: [...document.querySelectorAll("a[href*='/pin/']")].map(a => a.href),
              firstImage: document.images[0] ? {src: document.images[0].src, width: document.images[0].width, height: document.images[0].height} : null
            }),
            args: [rule?.itemSelector || ""]
          });
          const rows = await collectImagesFromTab(tab.id, {id: engineId, name: engineName}, {primeScroll: false});
          return {rows, diagnostic: {tabUrl: tab.url, rule, page: probe?.result || null}};
        }""", {"url": url, "engineId": engine_id, "engineName": engine_name})
        return pin_page, result

    regions = [
        ("in.pinterest.com", "pinterest-lens", "/lens-search/"),
        ("www.pinterest.com", "pinterest-lens-us", "/lens-search/"),
        ("uk.pinterest.com", "pinterest-lens-uk", "/uk/lens-search/"),
        ("de.pinterest.com", "pinterest-lens-de", "/de/lens-search/"),
        ("fr.pinterest.com", "pinterest-lens-fr", "/fr/lens-search/"),
        ("jp.pinterest.com", "pinterest-lens-jp", "/jp/lens-search/"),
    ]
    for host, engine_id, path in regions:
        url = "https://" + host + path
        pin_page, result = collect_pinterest(url, engine_id)
        rows = result['rows']
        assert len(rows) == 3, (host, result)
        assert all(row.get("engineId") == engine_id and row.get("sourceEngine") == "Pinterest Lens" for row in rows), (host, rows)
        assert all("/pin/" in row.get("sourcePage", "") for row in rows), (host, rows)
        assert any("/originals/" in row.get("originalUrl", "") or any("/originals/" in x for x in row.get("originalCandidateUrls", [])) for row in rows), (host, rows)
        assert not any("unrelated-home-image" in row.get("url", "") for row in rows), (host, rows)
        pin_page.close()

    keyword_url = "https://in.pinterest.com/search/pins/?q=blue%20chair"
    keyword_page, keyword_result = collect_pinterest(keyword_url, "pinterest", "Pinterest")
    keyword_rows = keyword_result['rows']
    assert len(keyword_rows) == 3, keyword_result
    assert all(row.get("engineId") == "pinterest" and row.get("sourceEngine") == "Pinterest" for row in keyword_rows), keyword_rows
    keyword_page.close()

    home_page, home_result = collect_pinterest("https://in.pinterest.com/", "pinterest-lens")
    home_rows = home_result['rows']
    assert home_rows == [], home_result
    home_page.close()
    print("PASS Pinterest Lens result parser: six regional hosts retain three valid Pin cards with engine/source provenance", flush=True)
    print("PASS Pinterest keyword parser: search/pins results retained under the keyword engine", flush=True)
    print("PASS Pinterest homepage guard: unrelated recommendations are not admitted as Lens results", flush=True)

    assert not errors, errors
    allowed_prefixes = (
        "https://lens.google.com/", "https://i.pinimg.com/",
        "https://in.pinterest.com/", "https://www.pinterest.com/",
        "https://uk.pinterest.com/", "https://de.pinterest.com/",
        "https://fr.pinterest.com/", "https://jp.pinterest.com/",
    )
    assert all(url.startswith(allowed_prefixes) for url in external_requests), external_requests
    print("PASS native Chromium extraction: inline/lazy/srcset/picture images, CSS backgrounds, open Shadow DOM, same-origin iframe, OG and JSON-LD low-confidence metadata -> storage readback -> exact gallery tab", flush=True)
    print("PASS native phase diagnostics: eight ordered PASS phases, no source URL/title/image bytes in diagnostic record", flush=True)
    print("PASS offline egress guard: only local fixture host requests were intercepted; provider and Windows acceptance not claimed", flush=True)
    context.close()
