'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),Manual=require('../visual-v4/manual-handoff.js'),Bridge=require('../visual-v4/manual-learning-bridge.js');
const bg=fs.readFileSync('background.js','utf8'),start=bg.indexOf('async function openManualVisualHandoff('),end=bg.indexOf('\nchrome.runtime.onMessage.addListener',start);A.ok(start>=0&&end>start);
const source=bg.slice(start,end),id='v4-stocksy',base='chrome-extension://abcdefghijklmnop/';
const row={id,name:'Stocksy',category:'design',registryClass:'candidate',registryStatus:'pending-review',mode:'manual',enabled:false,executable:false,home:'https://www.stocksy.com/',source:'https://support.stocksy.com/hc/en-us/articles/38721202824340-Can-I-do-a-Visual-Search'};
const registry={pendingCandidates:[row],get:key=>key===id?row:null},expansion={handoff:(_rows,key)=>key===id?{id,home:row.home,source:row.source,instruction:'只允许人工上传；不是全网反搜。',status:'MANUAL_ONLY',limits:{}}:null};
function fixture({session=true,tab={id:7,windowId:2},senderUrl=base+'options.html'}={}){
 let calls=[],local={},sessionData={};const locks={request:async(_key,fn)=>fn()};
 const storage={local:{get:async key=>({[key]:local[key]}),set:async value=>Object.assign(local,structuredClone(value))}};
 if(session)storage.session={get:async key=>({[key]:structuredClone(sessionData[key])}),set:async value=>Object.assign(sessionData,structuredClone(value))};
 const chrome={runtime:{id:'abcdefghijklmnop',getURL:path=>base+String(path||'').replace(/^\//,'')},tabs:{create:async opts=>{calls.push(opts);return calls.length===1?tab:{id:8,windowId:2};}},storage};
 const run=new Function('JingSouManualHandoff','JingSouManualLearningBridge','JingSouEngineRegistry','V4Expansion','chrome','navigator','Date','Error','URL','crypto',source+';return openManualVisualHandoff;');
 return {calls,sessionData,call:()=>run(Manual,Bridge,registry,expansion,chrome,{locks},Date,Error,URL,globalThis.crypto)(id,{id:'abcdefghijklmnop',url:senderUrl})};
}
(async()=>{
 let f=fixture(),out=await f.call();A.equal(out.learningOpened,true);A.equal(out.learnerTabId,8);A.equal(out.tabId,7);A.equal(out.automatedUpload,false);A.equal(out.automatedSubmit,false);A.equal(out.automatedCollection,false);
 A.equal(f.calls.length,2);A.deepEqual(f.calls[0],{url:row.home,active:true});A.equal(f.calls[1].active,false);A.equal(f.calls[1].openerTabId,7);
 const learnerUrl=new URL(f.calls[1].url);A.equal(learnerUrl.searchParams.get('tab'),'7');const token=learnerUrl.searchParams.get('manualHandoff');
 const context=await Bridge.read({get:async key=>({[key]:f.sessionData[key]})},token,7);A.equal(context.candidateId,id);A.equal(context.formalExecutorEligible,false);
 f=fixture({session:false});out=await f.call();A.equal(out.learningOpened,false);A.equal(out.learnerTabId,undefined);A.equal(f.calls.length,1);
 f=fixture({senderUrl:base+'popup.html'});await A.rejects(f.call(),/调用来源无效/);A.equal(f.calls.length,0);
 f=fixture({tab:{}});await A.rejects(f.call(),/官方页面打开未确认/);A.equal(f.calls.length,1);
 console.log('TOTAL 11 PASS; official page + background learner tab, tab-bound token, safe fallback and sender/target rejection');
})().catch(e=>{console.error(e);process.exitCode=1;});
