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
 A.throws(()=>Dispatch.build([], 'landscape',signature,'dispatch-0000000000000002'),/1至10/);const eleven=Array.from({length:11},(_,i)=>({...rows[0],id:'site-'+i,url:'https://site'+i+'.example.com/search'}));A.throws(()=>Dispatch.build(eleven,'landscape',signature,'dispatch-0000000000000002'),/1至10/);A.throws(()=>Dispatch.build(rows.slice(0,1).concat(rows[0]),'landscape',signature,'dispatch-0000000000000002'),/重复/);pass('empty, oversized and duplicate target sets are rejected');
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
 const hub=fs.readFileSync(path.join(__dirname,'../resource/hub.js'),'utf8'),html=fs.readFileSync(path.join(__dirname,'../resource/hub.html'),'utf8'),popup=fs.readFileSync(path.join(__dirname,'../popup.js'),'utf8'),background=fs.readFileSync(path.join(__dirname,'../background.js'),'utf8');
 A.match(hub,/ResourceBookmarkDispatch\.build\(rows,query,selectionSignature,crypto\.randomUUID\(\)\)/);A.match(hub,/ResourceBookmarkDispatch\.dispatch\(dispatch,/);A.match(hub,/JingSouNetworkAdmission\.run\(chrome\.storage\.local,navigator\.locks,'resource:bookmark:'/);A.match(hub,/runFormalSearch\(row,query,action,\{recover,admitted:true,searchTaskId:dispatch\.searchTaskId,targetRunId:target\.targetRunId,checkInputs:assertCurrent\}\)/);A.match(hub,/dispatchStatus:'opened'/);A.match(hub,/dispatchStatus:'verified'/);A.match(hub,/没有可执行的正式关键词搜索规则/);A.ok(!hub.includes("searchMode:'native-open-only'"));A.ok(html.indexOf('src="identity.js"')<html.indexOf('src="bookmark-dispatch.js"'));A.match(html,/<script src="bookmark-dispatch\.js"><\/script>/);A.match(hub,/bookmarkSearchHistoryStart/);A.match(hub,/bookmarkSearchHistoryUpdate/);A.match(background,/bookmarkSearchHistoryStart/);A.match(background,/bookmarkSearchHistoryUpdate/);A.match(background,/openedCount/);A.match(background,/\['completed','opened','failed','stale'\]/);A.ok(background.includes('resource/hub.html'));A.match(popup,/仅打开 Google 定向结果页/);A.match(popup,/record\.bookmarkTargets/);A.match(popup,/history-bookmark-targets/);pass('resource hub uses shared FIFO admission and writes per-site task receipts to shared history');
 console.log('TOTAL',n,'PASS; bookmark selection and keyword dispatch share the formal network admission queue');
}
main().catch(error=>{console.error(error);process.exitCode=1;});
