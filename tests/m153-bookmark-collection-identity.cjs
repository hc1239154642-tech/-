'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const Identity=require('../resource/identity.js');
const Catalog=require('../resource/catalog.js');
const Dispatch=require('../resource/bookmark-dispatch.js');
const root=path.join(__dirname,'..');
const hub=fs.readFileSync(path.join(root,'resource/hub.js'),'utf8');
const taskId='bookmark-search-task-153';
const siteId='bookmark-site-a';
const targetRunId=Identity.bookmarkTargetRunId(taskId,siteId);
const plan=[{id:siteId,url:'https://site-a.example/search?q=landscape',ruleKey:JSON.stringify({rule:{},scrolling:false}),targetRunId}];
const valid=Catalog.task({version:2,mode:'new',base:'snapshot-v1',query:'landscape',startedAt:new Date().toISOString(),plan,completed:[],searchTaskId:taskId});
assert.equal(valid.searchTaskId,taskId);
assert.equal(valid.plan[0].targetRunId,targetRunId);
const sample={id:17,url:'https://site-a.example/search?q=landscape',documentId:'document-verified-1',searchTaskId:taskId,targetRunId,items:[{title:'A',url:'https://site-a.example/item/1'},{title:'B',url:'https://site-a.example/item/2'}]};
assert.equal(Catalog.assertBookmarkSample({id:siteId,url:sample.url,searchTaskId:taskId,targetRunId},sample),true);
assert.throws(()=>Catalog.assertBookmarkSample({id:siteId,url:sample.url,searchTaskId:'another-task',targetRunId},sample),/身份或文档不匹配/);
assert.throws(()=>Catalog.assertBookmarkSample({id:siteId,url:sample.url,searchTaskId:taskId,targetRunId:'forged'},sample),/身份或文档不匹配/);
assert.throws(()=>Catalog.assertBookmarkSample({id:siteId,url:sample.url,searchTaskId:taskId,targetRunId},{...sample,documentId:''}),/身份或文档不匹配/);
assert.throws(()=>Catalog.assertBookmarkSample({id:siteId,url:sample.url,searchTaskId:taskId,targetRunId},{...sample,id:-1}),/身份或文档不匹配/);
assert.throws(()=>Catalog.assertBookmarkSample({id:siteId,url:sample.url,searchTaskId:taskId,targetRunId},{...sample,url:'https://other.example/search'}),/身份或文档不匹配/);
assert.throws(()=>Catalog.assertBookmarkSample({id:siteId,url:sample.url,pages:['https://site-a.example/other?q=landscape'],searchTaskId:taskId,targetRunId},sample),/身份或文档不匹配/);
assert.throws(()=>Catalog.assertBookmarkSample({id:siteId,url:sample.url,searchTaskId:taskId,targetRunId},{...sample,url:'https://site-a.example/other-search'}),/身份或文档不匹配/);
assert.throws(()=>Catalog.assertBookmarkSample({id:siteId,url:sample.url,searchTaskId:taskId,targetRunId},{...sample,items:[sample.items[0]]}),/身份或文档不匹配/);
const batch={siteId:siteId,site:'Site A',items:[{title:'Result A',url:'https://site-a.example/item/1',type:'other',identifier:''}],searchTaskId:taskId,targetRunId};
const restored=Catalog.restore({query:'landscape',requested:1,batches:[batch],errors:[],createdAt:new Date().toISOString(),plan,searchTaskId:taskId});
assert.ok(restored);
assert.equal(restored.searchTaskId,taskId);
assert.equal(restored.batches[0].targetRunId,targetRunId);
assert.equal(Catalog.restore({query:'landscape',requested:1,batches:[{...batch,searchTaskId:'other-task'}],errors:[],createdAt:new Date().toISOString(),plan,searchTaskId:taskId}),null);
assert.equal(Catalog.restore({query:'landscape',requested:1,batches:[{...batch,targetRunId:'forged'}],errors:[],createdAt:new Date().toISOString(),plan,searchTaskId:taskId}),null);
assert.throws(()=>Catalog.task({version:2,mode:'new',base:'snapshot-v1',query:'landscape',startedAt:new Date().toISOString(),plan,completed:[{id:siteId,batch:{...batch,targetRunId:'forged'}}],searchTaskId:taskId}),/结果损坏|来源不匹配/);
assert.equal(Catalog.restore({query:'landscape',requested:1,batches:[batch],errors:[],createdAt:new Date().toISOString(),plan}),null);
assert.throws(()=>Catalog.task({version:1,mode:'new',base:'snapshot-v1',query:'landscape',startedAt:new Date().toISOString(),plan,completed:[]}),/计划损坏/);
assert.throws(()=>Catalog.task({version:2,mode:'new',base:'snapshot-v1',query:'landscape',startedAt:new Date().toISOString(),plan:[{...plan[0],targetRunId:'forged'}],completed:[],searchTaskId:taskId}),/计划损坏/);
assert.match(hub,/async function collectionPlan\(query,selection,scrolling,expectedSearchTaskId=null,ignoreBookmarkContext=false\)/);
assert.match(hub,/ignoreBookmarkContext\?null:await bookmarkContextForCollection\(/);
assert.match(hub,/newTask\(retry\?'retry':'new',query,fullPlan,prior,planned\.searchTaskId\)/);
assert.match(hub,/collectionPlan\(task\.query,selection,scrolling,task\.searchTaskId\|\|null,!task\.searchTaskId\)/);
assert.match(hub,/collectionPlan\(query,new Set\(selection\),scrolling,null,true\)/);
assert.match(hub,/activeBookmarkSearch=handoff\.samples\?\{\.\.\.context,samples:handoff\.samples\}:null/);
assert.match(hub,/resourceBookmarkSearchContext:storedContext/);
assert.match(hub,/const storedContext=historyStarted\?context:\{searchTaskId:dispatch\.searchTaskId,targets:\[\],historyDisabled:true\}/);
assert.match(hub,/verifiedSamples\?\.\[row\.id\]/);
assert.match(hub,/collectSite\(row,scrolling,check,verified,pageSamples\)/);
assert.match(hub,/\.\.\.bookmarkIdentity/);
assert.match(hub,/checkpoint\.searchTaskId\?\{searchTaskId:checkpoint\.searchTaskId\}/);
assert.match(hub,/本次书签搜索已验证的/);
assert.match(hub,/文档级样本不在当前工作台会话中/);
assert.match(hub,/bookmarkContext\.targets\.filter\(t=>selection\.has\(t\.id\)\)/);
assert.match(hub,/searchReceiptProof\.recheck\(\)/);
assert.match(hub,/verifiedImages\.values\(\)/);
assert.match(hub,/原书签搜索的文档级样本已不在当前会话/);
assert.match(hub,/searchTaskId:bookmarkContext\.searchTaskId,targetRunId:bookmarkContext\.targetRunById\.get\(row\.id\)/);
assert.match(hub,/row\.searchTaskId\?\{searchTaskId:row\.searchTaskId,targetRunId:row\.targetRunId\}:\{\}/);
assert.match(hub,/if\(task\.searchTaskId&&remaining\.length\)/);
assert.match(hub,/executeTask\(task,remaining,scrolling,true,null,verifiedSamples\)/);
assert.match(hub,/ResourceCatalog\.assertBookmarkSample\(row,verified\)/);
assert.match(hub,/item\.value\.searchTaskId!==dispatch\.searchTaskId/);
assert.match(hub,/sample\.targetRunId!==target\.targetRunId/);
const collectionStart=hub.indexOf('async function collectResources('),collectionEnd=hub.indexOf("$('resumeTask').onclick",collectionStart);
assert.ok(collectionStart>=0&&collectionEnd>collectionStart);
assert.equal(hub.slice(collectionStart,collectionEnd).includes('runFormalSearch('),false,'bookmark result handoff must not submit the search form again');
const collectionPlanStart=hub.indexOf('async function collectionPlan(');
const collectionContextGuard=hub.indexOf("if(expectedSearchTaskId&&!bookmarkContext)throw Error('原书签搜索历史或目标身份无法核验，禁止降级为普通采集')",collectionPlanStart);
const collectionContextBind=hub.indexOf('if(bookmarkContext)rows=rows.map',collectionPlanStart);
assert.ok(collectionPlanStart>=0&&collectionContextGuard>collectionPlanStart&&collectionContextBind>collectionContextGuard,'bookmark-bound retry/resume must fail closed before constructing an unbound collection plan');
const retryStart=hub.indexOf('async function collectResources(');
const retryContextGuard=hub.indexOf("if(!context||context.searchTaskId!==prior.searchTaskId||!context.samples)",retryStart);
const retryPlan=hub.indexOf('const planned=await collectionPlan(query,selection,scrolling,expectedSearchTaskId,!expectedSearchTaskId)',retryStart);
assert.ok(retryStart>=0&&retryContextGuard>retryStart&&retryPlan>retryContextGuard,'retry must re-establish the exact original task and live document samples before planning');
assert.match(hub,/本次搜索的文档级样本不在当前工作台会话中；请重新执行书签搜索后再采集/);
const resumeStart=hub.indexOf("$('resumeTask').onclick");
const resumeSampleGuard=hub.indexOf("if(task.searchTaskId&&remaining.length)",resumeStart);
const resumeExecute=hub.indexOf('executeTask(task,remaining,scrolling,true,null,verifiedSamples)',resumeStart);
assert.ok(resumeStart>=0&&resumeSampleGuard>resumeStart&&resumeExecute>resumeSampleGuard,'resume must require same-session document samples and pass them to the collector');
assert.match(hub,/原书签搜索的文档级样本已不在当前会话；不能从旧标签页恢复，请重新搜索/);
const contextStart=hub.indexOf('async function bookmarkContextForCollection(');
const contextEnd=hub.indexOf('\nasync function collectionPlan(',contextStart);
assert.ok(contextStart>=0&&contextEnd>contextStart,'collection context resolver must be isolated for boundary tests');
const storedHistory=[
 {id:taskId,taskId,bookmarkSearch:true,searchTaskId:taskId,value:'landscape',status:'partial',bookmarkTargets:[
  {bookmarkId:'site-a',targetRunId:Identity.bookmarkTargetRunId(taskId,'site-a'),searchMode:'native',status:'completed'},
  {bookmarkId:'site-b',targetRunId:Identity.bookmarkTargetRunId(taskId,'site-b'),searchMode:'google-site',status:'opened'}
 ]}
];
async function resolveBookmarkContext(query,ids,expectedTaskId=null,active=null,history=storedHistory){
 const ctx={JingSouIdentity:Identity,activeBookmarkSearch:active,chrome:{storage:{local:{get:async()=>({resourceBookmarkSearchContext:null,searchHistory:history})}}}};
 vm.createContext(ctx);
 vm.runInContext(hub.slice(contextStart,contextEnd)+';globalThis.resolve=bookmarkContextForCollection;',ctx);
 return ctx.resolve(query,ids,expectedTaskId);
}
async function testBookmarkContextRecovery(){
 const resumed=await resolveBookmarkContext('landscape',['site-a'],taskId);
 assert.equal(resumed.searchTaskId,taskId);
 assert.equal(resumed.targetRunById.get('site-a'),Identity.bookmarkTargetRunId(taskId,'site-a'));
 assert.equal(await resolveBookmarkContext('landscape',['site-b'],taskId),null,'opened fallback tabs are not collectable verified targets');
 assert.equal(await resolveBookmarkContext('different query',['site-a'],taskId),null,'a task cannot be reused with a different query');
 assert.equal(await resolveBookmarkContext('landscape',['site-a'],'another-task'),null,'a different search task cannot be silently substituted');
 const active={searchTaskId:taskId,query:'landscape',targets:[{id:'site-a',targetRunId:Identity.bookmarkTargetRunId(taskId,'site-a')}]};
 const fromActive=await resolveBookmarkContext('landscape',['site-a'],null,active,storedHistory);
 assert.equal(fromActive.searchTaskId,taskId);
 assert.equal(await resolveBookmarkContext('landscape',['site-a'],null,active,[]),null,'in-memory sample cannot replace deleted or missing durable history');
 assert.equal(await resolveBookmarkContext('landscape',['site-a','site-b'],null,active,storedHistory),null,'active selection cannot include an opened fallback target');
 assert.equal(await resolveBookmarkContext('landscape',['site-a'],taskId,null,[...storedHistory,...storedHistory]),null,'duplicate durable task must not be adopted');
 assert.equal(await resolveBookmarkContext('landscape',['site-a','site-b'],null,active,[]),null,'selection cannot exceed verified active search targets');
 console.log('M153 bookmark collection context recovery: PASS');
}
const handoffStart=hub.indexOf('function bookmarkCollectionHandoff(');
const handoffEnd=hub.indexOf('\nasync function startBookmarkSearchHistory(',handoffStart);
assert.ok(handoffStart>=0&&handoffEnd>handoffStart,'search-to-collection handoff must be an isolated pure gate');
const handoffContext={ResourceBookmarkDispatch:Dispatch};vm.createContext(handoffContext);
vm.runInContext(hub.slice(handoffStart,handoffEnd)+';globalThis.bookmarkCollectionHandoff=bookmarkCollectionHandoff;',handoffContext);
const handoff=handoffContext.bookmarkCollectionHandoff;
const dispatchTargets=[
 {id:'site-a',title:'Site A',url:'https://site-a.example/search',targetRunId:Identity.bookmarkTargetRunId(taskId,'site-a'),searchMode:'native',status:'ready'},
 {id:'site-b',title:'Site B',url:'https://www.google.com/search?q=site%3Asite-b.example+landscape',targetRunId:Identity.bookmarkTargetRunId(taskId,'site-b'),searchMode:'google-site',status:'fallback'}
];
const dispatch={requestId:'m153-bookmark-request-001',searchTaskId:taskId,targets:dispatchTargets};
const sampleA={id:17,url:'https://site-a.example/search',documentId:'doc-a',searchTaskId:taskId,targetRunId:dispatchTargets[0].targetRunId,items:[{url:'https://site-a.example/a'},{url:'https://site-a.example/b'}]};
const validA={id:'site-a',targetRunId:dispatchTargets[0].targetRunId,status:'completed',value:{dispatchStatus:'verified',searchMode:'native',searchTaskId:taskId,targetRunId:dispatchTargets[0].targetRunId,sample:sampleA}};
const openedB={id:'site-b',targetRunId:dispatchTargets[1].targetRunId,status:'opened',value:{dispatchStatus:'opened',searchMode:'google-site',searchTaskId:taskId,targetRunId:dispatchTargets[1].targetRunId}};
const searchResult={requestId:dispatch.requestId,searchTaskId:taskId,results:[validA,openedB]};
assert.deepEqual(JSON.parse(JSON.stringify(handoff(dispatch,{...searchResult,results:[validA]},'landscape',false,true).context.targets)),[],'history-disabled search cannot enter collection');
assert.equal(handoff(dispatch,{...searchResult,results:[validA]},'landscape',true,false).samples,null,'unconfirmed history update cannot enter collection');
let admitted=handoff(dispatch,searchResult,'landscape',true,true);
assert.deepEqual(JSON.parse(JSON.stringify(admitted.context.targets)),[{id:'site-a',targetRunId:dispatchTargets[0].targetRunId}]);
assert.equal(admitted.samples['site-a'].documentId,'doc-a');
assert.equal(admitted.samples['site-b'],undefined,'opened fallback tabs are not verified result documents');
const forged=[
 {...validA,targetRunId:'forged'},
 {...validA,value:{...validA.value,searchTaskId:'other-task'}},
 {...validA,value:{...validA.value,targetRunId:'forged'}},
 {...validA,value:{...validA.value,sample:{...sampleA,documentId:''}}},
 {...validA,value:{...validA.value,sample:{...sampleA,items:[sampleA.items[0]]}}},
 {...validA,value:{...validA.value,sample:{...sampleA,items:Array(201).fill({url:'https://site-a.example/item'})}}}
];
for(const item of forged)assert.equal(handoff(dispatch,{...searchResult,results:[item]},'landscape',true,true).context.targets.length,0,'forged or out-of-range result evidence must be blocked');
admitted=handoff(dispatch,{...searchResult,results:[validA,validA]},'landscape',true,true);
assert.equal(admitted.context.targets.length,1,'duplicate result rows cannot duplicate collection handoff');
assert.equal(handoff(dispatch,{...searchResult,requestId:'other-request'},'landscape',true,true).context.targets.length,0,'foreign request receipt cannot enter collection');
assert.equal(handoff(dispatch,{...searchResult,searchTaskId:'other-task'},'landscape',true,true).context.targets.length,0,'foreign search task cannot enter collection');
assert.match(hub,/bookmarkCollectionHandoff\(dispatch,result,query,historyStarted,historyUpdated\)/);
assert.doesNotMatch(hub,/const verifiedResults=historyStarted&&historyUpdated/);
const helperStart=hub.indexOf('async function startBookmarkSearchHistory(');
const helperEnd=hub.indexOf('\n// A distinct, current-task result view.',helperStart);
assert.ok(helperStart>=0&&helperEnd>helperStart,'durable history admission helper must exist');
async function testHistoryAdmission(response,throws=false){
 const calls=[];
 const context={chrome:{runtime:{sendMessage:async message=>{calls.push(message);if(throws)throw Error('storage unavailable');return response;}}}};
 vm.createContext(context);
 vm.runInContext(hub.slice(helperStart,helperEnd)+';globalThis.startBookmarkSearchHistory=startBookmarkSearchHistory;',context);
 const dispatch={searchTaskId:taskId,targets:[{id:siteId,targetRunId,title:'Site A',url:'https://site-a.example/search',searchMode:'native'}]};
 const admitted=await context.startBookmarkSearchHistory(dispatch,'landscape');
 assert.equal(calls.length,1);
 assert.equal(calls[0].searchTaskId,taskId);
 assert.equal(calls[0].targets[0].targetRunId,targetRunId);
 return {dispatch:admitted.dispatch,historyStarted:admitted.historyStarted};
}
const receiptHelperStart=hub.indexOf('function validateBookmarkCollectionReceipt(');
const receiptHelperEnd=hub.indexOf('\nasync function writePending(',receiptHelperStart);
assert.ok(receiptHelperStart>=0&&receiptHelperEnd>receiptHelperStart,'durable collection receipt outbox helpers must exist');
const receiptContext={JingSouIdentity:Identity,same:(a,b)=>JSON.stringify(a)===JSON.stringify(b)};
vm.createContext(receiptContext);
vm.runInContext(hub.slice(receiptHelperStart,receiptHelperEnd)+';globalThis.validateReceipt=validateBookmarkCollectionReceipt;globalThis.drainReceipt=drainBookmarkCollectionReceipt;',receiptContext);
const receiptApi={validate:receiptContext.validateReceipt,drain:receiptContext.drainReceipt};
const receipt={version:1,searchTaskId:taskId,targets:[
 {id:siteId,targetRunId,collectionStatus:'collected',itemCount:3}
]};
async function testDurableCollectionReceiptOutbox(){
 let value=structuredClone(receipt),sent=0,removed=0;
 const storage={
  get:async key=>({[key]:value}),
  remove:async key=>{removed++;value=undefined;}
 };
 const locks={request:async(_name,fn)=>fn()};
 let result=await receiptApi.drain(storage,async()=>{sent++;return {ok:true,updated:false};},locks,'pending');
 assert.equal(result.status,'pending');assert.ok(value);assert.equal(removed,0);
 result=await receiptApi.drain(storage,async()=>{sent++;throw Error('service worker unavailable');},locks,'pending').catch(e=>({status:'error'}));
 assert.equal(result.status,'error');assert.ok(value);assert.equal(removed,0);
 result=await receiptApi.drain(storage,async message=>{sent++;assert.equal(message.searchTaskId,taskId);return {ok:true,updated:true};},locks,'pending');
 assert.equal(result.status,'delivered');assert.equal(value,undefined);assert.equal(removed,1);
 value=structuredClone(receipt);
 await assert.rejects(()=>receiptApi.drain(storage,async()=>{value={...receipt,targets:[{...receipt.targets[0],itemCount:4}]};return {ok:true,updated:true};},locks,'pending'),/已被其他任务替换/);
 assert.equal(value.targets[0].itemCount,4,'newer outbox payload must not be deleted by a late acknowledgement');
 assert.throws(()=>receiptApi.validate({...receipt,targets:[{...receipt.targets[0],targetRunId:'forged'}]}),/身份或数量无效/);
 assert.throws(()=>receiptApi.validate({...receipt,targets:[{...receipt.targets[0],collectionStatus:'collected',itemCount:0}]}),/身份或数量无效/);
 for(const targets of [Array(1),[receipt.targets[0],,],[,receipt.targets[0]]])assert.throws(()=>receiptApi.validate({...receipt,targets}),/身份或数量无效/,'sparse durable receipt must be rejected before history delivery');
 console.log('PASS bookmark collection receipt outbox survives failed delivery and only clears exact acknowledged payload');
}
assert.match(hub,/update\[BOOKMARK_RECEIPT\]=validateBookmarkCollectionReceipt\(bookmarkReceipt\)/,'receipt intent must be stored in the same commit write as the resource snapshot');
assert.match(hub,/writePending\(checkpoint,null,checkInputs,bookmarkReceipt\)/,'all-failed collection task stages durable receipt with cancellation fence');
assert.match(hub,/if\(beforeWrite\)await beforeWrite\(\);const update=\{\[PENDING\]:next\}/,'cancellation fence runs inside atomic lock before persistence');
assert.match(hub,/const bookmarkReceipt=bookmarkCollectionReceiptForTask\(checkpoint\)/);
assert.match(hub,/await drainBookmarkCollectionReceipt\(chrome\.storage\.local/,'startup must retry a pending receipt');
assert.match(hub,/const pendingReceipt=await drainBookmarkCollectionReceipt/,'new collection must drain prior receipt before network work');
assert.match(hub,/if\(receipt\.status==='pending'\)outboxStatus/,'manual history retry must expose a pending receipt');
assert.match(hub,/try\{receiptRecovery=await drainBookmarkCollectionReceipt/,'receipt retry failure must not prevent resource library initialization');
(async()=>{
 await testBookmarkContextRecovery();
 await testDurableCollectionReceiptOutbox();
 assert.deepEqual(await testHistoryAdmission({ok:true,recorded:true}),{dispatch:true,historyStarted:true});
 assert.deepEqual(await testHistoryAdmission({ok:true,recorded:false,historyDisabled:true}),{dispatch:true,historyStarted:false});
 assert.deepEqual(await testHistoryAdmission({ok:false,recorded:false}),{dispatch:false,historyStarted:false});
 assert.deepEqual(await testHistoryAdmission(null),{dispatch:false,historyStarted:false});
 assert.deepEqual(await testHistoryAdmission(null,true),{dispatch:false,historyStarted:false});
 const admission=hub.indexOf('const admission=await startBookmarkSearchHistory(dispatch,query)');
 const refusal=hub.indexOf('if(!admission.dispatch){',admission);
 const refusalEnd=hub.indexOf('const historyStarted=admission.historyStarted',refusal);
 assert.match(hub.slice(refusal,refusalEnd),/return status\(/,'refused history must return before any external dispatch');
 const dispatchAt=hub.indexOf('ResourceBookmarkDispatch.dispatch(dispatch,{',admission);
 assert.ok(admission>=0&&refusal>admission&&dispatchAt>refusal,'task identity conflict/storage failure must block external dispatch');
 assert.ok(hub.indexOf('const historyStarted=admission.historyStarted',admission)<dispatchAt,'history-disabled search must remain distinct from verified collection handoff');
 assert.match(hub,/已关闭，本次仅搜索、不建立图库采集交接/);
 const bg=fs.readFileSync(path.join(root,'background.js'),'utf8');
 assert.match(bg,/historyDisabled:true/);
 assert.match(bg,/if\(current\.some\(item=>item\?\.id===taskId\|\|item\?\.taskId===taskId\)\)return false/,'duplicate identity must reject without writing; actual duplicate and concurrent behavior is covered by m153-bookmark-history-admission.cjs');
 console.log('M153 durable history admission: PASS (recorded, history-disabled, conflict, null and exception cases)');
 console.log('M153 bookmark-search to collection-task identity contract: PASS');
})().catch(error=>{console.error(error);process.exitCode=1;});