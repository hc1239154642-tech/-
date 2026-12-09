#!/usr/bin/env python3
"""Execute the production collectImagesFromTab page parser against provider-shaped DOM fixtures."""
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BG = (ROOT / "background.js").read_text(encoding="utf-8")
START = BG.index("async function collectImagesFromTab(")
END = BG.index("// P1/P0 diagnostic snapshot", START)
COLLECTOR = BG[START:END]

RULES = {
    "saucenao": {"parser": "saucenao", "itemSelector": ".resulttable", "continuation": "explicit-link-only"},
    "ascii2d": {"parser": "ascii2d", "itemSelector": "div.row.item-box", "continuation": "explicit-link-only"},
    "iqdb": {"parser": "iqdb", "itemSelector": "#pages > div > table,#more1 > div.pages > div > table", "continuation": "explicit-link-only"},
    "tineye": {"parser": "tineye", "itemSelector": ".match,.match-row", "continuation": "explicit-link-only"},
    "google-lens": {"parser": "lens", "itemSelector": "a[href],img"},
    "yandex": {"parser": "yandex", "itemSelector": ".serp-item,[data-bem]"},
    "pinterest-lens": {"parser": "pinterest", "itemSelector": '[data-test-id="pin"],a[href*="/pin/"]'},
    "lenso": {"parser": "lenso", "itemSelector": "[class*='result'],[class*='image'],article"},
}

SAUCENAO = """<!doctype html><html><body>
<img class="site-logo" src="https://saucenao.com/logo.png" alt="logo">
<div class="upload-preview"><img src="https://user-content.invalid/query.jpg" alt="uploaded query"></div>
<div class="resulttable">
  <div class="resultimage" title="Index 5"><img src="https://img1.saucenao.com/result/thumb-a.jpg" alt="match"></div>
  <div class="resultcontent"><div class="resulttitle"><a href="https://www.pixiv.net/artworks/12345">Illustration title</a></div></div>
  <div class="resultsimilarityinfo">98.7%</div>
</div>
<div class="resulttable"><div class="resultimage"></div><div class="resultcontent"><div class="resulttitle">incomplete</div></div></div>
</body></html>"""

ASCII2D = """<!doctype html><html><body>
<img src="https://ascii2d.net/assets/logo.png" alt="logo">
<div class="row item-box">
  <div class="item-image"><img src="/data/thumb/a.jpg" alt="result"></div>
  <div class="detail-box gray-link">
    <div class="hash">0123456789abcdef</div>
    <h6><a href="https://www.pixiv.net/artworks/5678">Artwork title</a><a href="https://www.pixiv.net/users/90">Artist</a></h6>
    <small>1200x800 JPEG</small>
  </div>
</div>
<div class="row item-box"><div class="detail-box gray-link"><h6>no image</h6></div></div>
</body></html>"""

TINEYE = """<!doctype html><html><body>
<img src="https://tineye.com/assets/logo.png" alt="logo">
<div class="match">
  <a href="https://cdn.example.com/match/full.jpg"><img src="https://tineye.com/thumbs/match.jpg" alt="match"></a>
  <a href="https://publisher.example.com/source/123">Publisher source</a>
</div>
<div class="match"><div>incomplete</div></div>
</body></html>"""

IQDB = """<!doctype html><html><body>
<div id="pages"><div>
  <table id="query"><tr><td><img src="/userdata/query.jpg"></td></tr></table>
  <table id="best">
    <tr><th>Best match</th></tr>
    <tr><td><a href="https://danbooru.donmai.us/posts/100"><img src="//iqdb.org/thumbs/best.jpg"></a></td></tr>
    <tr><td><img alt="Danbooru"> Danbooru <a href="https://www.pixiv.net/artworks/101">Pixiv mirror</a></td></tr>
    <tr><td>1200x800 240 KB</td></tr>
    <tr><td>96.5% similarity</td></tr>
  </table>
</div></div>
<div id="more1"><div class="pages"><div>
  <table id="more">
    <tr><th>Additional match</th></tr>
    <tr><td><a href="https://gelbooru.com/index.php?page=post&amp;s=view&amp;id=200"><img src="/thumbs/more.jpg"></a></td></tr>
    <tr><td><img alt="Gelbooru"> Gelbooru</td></tr>
    <tr><td>900x600 180 KB</td></tr>
    <tr><td>82.1% similarity</td></tr>
  </table>
</div></div></div>
</body></html>"""

IQDB_EMPTY = """<!doctype html><html><body><div id="pages"><div>
<table><tr><td><img src="/userdata/query.jpg"></td></tr></table>
<table><tr><th>No relevant matches</th></tr><tr><td></td></tr><tr><td></td></tr><tr><td></td></tr><tr><td></td></tr></table>
</div></div></body></html>"""


def check(condition, label):
    if not condition:
        raise AssertionError(label)
    print("PASS", label)


