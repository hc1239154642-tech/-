'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),U=require('../adapters/upload-confirmation');
const src=fs.readFileSync(process.env.QUEUE_SOURCE||require('node:path').join(__dirname,'..','background.js'),'utf8');const start=src.indexOf('async function waitForQueuedUploadReady(')>=0?src.indexOf('async function waitForQueuedUploadReady('):src.indexOf('async function runGuardedUpload(');const end=src.indexOf('async function runLiveSearch(',start);A.ok(start>=0&&end>start);
const entry='https://example.com/upload';let pass=0,fail=0;
async function test(name,initial,advance,expected){try{let tab={id:1,url:entry,status:'complete',...initial},active=true,waits=0,actions=0;const ctx=vm.createContext({JingSouUploadConfirmation:U,isYandexKzUploadRoute:()=>false,probeYandexKzDocument:async()=>null,queueSearchUpload:async f=>f(),resolveQueuedEntry:async()=>entry,assertUploadTarget:async(id,url,cur)=>{if(!await cur()||tab.id!==id||tab.url!==url||tab.pendingUrl)throw Error('UPLOAD_TARGET_CHANGED')},requireCollectorTab:async()=>({...tab}),inspectPreHandoffRetry:async()=>({taskCurrent:active,sameEntry:true,blocked:false})});vm.runInContext(src.slice(start,end),ctx);const run=()=>ctx.runGuardedUpload(1,{id:'bing-visual',category:'reverse'},entry,async()=>{actions++;if(tab.status!=='complete')throw Error('RESULT_CONTEXT_CHANGED');return 'ok'},()=>active,f=>f(),{resolveEntry:false,delay:async()=>{waits++;advance?.(tab,waits,()=>active=false)}});if(expected==='ok'){A.equal(await run(),'ok');A.equal(actions,1)}else{await A.rejects(run,new RegExp(expected));A.equal(actions,0)}A.ok(waits<=24);pass++;console.log('PASS',name,waits,actions)}catch(e){fail++;console.log('FAIL',name,e.message)}}

async function directLaneTests(){
 const qsrc=src.slice(src.indexOf('let uploadHandoffQueue ='),src.indexOf('async function uploadSearchImage('));
 const ctx=vm.createContext({URL,JingSouUploadConfirmation:U,isYandexKzUploadRoute:()=>false,probeYandexKzDocument:async()=>null,allowedRegionalEntry:()=>true,requireCollectorTab:async id=>({...tabs.get(id)}),assertUploadTarget:async(id,url,cur)=>{const x=tabs.get(id);if(!await cur()||x.url!==url||x.pendingUrl)throw Error('UPLOAD_TARGET_CHANGED')},resolveQueuedEntry:async(id,e,url)=>url,inspectPreHandoffRetry:async()=>({taskCurrent:true,sameEntry:true,blocked:false}),chrome:{scripting:{executeScript:async({target})=>{const t=tabs.get(target.tabId);if(target.documentIds&&target.documentIds[0]!==t.doc)return [];return [{frameId:0,documentId:t.doc,result:t.control===true}]}}}});
 const url='https://yandex.com.tr/gorsel/search?rpt=imageview',engine={id:'yandex-tr',category:'reverse'},tabs=new Map();
 vm.runInContext(qsrc+'\n'+src.slice(start,end),ctx);
 const lanes=[];
 const run=async(id,fn)=>ctx.runGuardedUpload(id,engine,url,fn,()=>true,()=>{throw Error('direct path must not focus')},{delay:async()=>{},onQueued:(ms,lane)=>lanes.push([id,lane])});
 for(const id of [1,2,3,4])tabs.set(id,{id,url,status:'loading',doc:'d'+id,control:true});
 let release;const hold=new Promise(r=>release=r);let entered=0;
 const a=run(1,async(entry,doc,selector)=>{A.equal(doc,'d1');A.equal(selector,'input.CbirCore-FileInput[type=file],input[type=file]#image-search.image-search__picker');entered++;await hold;return 'a'});
 const second=run(2,async()=>{entered++;return 'b'});
 A.equal(await second,'b');A.equal(entered,2);
 const same=run(1,async()=>{entered++;return 'same'});
 await new Promise(r=>setImmediate(r));A.equal(entered,2);release();A.equal(await a,'a');A.equal(await same,'same');A.equal(entered,3);
 tabs.get(3).control=false;await A.rejects(()=>run(3,async()=>{throw Error('unexpected write')}),/UPLOAD_PAGE_NOT_READY/);
 tabs.get(4).pendingUrl=url+'#changed';await A.rejects(()=>run(4,async()=>{throw Error('unexpected write')}),/UPLOAD_TARGET_CHANGED/);
 A.deepEqual(JSON.parse(JSON.stringify(lanes)),[[1,'upload-direct-lane'],[2,'upload-direct-lane'],[1,'upload-direct-lane']]);
 const Bug=require('../diagnostic-bugchain.js');for(const strategy of ['upload-preparing','upload-direct-lane','upload-focus-lane','upload-serial'])A.equal(Bug.normalizeEvent({searchStrategy:strategy}).searchStrategy,strategy);
 console.log('PASS direct lanes overlap; same tab serialized; TR loading exact input; no input or navigation rejected; actual lane labels retained');
}

