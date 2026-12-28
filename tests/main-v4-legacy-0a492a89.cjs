'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const Queue=require('../persistent-task-queue.js');
const source=fs.readFileSync(require('node:path').join(__dirname,'../background.js'),'utf8');
const start=source.indexOf('async function updateBatchSearchHistory('),end=source.indexOf('async function cleanupExpiredBatchTasks(',start);
assert.ok(start>=0&&end>start,'batch recovery and history helpers must remain in background worker');
const defs=source.slice(start,end);
function helper(task){
 const data={searchHistory:[{id:task.taskId,taskId:task.taskId,batch:true,status:'started',count:0}]};const calls=[];
 const storage={get:async()=>({searchHistory:structuredClone(data.searchHistory)}),set:async values=>{calls.push(values);Object.assign(data,structuredClone(values));}};
 const context={JingsouTaskDB:{async get(){return task;}},chrome:{storage:{local:storage}},mutateSearchHistory:f=>f()};
 vm.runInNewContext(defs+'\nthis.fn=updateBatchSearchHistory;',context);
 return {run:async()=>{assert.equal(await context.fn(task.taskId),true);return data.searchHistory[0];},calls};
}
test('batch history maps running, paused, cancelled, failed and terminal partial states correctly',async()=>{
 const cases=[
  [{taskId:'11111111-1111-4111-8111-111111111111',status:'running',results:[{images:[{},{}]}]},'started',2],
  [{taskId:'11111111-1111-4111-8111-111111111112',status:'paused',results:[{images:[{}]}]},'interrupted',1],
  [{taskId:'11111111-1111-4111-8111-111111111113',status:'cancelled',results:[]},'interrupted',0],
  [{taskId:'11111111-1111-4111-8111-111111111114',status:'failed',results:[]},'failed',0],
  [{taskId:'11111111-1111-4111-8111-111111111115',status:'done',results:[{status:'done',images:[{},{}],engineStatuses:{a:{status:'done'}}}]},'completed',2],
  [{taskId:'11111111-1111-4111-8111-111111111116',status:'done',results:[{status:'done',images:[{}],engineStatuses:{a:{status:'partial'}}}]},'partial',1]
 ];
 for(const [task,status,count] of cases){const h=helper(task);const r=await h.run();assert.equal(r.status,status);assert.equal(r.count,count);assert.equal(h.calls.at(-1).searchHistory[0].status,status);assert.equal(h.calls.at(-1).searchHistory[0].count,count);}
});
test('browser restart pauses uncertain inputs, preserves confirmed images and never auto-replays',async()=>{
 const tasks=[
  {taskId:'11111111-1111-4111-8111-111111111111',status:'running',createdAt:10,results:[
   {status:'done',images:[{url:'https://cdn.example/confirmed.jpg'}],engineStatuses:{a:{status:'done'}}},
   {status:'searching',attempt:'attempt-1',images:[{url:'https://cdn.example/uncertain.jpg'}]},
   {status:'pending',attempt:'attempt-2',images:[]},
   {status:'pending',images:[]}
  ]},
  {taskId:'11111111-1111-4111-8111-111111111112',status:'paused',createdAt:11,results:[{status:'searching',attempt:'attempt-3',images:[]}]},
  {taskId:'11111111-1111-4111-8111-111111111113',status:'done',createdAt:12,results:[{status:'done',images:[{}]}]}
 ];
 const store=new Map(tasks.map(x=>[x.taskId,structuredClone(x)])),history=[];const persisted={searchHistory:tasks.map(t=>({id:t.taskId,taskId:t.taskId,batch:true,status:'started',count:0}))};
 const context={JingsouTaskDB:{async list(){return [...store.values()];},async get(id){return store.get(id)||null;}},activeBatchTasks:new Set(),
  mutateBatchTask:async(id,fn)=>{const row=store.get(id);fn(row);return row;},
  mutateSearchHistory:f=>f(),chrome:{storage:{local:{get:async()=>structuredClone(persisted),set:async values=>{for(const row of values.searchHistory){const old=persisted.searchHistory.find(t=>t.taskId===row.taskId);if(old.status!==row.status)history.push(row.taskId);}Object.assign(persisted,structuredClone(values));}}}},console:{warn(){} }};
 vm.runInNewContext(defs+'\nthis.run=resumePendingBatchTasks;',context);
 await context.run();
 const a=store.get(tasks[0].taskId);
 assert.equal(a.status,'paused');assert.match(a.pauseReason,/浏览器重启/);
 assert.equal(a.results[0].status,'done');assert.equal(a.results[0].images[0].url,'https://cdn.example/confirmed.jpg');
 assert.equal(a.results[1].status,'pending');assert.equal(Object.hasOwn(a.results[1],'attempt'),false);
 assert.equal(a.results[2].status,'pending');assert.equal(Object.hasOwn(a.results[2],'attempt'),false);
 assert.equal(a.results[3].status,'pending');
 const b=store.get(tasks[1].taskId);assert.equal(b.status,'paused');assert.equal(b.results[0].status,'pending');
 assert.deepEqual(history.sort(),tasks.map(t=>t.taskId).sort());
 assert.equal(store.get(tasks[2].taskId).status,'done','terminal tasks are not rewritten during recovery');
});
test('persistent queue recovery marks old worker leases interrupted and stores no URLs or payloads',async()=>{
 const data={};const storage={async get(k){return {[k]:data[k]};},async set(v){Object.assign(data,v);}};
 let tail=Promise.resolve();const locks={request(_k,fn){const p=tail.then(fn);tail=p.catch(()=>{});return p;}};
 const task={taskId:'11111111-1111-4111-8111-111111111111',status:'running',createdAt:100,updatedAt:101,current:1,total:3,
  results:[{status:'done',images:[{url:'https://cdn.example/a.jpg'}]}],sourceImage:'data:image/png;base64,SECRET',query:'private query'};
 const input=Queue.batchInput(task);await Queue.upsert(storage,locks,input,'worker-a',{now:101});
 const before=JSON.stringify(await Queue.list(storage,{now:101}));assert.equal(before.includes('https://'),false);assert.equal(before.includes('data:image'),false);assert.equal(before.includes('private query'),false);
 const recovered=await Queue.recover(storage,locks,'worker-b',{now:102});
 const row=recovered.entries[0];assert.equal(row.status,'interrupted');assert.equal(row.requiresUserAction,true);assert.equal(row.workerId,null);assert.equal(row.lastError,'WORKER_RESTARTED');
});
test('background recovery wires history updates for restart, completion, errors and manual pause/resume',()=>{
 assert.match(source,/await mirrorBatchTaskIndex\(task,options\);\s*try\{await updateBatchSearchHistory\(task.taskId\)/);
 assert.match(source,/try\{await updateBatchSearchHistory\(task.taskId\);\}/);
 assert.match(source,/task\.updatedAt=Date\.now\(\);await saveBatchTask\(task,\{explicitBatchRetry\}\)/);
});
console.log('M151 batch recovery and history receipt tests registered');
