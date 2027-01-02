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
      "pinterest-us",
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
function migrateResourceCategories(current){
 if(!current||typeof current!=="object"||Array.isArray(current))throw Error("RESOURCE_SETTINGS_INVALID");
 const migrate=root.JingSouResourceCategoryMigration?.normalizeSettings;
 if(typeof migrate!=="function")throw Error("RESOURCE_CATEGORY_MIGRATION_UNAVAILABLE");
 const normalized=migrate(current),patch={};
 if(Object.prototype.hasOwnProperty.call(current,"enabled")&&JSON.stringify(normalized.enabled)!==JSON.stringify(current.enabled))patch.enabled=normalized.enabled;
 if(Object.prototype.hasOwnProperty.call(current,"customEngines")&&JSON.stringify(normalized.customEngines)!==JSON.stringify(current.customEngines))patch.customEngines=normalized.customEngines;
 return patch;
}
function migrateFactoryReverseDefaults(current){
 const patch={};
 const enabled=current?.enabled;
 const preferred=current?.preferredReverseEngines&&typeof current.preferredReverseEngines==="object"&&!Array.isArray(current.preferredReverseEngines)?current.preferredReverseEngines:{};
 const order=current?.reverseEngineOrder;
 const knownEngineIds=new Set(defaults.reverseEngineOrder);
 for(const engine of Array.isArray(current?.customEngines)?current.customEngines:[]){
  if(engine&&engine.category==="reverse"&&typeof engine.id==="string"&&/^[a-zA-Z0-9_-]{1,80}$/.test(engine.id)&&
     typeof engine.name==="string"&&engine.name.trim())knownEngineIds.add(engine.id);
 }
 const preferredDefaults={google:"google-lens",bing:"bing-visual",yandex:"yandex-kz",pinterest:"pinterest-lens"};
 const belongsToBrand={
  google:id=>id==="google-lens"||id.startsWith("google-lens-"),
  bing:id=>id==="bing-visual"||id.startsWith("bing-visual-"),
  yandex:id=>(id==="yandex"||id.startsWith("yandex-"))&&id!=="yandex-kz-reverse-images",
  pinterest:id=>id==="pinterest-lens"||id.startsWith("pinterest-lens-")
 };
 const safePreferred={};
 for(const [brand,fallback] of Object.entries(preferredDefaults)){
  const id=preferred[brand];
  safePreferred[brand]=typeof id==="string"&&id.length<=80&&knownEngineIds.has(id)&&belongsToBrand[brand](id)?id:fallback;
 }
 const preferredYandex=safePreferred.yandex;
 const targetEnabled=["google-lens","bing-visual",preferredYandex,"pinterest-lens"];
 const oldEnabled=["google-lens","pinterest-lens","yandex","bing-visual"],priorEnabled=["google-lens","bing-visual","yandex","pinterest-lens"];
 const isFactoryEnabled=!!enabled&&Array.isArray(enabled.reverse)&&(JSON.stringify(enabled.reverse)===JSON.stringify(oldEnabled)||JSON.stringify(enabled.reverse)===JSON.stringify(priorEnabled));
 if(isFactoryEnabled)patch.enabled={...enabled,reverse:targetEnabled};
 const priorFactoryOrder=defaults.reverseEngineOrder.slice();
 const kzIndex=priorFactoryOrder.indexOf("yandex-kz"),trIndex=priorFactoryOrder.indexOf("yandex-tr"),internationalIndex=priorFactoryOrder.indexOf("yandex");
 if(kzIndex>=0&&trIndex>=0&&internationalIndex>=0){priorFactoryOrder[kzIndex]="yandex";priorFactoryOrder[trIndex]="yandex-kz";priorFactoryOrder[internationalIndex]="yandex-tr";}
 const legacyFactoryOrder=["google-lens","pinterest-lens","yandex","bing-visual","google-lens-hk","google-lens-jp","google-lens-uk","google-lens-de","google-lens-fr","google-lens-ca","google-lens-au","yandex-tr","yandex-kz","yandex-kz-reverse-images","yandex-ru","yandex-by","yandex-uz","yandex-az","yandex-ge","yandex-md","yandex-am","pinterest-lens-de","pinterest-lens-uk","pinterest-lens-us","pinterest-lens-fr","pinterest-lens-jp","bing-visual-us","bing-visual-uk","bing-visual-de","bing-visual-fr","bing-visual-jp","bing-visual-ca","bing-visual-au","bing-visual-hk","lenso","baidu","tineye","lianty","saucenao","ascii2d","iqdb","3d66-image","znzmo-visual","jjkjnet-visual","sogou-visual"];
 const isLegacyFactoryOrder=Array.isArray(order)&&JSON.stringify(order)===JSON.stringify(legacyFactoryOrder);
 const isPriorFactoryOrder=Array.isArray(order)&&JSON.stringify(order)===JSON.stringify(priorFactoryOrder);
 const isFactoryProfile=isFactoryEnabled||isLegacyFactoryOrder||isPriorFactoryOrder;
 if(isLegacyFactoryOrder||isPriorFactoryOrder){
  const brand=id=>id==="google-lens"||id.startsWith("google-lens-")?"google":id==="bing-visual"||id.startsWith("bing-visual-")?"bing":id==="yandex"||id.startsWith("yandex-")?"yandex":id==="pinterest-lens"||id.startsWith("pinterest-lens-")?"pinterest":"other";
  const rank={google:0,bing:1,yandex:2,pinterest:3,other:4};
  const yandexRank=id=>id===preferredYandex?0:id==="yandex-kz"?1:id==="yandex-tr"?2:id==="yandex"?3:4;
  patch.reverseEngineOrder=order.map((id,index)=>({id,index})).sort((a,b)=>rank[brand(a.id)]-rank[brand(b.id)]||(brand(a.id)==="yandex"?yandexRank(a.id)-yandexRank(b.id):0)||a.index-b.index).map(x=>x.id);
 }
 if(isFactoryProfile){
  if(!Array.isArray(current?.reverseBrandOrder))patch.reverseBrandOrder=["google","bing","yandex","pinterest"];
  if(Object.keys(preferredDefaults).some(key=>safePreferred[key]!==preferred[key]))patch.preferredReverseEngines=safePreferred;
 }
 return patch;
}
const api={defaults,missingInitialConfig,migrateFactoryReverseDefaults,migrateResourceCategories};if(typeof module==="object"&&module.exports)module.exports=api;root.JingSouInitialSites=api;})(globalThis);
