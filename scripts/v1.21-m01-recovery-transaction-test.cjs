const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const G=require("../adapters/recovery-guard.js");
const bg=fs.readFileSync("background.js","utf8");
const clone=x=>JSON.parse(JSON.stringify(x));
const old={url:"https://example.test/old.jpg",engineId:"bing-images",resultId:"old"};
const other={url:"https://example.test/other.jpg",engineId:"other",resultId:"other"};
const fresh={url:"https://example.test/fresh.jpg",engineId:"bing-images",resultId:"fresh"};
const engine={id:"bing-images",name:"Bing",category:"keyword",mode:"keyword"};
test("shared gallery lease excludes retry/continuation overlap, releases on error",async()=>{
 const g=G.make();let finish;const pending=new Promise(r=>finish=r);
 const work=g.run("a","continue",async lease=>{lease.bind(1);await pending;throw Error("fixture");});
 await assert.rejects(()=>g.run("a","retry",async()=>{}),/GALLERY_OPERATION_BUSY/);
 await assert.rejects(()=>g.run("b","retry",async l=>l.bind(1)),/RESULT_TAB_BUSY/);
 assert.equal(await g.run("b","retry",async l=>{l.bind(2);return 3;}),3);
 finish();await assert.rejects(()=>work,/fixture/);
 assert.equal(await g.run("a","retry",async l=>{l.bind(1);return 4;}),4);
});
test("untracked singleton requires explicit selection; other engine tab never selected",()=>{
 const a={id:1},b={id:2};
 assert.deepEqual(G.choose([a],undefined,null),{candidates:[a]});
 assert.deepEqual(G.choose([a,b],1,null),{target:a});
 assert.deepEqual(G.choose([a,b],1,2),{target:b});
 assert.deepEqual(G.choose([a,b],1,null,[1]),{candidates:[b]});
 assert.throws(()=>G.choose([a,b],1,2,[2]),/ENGINE_RESULT_TAB_MISMATCH/);
});
test("target verification rejects task, tab, route and URL changes before publication",async()=>{
 const g=G.make();
 await g.run("a","continue",async lease=>{
  lease.bind(1);const u="https://example.test/results?q=one";
  const x={taskId:"a",engineId:"a",tabId:1,expectedUrl:u,readTask:async()=>({taskId:"a",running:false,engineTabs:{a:1}}),readTab:async()=>({id:1,url:u}),validRoute:v=>v.startsWith("https://example.test/results"),lease};
  assert.equal((await G.check(x)).url,u);
  for(const changes of [{readTask:async()=>({taskId:"b"})},{readTask:async()=>({taskId:"a",running:true})},{readTask:async()=>({taskId:"a",engineTabs:{b:1}})},{readTab:async()=>({id:2,url:u})},{readTab:async()=>({id:1,url:u+"2"})}])
   await assert.rejects(()=>G.check({...x,...changes}),/SEARCH_TASK_CHANGED|ENGINE_RESULT_TAB_MISMATCH|RESULT_CONTEXT_CHANGED/);
 });
});
function retryFixture(mode){
 const a=bg.indexOf("async function retryLiveEngine("),b=bg.indexOf("\nasync function batchSearch(",a);
 assert.ok(a>=0&&b>a);
 let data={taskId:"task",running:false,images:[old,other],engineTabs:{"bing-images":1,other:3},engineStatuses:{"bing-images":{status:"done",count:1},other:{status:"done"}}};
 const writes=[],removed=[],traces=[];
 const tabs={1:{id:1,groupId:5,windowId:1,url:"https://example.test/old"},2:{id:2,groupId:5,windowId:1,url:"https://example.test/new"}};
 const deps={
  readGalleryTask:async()=>clone(data),writeGalleryTask:async snapshot=>{data=clone(snapshot);writes.push(clone(data));},
  asLocalUploadEngine:e=>e,isTrustedUploadEngine:()=>false,
  chrome:{storage:{local:{get:async()=>({})}},tabs:{get:async id=>tabs[id],remove:async id=>removed.push(id)},tabGroups:{update:async()=>{}}},
  recordBugTraceBatch:rows=>{traces.push(...rows);},
  recoverCollectorGroup:async()=>({groupId:5}),createTrustedUploadFile:async()=>{throw Error("unexpected upload")},
  JingSouEngineCapabilities:{preflight:()=>({ok:true})},
  createCollectorTab:async()=>({tab:tabs[2],isolated:false}),buildEngineUrl:()=>"https://example.test/new",
  waitForTabReady:async()=>true,ensureKeywordResultRoute:async()=>{},collectorDelay:()=>0,
  waitForProviderReadiness:async()=>({first:null}),
  setTimeout:fn=>fn(),JingSouUploadResultSession:{wrap:api=>api},createSearchPageAPI:()=>({}),
  JingSouSearchContinuation:{identity:x=>x.url,collect:async(_tab,_e,_api,opts)=>{
   await opts.onPage({parsed:1,newImages:[fresh],page:1,maxPages:5,mode:"first"});
   assert.ok(data.images.some(x=>x.resultId==="old"));
   assert.ok(!data.images.some(x=>x.resultId==="fresh"));
   if(mode==="failure"){
    data.images=data.images.map(x=>x.resultId==="old"?{...x,originalWidth:4000}:x);
    throw Error("RESULT_PARSE_EMPTY");
   }
   if(mode==="context")return {visitedPages:1,stoppedReason:"RESULT_CONTEXT_CHANGED"};
   if(mode==="old-navigated")tabs[1]={...tabs[1],url:"https://example.test/unrelated"};
   return {visitedPages:1,stoppedReason:"NO_NEXT_PAGE"};
  }},
  appendUnmergedResult:(m,x)=>{m.set(x.resultId,x);return true;},
  recordEngineDiagnostic:async()=>{if(mode==="post-commit")throw Error("diagnostic fixture");},
  collectorGroups:new Map(),collectorWindows:new Map(),releaseCollectorTab:async()=>{},removeTrustedUploadFile:async()=>{},
 };
 const fn=new Function(...Object.keys(deps),bg.slice(a,b)+"\nreturn retryLiveEngine;")(...Object.values(deps));
 return {run:()=>G.make().run("task","retry",lease=>fn(engine,"task","query",lease)),state:()=>data,writes,removed,traces};
}
test("actual manual retry: old gallery unchanged until commit, only target engine replaced",async()=>{
 const f=retryFixture("success");const r=await f.run();
 assert.equal(r.count,1);assert.deepEqual(f.state().images.map(x=>x.resultId),["other","fresh"]);
 assert.equal(f.state().engineTabs["bing-images"],2);assert.equal(f.state().engineTabs.other,3);
 assert.equal(f.state().running,false);assert.deepEqual(f.removed,[1]);
 assert.ok(f.writes.slice(0,-1).every(x=>x.images.some(y=>y.resultId==="old")&&!x.images.some(y=>y.resultId==="fresh")));
});
test("actual manual retry failure preserves latest original image metadata and other engine",async()=>{
 const f=retryFixture("failure");await assert.rejects(f.run,/RESULT_PARSE_EMPTY/);
 assert.deepEqual(f.state().images.map(x=>x.resultId),["old","other"]);assert.equal(f.state().images[0].originalWidth,4000);
 assert.equal(f.state().engineTabs["bing-images"],1);assert.equal(f.state().running,false);assert.deepEqual(f.removed,[2]);
});
test("actual manual retry refuses context loss and never closes navigated old page",async()=>{
 const f=retryFixture("context");await assert.rejects(f.run,/RESULT_CONTEXT_CHANGED/);
 assert.deepEqual(f.state().images.map(x=>x.resultId),["old","other"]);
 const n=retryFixture("old-navigated");await n.run();assert.deepEqual(n.removed,[]);
});
test("post-commit diagnostics failure cannot undo a valid replacement",async()=>{
 const f=retryFixture("post-commit");const r=await f.run();
 assert.equal(r.diagnosticWarning,"POST_COMMIT_DIAGNOSTIC_FAILED");assert.deepEqual(f.state().images.map(x=>x.resultId),["other","fresh"]);
});
test("all existing/retry entry points use shared guard; continuation checks before append",()=>{
 assert.ok(bg.includes('return recoveryGuard.run(taskId,continuePages?"continue":"existing"'));
 assert.ok(bg.includes('return collectExistingEngineResults("bing-visual",taskId,chosenTabId,false)'));
 assert.ok(bg.includes('return recoveryGuard.run(taskId,"retry"'));
 assert.ok(bg.includes("await verify(expected);\n      return appendExistingEngineResults"));
 assert.ok(bg.includes('if(isGalleryEngineBusy(stored,engineId))throw Error("GALLERY_OPERATION_BUSY'));
 assert.ok(fs.readFileSync("gallery.js","utf8").includes("即使只有一个也需确认"));
});

