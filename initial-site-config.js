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
  "reverseBrandOrder": ["google", "bing", "yandex", "pinterest"],
  "preferredReverseEngines": {
    "google": "google-lens",
    "bing": "bing-visual",
    "yandex": "yandex-kz",
    "pinterest": "pinterest-lens"
  },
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
      "bing-visual",
      "yandex-kz",
      "pinterest-lens"
    ]
  },
  "reverseEngineOrder": [
    "google-lens",
    "google-lens-hk",
    "google-lens-jp",
    "google-lens-uk",
    "google-lens-de",
    "google-lens-fr",
    "google-lens-ca",
    "google-lens-au",
    "bing-visual",
    "bing-visual-us",
    "bing-visual-uk",
    "bing-visual-de",
    "bing-visual-fr",
    "bing-visual-jp",
    "bing-visual-ca",
    "bing-visual-au",
    "bing-visual-hk",
    "yandex-kz",
    "yandex-tr",
    "yandex",
    "yandex-kz-reverse-images",
    "yandex-ru",
    "yandex-by",
    "yandex-uz",
    "yandex-az",
    "yandex-ge",
    "yandex-md",
    "yandex-am",
    "pinterest-lens",
    "pinterest-lens-de",
    "pinterest-lens-uk",
    "pinterest-lens-us",
    "pinterest-lens-fr",
    "pinterest-lens-jp",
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
 const oldEnabled=["google-lens","pinterest-lens","yandex","bing-visual"];
 if(enabled&&Array.isArray(enabled.reverse)&&JSON.stringify(enabled.reverse)===JSON.stringify(oldEnabled)){
  patch.enabled={...enabled,reverse:["google-lens","bing-visual","yandex-kz","pinterest-lens"]};
 }
 const order=current?.reverseEngineOrder;
 const oldOrderPrefix=["google-lens","pinterest-lens","yandex","bing-visual"];
 if(Array.isArray(order)&&oldOrderPrefix.every((id,index)=>order[index]===id)){
  const brand=id=>id==="google-lens"||id.startsWith("google-lens-")?"google":
   id==="bing-visual"||id.startsWith("bing-visual-")?"bing":
   id==="yandex"||id.startsWith("yandex-")?"yandex":
   id==="pinterest-lens"||id.startsWith("pinterest-lens-")?"pinterest":"other";
  const rank={google:0,bing:1,yandex:2,pinterest:3,other:4};
  const yandexRank=id=>id==="yandex-kz"?0:id==="yandex-tr"?1:id==="yandex"?2:3;
  patch.reverseEngineOrder=order.map((id,index)=>({id,index})).sort((a,b)=>
   rank[brand(a.id)]-rank[brand(b.id)]||
   (brand(a.id)==="yandex"?yandexRank(a.id)-yandexRank(b.id):0)||a.index-b.index).map(x=>x.id);
 }
 if(!Array.isArray(current?.reverseBrandOrder))
  patch.reverseBrandOrder=["google","bing","yandex","pinterest"];
 const preferredDefaults={google:"google-lens",bing:"bing-visual",yandex:"yandex-kz",pinterest:"pinterest-lens"};
 const preferred=current?.preferredReverseEngines&&typeof current.preferredReverseEngines==="object"&&!Array.isArray(current.preferredReverseEngines)?current.preferredReverseEngines:{};
 const mergedPreferred={...preferredDefaults,...preferred};
 if(Object.keys(preferredDefaults).some(key=>preferred[key]!==preferredDefaults[key]&&!(typeof preferred[key]==="string"&&preferred[key].length)))
  patch.preferredReverseEngines=mergedPreferred;
 return patch;
}
const api={defaults,missingInitialConfig,migrateFactoryReverseDefaults};if(typeof module==="object"&&module.exports)module.exports=api;root.JingSouInitialSites=api;})(globalThis);
