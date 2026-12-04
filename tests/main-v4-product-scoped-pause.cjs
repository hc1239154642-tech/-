'use strict';
const fs=require('node:fs'),A=require('node:assert/strict');
async function exercise(scope,collector,assert,URLImpl){
 const module={exports:{}};new Function('module','URL',scope)(module,URLImpl);const S=module.exports;
 const event=(kind,selector=null,signals={modal:false,busy:false,alert:false})=>({kind,selector,signals});
 const origin='https://example.test',url=origin+'/search',sender={tab:{id:1},frameId:0,documentId:'d1',url},msg=(kind,seq,e,token='token')=>({type:'jingsouScopedAction',token,kind,seq,event:e});
 const f=()=>{const m=S.createModel([origin],1,100);assert(m.attach(1,0,'d1',url,'token'),'initial attachment failed');return m;};
 const tests=[
 ['existing event path',()=>{const m=f();assert(m.receive(msg('event',1,event('scroll')),sender,101),'normal event rejected');}],
 ['paused event suppressed',()=>{const m=f();m.setPaused(true);assert(!m.receive(msg('event',1,event('scroll')),sender,102),'paused event accepted');}],
 ['gap explicit and false signals only',()=>{const m=f();m.setPaused(true);assert(m.receive(msg('event',1,event('pause-gap')),sender,102),'gap rejected');assert(!m.receive(msg('event',2,event('pause-gap',null,{modal:true,busy:false,alert:false})),sender,103),'gap leaked state');}],
 ['paused new child rejected',()=>{const m=f();m.setPaused(true);assert(!m.admit(2,1,0,url),'unobserved child admitted');}],
 ['paused navigation remains incomplete',()=>{const m=f();m.setPaused(true);assert(m.attach(1,0,'d2',url,'other'),'existing tab navigation not attached');m.setPaused(false);const row=m.snapshot().documents[1];assert(row.pauseInterrupted&&!row.complete,'paused document misclassified');}],
 ['resume accepts new events without causal completion',()=>{const m=f();m.setPaused(true);m.receive(msg('event',1,event('pause-gap')),sender,102);m.setPaused(false);assert(m.receive(msg('event',2,event('scroll')),sender,103),'resume failed');m.receive(msg('stopped',2,null),sender,104);assert(!m.snapshot().documents[0].complete,'pause gap became complete');}],
 ['pause blocks network',()=>{const m=f();m.setPaused(true);assert(!m.observeNetwork('start',{url,initiator:url,requestId:'r',documentId:'d1',tabId:1,frameId:0,method:'POST',type:'xmlhttprequest'},102),'network accepted while paused');}],
 ['compiler refuses forged complete with explicit gap',()=>{const row={tab:1,frame:'top',site:origin,order:1,complete:true,end:'stopped',events:[{kind:'open-trigger',selector:'body > button:nth-of-type(1)',signals:{modal:false,busy:false,alert:false},control:{tag:'button',type:'button',role:null},receivedOrder:2},{...event('pause-gap'),receivedOrder:3},{...event('modal-opened',null,{modal:true,busy:false,alert:false}),receivedOrder:4}]};const plan=S.compileScopedPlan({documents:[row]});assert(!plan.documents[0].complete&&!plan.documents[0].steps[0].disclosureTrial,'causal trial crossed gap');}],
 ['collector routes scoped pause to exact scoped state',()=>{assert(collector.includes("'pause-scoped','resume-scoped'")&&collector.includes('Boolean(old.scoped)!==scoped')&&collector.includes('paused:chain&&initialPaused===true'),'scoped collector controls absent');}]
 ];
 function bus(){const h=new Set();return {addListener:f=>h.add(f),removeListener:f=>h.delete(f),emit:(...a)=>{for(const f of h)f(...a)}}}
 async function session(bad=false){
  const frames={1:[{frameId:0,documentId:'d1',url}],2:[{frameId:0,documentId:'d2',url}]},calls=[],storage={};
  const chrome={permissions:{contains:async()=>true,onRemoved:bus()},tabs:{get:async id=>({id,url}),onUpdated:bus(),onRemoved:bus()},webNavigation:{getAllFrames:async({tabId})=>frames[tabId],onCompleted:bus(),onCreatedNavigationTarget:bus()},runtime:{onMessage:bus()},storage:{local:{get:async key=>({[key]:storage[key]}),set:async o=>Object.assign(storage,o)}},scripting:{executeScript:async({target,args})=>{const mode=args[2];calls.push({tab:target.tabId,mode,args});return [{documentId:target.documentIds[0],frameId:0,result:mode==='stop-scoped'?{state:'stopped',events:[]}:{state:'recording',paused:mode==='pause-scoped'?!bad||target.tabId!==2:mode==='start-scoped'?args[5]===true:false}}]}}};
  let n=0;const o=await S.start(chrome,{observeActionTrace(){}},{tab:1,allowed:[origin],locks:{request:async(k,fn)=>fn()},id:'session',clock:()=>100,uuid:()=>String(++n),setTimer:()=>0,clearTimer(){}});
  chrome.webNavigation.onCreatedNavigationTarget.emit({tabId:2,sourceTabId:1,sourceFrameId:0,url});
  await Promise.resolve();return {o,calls,chrome};
 }
 tests.push(['all current tab acknowledgements required',async()=>{const {o,calls}=await session();const r=await o.setPaused(true);assert(r.paused&&calls.filter(x=>x.mode==='pause-scoped').length===2,'not all scoped documents paused');await o.setPaused(false);assert(calls.filter(x=>x.mode==='resume-scoped').length===2,'not all scoped documents resumed');await o.stop();}]);
 tests.push(['failed tab acknowledgement terminates scope',async()=>{const {o}=await session(true);let failed=false;try{await o.setPaused(true)}catch{failed=true}assert(failed,'partial acknowledgement accepted');const r=await o.stop();assert(r.trace.state==='pause-unconfirmed','uncertain pause not stopped');}]);
 let passed=0,failed=[];for(const [name,fn] of tests){try{await fn();passed++}catch(e){failed.push(name+': '+e.message)}}return {passed,total:tests.length,failed};
}
(async()=>{const r=await exercise(fs.readFileSync('resource/scoped-learning.js','utf8'),fs.readFileSync('resource/collector.js','utf8'),A.ok,URL);for(const f of r.failed)console.error(f);console.log('scoped pause: '+r.passed+'/'+r.total);A.equal(r.failed.length,0);})().catch(e=>{console.error(e);process.exitCode=1});
