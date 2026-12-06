'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('background.js','utf8');
A.ok(source.includes('sourceWidth:result.sourceWidth,sourceHeight:result.sourceHeight'));
A.ok(source.includes('dimensionsVerified:result.dimensionsVerified?1:0'));
const start=source.indexOf('function createSearchPageAPI('),end=source.indexOf('// Single-page legacy and manual collection',start);
A.ok(start>=0&&end>start);
const calls=[];
const apiContext=vm.createContext({
 collectImagesFromTab:async(_tab,_engine,options)=>{calls.push({kind:'single',options});return [];},
 collectImagesWithStability:async(_tab,_engine,options)=>{calls.push({kind:'stable',options});return [];},
 inspectResultPagination(){},advanceSearchResultContent(){},
 ResourceCollector:{navigateBound(){},waitNavigationBound(){}},bindSearchPage(){},chrome:{},URL
});
vm.runInContext(source.slice(start,end),apiContext);
const api=apiContext.createSearchPageAPI();
const pinterest={id:'pinterest-lens',category:'reverse',template:'https://www.pinterest.com/lens-search/'};
const google={id:'google-lens',category:'reverse',template:'https://lens.google.com/search'};
const bing={id:'bing-visual',category:'reverse',template:'https://www.bing.com/images/searchbyimage'};
(async()=>{
 for(const mode of ['first','next-link','load-more','infinite-scroll'])
  await api.collect(1,pinterest,{mode,expectedUrl:'https://www.pinterest.com/lens-search/',documentId:'doc-1'});
 A.equal(calls.length,4);
 A.deepEqual(calls.map(x=>[x.options.primeScroll,x.options.resumeSweep]),[[true,false],[false,false],[false,false],[false,false]]);
 calls.length=0;
 await api.collect(1,google,{mode:'load-more',expectedUrl:'https://lens.google.com/search?vsrid=google_12345678',documentId:'doc-1'});
 await api.collect(1,bing,{mode:'load-more',expectedUrl:'https://www.bing.com/search?bcid=bing_12345678&FORM=SBIIRP',documentId:'doc-1'});
 A.deepEqual(calls.map(x=>[x.options.primeScroll,x.options.resumeSweep]),[[true,true],[false,true]]);
 console.log('PASS Pinterest full sweep only on initial page; continuation reads one incremental viewport');
 console.log('PASS Google Lens and Bing sweep behavior preserved');
 function advanceHarness(engine,url){
  const waits=[],root={scrollTop:0,scrollHeight:5000,clientHeight:800,dispatchEvent(){}};
  const cardsSelector=engine.id.startsWith('pinterest')?"a[href*='/pin/'] img,[data-test-id=pinWrapper]:has(a[href*='/pin/']):has(img)":engine.id.startsWith('bing')?"a.iusc,[data-itemid],[class*='imgpt'],[class*='visual'][class*='result']":"";
  const doc={scrollingElement:root,documentElement:root,body:{innerText:''},querySelectorAll(selector){
   if(selector===cardsSelector)return [{},{},{}];
   if(selector==='button,[role=button]')return [];
   return [];
  }};
  const ctx=vm.createContext({
   URL,URLSearchParams,Event:class{},location:{href:url,hostname:new URL(url).hostname,pathname:new URL(url).pathname,search:new URL(url).search},
   document:doc,innerHeight:800,getComputedStyle:()=>({overflowY:'auto',visibility:'visible',display:'block'}),
   setTimeout:(fn,ms)=>{waits.push(ms);Promise.resolve().then(fn);return waits.length;},clearTimeout(){},
   JingSouResultReadiness:{resultRoute:()=>true},
   requireCollectorTab:async()=>({id:1,url}),
   executePageScript:async(_tab,_receipt,spec)=>[{result:await spec.func(...spec.args)}]
  });
  const a=source.indexOf('async function advanceSearchResultContent('),b=source.indexOf('\nasync function requireCollectorTab(',a);
  A.ok(a>=0&&b>a);
  vm.runInContext(source.slice(a,b),ctx);
  return {run:()=>ctx.advanceSearchResultContent(1,engine,{url,documentId:'doc-1'}),waits,root};
 }
 const p=advanceHarness(pinterest,'https://www.pinterest.com/lens-search/');
 const pResult=await p.run();A.equal(pResult.advanced,true);A.equal(pResult.unverifiedDomChange,true);A.deepEqual(p.waits,[450,450,450,450]);A.equal(p.root.scrollTop,576);
 const b=advanceHarness(bing,'https://www.bing.com/images/searchbyimage');
 const bResult=await b.run();A.equal(bResult.advanced,true);A.deepEqual(b.waits,[650,650,650,650,650]);
 console.log('PASS Pinterest dynamic wait is bounded at 1.8s while Bing timing remains unchanged');
 console.log('TOTAL 4 performance assertions PASS');
})().catch(error=>{console.error(error);process.exitCode=1;});
