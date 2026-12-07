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
const record={id:task,taskId:task,searchTaskId:task,bookmarkSearch:true,status:'completed',count:2,openedCount:0,bookmarkTargets:[
 {bookmarkId:'site-a',targetRunId:id(task,'site-a'),searchMode:'native',status:'completed',collectionStatus:undefined},
 {bookmarkId:'site-b',targetRunId:id(task,'site-b'),searchMode:'native',status:'completed',collectionStatus:undefined}
]};
function fixture(options={}){
 let writes=0,queue=Promise.resolve();const store={searchHistory:[JSON.parse(JSON.stringify(record))]};
 const ctx={JingSouIdentity:{bookmarkTargetRunId:id},chrome:{storage:{local:{
  get:async key=>options.corruptReadback&&writes>0?{[key]:[]}:{[key]:store[key]},
  set:async value=>{writes++;Object.assign(store,value);}
 }}},mutateSearchHistory:fn=>{queue=queue.catch(()=>{}).then(fn);return queue;}};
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
 A.equal(saved.bookmarkTargets[1].status,'completed','collection failure must not overwrite native search verification');
 A.equal(saved.bookmarkTargets[1].collectionStatus,'failed');
 f.store.searchHistory[0].collectedCount=999;
 A.equal(await f.call(task,[
  {id:'site-a',targetRunId:id(task,'site-a'),collectionStatus:'collected',itemCount:12},
  {id:'site-b',targetRunId:id(task,'site-b'),collectionStatus:'failed',itemCount:0}
 ]),true,'identical target receipts must repair stale derived collection summary fields');
 A.equal(f.store.searchHistory[0].collectedCount,12);
 const repairedWrites=f.writes;
 A.equal(await f.call(task,[
  {id:'site-a',targetRunId:id(task,'site-a'),collectionStatus:'collected',itemCount:12},
  {id:'site-b',targetRunId:id(task,'site-b'),collectionStatus:'failed',itemCount:0}
 ]),true);
 A.equal(f.writes,repairedWrites,'repaired collection summary must become write-free on exact replay');
 A.equal(await f.call('another-task',[{id:'site-a',targetRunId:id(task,'site-a'),collectionStatus:'collected',itemCount:12}]),false);
 A.equal(f.writes,repairedWrites,'mismatched task identity must not mutate history');
 A.equal(await f.call(task,[{id:'site-b',targetRunId:id(task,'site-b'),collectionStatus:'collected',itemCount:4}]),true,'retrying the failed site must upgrade its durable receipt');
 saved=f.store.searchHistory[0];
 A.equal(saved.collectionStatus,'collected','aggregate status must be recomputed after failed target recovery');
 A.equal(saved.collectedCount,16);
 A.equal(saved.collectionSucceededTargets,2);
 A.equal(saved.collectionFailedTargets,0);
 console.log('PASS collection facts are written independently and aggregate status recovers after retry');
 f=fixture();
 A.equal(await f.call(task,[{id:'site-a',targetRunId:id(task,'site-a'),collectionStatus:'failed',itemCount:0}]),true);
 A.equal(await f.call(task,[{id:'site-a',targetRunId:id(task,'site-a'),collectionStatus:'empty',itemCount:0}]),true,'a confirmed empty result may resolve a prior failed attempt');
 A.equal(f.store.searchHistory[0].bookmarkTargets[0].collectionStatus,'empty');
 A.equal(await f.call(task,[{id:'site-a',targetRunId:id(task,'site-a'),collectionStatus:'collected',itemCount:1}]),false,'terminal empty receipt cannot be silently replaced');
 console.log('PASS failed receipt can resolve to empty, and empty is terminal');
 f=fixture();
 f.store.searchHistory[0].bookmarkTargets[0].status='opened';
 A.equal(await f.call(task,[{id:'site-a',targetRunId:id(task,'site-a'),collectionStatus:'collected',itemCount:3}]),false,'opened Google-site tabs have no verified search receipt and cannot be marked collected');
 A.equal(f.writes,0);
 f=fixture();
 f.store.searchHistory[0].bookmarkTargets[0].status='failed';
 A.equal(await f.call(task,[{id:'site-a',targetRunId:id(task,'site-a'),collectionStatus:'collected',itemCount:3}]),false,'failed search targets cannot receive collection facts');
 A.equal(f.writes,0);
 f=fixture();
 f.store.searchHistory[0].bookmarkTargets[0].searchMode='google-site';
 A.equal(await f.call(task,[{id:'site-a',targetRunId:id(task,'site-a'),collectionStatus:'collected',itemCount:3}]),false,'Google-site fallback target is never eligible for native result collection');
 A.equal(f.writes,0);
 f=fixture();
 f.store.searchHistory[0].status='started';
 A.equal(await f.call(task,[{id:'site-a',targetRunId:id(task,'site-a'),collectionStatus:'collected',itemCount:3}]),false,'collection cannot precede the durable terminal search receipt');
 A.equal(f.writes,0);
 console.log('PASS collection receipt requires terminal search state and native target mode');
 console.log('PASS collection facts require a completed native search receipt, not merely a known target identity');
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
 const receipt=[{id:'site-a',targetRunId:id(task,'site-a'),collectionStatus:'collected',itemCount:7}];
 A.equal(await f.call(task,receipt),true);
 A.equal(f.writes,1);
 A.equal(await f.call(task,receipt),true,'exact replay must be idempotent');
 A.equal(f.writes,1,'idempotent replay must not rewrite history');
 A.equal(await f.call(task,[{id:'site-a',targetRunId:id(task,'site-a'),collectionStatus:'failed',itemCount:0}]),false,'conflicting stale receipt must not overwrite committed collection');
 A.equal(f.writes,1);
 A.equal(f.store.searchHistory[0].bookmarkTargets[0].collectionStatus,'collected');
 console.log('PASS collection receipt replay is idempotent and conflicting stale receipt cannot overwrite it');
 f=fixture();
 const concurrent=await Promise.all([
  f.call(task,[{id:'site-a',targetRunId:id(task,'site-a'),collectionStatus:'collected',itemCount:5}]),
  f.call(task,[{id:'site-a',targetRunId:id(task,'site-a'),collectionStatus:'failed',itemCount:0}])
 ]);
 A.equal(concurrent.filter(Boolean).length,1,'serialized concurrent conflicting receipts must have one winner');
 A.equal(f.writes,1);
 console.log('PASS concurrent conflicting receipts serialize without last-write-wins overwrite');
 f=fixture({corruptReadback:true});
 A.equal(await f.call(task,[{id:'site-a',targetRunId:id(task,'site-a'),collectionStatus:'collected',itemCount:4}]),false,'readback mismatch must not report success');
 A.equal(f.writes,1);
 console.log('PASS storage readback mismatch is reported as unconfirmed');
 f=fixture();
 A.equal(await f.call(task,[{id:'site-a',targetRunId:id(task,'site-a'),collectionStatus:'collected',itemCount:3}]),true);
 A.equal(f.store.searchHistory[0].collectionStatus,'partial','subset success must not claim whole task collected');
 A.equal(f.store.searchHistory[0].collectionAttemptedTargets,1);
 console.log('PASS subset collection remains partial until all search targets are accounted for');
 f=fixture();
 A.equal(await f.call(task,[{id:'site-a',targetRunId:id(task,'site-a'),collectionStatus:'failed',itemCount:0}]),true);
 A.equal(f.store.searchHistory[0].bookmarkTargets[0].collectionStatus,'failed');
 A.equal(await f.call(task,[{id:'site-a',targetRunId:id(task,'site-a'),collectionStatus:'collected',itemCount:6}]),true,'a valid retry may upgrade failed to collected');
 A.equal(f.store.searchHistory[0].bookmarkTargets[0].collectionStatus,'collected');
 A.equal(f.store.searchHistory[0].collectedCount,6);
 A.equal(await f.call(task,[{id:'site-a',targetRunId:id(task,'site-a'),collectionStatus:'failed',itemCount:0}]),false,'a late failed receipt must not downgrade collected');
 A.equal(f.store.searchHistory[0].bookmarkTargets[0].collectionStatus,'collected');
 console.log('PASS failed collection can recover on retry, while late failure cannot downgrade durable success');
 f=fixture();
 f.store.searchHistory[0].bookmarkTargets[0].collectionStatus='failed';
 delete f.store.searchHistory[0].bookmarkTargets[0].collectedCount;
 const beforeLegacyReplay=f.writes;
 A.equal(await f.call(task,[{id:'site-a',targetRunId:id(task,'site-a'),collectionStatus:'failed',itemCount:0}]),true,'legacy failed receipt without collectedCount must remain idempotent');
 A.equal(f.writes,beforeLegacyReplay+1,'legacy receipt must repair missing derived summary once');
 A.equal(await f.call(task,[{id:'site-a',targetRunId:id(task,'site-a'),collectionStatus:'failed',itemCount:0}]),true);
 A.equal(f.writes,beforeLegacyReplay+1,'repaired legacy receipt must not rewrite history again');
 console.log('PASS legacy failed receipt without count remains idempotent');
 f=fixture();
 A.equal(await f.call(task,[{id:'site-a',targetRunId:id(task,'site-a'),collectionStatus:'failed',itemCount:0}]),true);
 const before=f.writes;
 A.equal(await f.call(task,[{id:'site-a',targetRunId:id(task,'site-a'),collectionStatus:'failed',itemCount:0}]),true,'identical failed receipt replay must be idempotent');
 A.equal(f.writes,before);
 console.log('PASS identical failed receipt replay is idempotent');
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
 A.match(hub,/type:'bookmarkSearchCollectionUpdate',searchTaskId:receipt\.searchTaskId/);
 A.match(hub,/collectionHistorySaved===false\?\(successes\?/);
 const finalization=hub.indexOf('const bookmarkReceipt=bookmarkCollectionReceiptForTask(checkpoint)');
 const durable=hub.indexOf('await save();collection=next;',finalization);
 const delivery=hub.indexOf('await drainBookmarkCollectionReceipt(chrome.storage.local',durable);
 A.ok(finalization>=0&&durable>finalization&&delivery>durable,'collection history delivery must follow durable ResourceCatalog commit');
 A.match(hub,/update\[BOOKMARK_RECEIPT\]=validateBookmarkCollectionReceipt\(bookmarkReceipt\)/);
 const bg=source;
 A.match(bg,/old\?\.status==='completed'/,'background collection receipt admission must require completed search target');
 A.match(bg,/bookmarkSearchCollectionUpdate/);
 A.match(bg,/_sender\.url\?\.split\('\?'\)\[0\]!==chrome\.runtime\.getURL\('resource\/hub\.html'\)/);
 console.log('PASS Resource Hub emits collection facts after durable commit and background accepts only Resource Hub sender');
})().catch(e=>{console.error(e);process.exitCode=1;});

