'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),S=require('../search-continuation');
const src=fs.readFileSync('background.js','utf8');
const receipts=vm.createContext({});
const categoryHelperStart=src.indexOf('function isKeywordSearchCategory(category){'),categoryHelperEnd=src.indexOf('\nasync function getSettings',categoryHelperStart);
vm.runInContext(src.slice(categoryHelperStart,categoryHelperEnd)+'\n'+src.slice(src.indexOf('function batchEngineDefinition('),src.indexOf('function readBatchEngineCheckpoint(')),receipts);
const e={id:'engine',category:'keyword'},owner={taskId:'task-one',generation:1,index:0,attempt:'attempt-one'};
function receipt(page,tab,doc,mode){return {[e.id]:{completedPage:page,completedPageTab:tab,completedPageDocument:doc,completedPageMode:mode}};}
let failed=0,passed=0;
async function t(name,fn){try{await fn();passed++;console.log('PASS',name);}catch(err){failed++;console.error('FAIL',name,err.message);}}
function start(){const row={};receipts.commitBatchPageReceipts(row,[e],receipt(1,7,'doc1','first'),owner);return row;}
function write(row,page,tab,doc,mode,own=owner){receipts.commitBatchPageReceipts(row,[e],receipt(page,tab,doc,mode),own);}
async function fixture(failureAt,{concurrent=false,total=2,swallow=false,changeAt=0,changeDuring=0}={}){
 let writes=0,diagnostics=0,release=0,dispatched=0,changed=false;const records=[];
 const ctx=vm.createContext({Date,Map,Object,URL,TextEncoder:require('node:util').TextEncoder,crypto:require('node:crypto'),structuredClone,console,JingSouIdentity:require('../resource/identity.js'),retryImageSetEvidence:async images=>({sha256:"a".repeat(64),count:images.length}),globalManagerSettingsReady:Promise.resolve(),globalSearchManager:{enqueueTask:async({jobs})=>{const completed=[];for(const job of jobs){await job.run({isCancelled:()=>false});completed.push({engineId:job.engine.id,outcome:'success'});}return {completed,skipped:[]};}}, JingSouSearchContinuation:{...S,collect:async(_t,_e,_api,opts)=>{try{await opts.onPage({page:1,maxPages:5,mode:'first',parsed:1,newImages:[{url:'https://img.test/b'}],intermediate:false,documentId:'doc1'});}catch(error){if(!swallow)throw error;}return {stoppedReason:'NO_NEXT_PAGE',visitedPages:1};},isPartialStop:()=>false},
  assertDispatchSnapshot:async x=>{if(changed||changeAt&&writes>=changeAt)throw Error("REGISTRY_CHANGED");return x;},asLocalUploadEngine:x=>x,JingSouEngineCapabilities:{preflight:()=>({ok:true})},buildEngineUrl:()=> 'https://example.test/',
  createCollectorTab:async()=>{dispatched++;if(changeDuring===dispatched)changed=true;return {tab:{id:7}};},traceCollectorTab:()=>true,waitForTabReady:async()=>true,ensureKeywordResultRoute:async()=>{},chrome:{tabs:{get:async()=>({url:'https://example.test/'})}},
  readinessWithYandexTrRetry:async()=>({readiness:{first:{images:[{url:'https://img.test/a'}]}}}),
  appendUnmergedResult:(map,image,id,i)=>{map.set(id+':'+i,image);return true;},createSearchPageAPI:()=>({bindPage:async()=> 'doc1'}),
  JingSouUploadResultSession:{wrap:x=>x},
  recordEngineDiagnostic:async()=>{diagnostics++;},releaseCollectorTab:async()=>{release++;},runConcurrent:async(engines,_n,fn)=>{for(const x of engines)await fn(x);}
 });
 vm.runInContext(fs.readFileSync('multi-engine-task-runtime.js','utf8'),ctx);
 const categoryHelperStart=src.indexOf('function isKeywordSearchCategory(category){'),categoryHelperEnd=src.indexOf('\\nasync function getSettings',categoryHelperStart);A.ok(categoryHelperStart>=0&&categoryHelperEnd>categoryHelperStart,'keyword category helper missing');vm.runInContext(src.slice(categoryHelperStart,categoryHelperEnd),ctx);
 const autoStart=src.indexOf('function shouldAutoUploadLocalImage('),autoEnd=src.indexOf('\n}',autoStart)+2;A.ok(autoStart>=0&&autoEnd>autoStart,'upload classifier helper missing');vm.runInContext(src.slice(autoStart,autoEnd),ctx);
 vm.runInContext(src.slice(src.indexOf('function imageVariants('),src.indexOf('// Persistent, privacy-minimized download state.')),ctx);
 vm.runInContext(src.slice(src.indexOf('async function collectBatchImage('),src.indexOf('function waitForTabReady(')),ctx);
 if(concurrent)vm.runInContext(src.slice(src.indexOf('async function runConcurrent('),src.indexOf('\n}',src.indexOf('async function runConcurrent('))+2),ctx);
 const engines=Array.from({length:total},(_,i)=>i===0?e:{...e,id:i===1?'second':'engine-'+i});
 const result=ctx.collectBatchImage(engines,'word',async(statuses,images)=>{writes++;if(writes===failureAt)throw Error('TEST_IDB_WRITE_FAILED');records.push({statuses:JSON.parse(JSON.stringify(statuses)),images:[...images]});},'task-one',async()=>true,new Map(),1,0);
 return {result,stats:()=>({writes,diagnostics,release,dispatched,records})};
}
(async()=>{
 for(const mode of ['load-more','infinite-scroll','next-link']){
  await t('same attempt rejects tab substitution '+mode,()=>{const row=start();A.throws(()=>write(row,2,8,'doc1',mode));A.equal(row.pageCheckpoints[0].page,1);});
 }
 for(const mode of ['load-more','infinite-scroll']){
  await t('dynamic advance rejects document reload '+mode,()=>{const row=start();A.throws(()=>write(row,2,7,'doc2',mode));});
  await t('dynamic advance preserves same document '+mode,()=>{const row=start();write(row,2,7,'doc1',mode);A.equal(row.pageCheckpoints[0].page,2);});
 }
 await t('explicit next link accepts new document in original tab',()=>{const row=start();write(row,2,7,'doc2','next-link');A.equal(row.pageCheckpoints[0].documentId,'doc2');});
 await t('explicit next link rejects reuse of previous document',()=>{const row=start();A.throws(()=>write(row,2,7,'doc1','next-link'));A.equal(row.pageCheckpoints[0].page,1);});
 await t('page gap is not a completed prefix',()=>{const row=start();A.throws(()=>write(row,3,7,'doc2','next-link'));});
 await t('first receipt must establish page one',()=>{A.throws(()=>write({},2,7,'doc1','load-more'));});
 await t('new explicit attempt may use a new tab and first document',()=>{const row=start();write(row,1,8,'doc2','first',{...owner,attempt:'attempt-two'});A.equal(row.pageCheckpoints[0].tabId,8);});
 for(const at of [1,2,3,4])await t('persistence failure '+at+' aborts instead of reporting provider failure or dispatching next engine',async()=>{const f=await fixture(at);await A.rejects(f.result,/TEST_IDB_WRITE_FAILED/);const s=f.stats();A.equal(s.writes,at);A.ok(s.dispatched<=1);A.equal(s.release,s.dispatched);});
 await t('normal two-engine execution remains complete',async()=>{const f=await fixture(-1),r=await f.result;A.equal(r.engineStatuses.engine.status,'done',JSON.stringify(r.engineStatuses.engine));A.equal(r.engineStatuses.second.status,'done',JSON.stringify(r.engineStatuses.second));A.equal(f.stats().dispatched,2);});
 await t('continuation catches checkpoint exception but task remains failed',async()=>{const f=await fixture(3,{swallow:true});await A.rejects(f.result,/TEST_IDB_WRITE_FAILED/);A.equal(f.stats().writes,3);A.equal(f.stats().dispatched,1);A.equal(f.stats().diagnostics,0);});
 await t('three concurrent collectors drain on fault without a later dispatch or retry',async()=>{const f=await fixture(5,{concurrent:true,total:6});await A.rejects(f.result,/TEST_IDB_WRITE_FAILED/);const s=f.stats();A.equal(s.writes,5);A.ok(s.dispatched<=3);A.equal(s.release,s.dispatched);});
 await t('concurrent success publishes an ordered nondecreasing image snapshot sequence',async()=>{const f=await fixture(-1,{concurrent:true,total:6}),r=await f.result,s=f.stats();A.equal(Object.values(r.engineStatuses).filter(x=>x.status==='done').length,6);A.equal(s.dispatched,6);A.equal(s.release,6);A.ok(s.records.every((x,i)=>!i||x.images.length>=s.records[i-1].images.length));});
 await t('registry changed after first queued snapshot: no tab is opened',async()=>{const f=await fixture(-1,{changeAt:1});await A.rejects(f.result,/REGISTRY_CHANGED/);A.equal(f.stats().dispatched,0);});
 await t('registry changed during tab creation: no image publication or later engine dispatch',async()=>{const f=await fixture(-1,{changeDuring:1});await A.rejects(f.result,/REGISTRY_CHANGED/);A.equal(f.stats().dispatched,1);A.equal(f.stats().release,1);A.ok(f.stats().records.every(x=>x.images.length===0));});
 console.log('TOTAL',passed,'PASS',failed,'FAIL');if(failed)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});
