'use strict';
const A=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('background.js','utf8');
const start=source.indexOf('async function updateBookmarkSearchHistory(');
const end=source.indexOf('\n\nasync function updateBookmarkCollectionHistory',start);
A.ok(start>=0&&end>start,'bookmark search history updater must exist');
const identity=require('../resource/identity.js');
const task='m153-search-task-000000000001';
const id=site=>identity.bookmarkTargetRunId(task,site);
const record={id:task,taskId:task,searchTaskId:task,bookmarkSearch:true,status:'started',count:0,openedCount:0,bookmarkTargets:[
 {bookmarkId:'site-a',targetRunId:id('site-a'),searchMode:'native',status:'queued',errorCode:''},
 {bookmarkId:'site-b',targetRunId:id('site-b'),searchMode:'google-site',status:'queued',errorCode:''}
]};
function fixture(options={}){
 let writes=0,queue=Promise.resolve();const store={searchHistory:[JSON.parse(JSON.stringify(record))]};
 const ctx={JingSouIdentity:identity,chrome:{storage:{local:{
  get:async key=>{
   if(options.corruptReadback&&writes>0)return {[key]:[]};
   const value=structuredClone(store[key]);
   if(writes>0&&options.reorderFields){
    const reorder=v=>v&&typeof v==='object'?(Array.isArray(v)?v.map(reorder):Object.fromEntries(Object.entries(v).reverse().map(([k,x])=>[k,reorder(x)]))):v;
    return {[key]:reorder(value)};
   }
   if(writes>0&&options.reorderTargets)value[0].bookmarkTargets.reverse();
   if(writes>0&&options.changedCount)value[0].count=99;
   return {[key]:value};
  },
  set:async value=>{writes++;Object.assign(store,value);}
 }}},mutateSearchHistory:fn=>{queue=queue.catch(()=>{}).then(fn);return queue;}};
 vm.createContext(ctx);vm.runInContext(source.slice(start,end)+';globalThis.updateBookmarkSearchHistory=updateBookmarkSearchHistory;',ctx);
 return {call:(...args)=>ctx.updateBookmarkSearchHistory(...args),store,get writes(){return writes;}};
}
const complete=[
 {id:'site-a',targetRunId:id('site-a'),searchMode:'native',status:'completed',errorCode:''},
 {id:'site-b',targetRunId:id('site-b'),searchMode:'google-site',status:'opened',errorCode:''}
];
(async()=>{
 let f=fixture();
 A.equal(await f.call(task,'partial',complete),true);
 let saved=f.store.searchHistory[0];
 A.equal(saved.status,'partial');A.equal(saved.count,1);A.equal(saved.openedCount,1);
 A.equal(saved.bookmarkTargets[0].status,'completed');
 A.equal(saved.bookmarkTargets[1].status,'opened');
 A.equal(await f.call(task,'completed',complete),false,'aggregate status must agree with target outcomes');
 A.equal(f.writes,1,'mismatched aggregate status must not add a write after initial commit');
 f=fixture();
 A.equal(await f.call(task,'opened',[
  {...complete[0],status:'opened'},complete[1]
 ]),false,'native targets cannot be downgraded to opened tabs');
 A.equal(f.writes,0);
 f=fixture();
 A.equal(await f.call(task,'completed',[
  complete[0],{...complete[1],status:'completed'}
 ]),false,'Google-site fallback cannot claim a verified native search');
 A.equal(f.writes,0);
 f=fixture();
 A.equal(await f.call(task,'partial',[
  complete[0],{...complete[1],searchMode:'native'}
 ]),false,'receipt mode must match the immutable registered target mode');
 A.equal(f.writes,0);
 console.log('PASS aggregate status and native/fallback target modes are enforced before write');
 console.log('PASS search dispatch status is bound to registered task targets');
 f=fixture();
 A.equal(await f.call(task,'partial',complete),true,'first valid receipt commits');
 A.equal(await f.call(task,'partial',complete),true,'exact duplicate dispatch receipt is idempotent');
 A.equal(f.writes,1);
 f.store.searchHistory[0].count=99;
 f.store.searchHistory[0].openedCount=88;
 f.store.searchHistory[0].completedAt=undefined;
 A.equal(await f.call(task,'partial',complete),true,'identical target receipt must repair stale derived search summary fields');
 A.equal(f.store.searchHistory[0].count,1);
 A.equal(f.store.searchHistory[0].openedCount,1);
 A.ok(Number.isSafeInteger(f.store.searchHistory[0].completedAt));
 A.equal(f.writes,2);
 const repairedWrites=f.writes;
 A.equal(await f.call(task,'partial',complete),true);
 A.equal(f.writes,repairedWrites,'repaired receipt must become write-free on exact replay');
 f=fixture();
 f.store.searchHistory[0].searchTaskId='another-task';
 A.equal(await f.call(task,'partial',complete),false,'history row searchTaskId must match the addressed task');
 A.equal(f.writes,0);
 f=fixture();
 A.equal(await f.call(task,'partial',complete),true);
 A.equal(await f.call(task,'partial',[
  {...complete[0],status:'failed',errorCode:'TARGET_FAILED'},complete[1]
 ]),false,'stale conflicting dispatch receipt cannot downgrade completed target');
 A.equal(f.writes,1);
 console.log('PASS duplicate search receipt is idempotent and stale receipt cannot overwrite terminal status');
 // Legacy finalization must not acknowledge corrupt task identity or a
 // changed receipt. Field order alone is not a storage mutation.
 for(const bad of ['foreign-task',undefined]){
  f=fixture();f.store.searchHistory[0].taskId=bad;
  A.equal(await f.call(task,'partial',complete),false);A.equal(f.writes,0);
 }
 f=fixture({reorderFields:true});
 A.equal(await f.call(task,'partial',complete),true);A.equal(f.writes,1);
 A.equal(await f.call(task,'partial',complete),true);A.equal(f.writes,1);
 for(const change of [{reorderTargets:true},{changedCount:true}]){
  f=fixture(change);A.equal(await f.call(task,'partial',complete),false);A.equal(f.writes,1);
 }
 console.log('PASS three-way task identity and canonical readback preserve ordered target receipts');

 f=fixture();
 A.equal(await f.call(task,'completed',[
  ...complete,{id:'ghost',targetRunId:id('ghost'),status:'completed',errorCode:''}
 ]),false);A.equal(f.writes,0);
 console.log('PASS unknown search target rejected');
 f=fixture();
 A.equal(await f.call(task,'completed',[complete[0],complete[0]]),false);A.equal(f.writes,0);
 console.log('PASS duplicate search target row rejected');
 f=fixture();
 A.equal(await f.call(task,'completed',[complete[0]]),false);A.equal(f.writes,0);
 console.log('PASS incomplete search target receipt rejected');
 f=fixture();
 A.equal(await f.call(task,'failed',[
  {id:'site-a',targetRunId:id('site-a'),searchMode:'native',status:'failed',errorCode:'PLAN_STALE'},
  complete[1]
 ]),false);A.equal(f.writes,0);
 console.log('PASS mismatched target error code rejected');
 f=fixture();
 const conflicting=[
  {id:'site-a',targetRunId:id('site-a'),searchMode:'native',status:'failed',errorCode:'TARGET_FAILED'},
  {id:'site-b',targetRunId:id('site-b'),searchMode:'google-site',status:'opened',errorCode:''}
 ];
 const concurrent=await Promise.all([
  f.call(task,'partial',complete),
  f.call(task,'partial',conflicting)
 ]);
 A.equal(concurrent.filter(Boolean).length,1);
 A.equal(f.writes,1);
 console.log('PASS concurrent conflicting search receipts serialize with one winner');
 f=fixture({corruptReadback:true});
 A.equal(await f.call(task,'partial',complete),false);
 A.equal(f.writes,1);
 console.log('PASS search history writeback mismatch is not acknowledged');
})().catch(e=>{console.error(e);process.exitCode=1;});

