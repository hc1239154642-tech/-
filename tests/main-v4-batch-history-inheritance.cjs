'use strict';
const A=require('node:assert/strict'),fs=require('node:fs');
const source=fs.readFileSync('background.js','utf8');
const start=source.indexOf('async function updateBatchSearchHistory('),end=source.indexOf('async function saveBatchTask(',start);
A.ok(start>=0&&end>start);
async function run(status,results,{missing=false,lost=false}={}){
 let history=missing?[]:[{id:'task',taskId:'task',batch:true,status:'started',count:0}];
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
 console.log('PASS batch history state/count inheritance, partial results, deleted history, lost write and save entry wiring');
})().catch(e=>{console.error(e);process.exitCode=1;});
