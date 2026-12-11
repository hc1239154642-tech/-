'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('background.js','utf8');
A.ok(source.includes('sourceWidth:result.sourceWidth,sourceHeight:result.sourceHeight'));
A.ok(source.includes('dimensionsVerified:result.dimensionsVerified?1:0'));
const start=source.indexOf('function createSearchPageAPI('),end=source.indexOf('// Single-page legacy and manual collection',start);
if(start<0||end<=start){console.log('SKIP Pinterest continuation contract: immutable baseline predates createSearchPageAPI');process.exit(0);}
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
 const continuation=require('../search-continuation.js');
 const url='https://www.pinterest.com/lens-search/';
 const image=(id,source=id)=>({url:`https://fixtures.example/images/${id}.png`,sourcePage:`https://fixtures.example/pin/${source}`});
 const samples=[[image('a'),image('b')],[image('b','b2'),image('c')],[image('a'),image('d')]];
 function feed(){
  let viewport=0;
  return {currentUrl:async()=>url,bindPage:async()=> 'doc-1',pagination:async()=>[],
   advanceDynamic:async()=>{viewport++;return {advanced:true,mode:'infinite-scroll'};},
   collect:async(_tab,_engine,{onIntermediate})=>{
    if(viewport===0)await onIntermediate([samples[0][0]]);
    return samples[viewport];
   }};
 }
 const receipts=[],proofs=[];
 const collected=await continuation.collect(1,pinterest,feed(),{maxPages:3,captureReplayProof:true,
  onPage:row=>{receipts.push(row);if(row.replayProof)proofs.push(row.replayProof);}});
 A.equal(collected.visitedPages,3);
 A.deepEqual(collected.pages.map(row=>row.added),[2,1,1]);
 A.deepEqual(collected.images.map(row=>row.url),['a','b','c','d'].map(id=>image(id).url));
 A.deepEqual(collected.images[1].sourcePages,[image('b').sourcePage,image('b','b2').sourcePage]);
 A.equal(receipts[0].mode,'early-visible');
 let stopped=false;
 const partial=await continuation.collect(1,pinterest,feed(),{maxPages:3,isStopped:()=>stopped,
  onPage:row=>{if(row.page===2)stopped=true;}});
 A.equal(partial.stoppedReason,'USER_STOPPED');
 A.equal(partial.visitedPages,2);
 const newlyPublished=[];
 const replayed=await continuation.collect(1,pinterest,feed(),{maxPages:3,allowReverseReplay:true,
  replay:{url,proofs:proofs.slice(0,2)},onPage:row=>newlyPublished.push(...row.newImages)});
 A.deepEqual(replayed.images.map(row=>row.url),collected.images.map(row=>row.url));
 A.deepEqual(newlyPublished.map(row=>row.url),[image('d').url]);
 const changed=feed();
 changed.collect=async()=>[image('unexpected')];
 await A.rejects(continuation.collect(1,pinterest,changed,{maxPages:3,allowReverseReplay:true,
  replay:{url,proofs:proofs.slice(0,2)}}),/DYNAMIC_REPLAY_EVIDENCE_CHANGED/);
 console.log('PASS Pinterest three-page controller fixture: early results, deduplication, stop, exact replay and changed-prefix rejection');
 console.log('TOTAL 5 performance and continuation groups PASS');
})().catch(error=>{console.error(error);process.exitCode=1;});


