'use strict';
const A=require('node:assert/strict'),V=require('node:vm'),R=require('../resource/collector');
const from='https://example.test/search?q=a&page=1',to='https://example.test/search?q=a&page=2';
let pass=0;
async function test(mode,ok=false){
 let url=from,doc='d1',moves=0,calls=0;
 const chrome={tabs:{get:async()=>({id:7,url,status:'complete',...(mode==='pending'?{pendingUrl:to}:{})}),update:async()=>{throw Error('unsafe tab-wide update');}},scripting:{executeScript:async({target,func,args})=>{
  calls++;A.deepEqual(target,{tabId:7,documentIds:['d1']});
  if(mode==='reload')doc='d2';if(mode==='route')url=from+'&other=1';
  if(target.documentIds[0]!==doc)throw Error('missing document');
  const w={};w.top=mode==='subframe'?{}:w;
  const location={href:url,assign:x=>{moves++;url=x;}};
  const result=V.runInNewContext('('+func.toString()+')(...args)',{location,window:w,document:{prerendering:mode==='prerender',visibilityState:'hidden'},args});
  if(mode==='lost')throw Error('receipt lost');
  return [{frameId:0,documentId:mode==='bad-receipt'?'d2':doc,result}];
 }}};
 const run=()=>R.navigateBound(chrome,7,from,mode==='cross-origin'?'https://evil.test/search?page=2':to,mode==='no-id'?null:'d1');
 if(ok)A.equal(await run(),true);else await A.rejects(run(),/RESULT_CONTEXT_CHANGED|PAGE_NAVIGATION_FAILED/);
 A.equal(moves,['valid','lost','bad-receipt'].includes(mode)?1:0);A.ok(calls<=1);console.log('PASS',++pass,mode);
}
(async()=>{for(const m of ['valid','reload','route','subframe','prerender','pending','lost','bad-receipt','cross-origin','no-id'])await test(m,m==='valid');console.log('TOTAL',pass,'PASS');})().catch(e=>{console.error(e);process.exitCode=1});