def run_case(browser, url, html, engine_id, name):
    page = browser.new_page()
    page.route("**/*", lambda route: route.abort())
    page.set_content(f'<base href="{url}">{html}')
    result = page.evaluate(r"""async ([source, rules, engineId, engineName, expectedUrl]) => {
      globalThis.JingSouResultRules = rules;
      const loc = new URL(expectedUrl);
      const doc = new Proxy(document, {get(target,key){if(key==='location')return loc;const value=Reflect.get(target,key,target);return typeof value==='function'?value.bind(target):value;}});
      const executePageScript = async (_tab, _context, spec) => [{result: await spec.func(...(spec.args || []))}];
      const executeReadAfterNavigation = async (_tab, operation) => operation();
      const factory = new Function('executePageScript','executeReadAfterNavigation','location','document', source + '\nreturn collectImagesFromTab;');
      const collect = factory(executePageScript, executeReadAfterNavigation, loc, doc);
      return collect(1, {id:engineId,name:engineName}, {primeScroll:false,expectedUrl:loc.href});
    }""", [COLLECTOR, RULES, engine_id, name, url])
    page.close()
    return result


with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, args=["--no-sandbox"])
    r = run_case(browser, "https://saucenao.com/search.php?db=999", SAUCENAO, "saucenao", "SauceNAO")
    check(len(r) == 1, "SauceNAO only complete resulttable records; excludes upload preview/logo/incomplete cards")
    check(r[0]["sourcePage"] == "https://www.pixiv.net/artworks/12345", "SauceNAO source page is separate from thumbnail")
    check("98.7%" in r[0]["sourceText"], "SauceNAO similarity evidence retained")

    r = run_case(browser, "https://ascii2d.net/search/color/fixture", ASCII2D, "ascii2d", "Ascii2D")
    check(len(r) == 1, "Ascii2D parses only div.row.item-box records and excludes site logo")
    check(r[0]["url"].startswith("https://ascii2d.net/data/thumb/"), "Ascii2D relative thumbnail resolved against provider")
    check(r[0]["sourcePage"] == "https://www.pixiv.net/artworks/5678", "Ascii2D source page extracted from detail-box links")
    check("0123456789abcdef" in r[0]["sourceText"], "Ascii2D hash/detail evidence retained")

    r = run_case(browser, "https://tineye.com/search/fixture", TINEYE, "tineye", "TinEye")
    check(len(r) == 1, "TinEye strict match parser excludes logo and incomplete match cards")
    check(r[0]["sourcePage"] == "https://publisher.example.com/source/123", "TinEye source page is not confused with direct image URL")
    check(r[0]["originalCandidateUrl"] == "https://cdn.example.com/match/full.jpg", "TinEye direct image URL remains an unverified original candidate")

    r = run_case(browser, "https://iqdb.org/?url=https%3A%2F%2Fiqdb.org%2Fuserdata%2Fquery.jpg", IQDB, "iqdb", "IQDB")
    check(len(r) == 2, "IQDB skips query-image table and parses primary plus #more1 matches")
    check(all("userdata/query.jpg" not in item["url"] for item in r), "IQDB uploaded query image never appears as a result")
    check(r[0]["sourcePage"] == "https://danbooru.donmai.us/posts/100", "IQDB primary source page extracted")
    check("96.5%" in r[0]["sourceText"], "IQDB similarity evidence retained")
    check("pixiv.net/artworks/101" in r[0]["sourceText"], "IQDB secondary source evidence retained")

    r = run_case(browser, "https://iqdb.org/?url=https%3A%2F%2Fiqdb.org%2Fuserdata%2Fquery.jpg", IQDB_EMPTY, "iqdb", "IQDB")
    check(len(r) == 0, "IQDB no-relevant-matches page returns no false results")

    landing = """<!doctype html><html><body>
      <header><img src="https://static.example/logo.png" alt="logo"></header>
      <main><img src="https://static.example/promo.jpg" width="1200" height="800" alt="homepage promotion"></main>
    </body></html>"""
    r = run_case(browser, "https://lens.google.com/", landing, "google-lens", "Google Lens")
    check(len(r) == 0, "Google Lens landing page rejects unrelated site chrome and promotional images")
    r = run_case(browser, "https://yandex.com/images/", landing, "yandex", "Yandex")
    check(len(r) == 0, "Yandex image landing page without a result route rejects unrelated images")
    r = run_case(browser, "https://www.pinterest.com/", landing, "pinterest-lens", "Pinterest Lens")
    check(len(r) == 0, "Pinterest home page is not misclassified as a Lens result page")
    r = run_case(browser, "https://lenso.ai/", landing, "lenso", "Lenso")
    check(len(r) == 0, "Lenso home page is not misclassified as a search result page")
    browser.close()
print("TOTAL 16/16")
