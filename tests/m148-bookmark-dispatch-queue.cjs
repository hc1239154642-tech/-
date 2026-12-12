'use strict';
const A=require('node:assert/strict'),Scope=require('../resource/search-scope'),Dispatch=require('../resource/bookmark-dispatch'),Identity=require('../resource/identity.js'),fs=require('node:fs'),path=require('node:path');
const rows=[
 {id:'a',title:'Site A',url:'https://a.example.com/search?q=landscape',status:'ready',searchMode:'native'},
 {id:'b',title:'Site B',url:'https://www.google.com/search?q=site%3Ab.example.com+landscape',status:'fallback',searchMode:'google-site'},
 {id:'c',title:'Site C',url:'https://c.example.com/search?query=landscape',status:'ready',searchMode:'native'}
];
const selected=new Set(['a','c']),picked=Scope.selectedRows(rows,selected),signature=JSON.stringify(['tree-v1',Scope.selectionKey(selected)]);
const plan=Dispatch.build(picked,'landscape',signature,'dispatch-0000000000000001',Date.now());
const validId='dispatch-0000000000000002';
function receipt(target,plan){
 const common={searchTaskId:plan.searchTaskId,targetRunId:target.targetRunId,searchMode:target.searchMode};
 if(target.searchMode==='google-site')return {...common,dispatchStatus:'opened',tabId:12};
 return {...common,dispatchStatus:'verified',sample:{id:7,documentId:'doc-'+target.id,url:target.url,...common,items:[{url:'https://a.example.com/item/1'},{url:'https://a.example.com/item/2'}]}};
}
let n=0;const pass=name=>console.log('PASS',++n,name);
async function main(){
 A.deepEqual(plan.targets.map(x=>x.id),['a','c']);A.equal(plan.searchTaskId,plan.requestId);A.equal(plan.targets[0].targetRunId,Identity.bookmarkTargetRunId(plan.searchTaskId,'a'));A.equal(plan.targets[1].targetRunId,Identity.bookmarkTargetRunId(plan.searchTaskId,'c'));pass('only selected bookmark sites carry canonical task and target-run identities');
 A.throws(()=>Dispatch.build(picked,'landscape',signature,'dispatch-1'),/bookmarkSearchTaskId/);A.equal(Dispatch.matches(plan,picked,'landscape',signature),true);A.equal(Dispatch.matches(plan,picked,'new keyword',signature),false);A.equal(Dispatch.matches(plan,[rows[0]],'landscape',signature),false);A.equal(Dispatch.matches(plan,[rows[0],{...rows[2],url:'https://other.example.com/'}],'landscape',signature),false);pass('keyword, selected IDs and target URL changes invalidate dispatch');
 A.throws(()=>Dispatch.build([], 'landscape',signature,'dispatch-0000000000000002'),/1至30/);const many=Array.from({length:31},(_,i)=>({...rows[0],id:'site-'+i,url:'https://site'+i+'.example.com/search'}));A.throws(()=>Dispatch.build(many,'landscape',signature,'dispatch-0000000000000002'),/1至30/);A.throws(()=>Dispatch.build(rows.slice(0,1).concat(rows[0]),'landscape',signature,'dispatch-0000000000000002'),/重复/);pass('empty, oversized and duplicate target sets are rejected');
 A.throws(()=>Dispatch.build([{...rows[0],url:'https://user:pass@example.com/'}],'landscape',signature,'dispatch-0000000000000002'),/不安全/);A.throws(()=>Dispatch.build([{...rows[0],url:'http://localhost/'}],'landscape',signature,'dispatch-0000000000000002'),/不安全/);A.throws(()=>Dispatch.build([{...rows[0],status:'fallback'}],'landscape',signature,'dispatch-0000000000000002'),/模式/);pass('unsafe URL and mismatched native/fallback state fail closed');
 A.equal(Dispatch.matches({...plan,targets:null},picked,'landscape',signature),false);A.equal(Dispatch.matches({...plan,requestId:null},picked,'landscape',signature),false);A.equal(Dispatch.matches({...plan,targets:[null,plan.targets[1]]},picked,'landscape',signature),false);pass('malformed or damaged saved plans fail closed without interrupting the interface');
 let order=[],admitted=[];
 const result=await Dispatch.dispatch(plan,{isCurrent:()=>true,admit:async(target,run)=>{admitted.push(target.id);return run();},execute:async (target,plan)=>{order.push(target.id);return receipt(target,plan);}});
 A.deepEqual(admitted,['a','c']);A.deepEqual(order,['a','c']);A.equal(result.completed,2);A.equal(result.failed,0);A.equal(result.searchTaskId,plan.searchTaskId);A.equal(result.results[0].targetRunId,plan.targets[0].targetRunId);pass('selected targets run serially through the injected shared admission queue');
 const isolated=await Dispatch.dispatch(plan,{isCurrent:()=>true,admit:async(target,run)=>run(),execute:async (target,plan)=>{if(target.id==='a')throw Error('one-site failure');return receipt(target,plan);}});
 A.equal(isolated.failed,1);A.equal(isolated.completed,1);A.deepEqual(isolated.results.map(x=>x.status),['failed','completed']);pass('one site failure is isolated and later selected site continues');
 const fallback=Dispatch.build([rows[1]],'landscape',signature,validId);
 const opened=await Dispatch.dispatch(fallback,{isCurrent:()=>true,admit:async(target,run)=>run(),execute:async(target,p)=>receipt(target,p)});
 A.equal(opened.completed,0);A.equal(opened.opened,1);A.ok(opened.results.every(x=>x.status==='opened'));
 const invalidNative=await Dispatch.dispatch(plan,{isCurrent:()=>true,admit:async(target,run)=>run(),execute:async(target,p)=>({...receipt(target,p),dispatchStatus:'opened'})});
 A.equal(invalidNative.failed,2);A.equal(invalidNative.opened,0);pass('opened-only fallback pages never count as verified searches or native success');
 const noReceipt=await Dispatch.dispatch(plan,{isCurrent:()=>true,admit:async(target,run)=>run(),execute:async target=>({tabId:target.id})});
 A.equal(noReceipt.completed,0);A.equal(noReceipt.failed,2);A.ok(noReceipt.results.every(x=>x.error.includes('回执')));pass('missing execution receipt fails closed instead of becoming success');
 let currentChecks=0;
 const stale=await Dispatch.dispatch(plan,{isCurrent:()=>++currentChecks<=3,admit:async(target,run)=>run(),execute:async (target,p)=>receipt(target,p)});
 A.equal(stale.completed,1);A.equal(stale.stopped,true);A.equal(stale.results[1].status,'stale');pass('stale plan stops later dispatch without retry');

 const parallelPlan=Dispatch.build(rows,'landscape',signature,validId);
 let active=0,peak=0,release,entered;const gate=new Promise(r=>release=r),both=new Promise(r=>entered=r),settled=[];
 const pending=Dispatch.dispatch(parallelPlan,{concurrency:2,admit:async(t,go)=>go(),onSettled:r=>settled.push(r.id),execute:async(t,p)=>{active++;peak=Math.max(peak,active);if(active===2)entered();try{if(t.id==='a')await gate;if(t.id==='c')throw Error('isolated');return receipt(t,p);}finally{active--;}}});
 await both;A.equal(peak,2);await new Promise(r=>setImmediate(r));A.deepEqual(settled,['b','c']);release();const par=await pending;A.deepEqual(par.results.map(x=>x.id),['a','b','c']);A.deepEqual([par.completed,par.opened,par.failed],[1,1,1]);pass('two bounded slots overlap, stream settlements and preserve ordered receipts; failure isolated');
 let live=true,sideEffects=0,unblock,started;const hold=new Promise(r=>unblock=r),first=new Promise(r=>started=r);
 const cancelled=Dispatch.dispatch(parallelPlan,{concurrency:2,isCurrent:()=>live,admit:async(t,go)=>{if(t.id==='b')await hold;return go()},execute:async(t,p)=>{sideEffects++;started();await hold;return receipt(t,p)}});
 await first;live=false;unblock();const cancelledOut=await cancelled;A.equal(cancelledOut.stopped,true);A.equal(sideEffects,1);A.equal(cancelledOut.completed,0);A.equal(cancelledOut.results.some(x=>x.id==='c'),false);pass('cancelled plan prevents queued writes and late success publication');
 await A.rejects(Dispatch.dispatch(parallelPlan,{concurrency:3,admit:async(t,g)=>g(),execute:receipt}),/参数/);pass('third slot rejected');

 const boundRows=[{...rows[1],sourceOrigin:'https://b.example.com'}];
 const bound=Dispatch.build(boundRows,'landscape',signature,validId);
 A.equal(bound.targets[0].sourceOrigin,'https://b.example.com');A.equal(Dispatch.matches(bound,[{...boundRows[0],sourceOrigin:'https://other.example.com'}],'landscape',signature),false);
 A.throws(()=>Dispatch.build([{...boundRows[0],sourceOrigin:'https://other.example.com'}],'landscape',signature,validId),/来源/);
 const record={id:bound.searchTaskId,taskId:bound.searchTaskId,searchTaskId:bound.searchTaskId,bookmarkSearch:true,status:'opened',value:'landscape',completedAt:1000,bookmarkTargets:[{bookmarkId:'b',targetRunId:bound.targets[0].targetRunId,status:'opened',searchMode:'google-site',sourceOrigin:'https://b.example.com'}]};
 const preview={id:'b',targetRunId:bound.targets[0].targetRunId,sourceOrigin:'https://b.example.com',items:[{url:'https://b.example.com/a.pdf',title:'PDF',cover:'https://untrusted.example/a.png',type:'image'}]};
 const snap=Dispatch.previewSnapshot(record,[preview]);A.equal(snap.targets[0].items[0].type,'other');A.equal(snap.targets[0].items[0].cover,null);A.equal(snap.targets[0].items[0].metadata.format,'PDF');
 for(const invalid of [[{...preview,targetRunId:'other'}],[{...preview,sourceOrigin:'https://other.example.com'}],[{...preview,items:[{url:'https://other.example.com/a.pdf',title:'bad'}]}],[{...preview,items:[...preview.items,...preview.items]}],[preview,preview]])A.throws(()=>Dispatch.previewSnapshot(record,invalid));
 A.throws(()=>Dispatch.previewSnapshot({...record,status:'cancelled'},[preview]));pass('persistent preview snapshots retain only exact public source links and never become formal result samples');

 const large=Dispatch.build(many.slice(0,30),'landscape',signature,validId,1000);
 let openCount=0,peakLarge=0,seenLarge=[],finishedLarge=new Set();
 const largeResult=await Dispatch.dispatch(large,{concurrency:2,admit:async(t,g)=>g(),execute:async(t,p)=>{
  const i=Number(t.id.slice(5)),wave=Math.floor(i/10);
  A.equal(p.searchTaskId,large.searchTaskId);
  for(let j=0;j<wave*10;j++)A.ok(finishedLarge.has(j),'next wave began before prior wave finished');
  openCount++;peakLarge=Math.max(peakLarge,openCount);seenLarge.push(i);
  try{await Promise.resolve();if(i===9||i===19)throw Error('isolated');return receipt(t,p);}finally{openCount--;finishedLarge.add(i);}
 }});
 A.equal(peakLarge,2);A.equal(seenLarge.length,30);A.equal(new Set(seenLarge).size,30);A.deepEqual([largeResult.completed,largeResult.failed,largeResult.total],[28,2,30]);A.ok(largeResult.results.every((r,i)=>r.id==='site-'+i&&r.targetRunId===large.targets[i].targetRunId));pass('30 targets run in three waves, one task identity, two slots, failed sites isolated');
 let currentLarge=true,calledLarge=0;
 const cancelledLarge=await Dispatch.dispatch(large,{concurrency:2,isCurrent:()=>currentLarge,admit:async(t,g)=>g(),execute:async(t,p)=>{calledLarge++;return receipt(t,p);},onSettled:r=>{if(r.id==='site-9')currentLarge=false;}});
 A.equal(calledLarge,10);A.equal(cancelledLarge.stopped,true);A.ok(cancelledLarge.results.every(r=>Number(r.id.slice(5))<11));
 const cancelReceipt=Dispatch.historyReceipt(large,cancelledLarge);A.equal(cancelReceipt.status,'cancelled');A.equal(cancelReceipt.targets.length,30);A.ok(cancelReceipt.targets.slice(10).every(r=>r.status==='stale'&&r.errorCode==='PLAN_STALE'));
 A.throws(()=>Dispatch.historyReceipt(large,{...cancelledLarge,stopped:false}));A.throws(()=>Dispatch.historyReceipt(large,{...cancelledLarge,searchTaskId:'foreign'}));
 pass('cancellation at wave boundary prevents later site execution and closes all unstarted history targets');
 const C=require('../resource/catalog.js'),bg=fs.readFileSync(path.join(__dirname,'../background.js'),'utf8');
 const normalize=new Function('JingSouIdentity','URL','ResourceBookmarkDispatch',bg.slice(bg.indexOf('function normalizeBookmarkHistoryTargets('),bg.indexOf('\nasync function saveSearchHistory'))+'\nreturn normalizeBookmarkHistoryTargets;')(Identity,URL,Dispatch);
 A.equal(normalize(large.searchTaskId,large.targets,'landscape').length,30);
 A.throws(()=>normalize(large.searchTaskId,[...large.targets,{...large.targets[0],id:'overflow'}],'landscape'),/TARGETS_INVALID/);
 const ruleKey=JSON.stringify({rule:{},scrolling:false}),fullPlan=large.targets.map(t=>({id:t.id,url:t.url,ruleKey,targetRunId:t.targetRunId}));
 const batch={siteId:large.targets[0].id,site:'Site 0',items:[{title:'A',url:'https://site0.example.com/a',cover:null,type:'other',identifier:''}],searchTaskId:large.searchTaskId,targetRunId:large.targets[0].targetRunId};
 const base={query:'landscape',requested:30,batches:[batch],errors:Array(29).fill('failed'),createdAt:new Date(1000).toISOString(),searchTaskId:large.searchTaskId,plan:fullPlan};
 A.ok(C.restore(base));A.equal(C.restore({...base,requested:31,errors:Array(30).fill('failed')}),null);
 const checkpoint=C.task({version:2,mode:'new',base:'null',query:'landscape',startedAt:base.createdAt,plan:fullPlan,completed:[{id:batch.siteId,batch}],searchTaskId:large.searchTaskId});
 A.equal(checkpoint.plan.length,30);A.throws(()=>C.task({...checkpoint,version:1}),/记录损坏/);
 A.equal(C.restore({...base,searchTaskId:undefined,plan:undefined}),null);
 pass('extended bookmark plans accepted by worker history and catalog checkpoint, legacy ordinary cap preserved');

 const hubSource=fs.readFileSync(path.join(__dirname,'../resource/hub.js'),'utf8');
 const compose=new Function('ResourceCatalog',hubSource.slice(hubSource.indexOf('function composeHistoryAggregate('),hubSource.indexOf('function displayHistoryAggregate('))+'\nreturn composeHistoryAggregate;')(C);
 const mixedTask=Dispatch.build([{...rows[0]},...boundRows],'landscape',signature,validId,1000);
 const native=mixedTask.targets[0],fallbackTarget=mixedTask.targets[1],q=mixedTask.query;
 const mixRecord={id:mixedTask.searchTaskId,taskId:mixedTask.searchTaskId,searchTaskId:mixedTask.searchTaskId,bookmarkSearch:true,status:'partial',value:q,completedAt:1000,bookmarkTargets:[{bookmarkId:native.id,targetRunId:native.targetRunId,searchMode:'native',status:'completed'},{bookmarkId:fallbackTarget.id,targetRunId:fallbackTarget.targetRunId,searchMode:'google-site',status:'opened',sourceOrigin:fallbackTarget.sourceOrigin}]};
 const mixPreview={id:mixedTask.searchTaskId,query:q,snapshot:Dispatch.previewSnapshot(mixRecord,[{...preview,targetRunId:fallbackTarget.targetRunId}]),targets:mixRecord.bookmarkTargets.map(x=>({id:x.bookmarkId,title:x.bookmarkId,searchMode:x.searchMode,status:x.status,targetRunId:x.targetRunId}))};
 const mixArchive={id:'archive-1',snapshot:{query:q,requested:1,createdAt:new Date(1000).toISOString(),errors:[],searchTaskId:mixedTask.searchTaskId,plan:[{id:native.id,url:native.url,ruleKey,targetRunId:native.targetRunId}],batches:[{siteId:native.id,site:'A',items:[{url:'https://a.example.com/item/1',title:'Native',type:'other',cover:null,identifier:''}],searchTaskId:mixedTask.searchTaskId,targetRunId:native.targetRunId}]}};
 const mixedView=compose(mixArchive,mixPreview);A.equal(mixedView.batches.size,2);A.deepEqual(mixedView.targets.map(x=>x.state),['saved','preview']);
 A.throws(()=>compose(mixArchive,{...mixPreview,id:'foreign-task'}));A.throws(()=>compose(mixArchive,{...mixPreview,query:'wrong'}));
 A.throws(()=>compose(mixArchive,{...mixPreview,targets:mixPreview.targets.map(x=>x.id===native.id?{...x,targetRunId:'forged'}:x)}));
 A.throws(()=>compose(mixArchive,{...mixPreview,targets:mixPreview.targets.map(x=>x.id===native.id?{...x,searchMode:'google-site'}:x)}));
 A.equal(compose(mixArchive,null).batches.size,1);A.equal(compose(null,mixPreview).batches.size,1);
 pass('mixed history restores native and preview by exact original task and target identities, without merging foreign records');
 // Historical fix/144-unified-registry-ui-batch negative contracts, adapted to the current 30-target dispatcher and exact identity.
 for(const url of ['https://[::1]/','http://test.localhost/','http://nas.lan/','http://router.home.arpa/','http://127.1/']) A.equal(Dispatch.safeTargetUrl(url),null);
 let rejectedCalls=0;
 for(const damaged of [{...plan,searchTaskId:'foreign'},{...plan,targets:[plan.targets[0],plan.targets[0]]},{...plan,targets:[{...plan.targets[0],targetRunId:'foreign'}]},{...plan,targets:[{...plan.targets[0],url:null}]},{...plan,targets:[{...plan.targets[0],url:undefined}]}]){
  await A.rejects(()=>Dispatch.dispatch(damaged,{admit:async(t,go)=>go(),execute:async()=>{rejectedCalls++;}}),/计划身份/);
 }
 A.equal(rejectedCalls,0);pass('historical unsafe hosts and damaged plans fail before dispatch');
 for(const change of [r=>({...r,searchTaskId:'foreign'}),r=>({...r,targetRunId:'foreign'}),r=>({...r,dispatchStatus:'opened'}),r=>({...r,sample:{...r.sample,documentId:''}}),r=>({...r,sample:{...r.sample,url:'https://other.example.com/'}}),r=>({...r,sample:{...r.sample,items:[r.sample.items[0],r.sample.items[0]]}})]){
  const forged=await Dispatch.dispatch(plan,{admit:async(t,go)=>go(),execute:async(t,p)=>change(receipt(t,p))});
  A.equal(forged.failed,2);A.equal(forged.completed,0);
 }
 pass('historical foreign task, document and duplicate-result receipts cannot become success');
 const hub=fs.readFileSync(path.join(__dirname,'../resource/hub.js'),'utf8'),html=fs.readFileSync(path.join(__dirname,'../resource/hub.html'),'utf8'),popup=fs.readFileSync(path.join(__dirname,'../popup.js'),'utf8'),background=fs.readFileSync(path.join(__dirname,'../background.js'),'utf8');
 A.match(hub,/ResourceBookmarkDispatch\.build\(rows,query,selectionSignature,crypto\.randomUUID\(\)\)/);A.match(hub,/ResourceBookmarkDispatch\.dispatch\(dispatch,/);A.match(hub,/JingSouNetworkAdmission\.run\(chrome\.storage\.local,navigator\.locks,'resource:bookmark:'/);A.match(hub,/runFormalSearch\(row,query,action,\{recover,admitted:true,searchTaskId:dispatch\.searchTaskId,targetRunId:target\.targetRunId,checkInputs:assertCurrent,onBound:binding=>\{if\(aggregate&&aggregateRun\?\.taskId===dispatch\.searchTaskId\)aggregateRun\.bindings\.set\(target\.id,\{\.\.\.binding,searchMode:'native',url:row\.url,action:structuredClone\(action\)\}\);\}\}\)/);A.match(hub,/dispatchStatus:'opened'/);A.match(hub,/dispatchStatus:'verified'/);A.match(hub,/没有可执行的正式关键词搜索规则/);A.ok(!hub.includes("searchMode:'native-open-only'"));A.ok(html.indexOf('src="identity.js"')<html.indexOf('src="bookmark-dispatch.js"'));A.match(html,/<script src="bookmark-dispatch\.js"><\/script>/);A.match(hub,/bookmarkSearchHistoryStart/);A.match(hub,/bookmarkSearchHistoryUpdate/);A.match(background,/bookmarkSearchHistoryStart/);A.match(background,/bookmarkSearchHistoryUpdate/);A.match(background,/openedCount/);A.match(background,/\['completed','opened','failed','stale'\]/);A.ok(background.includes('resource/hub.html'));A.match(popup,/仅打开 Google 定向结果页/);A.match(popup,/record\.bookmarkTargets/);A.match(popup,/history-bookmark-targets/);pass('resource hub uses shared FIFO admission and writes per-site task receipts to shared history');
 console.log('TOTAL',n,'PASS; bookmark selection and keyword dispatch share the formal network admission queue');
}
main().catch(error=>{console.error(error);process.exitCode=1;});
