const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const P=require("../adapters/provider-readiness.js"),C=require("../search-engine-capabilities.js");
const catalog=new Function(fs.readFileSync("engines.js","utf8")+"\nreturn ENGINE_CATALOG;")();
const bg=fs.readFileSync("background.js","utf8");
const engine=id=>catalog.find(e=>e.id===id);
const ctx=(e,mode="live",local=true,trusted=true)=>({engine:e,capability:C.describe(e),mode,local,trusted,handoffStatus:"input-set"});
test("all catalog entries across 3 flows, local/direct and trusted/untrusted preserve capability boundaries",()=>{
 let n=0;for(const e of catalog)for(const mode of ["live","retry","batch"])for(const local of [true,false])for(const trusted of [true,false]){
  const p=P.plan(ctx(e,mode,local,trusted));
  assert.ok(["visual","yandex","pinterest","route","delay"].includes(p.kind));
  if(e.category!=="reverse")assert.equal(p.kind,"delay",e.id);
  if(p.kind==="visual")assert.ok(local&&C.trustedUpload(e));
  if(p.kind==="pinterest")assert.equal(p.timeoutMs,60000);
  if(p.kind==="delay")assert.equal(p.delayMs,{live:1800,retry:1400,batch:1300}[mode]);
  n++;
 }assert.equal(n,catalog.length*12);
});
test("all four provider families and legacy route-only sites preserve timeouts",()=>{
 for(const mode of ["live","retry","batch"]){
  for(const e of catalog.filter(x=>x.category==="reverse"&&["google","bing","sogou"].includes(C.describe(x).family))){
   assert.equal(P.plan(ctx(e,mode,true,true)).timeoutMs,45000);
   assert.equal(P.plan(ctx(e,mode,true,false)).timeoutMs,60000);
   assert.equal(P.plan(ctx(e,mode,false,true)).kind,"delay");
  }
  for(const e of catalog.filter(x=>C.describe(x).family==="yandex")){
   assert.equal(P.plan(ctx(e,mode,true,true)).timeoutMs,e.id==="yandex-tr"&&mode!=="batch"?45000:95000);
   assert.equal(P.plan(ctx(e,mode,false,false)).timeoutMs,95000);
  }
  for(const e of catalog.filter(x=>C.describe(x).family==="pinterest")){
   assert.equal(P.plan(ctx(e,mode)).timeoutMs,60000);
   assert.equal(P.plan(ctx(e,mode,false)).kind,"delay");
  }
  for(const id of ["lenso","3d66-image","znzmo-visual","jjkjnet-visual"]){
   assert.equal(P.plan(ctx(engine(id),mode)).kind,"route");
  }
 }
});
test("each adapter executes only its own probe and forwards actual first Yandex evidence",async()=>{
 for(const [id,kind] of [["google-lens","visual"],["bing-visual-fr","visual"],["yandex-tr","yandex"],["pinterest-lens-jp","pinterest"],["lenso","route"],["bing-images","delay"]]){
  const calls=[],stages=[],first={images:[{url:"https://fixture.test/a.jpg"}],resultUrl:"https://fixture.test/result"};
  const io=Object.fromEntries(["visual","yandex","pinterest","route","delay"].map(k=>[k,async(...args)=>{calls.push([k,...args]);return first;}]));
  io.onStage=x=>stages.push(x);
  const r=await P.run(ctx(engine(id)),io);
  assert.equal(calls.length,1);assert.equal(calls[0][0],kind);
  assert.equal(r.first,kind==="yandex"?first:null);
  assert.equal(stages.at(-1),kind==="delay"?undefined:"RESULT_READY");
  if(kind==="yandex")assert.equal(calls[0][2].handoffStatus,"input-set");
 }
});
test("provider failure is isolated and never falls through to another provider",async()=>{
 const calls=[],stages=[];const io={visual:async()=>{calls.push("visual");throw Error("FIXTURE_FAIL");},pinterest:async()=>{calls.push("pinterest");},onStage:x=>stages.push(x)};
 await assert.rejects(()=>P.run(ctx(engine("bing-visual")),io),/FIXTURE_FAIL/);
 assert.deepEqual(calls,["visual"]);assert.ok(!stages.includes("RESULT_READY"));
 await P.run(ctx(engine("pinterest-lens")),io);assert.deepEqual(calls,["visual","pinterest"]);
});
test("unknown or keyword identities do not gain a privileged readiness path",()=>{
 for(const id of ["bing-visual-fake","google-lens-fake","pinterest-lens-fake","yandex-fake","custom-x"]){
  const e={id,category:"reverse"};assert.equal(P.plan(ctx(e)).kind,"delay");
 }
 assert.equal(P.plan(ctx({id:"bing-visual",category:"keyword"})).kind,"delay");
});
test("shared live/retry/batch backend integration preserves standalone route",()=>{
 assert.equal((bg.match(/await waitForProviderReadiness\(/g)||[]).length,3);
 for(const mode of ["live","retry","batch"])assert.ok(bg.includes('mode:"'+mode+'"'));
 assert.ok(bg.includes("pinterest:ms=>waitForPinterestLensResults(tabId,ms,engine,session)"));
 assert.ok(bg.includes("if(ready.first){yandexFirstImages=ready.first.images||[];yandexResultUrl=ready.first.resultUrl;}"));
 assert.ok(bg.includes("waitForPinterestLensResults(tabId, 60000,engine)"));
});