// Durable preview link history shares the existing worker-owned searchHistory
// transaction queue and never writes a native collection result.
(async()=>{
 const D=require('../resource/bookmark-dispatch.js'),task='m153-preview-task-000000000001',tid=identity.bookmarkTargetRunId(task,'site-b');
 const row={id:task,taskId:task,searchTaskId:task,bookmarkSearch:true,value:'landscape',status:'opened',completedAt:1234,bookmarkTargets:[{bookmarkId:'site-b',targetRunId:tid,title:'Site B',searchMode:'google-site',status:'opened',sourceOrigin:'https://site-b.example'}]};
 const preview=[{id:'site-b',targetRunId:tid,sourceOrigin:'https://site-b.example',items:[{url:'https://site-b.example/a.pdf',title:'A'}]}];
 const start=source.indexOf('async function updateBookmarkSearchPreview('),end=source.indexOf('\nasync function updateBookmarkCollectionHistory(',start);A.ok(start>=0&&end>start);
 function build(enabled=true,corrupt=false){let writes=0,queue=Promise.resolve();const store={searchHistory:[structuredClone(row)],historyEnabled:enabled};const chrome={storage:{local:{get:async keys=>Array.isArray(keys)?structuredClone(store):{[keys]:corrupt&&writes?[]:structuredClone(store[keys])},set:async o=>{writes++;Object.assign(store,structuredClone(o))}}}};const fn=new Function('chrome','ResourceBookmarkDispatch','mutateSearchHistory',source.slice(start,end)+'\nreturn updateBookmarkSearchPreview;')(chrome,D,f=>{queue=queue.catch(()=>{}).then(f);return queue});return {store,fn,writes:()=>writes};}
 let f=build();A.equal(await f.fn(task,preview),true);A.equal(f.store.searchHistory[0].bookmarkPreview.targets[0].items[0].metadata.format,'PDF');A.equal(await f.fn(task,preview),true);A.equal(f.writes(),1);
 A.equal(await f.fn(task,[{...preview[0],items:[{url:'https://site-b.example/other',title:'Changed'}]}]),false);A.equal(f.writes(),1);
 f=build(false);A.equal(await f.fn(task,preview),false);A.equal(f.writes(),0);
 f=build();A.equal(await f.fn(task,[{...preview[0],items:[{url:'https://foreign.example/a',title:'bad'}]}]),false);A.equal(f.writes(),0);
 f=build(true,true);A.equal(await f.fn(task,preview),false);A.equal(f.writes(),1);
 f=build();f.store.searchHistory[0].bookmarkPreviewRemoved=true;A.equal(await f.fn(task,preview),false);A.equal(f.writes(),0);
 console.log('PASS preview history exact idempotency, permission setting, foreign link, conflict, deletion tombstone and failed readback');
})().catch(e=>{console.error(e);process.exitCode=1});
