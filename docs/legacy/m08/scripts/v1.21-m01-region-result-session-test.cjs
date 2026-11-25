const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const S=require("../adapters/upload-result-session.js"),C=require("../search-engine-capabilities.js"),R=require("../search-result-readiness.js"),K=require("../keyword-result-route-guard.js");
const read=p=>fs.readFileSync(p,"utf8"),bg=read("background.js");
const {ENGINE_CATALOG:catalog,DEFAULT_ENABLED:defaults,buildEngineUrl:build}=new Function(read("engines.js")+"\nreturn {ENGINE_CATALOG,DEFAULT_ENABLED,buildEngineUrl};")();
const regions=catalog.filter(e=>e.regionCandidate===true);
const pin=regions.filter(e=>e.id.startsWith("pinterest-")),bing=regions.filter(e=>e.id.startsWith("bing-"));
const injected={};new Function("globalThis",read("adapters/result-rules.js")+"\n"+read("adapters/upload-rules.js"))(injected);
const manifest=JSON.parse(read("manifest.json"));
test("26 opt-in candidates, independent IDs, both search modes and old defaults unchanged",()=>{
 assert.equal(regions.length,26);assert.equal(pin.length,10);assert.equal(bing.length,16);
 assert.equal(new Set(catalog.map(e=>e.id)).size,catalog.length);
 for(const e of regions)assert.equal(defaults[e.category].includes(e.id),false);
 for(const [list,n] of [[pin,5],[bing,8]])for(const mode of ["reverse","keyword"])assert.equal(list.filter(e=>e.category===mode).length,n);
});
test("all Bing reverse URL and local upload entry preserve market and original engine ID",()=>{
 const a=bg.indexOf("function uploadHome("),b=bg.indexOf("// Gallery re-search",a);
 const {asLocalUploadEngine}=new Function(bg.slice(a,b)+"\nreturn {asLocalUploadEngine};")();
 for(const e of bing.filter(x=>x.category==="reverse")){
  const u=new URL(build(e,"https://source.test/a.jpg?x=1&y=2"));
  assert.equal(u.searchParams.get("imgurl"),"https://source.test/a.jpg?x=1&y=2");
  assert.equal(u.searchParams.get("mkt"),e.market);
  const local=asLocalUploadEngine(e,"data:image/png;base64,AA");
  assert.equal(local.id,e.id);assert.equal(local.mode,"assist");
  assert.equal(new URL(local.home).searchParams.get("mkt"),e.market);
  assert.equal(C.trustedUpload(local),true);
  assert.equal(injected.JingSouUploadRules.engines[e.id],injected.JingSouUploadRules.engines["bing-visual"]);
  assert.equal(injected.JingSouResultRules[e.id].parser,"bing");
 }
});
test("Pinterest regional local Lens entry and exact host permissions, no trusted CDP privilege",()=>{
 for(const e of pin.filter(x=>x.category==="reverse")){
  const url=new URL(build(e,"data:image/png;base64,AA"));
  assert.equal(url.pathname,"/lens-search/");
  assert.ok(manifest.host_permissions.includes(url.origin+"/*"));
  assert.ok(manifest.content_scripts[0].matches.includes(url.origin+"/*"));
  assert.equal(C.describe(e).family,"pinterest");assert.equal(C.trustedUpload(e),false);
  assert.equal(injected.JingSouUploadRules.engines[e.id],injected.JingSouUploadRules.engines["pinterest-lens"]);
  assert.equal(injected.JingSouResultRules[e.id].parser,"pinterest");
  assert.equal(R.resultRoute(e.id,url.href),true);
  assert.equal(R.resultRoute(e.id,url.origin+"/search/pins/?q=cat"),false);
  assert.equal(R.resultRoute(e.id,"https://evil.pinterest.com/lens-search/"),false);
 }
});
test("all 13 text candidates retain exact search query and regional retry route; never upload",()=>{
 const q="庭院 design & wood";
 for(const e of regions.filter(x=>x.category==="keyword")){
  const u=build(e,q),v=new URL(u);
  assert.equal(v.searchParams.get("q"),q);assert.equal(K.check(e,u,q).valid,true);
  assert.equal(K.retryUrl(e,q,0),u);assert.equal(C.trustedUpload(e),false);
  assert.equal(K.check(e,v.origin+"/?q="+encodeURIComponent(q),q).valid,false);
  assert.equal(K.check(e,"https://evil.test/search?q="+encodeURIComponent(q),q).valid,false);
  assert.equal(injected.JingSouResultRules[e.id].parser,e.id.startsWith("bing-")?"bing":"pinterest-keyword");
 }
});
test("regional Bing reverse route rejects ordinary keyword results and unknown aliases",()=>{
 for(const e of bing.filter(x=>x.category==="reverse")){
  assert.equal(R.resultRoute(e.id,"https://www.bing.com/images/search?q=cat"),false);
  assert.equal(R.resultRoute(e.id,"https://www.bing.com/images/search?insightsToken=example"),true);
 }
 assert.equal(C.trustedUpload({id:"bing-visual-fake",category:"reverse"}),false);
 assert.equal(R.resultRoute("pinterest-lens-fake","https://www.pinterest.com/lens-search/"),false);
});
const entry="https://fr.pinterest.com/lens-search/",next="https://fr.pinterest.com/lens-search/?task=new";
const old={url:"https://cdn.test/old.jpg",engineId:"pinterest-lens-fr"};
const fresh={url:"https://cdn.test/new.jpg",engineId:"pinterest-lens-fr"};
function fixture(){
 let alive=true,url=entry,tabId=9;
 const s=S.make({taskId:"fixture-task",engineId:fresh.engineId,tabId:9,entryUrl:entry,baseline:[old],identity:x=>x?.url||"",validImage:x=>Boolean(x?.url?.startsWith("https://")),resultRoute:(_id,u)=>u.startsWith(entry),isCurrent:()=>alive,readTab:async()=>({id:tabId,url})});
 return {s,stop:()=>{alive=false;},change:u=>{url=u;},remove:()=>{tabId=8;}};
}
test("same-address Lens excludes old visible cards; actual write and server acknowledgement separate",async()=>{
 const {s}=fixture();
 await assert.rejects(()=>s.accept([fresh],entry),/UPLOAD_SESSION_NOT_STARTED/);
 s.observe({status:"input-set",evidence:{handoffAttempted:true}});
 assert.deepEqual(await s.accept([old],entry),[]);
 assert.equal(s.snapshot().resultEvidenceConfirmed,false);
 assert.deepEqual(await s.accept([old,fresh,{...fresh,engineId:"wrong"},{url:"bad"}],entry),[fresh]);
 assert.equal(s.snapshot().validUniqueImages,1);
 assert.equal(s.snapshot().siteAcknowledged,null);
 assert.equal(s.snapshot().writeAttemptEvidence,true);
 assert.equal(s.snapshot().resultEvidenceConfirmed,true);
 assert.ok(!JSON.stringify(s.snapshot()).includes("https://"));
});
test("context navigation, cancellation and tab replacement refuse stale result publication",async()=>{
 for(const mode of ["cancel","tab","url","unrelated"]){
  const f=fixture();f.s.observe({status:"unverified",evidence:null});
  if(mode==="cancel")f.stop();if(mode==="tab")f.remove();if(mode==="url")f.change(next);if(mode==="unrelated")f.change("https://example.test/");
  await assert.rejects(()=>f.s.accept([fresh],entry),/TASK_CHANGED|SEARCH_TAB_REMOVED|RESULT_CONTEXT_CHANGED|RESULT_ROUTE_UNCONFIRMED/);
  assert.equal(f.s.snapshot().resultEvidenceConfirmed,false);
 }
});
test("wrapped actual collector callbacks reject stale intermediate and final batches",async()=>{
 const f=fixture();f.s.observe({status:"input-replaced",evidence:{handoffAttempted:true}});
 const emitted=[];
 const api=S.wrap({collect:async(_id,_engine,ctx)=>{
   await ctx.onIntermediate([old,fresh]);f.change(next);
   return [fresh];
 }},f.s);
 await assert.rejects(()=>api.collect(9,{id:fresh.engineId},{onIntermediate:async x=>emitted.push(...x)}),/RESULT_CONTEXT_CHANGED/);
 assert.deepEqual(emitted,[fresh]);
 await assert.rejects(()=>f.s.assertPublish(),/RESULT_CONTEXT_CHANGED/);
});
test("live/retry/batch integration and regional Lens waits/permissions present",()=>{
 assert.equal((bg.match(/JingSouUploadResultSession\.wrap\(createSearchPageAPI\(\),uploadSession\)/g)||[]).length,3);
 assert.equal((bg.match(/uploadSession\?\.observe\(uploadHandoff\)/g)||[]).length,3);
 assert.equal((bg.match(/await waitForProviderReadiness\(/g)||[]).length,3);
 assert.equal((bg.match(/waitForPinterestLensResults\([^,\n]+, 25000,engine\)/g)||[]).length,1);
 const P=require("../adapters/provider-readiness.js");
 for(const mode of ["live","retry","batch"])assert.equal(P.plan({engine:{id:"pinterest-lens",category:"reverse"},capability:{family:"pinterest",trustedUpload:false},local:true,mode}).timeoutMs,25000);
 assert.ok(bg.includes('uploadSession.accept(yandexFirstImages,yandexResultUrl)'));
 assert.ok(read("gallery.js").includes('const needsFile = /^pinterest-lens-(?:us|uk|de|fr|jp)$/.test(engine.id)'));
});

test("session deduplicates a single batch without suppressing later legitimate observations",async()=>{
 const {s}=fixture();s.observe({status:"input-set"});
 assert.deepEqual(await s.accept([old,fresh,{...fresh},{...fresh,engineId:"wrong"}],entry),[fresh]);
 assert.equal(s.snapshot().validUniqueImages,1);
 assert.deepEqual(await s.accept([fresh],entry),[fresh]);
 assert.equal(s.snapshot().validUniqueImages,1);
});
test("wrapped readiness never starts after cancellation and rejects a cancelled in-flight result",async()=>{
 let f=fixture(),calls=0;
 f.s.observe({status:"input-set"});f.stop();
 let api=S.wrap({ready:async()=>{calls++;}},f.s);
 await assert.rejects(()=>api.ready(9),/TASK_CHANGED/);assert.equal(calls,0);
 f=fixture();f.s.observe({status:"input-set"});
 api=S.wrap({ready:async()=>{calls++;f.stop();return true;}},f.s);
 await assert.rejects(()=>api.ready(9),/TASK_CHANGED/);assert.equal(calls,1);
});

test("dynamic advance rejects a cancelled or changed context after its asynchronous action",async()=>{
 for(const mode of ["cancel","removed","navigate","unrelated","ok"]){
  const f=fixture();f.s.observe({status:"input-set"});let calls=0;
  const api=S.wrap({advanceDynamic:async()=>{calls++;if(mode==="cancel")f.stop();if(mode==="removed")f.remove();if(mode==="navigate")f.change(next);if(mode==="unrelated")f.change("https://example.test/");return {advanced:true,mode:"load-more"};}},f.s);
  if(mode==="ok")assert.deepEqual(await api.advanceDynamic(9,{id:fresh.engineId}),{advanced:true,mode:"load-more"});
  else await assert.rejects(()=>api.advanceDynamic(9,{id:fresh.engineId}),/TASK_CHANGED|SEARCH_TAB_REMOVED|RESULT_CONTEXT_CHANGED|RESULT_ROUTE_UNCONFIRMED/);
  assert.equal(calls,1);
 }
});
