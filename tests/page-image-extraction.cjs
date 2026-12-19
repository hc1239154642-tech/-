'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../background.js'),'utf8');
const gallerySource=fs.readFileSync(require.resolve('../gallery.js'),'utf8');
A.ok(gallerySource.includes('metadata-candidate-badge'),'publisher metadata candidates have a visible low-confidence badge');
A.ok(gallerySource.includes('未验证原图身份、尺寸或像素'),'candidate badge states the evidence boundary');

const match=source.match(/async function runPageImageExtraction\(options = \{\}\) \{[\s\S]*?\n\}\n+\s*function safePageImageNextUrl/);
A.ok(match,'production extraction transaction helper is present');
const gatherMatch=source.match(/async function gatherAllPages\([\s\S]*?\n\}\n\nfunction hostMatches/);
A.ok(gatherMatch&&/JingSouGalleryQuality\.withGalleryStorage\(navigator\.locks/.test(gatherMatch[0]),
 'legacy all-pages gallery writer shares the same storage lock');
A.ok(gatherMatch&&/initialGalleryExists/.test(gatherMatch[0])&&/GALLERY_TASK_CHANGED/.test(gatherMatch[0])&&/stableGalleryState\(currentState\?\.extractedImages\)/.test(gatherMatch[0]),
 'all-pages writer rejects stale snapshot after another gallery task changes');
const helper=match[0].replace(/\n+\s*function safePageImageNextUrl[\s\S]*$/,'');
const run=vm.runInNewContext('('+helper+')',{URL,safePublisherPageUrl:value=>{try{const url=new URL(String(value||''));const host=url.hostname.toLowerCase();const blocked=['bing.com','google.com','google.co.jp','google.com.hk','google.co.uk','yandex.com','yandex.kz','ya.ru','sogou.com','tineye.com','lenso.ai','saucenao.com','ascii2d.net','iqdb.org','baidu.com','image.baidu.com','so.com','startpage.com','dogpile.com','qwant.com','duckduckgo.com'];if(!['http:','https:'].includes(url.protocol)||url.username||url.password||/\\.(?:avif|bmp|gif|jpe?g|png|svg|tiff?|webp)$/i.test(url.pathname)||blocked.some(domain=>host===domain||host.endsWith('.'+domain)))return '';url.hash='';return url.href;}catch{return '';}}});
const galleryUrl='chrome-extension://extension-id/gallery.html';
const sourceTab={id:17,url:'https://example.test/private?token=secret',title:'SECRET_PAGE_TITLE'};
const images=[{url:'https://image.test/private.jpg?sig=secret',bytes:'data:image/png;base64,PRIVATE'}];
const clone=value=>value===undefined?undefined:structuredClone(value);
function harness(config={}){
 const data={},calls=[];if(Object.hasOwn(config,'prior'))data.extractedImages=clone(config.prior);
 let reads=0,writes=0,lockCalls=0;
 const storage={
  async get(key){calls.push('get:'+key);if(key==='extractedImages'){reads++;if(config.snapshotReadFail&&reads===1)throw Error('read failed');if(config.readbackMismatch&&reads===2)return {extractedImages:{damaged:true}};}
   return Object.hasOwn(data,key)?{[key]:clone(data[key])}:{};},
  async set(values){const key=Object.keys(values)[0];calls.push('set:'+key);if(key==='extractedImages'){writes++;if(config.writeFail&&writes===1)throw Error('write failed');if(config.rollbackFail&&writes>=2)throw Error('rollback failed');}
   if(key==='pageImageExtractionDiagnostics'&&config.diagnosticWriteFail)throw Error('diagnostic write failed');data[key]=clone(values[key]);},
  async remove(key){calls.push('remove:'+key);delete data[key];}
 };
 const tabs={
  async create(){calls.push('tabs.create');if(config.createFail)throw Error('create failed');return config.missingTabId?{}:{id:88};},
  async get(id){calls.push('tabs.get:'+id);if(id===17)return sourceTab;return config.verifyFail?{id,url:'chrome-extension://other/gallery.html'}:{id,url:galleryUrl};}
 };
 const options={
  targetTab:sourceTab,getActiveTab:async()=>sourceTab,
  collect:async()=>{calls.push('collect');if(config.collectFail)throw Error('script failed');return config.invalidResult?{images}:images;},
  storage,tabs,galleryUrl,withStorageLock:async action=>{lockCalls++;if(config.lockFail)throw Error('lock denied');if(config.replaceBeforeSnapshot)data.extractedImages=clone(config.replaceBeforeSnapshot);return action();},
  now:(()=>{let n=1000;return()=>++n;})(),makeId:()=> 'attempt-0001'
 };
 return {data,calls,options,get lockCalls(){return lockCalls;}};
}
const safeMatch=source.match(/function safePageImageNextUrl\(currentUrl,candidates\)\{[\s\S]*?\n\}/);
const inspectMatch=source.match(/async function inspectPageImageNextLink\(tabId,expectedUrl\)\{[\s\S]*?\n\}/);
const readyMatch=source.match(/function waitForPageImageTabReady\(tabId,expectedUrl,timeoutMs\)\{[\s\S]*?\n\}/);
const navigateMatch=source.match(/function navigatePageImageTab\(tabId,expectedUrl,timeoutMs\)\{[\s\S]*?\n\}/);
const budgetMatch=source.match(/function awaitPageImageBudget\(value,deadline\)\{[\s\S]*?\n\}/);
const crawlMatch=source.match(/async function collectPageImagePagination\(sourceTab,collectOne,checkpoint=null\)\{[\s\S]*?\n\}/);
A.ok(safeMatch&&inspectMatch&&readyMatch&&navigateMatch&&budgetMatch&&crawlMatch,'production pagination helpers are present');
function paginationHarness(urls,failAt=0,config={}){
 let currentUrl=urls[0],status='complete',sourceTabReads=0;const updates=[],removed=[],created=[],updatedListeners=new Set(),removedListeners=new Set();
 const chrome={tabs:{
  onUpdated:{addListener(fn){updatedListeners.add(fn)},removeListener(fn){updatedListeners.delete(fn)}},
  onRemoved:{addListener(fn){removedListeners.add(fn)},removeListener(fn){removedListeners.delete(fn)}},
  async create(options){if(config.createFail)throw Error('create failed');created.push(options.url);currentUrl=options.url;status='complete';return{id:91}},
  async get(id){if(id===17){sourceTabReads++;return config.sourceChangeAfterCollect&&sourceTabReads>2?{id:17,url:'https://site.example/changed',status:'complete'}:{id:17,url:urls[0],status:'complete'};}if(id===91)return{id:91,url:currentUrl,status};return null},
  async update(id,options){if(config.updateFail)throw Error('update failed');currentUrl=options.url;status='complete';updates.push(options.url);for(const fn of [...updatedListeners])fn(id,{status:'complete',url:currentUrl},{id,url:currentUrl,status});return{id,url:currentUrl,status}},
  async remove(id){removed.push(id);for(const fn of [...removedListeners])fn(id)}
 },scripting:{async executeScript(){if(config.inspectFail)throw Error('inspect failed');if(config.inspectHang)return new Promise(()=>{});const index=urls.indexOf(currentUrl);if(config.nextResult)return[{result:config.nextResult(index,currentUrl)}];return[{result:index<0||index===urls.length-1?{status:'end'}:{status:'candidate',urls:[urls[index+1]]}}]}}};
 const api=vm.runInNewContext([budgetMatch[0],safeMatch[0],inspectMatch[0],readyMatch[0],navigateMatch[0],crawlMatch[0],'({safePageImageNextUrl,inspectPageImageNextLink,collectPageImagePagination})'].join('\n'),{chrome,URL,setTimeout:config.fastTimeout?(fn)=>setTimeout(fn,5):setTimeout,clearTimeout,Date});
 const collect=async tab=>{const index=urls.indexOf(tab.url);if(config.collectHangAt&&index+1===config.collectHangAt)return new Promise(()=>{});if(failAt&&index+1===failAt)throw Error('page extraction failed');return[{url:'https://images.example/shared.jpg',width:100,height:100},{url:'https://images.example/'+(index+1)+'.jpg',width:200,height:200}]};
 return{api,urls,updates,removed,created,collect};
}
async function main(){
 let h=harness(),result=await run(h.options);
 A.equal(result.count,1);A.equal(result.galleryTabId,88);A.equal(result.diagnosticPersisted,true);A.equal(h.lockCalls,1);
 A.deepEqual(h.data.extractedImages.images,images.map(row=>({...row,sourcePage:sourceTab.url,sourcePages:[sourceTab.url]})));
 A.equal(h.data.extractedImages.sourceTabId,17);A.equal(h.data.extractedImages.extractionId,'attempt-0001');
 A.ok(h.calls.includes('tabs.get:88'));
 const trace=JSON.stringify(h.data.pageImageExtractionDiagnostics);
 for(const secret of ['example.test/private','image.test/private','SECRET_PAGE_TITLE','PRIVATE','token=secret','sig=secret'])A.equal(trace.includes(secret),false);
 A.deepEqual(h.data.pageImageExtractionDiagnostics[0].phases.map(x=>x.name),['source_tab','dom_extraction','storage_lock','storage_snapshot','storage_write','storage_readback','gallery_tab_create','gallery_tab_verify']);
 A.equal(h.data.pageImageExtractionDiagnostics[0].phases.every(x=>x.status==='PASS'),true);
 A.equal(h.data.extractedImages.images[0].sourcePage,sourceTab.url,
  'single ordinary webpage images receive the actual publisher page URL');
 A.deepEqual(h.data.extractedImages.images[0].sourcePages,[sourceTab.url],
  'single ordinary webpage provenance is durable on every image row');
 h=harness();
 const googleTab={...sourceTab,url:'https://www.google.com/search?tbm=isch&q=sample'};
 h.options.targetTab=googleTab;
 h.options.tabs.get=async id=>id===17?googleTab:{id,url:galleryUrl};
 result=await run(h.options);
 A.equal(h.data.extractedImages.images[0].sourcePage,'','provider result page is never stored as a publisher source');
 A.deepEqual(h.data.extractedImages.images[0].sourcePages,[]);
 console.log('PASS provider search page is not fabricated as ordinary webpage publisher provenance');

 console.log('PASS success: payload readback, shared lock, exact gallery tab identity, privacy-minimized trace');

 h=harness({collectFail:true});await A.rejects(run(h.options),e=>e.code==='EXTRACT_DOM_EXTRACTION_FAILED'&&e.phase==='dom_extraction');
 A.equal(Object.hasOwn(h.data,'extractedImages'),false);A.equal(h.data.pageImageExtractionDiagnostics[0].failureCode,'EXTRACT_DOM_EXTRACTION_FAILED');
 console.log('PASS DOM script fault');

 h=harness({invalidResult:true});await A.rejects(run(h.options),e=>e.code==='EXTRACT_RESULT_INVALID');A.equal(Object.hasOwn(h.data,'extractedImages'),false);
 console.log('PASS malformed collector output blocked before write');

 h=harness({snapshotReadFail:true});await A.rejects(run(h.options),e=>e.code==='EXTRACT_STORAGE_SNAPSHOT_FAILED');A.equal(Object.hasOwn(h.data,'extractedImages'),false);
 console.log('PASS snapshot read fault; no overwrite');
  const newerTask={extractionId:'newer-task-002',pageUrl:'https://newer.example/gallery',images:[{url:'https://newer.example/keep.jpg'}]};
  h=harness({prior:{extractionId:'resume-task-001'},replaceBeforeSnapshot:newerTask});
  h.options.expectedExistingExtractionId='resume-task-001';
  await A.rejects(run(h.options),e=>e.code==='EXTRACT_TASK_CHANGED'&&e.phase==='storage_snapshot');
  A.deepEqual(h.data.extractedImages,newerTask);
  A.equal(h.calls.includes('set:extractedImages'),false);
  A.equal(h.data.pageImageExtractionDiagnostics[0].failureCode,'EXTRACT_TASK_CHANGED');
  console.log('PASS queued resume task identity CAS: replacement detected under storage lock; newer gallery preserved');

 h=harness({prior:{keep:'old'},writeFail:true});await A.rejects(run(h.options),e=>e.code==='EXTRACT_STORAGE_WRITE_FAILED');
 A.deepEqual(h.data.extractedImages,{keep:'old'});A.equal(h.data.pageImageExtractionDiagnostics[0].rollbackStatus,'RESTORED');
 console.log('PASS write fault; previous value restored and read back');

 h=harness({prior:{keep:'old'},readbackMismatch:true});await A.rejects(run(h.options),e=>e.code==='EXTRACT_STORAGE_READBACK_MISMATCH');
 A.deepEqual(h.data.extractedImages,{keep:'old'});A.equal(h.data.pageImageExtractionDiagnostics[0].rollbackStatus,'RESTORED');
 console.log('PASS readback mismatch; original value restored');

 h=harness({createFail:true});await A.rejects(run(h.options),e=>e.code==='EXTRACT_GALLERY_TAB_CREATE_FAILED');
 A.deepEqual(h.data.extractedImages.images,images);A.equal(h.data.pageImageExtractionDiagnostics[0].failurePhase,'gallery_tab_create');
 console.log('PASS gallery tab create failure retained durable data without success receipt');

 h=harness({verifyFail:true});await A.rejects(run(h.options),e=>e.code==='EXTRACT_GALLERY_TAB_VERIFY_FAILED');
 A.equal(h.data.pageImageExtractionDiagnostics[0].failureCode,'EXTRACT_GALLERY_TAB_VERIFY_FAILED');
 console.log('PASS wrong gallery extension URL rejected');

 h=harness({missingTabId:true});await A.rejects(run(h.options),e=>e.code==='EXTRACT_GALLERY_TAB_CREATE_FAILED');
 console.log('PASS missing gallery tab ID rejected');

 h=harness({diagnosticWriteFail:true});result=await run(h.options);
 A.equal(result.diagnosticPersisted,false);A.deepEqual(h.data.extractedImages.images,images);
 console.log('PASS diagnostic-store failure separated from functional success');

 h=harness();h.options.targetTab={id:17,url:'file:///private/local.html'};
 await A.rejects(run(h.options),e=>e.code==='EXTRACT_SOURCE_TAB_INVALID');A.equal(h.calls.includes('collect'),false);
 console.log('PASS unsupported source scheme rejected before extraction');

 h=harness({prior:{keep:'old'},writeFail:true,rollbackFail:true});await A.rejects(run(h.options),e=>e.code==='EXTRACT_STORAGE_ROLLBACK_FAILED');
 A.equal(h.data.pageImageExtractionDiagnostics[0].rollbackStatus,'FAILED');
 console.log('PASS rollback failure explicitly reported');

 h=harness({lockFail:true});await A.rejects(run(h.options),e=>e.code==='EXTRACT_STORAGE_LOCK_FAILED');
 A.equal(Object.hasOwn(h.data,'extractedImages'),false);
 console.log('PASS shared gallery storage lock failure prevents write');


 h=harness();
 const secondTab={id:18,url:'https://second.example/page',title:'Second page'};
 h.options.targetTabs=[sourceTab,secondTab];
 h.options.tabs.get=async id=>id===17?sourceTab:id===18?secondTab:{id,url:galleryUrl};
 h.options.collect=async tab=>tab.id===17?images:[{url:'https://image.test/private.jpg?sig=secret',alt:'second duplicate'},{url:'https://image.test/second.jpg'}];
 result=await run(h.options);
 A.equal(result.count,2);
 A.equal(h.data.extractedImages.pages.length,2);
 A.equal(h.data.extractedImages.partial,false);
 A.deepEqual(h.data.extractedImages.images[0].sourcePages,[sourceTab.url,secondTab.url]);
 A.equal(h.data.extractedImages.sourceTabIds.length,2);
 console.log('PASS selected-page batch: bounded tab identity, exact-image deduplication, source-page provenance and storage readback');
 
 h=harness();
 h.options.targetTab={id:null,url:sourceTab.url,title:'resume',detachedResume:true};
 h.options.allowDetachedSource=true;h.options.openGallery=false;
 h.options.collect=async tab=>{A.equal(tab.detachedResume,true);const rows=images.slice();rows.collectionReceipt={mode:'same-origin-pagination',sourceUrl:sourceTab.url,status:'complete',pages:[{index:1,url:sourceTab.url,imageCount:rows.length}],pageCount:1,imageCount:rows.length,nextUrl:'',resumeAvailable:false};return rows;};
 result=await run(h.options);
 A.equal(result.galleryTabId,null);A.equal(h.data.extractedImages.sourceTabId,null);
 A.equal(h.data.extractedImages.collectionReceipt.status,'complete');
 A.equal(h.calls.includes('tabs.create'),false);
 console.log('PASS detached resume descriptor survives the storage transaction without opening a duplicate gallery');

 h=harness();
 h.options.targetTabs=[sourceTab,secondTab];
 h.options.tabs.get=async id=>id===17?sourceTab:id===18?secondTab:{id,url:galleryUrl};
 h.options.collect=async tab=>{if(tab.id===18)throw Error('page unavailable');return images;};
 result=await run(h.options);
 A.equal(result.count,1);
 A.equal(h.data.extractedImages.partial,true);
 A.deepEqual(h.data.extractedImages.skippedTabIds,[18]);
 console.log('PASS selected-page partial recovery: successful page retained and failed tab recorded');

 A.ok(source.includes('jingsou-page-images-selected'),'selected-tab context menu is wired');
 A.ok(source.includes('jingsou-page-images-group'),'Chrome tab-group context menu is wired');
 A.ok(source.includes('targets.length>12'),'multi-tab extraction has an explicit 12-tab cap');
 A.ok(source.includes('chrome.permissions.request({origins:missing})'),'multi-tab extraction requests optional origin grants before reading');
 h=harness();
 h.options.collect=async()=>{const rows=images.slice();rows.collectionReceipt={mode:'same-origin-pagination',status:'partial',pageCount:2,imageCount:1,reason:'page-extraction-failed'};return rows;};
 result=await run(h.options);
 A.equal(h.data.extractedImages.partial,true);A.equal(h.data.extractedImages.collectionReceipt.reason,'page-extraction-failed');
 console.log('PASS pagination receipt persisted with partial status through the existing gallery transaction');

 const policy=vm.runInNewContext('('+safeMatch[0]+')',{URL});
 A.equal(policy('https://site.example/a',['https://site.example/b']).status,'next');
 A.equal(policy('https://site.example/a',['https://evil.example/b']).status,'unsafe-next');
 A.equal(policy('https://site.example/a',['https://site.example/b','https://site.example/c']).status,'ambiguous');
 A.equal(policy('https://site.example/a',['https://site.example/login']).status,'unsafe-next');
 A.equal(policy('https://site.example/a',[]).status,'end');
 console.log('PASS pagination URL policy: same-origin only, login/cross-origin/ambiguous rejected');

 let ph=paginationHarness(['https://site.example/list?page=1','https://site.example/list?page=2','https://site.example/list?page=3']);
 let pageRows=await ph.api.collectPageImagePagination({id:17,url:ph.urls[0],windowId:1},ph.collect);
 A.equal(pageRows.collectionReceipt.status,'complete');A.equal(pageRows.collectionReceipt.pageCount,3);A.equal(pageRows.length,4);
 A.deepEqual(Array.from(pageRows[0].sourcePages),ph.urls);A.equal(ph.updates.length,2);A.deepEqual(ph.removed,[91]);
 console.log('PASS three-page crawl, duplicate merge, provenance and temporary-tab cleanup');

 ph=paginationHarness(['https://site.example/list?page=1','https://site.example/list?page=2','https://site.example/list?page=3'],2);
 pageRows=await ph.api.collectPageImagePagination({id:17,url:ph.urls[0]},ph.collect);
 A.equal(pageRows.collectionReceipt.status,'partial');A.equal(pageRows.collectionReceipt.reason,'page-extraction-failed');A.equal(pageRows.collectionReceipt.pageCount,1);A.equal(pageRows.length,2);A.deepEqual(ph.removed,[91]);
 console.log('PASS page failure preserves completed-page results and cleans temporary tab');

 ph=paginationHarness(['https://site.example/list?page=1','https://evil.example/out'],0,{nextResult:()=>({status:'candidate',urls:['https://evil.example/out']})});
 pageRows=await ph.api.collectPageImagePagination({id:17,url:ph.urls[0]},ph.collect);
 A.equal(pageRows.collectionReceipt.reason,'unsafe-next');A.equal(ph.updates.length,0);
 console.log('PASS cross-origin next page rejected before navigation');

 ph=paginationHarness(['https://site.example/list?page=1','https://site.example/list?page=2'],0,{nextResult:(i,u)=>({status:'candidate',urls:[u]})});
 pageRows=await ph.api.collectPageImagePagination({id:17,url:ph.urls[0]},ph.collect);
 A.equal(pageRows.collectionReceipt.reason,'unsafe-next');A.equal(ph.updates.length,0);
 console.log('PASS self-loop next page rejected');

 ph=paginationHarness(Array.from({length:31},(_,i)=>'https://site.example/list?page='+(i+1)));
 pageRows=await ph.api.collectPageImagePagination({id:17,url:ph.urls[0]},ph.collect);
 A.equal(pageRows.collectionReceipt.status,'page-limit');A.equal(pageRows.collectionReceipt.pageCount,30);A.equal(ph.updates.length,29);
 console.log('PASS hard 30-page ceiling');

 ph=paginationHarness(['https://site.example/list?page=1','https://site.example/list?page=2'],0,{inspectFail:true});
 pageRows=await ph.api.collectPageImagePagination({id:17,url:ph.urls[0]},ph.collect);
 A.equal(pageRows.collectionReceipt.status,'partial');A.equal(pageRows.collectionReceipt.reason,'next-link-inspection-failed');A.equal(pageRows.collectionReceipt.pageCount,1);A.deepEqual(ph.removed,[91]);
 console.log('PASS next-link probe failure retains completed-page results');
 
 ph=paginationHarness(['https://site.example/list?page=1','https://site.example/list?page=2'],0,{inspectHang:true,fastTimeout:true});
 pageRows=await ph.api.collectPageImagePagination({id:17,url:ph.urls[0]},ph.collect);
 A.equal(pageRows.collectionReceipt.status,'partial');
 A.equal(pageRows.collectionReceipt.reason,'next-link-inspection-timeout');
 A.equal(pageRows.collectionReceipt.pageCount,1);
 A.equal(pageRows.collectionReceipt.resumeAvailable,false);
 A.equal(pageRows.collectionReceipt.nextUrl,'');
 A.deepEqual(ph.removed,[91]);
 console.log('PASS hanging next-link probe is bounded; completed pages retained and unknown next URL is not resumable');

 ph=paginationHarness(['https://site.example/list?page=1','https://site.example/list?page=2','https://site.example/list?page=1'],0,{nextResult:(i,u)=>({status:'candidate',urls:[i===0?'https://site.example/list?page=2':'https://site.example/list?page=1']})});
 pageRows=await ph.api.collectPageImagePagination({id:17,url:ph.urls[0]},ph.collect);
 A.equal(pageRows.collectionReceipt.reason,'pagination-cycle');A.equal(pageRows.collectionReceipt.pageCount,2);
 console.log('PASS multi-page pagination cycle rejected');

 ph=paginationHarness(['https://site.example/list?page=1','https://site.example/list?page=2'],0,{updateFail:true});
 pageRows=await ph.api.collectPageImagePagination({id:17,url:ph.urls[0]},ph.collect);
 A.equal(pageRows.collectionReceipt.status,'partial');A.equal(pageRows.collectionReceipt.pageCount,1);A.deepEqual(ph.removed,[91]);
 console.log('PASS navigation failure preserves prior page and removes temporary tab');

 A.ok(source.includes('resumePageImageCollection'),'gallery resume message is wired');
 A.ok(source.includes('detached?{detachedResume:true}:{})'),'detached source identity is preserved across transaction mapping');
 A.ok(gallerySource.includes('resumePageCollection'),'gallery exposes the one-click resume control');
 A.ok(source.includes('jingsou-page-images-pagination'),'pagination menu is wired');
 A.ok(source.includes('crawlPages ? collectPageImagePagination'),'pagination shares the existing extraction callback');
 A.ok(source.includes('moreLabels.test(label)'),'explicit load-more buttons are bounded and label-filtered');
 A.ok(source.includes('if(location.href!==extractionDocumentUrl)return [];'),'document navigation during load-more fails closed before extraction');

 ph=paginationHarness(['https://site.example/list?page=1','https://site.example/list?page=2'],0,{sourceChangeAfterCollect:true});
 pageRows=await ph.api.collectPageImagePagination({id:17,url:ph.urls[0],windowId:1},ph.collect);
 A.equal(pageRows.collectionReceipt.reason,'source-tab-identity-changed');
 A.equal(pageRows.collectionReceipt.pageCount,0);
 A.equal(pageRows.length,0);
 A.deepEqual(ph.removed,[91]);
 console.log('PASS source tab navigation during page extraction discards stale page and cleans crawl tab');

 ph=paginationHarness(['https://site.example/list?page=1','https://site.example/list?page=2','https://site.example/list?page=3'],0,{collectHangAt:2,fastTimeout:true});
 pageRows=await ph.api.collectPageImagePagination({id:17,url:ph.urls[0],windowId:1},ph.collect);
 A.equal(pageRows.collectionReceipt.reason,'page-extraction-timeout');
 A.equal(pageRows.collectionReceipt.pageCount,1);
 A.equal(pageRows.collectionReceipt.resumeAvailable,true);
 A.equal(pageRows.collectionReceipt.nextUrl,ph.urls[1]);
 A.deepEqual(ph.removed,[91]);
 console.log('PASS hanging pagination extraction is time-bounded, previous pages retained and checkpoint resumable');

 ph=paginationHarness(['https://site.example/list?page=1','https://site.example/list?page=2','https://site.example/list?page=3'],2);
 pageRows=await ph.api.collectPageImagePagination({id:17,url:ph.urls[0],windowId:1},ph.collect);
 A.equal(pageRows.collectionReceipt.resumeAvailable,true);
 A.equal(pageRows.collectionReceipt.nextUrl,ph.urls[1]);
 A.equal(pageRows.collectionReceipt.pages.length,1);
 const checkpoint={mode:pageRows.collectionReceipt.mode,sourceUrl:pageRows.collectionReceipt.sourceUrl,nextUrl:pageRows.collectionReceipt.nextUrl,
  pages:pageRows.collectionReceipt.pages,images:pageRows};
 checkpoint.images.push({url:'data:image/png;base64,INLINE',sourcePage:'https://site.example/list?page=1',sourcePages:['https://site.example/list?page=1']});
 ph=paginationHarness(['https://site.example/list?page=1','https://site.example/list?page=2','https://site.example/list?page=3']);
 const resumed=await ph.api.collectPageImagePagination({id:null,url:checkpoint.sourceUrl,detachedResume:true},ph.collect,checkpoint);
 A.equal(resumed.collectionReceipt.status,'complete');A.equal(resumed.collectionReceipt.pageCount,3);A.equal(resumed.length,5);
 A.ok(resumed.some(x=>x.url==='data:image/png;base64,INLINE'),'inline data images survive resume');
 A.deepEqual(Array.from(resumed[0].sourcePages),['https://site.example/list?page=1','https://site.example/list?page=2','https://site.example/list?page=3']);
 A.deepEqual(ph.removed,[91]);
 console.log('PASS cross-session resume from durable next-page checkpoint; prior images and provenance retained');

 ph=paginationHarness(['https://site.example/list?page=1','https://site.example/list?page=2']);
 await A.rejects(ph.api.collectPageImagePagination({id:null,url:'https://site.example/list?page=1',detachedResume:true},ph.collect,
  {mode:'same-origin-pagination',sourceUrl:'https://site.example/list?page=1',nextUrl:'https://evil.example/steal',
   pages:[{index:1,url:'https://site.example/list?page=1',imageCount:1}],images:[{url:'https://images.example/a.jpg'}]}),/分页续采下一页凭证无效/);
 A.deepEqual(ph.removed,[]);A.deepEqual(ph.created,[]);
 console.log('PASS cross-origin resume checkpoint rejected before opening a temporary tab');
 A.ok(source.includes('resumePageImageCollection'),'gallery resume message is wired');
 A.ok(source.includes('allowDetachedSource:resumeCheckpoint!==null'),'detached continuation is explicitly gated');
 A.ok(gallerySource.includes('resumePageCollection'),'gallery exposes the one-click resume control');
 A.ok(gallerySource.includes('chrome.permissions.request({origins:[origin+"/*"]})'),'resume requests the exact page origin permission');
 console.log('TOTAL 10 pagination policy/transaction scenarios PASS; injected Chrome tab/script harness');
}
main().catch(error=>{console.error(error);process.exitCode=1;});
