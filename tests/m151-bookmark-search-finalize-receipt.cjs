'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const hub=fs.readFileSync(require('node:path').join(__dirname,'../resource/hub.js'),'utf8');
const start=hub.indexOf('async function finalizeBookmarkSearchTask('),end=hub.indexOf('// Local, bounded observations.',start);
assert.ok(start>=0&&end>start,'bookmark gallery/history finalizer must remain extractable');
const source=hub.slice(start,end);
async function runFinalize({complete,historySaved=true,receiptSaved=true,historyStatus=historySaved?'started':'disabled'}){
 const task={taskId:'11111111-1111-4111-8111-111111111111',status:'opened',query:'red pavilion',createdAt:100,
  historySaved,historyStatus,targets:[{id:'site-a',title:'Site A'}]};
 let written=null,sent=null,persisted=0;
 const context={
  readBookmarkSearchTask:async()=>task,
  writeBookmarkSearchTask:async next=>{written=next;return next;},
  JingSouBookmarkGalleryBridge:{
   build:async()=>({task:{taskId:task.taskId},complete,resourceCount:2,missing:complete?[]:['site-a'],uncollectedFallback:[],galleryImages:2}),
   persist:async(_storage,_locks,built)=>{persisted++;return {saved:true,task:{...built,images:[{},{}]}};}
  },
  chrome:{storage:{local:{get:async key=>({[key]:undefined})}},
   tabs:{query:async()=>[],create:async()=>({id:9})},
   runtime:{getURL:path=>'chrome-extension://test/'+path,sendMessage:async message=>{sent=message;return {saved:receiptSaved};}}},
  navigator:{locks:{}}
 };
 vm.runInNewContext(source+'\nthis.run=finalizeBookmarkSearchTask;',context);
 const result=await context.run({query:task.query,plan:[{id:'site-a'}]},{batches:[{siteId:'site-a',items:[{}]}]});
 return {result,written,sent,persisted};
}
test('a saved partial history receipt remains partial on the task and history status',async()=>{
 const r=await runFinalize({complete:false,historySaved:true,receiptSaved:true});
 assert.equal(r.sent.status,'partial');assert.equal(r.written.status,'partial');
 assert.equal(r.written.historyStatus,'partial');assert.match(r.result,/尚未全部闭环/);
});
test('a completed history receipt is only completed after gallery save and gallery open',async()=>{
 const r=await runFinalize({complete:true,historySaved:true,receiptSaved:true});
 assert.equal(r.sent.status,'completed');assert.equal(r.written.status,'completed');
 assert.equal(r.written.historyStatus,'completed');assert.match(r.result,/全部回读通过/);
});
test('a missing history acknowledgement leaves the task pending and never reports completion',async()=>{
 const r=await runFinalize({complete:true,historySaved:true,receiptSaved:false});
 assert.equal(r.sent.status,'completed');assert.equal(r.written.status,'partial');
 assert.equal(r.written.historyStatus,'pending');assert.match(r.result,/尚未全部闭环/);
});
test('a failed history-start receipt blocks completion even when collection and gallery succeed',async()=>{
 const r=await runFinalize({complete:true,historySaved:false,historyStatus:'failed',receiptSaved:false});
 assert.equal(r.sent,null);assert.equal(r.written.historyStatus,'failed');
 assert.equal(r.written.status,'partial');assert.match(r.result,/尚未全部闭环/);
});
test('an unconfirmed history-start receipt is not treated as disabled history',async()=>{
 const r=await runFinalize({complete:true,historySaved:false,historyStatus:'pending',receiptSaved:false});
 assert.equal(r.sent,null);assert.equal(r.written.historyStatus,'pending');
 assert.equal(r.written.status,'partial');assert.match(r.result,/尚未全部闭环/);
});
test('a task without history persistence does not invent a history receipt',async()=>{
 const r=await runFinalize({complete:true,historySaved:false,receiptSaved:false});
 assert.equal(r.sent,null);assert.equal(r.written.historyStatus,'disabled');
 assert.equal(r.written.status,'completed');
});
console.log('M151 bookmark search finalization receipt tests registered');
