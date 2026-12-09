'use strict';
const A=require('node:assert/strict'),R=require('../resource/collector'),D=require('../search-continuation'),U=require('../adapters/upload-result-session');
const from='https://example.test/search?q=a&page=1',next='https://example.test/search?q=a&page=2';
let n=0;
async function run(mode,ok){
 let ticks=0,clock=0,actions=0;
 const state=()=>{if(mode==='timeout'||ticks<2)return {url:from,status:'complete'};if(mode==='redirect')return {url:'https://example.test/other',status:'complete'};if(mode==='pending')return {url:from,status:'loading',pendingUrl:'https://example.test/other'};return {url:next,status:'complete'};};
 const chrome={tabs:{get:async()=>({id:7,...state()})},scripting:{executeScript:async({target})=>{actions++;const documentId=mode==='same-document'?'old':'new';return [{frameId:0,documentId,result:state().url}];}}};
 const p=R.waitNavigationBound(chrome,7,from,next,'old',{timeoutMs:600,clock:()=>clock,sleep:async ms=>{clock+=ms;ticks++;}});
 if(ok){A.deepEqual(await p,{documentId:'new'});A.ok(ticks>=2);A.ok(actions>=1);}else await A.rejects(p,/RESULT_CONTEXT_CHANGED|PAGE_NAVIGATION_FAILED/);
 if(['timeout','redirect','pending'].includes(mode))A.equal(actions,0);
 console.log('PASS',++n,mode);
}
(async()=>{
 for(const m of ['valid','timeout','redirect','pending','same-document'])await run(m,m==='valid');
 for(const lateStage of ['tab','document']){
  let clock=0;
  const chrome={
   tabs:{get:async()=>{if(lateStage==='tab')clock=601;return {id:7,url:next,status:'complete'};}},
   scripting:{executeScript:async()=>{clock=601;return [{frameId:0,documentId:'new',result:next}];}},
  };
  await A.rejects(R.waitNavigationBound(chrome,7,from,next,'old',{timeoutMs:600,clock:()=>clock}),/PAGE_NAVIGATION_FAILED/);
  console.log('PASS',++n,'late navigation evidence rejected',lateStage);
 }
 for(const reload of [false,true]){
  let url=from,doc='old',reads=0;
  const api={currentUrl:async()=>url,bindPage:async(_t,u,expected)=>{A.equal(u,url);if(expected&&expected!==doc)throw Error('RESULT_CONTEXT_CHANGED');return doc;},collect:async()=>{reads++;return [{url:'https://img.test/'+doc}];},pagination:async()=>[{href:next,next:true}],navigate:async()=>{url=next;doc='new';},ready:async(_t,target,previous,ctx)=>{A.equal(target,next);A.equal(previous,from);A.equal(ctx.documentId,'old');return {documentId:'new'};},delay:async()=>{if(reload)doc='reloaded';}};
  const wrapped=U.wrap(api,{bind:()=>{},current:async()=>url,route:async()=>url,accept:async x=>x});
  const r=await D.collect(7,{id:'bing-visual'},wrapped,{maxPages:2});A.equal(reads,reload?1:2);A.equal(r.stoppedReason,reload?'RESULT_CONTEXT_CHANGED':'PAGE_LIMIT');console.log('PASS',++n,'ready receipt bound to next read, reload='+reload);
 }
 for(const invalid of [undefined,null,true,{}, {documentId:''},{documentId:'old'}]){
  let url=from,doc='old',reads=0;
  const api={currentUrl:async()=>url,bindPage:async(_t,u,expected)=>{A.equal(u,url);if(expected&&expected!==doc)throw Error('RESULT_CONTEXT_CHANGED');return doc;},collect:async()=>{reads++;return [{url:'https://img.test/'+doc}];},pagination:async()=>[{href:next,next:true}],navigate:async()=>{url=next;doc='replacement';},ready:async()=>invalid};
  const r=await D.collect(7,{id:'bing-visual'},api,{maxPages:2});A.equal(reads,1);A.equal(r.stoppedReason,'RESULT_CONTEXT_CHANGED');console.log('PASS',++n,'missing/invalid bound navigation receipt',JSON.stringify(invalid));
 }
 console.log('TOTAL',n,'PASS');
})().catch(e=>{console.error(e);process.exitCode=1;});
