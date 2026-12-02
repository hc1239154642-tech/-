'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../background.js'),'utf8');
const start=source.indexOf('async function saveSearchHistory('),end=source.indexOf('function removeSearchHistory(',start);
assert.ok(start>=0&&end>start,'history source functions must remain in the background worker');
const definitions=source.slice(start,end);
function runtime(initial={}){
 const data={...initial};const storage={
  async get(keys){if(keys===null)return {...data};if(Array.isArray(keys))return Object.fromEntries(keys.map(k=>[k,data[k]]));return {[keys]:data[keys]};},
  async set(values){Object.assign(data,values);}
 };
 const context={chrome:{storage:{local:storage}},searchHistoryQueue:Promise.resolve(),createHistoryThumbnail:async()=>'',console};
 vm.runInNewContext(definitions+'\nthis.api={saveSearchHistory,updateSearchHistoryReceipt};',context);
 return {api:context.api,data,storage};
}
const targets=[{id:'bookmark-a',title:'站点 A'},{id:'bookmark-b',title:'站点 B'}];
const taskId='11111111-1111-4111-8111-111111111111';
test('bookmark search start receipt records only selected site IDs and query',async()=>{
 const r=runtime({historyEnabled:true});await r.api.saveSearchHistory(taskId,targets,'red house','keyword');
 const row=r.data.searchHistory[0];assert.equal(row.taskId,taskId);assert.equal(row.value,'red house');
 assert.deepEqual(Array.from(row.engines),['bookmark-a','bookmark-b']);assert.equal(row.status,'started');assert.equal(row.count,0);
});
test('history completion receipt updates the existing task and verifies readback',async()=>{
 const r=runtime({historyEnabled:true});await r.api.saveSearchHistory(taskId,targets,'red house','keyword');
 const result=await r.api.updateSearchHistoryReceipt(taskId,'completed',17,taskId);
 assert.equal(result.saved,true);assert.equal(result.status,'completed');assert.equal(result.count,17);
 assert.equal(r.data.searchHistory[0].galleryTaskId,taskId);assert.ok(r.data.searchHistory[0].completedAt>0);
});
test('missing history record is not falsely acknowledged',async()=>{
 const r=runtime();const result=await r.api.completeSearchHistoryReceipt(taskId,'partial',0,null);
 assert.equal(result.saved,false);assert.equal(result.reason,'HISTORY_RECORD_NOT_FOUND');
});
test('invalid completion status, count and IDs are rejected',async()=>{
 const r=runtime();await assert.rejects(()=>r.api.completeSearchHistoryReceipt(taskId,'started',0,null),/搜索历史回执无效/);
 await assert.rejects(()=>r.api.completeSearchHistoryReceipt(taskId,'completed',-1,null),/书签搜索历史回执无效/);
 await assert.rejects(()=>r.api.completeSearchHistoryReceipt('bad','completed',0,null),/书签搜索历史回执无效/);
});
test('concurrent history completions serialize without losing records',async()=>{
 const r=runtime({historyEnabled:true});const id2='22222222-2222-4222-8222-222222222222';
 await r.api.saveSearchHistory(taskId,targets,'one','keyword');await r.api.saveSearchHistory(id2,targets,'two','keyword');
 await Promise.all([r.api.completeSearchHistoryReceipt(taskId,'completed',2,taskId),r.api.completeSearchHistoryReceipt(id2,'partial',1,null)]);
 const rows=r.data.searchHistory;assert.equal(rows.length,2);assert.equal(rows.find(x=>x.taskId===taskId).status,'completed');assert.equal(rows.find(x=>x.taskId===id2).status,'partial');
});
test('history disabled remains disabled and does not fabricate a record',async()=>{
 const r=runtime({historyEnabled:false});await r.api.saveSearchHistory(taskId,targets,'q','keyword');assert.equal(r.data.searchHistory,undefined);
});
test('resuming a batch returns its history receipt to started without a completion timestamp',async()=>{
 const r=runtime({historyEnabled:true});await r.api.saveSearchHistory(taskId,targets,'batch query','image');
 await r.api.updateSearchHistoryReceipt(taskId,'interrupted',3,null);
 await r.api.updateSearchHistoryReceipt(taskId,'started',3,null);
 const row=r.data.searchHistory[0];assert.equal(row.status,'started');assert.equal(row.count,3);assert.equal(Object.hasOwn(row,'completedAt'),false);
});
console.log('M151 bookmark search history receipt tests registered');