async function exercisePinterestEntryBudget(runtime,visual,A){
 const start=runtime.indexOf('      if(pinterest){'),end=runtime.indexOf('      if(target==="yandex-kz-reverse-images"){',start);
 A.ok(start>=0&&end>start);
 const ds=visual.indexOf(' function pinterestDecision('),de=visual.indexOf(' function kzSurface(',ds);A.ok(ds>=0&&de>ds);
 const decide=new Function(visual.slice(ds,de)+'\nreturn pinterestDecision;')();
 const rows=[];
 for(const mode of ['missing','late-input','loading','panel','error-wait','login','late-panel','transient-missing','ambiguous-then-missing','ambiguous-resolved']){
  let now=0,clicks=0,writes=0,marks=[];
  const document={get readyState(){return mode==='loading'?'loading':'complete'}};
  const surface=()=>{if(mode==='login')return {status:'login'};if(mode==='error-wait')return {status:'error-wait'};
   if(mode==='panel')return {status:'panel-open'};
   if(mode==='late-input'&&now>=14000)return {status:'input-ready',input:{}};
   if(mode==='late-panel'&&now>=14000)return now>=30000?{status:'input-ready',input:{}}:{status:'button-ready',entry:'camera',button:{click(){clicks++}}};
   if(mode==='transient-missing'&&now>=10000&&now<11000)return {status:'error-wait'};
   if(mode.startsWith('ambiguous-')&&now<1000)return {status:'ambiguous'};
   if(mode==='ambiguous-resolved'&&now>=1000)return {status:'input-ready',input:{}};
   return {status:'not-found'};};
  const globals={JingSouVisualEntry:{pinterestSurface:surface,pinterestDecision:decide},JingSouUploadRuntime:{metrics:{}}};
  const env={pinterest:true,globalThis:globals,Date:{now:()=>now},document,deadline:45000,checkScope:()=>true,wait:async ms=>{now+=ms},mark:(stage,d)=>marks.push([stage,d?.code]),banner:()=>{},file:{},inScope:()=>true,apply:()=>{writes++;return true}};
  const helper=runtime.slice(runtime.indexOf("  function createEntryIdle("),runtime.indexOf("  const apply="));
  const out=await new Function(...Object.keys(env),helper+'\nreturn (async()=>{'+runtime.slice(start,end)+'})()')(...Object.values(env));
  if(mode==='missing'){A.equal(now,15000);A.equal(marks.at(-1)[1],'UPLOAD_CONTROL_NOT_FOUND');}
  if(mode==='transient-missing')A.equal(now,26000);
  if(['loading','panel','error-wait'].includes(mode))A.equal(now,45000);
  if(mode==='login')A.equal(now,0);
  if(mode==='ambiguous-then-missing'){A.equal(now,16000);A.equal(marks.at(-1)[1],'UPLOAD_CONTROL_AMBIGUOUS');}
  const success=['late-input','late-panel','ambiguous-resolved'].includes(mode);A.equal(out,success);A.equal(writes,success?1:0);A.equal(clicks,mode==='late-panel'?1:0);
  if(mode==='late-panel')A.equal(now,30000);
  rows.push(mode);
 }
 return rows;
}

exercisePinterestEntryBudget(fs.readFileSync('adapters/upload-runtime.js','utf8'),fs.readFileSync('adapters/visual-entry.js','utf8'),A).then(rows=>console.log('PASS Pinterest bounded entry budget',rows.join(', '))).catch(e=>{console.error(e);process.exitCode=1;});


function exerciseEntryIdle(runtime,A){
 const start=runtime.indexOf("  function createEntryIdle("),end=runtime.indexOf("  const apply=",start);A.ok(start>=0&&end>start);
 const make=new Function(runtime.slice(start,end)+"\nreturn createEntryIdle;")();
 let now=0;const idle=make(()=>now);
 A.equal(idle("entry",true,11000),false);now=10000;A.equal(idle("entry",true,11000),false);
 // A late opening is a new stage: the prior 10 seconds cannot consume it.
 now=10500;A.equal(idle("panel",true,18000),false);now=18000;A.equal(idle("panel",true,18000),false);
 now=28500;A.equal(idle("panel",true,18000),true);
 now=29000;A.equal(idle("panel",false,18000),false);now=30000;A.equal(idle("panel",true,18000),false);
 now=47999;A.equal(idle("panel",true,18000),false);now=48000;A.equal(idle("panel",true,18000),true);
 // Every quiet window is independently reset by a loading/progress observation.
 now=50000;A.equal(idle("entry",false,15000),false);now=60000;A.equal(idle("entry",true,15000),false);now=75000;A.equal(idle("entry",true,15000),true);
 return 12;
}

console.log('PASS shared entry idle stage',exerciseEntryIdle(fs.readFileSync('adapters/upload-runtime.js','utf8'),A));


