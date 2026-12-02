'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const H=require('../visual-v4/manual-handoff.js'),C=require('../visual-v4/upload-handoff-contract.js');
const source=fs.readFileSync('background.js','utf8'),start=source.indexOf('async function openManualVisualHandoff('),end=source.indexOf('\nchrome.runtime.onMessage.addListener',start);
A.ok(start>=0&&end>start,'background manual handoff function must exist');
const fn=source.slice(start,end),id='v4-stocksy',base='chrome-extension://abcdefghijklmnop/';
const row={id,name:'Stocksy',category:'design',registryClass:'candidate',registryStatus:'pending-review',mode:'manual',enabled:false,executable:false,home:'https://www.stocksy.com/',source:'https://support.stocksy.com/hc/en-us/articles/38721202824340-Can-I-do-a-Visual-Search'};
const registry={pendingCandidates:[row],get:key=>key===id?row:null};
const expansion={handoff:(_rows,key)=>key===id?{id,home:row.home,source:row.source,instruction:'人工上传至 Stocksy；仅限人工执行。',status:'MANUAL_ONLY',limits:{}}:null};
function fixture({senderUrl=base+'options.html',senderId='abcdefghijklmnop',tab={id:7},storageFail=false,history=[]}={}){
 let tabs=0,sets=0,stored=history.slice();
 const ctx={JingSouManualHandoff:H,JingSouUploadHandoffContract:C,JingSouEngineRegistry:registry,V4Expansion:expansion,Date,Error,
  chrome:{runtime:{id:'abcdefghijklmnop',getURL:()=>base},tabs:{create:async opts=>{tabs++;A.deepEqual(JSON.parse(JSON.stringify(opts)),{url:row.home,active:true});return tab;}},storage:{local:{
   get:async key=>{A.equal(key,'manualHandoffHistory');if(storageFail)throw Error('storage unavailable');return {manualHandoffHistory:stored};},
   set:async value=>{sets++;if(storageFail)throw Error('storage unavailable');stored=value.manualHandoffHistory;}
  }}}
 };
 vm.createContext(ctx);vm.runInContext(fn,ctx,{filename:'background.js#openManualVisualHandoff'});
 return {ctx,call:(candidate=id)=>ctx.openManualVisualHandoff(candidate,{id:senderId,url:senderUrl}),get tabs(){return tabs;},get sets(){return sets;},get history(){return stored;}};
}
(async()=>{
 let f=fixture({history:Array.from({length:105},(_,i)=>({engineId:'old-'+i}))}),out=await f.call();
 A.equal(out.status,'OFFICIAL_PAGE_OPENED');A.equal(out.engineId,id);A.equal(out.tabId,7);A.equal(out.auditSaved,true);
 A.equal(out.automatedUpload,false);A.equal(out.automatedSubmit,false);A.equal(out.automatedCollection,false);
 A.equal(C.validate(out.handoffReceipt),true);A.equal(out.handoffReceipt.mode,'MANUAL_ONLY');A.equal(out.handoffReceipt.status,'OFFICIAL_PAGE_OPENED');
 A.equal(f.tabs,1);A.equal(f.sets,1);A.equal(f.history.length,100);A.equal(f.history[0].engineId,'old-6');A.equal(C.validate(f.history.at(-1).handoffReceipt),true);
 f=fixture({senderUrl:base+'popup.html'});await A.rejects(f.call(),/调用来源无效/);A.equal(f.tabs,0);
 f=fixture();await A.rejects(f.call('v4-not-registered'),/待核验记录/);A.equal(f.tabs,0);
 f=fixture({tab:{}});await A.rejects(f.call(),/打开未确认/);A.equal(f.tabs,1);A.equal(f.sets,0);
 f=fixture({storageFail:true});out=await f.call();A.equal(out.auditSaved,false);A.equal(C.validate(out.handoffReceipt),true);A.equal(out.handoffReceipt.automatedUpload,false);
 const options=fs.readFileSync('options.js','utf8');A.match(options,/async function openManagedManualHandoff\(engine\)[\s\S]*?type:"openManualVisualHandoff",candidateId:engine\.id/);
 console.log('PASS manual UI -> worker -> shared handoff receipt; audit failure never implies upload');
})().catch(e=>{console.error(e);process.exitCode=1;});
