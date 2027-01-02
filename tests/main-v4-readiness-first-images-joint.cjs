'use strict';
const fs=require('node:fs'),path=require('node:path');
async function exercise(bg,provider){
 const rows=[],test=async(n,f)=>{try{await f();rows.push({name:n,pass:true})}catch(e){rows.push({name:n,pass:false,error:String(e.message||e)})}},ok=(x,m)=>{if(!x)throw Error(m||"assertion")},eq=(x,y)=>ok(JSON.stringify(x)===JSON.stringify(y),JSON.stringify([x,y]));const module={exports:{}};
 new Function("module","globalThis",provider)(module,{});const P=module.exports;
 const image={url:"https://images.example.com/first.jpg",engineId:"bing-visual"};
 for(const [id,family,kind] of [["bing-visual","bing","visual"],["google-lens","google","visual"],["pinterest-lens","pinterest","pinterest"],["lenso","other","route"],["yandex","yandex","yandex"]])await test("first cards preserved "+id,async()=>{const result={images:[{...image,engineId:id}]},stages=[],io={onStage:x=>stages.push(x),[kind]:async()=>result};const out=await P.run({engine:{id,category:"reverse"},capability:{family,trustedUpload:true},local:true,mode:"live"},io);eq(out.first,result);eq(stages.at(-1),"RESULT_READY")});
 await test("legacy hint alone does not become first image batch",async()=>{const r=await P.run({engine:{id:"bing-visual",category:"reverse"},capability:{family:"bing",trustedUpload:true},local:true},{visual:async()=>({ready:true})});eq(r.first,null)});
 const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);ok(i>=0&&j>i,"missing "+a);return s.slice(i,j)};
 const helper=bg.includes("async function readBoundReadinessImages(")?cut(bg,"async function readBoundReadinessImages(","async function waitForVisualSearchResults("):"";
 const visual=cut(bg,"async function waitForVisualSearchResults(","\nasync function ");
 for(const mode of ["normal","empty","old-baseline","foreign","cancelled","changed-document","loading","not-result-route"])await test("bound visual readiness "+mode,async()=>{
   let now=0,calls=0,accepted=0,published=0;const engine={id:"bing-visual",name:"Bing"},url="https://www.bing.com/search?bcid=123";
   const tab={id:1,url:mode==="not-result-route"?"https://www.bing.com/images":url,status:mode==="loading"?"loading":"complete"};
   const session={current:async()=>{if(mode==="cancelled")throw Error("TASK_CHANGED");return tab.url},capture:async u=>({url:u,documentId:"d"}),accept:async imgs=>{accepted++;if(mode==="changed-document")throw Error("RESULT_CONTEXT_CHANGED");return ["old-baseline","foreign"].includes(mode)?[]:imgs},assertPublish:async()=>{published++}};
   const env={Date:{now:()=>now},setTimeout:f=>{now+=1200;f()},requireCollectorTab:async()=>tab,chrome:{tabs:{get:async()=>tab},scripting:{executeScript:async()=>[]}},executePageScript:async(_tabId,binding,spec)=>{if(binding.expectedUrl!==url||binding.documentId!=="d")throw Error("RESULT_CONTEXT_CHANGED");if(spec.args?.[0]!=="bing-visual"||spec.args?.[2]!==true)throw Error("BING_PREFLIGHT_ARGUMENT_MISMATCH");return [{frameId:0,documentId:"d",result:{ready:true,bingResultEvidence:true,bingVisualSurface:true,url:binding.expectedUrl}}]},executeReadAfterNavigation:async()=>[{result:{ready:true,url:tab.url}}],inspectVisualSearchResults:()=>{},JingSouResultReadiness:{resultRoute:(_e,u)=>u===url},collectImagesFromTab:async(_t,_e,opts)=>{calls++;if(mode==="normal")eq(opts,{primeScroll:false,expectedUrl:url,documentId:"d"});return mode==="empty"?[]:[image]},JingSouResultConfirmation:{validImage:x=>!!x?.url,check:({images})=>({confirmed:images.length>0,count:images.length})},URL:class{constructor(u){this.href=u;this.hostname="www.bing.com";this.pathname="/search"}},isTransientFrameRemoved:()=>false,console:{warn(){}}};
   const fn=new Function(...Object.keys(env),helper+visual+"\nreturn waitForVisualSearchResults;")(...Object.values(env));let result,error;try{result=await fn(1,engine,2400,"https://www.bing.com/images",session)}catch(e){error=e}if(mode==="normal"){eq(result?.images,[image]);eq(calls,1);eq(accepted,1);eq(published,1)}else{ok(error,"must not report ready");eq(published,0);if(["cancelled","loading","not-result-route"].includes(mode))eq(calls,0)}
 });
 return rows;
}
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
exercise(read('background.js'),read('adapters/provider-readiness.js')).then(rows=>{for(const r of rows)console.log(r.pass?'PASS':'FAIL',r.name,r.error||'');if(rows.some(r=>!r.pass))process.exitCode=1}).catch(e=>{console.error(e);process.exitCode=1});


