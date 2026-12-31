'use strict';
const fs=require('node:fs');
const vm=require('node:vm');
const A=require('node:assert/strict');
function parseCSV(text){
 const rows=[];let row=[],field='',quoted=false;
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(quoted){if(c==='"'&&text[i+1]==='"'){field+='"';i++;}else if(c==='"')quoted=false;else field+=c;}
  else if(c==='"')quoted=true;
  else if(c===','){row.push(field);field='';}
  else if(c==='\n'){row.push(field);rows.push(row);row=[];field='';}
  else if(c!=='\r')field+=c;
 }
 if(field.length||row.length){row.push(field);rows.push(row);}
 return rows;
}
const matrix=parseCSV(fs.readFileSync('docs/EF-G-105-engine-rule-matrix.csv','utf8'));
const header=matrix.shift();
const rows=matrix.map(v=>Object.fromEntries(header.map((k,i)=>[k,v[i]])));
const sandbox={};
vm.runInNewContext(fs.readFileSync('engines.js','utf8')+'\n;globalThis.__ENGINE_CATALOG=ENGINE_CATALOG;',sandbox);
const catalog=Array.from(sandbox.__ENGINE_CATALOG||[]).map(x=>({id:x.id,name:x.name,category:x.category,mode:x.mode,template:x.template,home:x.home,market:x.market,regionCandidate:x.regionCandidate===true}));
const {DEFAULT_ENABLED,buildEngineUrl}=new Function(fs.readFileSync('engines.js','utf8')+'\nreturn {DEFAULT_ENABLED,buildEngineUrl};')();
const caps=require('../search-engine-capabilities.js');
const R=require('../search-result-readiness.js');
const K=require('../keyword-result-route-guard.js');
const injected={};
new Function('globalThis',fs.readFileSync('adapters/result-rules.js','utf8')+'\n'+fs.readFileSync('adapters/upload-rules.js','utf8'))(injected);
const manifest=JSON.parse(fs.readFileSync('manifest.json','utf8'));
const background=fs.readFileSync('background.js','utf8');
A.equal(catalog.length,105,'production ENGINE_CATALOG must contain exactly 105 entries');
A.equal(rows.length,105,'evidence matrix must contain exactly 105 rows');
A.equal(new Set(catalog.map(x=>x.id)).size,105,'production catalog IDs must be unique');
A.equal(new Set(rows.map(x=>x.id)).size,105,'matrix IDs must be unique');
const matrixById=new Map(rows.map(x=>[x.id,x]));
for(const engine of catalog){
 const row=matrixById.get(engine.id);
 A.ok(row,'production engine missing from evidence matrix: '+engine.id);
 A.equal(row.name,engine.name,'name drift: '+engine.id);
 A.equal(row.category==='design'?'keyword':row.category,engine.category,'canonical category drift: '+engine.id);
}
const catalogIds=new Set(catalog.map(x=>x.id));
for(const row of rows)A.ok(catalogIds.has(row.id),'matrix row missing from production catalog: '+row.id);
A.deepEqual(catalog.reduce((o,x)=>(o[x.category]=(o[x.category]||0)+1,o),{}),{reverse:45,keyword:60});
const popup=fs.readFileSync('popup.js','utf8');
A.ok(popup.includes('const catalogCounts=ENGINE_CATALOG.reduce(')&&popup.includes('{reverse:0,keyword:0}'),'popup derives visible domain counts from the formal production catalog');
A.ok(popup.includes('catalogCounts[category]')&&!popup.includes('catalogCounts.design'),'popup exposes only the two canonical resource-domain counts');
A.ok(popup.includes('pendingCandidates')&&popup.includes('不计入成功统计'),'40 review-only candidates stay outside enabled dispatch and success accounting');
function family(prefix,expected){
 const list=catalog.filter(x=>x.id===prefix||x.id.startsWith(prefix+'-'));
 A.equal(list.length,expected,prefix+' regional entry count');
 const templates=list.map(x=>x.template).filter(Boolean);
 A.equal(new Set(templates).size,templates.length,prefix+' URL templates must be unique');
 return list;
}
const google=family('google-lens',8);
A.ok(google.every(x=>x.mode==='url'&&x.template?.includes('{imageUrl}')),'Google Lens regional records must retain URL image-search contract');
const bing=family('bing-visual',9);
A.ok(bing.every(x=>x.mode==='url'&&x.template?.includes('{imageUrl}')),'Bing Visual regional records must retain URL image-search contract');
const yandex=catalog.filter(x=>x.id==='yandex'||x.id.startsWith('yandex-'));
A.equal(yandex.length,21,'Yandex reverse + keyword regional records');
const yandexManual=yandex.filter(x=>x.id==='yandex-ge'||x.id==='yandex-ge-images');
A.equal(yandexManual.length,2,'Yandex Georgia entries must remain represented');
A.ok(yandexManual.every(x=>x.mode==='assist'&&x.home==='https://yandex.com.ge/'&&!x.template),'Yandex Georgia must remain a manual official-home handoff until a regional image endpoint is verified');
const yandexTemplates=yandex.filter(x=>x.template);
A.equal(yandexTemplates.length,19,'19 Yandex entries retain verified URL templates including the canonical KZ Images route and its legacy alias');
A.equal(new Set(yandexTemplates.map(x=>x.template)).size,18,'remaining Yandex URL templates must be unique');
const pinterest=family('pinterest-lens',6);
A.ok(pinterest.every(x=>x.mode==='assist'),'Pinterest Lens records remain assist mode until each regional entry is verified');
// Preserve the historical M01 regional candidate and result-session contracts.
const regions=catalog.filter(e=>e.regionCandidate===true);
const pinterestCandidates=regions.filter(e=>e.id.startsWith('pinterest-'));
const bingCandidates=regions.filter(e=>e.id.startsWith('bing-'));
A.equal(regions.length,26,'26 regional candidates remain review-only');
A.equal(pinterestCandidates.length,10,'10 Pinterest regional candidates');
A.equal(bingCandidates.length,16,'16 Bing regional candidates');
A.equal(new Set(regions.map(e=>e.id)).size,26,'regional candidate IDs are unique');
for(const e of regions)A.equal(DEFAULT_ENABLED[e.category].includes(e.id),false,'candidate must not be default-enabled: '+e.id);
for(const [list,n] of [[pinterestCandidates,5],[bingCandidates,8]])for(const mode of ['reverse','keyword'])
 A.equal(list.filter(e=>e.category===mode).length,n,'regional '+mode+' candidate count');