(async()=>{try{await directLaneTests();pass++;}catch(e){fail++;console.log('FAIL direct lanes',e.message)}await test('ready',{},null,'ok');for(const n of [1,2,12,24])await test('loading then ready '+n,{status:'loading'},(t,w)=>{if(w===n)t.status='complete'},'ok');await test('loading timeout',{status:'loading'},null,'UPLOAD_PAGE_NOT_READY');await test('wrong URL',{url:'https://example.com/other'},null,'UPLOAD_TARGET_CHANGED');await test('pending navigation',{pendingUrl:entry},null,'UPLOAD_TARGET_CHANGED');await test('navigation during wait',{status:'loading'},t=>{t.url='https://example.com/account'},'UPLOAD_TARGET_CHANGED');await test('cancel during wait',{status:'loading'},(t,w,cancel)=>cancel(),'TASK_CHANGED');await test('unknown status',{status:'unloaded'},null,'UPLOAD_PAGE_NOT_READY');console.log('TOTAL',pass,'PASS',fail,'FAIL');if(fail)process.exitCode=1})();


async function boundedQueueTests(){
 const qsrc=src.slice(src.indexOf('let uploadHandoffQueue ='),src.indexOf('async function uploadSearchImage('));
 let clock=0,id=0;const timers=new Map();
 const fakeDate={now:()=>clock};
 const ctx=vm.createContext({Date:fakeDate,setTimeout:(fn,ms)=>{timers.set(++id,{fn,ms});return id},clearTimeout:i=>timers.delete(i)});
 vm.runInContext(qsrc,ctx);
 const queue=ctx.queueSearchUpload,flush=()=>new Promise(r=>setImmediate(r));
 let release,started=0,cancelled=0;
 const a=queue(async()=>{started++;await new Promise(r=>release=r);return 'active'},7,false,{timeoutMs:10});
 await flush();A.equal(started,1);A.equal(timers.size,0);
 const b=queue(async()=>{started++;return 'must not run'},7,false,{timeoutMs:10});
 const rejected=A.rejects(b,/UPLOAD_QUEUE_TIMEOUT/);
 clock=11;for(const {fn} of [...timers.values()])fn();await rejected;A.equal(started,1);
 // Expired caller settles promptly but the active same-tab fence remains.
 const c=queue(async()=>{started++;return 'fresh'},7,true,{timeoutMs:100});
 await flush();A.equal(started,1);release();A.equal(await a,'active');A.equal(await c,'fresh');A.equal(started,2);
 let go;const blocker=queue(()=>new Promise(r=>go=r),8,false,{timeoutMs:100});
 await flush();let current=true;
 const stale=queue(()=>{cancelled++;},9,false,{isCurrent:()=>current,timeoutMs:100});
 const staleRejected=A.rejects(stale,/TASK_CHANGED/);current=false;go('done');await blocker;await staleRejected;A.equal(cancelled,0);
 A.equal(await queue(()=>42,9,false),42);
 A.equal(U.classify('UPLOAD_QUEUE_TIMEOUT'),'UPLOAD_QUEUE_TIMEOUT');
 A.equal(U.retry({errorCode:'UPLOAD_QUEUE_TIMEOUT'}).allowed,false);
 A.equal(require('../diagnostic-bugchain.js').normalizeEvent({errorCode:'UPLOAD_QUEUE_TIMEOUT'}).errorCode,'UPLOAD_QUEUE_TIMEOUT');
 console.log('PASS queue timeout fences, active lock preservation, cancelled waiting task, subsequent recovery and diagnostic');
}
boundedQueueTests().catch(e=>{console.error(e);process.exitCode=1});
