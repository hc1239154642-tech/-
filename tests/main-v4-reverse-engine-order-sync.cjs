'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=path=>fs.readFileSync(path,'utf8');
const context={};vm.createContext(context);
vm.runInContext(read('reverse-brand-order.js'),context,{filename:'reverse-brand-order.js'});
const model=context.JingSouReverseBrand;
const catalog=[
 {id:'google-lens',category:'reverse',name:'Google'},
 {id:'google-lens-hk',category:'reverse',name:'Google HK'},
 {id:'bing-visual',category:'reverse',name:'Bing'},
 {id:'bing-visual-uk',category:'reverse',name:'Bing UK'},
 {id:'yandex-kz',category:'reverse',name:'Yandex KZ'},
 {id:'yandex-tr',category:'reverse',name:'Yandex TR'},
 {id:'pinterest-lens-jp',category:'reverse',name:'Pinterest JP'},
 {id:'lenso',category:'reverse',name:'Lenso'}
];
const brands=['yandex','google','bing','pinterest'];
const engineOrder=['google-lens-hk','google-lens','bing-visual-uk','bing-visual','yandex-tr','yandex-kz','pinterest-lens-jp','lenso'];
const expected=['yandex-tr','yandex-kz','google-lens-hk','google-lens','bing-visual-uk','bing-visual','pinterest-lens-jp','lenso'];
A.deepEqual(Array.from(model.flatten(catalog,engineOrder,brands)),expected,
 'shared settings order means brand order first, then configured individual engine order inside each brand');
const moved=model.moveSelectedWithinBrands(engineOrder,catalog,new Set(['google-lens']), 'top');
const movedExpected=['yandex-tr','yandex-kz','google-lens','google-lens-hk','bing-visual-uk','bing-visual','pinterest-lens-jp','lenso'];
A.deepEqual(Array.from(model.flatten(catalog,moved,brands)),movedExpected,
 'moving one engine in settings changes its position inside the brand without crossing brand order');
const movedBrand=model.moveBrand(brands,'google',-1);
const brandExpected=['google-lens','google-lens-hk','yandex-tr','yandex-kz','bing-visual-uk','bing-visual','pinterest-lens-jp','lenso'];
A.deepEqual(Array.from(model.flatten(catalog,moved,movedBrand)),brandExpected,
 'changing brand priority is reflected independently from per-brand engine order');

const popup=read('popup.js'),gallery=read('gallery.js'),options=read('options.js');
const popupStart=popup.indexOf('function engineListForCurrentTab(){');
const popupEnd=popup.indexOf('\nfunction popupManagedGroups(',popupStart);
A.ok(popupStart>=0&&popupEnd>popupStart,'popup order function exists');
const categoryStart=popup.indexOf('function popupResourceCategory('),categoryEnd=popup.indexOf('\nfunction popupNormalizeResourceSettings',categoryStart);A.ok(categoryStart>=0&&categoryEnd>categoryStart);const popupCategoryHelper=popup.slice(categoryStart,categoryEnd);
const popupFunction=popupCategoryHelper+'\n'+popup.slice(popupStart,popupEnd);
const popupContext=vm.createContext({
 state:{tab:'reverse',hiddenEngineKeys:[],customEngines:[],reverseEngineOrder:engineOrder,reverseBrandOrder:brands},
 ENGINE_CATALOG:catalog,jingsouVisibleEngines:rows=>rows,JingSouReverseBrand:model
});
const popupRows=vm.runInContext(popupFunction+'; engineListForCurrentTab()',popupContext);
A.deepEqual(Array.from(popupRows,x=>x.id),expected,'popup consumes the same stored brand and engine order');

const optionsStart=options.indexOf('function effectiveReverseOrder(){');
const optionsEnd=options.indexOf('\nfunction filteredReverseEngines()',optionsStart);
A.ok(optionsStart>=0&&optionsEnd>optionsStart,'settings effective order function exists');
const optionsFunction=options.slice(optionsStart,optionsEnd);
A.ok(optionsFunction.includes('JingSouReverseBrand.flatten(reverseCatalog(),reverseEngineOrder,reverseBrandOrder)'),
 'settings UI derives its effective order from the shared flatten function');
const optionsContext=vm.createContext({reverseCatalog:()=>catalog,reverseEngineOrder:engineOrder,reverseBrandOrder:brands,JingSouReverseBrand:model});
A.deepEqual(Array.from(vm.runInContext(optionsFunction+'; effectiveReverseOrder()',optionsContext)),expected,
 'settings UI reads back the same effective order');

