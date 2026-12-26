// Migration of historical d3873695388b11426e0f3631b041e306906dda97: original 14 callbacks retained;
// use current document-bound recovery source and its added access/publication checkpoints.
const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const R=require("../adapters/read-recovery.js"),bg=fs.readFileSync("background.js","utf8");
test("full automatic retry policy truth table: four providers, no repost and one bounded recovery",()=>{
 let n=0;for(const family of ["google","bing","pinterest","yandex","generic","text"])
 for(const category of ["reverse","keyword"])
 for(const taskCurrent of [true,false])
 for(const hasResults of [true,false])
 for(const attempt of [0,1])
 for(const localUpload of [true,false])
 for(const handoffPossible of [true,false])
 for(const error of ["RESULT_ROUTE_UNCONFIRMED","NO_RESULTS","LOGIN_REQUIRED","UPLOAD_HANDOFF_UNVERIFIED","TASK_CHANGED","UNKNOWN"]){
  const allowed=["google","bing","pinterest","yandex"].includes(family)&&category==="reverse"&&taskCurrent&&!hasResults&&attempt===0&&(!localUpload||handoffPossible)&&(["RESULT_ROUTE_UNCONFIRMED","NO_RESULTS"].includes(error)||(error==="UPLOAD_HANDOFF_UNVERIFIED"&&localUpload&&handoffPossible));
  const r=R.decide({family,category,taskCurrent,hasResults,attempt,localUpload,handoffPossible,error});
  assert.equal(r.allowed,allowed);assert.equal(r.mode,allowed?"read-only":"none");n++;
 }assert.equal(n,2304);
});
const good="https://fixture.test/result?a=1",other="https://fixture.test/result?a=2",image={url:"https://cdn.test/a.jpg",engineId:"bing-visual"};
function fixture(overrides={}){
 let now=0,url=good,alive=true,reads=0,collects=0,delays=0;
 const f={tabId:1,engine:{id:"bing-visual"},isCurrent:()=>alive,readTab:async()=>{reads++;return {id:1,url};},route:(_id,u)=>u.startsWith("https://fixture.test/result"),blocked:async()=>false,collect:async()=>{collects++;return [image];},validImage:x=>x.url?.startsWith("https://"),clock:()=>now,delay:async ms=>{now+=ms;delays++;},...overrides};
 const collect=f.collect;f.collect=async(...a)=>{if(overrides.collect)collects++;return collect(...a);};
 return {run:()=>R.read(f),f,stats:()=>({reads,collects,delays,now}),change:()=>{url=other;},cancel:()=>{alive=false;},advance:ms=>{now+=ms;}};
}
test("read-only recovery returns original result URL and excludes wrong-engine image",async()=>{
 const f=fixture({collect:async()=>[image,{...image,engineId:"other"},{url:"data:bad"}]});
 assert.deepEqual(await f.run(),{images:[image],resultUrl:good});
});
test("access gate before read; cancellation and URL switch reject in-flight images",async()=>{
 const b=fixture({blocked:async()=>true});await assert.rejects(b.run,/ACCESS_BLOCKED/);assert.equal(b.stats().collects,0);
 const f=fixture();f.f.collect=async()=>{f.change();return [image];};await assert.rejects(f.run,/RESULT_CONTEXT_CHANGED/);
 const c=fixture();c.f.collect=async()=>{c.cancel();return [image];};await assert.rejects(c.run,/TASK_CHANGED/);
});
test("bounded polling and expired evidence cannot publish",async()=>{
 const f=fixture({collect:async()=>[],maxAttempts:99});await assert.rejects(f.run,/AUTO_RECOVERY_EMPTY/);assert.equal(f.stats().collects,7);assert.equal(f.stats().delays,6);
 const d=fixture();d.f.collect=async()=>{d.advance(10001);return [image];};await assert.rejects(d.run,/AUTO_RECOVERY_EMPTY/);
 const t=fixture({route:()=>false,budgetMs:1000});await assert.rejects(t.run,/AUTO_RECOVERY_EMPTY/);assert.equal(t.stats().collects,0);assert.equal(t.stats().now,1000);
});
test("session can reject unchanged baseline and enforce its original route",async()=>{
 const f=fixture({session:{accept:async(_,u)=>{assert.equal(u,good);return [];}}});await assert.rejects(f.run,/AUTO_RECOVERY_EMPTY/);
});
test("error classes prefer block or context over transient; private query not interpreted",()=>{
 assert.equal(R.classify("RESULT_ROUTE_UNCONFIRMED: LOGIN_REQUIRED"),"ACCESS_BLOCKED");
 assert.equal(R.classify("PAGE_LOAD_TIMEOUT: TASK_CHANGED"),"CONTEXT_LOST");
 assert.equal(R.classify("YANDEX_UPLOAD_NOT_CONFIRMED"),"UPLOAD_FAILURE");
 assert.equal(R.classify("https://fixture.test/?error=RESULT_ROUTE_UNCONFIRMED"),"UNKNOWN");
});
test("live adapter only reads current viewport; no retry upload API",()=>{
 const a=bg.indexOf("async function recoverCurrentResult("),b=bg.indexOf("// Lenso renders",a),s=bg.slice(a,b);
 assert.ok(a>=0&&b>a);assert.ok(s.includes("primeScroll:false"));assert.ok(!/uploadSearchImage|tabs.update|handoffTrustedUpload/.test(s));
 assert.ok(bg.includes('const {images:recovered,resultUrl,documentId}=await recoverCurrentResult'));
 assert.ok(bg.includes('.url!==resultUrl||!await isCurrent()'));
});

