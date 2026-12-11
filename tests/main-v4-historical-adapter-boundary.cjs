// Historical M01 adapter boundary: all ten callbacks retained; manual-only Yandex GE and current document-bound executor supersede the former prefix/CDP path.
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const caps=require("../search-engine-capabilities.js");
const catalog=new Function(fs.readFileSync("engines.js","utf8")+"\nreturn ENGINE_CATALOG;")();
const bg=fs.readFileSync("background.js","utf8");
test("all catalog reverse IDs retain existing trusted upload policy, text entries never inherit privilege",()=>{
 for(const e of catalog){
  const expected=e.category==="reverse"&&e.id!=="yandex-ge"&&e.id!=="yandex-kz"&&/^(google-lens|yandex|bing-visual|sogou-visual)/.test(e.id);
  assert.equal(caps.trustedUpload(e),expected,e.id);
 }
 assert.equal(catalog.filter(e=>e.id.startsWith("google-lens")).length,8);
 assert.equal(caps.preflight({id:"yandex-ge",category:"reverse"}).ok,false);
 assert.equal(caps.trustedUpload({id:"yandex-ge",category:"reverse"}),false);
});
test("unknown prefix and custom IDs are not trusted",()=>{
 for(const id of ["google-lens-fake","yandex-unknown","bing-visual-copy","sogou-visual-other","custom-google-lens",""]){
  assert.equal(caps.trustedUpload({id,category:"reverse"}),false,id);
 }
 assert.equal(caps.trustedUpload(null),false);
});
test("local assist conversion does not lose original reverse identity",()=>{
 for(const e of catalog.filter(e=>caps.trustedUpload(e)))
  assert.equal(caps.trustedUpload({...e,mode:"assist"}),true,e.id);
});
test("provider grouping preserves manual and desktop capability",()=>{
 assert.equal(caps.describe({id:"pinterest-lens",category:"reverse"}).family,"pinterest");
 assert.equal(caps.describe({id:"custom-123",category:"reverse"}).kind,"custom");
 assert.equal(caps.preflight({id:"lianty",category:"reverse"}).ok,false);
 assert.equal(caps.preflight({id:"custom-123",category:"reverse"}).ok,true);
});
const R=require("../adapters/read-recovery.js");
const good="https://yandex.com/images/search?cbir_id=fixture";
const image={url:"https://example.test/image.jpg"};
function fixture({current=()=>true,urls=[good],images=[image],onCollect=()=>{},blocked=false}={}){
 let reads=0,collects=0,now=0;
 const run=()=>R.read({tabId:1,engine:{id:"yandex",category:"reverse"},isCurrent:current,
  readTab:async()=>({id:1,url:urls[Math.min(reads++,urls.length-1)]}),
  route:(_id,url)=>url===good,validImage:x=>x?.url===image.url&&!x.isSuggestion,
  collect:async()=>{collects++;onCollect();return images;},blocked:async()=>blocked,
  maxAttempts:2,clock:()=>now,delay:async ms=>{now+=ms;}});
 return {run,counts:()=>({reads,collects})};
}
test("expired task never touches a browser tab",async()=>{
 const f=fixture({current:()=>false});await assert.rejects(f.run,/TASK_CHANGED/);
 assert.deepEqual(f.counts(),{reads:0,collects:0});
});
test("task changed during collection rejects late results",async()=>{
 let active=true;const f=fixture({current:()=>active,onCollect:()=>{active=false;}});
 await assert.rejects(f.run,/TASK_CHANGED/);assert.equal(f.counts().collects,1);
});
test("navigation changed during collection rejects stale image",async()=>{
 const f=fixture({urls:[good,good,"https://yandex.com/"]});await assert.rejects(f.run,/RESULT_CONTEXT_CHANGED/);
 assert.equal(f.counts().collects,1);
});
test("valid active task returns only confirmed image candidates",async()=>{
 const f=fixture({images:[{...image,isSuggestion:true},{url:"bad"},image]});
 assert.deepEqual(await f.run(),{images:[image],resultUrl:good});assert.equal(f.counts().collects,1);
});
test("ordinary page or invalid results cannot become successful recovery",async()=>{
 await assert.rejects(fixture({urls:["https://yandex.com/"]}).run,/AUTO_RECOVERY_EMPTY/);
 await assert.rejects(fixture({images:[{url:"bad"}]}).run,/AUTO_RECOVERY_EMPTY/);
});
test("live integration checks gallery task identity and delegates trusted capability",()=>{
 assert.ok(bg.includes("taskCurrent:galleryTabs.get(galleryTab.id)===taskId"));
 assert.ok(bg.includes("recoverCurrentResult(workerTab.id,engine,{isCurrent,session:uploadSession})"));
 // Current runtime does not use the retired debugger file-input path.
 assert.ok(bg.includes("const trusted=false;"));
 assert.ok(bg.includes("JingSouProviderReadiness.run({engine,capability:JingSouEngineCapabilities.describe(engine)"));
 assert.ok(bg.includes("else{if(!documentId)throw Error(\"RESULT_CONTEXT_CHANGED\");await bindSearchPage(workerTab.id,resultUrl,documentId);}"));
 assert.equal((bg.match(/JingSouUploadResultSession\.wrap\(/g)||[]).length,3);
 assert.equal((bg.match(/uploadSession\?\.observe\(uploadHandoff\)/g)||[]).length,3);
 assert.equal((bg.match(/readinessWithYandexTrRetry\(/g)||[]).length,4); // definition + live/retry/batch call sites
 assert.ok(bg.includes("if(uploadSession&&yandexFirstImages.length)await uploadSession.assertPublish()"));
 assert.ok(bg.includes("function directUploadSelector(engine,entryUrl)"));
 assert.ok(bg.includes("async function probeDirectUploadControl("));
 assert.ok(bg.includes("hits.length===1&&hits[0].isConnected"));
 assert.ok(bg.includes("waitForPinterestLensResults"));

 const readiness=require("../adapters/provider-readiness.js");
 for(const e of catalog){
  const capability=caps.describe(e),plan=readiness.plan({engine:e,capability,local:true,trusted:true});
  if(e.id==="yandex-kz"){assert.equal(plan.kind,"yandex",e.id);assert.equal(capability.trustedUpload,false,e.id);}else if(e.category!=="reverse"||e.id==="yandex-ge")assert.equal(plan.kind,"adaptive",e.id);if(e.id==="yandex-kz-reverse-images"){assert.equal(plan.kind,"yandex",e.id);assert.equal(capability.trustedUpload,true,e.id);}
  if(capability.trustedUpload&&capability.family!=="yandex")assert.equal(plan.kind,"visual",e.id);
 }
 assert.equal(readiness.plan({engine:{id:"google-lens-fake",category:"reverse"},capability:caps.describe({id:"google-lens-fake",category:"reverse"}),local:true,trusted:true}).kind,"adaptive");
});
