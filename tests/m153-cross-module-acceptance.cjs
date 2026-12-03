'use strict';
const A=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const Identity=require('../resource/identity.js');
const Dispatch=require('../resource/bookmark-dispatch.js');
const Catalog=require('../resource/catalog.js');
const hub=fs.readFileSync('resource/hub.js','utf8');
const background=fs.readFileSync('background.js','utf8');
const taskId='m153-cross-module-task-0000000001';
const rows=[
 {id:'native-site',title:'Native site',url:'https://native.example/search?q=landscape',searchMode:'native',status:'ready'},
 {id:'fallback-site',title:'Fallback site',url:'https://fallback.example/search',searchMode:'google-site',status:'fallback'}
];
const plan=Dispatch.build(rows,'landscape','selection-signature',taskId,1700000000000);
const nativeTarget=plan.targets[0],fallbackTarget=plan.targets[1];
const sample={id:17,url:nativeTarget.url,documentId:'document-native-17',searchTaskId:taskId,targetRunId:nativeTarget.targetRunId,
 items:[{title:'Result A',url:'https://native.example/item/1'},{title:'Result B',url:'https://native.example/item/2'}]};
function nativeReceipt(target){
 return {dispatchStatus:'verified',searchTaskId:taskId,targetRunId:target.targetRunId,searchMode:'native',sample};
}
(async()=>{
 const dispatched=await Dispatch.dispatch(plan,{
  admit:(_target,run)=>run(),
  execute:target=>target.searchMode==='native'?nativeReceipt(target):{
   dispatchStatus:'opened',searchTaskId:taskId,targetRunId:target.targetRunId,searchMode:'google-site',tabId:22
  }
 });
 A.equal(dispatched.completed,1);
 A.equal(dispatched.opened,1);
 A.equal(dispatched.failed,0);
 const historyRows=plan.targets.map(target=>{
  const outcome=dispatched.results.find(x=>x.id===target.id);
  return {id:target.id,targetRunId:target.targetRunId,searchMode:target.searchMode,status:outcome.status,errorCode:''};
 });
 const historyStatus=dispatched.failed>0?(dispatched.completed>0||dispatched.opened>0?'partial':'failed'):
  dispatched.opened>0?(dispatched.completed>0?'partial':'opened'):'completed';
 const store={searchHistory:[{
  id:taskId,taskId,searchTaskId:taskId,bookmarkSearch:true,status:'started',count:0,openedCount:0,
  bookmarkTargets:plan.targets.map(target=>({bookmarkId:target.id,targetRunId:target.targetRunId,searchMode:target.searchMode,status:'queued',errorCode:''}))
 }]};
 let queue=Promise.resolve(),writes=0;
 const ctx={
  JingSouIdentity:Identity,
  chrome:{storage:{local:{
   get:async key=>({[key]:structuredClone(store[key])}),
   set:async value=>{writes++;for(const [key,v] of Object.entries(value))store[key]=structuredClone(v);}
  }}},
  mutateSearchHistory:action=>{queue=queue.catch(()=>{}).then(action);return queue;}
 };
 vm.createContext(ctx);
 const historyStart=background.indexOf('async function updateBookmarkSearchHistory(');
 const historyEnd=background.indexOf('\nfunction removeSearchHistory',historyStart);
 A.ok(historyStart>=0&&historyEnd>historyStart);
 vm.runInContext(background.slice(historyStart,historyEnd)+
  ';globalThis.updateBookmarkSearchHistory=updateBookmarkSearchHistory;globalThis.updateBookmarkCollectionHistory=updateBookmarkCollectionHistory;',ctx);
 A.equal(await ctx.updateBookmarkSearchHistory(taskId,historyStatus,historyRows),true);
 A.equal(store.searchHistory[0].status,'partial');
 A.equal(store.searchHistory[0].bookmarkTargets[0].status,'completed');
 A.equal(store.searchHistory[0].bookmarkTargets[1].status,'opened');
 A.equal(Catalog.assertBookmarkSample({id:nativeTarget.id,url:nativeTarget.url,pages:[nativeTarget.url],searchTaskId:taskId,targetRunId:nativeTarget.targetRunId},sample),true);
 A.throws(()=>Catalog.assertBookmarkSample({id:fallbackTarget.id,url:fallbackTarget.url,searchTaskId:taskId,targetRunId:fallbackTarget.targetRunId},undefined),/身份或文档不匹配/);
 const snapshotPlan=[{id:nativeTarget.id,url:nativeTarget.url,ruleKey:JSON.stringify({rule:{},scrolling:false}),targetRunId:nativeTarget.targetRunId}];
 const batch={siteId:nativeTarget.id,site:'Native site',searchTaskId:taskId,targetRunId:nativeTarget.targetRunId,
  items:[{title:'Collected result',url:'https://native.example/item/1',type:'other',identifier:''}]};
 const snapshot=Catalog.restore({query:'landscape',requested:1,batches:[batch],errors:[],createdAt:new Date().toISOString(),plan:snapshotPlan,searchTaskId:taskId});
 A.ok(snapshot,'the saved collection must retain the exact search plan and target identity');
 A.equal(await ctx.updateBookmarkCollectionHistory(taskId,[{
  id:fallbackTarget.id,targetRunId:fallbackTarget.targetRunId,collectionStatus:'collected',itemCount:1
 }]),false,'opened Google-site fallback cannot be recorded as collected');
 A.equal(writes,1,'rejected fallback receipt must not mutate history');
 A.equal(await ctx.updateBookmarkCollectionHistory(taskId,[{
  id:nativeTarget.id,targetRunId:nativeTarget.targetRunId,collectionStatus:'collected',itemCount:1
 }]),true);
 A.equal(store.searchHistory[0].status,'partial','collection facts must not overwrite search outcome');
 A.equal(store.searchHistory[0].collectionStatus,'partial','subset collection must remain partial while fallback target is not collectable');
 A.equal(store.searchHistory[0].collectionSucceededTargets,1);
 A.equal(store.searchHistory[0].collectionAttemptedTargets,1);
 const receipt={version:1,searchTaskId:taskId,targets:[{
  id:nativeTarget.id,targetRunId:nativeTarget.targetRunId,collectionStatus:'collected',itemCount:1
 }]};
 const receiptStart=hub.indexOf('function validateBookmarkCollectionReceipt(');
 const receiptEnd=hub.indexOf('\nasync function writePending(',receiptStart);
 A.ok(receiptStart>=0&&receiptEnd>receiptStart);
 const sameStart=hub.indexOf('function same('),sameEnd=hub.indexOf('\nfunction canonical(',sameStart);
 A.ok(sameStart>=0&&sameEnd>sameStart,'the test must use the production structural equality contract');
 const receiptContext={JingSouIdentity:Identity};
 vm.createContext(receiptContext);
 vm.runInContext(hub.slice(sameStart,sameEnd)+'\n'+hub.slice(receiptStart,receiptEnd)+
  ';globalThis.validateReceipt=validateBookmarkCollectionReceipt;globalThis.drainReceipt=drainBookmarkCollectionReceipt;',receiptContext);
 A.equal(receiptContext.same({a:1,b:2},{b:2,a:1}),true,'storage key order must not affect outbox equality');
 A.equal(receiptContext.same([1,2],[2,1]),false,'outbox arrays remain order-sensitive');
 const validate=receiptContext.validateReceipt,drain=receiptContext.drainReceipt;
 A.deepEqual(JSON.parse(JSON.stringify(validate(receipt))),receipt);
 A.throws(()=>validate({...receipt,targets:[{...receipt.targets[0],targetRunId:'forged'}]}),/身份或数量无效/);
 let pending=structuredClone(receipt),removed=0;
 const storage={get:async key=>({[key]:structuredClone(pending)}),remove:async()=>{removed++;pending=undefined;}};
 const locks={request:async(_name,fn)=>fn()};
 let result=await drain(storage,async()=>({ok:true,updated:false}),locks,'pending');
 A.equal(result.status,'pending');A.ok(pending);A.equal(removed,0);
 result=await drain(storage,async message=>{
  A.equal(message.searchTaskId,taskId);return {ok:true,updated:true};
 },locks,'pending');
 A.equal(result.status,'delivered');A.equal(pending,undefined);A.equal(removed,1);
 const otherTask='m153-cross-module-task-0000000002';
 const otherReceipt={version:1,searchTaskId:otherTask,targets:[{
  id:nativeTarget.id,targetRunId:Identity.bookmarkTargetRunId(otherTask,nativeTarget.id),collectionStatus:'collected',itemCount:2
 }]};
 pending=structuredClone(receipt);removed=0;
 await A.rejects(()=>drain(storage,async()=>{pending=structuredClone(otherReceipt);return {ok:true,updated:true};},locks,'pending'),/已被其他任务替换/);
 A.equal(pending.searchTaskId,otherTask,'late acknowledgement must preserve a newer task receipt');
 A.equal(removed,0);
 console.log('PASS M153 cross-module search → history → verified sample → catalog → collection receipt → durable outbox');
})().catch(error=>{console.error(error);process.exitCode=1;});
