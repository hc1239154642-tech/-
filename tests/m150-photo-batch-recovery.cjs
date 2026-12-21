'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),Q=require('../persistent-task-queue.js');
const source=fs.readFileSync('gallery.js','utf8'),html=fs.readFileSync('gallery.html','utf8');
new vm.Script(source);
const start=source.indexOf("const photoVerifyWorkerId=");
const end=source.indexOf("async function verifyHighResolutionSelection(",start);
A.ok(start>=0&&end>start,'production photo queue functions must remain extractable');
A.ok(source.includes("navigator.locks.request('jingsou:photo-verification:'+taskId"));
A.ok(source.includes("startPhotoBatchQueue(taskId,createdAt,snapshots.length)"));
for(const state of ["'running'","'paused'","'interrupted'","'done'","'failed'"])A.ok(source.includes("photoBatchQueueUpsert(taskId,createdAt,batchQueueId,"+state));
A.ok(html.indexOf('persistent-task-queue.js')<html.indexOf('gallery.js'));
A.ok(source.includes("batch:photo-verify:"));
let n=0;const pass=name=>console.log('PASS',++n,name);
function makeContext(storage,locks){
 const Queue={
  list:(...args)=>Q.list(...args),
  upsert:(s,l,input,workerId,options)=>Q.upsert(s,l,JSON.parse(JSON.stringify(input)),workerId,options),
  recoverOwner:(...args)=>Q.recoverOwner(...args)
 };
 const context={Date,crypto:{randomUUID:()=> '11111111-1111-4111-8111-111111111111'},
  navigator:{locks},chrome:{storage:{local:storage}},JingSouPersistentTaskQueue:Queue,console};
 context.globalThis=context;
 vm.runInNewContext(source.slice(start,end),context);
 return context;
}
(async()=>{
 const data={},dropWrites={value:false};
 const storage={get:async key=>({[key]:data[key]}),set:async value=>{if(!dropWrites.value)Object.assign(data,JSON.parse(JSON.stringify(value)));}};
 const locks={request:async(_key,fnOrOptions,maybeFn)=>{const fn=typeof fnOrOptions==='function'?fnOrOptions:maybeFn;if(typeof fn!=='function')throw Error('LOCK_CALLBACK_REQUIRED');return fn({});}};
 const ctx=makeContext(storage,locks),now=Date.now(),task='task-uuid-1',other='task-uuid-2',createdAt=now-100;
 const running={id:'batch:photo-verify:'+task+':stale',kind:'batch',ownerId:task,status:'running',createdAt,updatedAt:createdAt,progress:{completed:30,total:60},checkpoint:30,requiresUserAction:false,lastError:''};
 const paused={id:'batch:photo-verify:'+task+':paused',kind:'batch',ownerId:task,status:'paused',createdAt,updatedAt:createdAt+1,progress:{completed:12,total:60},checkpoint:12,requiresUserAction:true,lastError:'USER_STOPPED'};
 const unrelated={id:'batch:photo-verify:'+other+':active',kind:'batch',ownerId:other,status:'running',createdAt,updatedAt:createdAt,progress:{completed:4,total:10},checkpoint:4,requiresUserAction:false,lastError:''};
 const sameTaskOtherBatch={id:'batch:download:'+task+':active',kind:'batch',ownerId:task,status:'running',createdAt,updatedAt:createdAt,progress:{completed:2,total:10},checkpoint:2,requiresUserAction:false,lastError:''};
 await Q.upsert(storage,locks,running,'gallery-tab:old',{now});
 await Q.upsert(storage,locks,paused,null,{now:now+1});
 await Q.upsert(storage,locks,unrelated,'gallery-tab:other',{now:now+2});
 await Q.upsert(storage,locks,sameTaskOtherBatch,'download-worker:other',{now:now+3});
 const batchId=await ctx.startPhotoBatchQueue(task,createdAt,60);
 let rows=(await Q.list(storage)).entries;
 const stale=rows.find(x=>x.id===running.id),held=rows.find(x=>x.id===paused.id),otherTask=rows.find(x=>x.id===unrelated.id),otherBatch=rows.find(x=>x.id===sameTaskOtherBatch.id),fresh=rows.find(x=>x.id===batchId);
 A.equal(stale.status,'interrupted');A.equal(stale.checkpoint,30);A.equal(stale.progress.completed,30);A.equal(stale.requiresUserAction,true);pass('real gallery startup converts only the same-task stale worker into an interrupted checkpoint');
 A.equal(held.status,'paused');A.equal(held.checkpoint,12);A.equal(otherTask.status,'running');A.equal(otherBatch.status,'running');pass('paused history, other tasks and other batch types remain isolated');
 A.ok(fresh);A.equal(fresh.status,'running');A.equal(fresh.checkpoint,0);A.equal(fresh.progress.completed,0);A.equal(fresh.progress.total,60);A.ok(fresh.workerId.startsWith('gallery-tab:'));pass('real gallery startup creates a fresh leased attempt without claiming old progress as completed');
 await ctx.photoBatchQueueUpsert(task,createdAt,batchId,'paused',12,60,12,'USER_STOPPED');
 rows=(await Q.list(storage)).entries;let current=rows.find(x=>x.id===batchId);
 A.equal(current.status,'paused');A.equal(current.checkpoint,12);A.equal(current.workerId,null);A.equal(current.requiresUserAction,true);pass('real gallery pause persists checkpoint and releases worker lease');
 await ctx.photoBatchQueueUpsert(task,createdAt,batchId,'running',12,60,12,'');
 rows=(await Q.list(storage)).entries;current=rows.find(x=>x.id===batchId);
 A.equal(current.status,'running');A.equal(current.checkpoint,12);A.equal(current.progress.completed,12);A.ok(current.workerId);pass('explicit continuation reuses the same attempt checkpoint only when called with its exact batch identity');
 await ctx.photoBatchQueueUpsert(task,createdAt,batchId,'done',60,60,60,'');
 rows=(await Q.list(storage)).entries;current=rows.find(x=>x.id===batchId);
 A.equal(current.status,'done');A.equal(current.checkpoint,60);A.equal(current.progress.completed,60);A.equal(current.workerId,null);pass('real gallery completion is terminal and releases the lease');
 A.equal(JSON.stringify(rows).includes('https://'),false);A.equal(JSON.stringify(rows).includes('data:image/'),false);pass('persistent queue contains no source URLs or image payloads');
 dropWrites.value=true;
 await A.rejects(()=>ctx.startPhotoBatchQueue('task-uuid-3',createdAt,5),/PERSISTENT_QUEUE_READBACK_FAILED/);
 dropWrites.value=false;
 rows=(await Q.list(storage)).entries;
 A.equal(rows.some(x=>x.ownerId==='task-uuid-3'),false);pass('storage write/readback failure rejects startup and creates no false running receipt');
 console.log('M150 production photo batch queue integration: '+n+'/'+n+' PASS');
})().catch(e=>{console.error(e);process.exitCode=1});
