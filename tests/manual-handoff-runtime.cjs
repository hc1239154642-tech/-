'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const H=require('../visual-v4/manual-handoff.js');
const source=fs.readFileSync('background.js','utf8');
const start=source.indexOf('async function openManualVisualHandoff(');
const end=source.indexOf('\nchrome.runtime.onMessage.addListener',start);
A.ok(start>=0&&end>start,'background manual handoff function must exist');
const fn=source.slice(start,end);
const id='v4-stocksy',base='chrome-extension://abcdefghijklmnop/';
const row={id,name:'Stocksy',category:'design',registryClass:'candidate',registryStatus:'pending-review',mode:'manual',enabled:false,executable:false,home:'https://www.stocksy.com/',source:'https://support.stocksy.com/hc/en-us/articles/38721202824340-Can-I-do-a-Visual-Search'};
const registry={pendingCandidates:[row],get:key=>key===id?row:null};
const expansion={handoff:(_rows,key)=>key===id?{id,home:row.home,source:row.source,instruction:'人工上传至 Stocksy；仅限图库内视觉相似结果。',status:'MANUAL_ONLY',limits:{}}:null};
function fixture({senderUrl=base+'options.html',senderId='abcdefghijklmnop',tab={id:7},storageFail=false,history=[]}={}){
 let tabs=0,sets=0,stored=history.slice();
 const ctx={JingSouManualHandoff:H,JingSouEngineRegistry:registry,V4Expansion:expansion,Date,Error,URL,crypto:{randomUUID:(()=>{let n=0;return()=>('00000000-0000-4000-8000-'+String(++n).padStart(12,'0'));})()},navigator:{locks:{request:async(_key,fn)=>fn()}},
  chrome:{runtime:{id:'abcdefghijklmnop',getURL:()=>base},tabs:{create:async opts=>{tabs++;A.deepEqual(JSON.parse(JSON.stringify(opts)),{url:row.home,active:true});return tab;}},storage:{local:{
   get:async key=>{A.equal(key,'manualHandoffHistory');if(storageFail)throw Error('storage unavailable');return {manualHandoffHistory:stored};},
   set:async value=>{sets++;if(storageFail)throw Error('storage unavailable');stored=value.manualHandoffHistory;}
  }}}
 };
 vm.createContext(ctx);vm.runInContext(fn,ctx,{filename:'background.js#openManualVisualHandoff'});
 return {ctx,call:(candidate=id)=>ctx.openManualVisualHandoff(candidate,{id:senderId,url:senderUrl}),get tabs(){return tabs;},get sets(){return sets;},get history(){return stored;}};
}
(async()=>{
 let f=fixture({history:Array.from({length:105},(_,i)=>({engineId:'old-'+i}))});
 let out=await f.call();
 A.equal(out.status,'OFFICIAL_PAGE_OPENED');A.equal(out.engineId,id);A.equal(out.tabId,7);A.equal(out.auditSaved,true);
 A.equal(out.automatedUpload,false);A.equal(out.automatedSubmit,false);A.equal(out.automatedCollection,false);
 A.equal(f.tabs,1);A.equal(f.sets,1);A.equal(f.history.length,100);A.equal(f.history[0].engineId,'old-6');A.equal(f.history.at(-1).status,'OFFICIAL_PAGE_OPENED');
 console.log('PASS authorized manager sender opens only registered official page and appends bounded audit history');
 f=fixture({senderUrl:base+'popup.html'});await A.rejects(f.call(),/调用来源无效/);A.equal(f.tabs,0);console.log('PASS unapproved extension page cannot invoke manual handoff');
 f=fixture();await A.rejects(f.call('v4-not-registered'),/待核验记录/);A.equal(f.tabs,0);console.log('PASS unknown or research-only candidate cannot open through manual handoff');
 f=fixture({tab:{}});await A.rejects(f.call(),/打开未确认/);A.equal(f.tabs,1);A.equal(f.sets,0);console.log('PASS missing tab identity fails closed before audit write');
 f=fixture({storageFail:true});out=await f.call();A.equal(out.status,'OFFICIAL_PAGE_OPENED');A.equal(out.auditSaved,false);A.equal(out.automatedUpload,false);console.log('PASS storage failure is reported as auditSaved=false without implying upload or collection');
 const bridge=require('../visual-v4/formal-bridge.js');
 const runStart=source.indexOf('async function runLabFormalSearch(message,sender){'),runEnd=source.indexOf('\n// Only the URLs proved by the learned upload receipt',runStart);
 A.ok(runStart>=0&&runEnd>runStart,'shared worker formal dispatch must exist');
 let manualOpens=0,formalSearches=0;
 const dispatchCtx={JingSouLabBridge:bridge,JingSouEngineRegistry:registry,V4Expansion:expansion,
  openManualVisualHandoff:async(candidate,sender)=>{manualOpens++;A.equal(candidate,id);return {status:'OFFICIAL_PAGE_OPENED',automatedUpload:false,automatedSubmit:false,automatedCollection:false};},
  liveCollectSearches:async()=>{formalSearches++;throw Error('manual handoff must not enter formal upload executor');}
 };
 vm.createContext(dispatchCtx);vm.runInContext(source.slice(runStart,runEnd)+';globalThis.__runLabFormalSearch=runLabFormalSearch;',dispatchCtx);
 const request=bridge.manualRequest(registry,expansion,{type:'labRunFormalSearch',mode:'manual',action:'open-official-page',engineId:id,consent:true});
 const routed=await dispatchCtx.__runLabFormalSearch(request,{id:'abcdefghijklmnop',url:base+'visual-v4/index.html'});
 A.equal(routed.status,'OFFICIAL_PAGE_OPENED');A.equal(manualOpens,1);A.equal(formalSearches,0);
 await A.rejects(()=>dispatchCtx.__runLabFormalSearch({...request,value:'data:image/png;base64,AAAA'},{id:'abcdefghijklmnop',url:base+'visual-v4/index.html'}),/请求无效/);
 A.equal(manualOpens,1);console.log('PASS shared formal dispatch routes manual-only candidates to official page without invoking upload/search executor');

 const confirmStart=source.indexOf('async function confirmManualVisualResultsPage(message,sender){');
 const confirmEnd=source.indexOf('\nchrome.runtime.onMessage.addListener',confirmStart);
 A.ok(confirmStart>=0&&confirmEnd>confirmStart,'result page confirmation worker must exist');
 const confirmSource=source.slice(confirmStart,confirmEnd);
 function confirmationFixture({url='https://www.stocksy.com/search?q=private',permission=true,documentId='doc-123',senderUrl=base+'options.html',tabId=7}={}){
  let savedHistory=[{handoffId:'handoff-1',engineId:id,tabId:7,targetOrigin:'https://www.stocksy.com',status:'OFFICIAL_PAGE_OPENED'}];
  let grants=[],writes=0;
  const ctx={JingSouManualHandoff:H,JingSouLabBridge:bridge,JingSouEngineRegistry:registry,V4Expansion:expansion,Date,Error,URL,
   crypto:{randomUUID:()=> '00000000-0000-4000-8000-000000000123'},navigator:{locks:{request:async(_key,fn)=>fn()}},
   chrome:{runtime:{id:'abcdefghijklmnop',getURL:()=>base},
    tabs:{get:async requested=>({id:requested,status:'complete',url})},
    permissions:{contains:async()=>permission},
    scripting:{executeScript:async()=>[{frameId:0,...(documentId?{documentId}:{}),result:{href:url,origin:new URL(url).origin,readyState:'complete',title:'Stocksy results'}}]},
    storage:{local:{get:async keys=>{if(typeof keys==='string')return {[keys]:savedHistory};return {manualHandoffHistory:savedHistory,manualResultPageGrants:grants};},
     set:async update=>{writes++;if(update.manualHandoffHistory)savedHistory=update.manualHandoffHistory;if(update.manualResultPageGrants)grants=update.manualResultPageGrants;}}}
   }
  };
  vm.createContext(ctx);vm.runInContext(confirmSource+';globalThis.__confirm=confirmManualVisualResultsPage;',ctx);
  return {call:()=>ctx.__confirm({type:'confirmManualVisualResultsPage',mode:'manual',action:'confirm-results-page',engineId:id,tabId,consent:true},{id:'abcdefghijklmnop',url:senderUrl}),
   get history(){return savedHistory;},get grants(){return grants;},get writes(){return writes;}};
 }
 let cf=confirmationFixture();let confirmed=await cf.call();
 A.equal(confirmed.status,'RESULTS_PAGE_CONFIRMED');A.equal(confirmed.readOnly,true);
 A.equal(confirmed.automatedUpload,false);A.equal(confirmed.automatedSubmit,false);A.equal(confirmed.automatedCollection,false);
 A.equal(confirmed.documentId,'doc-123');A.equal(confirmed.origin,'https://www.stocksy.com');
 A.equal(cf.history[0].status,'RESULTS_PAGE_CONFIRMED');A.equal(cf.grants.length,1);A.equal(cf.grants[0].documentId,'doc-123');
 A.ok(!JSON.stringify(cf.grants).includes('private'),'stored page evidence must not retain query parameters');
 console.log('PASS explicit result-page confirmation binds same-origin tab and document identity with expiring read-only grant');
 cf=confirmationFixture({url:'https://evil.example/results'});await A.rejects(cf.call(),/同源 HTTPS/);A.equal(cf.writes,0);
 console.log('PASS cross-origin redirect is rejected before granting read access');
 cf=confirmationFixture({permission:false});await A.rejects(cf.call(),/单站读取权限/);A.equal(cf.writes,0);
 console.log('PASS missing optional host permission fails closed');
 cf=confirmationFixture({documentId:null});await A.rejects(cf.call(),/文档身份/);A.equal(cf.writes,0);
 console.log('PASS missing documentId cannot create a read-only grant');
 cf=confirmationFixture({tabId:8});await A.rejects(cf.call(),/找不到该引擎/);A.equal(cf.writes,0);
 console.log('PASS tab not associated with manual handoff cannot be confirmed');
 cf=confirmationFixture({senderUrl:base+'popup.html'});await A.rejects(cf.call(),/调用来源无效/);A.equal(cf.writes,0);
 console.log('PASS unapproved extension sender cannot confirm result page');
 const options=fs.readFileSync('options.js','utf8');
 const visual=fs.readFileSync('visual-v4/ui.js','utf8'),research=fs.readFileSync('research/v4-visual-lab/lab.js','utf8'),optionsHtml=fs.readFileSync('options.html','utf8'),researchHtml=fs.readFileSync('research/v4-visual-lab/index.html','utf8');
 A.match(options,/async function openManagedManualHandoff\\(engine\\)[\\s\\S]*?JingSouLabBridge\\.manualRequest\\(JingSouEngineRegistry,V4Expansion/);
 A.ok(options.includes('result.auditSaved===true')&&options.includes('交接审计记录未能保存'),'manager UI must distinguish opened page from failed audit persistence');
 A.ok(visual.includes('r.auditSaved===true')&&visual.includes('交接审计记录未能保存'),'visual lab UI must expose audit persistence failure');
 A.ok(research.includes('r.auditSaved===true')&&research.includes('交接审计记录未能保存'),'research lab UI must expose audit persistence failure');
 A.match(options,/type:"labRunFormalSearch",mode:"manual",action:"open-official-page"/);
 A.match(visual,/JingSouLabBridge\.manualRequest\(JingSouEngineRegistry,V4Expansion/);
 A.match(research,/JingSouLabBridge\.manualRequest\(JingSouEngineRegistry,V4Expansion/);
 A.match(optionsHtml,/visual-v4\/formal-bridge\.js/);
 A.match(researchHtml,/visual-v4\/formal-bridge\.js/);
 A.match(source,/if\(message\?\.mode===\"manual\"\)[\s\S]*?JingSouLabBridge\.manualRequest\(JingSouEngineRegistry,V4Expansion,message\)[\s\S]*?openManualVisualHandoff\(request\.engineId,sender\)/);

 A.match(options,/if\(pending&&e\.mode==="manual"\)[\s\S]*?人工交接/);
 A.ok(visual.includes('manualConfirmationRequest')&&visual.includes('我已完成上传，确认结果页'),'visual lab must expose explicit result confirmation');
 A.ok(options.includes('manualConfirmationRequest')&&options.includes('确认结果页'),'unified manager must expose explicit result confirmation');
 A.ok(research.includes('manualConfirmationRequest')&&research.includes('confirmHandoff'),'research lab must expose explicit result confirmation');
 A.match(source,/confirmManualVisualResultsPage\(message,_sender\)/);
 A.equal(/message\?\.type===\"openManualVisualHandoff\"/.test(source),false,'legacy direct handoff message route must not remain alongside the shared formal bridge');
 console.log('PASS unified manager exposes handoff only for pending manual candidates and calls the shared worker action');
 console.log('TOTAL 6 PASS; isolated background/UI bridge mock, not Windows Chrome host acceptance');
})().catch(e=>{console.error(e);process.exitCode=1;});
