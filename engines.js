const ENGINE_CATALOG = [
  { id: "google-lens", name: "Google 图片搜索", category: "reverse", mode: "url", color: "#4285f4", template: "https://lens.google.com/uploadbyurl?url={imageUrl}" },
  // Google currently serves reverse-image requests through this endpoint;
  // names stay user-facing as “Google 图片搜索”.
  { id: "google-lens-hk", name: "Google 图片搜索 · 香港", category: "reverse", mode: "url", color: "#4285f4", template: "https://lens.google.com/uploadbyurl?hl=zh-HK&gl=HK&url={imageUrl}" },
  { id: "google-lens-jp", name: "Google 图片搜索 · 日本", category: "reverse", mode: "url", color: "#4285f4", template: "https://lens.google.com/uploadbyurl?hl=ja&gl=JP&url={imageUrl}" },
  { id: "google-lens-uk", name: "Google 图片搜索 · 英国", category: "reverse", mode: "url", color: "#4285f4", template: "https://lens.google.com/uploadbyurl?hl=en-GB&gl=GB&url={imageUrl}" },
  { id: "google-lens-de", name: "Google 图片搜索 · 德国", category: "reverse", mode: "url", color: "#4285f4", template: "https://lens.google.com/uploadbyurl?hl=de&gl=DE&url={imageUrl}" },
  // v1.20.4: same URL-mode adapter as the five existing Lens regions.
  // Google may ignore hl/gl for visual matching; validate actual results separately.
  { id: "google-lens-fr", name: "Google 图片搜索 · 法国", category: "reverse", mode: "url", color: "#4285f4", template: "https://lens.google.com/uploadbyurl?hl=fr&gl=FR&url={imageUrl}" },
  { id: "google-lens-ca", name: "Google 图片搜索 · 加拿大", category: "reverse", mode: "url", color: "#4285f4", template: "https://lens.google.com/uploadbyurl?hl=en-CA&gl=CA&url={imageUrl}" },
  { id: "google-lens-au", name: "Google 图片搜索 · 澳大利亚", category: "reverse", mode: "url", color: "#4285f4", template: "https://lens.google.com/uploadbyurl?hl=en-AU&gl=AU&url={imageUrl}" },
  { id: "bing-visual", name: "Bing 视觉搜索", category: "reverse", mode: "url", color: "#008373", template: "https://www.bing.com/images/searchbyimage?cbir=sbi&imgurl={imageUrl}" },
  {"id":"bing-visual-us","name":"Bing 视觉搜索 · 美国（试验）","category":"reverse","mode":"url","color":"#008373","regionCandidate":true,"market":"en-US","home":"https://www.bing.com/images?mkt=en-US&setlang=en","template":"https://www.bing.com/images/searchbyimage?cbir=sbi&imgurl={imageUrl}&mkt=en-US&setlang=en"},
  {"id":"bing-visual-uk","name":"Bing 视觉搜索 · 英国（试验）","category":"reverse","mode":"url","color":"#008373","regionCandidate":true,"market":"en-GB","home":"https://www.bing.com/images?mkt=en-GB&setlang=en-gb","template":"https://www.bing.com/images/searchbyimage?cbir=sbi&imgurl={imageUrl}&mkt=en-GB&setlang=en-gb"},
  {"id":"bing-visual-de","name":"Bing 视觉搜索 · 德国（试验）","category":"reverse","mode":"url","color":"#008373","regionCandidate":true,"market":"de-DE","home":"https://www.bing.com/images?mkt=de-DE&setlang=de","template":"https://www.bing.com/images/searchbyimage?cbir=sbi&imgurl={imageUrl}&mkt=de-DE&setlang=de"},
  {"id":"bing-visual-fr","name":"Bing 视觉搜索 · 法国（试验）","category":"reverse","mode":"url","color":"#008373","regionCandidate":true,"market":"fr-FR","home":"https://www.bing.com/images?mkt=fr-FR&setlang=fr","template":"https://www.bing.com/images/searchbyimage?cbir=sbi&imgurl={imageUrl}&mkt=fr-FR&setlang=fr"},
  {"id":"bing-visual-jp","name":"Bing 视觉搜索 · 日本（试验）","category":"reverse","mode":"url","color":"#008373","regionCandidate":true,"market":"ja-JP","home":"https://www.bing.com/images?mkt=ja-JP&setlang=jp","template":"https://www.bing.com/images/searchbyimage?cbir=sbi&imgurl={imageUrl}&mkt=ja-JP&setlang=jp"},
  {"id":"bing-visual-ca","name":"Bing 视觉搜索 · 加拿大（试验）","category":"reverse","mode":"url","color":"#008373","regionCandidate":true,"market":"en-CA","home":"https://www.bing.com/images?mkt=en-CA&setlang=en","template":"https://www.bing.com/images/searchbyimage?cbir=sbi&imgurl={imageUrl}&mkt=en-CA&setlang=en"},
  {"id":"bing-visual-au","name":"Bing 视觉搜索 · 澳大利亚（试验）","category":"reverse","mode":"url","color":"#008373","regionCandidate":true,"market":"en-AU","home":"https://www.bing.com/images?mkt=en-AU&setlang=en","template":"https://www.bing.com/images/searchbyimage?cbir=sbi&imgurl={imageUrl}&mkt=en-AU&setlang=en"},
  {"id":"bing-visual-hk","name":"Bing 视觉搜索 · 中国香港（试验）","category":"reverse","mode":"url","color":"#008373","regionCandidate":true,"market":"zh-HK","home":"https://www.bing.com/images?mkt=zh-HK&setlang=zh-hant","template":"https://www.bing.com/images/searchbyimage?cbir=sbi&imgurl={imageUrl}&mkt=zh-HK&setlang=zh-hant"},
  { id: "yandex", name: "Yandex 国际", category: "reverse", mode: "url", color: "#fc3f1d", template: "https://yandex.com/images/search?rpt=imageview&img_url={imageUrl}" },
  { id: "yandex-ru", name: "Yandex 俄罗斯", category: "reverse", mode: "url", color: "#fc3f1d", template: "https://ya.ru/images/search?rpt=imageview&img_url={imageUrl}" },
  { id: "yandex-tr", name: "Yandex 土耳其", category: "reverse", mode: "url", color: "#fc3f1d", home: "https://yandex.com.tr/gorsel/", template: "https://yandex.com.tr/gorsel/search?rpt=imageview&img_url={imageUrl}" },
  { id: "yandex-kz", name: "Yandex 哈萨克斯坦", category: "reverse", mode: "url", color: "#fc3f1d", home: "https://yandex.kz/images/", template: "https://yandex.kz/images/search?rpt=imageview&img_url={imageUrl}" },
  { id: "yandex-kz-reverse-images", name: "Yandex 哈萨克斯坦（历史兼容）", category: "reverse", mode: "url", color: "#fc3f1d", home: "https://yandex.kz/images/", template: "https://yandex.kz/images/search?rpt=imageview&img_url={imageUrl}", legacyAliasOf: "yandex-kz" },
  { id: "yandex-by", name: "Yandex 白俄罗斯", category: "reverse", mode: "url", color: "#fc3f1d", template: "https://yandex.by/images/search?rpt=imageview&img_url={imageUrl}" },
  { id: "yandex-uz", name: "Yandex 乌兹别克斯坦", category: "reverse", mode: "url", color: "#fc3f1d", template: "https://yandex.uz/images/search?rpt=imageview&img_url={imageUrl}" },
  { id: "yandex-az", name: "Yandex 阿塞拜疆", category: "reverse", mode: "url", color: "#fc3f1d", template: "https://yandex.az/images/search?rpt=imageview&img_url={imageUrl}" },
  { id: "yandex-ge", name: "Yandex 格鲁吉亚（手动入口）", category: "reverse", mode: "assist", color: "#fc3f1d", home: "https://yandex.com.ge/" },
  { id: "yandex-md", name: "Yandex 摩尔多瓦", category: "reverse", mode: "url", color: "#fc3f1d", template: "https://yandex.md/images/search?rpt=imageview&img_url={imageUrl}" },
  { id: "yandex-am", name: "Yandex 亚美尼亚", category: "reverse", mode: "url", color: "#fc3f1d", template: "https://yandex.com.am/images/search?rpt=imageview&img_url={imageUrl}" },
  { id: "tineye", name: "TinEye", category: "reverse", mode: "url", color: "#235a9f", template: "https://tineye.com/search?url={imageUrl}" },
  { id: "baidu", name: "百度识图", category: "reverse", mode: "assist", color: "#2932e1", home: "https://graph.baidu.com/pcpage/index?tpl_from=pc" },
  { id: "lenso", name: "Lenso.ai", category: "reverse", mode: "assist", color: "#6c4cff", home: "https://lenso.ai/zh" },
  { id: "pinterest-lens", name: "Pinterest Lens 以图搜图", category: "reverse", mode: "assist", color: "#e60023", home: "https://in.pinterest.com/lens-search/" },
  {"id":"pinterest-lens-us","name":"Pinterest Lens · 美国／国际（试验）","category":"reverse","mode":"assist","color":"#e60023","regionCandidate":true,"home":"https://www.pinterest.com/lens-search/"},
  {"id":"pinterest-lens-uk","name":"Pinterest Lens · 英国（试验）","category":"reverse","mode":"assist","color":"#e60023","regionCandidate":true,"home":"https://uk.pinterest.com/lens-search/"},
  {"id":"pinterest-lens-de","name":"Pinterest Lens · 德国（试验）","category":"reverse","mode":"assist","color":"#e60023","regionCandidate":true,"home":"https://de.pinterest.com/lens-search/"},
  {"id":"pinterest-lens-fr","name":"Pinterest Lens · 法国（试验）","category":"reverse","mode":"assist","color":"#e60023","regionCandidate":true,"home":"https://fr.pinterest.com/lens-search/"},
  {"id":"pinterest-lens-jp","name":"Pinterest Lens · 日本（试验）","category":"reverse","mode":"assist","color":"#e60023","regionCandidate":true,"home":"https://jp.pinterest.com/lens-search/"},
  { id: "lianty", name: "链图云（需官方客户端）", category: "reverse", mode: "assist", color: "#24a37c", home: "https://www.lianty.com/" },
  { id: "saucenao", name: "SauceNAO", category: "reverse", mode: "assist", color: "#a41919", home: "https://saucenao.com/" },
  { id: "ascii2d", name: "Ascii2D", category: "reverse", mode: "assist", color: "#555555", home: "https://ascii2d.net/" },
  { id: "iqdb", name: "IQDB", category: "reverse", mode: "assist", color: "#1f5984", home: "https://iqdb.org/" },
  { id: "3d66-image", name: "3D溜溜 AI搜图", category: "reverse", mode: "assist", color: "#ff7200", home: "https://www.3d66.com/" },
  { id: "znzmo-visual", name: "知末 SU 按图搜索", category: "reverse", mode: "assist", color: "#ee3b2f", home: "https://su.znzmo.com/" },
  { id: "jjkjnet-visual", name: "集简 上传搜图", category: "reverse", mode: "assist", color: "#1d72e8", home: "https://www.jjkjnet.com/Home/Index/sotu/cat_type/55.html" },
  { id: "sogou-visual", name: "搜狗识图", category: "reverse", mode: "assist", color: "#ff6a00", home: "https://pic.sogou.com/" },

  { id: "google-images", name: "Google 图片", category: "keyword", mode: "keyword", color: "#4285f4", template: "https://www.google.com/search?tbm=isch&q={query}" },
  { id: "google-hk-images", name: "Google 图片 · 香港", category: "keyword", mode: "keyword", color: "#4285f4", template: "https://www.google.com.hk/search?tbm=isch&hl=zh-HK&gl=HK&source=lnms&q={query}" },
  { id: "google-jp-images", name: "Google 图片 · 日本", category: "keyword", mode: "keyword", color: "#4285f4", template: "https://www.google.co.jp/search?tbm=isch&q={query}" },
  { id: "google-uk-images", name: "Google 图片 · 英国", category: "keyword", mode: "keyword", color: "#4285f4", template: "https://www.google.co.uk/search?tbm=isch&q={query}" },
  { id: "google-de-images", name: "Google 图片 · 德国", category: "keyword", mode: "keyword", color: "#4285f4", template: "https://www.google.de/search?tbm=isch&q={query}" },
  { id: "google-fr-images", name: "Google 图片 · 法国", category: "keyword", mode: "keyword", color: "#4285f4", template: "https://www.google.fr/search?tbm=isch&q={query}" },
  { id: "google-ca-images", name: "Google 图片 · 加拿大", category: "keyword", mode: "keyword", color: "#4285f4", template: "https://www.google.ca/search?tbm=isch&q={query}" },
  { id: "google-au-images", name: "Google 图片 · 澳大利亚", category: "keyword", mode: "keyword", color: "#4285f4", template: "https://www.google.com.au/search?tbm=isch&q={query}" },
  { id: "yandex-images", name: "Yandex 图片 · 国际", category: "keyword", mode: "keyword", color: "#fc3f1d", template: "https://yandex.com/images/search?text={query}" },
  { id: "yandex-ru-images", name: "Yandex 图片 · 俄罗斯", category: "keyword", mode: "keyword", color: "#fc3f1d", template: "https://ya.ru/images/search?text={query}" },
  { id: "yandex-tr-images", name: "Yandex 图片 · 土耳其", category: "keyword", mode: "keyword", color: "#fc3f1d", template: "https://yandex.com.tr/gorsel/search?text={query}" },
  { id: "yandex-kz-images", name: "Yandex 图片 · 哈萨克斯坦", category: "keyword", mode: "keyword", color: "#fc3f1d", template: "https://yandex.kz/images/search?text={query}" },
  { id: "yandex-by-images", name: "Yandex 图片 · 白俄罗斯", category: "keyword", mode: "keyword", color: "#fc3f1d", template: "https://yandex.by/images/search?text={query}" },
  { id: "yandex-uz-images", name: "Yandex 图片 · 乌兹别克斯坦", category: "keyword", mode: "keyword", color: "#fc3f1d", template: "https://yandex.uz/images/search?text={query}" },
  { id: "yandex-az-images", name: "Yandex 图片 · 阿塞拜疆", category: "keyword", mode: "keyword", color: "#fc3f1d", template: "https://yandex.az/images/search?text={query}" },
  { id: "yandex-ge-images", name: "Yandex 图片 · 格鲁吉亚（手动入口）", category: "keyword", mode: "assist", color: "#fc3f1d", home: "https://yandex.com.ge/" },
  { id: "yandex-md-images", name: "Yandex 图片 · 摩尔多瓦", category: "keyword", mode: "keyword", color: "#fc3f1d", template: "https://yandex.md/images/search?text={query}" },
  { id: "yandex-am-images", name: "Yandex 图片 · 亚美尼亚", category: "keyword", mode: "keyword", color: "#fc3f1d", template: "https://yandex.com.am/images/search?text={query}" },
  { id: "bing-images", name: "Bing 图片", category: "keyword", mode: "keyword", color: "#008373", template: "https://www.bing.com/images/search?q={query}" },
  {"id":"bing-images-us","name":"Bing 图片 · 美国（试验）","category":"keyword","mode":"keyword","color":"#008373","regionCandidate":true,"market":"en-US","template":"https://www.bing.com/images/search?q={query}&mkt=en-US&setlang=en"},
  {"id":"bing-images-uk","name":"Bing 图片 · 英国（试验）","category":"keyword","mode":"keyword","color":"#008373","regionCandidate":true,"market":"en-GB","template":"https://www.bing.com/images/search?q={query}&mkt=en-GB&setlang=en-gb"},
  {"id":"bing-images-de","name":"Bing 图片 · 德国（试验）","category":"keyword","mode":"keyword","color":"#008373","regionCandidate":true,"market":"de-DE","template":"https://www.bing.com/images/search?q={query}&mkt=de-DE&setlang=de"},
  {"id":"bing-images-fr","name":"Bing 图片 · 法国（试验）","category":"keyword","mode":"keyword","color":"#008373","regionCandidate":true,"market":"fr-FR","template":"https://www.bing.com/images/search?q={query}&mkt=fr-FR&setlang=fr"},
  {"id":"bing-images-jp","name":"Bing 图片 · 日本（试验）","category":"keyword","mode":"keyword","color":"#008373","regionCandidate":true,"market":"ja-JP","template":"https://www.bing.com/images/search?q={query}&mkt=ja-JP&setlang=jp"},
  {"id":"bing-images-ca","name":"Bing 图片 · 加拿大（试验）","category":"keyword","mode":"keyword","color":"#008373","regionCandidate":true,"market":"en-CA","template":"https://www.bing.com/images/search?q={query}&mkt=en-CA&setlang=en"},
  {"id":"bing-images-au","name":"Bing 图片 · 澳大利亚（试验）","category":"keyword","mode":"keyword","color":"#008373","regionCandidate":true,"market":"en-AU","template":"https://www.bing.com/images/search?q={query}&mkt=en-AU&setlang=en"},
  {"id":"bing-images-hk","name":"Bing 图片 · 中国香港（试验）","category":"keyword","mode":"keyword","color":"#008373","regionCandidate":true,"market":"zh-HK","template":"https://www.bing.com/images/search?q={query}&mkt=zh-HK&setlang=zh-hant"},
  { id: "baidu-images", name: "百度图片", category: "keyword", mode: "keyword", color: "#2932e1", template: "https://image.baidu.com/search/index?tn=baiduimage&word={query}" },
  { id: "sogou-images", name: "搜狗图片", category: "keyword", mode: "keyword", color: "#ff6a00", template: "https://pic.sogou.com/pics?query={query}" },
  { id: "so-images", name: "360 图片", category: "keyword", mode: "keyword", color: "#19b955", template: "https://image.so.com/i?q={query}" },
  { id: "duckduckgo-images", name: "DuckDuckGo 图片", category: "keyword", mode: "keyword", color: "#de5833", template: "https://duckduckgo.com/?q={query}&iax=images&ia=images" },
  { id: "flickr", name: "Flickr", category: "keyword", mode: "keyword", color: "#ff0084", template: "https://www.flickr.com/search/?text={query}" },
  { id: "pinterest", name: "Pinterest", category: "keyword", mode: "keyword", color: "#e60023", template: "https://in.pinterest.com/search/pins/?q={query}" },
  {"id":"pinterest-us","name":"Pinterest · 美国／国际（试验）","category":"keyword","mode":"keyword","color":"#e60023","regionCandidate":true,"template":"https://www.pinterest.com/search/pins/?q={query}"},
  {"id":"pinterest-uk","name":"Pinterest · 英国（试验）","category":"keyword","mode":"keyword","color":"#e60023","regionCandidate":true,"template":"https://uk.pinterest.com/search/pins/?q={query}"},
  {"id":"pinterest-de","name":"Pinterest · 德国（试验）","category":"keyword","mode":"keyword","color":"#e60023","regionCandidate":true,"template":"https://de.pinterest.com/search/pins/?q={query}"},
  {"id":"pinterest-fr","name":"Pinterest · 法国（试验）","category":"keyword","mode":"keyword","color":"#e60023","regionCandidate":true,"template":"https://fr.pinterest.com/search/pins/?q={query}"},
  {"id":"pinterest-jp","name":"Pinterest · 日本（试验）","category":"keyword","mode":"keyword","color":"#e60023","regionCandidate":true,"template":"https://jp.pinterest.com/search/pins/?q={query}"},
  { id: "mungfali", name: "Mungfali", category: "keyword", mode: "keyword", color: "#d95c39", template: "https://mungfali.com/explore.php?q={query}" },
  { id: "xiaohongshu", name: "小红书", category: "keyword", mode: "keyword", color: "#ff2442", template: "https://www.xiaohongshu.com/search_result?keyword={query}&source=web_search_result_notes" },
  { id: "huaban", name: "花瓣", category: "keyword", mode: "keyword", color: "#ea4c3b", template: "https://huaban.com/search?q={query}" },
  { id: "wechat-search", name: "微信搜一搜", category: "keyword", mode: "keyword", color: "#07c160", template: "https://weixin.sogou.com/weixin?type=2&query={query}" },
  { id: "yahoo-web", name: "Yahoo 网页", category: "keyword", mode: "keyword", color: "#6001d2", template: "https://search.yahoo.com/search?p={query}" },
  { id: "startpage", name: "Startpage", category: "keyword", mode: "keyword", color: "#65727a", template: "https://www.startpage.com/do/dsearch?query={query}" },
  { id: "dogpile", name: "Dogpile", category: "keyword", mode: "keyword", color: "#ed8c00", template: "https://www.dogpile.com/serp?qc=web&q={query}" },
  { id: "qwant", name: "Qwant", category: "keyword", mode: "keyword", color: "#5a31f4", template: "https://www.qwant.com/?q={query}&t=web" },
  { id: "oscobo", name: "Oscobo", category: "keyword", mode: "keyword", color: "#31a56e", template: "https://www.oscobo.com/search?q={query}" },
  { id: "gibiru", name: "Gibiru", category: "keyword", mode: "keyword", color: "#1c7d3d", template: "https://gibiru.com/results.html?q={query}" },
  { id: "swisscows", name: "Swisscows", category: "keyword", mode: "keyword", color: "#d51b54", template: "https://swisscows.com/en/web?query={query}" },
  { id: "yahoo-tw", name: "Yahoo 台湾", category: "keyword", mode: "keyword", color: "#6001d2", template: "https://tw.search.yahoo.com/search?p={query}" },
  { id: "searxng-leptons", name: "Leptons SearXNG", category: "keyword", mode: "keyword", color: "#3050a0", template: "https://search.leptons.xyz/searxng/search?q={query}" },
  { id: "paulgo", name: "PaulGo", category: "keyword", mode: "keyword", color: "#4d6f92", template: "https://paulgo.io/search?q={query}" },
  { id: "naver", name: "Naver", category: "keyword", mode: "keyword", color: "#03c75a", template: "https://search.naver.com/search.naver?where=nexearch&query={query}" },
  { id: "yahoo-hk", name: "Yahoo 香港", category: "keyword", mode: "keyword", color: "#6001d2", template: "https://hk.search.yahoo.com/search?p={query}" },

  { id: "3d66", name: "3D溜溜", category: "keyword", mode: "keyword", color: "#ff7200", template: "https://www.3d66.com/search.html?keyword={query}" },
  { id: "jjkjnet", name: "集简设计", category: "keyword", mode: "keyword", color: "#1d72e8", template: "https://www.jjkjnet.com/search/index/keyword/{query}.html" },
  { id: "znzmo-3d", name: "知末 3D", category: "keyword", mode: "keyword", color: "#ee3b2f", template: "https://www.znzmo.com/3d.html?keyword={query}" },
  { id: "znzmo-su", name: "知末 SU", category: "keyword", mode: "keyword", color: "#ee3b2f", template: "https://www.znzmo.com/su.html?keyword={query}" },
  { id: "znzmo-cad", name: "知末 CAD", category: "keyword", mode: "keyword", color: "#ee3b2f", template: "https://www.znzmo.com/cad.html?keyword={query}" },
  { id: "znzmo-picture", name: "知末 图片", category: "keyword", mode: "keyword", color: "#ee3b2f", template: "https://www.znzmo.com/picture.html?keyword={query}" }
];

