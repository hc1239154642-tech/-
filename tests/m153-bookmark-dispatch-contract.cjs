'use strict';
const A=require('node:assert/strict');
const Identity=require('../resource/identity.js');
const Dispatch=require('../resource/bookmark-dispatch.js');
const taskId='m153-search-task-000000000001';
const requestId=taskId;
const rows=[
 {id:'native-site',title:'Native',url:'https://native.example/search?q=landscape',searchMode:'native',status:'ready'},
 {id:'fallback-site',title:'Fallback',url:'https://fallback.example/search',searchMode:'google-site',status:'fallback'}
];
const plan=Dispatch.build(rows,'landscape','selection-signature',requestId,1700000000000);
A.equal(Dispatch.validPlan(plan),true);
const nativeTarget=plan.targets[0],fallbackTarget=plan.targets[1];
function sample(target,overrides={}){
 return {id:12,url:target.url,documentId:'document-verified-12',searchTaskId:taskId,targetRunId:target.targetRunId,
  items:[{title:'A',url:'https://native.example/item/1'},{title:'B',url:'https://native.example/item/2'}],...overrides};
}
async function run(execute,isCurrent=()=>true){
 return Dispatch.dispatch(plan,{admit:(_target,operation)=>operation(),execute,isCurrent});
}
(async()=>{
 let calls=0;
 let result=await run(target=>target.searchMode==='native'
  ?{dispatchStatus:'verified',searchTaskId:taskId,targetRunId:target.targetRunId,searchMode:'native',sample:sample(target)}
  :{dispatchStatus:'opened',searchTaskId:taskId,targetRunId:target.targetRunId,searchMode:'google-site',tabId:20});
 A.equal(result.completed,1);A.equal(result.opened,1);A.equal(result.failed,0);
 result=await run(target=>({dispatchStatus:'verified',searchTaskId:taskId,targetRunId:target.targetRunId,searchMode:target.searchMode,sample:sample(target)}));
 A.equal(result.failed,1,'Google-site target cannot claim a verified native search');
 A.equal(result.results[0].status,'completed');
 A.equal(result.results[1].status,'failed');
 result=await run(target=>({dispatchStatus:'opened',searchTaskId:taskId,targetRunId:target.targetRunId,searchMode:target.searchMode}));
 A.equal(result.failed,1,'native target cannot be downgraded to an opened tab');
 A.equal(result.results[0].status,'failed');
 result=await run(target=>target.searchMode==='native'
  ?{dispatchStatus:'verified',searchTaskId:'another-task',targetRunId:target.targetRunId,searchMode:'native',sample:sample(target)}
  :{dispatchStatus:'opened',searchTaskId:taskId,targetRunId:target.targetRunId,searchMode:'google-site',tabId:20});
 A.equal(result.results[0].status,'failed','cross-task receipt is rejected');
 result=await run(target=>target.searchMode==='native'
  ?{dispatchStatus:'verified',searchTaskId:taskId,targetRunId:'forged',searchMode:'native',sample:sample(target)}
  :{dispatchStatus:'opened',searchTaskId:taskId,targetRunId:target.targetRunId,searchMode:'google-site',tabId:20});
 A.equal(result.results[0].status,'failed','cross-target receipt is rejected');
 for(const bad of [
  {documentId:''},
  {id:-1},
  {items:[{title:'only one',url:'https://native.example/item/1'}]},
  {items:Array(201).fill({title:'x',url:'https://native.example/item'})},
  {url:'javascript:alert(1)'}
 ]){
  result=await run(target=>target.searchMode==='native'
   ?{dispatchStatus:'verified',searchTaskId:taskId,targetRunId:target.targetRunId,searchMode:'native',sample:sample(target,bad)}
   :{dispatchStatus:'opened',searchTaskId:taskId,targetRunId:target.targetRunId,searchMode:'google-site',tabId:20});
  A.equal(result.results[0].status,'failed','invalid native document sample is rejected');
 }
 result=await run(target=>{calls++;return target.searchMode==='native'
  ?{dispatchStatus:'verified',searchTaskId:taskId,targetRunId:target.targetRunId,searchMode:'native',sample:sample(target)}
  :{dispatchStatus:'opened',searchTaskId:taskId,targetRunId:target.targetRunId,searchMode:'google-site',tabId:20};},()=>false);
 A.equal(result.stopped,true);A.equal(calls,0,'stale plan must stop before execution');
 A.equal(Dispatch.validPlan({...plan,targets:[{...nativeTarget,targetRunId:'forged'},fallbackTarget]}),false);
 A.equal(Dispatch.validPlan({...plan,targets:[nativeTarget,nativeTarget]}),false);
 console.log('PASS M153 dispatcher receipt binds target mode, task identity and live document sample');
})().catch(error=>{console.error(error);process.exitCode=1;});
