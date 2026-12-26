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
 const preferred=current?.preferredReverseEngines&&typeof current.preferredReverseEngines==="object"&&!Array.isArray(current.preferredReverseEngines)?current.preferredReverseEngines:{};
 const preferredYandex=typeof preferred.yandex==="string"&&/^yandex(?:-[a-z0-9-]+)?$/.test(preferred.yandex)?preferred.yandex:"yandex-kz";
 const targetEnabled=["google-lens","bing-visual",preferredYandex,"pinterest-lens"];
 const oldEnabled=["google-lens","pinterest-lens","yandex","bing-visual"],priorEnabled=["google-lens","bing-visual","yandex","pinterest-lens"];
 if(enabled&&Array.isArray(enabled.reverse)&&(JSON.stringify(enabled.reverse)===JSON.stringify(oldEnabled)||JSON.stringify(enabled.reverse)===JSON.stringify(priorEnabled)))patch.enabled={...enabled,reverse:targetEnabled};
 const order=current?.reverseEngineOrder,priorFactoryOrder=defaults.reverseEngineOrder.slice();
 const kzIndex=priorFactoryOrder.indexOf("yandex-kz"),trIndex=priorFactoryOrder.indexOf("yandex-tr"),internationalIndex=priorFactoryOrder.indexOf("yandex");
 if(kzIndex>=0&&trIndex>=0&&internationalIndex>=0){priorFactoryOrder[kzIndex]="yandex";priorFactoryOrder[trIndex]="yandex-kz";priorFactoryOrder[internationalIndex]="yandex-tr";}
 const oldPrefix=["google-lens","pinterest-lens","yandex","bing-visual"];
 const isLegacyFactoryOrder=Array.isArray(order)&&oldPrefix.every((id,index)=>order[index]===id);
 const isPriorFactoryOrder=Array.isArray(order)&&JSON.stringify(order)===JSON.stringify(priorFactoryOrder);
 if(isLegacyFactoryOrder||isPriorFactoryOrder){
  const head=["google-lens","bing-visual",preferredYandex,"pinterest-lens"],headSet=new Set(head);
  const rest=order.filter(id=>!headSet.has(id)&&id!=="yandex");
  if(preferredYandex!=="yandex"&&order.includes("yandex")){const firstYandex=rest.findIndex(id=>id==="yandex"||id.startsWith("yandex-"));rest.splice(firstYandex<0?rest.length:firstYandex+1,0,"yandex");}
  patch.reverseEngineOrder=[...head,...rest];
 }
 if(!Array.isArray(current?.reverseBrandOrder))patch.reverseBrandOrder=["google","bing","yandex","pinterest"];
 const preferredDefaults={google:"google-lens",bing:"bing-visual",yandex:"yandex-kz",pinterest:"pinterest-lens"},mergedPreferred={...preferredDefaults,...preferred};
 if(Object.keys(preferredDefaults).some(key=>typeof preferred[key]!=="string"||!preferred[key].length))patch.preferredReverseEngines=mergedPreferred;
 return patch;
}
const api={defaults,missingInitialConfig,migrateFactoryReverseDefaults};if(typeof module==="object"&&module.exports)module.exports=api;root.JingSouInitialSites=api;})(globalThis);
