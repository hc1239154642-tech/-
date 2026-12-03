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
 const ctx={JingSouManualHandoff:H,JingSouEngineRegistry:registry,V4Expansion:expansion,Date,Error,URL,
  crypto:{randomUUID:()=> '123e4567-e89b-42d3-a456-426614174000'},
  navigator:{locks:{request:async(_name,fn)=>fn()}},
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
 A.equal(out.handoffId,'123e4567-e89b-42d3-a456-426614174000');A.equal(out.targetOrigin,'https://www.stocksy.com');
 A.equal(out.automatedUpload,false);A.equal(out.automatedSubmit,false);A.equal(out.automatedCollection,false);
 A.equal(out.handoff.schema,'jingsou-manual-handoff-2');A.equal(out.handoff.engineId,id);A.equal(out.handoff.targetUrl,row.home);A.equal(out.handoff.formalExecutorEligible,false);
 const receipt=H.readReceipt({ok:true,...out},id);A.equal(receipt.instruction,'人工上传至 Stocksy；仅限图库内视觉相似结果。');A.match(H.formatLimits(receipt.limits),/未给出可核验的数值上传限制/);
 A.throws(()=>H.readReceipt({ok:true,...out,handoff:{...out.handoff,automatedUpload:true}},id),/执行边界无效/);
 A.throws(()=>H.readReceipt({ok:true,...out,handoff:{...out.handoff,engineId:'other'}},id),/身份不匹配/);
 A.throws(()=>H.readReceipt({ok:true,...out,automatedSubmit:true},id),/回执无效/);
 A.equal(f.tabs,1);A.equal(f.sets,1);A.equal(f.history.length,100);A.equal(f.history[0].engineId,'old-6');A.equal(f.history.at(-1).status,'OFFICIAL_PAGE_OPENED');A.equal(f.history.at(-1).handoffId,out.handoffId);A.equal(f.history.at(-1).targetOrigin,'https://www.stocksy.com');
 console.log('PASS authorized manager sender opens only registered official page and appends bounded audit history');
 f=fixture({senderUrl:base+'popup.html'});await A.rejects(f.call(),/调用来源无效/);A.equal(f.tabs,0);console.log('PASS unapproved extension page cannot invoke manual handoff');
 f=fixture();await A.rejects(f.call('v4-not-registered'),/待核验记录/);A.equal(f.tabs,0);console.log('PASS unknown or research-only candidate cannot open through manual handoff');
 f=fixture({tab:{}});await A.rejects(f.call(),/打开未确认/);A.equal(f.tabs,1);A.equal(f.sets,0);console.log('PASS missing tab identity fails closed before audit write');
 f=fixture({storageFail:true});out=await f.call();A.equal(out.status,'OFFICIAL_PAGE_OPENED');A.equal(out.auditSaved,false);A.equal(out.automatedUpload,false);console.log('PASS storage failure is reported as auditSaved=false without implying upload or collection');
 const options=fs.readFileSync('options.js','utf8');
 A.match(options,/async function openManagedManualHandoff\(engine\)[\s\S]*?type:"openManualVisualHandoff",candidateId:engine\.id/);
 A.match(options,/if\(pending&&e\.mode==="manual"\)[\s\S]*?人工交接/);
 A.ok(options.includes('JingSouManualHandoff.readReceipt(result,engine.id)'));
 A.ok(options.includes('JingSouManualHandoff.formatLimits(receipt.limits)'));
 console.log('PASS unified manager exposes handoff only for pending manual candidates and calls the shared worker action');
 console.log('TOTAL 6 PASS; isolated background/UI bridge mock, not Windows Chrome host acceptance');
})().catch(e=>{console.error(e);process.exitCode=1;});
