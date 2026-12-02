'use strict';
const A=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('background.js','utf8');
const start=source.indexOf('async function updateBookmarkCollectionHistory(');
const end=source.indexOf('\nfunction removeSearchHistory',start);
A.ok(start>=0&&end>start,'collection history updater must exist');
const id=(task,site)=>require('../resource/identity.js').bookmarkTargetRunId(task,site);
const task='m153-search-task-000000000001';
const record={taskId:task,bookmarkSearch:true,status:'completed',count:2,openedCount:0,bookmarkTargets:[
 {bookmarkId:'site-a',targetRunId:id(task,'site-a'),status:'completed',collectionStatus:undefined},
 {bookmarkId:'site-b',targetRunId:id(task,'site-b'),status:'failed',collectionStatus:undefined}
]};
function fixture(){
 let writes=0;const store={searchHistory:[JSON.parse(JSON.stringify(record))]};
 const ctx={JingSouIdentity:{bookmarkTargetRunId:id},chrome:{storage:{local:{
  get:async key=>({[key]:store[key]}),
  set:async value=>{writes++;Object.assign(store,value);}
 }}},mutateSearchHistory:fn=>fn()};
 vm.createContext(ctx);vm.runInContext(source.slice(start,end)+';globalThis.updateBookmarkCollectionHistory=updateBookmarkCollectionHistory;',ctx);
 return {call:(...args)=>ctx.updateBookmarkCollectionHistory(...args),store,get writes(){return writes;}};
}
(async()=>{
 let f=fixture();
 A.equal(await f.call(task,[
  {id:'site-a',targetRunId:id(task,'site-a'),collectionStatus:'collected',itemCount:12},
  {id:'site-b',targetRunId:id(task,'site-b'),collectionStatus:'failed',itemCount:0}
 ]),true);
 let saved=f.store.searchHistory[0];
 A.equal(saved.status,'completed','search verification status must remain separate');
 A.equal(saved.collectionStatus,'partial');
 A.equal(saved.collectedCount,12);
 A.equal(saved.collectionSucceededTargets,1);
 A.equal(saved.collectionFailedTargets,1);
 A.equal(saved.bookmarkTargets[0].status,'completed');
 A.equal(saved.bookmarkTargets[0].collectionStatus,'collected');
 A.equal(saved.bookmarkTargets[1].status,'failed');
 A.equal(saved.bookmarkTargets[1].collectionStatus,'failed');
 console.log('PASS collection facts are written independently without overwriting search verification');
 f=fixture();
 A.equal(await f.call(task,[{id:'site-a',targetRunId:'forged',collectionStatus:'collected',itemCount:3}]),false);
 A.equal(f.writes,0);console.log('PASS forged targetRunId rejected without storage mutation');
 f=fixture();
 A.equal(await f.call(task,[
  {id:'site-a',targetRunId:id(task,'site-a'),collectionStatus:'collected',itemCount:3},
  {id:'site-a',targetRunId:id(task,'site-a'),collectionStatus:'collected',itemCount:3}
 ]),false);
 A.equal(f.writes,0);console.log('PASS duplicate target rows rejected');
 f=fixture();
 A.equal(await f.call(task,[{id:'site-a',targetRunId:id(task,'site-a'),collectionStatus:'collected',itemCount:0}]),false);
 A.equal(f.writes,0);console.log('PASS collected with zero items rejected');
 f=fixture();
 A.equal(await f.call(task,[{id:'site-a',targetRunId:id(task,'site-a'),collectionStatus:'collected',itemCount:3}]),true);
 A.equal(f.store.searchHistory[0].collectionStatus,'partial','subset success must not claim whole task collected');
 A.equal(f.store.searchHistory[0].collectionAttemptedTargets,1);
 console.log('PASS subset collection remains partial until all search targets are accounted for');
 f=fixture();
 A.equal(await f.call(task,[{id:'ghost-site',targetRunId:id(task,'ghost-site'),collectionStatus:'collected',itemCount:3}]),false);
 A.equal(f.writes,0);console.log('PASS correctly formed but unregistered bookmark target rejected');
 f=fixture();
 A.equal(await f.call(task,[
  {id:'site-a',targetRunId:id(task,'site-a'),collectionStatus:'collected',itemCount:3},
  {id:'ghost-site',targetRunId:id(task,'ghost-site'),collectionStatus:'collected',itemCount:4}
 ]),false);
 A.equal(f.writes,0);A.equal(f.store.searchHistory[0].collectionStatus,undefined);
 console.log('PASS mixed valid and unknown target rows reject atomically without partial history mutation');
 f=fixture();
 A.equal(await f.call('unknown-task',[{id:'site-a',targetRunId:id(task,'site-a'),collectionStatus:'collected',itemCount:3}]),false);
 A.equal(f.writes,0);console.log('PASS unknown search task cannot receive collection facts');
 const hub=fs.readFileSync('resource/hub.js','utf8');
 A.match(hub,/type:'bookmarkSearchCollectionUpdate',searchTaskId:checkpoint\.searchTaskId/);
 A.match(hub,/collectionHistorySaved===false\?\(successes\?/);
 A.ok(hub.indexOf('await save();collection=next;')<hub.indexOf("type:'bookmarkSearchCollectionUpdate'"),'collection history must update after durable ResourceCatalog commit');
 const bg=source;
 A.match(bg,/bookmarkSearchCollectionUpdate/);
 A.match(bg,/_sender\.url\?\.split\('\?'\)\[0\]!==chrome\.runtime\.getURL\('resource\/hub\.html'\)/);
 console.log('PASS Resource Hub emits collection facts after durable commit and background accepts only Resource Hub sender');
})().catch(e=>{console.error(e);process.exitCode=1;});