A.ok(/JingSouReverseBrand\.flatten\(\s*catalog\.filter\(engine=>engine\.category==="reverse"\),\s*settings\.reverseEngineOrder,\s*settings\.reverseBrandOrder\s*\)/.test(gallery),
 'gallery builds its engine catalog from the same persisted brand and engine order');
A.ok(gallery.includes('changes.reverseEngineOrder||changes.reverseBrandOrder')&&gallery.includes('void renderSourceConsole()'),
 'gallery re-reads both ordering keys after settings changes');
A.ok(popup.includes('changes.reverseBrandOrder')&&popup.includes('changes.reverseEngineOrder')&&popup.includes('renderEngines();'),
 'popup re-renders when either persisted order changes');
A.ok(options.includes('chrome.storage.local.set({reverseEngineOrder:normalized,preferredReverseEngines:preferred})')&&
 options.includes('reverseBrandOrder:brands')&&options.includes('reverseEngineOrder:normalized'),
 'settings persists individual and brand order and derives the preferred-engine mirror from that same order');
const html=read('gallery.html');
A.ok(/option value="unified" selected/.test(html),'gallery keeps the previous default unified brand-bar layout');
const unifiedStart=gallery.indexOf('function unifiedBrands(items){');
A.ok(unifiedStart>=0&&gallery.slice(unifiedStart,unifiedStart+4000).includes('for(const engine of items)'),
 'gallery unified renderer iterates the pre-sorted shared order');

const groupOrderSource=read('keyword-group-order.js'),groupOrderContext=vm.createContext({});
vm.runInContext(read('engines.js'),groupOrderContext,{filename:'engines.js'});
vm.runInContext(groupOrderSource,groupOrderContext,{filename:'keyword-group-order.js'});
const groupOrderModel=groupOrderContext.JingSouKeywordGroupOrder;
const legacyGroupCatalog=[{id:'a',category:'keyword'},{id:'b',category:'design'},{id:'c',category:'reverse'}];
const canonicalGroups=groupOrderModel.normalize(['建筑素材'],legacyGroupCatalog,{b:'产品图库',c:'视觉检索'});
A.deepEqual(Array.from(canonicalGroups),['建筑素材','产品图库','视觉检索'],
 'legacy assigned groups are appended in stable catalog order after explicit keywordGroups');
const groupSource=popup.slice(popup.indexOf('function popupManagedGroups('),popup.indexOf('\\nlet cancelPopupEngineBox'));
const groupFactory=new Function('state','jingsouManagedSiteGroup','JingSouKeywordGroupOrder',groupSource+';return popupManagedGroups;');
const declaredGroups=['建筑素材'];
const groupRows=groupFactory({tab:'keyword',customEngines:[{id:'a',category:'keyword',groupPath:'产品图库'}]},engine=>engine.groupPath||'未分组',groupOrderModel)(
 [{id:'b',groupPath:'建筑素材'},{id:'a',groupPath:'产品图库'}],declaredGroups,{},[{id:'b'}]);
A.deepEqual(Array.from(groupRows.keys()),['建筑素材','产品图库'],
 'keyword group display order follows the single persisted keywordGroups array');
A.deepEqual(Array.from(groupRows.get('产品图库'),x=>x.id),['a'],
 'group membership does not create an independent per-group engine sort');
const groupSettingsStart=options.indexOf('async function createKeywordGroup(name)');
A.ok(groupSettingsStart>=0&&options.slice(groupSettingsStart,groupSettingsStart+650).includes('groups:[...groups,path]'),
 'new keyword groups append to the canonical keywordGroups ordering');
A.ok(options.includes('await chrome.storage.local.set(update)'),
 'group create/rename/remove persist through the same group settings transaction');
A.ok(options.includes('const dragIds=[...reverseSortSelected].filter(id=>JingSouReverseBrand.brandOf(id)===dragBrand)'),
 'dragging a selected engine moves the selected block for its brand without silently clearing other-brand selections');
A.ok(options.includes('const confirmed=JingSouReverseOrder.normalize(readback.reverseEngineOrder,live)')&&
 options.includes('排序/首选引擎保存回读不一致'),
 'all bulk and single engine-order actions verify persisted order and preferred mirror readback');
