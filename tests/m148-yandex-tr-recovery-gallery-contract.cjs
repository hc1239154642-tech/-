'use strict';
const A=require('node:assert/strict'),fs=require('node:fs');
const Confirm=require('../adapters/upload-confirmation');
const Session=require('../adapters/upload-result-session');
const bg=fs.readFileSync('background.js','utf8'),visualEntry=fs.readFileSync('adapters/visual-entry.js','utf8'),upload=fs.readFileSync('adapters/upload-rules.js','utf8'),results=fs.readFileSync('adapters/result-rules.js','utf8');
const yandex=bg.slice(bg.indexOf('function inspectYandexTrLanding'),bg.indexOf('// Read-only retry on a late-rendered CBIR page'));
A.ok(yandex.includes('yandex.com.tr')&&yandex.includes('/gorsel/search')&&yandex.includes('rpt')&&yandex.includes('imageview'));
A.ok(upload.includes('"yandex-tr": { selectors: ["input.CbirCore-FileInput[type=file]", "input[type=file]#image-search.image-search__picker"], timeoutMs: 30000 }'));
A.ok(visualEntry.includes('if(engineId==="yandex-tr"){')&&visualEntry.includes('if(exact)return exact;')&&
 visualEntry.includes('exactHostInput("yandex-tr",root)')&&
 visualEntry.includes('if(type==="yandex-tr")return cls(n,"CbirCore-FileInput")||(id==="image-search"&&cls(n,"image-search__picker"));')&&
 visualEntry.includes('return scanProviderEntryButton("yandex",root,YANDEX_TR_BUTTON_SELECTOR);')&&
 visualEntry.includes('const YANDEX_TR_BUTTON_SELECTOR=')&&visualEntry.includes('SearchByImage'),
 'Yandex TR may open a semantic CBIR picker but never ranks generic file inputs');