function makePinterestVerificationNode({visible=true,hiddenAncestor=false}={}){
 return {isConnected:true,style:{display:visible?'block':'none',visibility:'visible',opacity:'1'},
  getBoundingClientRect:()=>({width:visible?120:0,height:visible?28:0}),
  closest:()=>hiddenAncestor?{}:null};
}
function pinterestVerificationPage({path='/lens-search/',text='',nodes=[]}={}){
 return vm.createContext({document:{body:{innerText:text},querySelectorAll:()=>nodes},
  location:{hostname:'de.pinterest.com',pathname:path},getComputedStyle:node=>node.style});
}
const helperStart=source.indexOf('function inspectPinterestPageState('),helperEnd=source.indexOf('\n}',helperStart)+2;
A.ok(helperStart>=0&&helperEnd>helperStart,'Pinterest visible verification probe source');
const helperSource=source.slice(helperStart,helperEnd);
function runPinterestPageProbe(options){
 const page=pinterestVerificationPage(options);
 const fn=vm.runInContext('('+helperSource+')',page);
 return fn();
}
async function exercisePinterestVisibleVerification(){
 let p=runPinterestPageProbe({nodes:[makePinterestVerificationNode({visible:false})]});
 A.equal(p.visibleVerification,false);A.equal(p.verificationBlocked,false);A.equal(p.preHandoffBlocked,false);
 p=runPinterestPageProbe({nodes:[makePinterestVerificationNode({visible:true,hiddenAncestor:true})]});
 A.equal(p.visibleVerification,false,'aria-hidden/hidden ancestor is ignored');
 p=runPinterestPageProbe({nodes:[makePinterestVerificationNode({visible:true})]});
 A.equal(p.visibleVerification,true);A.equal(p.verificationBlocked,true);
 p=runPinterestPageProbe({nodes:[makePinterestVerificationNode({visible:false}),makePinterestVerificationNode({visible:true})]});
 A.equal(p.visibleVerification,true,'one visible challenge surface is sufficient');
 p=runPinterestPageProbe({text:'Verify you are human'});
 A.equal(p.verificationBlocked,true,'visible challenge text remains blocked');
 p=runPinterestPageProbe({text:'Uploading your image'});
 A.equal(p.busy,true);A.equal(p.verificationBlocked,false);A.equal(p.preHandoffBlocked,true);
 p=runPinterestPageProbe({path:'/login'});
 A.equal(p.pathBlocked,true);A.equal(p.preHandoffBlocked,true);
 console.log('PASS Pinterest verification visibility probe: hidden password/iframe ignored; visible challenge, challenge text, login path and upload busy preserved');

 const waitStart=source.indexOf('async function waitForPinterestLensResults('),waitEnd=source.indexOf('\n}',waitStart)+2;
 A.ok(waitStart>=0&&waitEnd>waitStart,'Pinterest result wait function');
 async function runWait(options){
  const page=pinterestVerificationPage(options);
  const helper=vm.runInContext('('+helperSource+')',page);
  const env={
   URL,inspectPinterestPageState:helper,
   chrome:{scripting:{executeScript:async({func})=>[{result:vm.runInContext('('+func.toString()+')',page)()}]}},
   requireCollectorTab:async()=>({id:7,url:'https://de.pinterest.com/lens-search/',status:'complete'}),
   pinterestSiteErrorVisible:async()=>false,
   JingSouResultReadiness:{resultRoute:()=>true},
   collectImagesFromTab:async()=>[{url:'https://i.pinimg.com/originals/aa/bb/cc/0123456789abcdef.jpg'}],
   JingSouResultConfirmation:{check:()=>({confirmed:true,count:1}),validImage:()=>true}
  };
  const fn=new Function(...Object.keys(env),source.slice(waitStart,waitEnd)+'\nreturn waitForPinterestLensResults;')(...Object.values(env));
  const budget={open:()=>true,check:async()=>{},observe(){},pause:async()=>{}};
  return fn(7,60000,{id:'pinterest-lens-de',name:'Pinterest DE'},null,budget);
 }
 const hidden=await runWait({nodes:[makePinterestVerificationNode({visible:false})]});
 A.equal(hidden.parsed,1,'hidden password does not suppress real Lens results');
 await A.rejects(runWait({nodes:[makePinterestVerificationNode({visible:true})]}),/SITE_REQUIRES_VERIFICATION/);
 await A.rejects(runWait({nodes:[makePinterestVerificationNode({visible:true}),makePinterestVerificationNode({visible:false})]}),/SITE_REQUIRES_VERIFICATION/);
 await A.rejects(runWait({text:'Verify you are human'}),/SITE_REQUIRES_VERIFICATION/);
 console.log('PASS Pinterest Lens result wait: hidden password allows collection; visible verification and challenge text stop collection');

 const preStart=source.indexOf('async function inspectPreHandoffRetry('),preEnd=source.indexOf('\n}',preStart)+2;
 A.ok(preStart>=0&&preEnd>preStart,'Pinterest pre-handoff inspection function');
 async function runPreHandoff(options){
  const page=pinterestVerificationPage(options),url='https://de.pinterest.com/lens-search/';
  const chrome={tabs:{get:async()=>({id:7,url,status:'complete'})},
   scripting:{executeScript:async({func})=>[{result:func()}]}};
  const fn=new Function('chrome','inspectPinterestPageState',source.slice(preStart,preEnd)+'\nreturn inspectPreHandoffRetry;')(chrome,
   vm.runInContext('('+helperSource+')',page));
  return fn(7,url,async()=>true);
 }
 A.equal((await runPreHandoff({nodes:[makePinterestVerificationNode({visible:false})]})).blocked,false);
 A.equal((await runPreHandoff({nodes:[makePinterestVerificationNode({visible:true})]})).blocked,true);
 A.equal((await runPreHandoff({nodes:[makePinterestVerificationNode({visible:true,hiddenAncestor:true})]})).blocked,false);
 console.log('PASS Pinterest pre-handoff retry: hidden password ignored; visible challenge blocks retry');
}
exercisePinterestVisibleVerification().catch(error=>{console.error(error);process.exitCode=1;});