const engineOrderContext=vm.createContext({});
vm.runInContext(read('reverse-engine-order.js'),engineOrderContext,{filename:'reverse-engine-order.js'});
const engineOrderModel=engineOrderContext.JingSouReverseOrder;
const dragCatalog=[...catalog,{id:'yandex',category:'reverse',name:'Yandex'}];
const dragOrder=['google-lens-hk','google-lens','bing-visual-uk','bing-visual','yandex-tr','yandex','yandex-kz','pinterest-lens-jp','lenso'];
const dragged=engineOrderModel.moveSelected(dragOrder,dragCatalog,new Set(['yandex-tr','yandex-kz']),'yandex','after');
A.deepEqual(Array.from(dragged.slice(4,7)),['yandex','yandex-tr','yandex-kz'],
 'same-brand multi-select drag preserves the selected block order at the drop target');
const crossBrand=model.moveSelectedWithinBrands(dragOrder,dragCatalog,new Set(['google-lens','yandex-tr']),'top');
A.deepEqual(Array.from(crossBrand.slice(0,2)),['google-lens','google-lens-hk'],
 'cross-brand bulk top action applies independently inside each brand without crossing brand boundaries');
A.deepEqual(Array.from(crossBrand.slice(4,7)),['yandex-tr','yandex','yandex-kz'],
 'cross-brand bulk top action preserves each brand local order and boundary');


A.ok(options.includes('function keywordGroupCatalog()')&&
 options.includes('builtinManagementCatalog().filter(engine=>engine.registryStatus==="pending-review")')&&
 options.includes('JingSouKeywordGroupOrder.normalize(keywordGroups,keywordGroupCatalog(),keywordBuiltinGroups)'),
 'settings group manager includes pending candidates in the shared deterministic group-order policy');
A.ok(options.includes('siteCandidateList({includePending:true})')&&
 options.includes('engine._pendingReview?"待核验候选（仅分组管理）'),
 'pending candidates appear as distinct review-only cards in the group manager, not as executable palette entries');
A.ok(popup.includes('JingSouKeywordGroupOrder.normalize(declared,'),
 'popup group ordering uses the same canonical group-order policy');
A.ok(gallery.includes('JingSouKeywordGroupOrder.normalize(settings.keywordGroups,catalog,settings.keywordBuiltinGroups)'),
 'gallery group panels use the same canonical group-order policy');
for(const page of ['options.html','group-management.html','popup.html','gallery.html']){
 const pageHtml=read(page);
 A.ok(pageHtml.includes('<script src="keyword-group-order.js"></script>'),
  page+' loads the shared group-order policy before its page controller');
}


A.ok(options.includes('$("#infer"+prefix+"Current").addEventListener("click",()=>inferOpenedWebsites(kind,true))')&&
 options.includes('$("#infer"+prefix+"Tabs").addEventListener("click",()=>inferOpenedWebsites(kind,false))')&&
 options.includes('$("#save"+prefix+"Candidates").addEventListener("click",()=>saveInferredSites(kind))'),
 'keyword and reverse template candidate controls are wired through the shared dynamic-prefix handler');


const bulkOrder=['google-lens-hk','google-lens','bing-visual-uk','bing-visual','yandex-tr','yandex-kz','pinterest-lens-jp','lenso'];
const topOrder=model.moveSelectedWithinBrands(bulkOrder,catalog,new Set(['google-lens','yandex-kz']),'top');
A.deepEqual(Array.from(topOrder.slice(0,2)),['google-lens','google-lens-hk']);
A.deepEqual(Array.from(topOrder.slice(4,6)),['yandex-kz','yandex-tr']);
const bottomOrder=model.moveSelectedWithinBrands(bulkOrder,catalog,new Set(['google-lens','yandex-tr']),'bottom');
A.deepEqual(Array.from(bottomOrder.slice(0,2)),['google-lens-hk','google-lens']);
A.deepEqual(Array.from(bottomOrder.slice(4,6)),['yandex-kz','yandex-tr']);
const upOrder=model.shiftSelectedWithinBrands(bulkOrder,catalog,new Set(['google-lens','yandex-kz']),-1);
A.deepEqual(Array.from(upOrder.slice(0,2)),['google-lens','google-lens-hk']);
A.deepEqual(Array.from(upOrder.slice(4,6)),['yandex-kz','yandex-tr']);
const downOrder=model.shiftSelectedWithinBrands(bulkOrder,catalog,new Set(['google-lens-hk','yandex-tr']),1);
A.deepEqual(Array.from(downOrder.slice(0,2)),['google-lens','google-lens-hk']);
A.deepEqual(Array.from(downOrder.slice(4,6)),['yandex-kz','yandex-tr']);
const actionStart=options.indexOf('function reverseSortAction('),actionEnd=options.indexOf('function clearReverseSortDrag()',actionStart);
const actionSource=options.slice(actionStart,actionEnd);
A.ok(actionSource.includes('JingSouReverseBrand.moveSelectedWithinBrands')&&
 actionSource.includes('JingSouReverseBrand.shiftSelectedWithinBrands')&&
 actionSource.includes('action==="top"||action==="bottom"')&&
 actionSource.includes('action==="up"||action==="down"'),
 '置顶/上移/下移/置底 toolbar actions route to the matching brand-bounded ordering operations');


