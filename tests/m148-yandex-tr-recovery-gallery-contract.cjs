'use strict';
const A=require('node:assert/strict'),fs=require('node:fs');
const Confirm=require('../adapters/upload-confirmation');
const Session=require('../adapters/upload-result-session');
const bg=fs.readFileSync('background.js','utf8'),upload=fs.readFileSync('adapters/upload-rules.js','utf8'),results=fs.readFileSync('adapters/result-rules.js','utf8');
const yandex=bg.slice(bg.indexOf('function inspectYandexTrLanding'),bg.indexOf('// Read-only retry on a late-rendered CBIR page'));
A.ok(yandex.includes('yandex.com.tr')&&yandex.includes('/gorsel/search')&&yandex.includes('rpt')&&yandex.includes('imageview'));
A.ok(upload.includes('"yandex-tr": { selectors: ["input.CbirCore-FileInput[type=file]", "input[type=\'file\']"], timeoutMs: 30000 }'));
A.ok(results.includes('"yandex-tr": { parser: "yandex", itemSelector: ".serp-item,[data-bem]" }'));
A.match(yandex,/if\(await lateRoute\(\)\)return resumeLate\(\)/,'late result is resumed before considering another upload');
A.match(yandex,/if\(await inspectStableLanding\(\)!==first\)\{if\(await lateRoute\(\)\)return null/,'landing identity must remain stable before retry');
A.match(yandex,/createUploadResultSession\(taskId,tabId,engine,first,isCurrent\)/,'replacement result session stays bound to same task, tab and engine');
A.match(yandex,/uploadSearchImage\(tabId,engine,value,taskId,isCurrent,false,first\)/,'only one explicit replacement handoff path exists');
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
  A.deepEqual(args,['input.CbirCore-FileInput[type=file]',tab.url]);
  const bound=Array.isArray(target.documentIds);
  if(bound)A.deepEqual(target.documentIds,['doc-a']);else A.deepEqual(target.frameIds,[0]);
  if(mode==='wrong-url'||mode==='missing-input')return [{frameId:0,documentId:'doc-a',result:false}];
  return [{frameId:mode==='wrong-frame'?1:0,documentId:mode==='changed-document'&&bound?'doc-b':'doc-a',result:true}];
 }}};
 const read=async()=>({...tab});
 const assertTarget=async(id,url,current)=>{if(!await current()||id!==tab.id||url!==tab.url||tab.pendingUrl)throw Error('UPLOAD_TARGET_CHANGED');};
 const wait=new Function('chrome','requireCollectorTab','URL','allowedRegionalEntry','assertUploadTarget',queuedReadySource+';return waitForQueuedUploadReady;')(chrome,read,URL,()=>true,assertTarget);
 return {run:(id,url,engine)=>wait(id,url,async()=>true,async()=>{waits++},engine),stats:()=>({reads,waits})};
}
(async()=>{
 const url='https://yandex.com.tr/gorsel/search?rpt=imageview',engine={id:'yandex-tr',category:'reverse'};
 const tab={id:7,url,status:'loading',pendingUrl:''};
 let f=queuedReadyFixture(tab);
 A.deepEqual(await f.run(7,url,engine),{documentId:'doc-a',selector:'input.CbirCore-FileInput[type=file]'});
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