async function exerciseTrAdaptiveReadiness(bg,A){
 const i=bg.indexOf('async function waitForYandexFirstResults('),j=bg.indexOf('// R3.10:',i);A.ok(i>=0&&j>i);
 const entry='https://yandex.com.tr/gorsel/search?rpt=imageview',result=entry+'&cbir_id=fixture-123456',engine={id:'yandex-tr',category:'reverse'},img={url:'https://example.test/a.jpg',engineId:'yandex-tr'};
 for(const mode of ['fast','late-route','no-route','no-cards','pending','context-changed','early-route-slow-media']){
  let now=0,reads=0,published=0;const routeAt=['fast','early-route-slow-media'].includes(mode)?0:44000;
  const tab=()=>({id:7,url:now>=routeAt&&mode!=='no-route'?result:entry,status:mode==='pending'&&now<60000?'loading':'complete',...(mode==='pending'&&now>=routeAt&&now<60000?{pendingUrl:result}:{})});
  const env={Date:{now:()=>now},setTimeout:f=>{now+=650;f()},chrome:{tabs:{get:async()=>tab()}},requireCollectorTab:async()=>tab(),JingSouResultReadiness:{resultRoute:(_id,u)=>u===result},collectImagesFromTab:async()=>{reads++;return mode==='no-cards'||now<(mode==='fast'?0:mode==='early-route-slow-media'?80000:52000)?[]:[img]},JingSouResultConfirmation:{validImage:()=>true,check:({images})=>({confirmed:images.length>0,count:images.length})},inspectCollectorSnapshot:async()=>({})};
  const session={current:async()=>{},capture:async u=>({url:u,documentId:'doc'}),accept:async a=>{if(mode==='context-changed')throw Error('RESULT_CONTEXT_CHANGED');return a},assertPublish:async()=>{published++}};
  const wait=new Function(...Object.keys(env),bg.slice(i,j)+'\nreturn waitForYandexFirstResults;')(...Object.values(env));
  let out,error;try{out=await wait(7,engine,45000,{session})}catch(e){error=e}
  if(['fast','late-route','pending','early-route-slow-media'].includes(mode)){A.equal(out?.ready,true);A.equal(published,1);A.ok(mode==='fast'?now===0:mode==='early-route-slow-media'?now>=80000&&now<81000:now>45000&&now<65000);}
  else{A.ok(error);A.equal(published,0);if(mode==='no-route'){A.ok(now>=45000&&now<46000);A.equal(reads,0)}if(mode==='no-cards')A.ok(now>=95000&&now<96000);if(mode==='context-changed')A.match(String(error),/RESULT_CONTEXT_CHANGED/);}
 }
 console.log('PASS TR adaptive readiness: early result, late route, pending navigation, bounded empty and context fence');
}

exerciseTrAdaptiveReadiness(read('background.js'),require('node:assert/strict')).catch(e=>{console.error(e);process.exitCode=1});


