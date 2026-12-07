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
   const env={Date:{now:()=>now},setTimeout:f=>{now+=1200;f()},requireCollectorTab:async()=>tab,chrome:{tabs:{get:async()=>tab},scripting:{executeScript:async()=>[]}},executeReadAfterNavigation:async()=>[{result:{ready:true,url:tab.url}}],inspectVisualSearchResults:()=>{},JingSouResultReadiness:{resultRoute:(_e,u)=>u===url},collectImagesFromTab:async(_t,_e,opts)=>{calls++;if(mode==="normal")eq(opts,{primeScroll:false,expectedUrl:url,documentId:"d"});return mode==="empty"?[]:[image]},JingSouResultConfirmation:{validImage:x=>!!x?.url,check:({images})=>({confirmed:images.length>0,count:images.length})},URL:class{constructor(u){this.href=u;this.hostname="www.bing.com";this.pathname="/search"}},isTransientFrameRemoved:()=>false,console:{warn(){}}};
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