async function identityCases(code,I){
 const task='m153-search-task-000000000001',id='site-a',targetRunId=I.bookmarkTargetRunId(task,id);
 const initial={id:task,taskId:task,searchTaskId:task,bookmarkSearch:true,status:'completed',bookmarkTargets:[{bookmarkId:id,targetRunId,searchMode:'native',status:'completed'}]};
 const search={id,targetRunId,searchMode:'native',status:'completed',errorCode:''},collection={id,targetRunId,collectionStatus:'collected',itemCount:1};
 const clone=x=>JSON.parse(JSON.stringify(x)),cases=[
 ['control',()=>{},true],
 ['duplicate history',d=>d.push(clone(d[0])),false],
 ['conflicting nonbookmark identity',d=>d.push({id:task,taskId:'other'}),false],
 ['duplicate stored target',d=>d[0].bookmarkTargets.push(clone(d[0].bookmarkTargets[0])),false],
 ['malformed unrelated target',d=>d[0].bookmarkTargets.push(null),false],
 ['forged stored target',d=>d[0].bookmarkTargets.push({bookmarkId:'b',targetRunId:'forged',status:'completed'}),false],
 ['invalid incoming target',(_d,row)=>row.id=' bad',false]
 ];
 const results=[];
 for(const mode of ['search','collection'])for(const [name,change,want] of cases){
  let data=[clone(initial)],writes=0,row=clone(mode==='search'?search:collection);
  if(mode==='search')data[0].status='started';
  change(data,row);
  const chrome={storage:{local:{get:async()=>({searchHistory:data}),set:async v=>{writes++;data=v.searchHistory}}}};
  const f=new Function('JingSouIdentity','chrome','mutateSearchHistory',code+';return {updateBookmarkSearchHistory,updateBookmarkCollectionHistory}')(I,chrome,fn=>fn());
  let value,error;try{value=mode==='search'?await f.updateBookmarkSearchHistory(task,'completed',[row]):await f.updateBookmarkCollectionHistory(task,[row])}catch(e){error=e}
  results.push({mode,name,pass:!error&&value===want&&(want||writes===0)});
 }
 return results;
}

const identityStart=source.indexOf('async function updateBookmarkSearchHistory(');identityCases(source.slice(identityStart,end),require('../resource/identity.js')).then(results=>{for(const r of results)console.log(r.pass?'PASS':'FAIL',r.mode,r.name);A.ok(results.every(r=>r.pass),'bookmark history identity cases');}).catch(e=>{console.error(e);process.exitCode=1});
