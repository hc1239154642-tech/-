'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const Identity=require('../resource/identity.js');
const Scope=require('../resource/search-scope.js');
const Dispatch=require('../resource/bookmark-dispatch.js');
const root=path.join(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const hub=read('resource/hub.js'),html=read('resource/hub.html'),background=read('background.js'),workflow=read('.github/workflows/jingsou-m144-regression.yml');
assert.equal(fs.existsSync(path.join(root,'resource/search-dispatch.js')),false,'a second bookmark dispatcher must not be present');
assert.match(hub,/ResourceBookmarkDispatch\.build\(/);
assert.match(hub,/ResourceBookmarkDispatch\.dispatch\(/);
assert.doesNotMatch(hub,/ResourceSearchDispatch/);
assert.match(hub,/JingSouNetworkAdmission\.run\(/);
assert.match(hub,/runFormalSearch\(/);
assert.match(hub,/dispatchStatus:'verified'/);
assert.match(hub,/dispatchStatus:'opened'/);
assert.match(hub,/bookmarkSearchHistoryStart/);
assert.match(hub,/bookmarkSearchHistoryUpdate/);
assert.match(background,/bookmarkSearchHistoryStart/);
assert.match(background,/bookmarkSearchHistoryUpdate/);
assert.match(background,/openedCount/);
assert.ok(html.indexOf('src="identity.js"')<html.indexOf('src="bookmark-dispatch.js"'));
assert.match(workflow,/m148-bookmark-dispatch-queue\.cjs/);
assert.match(workflow,/m148-photo-evidence-sync\.cjs/);
assert.match(workflow,/m150-photo-batch-recovery\.cjs/);
assert.doesNotMatch(workflow,/m150-resource-search-dispatch\.cjs/);
assert.equal(typeof Identity.bookmarkTargetRunId,'function');
assert.equal(typeof Identity.photoEvidenceId,'function');
assert.equal(typeof Identity.actionEventId,'function');
const selected=new Set(['site-a','site-c']);
const rows=[
 {id:'site-a',title:'A',url:'https://a.example/search?q=tree',status:'ready',searchMode:'native'},
 {id:'site-b',title:'B',url:'https://www.google.com/search?q=site%3Ab.example+tree',status:'fallback',searchMode:'google-site'},
 {id:'site-c',title:'C',url:'https://c.example/search?q=tree',status:'ready',searchMode:'native'}
];
const picked=Scope.selectedRows(rows,selected),signature=JSON.stringify(['tree',Scope.selectionKey(selected)]);
const plan=Dispatch.build(picked,'tree',signature,'m153-test-request-0001',1000);
assert.equal(Dispatch.validPlan(plan),true);
assert.equal(Identity.searchTaskId('short'),'short','generic gallery task IDs retain their legacy compatibility');
assert.throws(()=>Identity.bookmarkSearchTaskId('short'),/bookmarkSearchTaskId/,'bookmark search IDs must match background/outbox admission bounds');
assert.throws(()=>Dispatch.build(picked,'tree',signature,'short',1000),/bookmarkSearchTaskId/,'dispatcher must reject IDs that background history cannot persist');
assert.equal(Dispatch.validPlan({...plan,requestId:'short',searchTaskId:'short'}),false,'invalid persisted task IDs must fail closed without throwing');
assert.equal(Dispatch.matches({...plan,requestId:'short',searchTaskId:'short'},picked,'tree',signature),false,'invalid task IDs must not match a live plan');
for(const invalid of [
 {...plan,searchTaskId:'forged-task'},
 {...plan,targets:[{...plan.targets[0],targetRunId:'forged'},plan.targets[1]]},
 {...plan,targets:[{...plan.targets[0],url:'javascript:alert(1)'},plan.targets[1]]},
 {...plan,targets:[{...plan.targets[0],url:'https://[::1]/search'},plan.targets[1]]},
 {...plan,targets:[{...plan.targets[0],url:'https://printer.localhost/search'},plan.targets[1]]},
 {...plan,targets:[plan.targets[0],plan.targets[0]]},
 {...plan,targets:[{...plan.targets[0],searchMode:'unknown'},plan.targets[1]]},
 {...plan,targets:[]}
])assert.equal(Dispatch.validPlan(invalid),false,'forged or malformed dispatch plan must be rejected');
let forgedCalls=0;
await assert.rejects(()=>Dispatch.dispatch({...plan,targets:[{...plan.targets[0],url:'javascript:alert(1)'},plan.targets[1]]},{
 admit:async(_target,run)=>run(),execute:async()=>{forgedCalls++;return {dispatchStatus:'verified'};}
}),/计划身份无效/);
assert.equal(forgedCalls,0,'forged plan must be rejected before any target execution');
assert.deepEqual(plan.targets.map(x=>x.id),['site-a','site-c']);
assert.equal(plan.targets[0].targetRunId,Identity.bookmarkTargetRunId(plan.searchTaskId,'site-a'));
(async()=>{
 const nativeReceipt=target=>({dispatchStatus:'verified',searchTaskId:plan.searchTaskId,targetRunId:target.targetRunId,
  searchMode:'native',sample:{id:11,url:target.url,documentId:'document-'+target.id,searchTaskId:plan.searchTaskId,
   targetRunId:target.targetRunId,items:[{title:'A',url:'https://a.example/item/1'},{title:'B',url:'https://a.example/item/2'}]}});
 const verified=await Dispatch.dispatch(plan,{admit:async(_target,run)=>run(),execute:async target=>nativeReceipt(target)});
 assert.equal(verified.completed,2);assert.equal(verified.opened,0);
 const fallbackPlan=Dispatch.build([rows[1]],'tree',signature,'m153-test-fallback-0001',1001);
 const opened=await Dispatch.dispatch(fallbackPlan,{admit:async(_target,run)=>run(),execute:async target=>({
  dispatchStatus:'opened',searchTaskId:fallbackPlan.searchTaskId,targetRunId:target.targetRunId,searchMode:'google-site',tabId:21
 })});
 assert.equal(opened.completed,0);assert.equal(opened.opened,1);
 const openedNative=await Dispatch.dispatch(plan,{admit:async(_target,run)=>run(),execute:async target=>({
  dispatchStatus:'opened',searchTaskId:plan.searchTaskId,targetRunId:target.targetRunId,searchMode:'native',tabId:22
 })});
 assert.equal(openedNative.completed,0);assert.equal(openedNative.failed,2,'native search cannot be represented as a merely opened tab');
 const verifiedFallback=await Dispatch.dispatch(fallbackPlan,{admit:async(_target,run)=>run(),execute:async target=>({
  dispatchStatus:'verified',searchTaskId:fallbackPlan.searchTaskId,targetRunId:target.targetRunId,searchMode:'google-site',
  sample:{id:12,url:target.url,documentId:'document-fallback',searchTaskId:fallbackPlan.searchTaskId,targetRunId:target.targetRunId,items:[{url:'https://a.example/1'},{url:'https://a.example/2'}]}
 })});
 assert.equal(verifiedFallback.completed,0);assert.equal(verifiedFallback.failed,1,'Google-site fallback cannot produce a native verified result receipt');
 for(const invalid of ['results-read','completed','collected',undefined]){
  const rejected=await Dispatch.dispatch(plan,{admit:async(_target,run)=>run(),execute:async target=>invalid?({dispatchStatus:invalid}):({tabId:1})});
  assert.equal(rejected.completed,0);assert.equal(rejected.failed,2);
 }
 let calls=0;
 const stale=await Dispatch.dispatch(plan,{isCurrent:()=>++calls===1,admit:async(_target,run)=>run(),execute:async target=>nativeReceipt(target)});
 assert.equal(stale.completed,1);assert.equal(stale.stopped,true);assert.equal(stale.results[1].status,'stale');
 console.log('M153 dispatcher uniqueness and receipt contract: PASS');
})().catch(error=>{console.error(error);process.exitCode=1;});