A.ok(results.includes('"yandex-tr": { parser: "yandex", itemSelector: ".serp-item,[data-bem]" }'));
A.match(yandex,/if\(await lateRoute\(\)\)return resumeLate\(\)/,'late result is resumed before considering another upload');
A.match(yandex,/if\(!sameLanding\(await inspectStableLanding\(\)\)\)\{if\(await lateRoute\(\)\)return null/,'landing identity must remain stable before retry');
A.match(yandex,/createUploadResultSession\(taskId,tabId,engine,first\.url,isCurrent\)/,'replacement result session stays bound to same task, tab and engine');
A.match(yandex,/uploadSearchImage\(tabId,engine,value,taskId,isCurrent,false,first\.url,first\.documentId\)/,'only one explicit replacement handoff path exists');
A.match(yandex,/retried=false;return resumeLate\(\)/,'late result discovered during retry setup cancels replacement upload');
A.match(yandex,/YANDEX_TR_REUPLOAD_STARTED/);A.match(yandex,/YANDEX_TR_REUPLOAD_FAILED/);A.match(yandex,/YANDEX_TR_LATE_RESULT_RESUMED/);
let now=1000;const c=Confirm.make({engineId:'yandex-tr',startedAt:now,clock:()=>now});
c.mark('ENTRY_FOUND');c.mark('INPUT_READY');c.mark('HANDOFF_ATTEMPTED');
A.throws(()=>c.mark('HANDOFF_ATTEMPTED'),/DUPLICATE_UPLOAD_HANDOFF/);
c.mark('FILE_SET');c.mark('RESULT_ROUTE');c.mark('RESULT_IMAGES',{count:2});
A.equal(c.snapshot().confirmed,true);
A.deepEqual(Confirm.retry({phase:'RESULT_ROUTE',hasResults:true,attempt:0}),{allowed:false,mode:'none',code:'UNKNOWN',reason:'PRESERVE_RESULTS'});
A.equal(Confirm.retry({phase:'FILE_SET',hasResults:false,attempt:0,errorCode:'PAGE_LOAD_TIMEOUT'}).mode,'read-only');
let current=true,reads=0;
const session=Session.make({taskId:'task-97',engineId:'yandex-tr',tabId:7,entryUrl:'https://yandex.com.tr/gorsel/search?rpt=imageview',baseline:[],identity:x=>x.url,validImage:x=>typeof x.url==='string',resultRoute:(id,url)=>id==='yandex-tr'&&url.includes('rpt=imageview'),isCurrent:async()=>current,readTab:async()=>({id:7,url:'https://yandex.com.tr/gorsel/search?rpt=imageview',status:'complete'}),readDocument:async()=>{reads++;return 'doc-1';}});
session.bind(7,{id:'yandex-tr'});
A.throws(()=>session.bind(8,{id:'yandex-tr'}),/UPLOAD_SESSION_BINDING_MISMATCH/);
session.observe({status:'input-set',evidence:{handoffAttempted:true}});
A.throws(()=>session.observe({status:'input-set',evidence:{handoffAttempted:true}}),/DUPLICATE_UPLOAD_SESSION/);
(async()=>{
 const route=await session.route(),receipt=await session.capture(route);
 const cards=await session.accept([{url:'https://cdn.example/a.jpg',engineId:'yandex-tr'},{url:'https://cdn.example/b.jpg',engineId:'yandex-tr'},{url:'https://cdn.example/a.jpg',engineId:'yandex-tr'},{url:'https://cdn.example/c.jpg',engineId:'bing-visual'}],route,receipt);
 A.equal(cards.length,2,'same-task gallery receives only unique cards from the bound Yandex engine');
 A.equal(session.snapshot().validUniqueImages,2);
 await A.rejects(session.accept([{url:'https://cdn.example/c.jpg',engineId:'yandex-tr'}],route,null),/RESULT_DOCUMENT_UNBOUND/);
 current=false;await A.rejects(session.route(),/TASK_CHANGED/);
 A.ok(reads>=2);
 console.log('TOTAL 25 PASS; Yandex TR guarded retry, no duplicate handoff, exact task/engine/document gallery attribution');
})().catch(e=>{console.error(e);process.exitCode=1});

// Production readiness contract now requires an exact input and two
// top-document receipts, not document.readyState alone.
const start=bg.indexOf('async function waitForQueuedUploadReady(');
const end=bg.indexOf('// Page preparation is outside the foreground lock.',start);
A.ok(start>=0&&end>start);
const queuedReadySource=bg.slice(start,end);
function queuedReadyFixture(tab,mode='stable'){
 let reads=0,waits=0;
 const chrome={scripting:{executeScript:async({target,args})=>{
  reads++;
  A.equal(target.tabId,tab.id);
  A.deepEqual(args,['input.CbirCore-FileInput[type=file],input[type=file]#image-search.image-search__picker',tab.url]);
  const bound=Array.isArray(target.documentIds);
  if(bound)A.deepEqual(target.documentIds,['doc-a']);else A.deepEqual(target.frameIds,[0]);
  if(mode==='wrong-url'||mode==='missing-input')return [{frameId:0,documentId:'doc-a',result:false}];
  return [{frameId:mode==='wrong-frame'?1:0,documentId:mode==='changed-document'&&bound?'doc-b':'doc-a',result:true}];
 }}};
 const read=async()=>({...tab});
 const assertTarget=async(id,url,current)=>{if(!await current()||id!==tab.id||url!==tab.url||tab.pendingUrl)throw Error('UPLOAD_TARGET_CHANGED');};
 const wait=new Function('chrome','requireCollectorTab','URL','allowedRegionalEntry','assertUploadTarget','isYandexKzUploadRoute','probeYandexKzDocument',queuedReadySource+';return waitForQueuedUploadReady;')(chrome,read,URL,()=>true,assertTarget,()=>false,async()=>null);
 return {run:(id,url,engine)=>wait(id,url,async()=>true,async()=>{waits++},engine),stats:()=>({reads,waits})};
}
(async()=>{
 const url='https://yandex.com.tr/gorsel/search?rpt=imageview',engine={id:'yandex-tr',category:'reverse'};
 const tab={id:7,url,status:'loading',pendingUrl:''};
 let f=queuedReadyFixture(tab);
 A.deepEqual(await f.run(7,url,engine),{documentId:'doc-a',selector:'input.CbirCore-FileInput[type=file],input[type=file]#image-search.image-search__picker'});
 A.deepEqual(f.stats(),{reads:2,waits:0});
 A.equal(tab.status,'loading');
 for(const mode of ['wrong-url','missing-input','wrong-frame','changed-document']){
  f=queuedReadyFixture(tab,mode);
  await A.rejects(f.run(7,url,engine),/UPLOAD_PAGE_NOT_READY/);
  A.equal(f.stats().waits,24);
 }
 f=queuedReadyFixture({id:8,url:'https://example.com/search',status:'loading'});
 await A.rejects(f.run(8,'https://example.com/search',{id:'bing-visual',category:'reverse'}),/UPLOAD_PAGE_NOT_READY/);
 A.equal(f.stats().reads,0);
 f=queuedReadyFixture({...tab,url:url+'&new=1'});
 await A.rejects(f.run(7,url,engine),/UPLOAD_TARGET_CHANGED/);
 A.equal(f.stats().reads,0);
 f=queuedReadyFixture({...tab,pendingUrl:url+'#changed'});
 await A.rejects(f.run(7,url,engine),/UPLOAD_TARGET_CHANGED/);
 A.equal(f.stats().reads,0);
 console.log('PASS Yandex TR queued readiness: exact input and same top document double read; invalid input/URL/frame/document and other loading providers remain blocked');
})().catch(e=>{console.error(e);process.exitCode=1});


async function exerciseTrObservedCards(src){
 const begin=src.indexOf('func: async (engineId, engineName, rule, shouldPrimeScroll) => {',src.indexOf('async function collectImagesFromTab('));
 const end=src.indexOf('\n  }}));',begin);
 A.ok(begin>=0&&end>begin);
 const body=src.slice(begin+'func: '.length,end)+'\n}';
 const ref='https://avatars.mds.yandex.net/get-images-cbir/9428869/fixture/orig',id='9428869/fixture';
 const page=new URL('https://yandex.com.tr/gorsel/search?rpt=imageview&url='+encodeURIComponent(ref)+'&cbir_id='+encodeURIComponent(id)+'&tabInt=1');
 const original='https://i.pinimg.com/736x/89/9a/13/fixture.jpg',preview='https://avatars.mds.yandex.net/i?id=fixture-images-thumbs&n=13';
 function card(overrides={}){
  const q=new URLSearchParams({rpt:'imageview',url:ref,cbir_id:id,cbir_page:'similar',img_url:original,...overrides});
  return {getAttribute:k=>k==='href'?'/gorsel/search?'+q:'',querySelector:()=>({getAttribute:k=>k==='aria-label'?'Twin tower':''})};
 }
 const doc=(cards,sites=[])=>({querySelectorAll:s=>s==='a.CbirSimilarList-ThumbImage[href]'?cards:s==='.CbirSites-ItemTitle a[href]'?sites:[]});
 const exec=(loc,cards,sites=[])=>new Function('location','document','getComputedStyle','URL','URLSearchParams','return ('+body+')')(loc,doc(cards,sites),()=>({backgroundImage:'url("'+preview+'")'}),URL,URLSearchParams)('yandex-tr','TR',{parser:'yandex'},false);
 const rows=await exec(page,[card()]);
 A.equal(rows.length,1);A.equal(rows[0].originalCandidateUrl,original);A.equal(rows[0].url,preview);A.equal(rows[0].sourcePage,'');A.equal(rows[0].width,0);A.equal(rows[0].height,0);
 for(const bad of [{cbir_id:'foreign'},{url:'https://other.example/ref.jpg'},{img_url:ref},{img_url:'javascript:alert(1)'},{cbir_page:'other'}])A.deepEqual(await exec(page,[card(bad)]),[]);
 A.equal((await exec(page,[card(),card()])).length,1);
 A.deepEqual(await exec(new URL('https://yandex.com.tr/gorsel/search?rpt=imageview'),[card()]),[]);
 A.deepEqual(await exec(page,[],[{closest:()=>null}]),[]);
 const ambiguous=card();ambiguous.getAttribute=()=>'/gorsel/search?'+new URLSearchParams({rpt:'imageview',url:ref,cbir_id:id,cbir_page:'similar',img_url:original})+'&img_url='+encodeURIComponent(ref);
 A.deepEqual(await exec(page,[ambiguous]),[]);
 // Known-source positive fixture and ambiguous source rejection. The wrapper
 // class is a conservative hypothesis, not an observed live DOM claim.
 const img={currentSrc:preview,naturalWidth:296,naturalHeight:180,alt:'site',getAttribute:()=>null,closest:()=>null};
 const thumb={getAttribute:k=>k==='href'?original:'',querySelector:s=>s==='img.Thumb-Image'?img:{textContent:'1024×1024'}};
 const title={href:'https://shedevrum.ai/en/profile/fixture/',textContent:'profile'};
 let links=[thumb];
 title.closest=()=>({querySelectorAll:s=>s==='a.Thumb[href]'?links:[title]});
 const siteRows=await exec(page,[],[title]);A.equal(siteRows.length,1);A.equal(siteRows[0].sourcePage,title.href);A.equal(siteRows[0].originalCandidateUrl,original);A.equal(siteRows[0].width,296);A.equal(siteRows[0].height,180);
 links=[thumb,thumb];A.deepEqual(await exec(page,[],[title]),[]);
 console.log('PASS observed TR cards: original vs reference, CSS preview, task identity, duplicate and landing rejection, explicit source identity');
}
exerciseTrObservedCards(bg).catch(e=>{console.error(e);process.exitCode=1});
const trAdmission=new Function('URL',bg.slice(bg.indexOf('function allowedRegionalEntry('),bg.indexOf('async function resolveQueuedEntry('))+bg.slice(bg.indexOf('function isYandexTrUploadRoute('),bg.indexOf('function directUploadSelector('))+'\nreturn allowedRegionalEntry;')(URL);
for(const [url,want] of [['https://yandex.com.tr/',false],['https://yandex.com.tr/gorsel/search?rpt=imageview',true],['https://yandex.kz/',false],['https://yandex.com.tr/gorsel/search?rpt=imageview&cbir_id=x',false],['https://yandex.com.tr/gorsel/search?rpt=imageview&rpt=imageview',false],['https://yandex.com.tr/#foo',false]])A.equal(trAdmission({id:'yandex-tr',category:'reverse'},url),want);
console.log('PASS TR upload market and landing route identity');


const directProbeStart=bg.indexOf('async function probeDirectUploadControl(');
const directProbeEnd=bg.indexOf('// Page preparation is outside the foreground lock.',directProbeStart);
A.ok(directProbeStart>=0&&directProbeEnd>directProbeStart);
const directProbeSource=bg.slice(directProbeStart,directProbeEnd);
A.ok(directProbeSource.includes('["yandex.com.tr","www.yandex.com.tr"].includes(entry.hostname)')&&
 directProbeSource.includes('if(exact.length!==1||exact[0]!==hits[0])return false;'),
 'Yandex TR direct lane rejects competing known exact file-input identities');
console.log('PASS Yandex TR direct upload target requires unique recognized input identity');


const routeHelperStart=bg.indexOf('function isYandexTrRemoteImageResultRoute(');
const routeHelperEnd=bg.indexOf('\nfunction allowedRegionalEntry(',routeHelperStart);
const regionalStart=routeHelperEnd;
const regionalEnd=bg.indexOf('\nasync function resolveQueuedEntry(',regionalStart);
A.ok(routeHelperStart>=0&&routeHelperEnd>routeHelperStart&&regionalEnd>regionalStart,'Yandex TR regional-route helpers exist');
const routeSource=bg.slice(routeHelperStart,regionalEnd);
const allowEntry=new Function('uploadHome','isYandexTrUploadRoute','URL',routeSource+'\nreturn {isYandexTrRemoteImageResultRoute,allowedRegionalEntry,isYandexTrUploadRoute};')(
  engine=>'https://www.yandex.com.tr/gorsel/search?rpt=imageview',
  (engine,raw)=>{const u=new URL(raw);return engine.id==='yandex-tr'&&u.hostname==='yandex.com.tr'&&u.pathname==='/gorsel/search'&&u.searchParams.get('rpt')==='imageview'&&[...u.searchParams.keys()].every(k=>k==='rpt');},
  URL
);
const trEngine={id:'yandex-tr',category:'reverse'};
const remoteImage='https://cdn.example.test/photo.jpg?size=large&x=1';
const trResultUrl='https://yandex.com.tr/gorsel/search?rpt=imageview&img_url='+encodeURIComponent(remoteImage);
A.equal(allowEntry.isYandexTrRemoteImageResultRoute(trEngine,trResultUrl),true,'the official engine template result route is recognized');
A.equal(allowEntry.allowedRegionalEntry(trEngine,trResultUrl),false,'remote image result route is not an upload entry');
A.equal(allowEntry.allowedRegionalEntry(trEngine,'https://yandex.com.tr/gorsel/search?rpt=imageview'),true,'the exact local CBIR landing route remains upload-admitted');
A.equal(allowEntry.isYandexTrRemoteImageResultRoute(trEngine,'https://yandex.com.tr/gorsel/search?rpt=imageview&img_url='+encodeURIComponent('data:image/png;base64,AAAA')),false,'data URLs are not regional result identities');
A.equal(allowEntry.isYandexTrRemoteImageResultRoute(trEngine,'https://yandex.com.tr/gorsel/search?rpt=imageview&img_url='+encodeURIComponent('https://user:pass@cdn.example.test/photo.jpg')),false,'credential-bearing image URLs are rejected');
A.equal(allowEntry.isYandexTrRemoteImageResultRoute(trEngine,trResultUrl+'&unexpected=1'),false,'unexpected route parameters fail closed');
A.equal(allowEntry.isYandexTrRemoteImageResultRoute(trEngine,trResultUrl+'&img_url='+encodeURIComponent(remoteImage)),false,'duplicate img_url parameters fail closed');
A.equal(allowEntry.isYandexTrUploadRoute(trEngine,trResultUrl),false,'remote result route is not misclassified as a file-upload landing page');
console.log('PASS Yandex TR distinguishes its img_url result route from the rpt-only local-upload landing page');


// The result route is recognized as a result, but the upload selector and
// upload-entry resolver must never treat it as permission for another handoff.
const directSelectorStart=bg.indexOf('function directUploadSelector(');
const directSelectorEnd=bg.indexOf('\nasync function probeDirectUploadControl(',directSelectorStart);
A.ok(directSelectorStart>=0&&directSelectorEnd>directSelectorStart);
const directSelector=new Function('allowedRegionalEntry','isYandexTrUploadRoute',bg.slice(directSelectorStart,directSelectorEnd)+'\nreturn directUploadSelector;')(
  allowEntry.allowedRegionalEntry,
  (engine,raw)=>{const u=new URL(raw);return engine.id==='yandex-tr'&&u.hostname==='yandex.com.tr'&&u.pathname==='/gorsel/search'&&u.searchParams.get('rpt')==='imageview'&&[...u.searchParams.keys()].every(k=>k==='rpt');}
);
A.equal(directSelector(trEngine,trResultUrl),null,'Yandex TR remote result route cannot yield a file-upload selector');
A.equal(directSelector(trEngine,'https://yandex.com.tr/gorsel/search?rpt=imageview'),'input.CbirCore-FileInput[type=file],input[type=file]#image-search.image-search__picker','Yandex TR local CBIR landing route retains its exact file selector');
console.log('PASS Yandex TR result pages are recognized for collection but never admitted as fresh upload targets');


A.ok(bg.includes('if(engine.id==="yandex-tr"&&isYandexTrRemoteImageResultRoute(engine,tab.url))throw Error("UPLOAD_TARGET_IS_RESULT_PAGE");'),
 'queue entry rejects Yandex TR remote result page');
A.ok(bg.includes('if(engine.id==="yandex-tr"&&isYandexTrRemoteImageResultRoute(engine,current.href))throw Error("UPLOAD_TARGET_IS_RESULT_PAGE");'),
 'final file handoff independently rejects Yandex TR remote result page');
console.log('PASS Yandex TR result route is blocked at queued-entry and final upload boundaries');


A.equal(Confirm.classify(Error('UPLOAD_TARGET_IS_RESULT_PAGE')),'UPLOAD_TARGET_IS_RESULT_PAGE',
 'Yandex TR result-page upload fence keeps a stable classified error code');
console.log('PASS Yandex TR result-page refusal remains a distinct diagnostic code');


A.ok(visualEntry.includes('if(type==="yandex")return id==="image-search"||cls(n,"image-search__picker")||cls(n,"CbirCore-FileInput");'),
 'legacy image-search picker remains available to the shared Yandex/KZ route only');
console.log('PASS Yandex TR and KZ Images file-input identities remain route-isolated');