async function exerciseActualTrPlan(provider,A){
 const m={exports:{}};new Function('module','globalThis',provider)(m,{});const P=m.exports;
 const rows=[];
 for(const [id,family,mode,local,trusted,handoffStatus,budget] of [
  ['yandex-tr','yandex','live',true,false,'input-set',45000],
  ['yandex-tr','yandex','retry',true,false,'input-set',45000],
  ['yandex-tr','yandex','batch',true,false,'input-set',95000],
  ['yandex-tr','yandex','live',true,false,'unverified',95000],
  ['yandex-tr','yandex','live',false,false,'input-set',95000],
  ['yandex-kz','yandex','live',true,false,'input-set',95000],
  ['google-lens','google','live',true,false,'input-set',60000],
  ['bing-visual','bing','live',true,false,'input-set',60000],
  ['pinterest-lens','pinterest','live',true,false,'input-set',60000]
 ]){
  const ctx={engine:{id,category:'reverse'},capability:{family,trustedUpload:true},mode,local,trusted,handoffStatus};
  const kind=family==='yandex'?'yandex':family==='pinterest'?'pinterest':'visual';
  let called=0;const out=await P.run(ctx,{[kind]:async(ms)=>{called++;A.equal(ms,budget);return {images:[{url:'https://example.test/a.jpg'}]}}});
  A.equal(called,1);A.equal(out.plan.timeoutMs,budget);A.equal(out.first.images.length,1);rows.push([id,mode,handoffStatus,budget]);
 }
 return rows;
}

exerciseActualTrPlan(read('adapters/provider-readiness.js'),require('node:assert/strict')).then(rows=>console.log('PASS actual provider plan',rows.length)).catch(e=>{console.error(e);process.exitCode=1});


async function exerciseUnifiedBudget(provider,capabilities,catalog,A){
 const load=s=>{const m={exports:{}};new Function("module","globalThis",s)(m,{});return m.exports};
 const P=load(provider),C=load(capabilities),engines=new Function(catalog+"\nreturn ENGINE_CATALOG;")();
 const counts={};let total=0,blocked=0;
 for(const e of engines)for(const mode of ["live","retry","batch"]){
  if(!C.preflight(e,"").ok){blocked++;continue;}
  for(const local of e.category==="reverse"?[false,true]:[false]){
   const ctx={engine:e,capability:C.describe(e),mode,local,handoffStatus:local?"input-set":""},plan=P.plan(ctx);
   A.ok(["visual","yandex","pinterest","route","adaptive"].includes(plan.kind));
   let calls=0;const cb=async(...args)=>{calls++;const b=plan.kind==="yandex"?args[1].budget:plan.kind==="visual"||plan.kind==="pinterest"?args[1]:args[0];A.ok(b.open());return {ready:true,media:true}};
   await P.run(ctx,{routeMs:30000,visual:cb,yandex:cb,pinterest:cb,route:cb,adaptive:cb});A.equal(calls,1);
   total++;counts[plan.kind]=(counts[plan.kind]||0)+1;
  }
 }
 for(const mode of ["fast","stall","progress","loading","repeated","cancel","late-route","late-loading","boundary-route"]){
  let now=0,current=true,extensions=0;const b=P.makeBudget({softMs:10000,hardMs:30000,clock:()=>now,sleep:async ms=>{now+=ms},isCurrent:()=>current,onProgress:()=>extensions++});
  if(mode==="fast"){A.ok(b.open());A.equal(now,0);continue;}
  if(mode==="cancel"){current=false;await A.rejects(()=>b.pause(1000),/TASK_CHANGED/);continue;}
  if(["late-route","late-loading","boundary-route"].includes(mode)){now=mode==="boundary-route"?10000:11000;b.observe({route:mode!=="late-loading",loading:mode==="late-loading"});A.equal(b.open(),false);A.equal(b.remaining(),0);A.equal(extensions,0);continue;}
  while(b.open()){if(mode==="progress"&&now>=9000||mode==="repeated")b.observe({route:true});if(mode==="loading")b.observe({loading:true});await b.pause(1000);}
  A.equal(now,mode==="stall"?10000:30000);A.equal(extensions,mode==="stall"?0:1);
 }
 return {catalog:engines.length,total,counts,blocked};
}
async function exerciseGenericAdaptive(bg,provider,A,URLClass=URL){
 const m={exports:{}};new Function("module","globalThis",provider)(m,{});const P=m.exports;
 const i=bg.indexOf("async function waitForAdaptiveSearchPage("),j=bg.indexOf("async function recoverCurrentResult(",i);A.ok(i>=0&&j>i);
 for(const mode of ["fast","late","empty","foreign","loading","cancel","changed-document","legacy","legacy-empty"]){
  let now=0,reads=0;const url="https://example.test/search?q=x",engine={id:"fixture",category:mode.startsWith("legacy")?"reverse":"keyword"};
  const tab=()=>({url:mode==="foreign"?"https://foreign.test/":url,status:mode==="loading"?"loading":"complete"});
  const categoryHelperStart=bg.indexOf("function isKeywordSearchCategory(category){"),categoryHelperEnd=bg.indexOf("\nasync function ensureKeywordResultRoute",categoryHelperStart);const isKeywordSearchCategory=new Function(bg.slice(categoryHelperStart,categoryHelperEnd)+";return isKeywordSearchCategory;")();
  const env={isKeywordSearchCategory,URL:URLClass,JingSouKeywordRouteGuard:{check:(_e,u)=>({valid:u===url})},JingSouResultReadiness:{resultRoute:()=>false},requireCollectorTab:async()=>tab(),bindSearchPage:async(_t,_u,d)=>{if(mode==="changed-document"&&d)throw Error("RESULT_CONTEXT_CHANGED");return "d"},collectImagesFromTab:async()=>{reads++;return mode==="empty"||mode==="legacy-empty"||mode==="late"&&now<3000?[]:[{url:"https://example.test/a.jpg"}]},JingSouResultConfirmation:{validImage:()=>true}};
  const fn=new Function(...Object.keys(env),bg.slice(i,j)+"\nreturn waitForAdaptiveSearchPage;")(...Object.values(env));
  const b=P.makeBudget({softMs:5000,clock:()=>now,sleep:async ms=>{now+=ms},isCurrent:()=>mode!=="cancel"});
  if(["foreign","loading","cancel","changed-document"].includes(mode)){await A.rejects(()=>fn(1,engine,"x",url,b));if(mode!=="changed-document")A.equal(reads,0);}
  else{const out=await fn(1,engine,"x",url,b);A.equal(out.ready,["fast","late"].includes(mode));if(mode==="fast"||mode==="legacy")A.equal(now,0);if(mode==="late")A.ok(now>=3000&&now<4000);if(mode==="empty"||mode==="legacy-empty")A.equal(now,5000);if(mode.startsWith("legacy"))A.equal(out.legacy,true);}
 }
 return 9;
}

