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
const popupFunction=popup.slice(popupStart,popupEnd);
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
A.ok(options.includes('chrome.storage.local.set({reverseEngineOrder:normalized})')&&
 options.includes('reverseBrandOrder:brands')&&options.includes('reverseEngineOrder:normalized'),
 'settings persists individual and brand order through the same storage keys');
const html=read('gallery.html');
A.ok(/option value="unified" selected/.test(html),'gallery keeps the previous default unified brand-bar layout');
const unifiedStart=gallery.indexOf('function unifiedBrands(items){');
A.ok(unifiedStart>=0&&gallery.slice(unifiedStart,unifiedStart+4000).includes('for(const engine of items)'),
 'gallery unified renderer iterates the pre-sorted shared order');
console.log('PASS shared reverse-engine order: settings → popup → gallery; brand and per-brand engine ordering, live storage refresh, unified gallery layout');
