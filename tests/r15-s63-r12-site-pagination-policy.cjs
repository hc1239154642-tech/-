'use strict';
const A=require('node:assert/strict');
require('../adapters/result-rules.js');
const S=require('../search-continuation.js');
let pass=0,fail=0;
async function test(name,fn){try{await fn();pass++;console.log('PASS',pass,name);}catch(e){fail++;console.log('FAIL',name,e.message);}}
async function run(engine,url,candidates){let advanced=0,navigated=0,policySeen=null;const api={currentUrl:async()=>url,collect:async()=>[{url:'https://img.example/result.jpg',originalUrl:'https://img.example/result.jpg',engineId:engine.id}],pagination:async()=>candidates,advanceDynamic:async(_tab,_engine,context)=>{advanced++;policySeen=context.continuationPolicy;return {advanced:false,reason:'SCROLL_AT_END'};},navigate:async()=>{navigated++;},ready:async()=>true};const result=await S.collect(1,engine,api,{maxPages:3});return {result,advanced,navigated,policySeen};}
(async()=>{
 await test('Lenso is explicitly expand-only, not generic click policy',()=>A.equal(S.continuationPolicy({id:'lenso'}),'expand-only'));
 await test('Lenso dynamic dispatch carries its site policy to the adapter callback',async()=>{const x=await run({id:'lenso',category:'reverse'},'https://lenso.ai/zh/results/abc',[]);A.equal(x.advanced,1);A.equal(x.policySeen,'expand-only');A.equal(x.navigated,0);});
 await test('Lenso never follows an unverified explicit next link as a page number',async()=>{const x=await run({id:'lenso',category:'reverse'},'https://lenso.ai/zh/results/abc?page=1',[{href:'https://lenso.ai/zh/results/abc?page=2',next:true}]);A.equal(x.advanced,0);A.equal(x.navigated,0);A.equal(x.result.stoppedReason,'SITE_POLICY_DYNAMIC_ONLY');});
 for(const id of ['saucenao','ascii2d','iqdb','tineye'])await test(id+' never guesses a dynamic page/scroll action',async()=>{const url=id==='saucenao'?'https://saucenao.com/search.php?db=999':id==='ascii2d'?'https://ascii2d.net/search/color/abc':id==='iqdb'?'https://iqdb.org/?url=https%3A%2F%2Fexample.com%2Fa.jpg':'https://tineye.com/search/abc';const x=await run({id,category:'reverse'},url,[]);A.equal(x.advanced,0);A.equal(x.result.stoppedReason,'PAGINATION_POLICY_REVIEW');});
 await test('Ascii2D color-to-bovw mode link is rejected as pagination',()=>{const url='https://ascii2d.net/search/color/abc';const modeSwitchLink={href:'https://ascii2d.net/search/bovw/abc',label:'Feature search',next:false};A.equal(S.nextPage(url,[modeSwitchLink]),null);});
 console.log('TOTAL',pass,'PASS',fail,'FAIL');if(fail)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});