Promise.all([exerciseUnifiedBudget(read('adapters/provider-readiness.js'),read('search-engine-capabilities.js'),read('engines.js'),require('node:assert/strict')),exerciseGenericAdaptive(read('background.js'),read('adapters/provider-readiness.js'),require('node:assert/strict'))]).then(rows=>console.log('PASS unified adaptive readiness',JSON.stringify(rows))).catch(e=>{console.error(e);process.exitCode=1});


async function exerciseBoundedLateRecovery(bg,U,A){
 const i=bg.indexOf('function pinterestLateInputEligible('),j=bg.indexOf('async function runGuardedUpload(',i);
 const recover=new Function(bg.slice(i,j)+'\nreturn recoverPinterestLateInput;')();
 for(const mode of ['late','missing','foreign-doc','changed','blocked','attempted','prior-write','wrong-engine','queue-change','no-click-late','inspect-overrun','probe-overrun','retry-overrun','log-cancel','log-blocked']){
  let now=0,writes=0,retries=0,probes=0,queued=0,current=true,blockedAfterLog=false;
  const engine={id:mode==='wrong-engine'?'google-lens':'pinterest-lens-de',category:'reverse'},url='https://de.pinterest.com/lens-search/';
  const error=Object.assign(Error('first attempt failed'),{documentId:'doc1',evidence:{engineId:engine.id,phase:'FAILED',errorCode:mode==='no-click-late'?'UPLOAD_CONTROL_NOT_FOUND':'PINTEREST_PANEL_INPUT_TIMEOUT',handoffAttempted:mode==='prior-write',fileInputAccepted:false,siteResultRoute:false,siteAccepted:false,images:0,steps:mode==='no-click-late'?[{stage:'FAILED'}]:[{stage:'ENTRY_FOUND'},{stage:'FAILED'}]}});
  const opts={clock:()=>now,delay:async n=>{now+=n},isCurrent:()=>current,inspect:async()=>{if(mode==='inspect-overrun')now+=6000;return {taskCurrent:current,sameEntry:mode!=='changed',blocked:mode==='blocked'||blockedAfterLog}},probe:async()=>{probes++;if(mode==='probe-overrun')now+=6000;return now<1000||mode==='missing'?null:{documentId:mode==='foreign-doc'?'doc2':'doc1',selector:'exact'}},queue:async(fn,_id,direct)=>{A.equal(direct,true);queued++;if(mode==='queue-change')current=false;return fn()},action:async(u,d,s)=>{A.equal(u,url);A.equal(d,'doc1');A.equal(s,'exact');writes++;return 'ok'},onRetry:async()=>{retries++;if(mode==='retry-overrun')now+=6000},onQueued:()=>{if(mode==='log-cancel')current=false;if(mode==='log-blocked')blockedAfterLog=true}};
  const run=()=>recover(7,engine,url,error,mode==='attempted'?2:1,opts);
  if(['late','no-click-late'].includes(mode)){A.equal(await run(),'ok');A.equal(writes,1);A.equal(retries,1);A.equal(queued,1);}
  else{await A.rejects(run);A.equal(writes,0);if(['attempted','prior-write','wrong-engine','inspect-overrun'].includes(mode))A.equal(probes,0);if(['inspect-overrun','probe-overrun','retry-overrun'].includes(mode))A.equal(queued,0);}
 }
 const url='https://yandex.com.tr/gorsel/search?rpt=imageview&cbir_id=fixture',engine={id:'yandex-tr',category:'reverse'};
 const i2=bg.indexOf('async function waitForYandexFirstResults('),j2=bg.indexOf('// R3.10:',i2);
 for(const mode of ['replaced','unchanged','repeated','cancelled','foreign-route','unverified','already-accepted','rebound-replaced','rebound-route','rebound-empty-replaced']){
  let doc='d1',page=url,current=true,reads=0,published=0,now=0;
  const tab=()=>({id:7,url:page,status:'complete'}),image={url:'https://example.test/a.jpg',engineId:engine.id};
  const session=U.make({taskId:'task',engineId:engine.id,tabId:7,entryUrl:url,identity:x=>x.url,validImage:x=>!!x.url,resultRoute:(_e,u)=>u===url,isCurrent:async()=>current,readTab:async()=>tab(),readDocument:async(_id,u,d)=>{if(u!==page||d&&d!==doc)throw Error('RESULT_CONTEXT_CHANGED');return doc}});
  session.observe({status:mode==='unverified'?'unverified':'input-set',evidence:{handoffAttempted:true}});
  if(mode==='already-accepted')await session.accept([image],url,await session.capture(url));
  const base=session.assertPublish;session.assertPublish=async()=>{await base();published++};
  const env={Date:{now:()=>now},setTimeout:fn=>{now+=650;fn()},chrome:{tabs:{get:async()=>tab()}},requireCollectorTab:async()=>tab(),JingSouResultReadiness:{resultRoute:(_e,u)=>u===url},collectImagesFromTab:async()=>{reads++;if(reads===1||mode==='repeated'){if(mode!=='unchanged')doc='d'+(reads+1);if(mode==='cancelled')current=false;if(mode==='foreign-route')page=url+'x';throw Error('RESULT_CONTEXT_CHANGED')}if(mode==='rebound-empty-replaced'&&reads===2)return [];return [image]},JingSouResultConfirmation:{check:({images})=>({confirmed:images.length>0,count:images.length}),validImage:()=>true},inspectCollectorSnapshot:async()=>({})};
  const fn=new Function(...Object.keys(env),bg.slice(i2,j2)+'\nreturn waitForYandexFirstResults;')(...Object.values(env));
  const run=()=>fn(7,engine,45000,{session,onEvidence:stage=>{if(stage==='YANDEX_RESULT_DOCUMENT_REBOUND'){if(mode==='rebound-replaced')doc='d3';if(mode==='rebound-route')page=url+'x';}},budget:mode==='rebound-empty-replaced'?{open:()=>now<45000,check:async()=>{},observe:()=>{},pause:async ms=>{now+=ms;if(reads===2)doc='d3'}}:null});
  if(mode==='replaced'){A.equal((await run()).ready,true);A.equal(reads,2);A.equal(published,1);}
  else{await A.rejects(run);A.equal(published,0);if(mode.startsWith('rebound-')){A.equal(reads,mode==='rebound-empty-replaced'?2:1);A.equal(session.snapshot().validUniqueImages,0);if(mode==='rebound-route')A.equal(now,0);}}
 }
 return 25;
}

exerciseBoundedLateRecovery(read('background.js'),require('../adapters/upload-result-session.js'),require('node:assert/strict')).then(n=>console.log('PASS bounded recovery',n)).catch(e=>{console.error(e);process.exitCode=1});