const preferredStart=options.indexOf('function preferredReverseEnginesFor(');
const preferredEnd=options.indexOf('function samePreferredReverseEngines(',preferredStart);
const preferredContext=vm.createContext({JingSouReverseBrand:model});
const preferredFromOrder=vm.runInContext(options.slice(preferredStart,preferredEnd)+';preferredReverseEnginesFor',preferredContext);
const preferredMirror=JSON.parse(JSON.stringify(preferredFromOrder(dragOrder,['google','bing','yandex','pinterest'],dragCatalog)));
A.deepEqual(preferredMirror,{google:'google-lens-hk',bing:'bing-visual-uk',yandex:'yandex-tr',pinterest:'pinterest-lens-jp'},
 'each brand preferred engine is derived from the first eligible engine in canonical region order');
const saveOrderStart=options.indexOf('async function saveReverseOrder('),saveOrderEnd=options.indexOf('// Selection belongs to this ordering UI',saveOrderStart);
const saveOrderSource=options.slice(saveOrderStart,saveOrderEnd);
A.ok(saveOrderSource.includes('preferred=preferredReverseEnginesFor(normalized,brands,live)')&&
 saveOrderSource.includes('preferredReverseEngines:preferred')&&saveOrderSource.includes('samePreferredReverseEngines'),
 'manual engine reorder updates and verifies the preferred-engine compatibility mirror');
A.ok(!saveOrderSource.includes('enabled:'),
 'manual engine reorder does not change user enabled/disabled selections');
const brandSaveStart=options.indexOf('async function saveBrandState('),brandSaveEnd=options.indexOf('function saveReverseBrandOrder(',brandSaveStart);
A.ok(options.slice(brandSaveStart,brandSaveEnd).includes('preferred=preferredReverseEnginesFor(normalized,brands,live)'),
 'brand reorder derives each preferred engine from the new global order');
const brandRenderStart=options.indexOf('function renderReverseBrandManager('),brandRenderEnd=options.indexOf('async function saveBrandState(',brandRenderStart);
const brandRenderSource=options.slice(brandRenderStart,brandRenderEnd);
A.ok(brandRenderSource.includes('order=effectiveReverseOrder()')&&brandRenderSource.includes('order.map(id=>catalog.find'),
 'brand preferred-engine selector options follow the same engine order shown in settings');
const initialContext=vm.createContext({});
vm.runInContext(read('engines.js'),initialContext,{filename:'engines.js'});
vm.runInContext(read('initial-site-config.js'),initialContext,{filename:'initial-site-config.js'});
const initialDefaults=initialContext.JingSouInitialSites.defaults;
const initialPreferred=JSON.parse(JSON.stringify(initialDefaults.preferredReverseEngines));
const initialEnabled=vm.runInContext('DEFAULT_ENABLED.reverse',initialContext);
const initialCatalog=vm.runInContext('ENGINE_CATALOG.filter(e=>e.category==="reverse")',initialContext);
const initialEffective=Array.from(model.flatten(initialCatalog,initialDefaults.reverseEngineOrder,initialDefaults.reverseBrandOrder));
const initialFirst={};
for(const id of initialEffective){const engine=initialCatalog.find(e=>e.id===id);const brand=model.brandOf(engine);if(brand&&!initialFirst[brand])initialFirst[brand]=id;}
A.deepEqual(initialPreferred,initialFirst,
 'fresh-install preferred engines match the first engine in each default brand order');
A.ok(Object.values(initialFirst).every(id=>initialEnabled.includes(id)),
 'fresh-install first engine per brand is enabled in DEFAULT_ENABLED.reverse for multi-brand image search');


A.ok(saveOrderSource.includes('品牌顺序已变化，请重新操作')&&
 options.slice(brandSaveStart,brandSaveEnd).includes('const savedBrands=JingSouReverseBrand.normalize(saved.reverseBrandOrder)'),
 'concurrent brand-order changes fail closed instead of overwriting a newer ordering');

console.log('PASS shared reverse-engine order: settings → popup → gallery; brand and per-brand engine ordering, live storage refresh, unified gallery layout');