test("expired budget at each async checkpoint prevents further collection and reports timeout",async()=>{
 for(const stage of ["initial-tab","blocked","second-tab","session","final-tab"]){
  let now=0,reads=0,collects=0,accepts=0;
  await assert.rejects(()=>R.read({
   tabId:1,engine:{id:"bing-visual"},isCurrent:()=>true,
   readTab:async()=>{reads++;if((stage==="initial-tab"&&reads===1)||(stage==="second-tab"&&reads===2)||(stage==="final-tab"&&reads===6))now=10000;return {id:1,url:good};},
   blocked:async()=>{if(stage==="blocked")now=10000;return false;},
   route:()=>true,collect:async()=>{collects++;return [image];},validImage:()=>true,
   session:{accept:async x=>{accepts++;if(stage==="session")now=10000;return x;},assertPublish:async()=>{}},
   clock:()=>now,delay:async ms=>{now+=ms;}
  }),/AUTO_RECOVERY_EMPTY/);
  assert.equal(collects,["initial-tab","blocked","second-tab"].includes(stage)?0:1);
  assert.equal(accepts,["session","final-tab"].includes(stage)?1:0);
 }
});
test("task check reaching deadline cannot start a new tab read",async()=>{
 let now=0,reads=0;
 const f=fixture({clock:()=>now,isCurrent:async()=>{now=10000;return true;},readTab:async()=>{reads++;return {id:1,url:good};}});
 await assert.rejects(f.run,/AUTO_RECOVERY_EMPTY/);
 assert.equal(reads,0);
});

test("in-flight read timeout exits without accepting late images and clears timer",async()=>{
 let pending,fire,active=0,accepted=0;
 const f=fixture({schedule:fn=>{fire=fn;active++;return fn;},unschedule:()=>{active--;},collect:()=>new Promise(resolve=>{pending=resolve;}),session:{accept:async x=>{accepted++;return x;}}});
 const task=f.run();const rejected=assert.rejects(task,/AUTO_RECOVERY_EMPTY/);
 for(let i=0;i<100&&!pending;i++)await Promise.resolve();
 assert.ok(pending);fire();await rejected;
 assert.equal(active,0);pending([image]);await Promise.resolve();await Promise.resolve();
 assert.equal(accepted,0);
});
test("in-flight tab read timeout never advances to collection",async()=>{
 let pending,fire,active=0;
 const f=fixture({schedule:fn=>{fire=fn;active++;return fn;},unschedule:()=>{active--;},readTab:()=>new Promise(resolve=>{pending=resolve;})});
 const rejected=assert.rejects(f.run(),/AUTO_RECOVERY_EMPTY/);
 for(let i=0;i<100&&!pending;i++)await Promise.resolve();
 assert.ok(pending);fire();await rejected;pending({id:1,url:good});
 await Promise.resolve();assert.equal(f.stats().collects,0);assert.equal(active,0);
});
test("successful read clears every scheduled deadline timer",async()=>{
 let active=0;
 const f=fixture({schedule:()=>{active++;return active;},unschedule:()=>{active--;}});
 assert.deepEqual(await f.run(),{images:[image],resultUrl:good});assert.equal(active,0);
});

 test("access probe distinguishes lost task, changed URL and removed tab from actual access denial",async()=>{
  for(const [mode,code] of [["cancel","TASK_CHANGED"],["navigate","RESULT_CONTEXT_CHANGED"],["removed","SEARCH_TAB_REMOVED"],["blocked","ACCESS_BLOCKED"]]){
   let alive=true,url=good,removed=false,collects=0;
   await assert.rejects(()=>R.read({tabId:1,engine:{id:"bing-visual"},isCurrent:()=>alive,
    readTab:async()=>removed?null:{id:1,url},route:()=>true,validImage:()=>true,
    collect:async()=>{collects++;return [image];},blocked:async()=>{
     if(mode==="cancel")alive=false;if(mode==="navigate")url=other;if(mode==="removed")removed=true;return true;
    },clock:()=>0}),new RegExp(code));
   assert.equal(collects,0);
  }
 });