function jingsouManagedSiteKey(engine) {
 if(!engine._builtin)return null;
 const id=engine.id;
 let m;
 if((m=/^google-lens(?:-(hk|jp|uk|de|fr|ca|au))?$/.exec(id)))return "google:"+(m[1]||"default");
 if((m=/^google(?:-(hk|jp|uk|de|fr|ca|au))?-images$/.exec(id)))return "google:"+(m[1]||"default");
 if((m=/^yandex(?:-(ru|tr|kz|by|uz|az|ge|md|am))?(?:-images)?$/.exec(id)))return "yandex:"+(m[1]||"default");
 if((m=/^bing-(?:visual|images)(?:-(us|uk|de|fr|jp|ca|au|hk))?$/.exec(id)))return "bing:"+(m[1]||"default");
 if((m=/^pinterest(?:-lens)?(?:-(us|uk|de|fr|jp))?$/.exec(id)))return "pinterest:"+(m[1]||"default");
 const exact={"baidu":"baidu","baidu-images":"baidu","sogou-visual":"sogou","sogou-images":"sogou","3d66-image":"3d66","3d66":"3d66","jjkjnet-visual":"jjkjnet","jjkjnet":"jjkjnet","znzmo-visual":"znzmo-su","znzmo-su":"znzmo-su"};
 return Object.prototype.hasOwnProperty.call(exact,id)?exact[id]:null;
}

