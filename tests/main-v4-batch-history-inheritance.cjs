'use strict';
const A=require('node:assert/strict'),fs=require('node:fs');
const source=fs.readFileSync('background.js','utf8');
const start=source.indexOf('async function updateBatchSearchHistory('),end=source.indexOf('async function saveBatchTask(',start);
A.ok(start>=0&&end>start);
async function run(status,results,{missing=false,lost=false,legacyReceipt=false}={}){
 let history=missing?[]:[{id:'task',taskId:'task',batch:true,status:legacyReceipt?'interrupted':'started',count:0,...(legacyReceipt?{completedAt:123}:{})}];
 const storage={get:async()=>({searchHistory:structuredClone(history)}),set:async value=>{if(!lost)history=structuredClone(value.searchHistory);}};
 const task={taskId:'task',status,results};
 const fn=new Function('mutateSearchHistory','JingsouTaskDB','chrome',source.slice(start,end)+';return updateBatchSearchHistory;')(f=>f(),{get:async()=>task},{storage:{local:storage}});
 const receipt=await fn('task');return {receipt,history};
}
(async()=>{
 for(const [state,expected] of [['running','started'],['paused','interrupted'],['cancelled','interrupted'],['failed','failed'],['done','completed']]){
  const r=await run(state,[{status:'done',images:[{},{}],engineStatuses:{a:{status:'done'}}}]);
  A.equal(r.history[0].status,expected);A.equal(r.history[0].count,2);A.equal(r.receipt,true);
 }
 A.equal((await run('done',[{status:'done',images:[{}],engineStatuses:{a:{status:'partial'}}}])).history[0].status,'partial');
 const resumed=await run('running',[{status:'done',images:[{},{}]}],{legacyReceipt:true});
 A.equal(resumed.history[0].status,'started');A.equal(resumed.history[0].count,2);A.equal(Object.hasOwn(resumed.history[0],'completedAt'),false,'resumed batch cannot keep legacy completion timestamp');
 A.equal((await run('done',[],{missing:true})).receipt,false);
 await A.rejects(()=>run('done',[{images:[{}]}],{lost:true}),/BATCH_HISTORY_READBACK_FAILED/);
 A.match(source,/await mirrorBatchTaskIndex\(task,options\);\s*try\{await updateBatchSearchHistory\(task.taskId\)/);
 const recoveryStart=source.indexOf('async function resumePendingBatchTasks()');
 const recoveryEnd=source.indexOf('async function cleanupExpiredBatchTasks(',recoveryStart);
 const terminal={taskId:'task',status:'done',results:[{status:'done',images:[{},{}],engineStatuses:{a:{status:'done'}}}]};
 let history=[{id:'task',taskId:'task',batch:true,status:'started',count:0}];
 const storage={get:async()=>({searchHistory:structuredClone(history)}),set:async value=>{history=structuredClone(value.searchHistory);}};
 const recover=new Function('mutateSearchHistory','JingsouTaskDB','chrome','activeBatchTasks','mutateBatchTask','console',
  source.slice(start,end)+source.slice(recoveryStart,recoveryEnd)+';return resumePendingBatchTasks;')(
  fn=>fn(),{get:async()=>terminal,list:async()=>[terminal]},{storage:{local:storage}},new Set(),
  ()=>{throw Error('terminal task must not restart');},console);
 await recover();
 A.equal(history[0].status,'completed');A.equal(history[0].count,2);

 // An interrupted-task failure must not prevent independent task and history
 // recovery, but must still reject the worker's network admission promise.
 for(const mode of ['first','both','none','history']){
  const tasks=[{taskId:'bad',status:'running',results:[{status:'searching',attempt:'a'}]},
   {taskId:'good',status:'running',results:[{status:'searching',attempt:'b'}]},
   {taskId:'done',status:'done',results:[{status:'done',images:[{},{}]}]}];
  const visited=[],projected=[],warnings=[];
  const recoverMany=new Function('JingsouTaskDB','activeBatchTasks','mutateBatchTask','updateBatchSearchHistory','console',
   source.slice(recoveryStart,recoveryEnd)+';return resumePendingBatchTasks;')(
   {list:async()=>structuredClone(tasks)},new Set(),async(id,change)=>{
    visited.push(id);if(mode==='both'||mode==='first'&&id==='bad')throw Error(id);
    change(tasks.find(t=>t.taskId===id));
   },async id=>{projected.push(id);if(mode==='history'&&id==='bad')throw Error('projection');},
   {warn(...args){warnings.push(args);}});
  let error;try{await recoverMany();}catch(e){error=e;}
  A.deepEqual(visited,['bad','good']);A.deepEqual(projected,['bad','good','done']);
  A.equal(tasks[1].status,mode==='both'?'running':'paused');A.equal(tasks[2].status,'done');
  if(mode==='first'||mode==='both'){
   A.ok(error instanceof AggregateError);A.equal(error.errors.length,mode==='both'?2:1);
   A.equal(error.message,'BATCH_STARTUP_RECOVERY_NOT_CONFIRMED');
  }else A.equal(error,undefined);
  if(mode==='history')A.equal(warnings.length,1);
 }

 // Execute both real creation entrypoints and the history writer together.
 const hs=source.indexOf('async function saveSearchHistory('),he=source.indexOf('function mutateSearchHistory(',hs);
 const bs=source.indexOf('async function batchSearch('),be=source.indexOf('// Serialize each read/modify/write',bs);
 A.ok(hs>=0&&he>hs&&bs>=0&&be>bs);
 for(const kind of ['image','keyword'])for(const mode of ['normal','disabled','throw','lost','conflict','tab-fail']){
  let disk=null,tabs=0,runs=0,writes=0,history=mode==='conflict'?[{id:'task',taskId:'task',count:99}]:[];
  const chrome={storage:{local:{
   get:async key=>key==='historyEnabled'?{historyEnabled:mode!=='disabled'}:{searchHistory:structuredClone(history)},
   set:async value=>{writes++;if(mode==='throw')throw Error('storage error');if(mode!=='lost')history=structuredClone(value.searchHistory);}
  }},runtime:{getURL:p=>'extension://id/'+p},tabs:{create:async()=>{tabs++;if(mode==='tab-fail')throw Error('tab error');return {id:1};}}};
  const env={chrome,createHistoryThumbnail:async()=>'',JingSouIdentity:{searchTaskId:x=>x,engineRunId:(x,y)=>x+y},
   mutateSearchHistory:fn=>fn(),recoveryStartup:Promise.resolve(),filterNewSearchEngines:async e=>e,isCustomReverseEngine:()=>false,
   crypto:{randomUUID:()=> 'task'},safeRotationMetrics:()=>null,saveBatchTask:async t=>{disk=structuredClone(t);},
   JingsouTaskDB:{get:async()=>structuredClone(disk)},mutateBatchTask:async(_id,fn)=>fn(disk),processBatchTask:async()=>{runs++;}};
  const fn=new Function(...Object.keys(env),source.slice(hs,he)+'\n'+source.slice(bs,be)+'\nreturn '+(kind==='image'?'batchSearch':'batchKeywordSearch'))(...Object.values(env));
  const input=kind==='image'?[{dataUrl:'data:image/png;base64,AA==',fileName:'a.png'}]:['oak'];
  let error;try{await fn([{id:'engine',category:kind==='image'?'reverse':'keyword'}],input);}catch(e){error=e;}
  if(['throw','lost','conflict'].includes(mode)){
   A.ok(error);A.equal(disk.status,'paused');A.match(disk.pauseReason,/历史/);A.equal(tabs,0);A.equal(runs,0);
   if(mode==='conflict'){A.equal(writes,0);A.equal(history[0].count,99);}
  }else if(mode==='tab-fail'){
   A.ok(error);A.equal(disk.status,'paused');A.match(disk.pauseReason,/图集/);A.equal(runs,0);A.equal(tabs,1);
  }else{
   A.equal(error,undefined);A.equal(runs,1);A.equal(tabs,1);A.equal(disk.status,'running');
   A.equal(history.length,mode==='disabled'?0:1);if(mode==='disabled')A.equal(writes,0);
  }
 }

 // Ignore object key order only, never array order, values or nested identity.
 const reorder=v=>Array.isArray(v)?v.map(reorder):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().reverse().map(k=>[k,reorder(v[k])])):v;
 for(const mode of ['reordered-keys','changed-value','reordered-array']){
  let disk=[];
  const storage={get:async key=>key==='historyEnabled'?{historyEnabled:true}:{searchHistory:reorder(disk)},
   set:async value=>{disk=structuredClone(value.searchHistory);if(mode==='changed-value')disk[0].engineRuns[0].engineRunId='wrong';if(mode==='reordered-array')disk[0].engines.reverse();}};
  const fn=new Function('chrome','createHistoryThumbnail','JingSouIdentity','mutateSearchHistory',source.slice(hs,he)+';return saveSearchHistory;')(
   {storage:{local:storage}},async()=>'',{searchTaskId:x=>x,engineRunId:(x,y)=>x+y},f=>f());
  if(mode==='reordered-keys')A.equal(await fn('task',[{id:'a'},{id:'b'}],'oak','keyword',{batch:true,batchCreatedAt:100}),true);
  else await A.rejects(()=>fn('task',[{id:'a'},{id:'b'}],'oak','keyword',{batch:true,batchCreatedAt:100}),/BATCH_HISTORY_CREATE_NOT_CONFIRMED/);
 }
 for(const mode of ['matching','other-generation','unbound','legacy','legacy-vs-bound','reordered-keys','changed-value']){
  const task={taskId:'task',createdAt:100,status:'done',results:[{status:'done',images:[{},{}]}],...(['legacy','legacy-vs-bound'].includes(mode)?{}:{batchHistoryVersion:1})};
  const old={id:'task',taskId:'task',batch:true,status:'started',count:0,...(['unbound','legacy'].includes(mode)?{}:{batchCreatedAt:mode==='other-generation'||mode==='legacy-vs-bound'?99:100})};
  let rows=[structuredClone(old)],writes=0;
  const store={get:async()=>({searchHistory:mode==='reordered-keys'?reorder(rows):structuredClone(rows)}),set:async value=>{writes++;rows=structuredClone(value.searchHistory);if(mode==='changed-value')rows[0].count=99;}};
  const fn=new Function('mutateSearchHistory','JingsouTaskDB','chrome',source.slice(start,end)+';return updateBatchSearchHistory;')(f=>f(),{get:async()=>task},{storage:{local:store}});
  if(mode==='changed-value'){await A.rejects(()=>fn('task'),/BATCH_HISTORY_READBACK_FAILED/);continue;}
  const allowed=['matching','legacy','reordered-keys'].includes(mode);
  A.equal(await fn('task'),allowed);A.equal(writes,allowed?1:0);
  if(allowed)A.equal(rows[0].count,2);else A.deepEqual(rows,[old]);
 }
 console.log('PASS batch history state/count inheritance, partial results, deleted history, lost write and save entry wiring');
})().catch(e=>{console.error(e);process.exitCode=1;});