test("live recovery final diagnostic reaches gallery, health and scheduler; unknown falls back",async()=>{
 const H=require("../engine-health.js"),A=require("../adaptive-search-scheduler.js");
 const a=bg.indexOf("let recoveryDiagnosis="),b=bg.indexOf("} finally {",a);
 assert.ok(a>=0&&b>a);
 const autoStart=bg.indexOf('function shouldAutoUploadLocalImage('),autoEnd=bg.indexOf('\n}',autoStart)+2;const code=bg.slice(autoStart,autoEnd)+'\n'+bg.slice(a,b);
 const run=new Function("message","JingSouEngineHealth","JingSouAdaptiveSearch","JingSouReadRecovery","JingSouUploadConfirmation",`return (async()=>{
 const engine={id:"bing-visual",name:"Bing",category:"reverse"},error=Error("RESULT_ROUTE_UNCONFIRMED"),input="https://fixture.test/a.jpg",uploadSession=null,collected=new Map(),galleryTabs=new Map([[1,"t"]]),galleryTab={id:1},taskId="t",workerTab={id:2},startedAt=Date.now(),pageLoadMs=0,stage="COLLECTING",snapshot={},engineStatuses={},firstResultMs=0,firstBatchParsed=0,firstBatchAdded=0,firstBatchCollectionMs=0,lastBatchDurationMs=0,searchStrategy="adaptive-direct";
 const taskCurrent=()=>true;
 const logs=[],JingSouEngineCapabilities={describe:()=>({family:"bing"})},recoverCurrentResult=async()=>{throw Error(message)},recordBugTraceBatch=async()=>{},recordEngineDiagnostic=async row=>logs.push(row),identifyCollectionFailure=()=>"RESULT_PARSE_EMPTY",console={warn(){}};
 const outcome=await(async()=>{${code}})();
 return {status:engineStatuses[engine.id],log:logs[0],health:JingSouEngineHealth.observation({...logs[0],status:logs[0].healthStatus}),outcome};
 })();`);
 for(const [message,diagnosis,health,schedule] of [
 ["TASK_CHANGED","TASK_CHANGED","cancelled","neutral"],
 ["RESULT_CONTEXT_CHANGED","RESULT_CONTEXT_CHANGED","cancelled","neutral"],
 ["SEARCH_TAB_REMOVED","SEARCH_TAB_REMOVED","cancelled","neutral"],
 ["ACCESS_BLOCKED","ACCESS_BLOCKED","blocked","site-blocked"],
 ["AUTO_RECOVERY_EMPTY","AUTO_RECOVERY_EMPTY","failed","other-failure"],
 ["UNKNOWN_PRIVATE_ERROR","RESULT_ROUTE_UNCONFIRMED","failed","other-failure"]]){
  const result=await run(message,H,A,R,require("../adapters/upload-confirmation.js"));
  assert.equal(result.status.diagnosis,diagnosis);assert.equal(result.log.diagnosis,diagnosis);
  assert.equal(result.health.code,diagnosis);assert.equal(result.health.outcome,health);
  assert.equal(result.outcome.outcome,schedule);
 }
});