const uploadStart=background.indexOf('function uploadHome(');
const uploadEnd=background.indexOf('// Gallery re-search',uploadStart);
A.ok(uploadStart>=0&&uploadEnd>uploadStart,'regional local-upload converter must remain present');
const {asLocalUploadEngine}=new Function(background.slice(uploadStart,uploadEnd)+'\nreturn {asLocalUploadEngine};')();
for(const e of bingCandidates.filter(x=>x.category==='reverse')){
 const u=new URL(buildEngineUrl(e,'https://source.test/a.jpg?x=1&y=2'));
 A.equal(u.searchParams.get('imgurl'),'https://source.test/a.jpg?x=1&y=2');
 A.equal(u.searchParams.get('mkt'),e.market);
 const local=asLocalUploadEngine(e,'data:image/png;base64,AA');
 A.equal(local.id,e.id);A.equal(local.mode,'assist');
 A.equal(new URL(local.home).searchParams.get('mkt'),e.market);
 A.equal(caps.trustedUpload(local),true);
 A.equal(injected.JingSouUploadRules.engines[e.id],injected.JingSouUploadRules.engines['bing-visual']);
 A.equal(injected.JingSouResultRules[e.id].parser,'bing');
}
for(const e of pinterestCandidates.filter(x=>x.category==='reverse')){
 const url=new URL(buildEngineUrl(e,'data:image/png;base64,AA'));
 A.equal(url.pathname,'/lens-search/');
 A.ok(manifest.host_permissions.includes(url.origin+'/*'));
 A.ok(manifest.content_scripts[0].matches.includes(url.origin+'/*'));
 A.equal(caps.describe(e).family,'pinterest');A.equal(caps.trustedUpload(e),false);
 A.equal(injected.JingSouUploadRules.engines[e.id],injected.JingSouUploadRules.engines['pinterest-lens']);
 A.equal(injected.JingSouResultRules[e.id].parser,'pinterest');
 A.equal(R.resultRoute(e.id,url.href),true);
 A.equal(R.resultRoute(e.id,url.origin+'/search/pins/?q=cat'),false);
 A.equal(R.resultRoute(e.id,'https://evil.pinterest.com/lens-search/'),false);
}
const q='庭院 design & wood';
for(const e of regions.filter(x=>x.category==='keyword')){
 const u=buildEngineUrl(e,q),v=new URL(u);
 A.equal(v.searchParams.get('q'),q);A.equal(K.check(e,u,q).valid,true);
 A.equal(K.retryUrl(e,q,0),u);A.equal(caps.trustedUpload(e),false);
 A.equal(K.check(e,v.origin+'/?q='+encodeURIComponent(q),q).valid,false);
 A.equal(K.check(e,'https://evil.test/search?q='+encodeURIComponent(q),q).valid,false);
 A.equal(injected.JingSouResultRules[e.id].parser,e.id.startsWith('bing-')?'bing':'pinterest-keyword');
}
for(const e of bingCandidates.filter(x=>x.category==='reverse')){
 A.equal(R.resultRoute(e.id,'https://www.bing.com/images/search?q=cat'),false);
 A.equal(R.resultRoute(e.id,'https://www.bing.com/images/search?insightsToken=example'),true);
}
A.equal(caps.trustedUpload({id:'bing-visual-fake',category:'reverse'}),false);
A.equal(R.resultRoute('pinterest-lens-fake','https://www.pinterest.com/lens-search/'),false);

