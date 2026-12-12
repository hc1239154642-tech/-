// Site-specific result rules. Selectors are parser hints, not proof of a match.
// The runtime parser validates each result card and keeps the upload preview out.
globalThis.JingSouResultRules = {
  "bing-visual": { parser: "bing", itemSelector: "a.iusc" },
  "pinterest-lens": { parser: "pinterest", itemSelector: '[data-test-id="pin"],[data-test-id="pinWrapper"],[data-test-id="pin-card"],a[href*="/pin/"]' },
  yandex: { parser: "yandex", itemSelector: ".serp-item,[data-bem]" },
  "yandex-ru": { parser: "yandex", itemSelector: ".serp-item,[data-bem]" },
  "yandex-tr": { parser: "yandex", itemSelector: ".serp-item,[data-bem]" },
  "yandex-kz": { parser: "yandex", itemSelector: ".serp-item,[data-bem]" },
  "yandex-kz-reverse-images": { parser: "yandex", itemSelector: ".serp-item,[data-bem]" },
  "yandex-by": { parser: "yandex", itemSelector: ".serp-item,[data-bem]" },
  "yandex-uz": { parser: "yandex", itemSelector: ".serp-item,[data-bem]" },
  "yandex-az": { parser: "yandex", itemSelector: ".serp-item,[data-bem]" },
  "yandex-md": { parser: "yandex", itemSelector: ".serp-item,[data-bem]" },
  "yandex-am": { parser: "yandex", itemSelector: ".serp-item,[data-bem]" },
  "google-lens": { parser: "lens", itemSelector: "a[href],img" },
  "google-lens-hk": { parser: "lens", itemSelector: "a[href],img" },
  "google-lens-jp": { parser: "lens", itemSelector: "a[href],img" },
  "google-lens-uk": { parser: "lens", itemSelector: "a[href],img" },
  "google-lens-de": { parser: "lens", itemSelector: "a[href],img" },
  baidu: { parser: "baidu", itemSelector: "[data-objurl],[data-imgurl],.graph-image-card,.imgitem" },
  // Public GET/DOM probe 2026-12-02: 30 result-card candidates on image.baidu.com.
  // The runtime still validates a real image + source anchor before admitting a card.
  "baidu-images": { parser: "baidu", itemSelector: ".cos-masonry-container-item,.img-cell-w6C5O" },
  // Separate keyword-image routes: do not reuse the unrelated legacy visual-search selector.
  "sogou-images": { parser: "sogou-images", itemSelector: ".img-layout" },
  "so-images": { parser: "so-images", itemSelector: ".cell" },
  tineye: { parser: "tineye", itemSelector: ".match,.match-row", continuation: "explicit-link-only", continuationEvidence: "https://tineye.com/faq/", continuationNote: "Sort controls are not pagination; follow only a visible explicit next-page link." },
  lenso: {
    parser: "lenso", itemSelector: "[class*='result'],[class*='image'],article",
    continuation: "expand-only",
    continuationEvidence: "https://api.lenso.ai/en/faq/about-lenso",
    continuationNote: "Expand a category only when exactly one Show more control is visible. Do not auto-open results or scroll a guessed panel; panel-specific continuation remains manual until a stable panel selector is verified."
  },
  saucenao: {
    parser: "saucenao", itemSelector: ".resulttable", continuation: "explicit-link-only",
    parserReference: "https://pub.dev/documentation/flutter_saucenao_img_search/latest/flutter_saucenao_img_search/HtmlSearchResultItem/HtmlSearchResultItem.fromElement.html",
    parserReferenceType: "community-parser-reference",
    continuationNote: "No site-specific next-page contract is verified; only follow a visible explicit next-page link."
  },
  ascii2d: {
    parser: "ascii2d", itemSelector: "div.row.item-box", continuation: "explicit-link-only",
    parserReference: "https://pic-image-search.kituin.fun/model/ascii2d/",
    parserReferenceType: "community-parser-reference",
    continuationEvidence: "https://pic-image-search.kituin.fun/engines/ascii2d/",
    continuationNote: "Color and bovw are alternate search modes, not pagination; do not auto-switch modes."
  },
  iqdb: {
    parser: "iqdb", itemSelector: "#pages > div > table,#more1 > div.pages > div > table", continuation: "explicit-link-only",
    parserReference: "https://pic-image-search.kituin.fun/model/iqdb/",
    parserReferenceType: "community-parser-reference",
    continuationEvidence: "https://pic-image-search.kituin.fun/model/iqdb/",
    continuationNote: "The #more1 additional-match section is on the same result document; do not invent a page parameter."
  },
  // Existing production selectors, not newly observed live DOM. Do not
  // promote generic route-only images or guessed dynamic controls to results.
  "znzmo-visual": { parser: "design-image-search", itemSelector: "[data-testid='image-search-results'],[class*='ImageSearchResult'],[class*='image-search-result'],[class*='sotu-result'],[class*='sotu_result']", continuation: "explicit-link-only", continuationNote: "Conservative local policy; actual pagination contract unknown." },
  "jjkjnet-visual": { parser: "design-image-search", itemSelector: "[data-testid='image-search-results'],[class*='ImageSearchResult'],[class*='image-search-result'],[class*='sotu-result'],[class*='sotu_result']", continuation: "explicit-link-only", continuationNote: "Conservative local policy; actual pagination contract unknown." },
  "sogou-visual": { parser: "sogou", itemSelector: ".imgbox,.img-item", continuation: "explicit-link-only", continuationNote: "Conservative local policy; actual pagination contract unknown." }
};

