/* User-supplied 2026-11-25 initial profile; never overwrite existing preferences. */
(function(root){const defaults={
  "keywordGroups": [
    "外网搜索"
  ],
  "keywordBuiltinGroups": {
    "google-au-images": "外网搜索",
    "google-ca-images": "外网搜索",
    "google-de-images": "外网搜索",
    "google-fr-images": "外网搜索",
    "google-hk-images": "外网搜索",
    "google-images": "外网搜索",
    "google-jp-images": "外网搜索",
    "google-uk-images": "外网搜索",
    "mungfali": "外网搜索",
    "pinterest": "外网搜索",
    "pinterest-de": "外网搜索",
    "pinterest-fr": "外网搜索",
    "pinterest-jp": "外网搜索",
    "pinterest-lens-de": "外网搜索",
    "pinterest-lens-fr": "外网搜索",
    "pinterest-lens-jp": "外网搜索",
    "pinterest-lens-uk": "外网搜索",
    "pinterest-lens-us": "外网搜索",
    "pinterest-uk": "外网搜索",
    "pinterest-us": "外网搜索",
    "yandex-am-images": "外网搜索",
    "yandex-az-images": "外网搜索",
    "yandex-by-images": "外网搜索",
    "yandex-ge-images": "外网搜索",
    "yandex-images": "外网搜索",
    "yandex-kz-images": "外网搜索",
    "yandex-md-images": "外网搜索",
    "yandex-ru-images": "外网搜索",
    "yandex-tr": "外网搜索",
    "yandex-tr-images": "外网搜索",
    "yandex-uz-images": "外网搜索"
  },
  "customEngines": [],
  "enabled": {
    "keyword": [
      "google-images",
      "yandex-images",
      "bing-images",
      "baidu-images",
      "sogou-images",
      "so-images",
      "duckduckgo-images",
      "flickr",
      "pinterest",
      "mungfali",
      "xiaohongshu",
      "huaban",
      "wechat-search",
      "pinterest-us"
    ],
    "design": [
      "3d66",
      "jjkjnet",
      "znzmo-3d",
      "znzmo-su",
      "znzmo-cad",
      "znzmo-picture"
    ],
    "reverse": [
      "google-lens",
      "pinterest-lens",
      "yandex",
      "bing-visual"
    ]
  },
  "reverseEngineOrder": [
    "google-lens",
    "pinterest-lens",
    "yandex",
    "bing-visual",
    "google-lens-hk",
    "google-lens-jp",
    "google-lens-uk",
    "google-lens-de",
    "google-lens-fr",
    "google-lens-ca",
    "google-lens-au",
    "yandex-tr",
    "yandex-kz",
     "yandex-kz-reverse-images",
    "yandex",
    "yandex-ru",
    "yandex-by",
    "yandex-uz",
    "yandex-az",
    "yandex-ge",
    "yandex-md",
    "yandex-am",
    "pinterest-lens-de",
    "pinterest-lens-uk",
    "pinterest-lens",
    "pinterest-lens-us",
    "pinterest-lens-fr",
    "pinterest-lens-jp",
    "bing-visual",
    "bing-visual-us",
    "bing-visual-uk",
    "bing-visual-de",
    "bing-visual-fr",
    "bing-visual-jp",
    "bing-visual-ca",
    "bing-visual-au",
    "bing-visual-hk",
    "lenso",
    "baidu",
    "tineye",
    "lianty",
    "saucenao",
    "ascii2d",
    "iqdb",
    "3d66-image",
    "znzmo-visual",
    "jjkjnet-visual",
    "sogou-visual"
  ]
};function missingInitialConfig(current){return Object.fromEntries(Object.entries(defaults).filter(([k])=>!Object.prototype.hasOwnProperty.call(current,k)).map(([k,v])=>[k,JSON.parse(JSON.stringify(v))]));} 
function migrateFactoryReverseDefaults(current){
 const patch={};
 const enabled=current?.enabled;
 const oldEnabled=["pinterest-lens-uk","pinterest-lens","pinterest-lens-us","pinterest-lens-de","pinterest-lens-fr","pinterest-lens-jp"];
 if(enabled&&Array.isArray(enabled.reverse)&&JSON.stringify(enabled.reverse)===JSON.stringify(oldEnabled)){
  patch.enabled={...enabled,reverse:["google-lens","pinterest-lens","yandex","bing-visual"]};
 }
 const order=current?.reverseEngineOrder;
 const oldOrderPrefix=["google-lens","google-lens-hk","google-lens-jp","google-lens-uk"];
 if(Array.isArray(order)&&oldOrderPrefix.every((id,index)=>order[index]===id)){
  patch.reverseEngineOrder=["google-lens","pinterest-lens","yandex","bing-visual",...order.filter(id=>!["google-lens","pinterest-lens","yandex","bing-visual"].includes(id))];
 }
 return patch;
}
const api={defaults,missingInitialConfig,migrateFactoryReverseDefaults};if(typeof module==="object"&&module.exports)module.exports=api;root.JingSouInitialSites=api;})(globalThis);