// VIS: visibility is independent of selection, ordering, and group membership.
function jingsouEngineVisibilityKey(engineOrId) {
 const id=typeof engineOrId==="string"?engineOrId:engineOrId?.id;
 if(typeof id!=="string"||!/^[-a-zA-Z0-9_]{2,100}$/.test(id))return "";
 const builtin=ENGINE_CATALOG.find(e=>e.id===id);
 const pair=builtin&&jingsouManagedSiteKey({...builtin,_builtin:true});
 return pair?"site:"+pair:"id:"+id;
}
function jingsouNormalizeHiddenKeys(value){
 return Array.isArray(value)?[...new Set(value.filter(k=>typeof k==="string"&&/^(?:deleted:[-a-zA-Z0-9_]{2,100}|id:[-a-zA-Z0-9_]{2,100}|site:[-a-zA-Z0-9_]{2,100}(?::[-a-zA-Z0-9_]{2,100})?)$/.test(k)))]:[];
}
// Deletion is an exact built-in entry tombstone, not brand-wide visibility.
// Keep the immutable definition for historical labels, tasks and explicit restore.
function jingsouEngineDeleted(engineOrId,hidden){
 const id=typeof engineOrId==="string"?engineOrId:engineOrId?.id;
 return typeof id==="string"&&(hidden instanceof Set?hidden:new Set(jingsouNormalizeHiddenKeys(hidden))).has("deleted:"+id);
}
function jingsouChangeBuiltinDeletion(previous,ids,action){
 const managed=globalThis.JingSouEngineRegistry?.managementCatalog;
 const known=new Set((Array.isArray(managed)?managed:ENGINE_CATALOG).map(e=>e.id));
 if(!Array.isArray(ids)||!ids.length||ids.some(id=>!known.has(id))||!["delete","restore"].includes(action))throw Error("内置网站列表已变化，请重新选择");
 const next=new Set(jingsouNormalizeHiddenKeys(previous));
 for(const id of ids){const key="deleted:"+id;if(action==="delete")next.add(key);else next.delete(key);}
 return [...next].sort();
}
function jingsouEngineHidden(engineOrId,hidden){
 const keys=hidden instanceof Set?hidden:new Set(jingsouNormalizeHiddenKeys(hidden));
 return jingsouEngineDeleted(engineOrId,keys)||keys.has(jingsouEngineVisibilityKey(engineOrId));
}
function jingsouVisibleEngines(engines,hidden){
 const keys=new Set(jingsouNormalizeHiddenKeys(hidden));
 return (engines||[]).filter(e=>!e?.legacyAliasOf&&!jingsouEngineHidden(e,keys));
}
// Shared dispatch lookup. An incoming UI object is only a selection, never an
// executable definition; the current saved registry owns the actual URL and mode.
function jingsouResolveDispatchEngines(requested,catalog,custom,hidden){
 if(!Array.isArray(requested)||!Array.isArray(catalog)||!Array.isArray(custom)||requested.length>500)throw Error("引擎注册表或选择无效");
 const requestedIds=new Set(requested.map(selection=>typeof selection==="string"?selection:selection?.id).filter(id=>typeof id==="string"));
 const normalizedCustom=custom.map(engine=>engine?.category==="design"&&requestedIds.has(engine.id)
  ?jingsouNormalizeResourceSettings({customEngines:[engine]}).customEngines[0]
  :engine);
 const index=new Map(),duplicates=new Set();for(const e of [...catalog,...normalizedCustom]){if(!e||typeof e.id!=="string")continue;if(index.has(e.id))duplicates.add(e.id);else index.set(e.id,e);}
 const out=[],seen=new Set();for(const selection of requested){
  const requestedId=typeof selection==="string"?selection:selection?.id;let e=index.get(requestedId);
  if(typeof requestedId!=="string"||duplicates.has(requestedId)||!e)throw Error("引擎未登记或身份冲突，请刷新搜索列表");
  if(typeof selection!=="string"&&selection.category!==undefined&&selection.category!==e.category&&!(selection.category==="design"&&["reverse","keyword"].includes(e.category)))throw Error("引擎类型已变化，请刷新搜索列表");
  if(e.legacyAliasOf){e=index.get(e.legacyAliasOf);if(!e||duplicates.has(e.id))throw Error("历史引擎别名目标不存在或身份冲突，请刷新搜索列表");}
  const id=e.id;if(seen.has(id))continue;seen.add(id);if(jingsouEngineHidden(e,hidden))continue;
  if(!catalog.some(x=>x.id===id)){
   if(!id.startsWith("custom-")||!['reverse','keyword'].includes(e.category))throw Error("自定义引擎注册格式无效");
   if(e.category==='reverse')customReverseDefinition(e.mode,e.home||e.template,"",e.uploadSelector,e.uploadFlow,e.uploadRule);
   else{const template=e.template,marker='JINGSOU_REGISTRY_QUERY';if(e.mode!=='keyword'||typeof template!=='string'||template.includes(marker)||template.split('{query}').length!==2)throw Error("自定义搜索模板无效");const u=new URL(template.replace('{query}',marker));if(u.protocol!=='https:'||u.username||u.password||u.hostname.includes(marker.toLowerCase())||u.hash.includes(marker)||!(u.pathname.includes(marker)||[...u.searchParams.values()].some(v=>v.includes(marker))))throw Error("自定义搜索模板身份无效");}
  }
  out.push({...e});
 }
 return out;
}
function jingsouChangeVisibility(previous,ids,action,scope=[]){
 const next=new Set(jingsouNormalizeHiddenKeys(previous));
 const selected=new Set(ids.map(jingsouEngineVisibilityKey).filter(Boolean));
 if(action==="all-show")return [...next].filter(k=>k.startsWith("deleted:")).sort();
 if(action==="only")for(const id of scope){const k=jingsouEngineVisibilityKey(id);if(k&&!selected.has(k))next.add(k);}
 for(const k of selected){if(action==="hide")next.add(k);else if(action==="show"||action==="only")next.delete(k);}
 return [...next].sort();
}
function jingsouManagedSiteGroup(engine,assignments,catalog=ENGINE_CATALOG){
 const own=engine.groupPath||assignments?.[engine.id]||"";
 const actual=catalog.find(x=>x.id===engine.id);
 if(!actual||actual.category!==engine.category)return own;
 const key=jingsouManagedSiteKey({...actual,_builtin:true});
 if(!key)return own;
 const peers=catalog.filter(x=>jingsouManagedSiteKey({...x,_builtin:true})===key);
 const preferred=peers.find(x=>x.category!=="reverse")||peers[0];
 return assignments?.[preferred.id]||peers.map(x=>assignments?.[x.id]).find(Boolean)||own;
}


