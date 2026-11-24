// Parser metadata is data-only so site rules can be reviewed and customized separately.
globalThis.JingSouResultRules = {
  "bing-visual": { parser: "bing", itemSelector: "a.iusc" },
  "pinterest-lens": { parser: "pinterest", itemSelector: '[data-test-id="pin"],[data-test-id="pinWrapper"],[data-test-id="pin-card"],a[href*="/pin/"]' },
  yandex: { parser: "yandex", itemSelector: ".serp-item,[data-bem]" }, "yandex-ru": { parser: "yandex", itemSelector: ".serp-item,[data-bem]" }, "yandex-tr": { parser: "yandex", itemSelector: ".serp-item,[data-bem]" }, "yandex-kz": { parser: "yandex", itemSelector: ".serp-item,[data-bem]" }, "yandex-by": { parser: "yandex", itemSelector: ".serp-item,[data-bem]" }, "yandex-uz": { parser: "yandex", itemSelector: ".serp-item,[data-bem]" }, "yandex-az": { parser: "yandex", itemSelector: ".serp-item,[data-bem]" }, "yandex-ge": { parser: "yandex", itemSelector: ".serp-item,[data-bem]" }, "yandex-md": { parser: "yandex", itemSelector: ".serp-item,[data-bem]" }, "yandex-am": { parser: "yandex", itemSelector: ".serp-item,[data-bem]" },
  "google-lens": { parser: "lens", itemSelector: "a[href],img" }, "google-lens-hk": { parser: "lens", itemSelector: "a[href],img" }, "google-lens-jp": { parser: "lens", itemSelector: "a[href],img" }, "google-lens-uk": { parser: "lens", itemSelector: "a[href],img" }, "google-lens-de": { parser: "lens", itemSelector: "a[href],img" }, baidu: { parser: "baidu", itemSelector: "[data-objurl],[data-imgurl],.graph-image-card,.imgitem" }, tineye: { parser: "tineye", itemSelector: ".match,.match-row,[class*='result']" }, lenso: { parser: "lenso", itemSelector: "[class*='result'],[class*='image'],article" }, "sogou-visual": { parser: "sogou", itemSelector: ".imgbox,.img-item,[class*='img']" }
};

// Region candidates reuse parser metadata but keep their own source IDs.
for(const code of ["us","uk","de","fr","jp","ca","au","hk"]){
 globalThis.JingSouResultRules["bing-visual-"+code]=globalThis.JingSouResultRules["bing-visual"];
 globalThis.JingSouResultRules["bing-images-"+code]=globalThis.JingSouResultRules["bing-visual"];
}
for(const code of ["us","uk","de","fr","jp"]){
 globalThis.JingSouResultRules["pinterest-lens-"+code]=globalThis.JingSouResultRules["pinterest-lens"];
 globalThis.JingSouResultRules["pinterest-"+code]={...globalThis.JingSouResultRules["pinterest-lens"],parser:"pinterest-keyword"};
}