test("all four search paths agree on abnormal continuation reasons without changing retry rollback",()=>{
 const lines=bg.split("\n");
 const expressions=[
  lines.find(x=>x.includes("status:")&&x.includes(".includes(continuation.stoppedReason)")),
  lines.find(x=>x.includes("status:")&&x.includes(".includes(result.stoppedReason)")),
  lines.find(x=>x.includes("status:")&&x.includes(".includes(outcome.stoppedReason)")),
  lines.find(x=>x.includes("const partial =")&&x.includes(".includes(stoppedReason)"))
 ];
 const reasons=["PAGE_COLLECTION_FAILED","PAGE_NAVIGATION_FAILED","RESULT_CONTEXT_CHANGED","PAGE_URL_UNAVAILABLE","PAGE_URL_INVALID","DYNAMIC_ADVANCE_FAILED","NOT_SEARCH_RESULT_PAGE","USER_STOPPED","PAGE_LIMIT","NO_NEXT_PAGE","NO_MORE_RESULTS","REPEATED_PAGE","DYNAMIC_NO_NEW_RESULTS","NO_SCROLL_SURFACE","SCROLL_AT_END","DYNAMIC_NO_CHANGE",undefined];
 const abnormal=new Set(reasons.slice(0,8));
 for(const line of expressions){
  assert.ok(line);
  const expr=line.match(/\[[^\]]+\]\.includes\((?:\w+\.)?stoppedReason\)/)?.[0];assert.ok(expr);
  const classify=new Function("stoppedReason","return "+expr.replace(/\b(?:continuation|result|outcome)\.stoppedReason/g,"stoppedReason"));
  for(const reason of reasons)assert.equal(classify(reason),abnormal.has(reason));
 }
 assert.ok(bg.includes('if(["RESULT_CONTEXT_CHANGED","PAGE_URL_UNAVAILABLE","PAGE_URL_INVALID","USER_STOPPED"].includes(result.stoppedReason))throw Error("RESULT_CONTEXT_CHANGED")'));
});