// Canonical two-category migration for persisted settings and historical task metadata.
// Legacy "design" is only a compatibility alias; it is never emitted as a current category.
function jingsouCanonicalResourceCategory(category){
  return category==="design"?"keyword":(["reverse","keyword"].includes(category)?category:null);
}
function jingsouNormalizeResourceSettings(settings,options={}){
  if(!settings||typeof settings!=="object"||Array.isArray(settings))throw Error("RESOURCE_SETTINGS_INVALID");
  const next={...settings};
  const registry=globalThis.JingSouEngineRegistry;
  const hasExplicitCandidateIds=Array.isArray(options.pendingCandidateIds);
  const hasRegistryCandidates=Array.isArray(registry?.pendingCandidates);
  const candidateIds=new Set(hasExplicitCandidateIds
    ?options.pendingCandidateIds.filter(id=>typeof id==="string")
    :hasRegistryCandidates?registry.pendingCandidates.map(row=>row?.id).filter(id=>typeof id==="string"):[]);
  if(Object.prototype.hasOwnProperty.call(settings.enabled||{},"design")&&!hasExplicitCandidateIds&&!hasRegistryCandidates)
    throw Error("PENDING_CANDIDATE_REGISTRY_UNAVAILABLE");
  if(Object.prototype.hasOwnProperty.call(settings,"customEngines")){
    if(!Array.isArray(settings.customEngines))throw Error("CUSTOM_ENGINE_STORAGE_INVALID");
    let changed=false;
    next.customEngines=settings.customEngines.map(engine=>{
      if(!engine||typeof engine!=="object"||Array.isArray(engine))throw Error("CUSTOM_ENGINE_STORAGE_INVALID");
      if(engine.category!=="design")return engine;
      const template=engine.template,mode=engine.mode;
      if((mode==="keyword"||mode===undefined)&&typeof template==="string"&&template.split("{query}").length===2&&!template.includes("{imageUrl}")){
        changed=true;return {...engine,category:"keyword"};
      }
      if(mode==="url"&&typeof template==="string"&&template.split("{imageUrl}").length===2){
        customReverseDefinition("url",template);
        changed=true;return {...engine,category:"reverse"};
      }
      if(mode==="assist"&&typeof engine.home==="string"){
        customReverseDefinition("assist",engine.home,"",engine.uploadSelector,engine.uploadFlow,engine.uploadRule);
        changed=true;return {...engine,category:"reverse"};
      }
      throw Error("LEGACY_DESIGN_ENGINE_UNCLASSIFIED:"+String(engine.id||"unknown"));
    });
    if(!changed)next.customEngines=settings.customEngines;
  }
  if(Object.prototype.hasOwnProperty.call(settings,"enabled")){
    const raw=settings.enabled;
    if(!raw||typeof raw!=="object"||Array.isArray(raw))throw Error("ENABLED_STORAGE_INVALID");
    const enabled={...raw};
    const hasDesign=Object.prototype.hasOwnProperty.call(raw,"design");
    const hasKeyword=Object.prototype.hasOwnProperty.call(raw,"keyword");
    const hasReverse=Object.prototype.hasOwnProperty.call(raw,"reverse");
    const keyword=hasKeyword?raw.keyword:[];
    const design=hasDesign?raw.design:[];
    const reverse=hasReverse?raw.reverse:[];
    if(!Array.isArray(keyword)||!Array.isArray(design)||!Array.isArray(reverse))throw Error("ENABLED_CATEGORY_STORAGE_INVALID");
    // Reconcile legacy enabled IDs against normalized resource identity. A
    // legacy design custom entry may be a manual assist handoff, which is
    // reverse rather than keyword. Unknown legacy design IDs remain keyword.
    const categoryById=new Map();
    for(const engine of Array.isArray(next.customEngines)?next.customEngines:[]){
      if(typeof engine?.id==="string"){
        const category=jingsouCanonicalResourceCategory(engine.category);
        if(category)categoryById.set(engine.id,category);
      }
    }
    const catalogRows=[
      ...(Array.isArray(globalThis.ENGINE_CATALOG)?globalThis.ENGINE_CATALOG:[]),
      ...(Array.isArray(registry?.managementCatalog)?registry.managementCatalog:[])
    ];
    for(const engine of catalogRows){
      if(typeof engine?.id==="string"&&!categoryById.has(engine.id)){
        const category=jingsouCanonicalResourceCategory(engine.category);
        if(category)categoryById.set(engine.id,category);
      }
    }
    const buckets={keyword:[],reverse:[]},seen=new Set();
    const append=(rows,fallback)=>{
      for(const id of rows){
        if(typeof id!=="string"||candidateIds.has(id)||seen.has(id))continue;
        seen.add(id);
        buckets[categoryById.get(id)||fallback].push(id);
      }
    };
    append(reverse,"reverse");
    append(keyword,"keyword");
    append(design,"keyword");
    if(hasKeyword||hasDesign||buckets.keyword.length)enabled.keyword=buckets.keyword;
    if(hasReverse||buckets.reverse.length)enabled.reverse=buckets.reverse;
    delete enabled.design;
    next.enabled=enabled;
  }
  return next;
}
const JingSouResourceCategoryMigration=Object.freeze({
  canonicalCategory:jingsouCanonicalResourceCategory,
  normalizeSettings:jingsouNormalizeResourceSettings,
  categories:Object.freeze(["reverse","keyword"]),
  legacyCategory:"design"
});

const DEFAULT_ENABLED = {
  reverse: ["google-lens", "bing-visual", "yandex-kz", "pinterest-lens"],
  keyword: ["google-images", "yandex-images", "bing-images", "baidu-images", "sogou-images", "so-images", "duckduckgo-images", "flickr", "pinterest", "mungfali", "xiaohongshu", "huaban", "wechat-search", "3d66", "jjkjnet", "znzmo-3d", "znzmo-su", "znzmo-cad", "znzmo-picture"]
};

