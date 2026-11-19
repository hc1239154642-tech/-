const ENGINE_CATALOG = [
  { id: "google-lens", name: "Google Lens", category: "reverse", mode: "url", color: "#4285f4", template: "https://lens.google.com/uploadbyurl?url={imageUrl}" },
  { id: "bing-visual", name: "Bing 视觉搜索", category: "reverse", mode: "url", color: "#008373", template: "https://www.bing.com/images/searchbyimage/upload?cbir=sbi&imgurl={imageUrl}" },
  { id: "yandex", name: "Yandex 国际", category: "reverse", mode: "url", color: "#fc3f1d", template: "https://yandex.com/images/search?rpt=imageview&url={imageUrl}" },
  { id: "yandex-ru", name: "Yandex 俄罗斯", category: "reverse", mode: "url", color: "#fc3f1d", template: "https://ya.ru/images/search?rpt=imageview&url={imageUrl}" },
  { id: "yandex-tr", name: "Yandex 土耳其", category: "reverse", mode: "url", color: "#fc3f1d", template: "https://yandex.com.tr/images/search?rpt=imageview&url={imageUrl}" },
  { id: "yandex-kz", name: "Yandex 哈萨克斯坦", category: "reverse", mode: "url", color: "#fc3f1d", template: "https://yandex.kz/images/search?rpt=imageview&url={imageUrl}" },
  { id: "tineye", name: "TinEye", category: "reverse", mode: "url", color: "#235a9f", template: "https://tineye.com/search?url={imageUrl}" },
  { id: "baidu", name: "百度识图", category: "reverse", mode: "assist", color: "#2932e1", home: "https://graph.baidu.com/pcpage/index?tpl_from=pc" },
  { id: "lenso", name: "Lenso.ai", category: "reverse", mode: "assist", color: "#6c4cff", home: "https://lenso.ai/zh" },
  { id: "lianty", name: "链图云", category: "reverse", mode: "assist", color: "#24a37c", home: "https://m.lianty.com/imageSearch" },
  { id: "saucenao", name: "SauceNAO", category: "reverse", mode: "assist", color: "#a41919", home: "https://saucenao.com/" },
  { id: "ascii2d", name: "Ascii2D", category: "reverse", mode: "assist", color: "#555555", home: "https://ascii2d.net/" },
  { id: "iqdb", name: "IQDB", category: "reverse", mode: "assist", color: "#1f5984", home: "https://iqdb.org/" },
  { id: "3d66-image", name: "3D溜溜 AI搜图", category: "reverse", mode: "assist", color: "#ff7200", home: "https://www.3d66.com/" },

  { id: "google-images", name: "Google 图片", category: "keyword", mode: "keyword", color: "#4285f4", template: "https://www.google.com/search?tbm=isch&q={query}" },
  { id: "bing-images", name: "Bing 图片", category: "keyword", mode: "keyword", color: "#008373", template: "https://www.bing.com/images/search?q={query}" },
  { id: "baidu-images", name: "百度图片", category: "keyword", mode: "keyword", color: "#2932e1", template: "https://image.baidu.com/search/index?tn=baiduimage&word={query}" },
  { id: "sogou-images", name: "搜狗图片", category: "keyword", mode: "keyword", color: "#ff6a00", template: "https://pic.sogou.com/pics?query={query}" },
  { id: "so-images", name: "360 图片", category: "keyword", mode: "keyword", color: "#19b955", template: "https://image.so.com/i?q={query}" },
  { id: "duckduckgo-images", name: "DuckDuckGo 图片", category: "keyword", mode: "keyword", color: "#de5833", template: "https://duckduckgo.com/?q={query}&iax=images&ia=images" },
  { id: "flickr", name: "Flickr", category: "keyword", mode: "keyword", color: "#ff0084", template: "https://www.flickr.com/search/?text={query}" },
  { id: "pinterest", name: "Pinterest", category: "keyword", mode: "keyword", color: "#e60023", template: "https://in.pinterest.com/search/pins/?q={query}" },
  { id: "mungfali", name: "Mungfali", category: "keyword", mode: "keyword", color: "#d95c39", template: "https://mungfali.com/explore.php?q={query}" },
  { id: "xiaohongshu", name: "小红书", category: "keyword", mode: "keyword", color: "#ff2442", template: "https://www.xiaohongshu.com/search_result?keyword={query}&source=web_search_result_notes" },
  { id: "huaban", name: "花瓣", category: "keyword", mode: "keyword", color: "#ea4c3b", template: "https://huaban.com/search?q={query}" },

  { id: "3d66", name: "3D溜溜", category: "design", mode: "keyword", color: "#ff7200", template: "https://www.3d66.com/search.html?keyword={query}" },
  { id: "jjkjnet", name: "集简设计", category: "design", mode: "keyword", color: "#1d72e8", template: "https://www.jjkjnet.com/search/index/keyword/{query}.html" },
  { id: "znzmo-3d", name: "知末 3D", category: "design", mode: "keyword", color: "#ee3b2f", template: "https://www.znzmo.com/3d.html?keyword={query}" },
  { id: "znzmo-su", name: "知末 SU", category: "design", mode: "keyword", color: "#ee3b2f", template: "https://www.znzmo.com/su.html?keyword={query}" },
  { id: "znzmo-cad", name: "知末 CAD", category: "design", mode: "keyword", color: "#ee3b2f", template: "https://www.znzmo.com/cad.html?keyword={query}" },
  { id: "znzmo-picture", name: "知末 图片", category: "design", mode: "keyword", color: "#ee3b2f", template: "https://www.znzmo.com/picture.html?keyword={query}" }
];

const DEFAULT_ENABLED = {
  reverse: ["google-lens", "bing-visual", "yandex", "yandex-ru", "yandex-tr", "yandex-kz", "tineye", "baidu", "lenso", "lianty", "3d66-image"],
  keyword: ["google-images", "bing-images", "baidu-images", "sogou-images", "so-images", "duckduckgo-images", "flickr", "pinterest", "mungfali", "xiaohongshu", "huaban"],
  design: ["3d66", "jjkjnet", "znzmo-3d", "znzmo-su", "znzmo-cad", "znzmo-picture"]
};

function buildEngineUrl(engine, value) {
  if (engine.mode === "assist") return engine.home;
  const token = engine.mode === "url" ? "{imageUrl}" : "{query}";
  return engine.template.replace(token, encodeURIComponent(value));
}

globalThis.ENGINE_CATALOG = ENGINE_CATALOG;
globalThis.DEFAULT_ENABLED = DEFAULT_ENABLED;
globalThis.buildEngineUrl = buildEngineUrl;
