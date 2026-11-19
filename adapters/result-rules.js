// Parser metadata is data-only so site rules can be reviewed and customized separately.
globalThis.JingSouResultRules = {
  "bing-visual": { parser: "bing", itemSelector: "a.iusc" },
  yandex: { parser: "yandex", itemSelector: ".serp-item,[data-bem]" }, "yandex-ru": { parser: "yandex", itemSelector: ".serp-item,[data-bem]" }, "yandex-tr": { parser: "yandex", itemSelector: ".serp-item,[data-bem]" }, "yandex-kz": { parser: "yandex", itemSelector: ".serp-item,[data-bem]" },
  "google-lens": { parser: "lens", itemSelector: "a[href],img" }, baidu: { parser: "baidu", itemSelector: "[data-objurl],[data-imgurl],.graph-image-card,.imgitem" }, tineye: { parser: "tineye", itemSelector: ".match,.match-row,[class*='result']" }, lenso: { parser: "lenso", itemSelector: "[class*='result'],[class*='image'],article" }
};