function buildEngineUrl(engine, value) {
  if (jingsouCanonicalResourceCategory(engine.category)==="keyword"&&(["contextsearch-get","opensearch-get","learned-form-get","imu-domain-r5","google-site-fallback"].includes(engine.discovery?.source)||/^custom-v4-imu-/.test(String(engine.id||"")))) {
    const guard=globalThis.JingSouKeywordRouteGuard;
    if (!guard?.buildGuardedGet) throw Error("GUARDED_GET_VALIDATOR_UNAVAILABLE");
    return guard.buildGuardedGet(engine,value);
  }
  if (engine.mode === "assist") return engine.home;
  const token = engine.mode === "url" ? "{imageUrl}" : "{query}";
  return engine.template.replace(token, encodeURIComponent(value));
}

function isCustomReverseEngine(engine) {
  return engine.category === "reverse" && engine.id.startsWith("custom-");
}

// Data-only, explicitly trialled same-document upload workflow. No arbitrary JS,
// hidden field values, cross-origin destinations or imported execution approval.
function jingsouNormalizeUploadFlow(raw){
 const fail=()=>{throw Error('复杂上传规则无效');};
 const keys=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join(',')===k;
 const selector=v=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=512&&!/[\x00-\x1f\x7f]/.test(v);
 if(!(keys(raw,'resultRule,steps,submitSelector,version')||keys(raw,'continuation,resultRule,steps,submitSelector,version')||keys(raw,'navigation,resultRule,steps,submitSelector,version')||keys(raw,'continuation,navigation,resultRule,steps,submitSelector,version')||keys(raw,'navigation,receipt,resultRule,steps,submitSelector,version')||keys(raw,'continuation,navigation,receipt,resultRule,steps,submitSelector,version'))||raw.version!==1||!Array.isArray(raw.steps)||raw.steps.length>8||typeof raw.submitSelector!=='string'||raw.submitSelector!==''&&!selector(raw.submitSelector)||!(keys(raw.resultRule,'card,cover,link,title')||keys(raw.resultRule,'card,cover,coverOrigins,link,title')||keys(raw.resultRule,'card,cover,link,scopedRoot,title'))||!['card','link','title'].every(k=>selector(raw.resultRule[k]))||raw.resultRule.cover!==''&&!selector(raw.resultRule.cover))fail();
 let continuation=null;if(raw.continuation!==undefined){const c=raw.continuation;if(!keys(c,'maxPages,mode,nextSelector,version')||c.version!==1||c.mode!=='observed-next-link'||!selector(c.nextSelector)||!Number.isInteger(c.maxPages)||c.maxPages<2||c.maxPages>5)fail();continuation={version:1,mode:'observed-next-link',maxPages:c.maxPages,nextSelector:c.nextSelector};}
 // The same structural grammar as ResourceCollector.rule; the engine can load
 // before the collector, so keep the fence here and regression-test parity.
 const scopedRoot=raw.resultRule.scopedRoot;
 if(scopedRoot!==undefined){const part='[a-z][a-z0-9-]*:nth-of-type\\([1-9]\\d{0,4}\\)',host=new RegExp('^body(?: > '+part+'){1,16}(?: >>> '+part+'(?: > '+part+'){0,15}){0,2}$'),card=new RegExp('^'+part+'(?: > '+part+'){0,15} > [a-z][a-z0-9-]*$'),field=new RegExp('^:scope(?: > '+part+'){1,16}$');if(!raw.navigation||!selector(scopedRoot)||!host.test(scopedRoot)||!card.test(raw.resultRule.card)||!field.test(raw.resultRule.title)||!field.test(raw.resultRule.link)||raw.resultRule.cover&&!field.test(raw.resultRule.cover))fail();}
 const coverOrigins=raw.resultRule.coverOrigins;
 if(coverOrigins!==undefined){
  if(!raw.resultRule.cover||!Array.isArray(coverOrigins)||!coverOrigins.length||coverOrigins.length>4||new Set(coverOrigins).size!==coverOrigins.length)fail();
  for(const value of coverOrigins){let u;try{u=new URL(value);}catch{fail();}if(typeof value!=='string'||u.origin!==value||u.protocol!=='https:'||u.port||!/^([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(u.hostname)||/(?:^|\.)(?:localhost|local|internal|lan|home\.arpa)$/.test(u.hostname))fail();}
 }
 const seen=new Set(),steps=raw.steps.map(x=>{
  if(!x||!selector(x.selector)||seen.has(x.selector))fail();seen.add(x.selector);
  if(x.kind==='open'&&keys(x,'expect,kind,selector')&&selector(x.expect)&&x.expect!==x.selector)return {kind:x.kind,selector:x.selector,expect:x.expect};
  if(x.kind==='select'&&keys(x,'index,kind,selector')&&Number.isInteger(x.index)&&x.index>=0&&x.index<100)return {kind:x.kind,selector:x.selector,index:x.index};
  if(x.kind==='check'&&keys(x,'checked,kind,selector')&&typeof x.checked==='boolean')return {kind:x.kind,selector:x.selector,checked:x.checked};
  if(x.kind==='text'&&keys(x,'kind,selector,value')&&typeof x.value==='string'&&x.value.length<=120&&!/[\x00-\x1f\x7f]/.test(x.value))return {kind:x.kind,selector:x.selector,value:x.value};
  fail();
 });
 if(!steps.length&&!raw.submitSelector)fail();if(raw.submitSelector&&seen.has(raw.submitSelector))fail();
 const publicPage=v=>{if(typeof v!=='string'||v.length>2048)fail();let u;try{u=new URL(v);if(u.href!==v||u.protocol!=='https:'||u.username||u.password||u.port||u.search||u.hash||/(?:^|\/)(?:login|logout|signin|signup|register|account|checkout|payment|delete|subscribe|profile|captcha|challenge)(?:\/|$)/i.test(decodeURIComponent(u.pathname)))fail();}catch{fail();}return u;};
 let navigation=null,receipt=null;if(raw.navigation!==undefined){if(!raw.submitSelector||!keys(raw.navigation,'actionUrl,resultUrl'))fail();const a=publicPage(raw.navigation.actionUrl),b=publicPage(raw.navigation.resultUrl);if(a.origin!==b.origin||a.href===b.href)fail();navigation={actionUrl:a.href,resultUrl:b.href};}
 if(raw.receipt!==undefined){const r=raw.receipt;if(!navigation||!keys(r,'expectedStatus,idField,idSelector,pathTemplate,statusField')||!selector(r.idSelector)||typeof r.pathTemplate!=='string'||r.pathTemplate.split('{operationId}').length!==2||!r.pathTemplate.endsWith('/{operationId}')||r.pathTemplate.includes('JINGSOU_RECEIPT_TOKEN')||![r.idField,r.statusField].every(v=>typeof v==='string'&&/^[a-zA-Z][a-zA-Z0-9_]{0,63}$/.test(v)&&!['constructor','prototype','__proto__'].includes(v))||r.idField===r.statusField||typeof r.expectedStatus!=='string'||!r.expectedStatus||r.expectedStatus.length>64)fail();const u=publicPage(r.pathTemplate.replace('{operationId}','JINGSOU_RECEIPT_TOKEN'));if(u.origin!==new URL(navigation.resultUrl).origin)fail();receipt={idSelector:r.idSelector,pathTemplate:r.pathTemplate,idField:r.idField,statusField:r.statusField,expectedStatus:r.expectedStatus};}
 return {version:1,steps,submitSelector:raw.submitSelector,...(navigation?{navigation}:{}),...(receipt?{receipt}:{}),...(continuation?{continuation}:{}),resultRule:{card:raw.resultRule.card,title:raw.resultRule.title,link:raw.resultRule.link,cover:raw.resultRule.cover,...(scopedRoot?{scopedRoot}:{}),...(coverOrigins?{coverOrigins:[...coverOrigins].sort()}: {})}};
}
globalThis.jingsouNormalizeUploadFlow=jingsouNormalizeUploadFlow;

function customReverseDefinition(mode, address, example = "", selector = "", uploadFlow = undefined, uploadRule = undefined) {
  if((uploadFlow!==undefined||uploadRule!==undefined)&&mode!=="assist")throw Error("学习上传规则仅适用于文件搜图");
  if(uploadRule!==undefined){const core=learnedUploadRuleCore(Object.fromEntries(Object.entries(uploadRule).filter(([k])=>k!=="sha256")));if(uploadRule.site!==new URL(address).origin||uploadRule.inputSelector!==selector||typeof uploadRule.sha256!=="string")throw Error("学习上传规则与引擎入口不匹配");}
  const token = "{imageUrl}";
  const explicitTemplate = mode === "url" && address.includes(token);
  if (explicitTemplate) {
    const match = address.match(/^https:\/\/([^/?#]+)/i);
    if (!match || match[1].includes(token) || address.split(token).length !== 2)
      throw Error("{imageUrl} 必须在网址路径或参数中出现一次");
  }
  let url;
  try { url = new URL(address.replace(token, "example-image")); }
  catch { throw Error("请输入有效的 HTTPS 网站地址"); }
  if (url.protocol !== "https:" || url.username || url.password) throw Error("请输入有效的 HTTPS 网站地址");
  if (mode === "assist") {if(uploadFlow!==undefined&&(!selector||url.search||url.hash))throw Error("复杂上传须绑定稳定入口及文件控件");const flow=uploadFlow===undefined?undefined:jingsouNormalizeUploadFlow(uploadFlow);if(flow?.navigation&&(new URL(flow.navigation.actionUrl).origin!==url.origin||new URL(flow.navigation.resultUrl).origin!==url.origin||flow.navigation.resultUrl===url.href))throw Error("跨文档上传须绑定同源独立结果页");return { mode, home: url.href, uploadSelector: selector, ...(flow?{uploadFlow:flow}:{}),...(uploadRule?{uploadRule}:{}) };}
  if (mode !== "url") throw Error("请选择搜图方式");
  if (explicitTemplate) {
    const marker = "JINGSOU_REGISTRY_IMAGE";
    if (address.includes(marker)) throw Error("图片网址模板包含保留标记");
    const target = new URL(address.replace(token, marker));
    if (target.hash.includes(marker) || !(target.pathname.includes(marker) || [...target.searchParams.values()].some(v=>v.includes(marker))))
      throw Error("{imageUrl} 必须位于路径或查询参数值中");
    return { mode, template: address };
  }

  const matches = [...url.searchParams].filter(([, value]) => value === example && value);
  if (!/^https?:\/\//i.test(example) || matches.length !== 1 || url.searchParams.getAll(matches[0][0]).length !== 1)
    throw Error("无法唯一识别图片网址参数，请填写包含 {imageUrl} 的模板");
  url.searchParams.set(matches[0][0], token);
  return { mode, template: url.href.replace("%7BimageUrl%7D", token) };
}

// Shared registry mutation used by settings and the learner's explicit promotion.
async function jingsouMutateCustomEngines(storage,locks,update){
  if(!storage?.get||!storage?.set||!locks?.request||typeof update!=="function")throw Error("自定义引擎注册表不可用");
  return locks.request("jingsou-custom-engines",async()=>{
    const {customEngines:saved=[]}=await storage.get("customEngines");
    if(!Array.isArray(saved))throw Error("自定义引擎注册表损坏，拒绝覆盖");
    const before=JSON.stringify(saved),next=await update(saved);
    if(!Array.isArray(next))throw Error("自定义引擎修改无效");
    if(JSON.stringify(next)===before)return next;
    await storage.set({customEngines:next});
    const actual=(await storage.get("customEngines")).customEngines;
    if(!Array.isArray(actual)||JSON.stringify(actual)!==JSON.stringify(next))throw Error("自定义引擎保存回读未确认，请检查设置，勿重复提交");
    return actual;
  });
}
// Versioned learner upload rules bind the visible trigger to the actual file input.
const LEARNED_UPLOAD_RULE_SCHEMA=1;
const LEARNED_UPLOAD_NEGATIVE_CASES=Object.freeze(['ambiguous-inputs','avatar-profile','already-populated','capture-input','disabled-input','replaced-trigger','cross-document']);
function learnedUploadRuleCore(raw){
 if(!raw||typeof raw!=="object"||Array.isArray(raw)||Object.keys(raw).sort().join(',')!=='createdAt,inputSelector,negativeEvidence,relation,revision,ruleId,samples,schemaVersion,site,triggerSelector')throw Error("学习上传规则字段无效");
 const site=new URL(raw.site);
 if(site.origin!==raw.site||site.protocol!=="https:"||site.username||site.password||site.pathname!=="/")throw Error("学习上传规则站点身份无效");
 if(raw.schemaVersion!==LEARNED_UPLOAD_RULE_SCHEMA||!Number.isSafeInteger(raw.revision)||raw.revision<1||!/^upload-rule-[a-f0-9-]{36}$/i.test(raw.ruleId)||!Number.isSafeInteger(raw.createdAt)||raw.createdAt<0||raw.createdAt>Date.now()+5000)throw Error("学习上传规则版本无效");
 for(const value of [raw.inputSelector,raw.triggerSelector])if(typeof value!=="string"||!value.trim()||value!==value.trim()||value.length>512)throw Error("触发器或真实文件控件选择器无效");
 if(raw.relation!=="visible-trigger-to-file-input-v1")throw Error("触发器关联方式未知");
 if(!Array.isArray(raw.samples)||raw.samples.length!==2)throw Error("必须提供两个独立文档样本");
 const ids=new Set(),docs=new Set();
 for(const row of raw.samples){
  if(!row||Object.keys(row).sort().join(',')!=='added,association,documentHash,sampleId'||!/^sample-[a-f0-9-]{36}$/i.test(row.sampleId)||ids.has(row.sampleId)||!/^([a-f0-9]{64})$/i.test(row.documentHash)||docs.has(row.documentHash)||!Number.isInteger(row.added)||row.added<2)throw Error("双独立样本证据无效");
  const a=row.association;
  if(!a||Object.keys(a).sort().join(',')!=='inputSelector,inputStructureHash,method,relation,triggerSelector,triggerStructureHash'||a.relation!==raw.relation||a.inputSelector!==raw.inputSelector||a.triggerSelector!==raw.triggerSelector||!['self','label-for','unique-ancestor','unique-document'].includes(a.method)||!/^([a-f0-9]{64})$/i.test(a.triggerStructureHash||'')||!/^([a-f0-9]{64})$/i.test(a.inputStructureHash||''))throw Error("样本缺少触发器与真实 input 的关联结构证据");
  ids.add(row.sampleId);docs.add(row.documentHash);
 }
 const n=raw.negativeEvidence;
 if(!n||Object.keys(n).sort().join(',')!=='cases,suite'||n.suite!=="upload-input-negative-v1"||!Array.isArray(n.cases)||JSON.stringify([...n.cases].sort())!==JSON.stringify([...LEARNED_UPLOAD_NEGATIVE_CASES].sort()))throw Error("上传规则缺少完整负例证据");
 return {schemaVersion:raw.schemaVersion,ruleId:raw.ruleId,revision:raw.revision,site:raw.site,triggerSelector:raw.triggerSelector,inputSelector:raw.inputSelector,relation:raw.relation,samples:raw.samples.map(x=>({sampleId:x.sampleId,documentHash:x.documentHash,added:x.added,association:{relation:x.association.relation,method:x.association.method,triggerSelector:x.association.triggerSelector,inputSelector:x.association.inputSelector,triggerStructureHash:x.association.triggerStructureHash,inputStructureHash:x.association.inputStructureHash}})),negativeEvidence:{suite:n.suite,cases:[...n.cases].sort()},createdAt:raw.createdAt};
}
async function jingsouBuildLearnedUploadRule({site,triggerSelector,inputSelector,samples,createdAt=Date.now(),ruleId='upload-rule-'+crypto.randomUUID(),revision=1}){
 const core=learnedUploadRuleCore({schemaVersion:1,ruleId,revision,site,triggerSelector,inputSelector,relation:'visible-trigger-to-file-input-v1',samples,negativeEvidence:{suite:'upload-input-negative-v1',cases:[...LEARNED_UPLOAD_NEGATIVE_CASES]},createdAt});
 const bytes=new TextEncoder().encode(JSON.stringify(core)),hash=await crypto.subtle.digest('SHA-256',bytes);
 return {...core,sha256:Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')};
}
async function jingsouVerifyLearnedUploadRule(raw,{site,inputSelector}={}){
 if(!raw||Object.keys(raw).sort().join(',')!=='createdAt,inputSelector,negativeEvidence,relation,revision,ruleId,samples,schemaVersion,sha256,site,triggerSelector'||!/^([a-f0-9]{64})$/i.test(raw.sha256||''))throw Error("学习上传规则哈希或字段无效");
 const core=learnedUploadRuleCore(Object.fromEntries(Object.entries(raw).filter(([k])=>k!=='sha256')));
 if(site&&core.site!==site||inputSelector&&core.inputSelector!==inputSelector)throw Error("学习上传规则与当前网站或文件控件不一致");
 const bytes=new TextEncoder().encode(JSON.stringify(core)),hash=await crypto.subtle.digest('SHA-256',bytes),actual=Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
 if(actual!==raw.sha256)throw Error("学习上传规则哈希不一致");return {...core,sha256:actual};
}
async function jingsouAppendLearnedUploadRuleRevision(storage,locks,engineId,rule){
 return jingsouMutateCustomEngines(storage,locks,async saved=>{
  const matches=saved.filter(engine=>engine?.id===engineId);
  if(matches.length!==1)throw Error("指定引擎不存在或身份不唯一");
  const engine=matches[0];if(engine.category!=="reverse"||engine.mode!=="assist")throw Error("指定引擎不是学习上传入口");
  const def=jingsouLearnedUploadDefinition(engine.home,engine.uploadSelector),nextRule=await jingsouVerifyLearnedUploadRule(rule,{site:new URL(def.home).origin,inputSelector:def.uploadSelector});
  const history=Array.isArray(engine.uploadRuleHistory)?engine.uploadRuleHistory:[engine.uploadRule];
  if(!history.length||history.some((r,i)=>!r||!Number.isSafeInteger(r.revision)||r.revision<1||i>0&&r.revision<=history[i-1].revision)||new Set(history.map(r=>r.ruleId)).size!==history.length)throw Error("学习上传规则历史身份无效");
  const current=history.at(-1);if(nextRule.site!==current.site||nextRule.revision!==current.revision+1||history.some(r=>r.ruleId===nextRule.ruleId))throw Error("学习上传规则修订必须递增且保持站点身份");
  return saved.map(row=>row!==engine?row:{...engine,uploadRuleHistory:[...history,nextRule],uploadRule:nextRule,uploadRuleStatus:'active',activeUploadRuleRevision:nextRule.revision,uploadRuleReceipt:{ruleId:nextRule.ruleId,revision:nextRule.revision,sha256:nextRule.sha256,acceptedAt:Date.now()}});
 });
}
async function jingsouRevokeLearnedUploadRule(storage,locks,engineId){
 return jingsouMutateCustomEngines(storage,locks,async saved=>saved.map(engine=>{
  if(engine.id!==engineId)return engine;
  if(!engine.uploadRule||!engine.uploadRuleReceipt)throw Error("引擎没有可撤销的学习上传规则");
  return {...engine,uploadRuleStatus:'revoked',uploadRuleReceipt:{...engine.uploadRuleReceipt,revokedAt:Date.now()}};
 }));
}
async function jingsouRollbackLearnedUploadRule(storage,locks,engineId,revision){
 if(!Number.isSafeInteger(revision)||revision<1)throw Error("回滚版本无效");
 return jingsouMutateCustomEngines(storage,locks,async saved=>{
  const matches=saved.filter(engine=>engine.id===engineId);
  if(matches.length!==1)throw Error("指定引擎不存在或身份不唯一");
  const engine=matches[0],history=Array.isArray(engine.uploadRuleHistory)?engine.uploadRuleHistory:[engine.uploadRule];
  const candidates=history.filter(x=>x?.revision===revision);
  if(candidates.length!==1)throw Error("指定学习上传规则版本不存在或不唯一");
  if(engine.category!=="reverse"||engine.mode!=="assist")throw Error("指定引擎不是学习上传入口");
  const definition=jingsouLearnedUploadDefinition(engine.home,engine.uploadSelector);
  const rule=await jingsouVerifyLearnedUploadRule(candidates[0],{site:new URL(definition.home).origin,inputSelector:definition.uploadSelector});
  return saved.map(row=>row!==engine?row:{...engine,uploadRule:rule,uploadRuleStatus:'active',activeUploadRuleRevision:revision,uploadRuleReceipt:{ruleId:rule.ruleId,revision:rule.revision,sha256:rule.sha256,acceptedAt:Date.now(),rollback:true}});
 });
}
// Learner promotion accepts only a clean, stable HTTPS entry. Built-in reverse
// sites keep their existing provider adapter, including blocked web capabilities.
function jingsouLearnedUploadDefinition(url,selector,catalog=ENGINE_CATALOG){
  if(typeof url!=="string"||typeof selector!=="string"||!selector.trim()||selector!==selector.trim()||selector.length>512)throw Error("学习上传控件无效");
  const target=new URL(url);if(target.href!==url||target.protocol!=="https:"||target.search||target.hash||target.username||target.password)throw Error("仅登记不含查询参数、片段或凭据的稳定 HTTPS 上传入口");
  const host=s=>s.replace(/^www\./i,"").toLowerCase(),h=host(target.hostname);
  const builtin=/(^|\.)yandex\.ru$/i.test(h)||catalog.some(e=>{if(e.category!=="reverse")return false;try{const b=host(new URL(e.home||e.template).hostname);return h===b||h.endsWith("."+b)||b.endsWith("."+h);}catch{return false;}});
  if(builtin)throw Error("内置反搜网站须沿现有专用适配器审核，不能以学习规则覆盖或绕过");
  return customReverseDefinition("assist",url,"",selector);
}
function jingsouLearnedUploadPromotionReady(raw){
 try{
  if(!raw||typeof raw!=='object'||!Array.isArray(raw.rows)||typeof raw.key!=='string'||!raw.key||typeof raw.doc!=='string'||!raw.doc||raw.markerDoc!==raw.doc||raw.checked?.doc!==raw.doc||raw.checked.unique<2||raw.observation?.doc!==raw.doc||raw.observation.status!=='new-results-observed'||raw.observation.added<2||raw.observation.selector!==raw.selector||!raw.rule||JSON.stringify(raw.observation.rule)!==JSON.stringify(raw.rule))return false;
  const a=raw.association,hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
  if(!a||a.relation!=='visible-trigger-to-file-input-v1'||typeof a.method!=='string'||!a.method||typeof a.triggerSelector!=='string'||!a.triggerSelector||typeof a.inputSelector!=='string'||a.inputSelector!==raw.selector||!hash(a.triggerStructureHash)||!hash(a.inputStructureHash))return false;
  const flow=raw.uploadFlow==null?null:jingsouNormalizeUploadFlow(raw.uploadFlow);
  if(flow&&(!flow.resultRule||!flow.resultRule.card||!flow.resultRule.title||!flow.resultRule.link))return false;
  const rows=raw.rows.filter(row=>row?.key===raw.key),docs=new Set(),documentHashes=new Set(),sampleIds=new Set();
  if(rows.length<2||rows.filter(row=>row.doc===raw.doc).length!==1)return false;
  for(const row of rows){
   const sample=row?.sample,sa=sample?.association;
   if(typeof row.doc!=='string'||!row.doc||!sample||typeof sample.sampleId!=='string'||!sample.sampleId||!hash(sample.documentHash)||!Number.isInteger(sample.added)||sample.added<2||!sa||sa.relation!==a.relation||sa.method!==a.method||sa.triggerSelector!==a.triggerSelector||sa.inputSelector!==a.inputSelector||!hash(sa.triggerStructureHash)||!hash(sa.inputStructureHash))return false;
   if(docs.has(row.doc)||documentHashes.has(sample.documentHash)||sampleIds.has(sample.sampleId))return false;
   docs.add(row.doc);documentHashes.add(sample.documentHash);sampleIds.add(sample.sampleId);
  }
  const current=rows.find(row=>row.doc===raw.doc)?.sample?.association;
  return docs.size>=2&&documentHashes.size>=2&&sampleIds.size===rows.length&&current?.triggerStructureHash===a.triggerStructureHash&&current?.inputStructureHash===a.inputStructureHash;
 }catch{return false;}
}
globalThis.jingsouLearnedUploadPromotionReady=jingsouLearnedUploadPromotionReady;

function jingsouNormalizeWorkflowSource(raw){
 if(raw===undefined||raw===null)return null;
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).sort().join(',')!=='rev,sha256'||!Number.isSafeInteger(raw.rev)||raw.rev<1||typeof raw.sha256!=='string'||! /^[a-f0-9]{64}$/i.test(raw.sha256))throw Error("图片行为链修订引用无效");
 return {rev:raw.rev,sha256:raw.sha256.toLowerCase()};
}
// Only historical V1 evidence without association is recognized here. The
// formal verifier above remains strict; this path never supplies execution proof.
async function legacyLearnedUploadEvidence(raw,site,selector){
 if(!raw||!Array.isArray(raw.samples)||raw.samples.length!==2||raw.samples.some(x=>!x||Object.keys(x).sort().join(',')!=='added,documentHash,sampleId')||! /^[a-f0-9]{64}$/.test(raw.sha256||''))throw Error("旧版学习上传规则结构或哈希无效");
 const dummy=raw.samples.map(x=>({...x,association:{relation:raw.relation,method:'self',triggerSelector:raw.triggerSelector,inputSelector:raw.inputSelector,triggerStructureHash:'0'.repeat(64),inputStructureHash:'0'.repeat(64)}}));
 // Synthetic association only exercises the shared non-association field validator;
 // it is discarded before hash verification and never returned or persisted.
 const core=learnedUploadRuleCore({...Object.fromEntries(Object.entries(raw).filter(([k])=>k!=='sha256')),samples:dummy});
 if(core.site!==site||core.inputSelector!==selector)throw Error("旧版规则与入口不一致");
 const legacy={...core,samples:core.samples.map(({association,...x})=>x)};
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(legacy)))),x=>x.toString(16).padStart(2,'0')).join('');
 if(hash!==raw.sha256)throw Error("旧版学习上传规则哈希不一致");
 return legacy;
}
// Existing legacy registrations are explicit upgrade targets, never new engines.
async function jingsouLegacyUploadUpgradeTarget(saved,url,selector){
 if(!Array.isArray(saved))throw Error("自定义引擎注册表损坏，拒绝覆盖");
 const def=jingsouLearnedUploadDefinition(url,selector);
 const matches=saved.filter(e=>e?.category==="reverse"&&e.mode==="assist"&&e.home===def.home);
 if(!matches.length)return null;
 if(matches.length!==1)throw Error("此上传入口身份不唯一，请先核对设置");
 const row=matches[0];
 if(typeof row.id!=="string"||!/^custom-[a-z0-9-]{1,80}$/i.test(row.id)||saved.filter(e=>e?.id===row.id).length!==1||row.uploadSelector!==selector)throw Error("旧登记入口或控件身份不一致，请先核对设置");
 if(row.workflowSource)throw Error("此上传入口已绑定行为链，请在原规则审查链修订，不新建或覆盖");
 let revision=1;
 if(row.uploadRule){
  if(row.uploadRule.samples?.some(x=>x&&Object.hasOwn(x,'association')))throw Error("此上传入口已登记为版本规则，请在原规则审查链修订，不新建或覆盖");
  if(!['active','revoked'].includes(row.uploadRuleStatus)||!Array.isArray(row.uploadRuleHistory)||!row.uploadRuleHistory.length||row.uploadRuleHistory.length>128)throw Error("旧版规则历史身份无效");
  const ids=new Set();let last=0;const site=new URL(def.home).origin;
  for(const old of row.uploadRuleHistory){await legacyLearnedUploadEvidence(old,site,selector);if(old.revision<=last||ids.has(old.ruleId))throw Error("旧版规则历史身份无效");last=old.revision;ids.add(old.ruleId);}
  await legacyLearnedUploadEvidence(row.uploadRule,site,selector);
  const active=row.uploadRule,receipt=row.uploadRuleReceipt;
  if(!receipt||row.activeUploadRuleRevision!==active.revision||receipt.ruleId!==active.ruleId||receipt.revision!==active.revision||receipt.sha256!==active.sha256||!row.uploadRuleHistory.some(x=>JSON.stringify(x)===JSON.stringify(active)))throw Error("旧版规则回执身份无效");
  revision=last+1;
 }else if(row.uploadRuleReceipt||row.uploadRuleHistory!==undefined||row.activeUploadRuleRevision!==undefined||row.uploadRuleStatus!==undefined&&row.uploadRuleStatus!=="legacy-unversioned")throw Error("旧登记规则身份无效");
 return {id:row.id,revision,snapshot:JSON.stringify(row)};
}
async function jingsouRegisterLearnedUpload(storage,locks,{name,url,selector,id,verify,uploadFlow,uploadRule,workflowSource,upgradeExpected=null}){
 if(typeof name!=="string"||!name.trim()||name.length>100||typeof id!=="string"||!/^custom-[a-z0-9-]{1,80}$/i.test(id)||typeof verify!=="function")throw Error("学习上传登记参数无效");
 const base=jingsouLearnedUploadDefinition(url,selector),verifiedRule=uploadRule===undefined?null:await jingsouVerifyLearnedUploadRule(uploadRule,{site:new URL(url).origin,inputSelector:selector}),source=jingsouNormalizeWorkflowSource(workflowSource);
 if(source&&(!verifiedRule||!uploadFlow?.resultRule))throw Error("绑定八步行为链必须同时提供已核验上传规则和正式结果采集规则");
 const definition=customReverseDefinition(base.mode,base.home,"",base.uploadSelector,uploadFlow,uploadRule);
 return jingsouMutateCustomEngines(storage,locks,async saved=>{
  if(upgradeExpected!==null){
   if(!verifiedRule||!upgradeExpected||typeof upgradeExpected.snapshot!=="string"||upgradeExpected.id!==id)throw Error("旧登记升级须提供新双样本规则与明确原记录");
   const target=await jingsouLegacyUploadUpgradeTarget(saved,url,selector);
   if(!target||target.id!==id||target.snapshot!==upgradeExpected.snapshot||target.revision!==verifiedRule.revision||target.revision!==upgradeExpected.revision)throw Error("旧登记已变化，请重新核验");
   const prior=saved.find(e=>e.id===id);
   if(prior.uploadFlow&&JSON.stringify(jingsouNormalizeUploadFlow(prior.uploadFlow))!==JSON.stringify(definition.uploadFlow??null))throw Error("旧复杂上传流程必须按原结构重新核验，不覆盖历史流程");
   if((prior.uploadRuleHistory||[]).some(x=>x.ruleId===verifiedRule.ruleId))throw Error("新旧学习上传规则身份重复");
   if(await verify()!==true)throw Error("双样本或目标文档核验未确认");
   const current=(await storage.get("customEngines")).customEngines;
   if(JSON.stringify(current)!==JSON.stringify(saved))throw Error("旧登记已变化，请重新核验");
   const row={...prior,...definition,name:name.trim(),...(source?{workflowSource:source}:{}),uploadRule:verifiedRule,uploadRuleHistory:[...(prior.uploadRuleHistory||[]),verifiedRule],uploadRuleStatus:'active',activeUploadRuleRevision:verifiedRule.revision,uploadRuleReceipt:{ruleId:verifiedRule.ruleId,revision:verifiedRule.revision,sha256:verifiedRule.sha256,acceptedAt:Date.now()}};
   return saved.map(e=>e===prior?row:e);
  }
  if(saved.length>=300)throw Error("自定义引擎已达上限");
  if([...ENGINE_CATALOG,...saved].some(e=>e?.id===id))throw Error("引擎身份冲突");
  if(saved.some(e=>e?.category==="reverse"&&e.mode==="assist"&&e.home===definition.home))throw Error("此上传入口已登记，请在设置中核对原规则");
  if(await verify()!==true)throw Error("双样本或目标文档核验未确认");
  const row={id,name:name.trim(),category:"reverse",...definition,...(source?{workflowSource:source}:{})};
  if(!verifiedRule)return [...saved,{...row,uploadRuleStatus:'legacy-unversioned'}];
  return [...saved,{...row,uploadRule:verifiedRule,uploadRuleHistory:[verifiedRule],uploadRuleStatus:'active',activeUploadRuleRevision:verifiedRule.revision,uploadRuleReceipt:{ruleId:verifiedRule.ruleId,revision:verifiedRule.revision,sha256:verifiedRule.sha256,acceptedAt:Date.now()}}];
 });
}

function customReverseSummary(response) {
  if (!response?.ok) return response?.error || "无法打开自定义搜图网站";
  return response.results.map(({name, status, error}) => name + "：" + (
    status === "new-results-observed" ? "已执行复杂上传并双读确认新增结果（非服务器认证）" :
    status === "input-set" ? "已填入文件，请查看网页是否需要提交" :
    status === "opened" ? "已打开搜图页" : error
  )).join("；");
}

globalThis.ENGINE_CATALOG = ENGINE_CATALOG;
globalThis.DEFAULT_ENABLED = DEFAULT_ENABLED;
globalThis.JingSouResourceCategoryMigration=JingSouResourceCategoryMigration;
globalThis.buildEngineUrl = buildEngineUrl;
globalThis.jingsouBuildLearnedUploadRule=jingsouBuildLearnedUploadRule;
globalThis.jingsouVerifyLearnedUploadRule=jingsouVerifyLearnedUploadRule;
globalThis.jingsouAppendLearnedUploadRuleRevision=jingsouAppendLearnedUploadRuleRevision;
globalThis.jingsouRollbackLearnedUploadRule=jingsouRollbackLearnedUploadRule;
globalThis.jingsouRevokeLearnedUploadRule=jingsouRevokeLearnedUploadRule;

// One local icon map for all built-in engines. Generic, locally packaged MIT symbols
// are used where official redistribution is not verified; custom engines retain text fallback.
function jingsouEngineIconPath(id){
 id=String(id||"");
 if(id.startsWith("google-"))return "icons/engines/google.png";
 if(id==="yandex"||id.startsWith("yandex-"))return "icons/engines/yandex.png";
 if(/^bing-(?:visual|images)(?:-(?:us|uk|de|fr|jp|ca|au|hk))?$/.test(id))return "icons/engines/bing.png";
 const names={baidu:"baidu.png","baidu-images":"baidu.png","sogou-visual":"sogou.png","sogou-images":"sogou.png",tineye:"tineye.png",saucenao:"saucenao.png",ascii2d:"ascii2d.png",iqdb:"iqdb.png"};
 const additional={"lenso":"lenso.png","pinterest":"pinterest.png","pinterest-us":"pinterest.png","pinterest-uk":"pinterest.png","pinterest-de":"pinterest.png","pinterest-fr":"pinterest.png","pinterest-jp":"pinterest.png","pinterest-lens":"pinterest.png","pinterest-lens-us":"pinterest.png","pinterest-lens-uk":"pinterest.png","pinterest-lens-de":"pinterest.png","pinterest-lens-fr":"pinterest.png","pinterest-lens-jp":"pinterest.png","lianty":"lianty.png","3d66":"3d66.png","3d66-image":"3d66.png","znzmo-visual":"znzmo.png","znzmo-3d":"znzmo.png","znzmo-su":"znzmo.png","znzmo-cad":"znzmo.png","znzmo-picture":"znzmo.png","jjkjnet":"jjkjnet.png","jjkjnet-visual":"jjkjnet.png","so-images":"so.png","duckduckgo-images":"duckduckgo.png","flickr":"flickr.png","mungfali":"mungfali.png","xiaohongshu":"xiaohongshu.png","huaban":"huaban.png","wechat-search":"wechat.png","yahoo-web":"yahoo.png","yahoo-tw":"yahoo.png","yahoo-hk":"yahoo.png","startpage":"startpage.png","dogpile":"dogpile.png","qwant":"qwant.png","oscobo":"oscobo.png","gibiru":"gibiru.png","swisscows":"swisscows.png","searxng-leptons":"searxng.png","paulgo":"paulgo.png","naver":"naver.png"};
 return Object.prototype.hasOwnProperty.call(names,id)?"icons/engines/"+names[id]:Object.prototype.hasOwnProperty.call(additional,id)?"icons/engines/"+additional[id]:"";
}

// All pages share the same local icon map; unknown brands use a name fallback.
function jingsouEngineIcon(engine){
 const id=typeof engine==='string'?engine:engine?.id;
 return jingsouEngineIconPath(id);
}
function jingsouEngineBrand(engine){
 const id=String(engine?.id||'');const pair=jingsouManagedSiteKey({...engine,_builtin:true});
 const key=pair?.split(':')[0];const names={google:'Google',bing:'Bing',yandex:'Yandex',pinterest:'Pinterest',baidu:'百度',sogou:'搜狗','3d66':'3D溜溜',jjkjnet:'集简', 'znzmo-su':'知末'};
 if(key&&Object.hasOwn(names,key))return names[key];
 if(/^yahoo-/.test(id))return 'Yahoo';if(/^znzmo-/.test(id))return '知末';
 if(/^custom-v4-/.test(id))return String(engine.name||id).replace(/（试验）$/,'');
 return String(engine?.name||id);
}
