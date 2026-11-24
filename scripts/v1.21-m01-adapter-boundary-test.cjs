const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const caps=require("../search-engine-capabilities.js");
const catalog=new Function(fs.readFileSync("engines.js","utf8")+"\nreturn ENGINE_CATALOG;")();
const bg=fs.readFileSync("background.js","utf8");
test("all catalog reverse IDs retain existing trusted upload policy, text entries never inherit privilege",()=>{
 for(const e of catalog){
  const expected=e.category==="reverse"&&/^(google-lens|yandex|bing-visual|sogou-visual)/.test(e.id);
  assert.equal(caps.trustedUpload(e),expected,e.id);
 }
 assert.equal(catalog.filter(e=>e.id.startsWith("google-lens")).length,8);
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
const start=bg.indexOf("async function collectYandexAfterInitialFailure(");
const stop=bg.indexOf("// Lenso renders",start);
assert.ok(start>=0&&stop>start);
const fn=bg.slice(start,stop);
const good="https://yandex.com/images/search?cbir_id=fixture";
const image={url:"https://example.test/image.jpg"};
function fixture({current=()=>true,urls=[good,good],images=[image]}={}){
 let reads=0,collects=0;
 const chrome={tabs:{get:async()=>({url:urls[Math.min(reads++,urls.length-1)]})}};
 const readiness={resultRoute:(_id,url)=>url===good};
 const confirm={validImage:x=>x?.url===image.url&&!x.isSuggestion};
 const collect=async()=>{collects++;return images;};
 const run=new Function("chrome","JingSouResultReadiness","collectImagesWithStability","JingSouResultConfirmation","setTimeout",fn+"\nreturn collectYandexAfterInitialFailure;")(chrome,readiness,collect,confirm,f=>f());
 return {run:()=>run(1,{id:"yandex",category:"reverse"},{attempts:2,isCurrent:current}),counts:()=>({reads,collects})};
}
test("expired task never touches a browser tab",async()=>{
 const f=fixture({current:()=>false});await assert.rejects(f.run,/TASK_CHANGED/);
 assert.deepEqual(f.counts(),{reads:0,collects:0});
});
test("task changed during collection rejects late results",async()=>{
 let checks=0;const f=fixture({current:()=>++checks===1});
 await assert.rejects(f.run,/TASK_CHANGED/);assert.equal(f.counts().collects,1);
});
test("navigation changed during collection rejects stale image",async()=>{
 const f=fixture({urls:[good,"https://yandex.com/"]});await assert.rejects(f.run,/TASK_CHANGED/);
 assert.equal(f.counts().collects,1);
});
test("valid active task returns only confirmed image candidates",async()=>{
 const f=fixture({images:[{...image,isSuggestion:true},{url:"bad"},image]});
 assert.deepEqual(await f.run(),[image]);assert.equal(f.counts().collects,1);
});
test("ordinary page or invalid results cannot become successful recovery",async()=>{
 await assert.rejects(fixture({urls:["https://yandex.com/"]}).run,/YANDEX_AUTO_RECOVERY_EMPTY/);
 await assert.rejects(fixture({images:[{url:"bad"}]}).run,/YANDEX_AUTO_RECOVERY_EMPTY/);
});
test("live integration checks gallery task identity and delegates trusted capability",()=>{
 assert.ok(bg.includes("taskCurrent:galleryTabs.get(galleryTab.id)===taskId"));
 assert.ok(bg.includes("collectYandexAfterInitialFailure(workerTab.id,engine,{attempts:7,isCurrent})"));
 assert.ok(bg.includes("return JingSouEngineCapabilities.trustedUpload(engine);"));
});
