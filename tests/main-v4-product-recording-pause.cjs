'use strict';
const A=require('node:assert/strict'),R=require(process.env.ADAPTIVE_SOURCE||'../resource/adaptive');
const site='https://example.test',id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),now=1800000000000,sender={tab:{id:7},frameId:0,documentId:'live',url:site+'/'};
const e=(kind,selector=null,signals={modal:false,busy:false,alert:false})=>({kind,selector,signals});
const gap=e('pause-gap'),open=e('open-trigger','body > button:nth-of-type(1)'),file=e('file','body > input:nth-of-type(1)'),submit=e('submit-trigger','body > button:nth-of-type(2)'),result=e('result-container','body > main:nth-of-type(1)');
const flow=[open,file,submit];
function fixture(rows){const c=R.createActionChain(site,7,now,id(1));c.attach(id(2),'live',now+1);const receive=(x,seq)=>c.receive({type:'jingsouActionChain',token:id(2),kind:'event',seq,event:x},sender,now+2+seq);for(const [i,x] of rows.entries())A.equal(receive(x,i+1),true);A.equal(c.receive({type:'jingsouActionChain',token:id(2),kind:'stopped',seq:rows.length,event:null},sender,now+100),true);c.finish('stopped');return {c,trace:c.result(),receive};}
let pass=0,fail=0;function ck(name,fn){try{fn();pass++;console.log('PASS',name)}catch(e){fail++;console.log('FAIL',name,e.message)}}
ck('normal complete unpaused upload still editable',()=>A.equal(R.inferActionChain(fixture(flow).trace).uploadDraft.ready,true));
ck('pause gap recorded and round-trips validated archive',()=>{const x=fixture([open,gap,gap,file,submit]).trace;A.deepEqual(R.validateActionSnapshot(x),x);A.deepEqual(R.actionArchiveRows([{id:id(1),at:now,revision:1,trace:x}],now)[0].trace,R.archiveActionSnapshot(x));A.equal(x.segments[0].events.filter(r=>r.kind==='pause-gap').length,2)});
ck('paused sequence never becomes upload draft',()=>{const x=R.inferActionChain(fixture([open,gap,gap,file,submit]).trace);A.equal(x.uploadDraft.ready,false);A.equal(x.uploadDraft.editable,false);A.equal(x.gaps[0].pausedGap,true);A.equal(x.deployable,false)});
ck('success/recovery evidence cannot bridge pause interval',()=>{const x=fixture([file,e('alert-present',null,{modal:false,busy:false,alert:true}),gap,gap,result,e('alert-cleared')]).trace;A.deepEqual(R.actionEvidenceReview(x).rows,[])});
ck('popup signal cannot be causally compared across pause',()=>{const x=R.inferActionChain(fixture([open,gap,gap,e('click','body > button:nth-of-type(2)',{modal:true,busy:false,alert:false})]).trace);A.equal(x.stages.popup.length,0)});
ck('pause evidence refuses selector or captured webpage state',()=>{for(const bad of [e('pause-gap','body > input:nth-of-type(1)'),e('pause-gap',null,{modal:true,busy:false,alert:false})]){const c=R.createActionChain(site,7,now,id(1));c.attach(id(2),'live',now+1);A.equal(c.receive({type:'jingsouActionChain',token:id(2),kind:'event',seq:1,event:bad},sender,now+2),false)}});
ck('malformed pause archive is rejected',()=>{const x=fixture([gap]).trace,r=x.segments[0].events[0];r.selector='body > input:nth-of-type(1)';r.structureSummary.selector=r.selector;A.throws(()=>R.validateActionSnapshot(x),/记录事件/)});
console.log('TOTAL',pass,'PASS',fail,'FAIL');if(fail)process.exitCode=1;