// Main keyword entries and exact region candidates share the same parser
// metadata; the caller retains the requested engine ID. No fuzzy aliases.
globalThis.JingSouResultRules["bing-images"] = globalThis.JingSouResultRules["bing-visual"];

// Google Images keyword routes use the dedicated Google result-page extractor
// in collectImagesFromTab. Register that contract explicitly so the 104-engine
// audit does not confuse a runtime parser path with a missing adapter.
globalThis.JingSouResultRules["google-images"] = {
  parser: "google-images",
  itemSelector: "img",
  continuation: "legacy-guarded",
  continuationNote: "Google Images extraction is handled by the guarded Google result-page branch; this is not a verified pagination contract."
};
for (const code of ["hk", "jp", "uk", "de", "fr", "ca", "au"]) {
  globalThis.JingSouResultRules["google-" + code + "-images"] = globalThis.JingSouResultRules["google-images"];
}

// Yandex keyword-image routes use the same provider DOM/state parser as
// Yandex reverse-image results. Keep Georgia excluded: its entry is manual-only.
globalThis.JingSouResultRules["yandex-images"] = globalThis.JingSouResultRules.yandex;
for (const code of ["ru", "tr", "kz", "by", "uz", "az", "md", "am"]) {
  globalThis.JingSouResultRules["yandex-" + code + "-images"] = globalThis.JingSouResultRules.yandex;
}
globalThis.JingSouResultRules["pinterest"] = { ...globalThis.JingSouResultRules["pinterest-lens"], parser: "pinterest-keyword" };
for (const code of ["us", "uk", "de", "fr", "jp", "ca", "au", "hk"]) {
  globalThis.JingSouResultRules["bing-visual-" + code] = globalThis.JingSouResultRules["bing-visual"];
  globalThis.JingSouResultRules["bing-images-" + code] = globalThis.JingSouResultRules["bing-visual"];
}
for (const code of ["us", "uk", "de", "fr", "jp"]) {
  globalThis.JingSouResultRules["pinterest-lens-" + code] = globalThis.JingSouResultRules["pinterest-lens"];
  globalThis.JingSouResultRules["pinterest-" + code] = globalThis.JingSouResultRules["pinterest"];
}

// Resolve effective parser metadata without turning family references into
// site-specific observations. Keep the explicit registry (and original ID) intact.
globalThis.JingSouResolveResultRule = function(id) {
  if(typeof id !== "string") return null;
  const rules=globalThis.JingSouResultRules;
  if(Object.hasOwn(rules,id)) return rules[id];
  if(["google-lens-fr","google-lens-ca","google-lens-au"].includes(id)) return rules["google-lens"];
  return null;
};