for(const x of catalog){
 if(x.template){
  A.ok(x.template.startsWith('https://'),'engine template must use HTTPS: '+x.id);
  if(x.category==='reverse'&&x.mode==='url')A.ok(x.template.includes('{imageUrl}'),'reverse URL engine missing image placeholder: '+x.id);
  if(x.category==='keyword'&&x.mode==='keyword')A.ok(x.template.includes('{query}'),'keyword engine missing query placeholder: '+x.id);
 }
}
const healthModel=require('../engine-health.js');
const healthNow=Date.now();
const healthLogs=Array.from({length:5},(_,i)=>{
 const entry={status:'success',count:2,durationMs:1000,metrics:{pageLoadMs:180,firstResultMs:400,firstBatchAdded:2}};
 return {id:'ykz-'+i,engineId:'yandex-kz',createdAt:healthNow-i,healthObservation:healthModel.observation(entry)};
});
const recentHealth=healthModel.summarize([...healthLogs,{id:'old-y',engineId:'yandex-kz',createdAt:healthNow-healthModel.WINDOW_MS-1,healthObservation:healthModel.observation({status:'success',count:99})}],{now:healthNow});
A.equal(recentHealth[0].attempts,5);
A.equal(recentHealth[0].avgPageLoadMs,180);
A.equal(recentHealth[0].pageLoadSamples,5);
A.equal(recentHealth[0].avgFirstResultMs,400);
A.equal(recentHealth[0].avgResults,2);
const optionsSource=fs.readFileSync(require.resolve('../options.js'),'utf8');
const optionsHtml=fs.readFileSync(require.resolve('../options.html'),'utf8');
A.match(optionsSource,/近14天/,'regional performance metrics disclose the rolling 14-day window');
A.match(optionsSource,/页面响应/,'regional metrics separately expose measured page-ready response time');
A.match(background,/pageLoadMs=Math/,'page-ready latency is measured separately from first-result latency');
A.match(optionsSource,/暂无满足条件的地区/,'recommendation state does not mislabel a stability failure as insufficient samples');
A.doesNotMatch(optionsSource,/性能推荐：样本不足/,'recommendation fallback no longer confuses insufficient samples with stability rejection');
A.match(optionsHtml,/成功率不低于 60%/,'recommendation threshold is visible to users');
A.match(optionsHtml,/不自动切换或隐藏引擎/,'performance recommendations never silently change engine visibility');
const popupSource=fs.readFileSync(require.resolve('../popup.js'),'utf8');
const gallerySource=fs.readFileSync('gallery.js','utf8');
const galleryHtml=fs.readFileSync('gallery.html','utf8');
A.match(gallerySource,/changes\.reverseBrandOrder/,'gallery refreshes on shared brand-order changes');
A.match(gallerySource,/JingSouReverseBrand\.flatten\(/,'reverse gallery uses shared brand and regional ordering');
A.match(gallerySource,/JingSouReverseBrand\.arrangeKeywordEngines\(/,'keyword gallery uses shared brand and regional ordering');
A.match(galleryHtml,/<script src="reverse-brand-order\.js"><\/script>/,'gallery loads shared brand-order module before gallery.js');

A.match(popupSource,/JingSouReverseBrand\.arrangeKeywordEngines/);
A.match(popupSource,/JingSouReverseBrand\.flatten\(reverseEngines,state\.reverseEngineOrder,state\.reverseBrandOrder\)/,
 'reverse-image popup must apply brand and regional order, not the legacy flat sorter');
A.match(popupSource,/filter\(engine=>engine\.category==="reverse"\)/);
A.match(popupSource,/state\.reverseBrandOrder/);
A.match(popupSource,/if\(state\.tab==="reverse"\)/,
 'reverse-image search must render the two engine categories rather than keyword folders');
A.match(popupSource,/groups\.set\("外网搜索",external\)/);
A.match(popupSource,/groups\.set\("其他图像引擎",other\)/);
const brandModel=require('../reverse-brand-order.js');
const sampleEngines=[
 {id:'google-lens',category:'reverse'},{id:'google-lens-jp',category:'reverse'},
 {id:'bing-visual',category:'reverse'},{id:'bing-visual-us',category:'reverse'},
 {id:'yandex',category:'reverse'},{id:'yandex-kz',category:'reverse'},{id:'yandex-tr',category:'reverse'},
 {id:'pinterest-lens',category:'reverse'},{id:'pinterest-lens-us',category:'reverse'},
 {id:'tineye',category:'reverse'}
];
const popupGroupsSource=popupSource.slice(popupSource.indexOf('function popupManagedGroups('),popupSource.indexOf('let cancelPopupEngineBox'));
const popupGroupsFactory=new Function('state','globalThis','jingsouManagedSiteGroup',popupGroupsSource+';return popupManagedGroups;');
const popupGroups=popupGroupsFactory({tab:'reverse',reverseBrandOrder:['bing','google','yandex','pinterest']},
 {JingSouReverseBrand:brandModel},()=>{throw Error('keyword grouping must not run in reverse-image mode');});
const orderedSampleIds=brandModel.flatten(sampleEngines,sampleEngines.map(x=>x.id),['bing','google','yandex','pinterest']);
const orderedSampleEngines=orderedSampleIds.map(id=>sampleEngines.find(x=>x.id===id));
const renderedBrandGroups=popupGroups(orderedSampleEngines,[],{},[]);
A.deepEqual(Array.from(renderedBrandGroups.keys()),['外网搜索','其他图像引擎']);
A.deepEqual(renderedBrandGroups.get('外网搜索').map(x=>x.id),
 ['bing-visual','bing-visual-us','google-lens','google-lens-jp','yandex','yandex-kz','yandex-tr','pinterest-lens','pinterest-lens-us']);
A.deepEqual(renderedBrandGroups.get('其他图像引擎').map(x=>x.id),['tineye']);
A.equal(brandModel.brandOf('yandex-kz'),'yandex');
const keywordSorted=brandModel.arrangeKeywordEngines([
 {id:'yandex-tr-images'},{id:'google-images'},{id:'bing-images'},{id:'pinterest'},
 {id:'yandex-kz-images'},{id:'other-image-site'}
],['bing','google','yandex','pinterest'],['google-lens','bing-visual','yandex-kz','yandex-tr','pinterest-lens']);
A.deepEqual(keywordSorted.map(x=>x.id),
 ['bing-images','google-images','yandex-kz-images','yandex-tr-images','pinterest','other-image-site']);

A.deepEqual(brandModel.normalize(['bing','google','bing']),['bing','google','yandex','pinterest']);
A.deepEqual(brandModel.flatten(sampleEngines,sampleEngines.map(x=>x.id),['bing','google','yandex','pinterest']).slice(0,4),
 ['bing-visual','bing-visual-us','google-lens','google-lens-jp']);
const defaultReverseOrder=brandModel.flatten(sampleEngines,
 ['google-lens','google-lens-jp','bing-visual','bing-visual-us','yandex-kz','yandex-tr','yandex','pinterest-lens','pinterest-lens-us','tineye'],
 ['google','bing','yandex','pinterest']);
A.deepEqual(defaultReverseOrder.slice(0,10),
 ['google-lens','google-lens-jp','bing-visual','bing-visual-us','yandex-kz','yandex-tr','yandex','pinterest-lens','pinterest-lens-us','tineye'],
 'reverse-image list respects brand order and Yandex KZ/Turkey regional order');
const turkeyFirstOrder=brandModel.movePreferred(defaultReverseOrder,sampleEngines,'yandex','yandex-tr');
A.deepEqual(turkeyFirstOrder.slice(4,7),['yandex-tr','yandex-kz','yandex'],
 'manual Turkey preference moves Turkey to the first Yandex position without disturbing other brands');
A.deepEqual(brandModel.movePreferred(sampleEngines.map(x=>x.id),sampleEngines,'yandex','yandex-tr').slice(4,7),
 ['yandex-tr','yandex','yandex-kz']);
A.deepEqual(brandModel.moveBrand(['google','bing','yandex','pinterest'],'yandex',-1),
 ['google','yandex','bing','pinterest']);
A.deepEqual(brandModel.moveBrandTo(['google','bing','yandex','pinterest'],'pinterest','bing'),
 ['google','pinterest','bing','yandex'],'dragging a brand reorders only the brand layer');
A.deepEqual(brandModel.moveBrandTo(['google','bing','yandex','pinterest'],'google','google'),
 ['google','bing','yandex','pinterest'],'dropping a brand on itself is a no-op');
const optionsBrandSource=fs.readFileSync(require.resolve('../options.js'),'utf8');
A.match(optionsBrandSource,/info\.draggable=true/,'brand rows have an independent drag handle');
A.match(optionsBrandSource,/model\.moveBrandTo\(reverseBrandOrder,source,brand\)/,'brand drop reorders the brand layer without rewriting regional order');
const health={};
for(const [id,first,successes] of [['yandex-kz',800,5],['yandex-tr',400,2]]){
 health[id]={attempts:5,successes,totalFirstResultMs:first*5,firstResultSamples:5,totalDurationMs:5000,totalResults:id==='yandex-kz'?10:25};
}
A.equal(brandModel.summarize(health,sampleEngines,5).yandex.engineId,'yandex-kz',
 'fastest region is excluded when its success rate is below the 60 percent stability floor');
health['yandex-tr'].successes=3;
A.equal(brandModel.summarize(health,sampleEngines,5).yandex.engineId,'yandex-tr',
 'a region meeting the 60 percent floor can be recommended when its first result is faster');
health['yandex-kz'].totalFirstResultMs=2000;
health['yandex-tr'].totalDurationMs=7500;
A.equal(brandModel.summarize(health,sampleEngines,5).yandex.engineId,'yandex-kz',
 'average completion time breaks equal first-result latency');
health['yandex-tr'].totalDurationMs=5000;
A.equal(brandModel.summarize(health,sampleEngines,5).yandex.engineId,'yandex-kz',
 'success rate breaks equal first-result and completion times');
health['yandex-tr'].successes=5;
A.equal(brandModel.summarize(health,sampleEngines,5).yandex.engineId,'yandex-tr',
 'average valid image count breaks full ties after latency and success rate');
A.equal(brandModel.summarize({},sampleEngines,5).yandex.state,'insufficient');
const initialSites=require('../initial-site-config.js');
A.deepEqual(initialSites.defaults.reverseBrandOrder,['google','bing','yandex','pinterest']);
A.deepEqual(initialSites.defaults.preferredReverseEngines,
 {google:'google-lens',bing:'bing-visual',yandex:'yandex-kz',pinterest:'pinterest-lens'});
A.deepEqual(initialSites.defaults.enabled.reverse,
 ['google-lens','bing-visual','yandex-kz','pinterest-lens']);
const initialFirstByBrand=['google','bing','yandex','pinterest'].map(b=>initialSites.defaults.reverseEngineOrder.find(id=>brandModel.brandOf(id)===b));
A.deepEqual(initialFirstByBrand,['google-lens','bing-visual','yandex-kz','pinterest-lens']);
const initialBrandStarts=['google','bing','yandex','pinterest'].map(b=>initialSites.defaults.reverseEngineOrder.findIndex(id=>brandModel.brandOf(id)===b));
A.ok(initialBrandStarts.every((index,i)=>i===0||index>initialBrandStarts[i-1]),'factory regional entries remain grouped by configured brand order');
A.deepEqual(Array.from(DEFAULT_ENABLED.reverse),
 ['google-lens','bing-visual','yandex-kz','pinterest-lens']);
A.ok(initialSites.defaults.reverseEngineOrder.indexOf('yandex-kz')<
 initialSites.defaults.reverseEngineOrder.indexOf('yandex-tr'));
const yandexTurkey=ENGINE_CATALOG.find(engine=>engine.id==='yandex-tr');
A.equal(yandexTurkey.template,'https://yandex.com.tr/gorsel/search?rpt=imageview&img_url={imageUrl}',
 'Yandex Turkey image endpoint follows Chromium Yandex TR image URL');
const factoryMigration=initialSites.migrateFactoryReverseDefaults({
 enabled:{reverse:['google-lens','pinterest-lens','yandex','bing-visual']},
 reverseEngineOrder:["google-lens","pinterest-lens","yandex","bing-visual","google-lens-hk","google-lens-jp","google-lens-uk","google-lens-de","google-lens-fr","google-lens-ca","google-lens-au","yandex-tr","yandex-kz","yandex-kz-reverse-images","yandex-ru","yandex-by","yandex-uz","yandex-az","yandex-ge","yandex-md","yandex-am","pinterest-lens-de","pinterest-lens-uk","pinterest-lens-us","pinterest-lens-fr","pinterest-lens-jp","bing-visual-us","bing-visual-uk","bing-visual-de","bing-visual-fr","bing-visual-jp","bing-visual-ca","bing-visual-au","bing-visual-hk","lenso","baidu","tineye","lianty","saucenao","ascii2d","iqdb","3d66-image","znzmo-visual","jjkjnet-visual","sogou-visual"]
});
A.deepEqual(factoryMigration.enabled.reverse,
 ['google-lens','bing-visual','yandex-kz','pinterest-lens']);
A.deepEqual(['google','bing','yandex','pinterest'].map(b=>factoryMigration.reverseEngineOrder.find(id=>brandModel.brandOf(id)===b)),
 ['google-lens','bing-visual','yandex-kz','pinterest-lens']);
A.ok(factoryMigration.reverseEngineOrder.indexOf('yandex-kz')<factoryMigration.reverseEngineOrder.indexOf('yandex-tr'));
const priorFactoryOrder=initialSites.defaults.reverseEngineOrder.slice();
const kzIndex=priorFactoryOrder.indexOf('yandex-kz'),trIndex=priorFactoryOrder.indexOf('yandex-tr'),intlIndex=priorFactoryOrder.indexOf('yandex');
priorFactoryOrder[kzIndex]='yandex';priorFactoryOrder[trIndex]='yandex-kz';priorFactoryOrder[intlIndex]='yandex-tr';
const currentFactoryMigration=initialSites.migrateFactoryReverseDefaults({enabled:{reverse:['google-lens','bing-visual','yandex','pinterest-lens']},reverseEngineOrder:priorFactoryOrder});
A.deepEqual(currentFactoryMigration.enabled.reverse,['google-lens','bing-visual','yandex-kz','pinterest-lens']);
A.deepEqual(['google','bing','yandex','pinterest'].map(b=>currentFactoryMigration.reverseEngineOrder.find(id=>brandModel.brandOf(id)===b)),['google-lens','bing-visual','yandex-kz','pinterest-lens']);
const customRegionalOrder=priorFactoryOrder.slice();[customRegionalOrder[trIndex],customRegionalOrder[intlIndex]]=[customRegionalOrder[intlIndex],customRegionalOrder[trIndex]];
A.equal(initialSites.migrateFactoryReverseDefaults({enabled:{reverse:['google-lens','bing-visual','yandex','pinterest-lens']},reverseEngineOrder:customRegionalOrder}).reverseEngineOrder,undefined,'custom regional order is preserved');
const preferredTurkey=initialSites.migrateFactoryReverseDefaults({enabled:{reverse:['google-lens','bing-visual','yandex','pinterest-lens']},reverseEngineOrder:priorFactoryOrder,preferredReverseEngines:{google:'google-lens',bing:'bing-visual',yandex:'yandex-tr',pinterest:'pinterest-lens'}});
A.deepEqual(preferredTurkey.enabled.reverse,['google-lens','bing-visual','yandex-tr','pinterest-lens']);
A.deepEqual(['google','bing','yandex','pinterest'].map(b=>preferredTurkey.reverseEngineOrder.find(id=>brandModel.brandOf(id)===b)),['google-lens','bing-visual','yandex-tr','pinterest-lens']);
const invalidYandexPreference=initialSites.migrateFactoryReverseDefaults({
 enabled:{reverse:['google-lens','bing-visual','yandex','pinterest-lens']},
 reverseEngineOrder:priorFactoryOrder,
 preferredReverseEngines:{google:'google-lens',bing:'bing-visual',yandex:'yandex-unknown',pinterest:'pinterest-lens'}
});
A.equal(invalidYandexPreference.enabled.reverse[2],'yandex-kz','unknown Yandex region must not become an enabled default');
A.equal(invalidYandexPreference.preferredReverseEngines.yandex,'yandex-kz','unknown Yandex region must fall back to the canonical KZ route');
const corruptOrderPreference=initialSites.migrateFactoryReverseDefaults({
 enabled:{reverse:['google-lens','bing-visual','yandex','pinterest-lens']},
 reverseEngineOrder:[...priorFactoryOrder,'yandex-unknown'],
 preferredReverseEngines:{yandex:'yandex-unknown'}
});
A.equal(corruptOrderPreference.enabled.reverse[2],'yandex-kz','an unknown ID in regional order is not proof of a registered engine');
const customYandexPreference=initialSites.migrateFactoryReverseDefaults({
 enabled:{reverse:['google-lens','bing-visual','yandex','pinterest-lens']},
 customEngines:[{id:'yandex-custom',name:'Yandex custom',category:'reverse'}],
 reverseEngineOrder:[...priorFactoryOrder,'yandex-custom'],
 preferredReverseEngines:{yandex:'yandex-custom'}
});
A.equal(customYandexPreference.enabled.reverse[2],'yandex-custom','registered custom Yandex engine remains eligible as a preferred region');
A.equal(customYandexPreference.preferredReverseEngines.yandex,'yandex-custom');
A.equal(initialSites.migrateFactoryReverseDefaults({
 enabled:{reverse:['bing-visual','google-lens','yandex','pinterest-lens']},
 reverseEngineOrder:['bing-visual','google-lens','yandex','pinterest-lens']
}).reverseEngineOrder,undefined,'customized order is preserved');
console.log('PASS 105-engine production catalog parity: 105 IDs, names and categories match evidence matrix');
console.log('PASS regional isolation: Google Lens 8, Bing Visual 9, Yandex 21, Pinterest Lens 6');
console.log('NOTE all regional checks are static catalog integrity only; liveVerified remains unchanged');

A.match(optionsBrandSource,/const source=draggingBrand/,'brand dragover uses retained drag state because browsers protect DataTransfer payload during dragover');


{
// Regression: filter changes preserve cross-brand selections and bulk commands scope to visible IDs.
const optionsSource = fs.readFileSync('options.js', 'utf8');
function extractOptionsFunction(name, nextName) {
  const start = optionsSource.indexOf('function ' + name + '(');
  const end = optionsSource.indexOf('\nfunction ' + nextName + '(', start);
  A.ok(start >= 0 && end > start, 'options function exists: ' + name);
  return optionsSource.slice(start, end).trim();
}
const selectionUpdateSource = extractOptionsFunction('updateReverseSortSelection', 'chooseReverseSort');
A.match(selectionUpdateSource, /new Set\(reverseCatalog\(\)\.map\(e=>e\.id\)\)/);
A.doesNotMatch(selectionUpdateSource, /new Set\(filteredReverseEngines\(\)/, 'selection retention must use the full catalog');
const visibilitySource = extractOptionsFunction('bindVisibilityControls', 'reverseCatalog');
A.doesNotMatch(visibilitySource, /reverseSortSelected\.clear\(/, 'filter/search changes must not clear selections');
const actionSource = extractOptionsFunction('reverseSortAction', 'clearReverseSortDrag');
const makeAction = new Function('reverseSortBusy','filteredReverseEngines','reverseSortSelected','reverseSortAnchor','updateReverseSortSelection','applyReverseSort','effectiveReverseOrder','reverseCatalog','JingSouReverseBrand', 'return (' + actionSource + ')');
function runSelectionAction(initial, action) {
  const selected = new Set(initial);
  const visible = [{id:'google-lens'},{id:'google-lens-jp'}];
  const fn = makeAction(false,()=>visible,selected,null,()=>{},()=>{},()=>[],()=>[],{});
  fn(action);
  return selected;
}
A.deepEqual([...runSelectionAction(['bing-visual'], 'all')].sort(), ['bing-visual','google-lens','google-lens-jp'].sort(), 'all adds visible IDs without discarding hidden selections');
A.deepEqual([...runSelectionAction(['bing-visual','google-lens'], 'invert')].sort(), ['bing-visual','google-lens-jp'].sort(), 'invert toggles visible IDs and preserves hidden selections');
A.deepEqual([...runSelectionAction(['bing-visual','google-lens'], 'clear')], ['bing-visual'], 'clear removes visible selections only');
}


// The read-only reverse catalog renders independently before editable managers can fail.
{
 const source=fs.readFileSync('options.js','utf8');
 const start=source.indexOf('function renderBuiltinReverseCatalog(){');
 const end=source.indexOf('\nfunction render() {',start);
 A.ok(start>=0&&end>start,'read-only reverse catalog renderer exists');
 const nodes={
  '#builtinReverseCount':{textContent:''},
  '#builtinReverseList':{children:[],replaceChildren(...rows){this.children=rows;}}
 };
 const documentMock={createElement:()=>({className:'',textContent:'',append(){}})};
 const catalog=[{id:'google-lens',name:'Google Lens',category:'reverse',mode:'url',template:'https://lens.google.com/uploadbyurl?url={imageUrl}'},{id:'bing-visual',name:'Bing Visual',category:'reverse',mode:'assist',home:'https://www.bing.com/images'}];
 const renderer=new Function('ENGINE_CATALOG','$','document',source.slice(start,end)+'\nreturn renderBuiltinReverseCatalog;')(
  catalog,selector=>nodes[selector],documentMock);
 renderer();
 A.equal(nodes['#builtinReverseCount'].textContent,'（2）');
 A.equal(nodes['#builtinReverseList'].children.length,2);
 A.equal(nodes['#builtinReverseList'].children[0].className,'custom-item builtin-reverse-item');
 const missing=new Function('ENGINE_CATALOG','$','document',source.slice(start,end)+'\nreturn renderBuiltinReverseCatalog;')(
  catalog,()=>null,documentMock);
 A.doesNotThrow(()=>missing(),'missing optional DOM does not break the other settings page');
 const renderStart=source.indexOf('function render() {'),renderEnd=source.indexOf('\nfunction ',renderStart+1);
 const renderBody=source.slice(renderStart,renderEnd);
 A.ok(renderBody.indexOf('renderBuiltinReverseCatalog();')<renderBody.indexOf('renderBuiltinManager();'),'read-only catalog is populated before optional editable managers');
}
