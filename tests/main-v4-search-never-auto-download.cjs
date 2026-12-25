const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const bg=fs.readFileSync("background.js","utf8");
function sources(bg){
 const cut=(a,b)=>{const i=bg.indexOf(a),j=bg.indexOf(b,i+1);if(i<0||j<=i)throw Error("source boundary "+a);return bg.slice(i,j)};
 const helpers="const cancelledInitialSearchKeys=new Set();\n"+cut("function shouldAutoUploadLocalImage(","\nfunction asLocalUploadEngine(")+"\n"+cut("async function retryImageSetEvidence(","\nasync function retryLiveEngine(")+"\n"+"function isGalleryRetryGeneration(value){\n return (typeof value===\"number\"&&Number.isSafeInteger(value))||\n  (typeof value===\"string\"&&value.trim()!==\"\"&&Number.isSafeInteger(Number(value)));\n}\nfunction galleryRetryGeneration(snapshot,requested){\n if(!snapshot?.taskId)throw Error(\"GALLERY_TASK_NOT_FOUND\");\n if(!isGalleryRetryGeneration(snapshot.createdAt))throw Error(\"GALLERY_TASK_GENERATION_INVALID\");\n const generation=Number(snapshot.createdAt);\n if(requested!==null&&requested!==undefined){\n  if(!isGalleryRetryGeneration(requested))throw Error(\"GALLERY_TASK_GENERATION_INVALID\");\n  if(Number(requested)!==generation)throw Error(\"SEARCH_TASK_CHANGED\");\n }\n return generation;\n}\nfunction galleryGenerationMatches(row,taskId,generation){\n return row?.taskId===taskId&&isGalleryRetryGeneration(row.createdAt)&&\n  isGalleryRetryGeneration(generation)&&Number(row.createdAt)===Number(generation);\n}\nconst initialSearchKey=(taskId,createdAt)=>{if(!taskId||!isGalleryRetryGeneration(createdAt))throw Error(\"SEARCH_TASK_GENERATION_INVALID\");return [String(taskId),String(Number(createdAt))].join(\"|\");};"+"\n"+cut("function imageVariants(","\n// Persistent, privacy-minimized download state.");
 return {helpers,live:cut("async function runLiveSearch(","\n// Main frame is replaced during a real visual-search upload/redirect."),batch:cut("async function collectBatchImage(","\nfunction waitForTabReady("),retry:cut("async function retryLiveEngine(","\nasync function batchSearch(")};
}
function fixture(bg,{kind="live",count=1,local=true,legacy=true,failure="",keyword=false}={}){
 const value=local?"data:image/png;base64,AA==":keyword?"sample keyword":"https://img.test/reference.jpg";
 const engines=Array.from({length:count},(_,i)=>({id:keyword?"keyword-"+i:["google-lens","bing-visual","yandex-tr"][i],name:"engine"+i,category:keyword?"keyword":"reverse",mode:local?"assist":"url"}));
 let seq=10;const uploadSessions=new Map();const calls={disk:0,download:0,memory:[],ready:[],removed:[],errors:[]};
 const denied=()=>{calls.disk++;throw Error("DISK_UPLOAD_FORBIDDEN")},noop=async()=>{};
 const galleryState=new Map();
 let uuidSequence=0;
 const deps={JingSouTaskRuntime:require("../multi-engine-task-runtime.js"),JingSouIdentity:require("../resource/identity.js"),retryImageSetEvidence:async images=>({sha256:"a".repeat(64),count:images.length}),globalManagerSettingsReady:Promise.resolve(),globalSearchManager:require('../adaptive-search-scheduler').createGlobalManager({maxConcurrency:4,kindMaxConcurrency:{keyword:3,upload:1}}),
 chrome:{runtime:{getURL:x=>"chrome-extension://fixture/"+x},downloads:{download:()=>{calls.download++;throw Error("DOWNLOAD_FORBIDDEN")}},storage:{onChanged:{addListener:noop,removeListener:noop},local:{get:async()=>({trustedVisualUpload:legacy,diagnosticLogs:[]})}},tabs:{create:async()=>({id:1,windowId:1}),get:async id=>({id,url:"https://fixture.test/"}),update:noop,remove:async id=>calls.removed.push(id)},tabGroups:{update:noop}},
 crypto:{randomUUID:()=>"task-"+(++uuidSequence),subtle:require("node:crypto").webcrypto.subtle},asLocalUploadEngine:e=>e,safeRotationMetrics:()=>null,saveSearchHistory:noop,livePublishQueue:Promise.resolve(),galleryTabs:new Map(),collectorWindows:new Map(),collectorGroups:new Map(),readGalleryTask:async id=>galleryState.get(id),writeGalleryTask:async row=>{galleryState.set(row.taskId,structuredClone(row));return structuredClone(row)},recoveryGuard:{busy:()=>false},recordBugTraceBatch:()=>{},assertDispatchSnapshot:async()=>{},traceCollectorTab:()=>{},traceCollectorClose:()=>{},galleryPageReceipt:()=>null,publishLiveResults:async()=>true,runConcurrent:async(items,_n,worker)=>{await Promise.all(items.map(worker))},
 isTrustedUploadEngine:()=>true,createTrustedUploadFile:denied,removeTrustedUploadFile:denied,handoffTrustedUpload:denied,
 JingSouEngineCapabilities:{preflight:()=>({ok:true}),describe:e=>({kind:e.category,family:e.id.startsWith("google")?"google":e.id.startsWith("bing")?"bing":"yandex"})},JingSouResultReadiness:require("../search-result-readiness.js"),JingSouResultConfirmation:require("../adapters/result-confirmation.js"),
 createCollectorTab:async()=>({tab:{id:++seq},isolated:false}),buildEngineUrl:()=>"https://fixture.test/",waitForTabReady:async()=>true,ensureKeywordResultRoute:noop,queueSearchUpload:fn=>fn(),withUploadTabFocus:(_t,_g,fn)=>fn(),assertUploadTarget:noop,inspectPreHandoffRetry:async()=>({}),
 JingSouUploadConfirmation:require("../adapters/upload-confirmation.js"),runGuardedUpload:(_t,_e,_u,fn)=>fn(),JingsouTaskDB:{get:async()=>({status:"running"})},createUploadResultSession:async(_taskId,_tabId,engine)=>{const receipt={handoffMayHaveOccurred:false,writeAttemptEvidence:false,resultEvidenceConfirmed:false,resultRouteObserved:false,baselineCount:0,validUniqueImages:0};const session={observe(value){receipt.handoffMayHaveOccurred=true;receipt.writeAttemptEvidence=value?.evidence?.handoffAttempted===true;},assertPublish:async()=>{if(!receipt.resultEvidenceConfirmed)throw Error("RESULT_EVIDENCE_NOT_CONFIRMED");},snapshot:()=>({...receipt}),confirmResultEvidence(){receipt.resultRouteObserved=true;receipt.validUniqueImages=1;receipt.resultEvidenceConfirmed=true;}};uploadSessions.set(engine.id,session);return session;},readinessWithYandexTrRetry:async(_t,e,ctx)=>{calls.ready.push([e.id,ctx.trusted]);if(failure==="ready")throw Error("UPLOAD_NOT_CONFIRMED");return {readiness:{first:{images:[]}},session:ctx.session}},
 uploadSearchImage:async(_t,e,v)=>{calls.memory.push([e.id,v]);if(failure==="upload")throw Error("UPLOAD_FAILED");return {status:"input-set",evidence:{handoffAttempted:true}}},
 waitForProviderReadiness:async(_t,e,o)=>{calls.ready.push([e.id,o.trusted]);if(failure==="ready")throw Error("UPLOAD_NOT_CONFIRMED");return {}},
 classifyBingVisualRoute:()=>"FIXTURE",JingSouUploadResultSession:{wrap:x=>x},createSearchPageAPI:()=>({currentUrl:async()=>"https://lens.google.com/search?vsrid=google_12345678",collect:async()=>[]}),
 JingSouSearchContinuation:{...require("../search-continuation.js"),isPartialStop:()=>false,collect:async(_t,e,_a,o)=>{if(failure==="collect")throw Error("RESULT_PARSE_EMPTY");uploadSessions.get(e.id)?.confirmResultEvidence();await o.onPage({parsed:1,newImages:[{url:"https://img.test/"+e.id+".jpg"}],page:1,maxPages:5,mode:"first"});return {visitedPages:1,stoppedReason:"NO_NEXT_PAGE",pages:[{mode:"first"}]}}},
 appendUnmergedResult:(m,x,id)=>{m.set(x.url,{...x,engineId:id});return true},recordEngineDiagnostic:async x=>{if(x.error)calls.errors.push(x.error)},releaseCollectorTab:noop,
 JingSouReadRecovery:{decide:()=>({allowed:false,code:"FIXTURE"})},identifyCollectionFailure:()=>"RESULT_PARSE_EMPTY",JingSouAdaptiveSearch:{managedConcurrency:require('../adaptive-search-scheduler').managedConcurrency,verifiedEvidence:()=>({directLimit:2,reports:{},reason:"fixture"}),evidence:()=>({directLimit:2,reports:{}}),order:x=>x,runProgressive:async(items,o)=>{await Promise.all(items.map(o.onWave))},normalize:()=>"negative"},console:{warn:(...x)=>calls.errors.push(x.map(y=>String(y)).join(" "))},rollbackPendingGallery:noop
 };
 const extracted=sources(bg);const fn=new Function(...Object.keys(deps),extracted.helpers+extracted[kind]+"\nreturn "+(kind==="live"?"runLiveSearch":"collectBatchImage")+";")(...Object.values(deps));
 return {calls,value,run:()=>kind==="live"?fn(engines,value,"test",value):fn(engines,value,noop,"task",null,new Map(),1700000000000,0)};
}
async function runCases(bg){
 let cases=0;const check=(v,m)=>{if(!v)throw Error(m)};
 for(const kind of ["live","batch"])for(const count of [1,3])for(const local of [false,true])for(const legacy of [false,true])for(const failure of ["","upload","ready","collect"]){
 if(!local&&failure==="upload")continue;
 const p={kind,count,local,legacy,failure},f=fixture(bg,p),r=await f.run(),c=f.calls;
 check(!c.disk&&!c.download,"automatic download "+JSON.stringify(p));check(c.memory.length===(local?count:0),"memory upload count "+JSON.stringify({p,memory:c.memory,errors:c.errors}));check(c.memory.every(x=>x[1]===f.value),"input mutated");check(c.ready.length===(local&&failure==="upload"?0:count),"missing or duplicate readiness "+JSON.stringify({p,ready:c.ready}));check(c.ready.every(x=>x[1]===false),"wrong readiness");check((kind==="live"?r.count:r.images.length)===(failure?0:count),"unexpected result "+JSON.stringify({p,r,errors:c.errors}));check(!c.removed.length,"tab removed");cases++;
 }
 for(const kind of ["live","batch"]){const f=fixture(bg,{kind,local:false,keyword:true,legacy:true}),r=await f.run();check(!f.calls.disk&&!f.calls.download&&!f.calls.memory.length,"keyword regression");check(f.calls.ready.length===1&&f.calls.ready[0][1]===false,"keyword readiness missing or trusted");check((kind==="live"?r.count:r.images.length)===1,"keyword result");cases++;}
 const extracted=sources(bg);for(const src of Object.values(extracted))check(!/createTrustedUploadFile|handoffTrustedUpload|chrome\.downloads|trustedUploadFile/.test(src),"disk path reintroduced");for(const name of ["live","batch","retry"])check(extracted[name].includes("uploadSearchImage("),"memory path missing: "+name);
 const downloadScopes=[
  ["async function downloadImages(entries)","function directResourceUrl("],
  ["async function downloadResourceFile(raw)","let fluxDownBatchActive = false;"]
 ].map(([start,end])=>{const a=bg.indexOf(start),b=bg.indexOf(end,a+1);check(a>=0&&b>a,"explicit download boundary "+start);return [a,b];});
 const downloadCalls=[...bg.matchAll(/chrome\.downloads\.download\s*\(/g)].map(m=>m.index);
 check(downloadCalls.length===2,"explicit download call count changed without contract review");
 for(const at of downloadCalls)check(downloadScopes.some(([a,b])=>at>=a&&at<b),"download call escaped explicit user action");
 return cases;
}
test("initial and batch search never download input",async()=>{
 const previous=globalThis.navigator;
 if(previous===undefined)Object.defineProperty(globalThis,"navigator",{value:{userAgent:"JingSou Node regression fixture"},configurable:true});
 try{assert.equal(await runCases(bg),58);}finally{if(previous===undefined)delete globalThis.navigator;}
});

// Historical retry contract (02c5039d): current dependency boundary, noGroup fails before creating a page.
(()=>{
const {test}=require("node:test");
const fs=require("node:fs"),assert=require("node:assert/strict");
const bg=fs.readFileSync("background.js","utf8");
const a=bg.indexOf("async function retryLiveEngine("),b=bg.indexOf("// Explicit snapshot of a committed batch row.",a);
assert.ok(a>=0&&b>a);
const src=bg.slice(a,b);
function fixture(src,{local=true,failAt="",trusted=true,groupChanged=false,oldResults=true,noGroup=false,closeTab=false,navigated=false,pending=false,loading=false}={}){
 const engine={id:"google-lens",name:"Google",category:"reverse",mode:local?"assist":"url"};
 const value=local?"data:image/png;base64,AA==":"https://image.test/original.png";
 const other={engineId:"bing-visual",resultId:"other",url:"https://image.test/other.png"},old={engineId:engine.id,resultId:"old",url:"https://image.test/old.png"},fresh={engineId:engine.id,resultId:"new",url:"https://image.test/new.png"};
 let data={taskId:"task",createdAt:1,running:false,images:oldResults?[old,other]:[other],engineTabs:{[engine.id]:1,"bing-visual":3},engineStatuses:{[engine.id]:{status:"failed",count:1},"bing-visual":{status:"done",count:1}}};
 const Runtime=require("../multi-engine-task-runtime.js"),Identity=require("../resource/identity.js");
 const attemptId="retry-attempt",managerTaskId="retry-manager",managerGeneration=1;
 const runtime=Runtime.createEngineRun({taskId:"task",taskCreatedAt:1,itemIndex:null,engineId:engine.id,region:null,
  attemptId,managerTaskId,managerGeneration,engineRunId:Identity.engineRunId("task",engine.id)},1);
 data.engineStatuses[engine.id].managerJob={version:1,managerTaskId,managerGeneration,galleryTaskId:"task",galleryGeneration:1,
  engineId:engine.id,itemIndex:null,state:"queued",attemptId,engineRunId:runtime.engineRunId,region:null,
  runtimeVersion:2,runtime,updatedAt:1};
 const Runtime=require("../multi-engine-task-runtime.js"),Identity=require("../resource/identity.js");
 const attemptId="retry-attempt",managerTaskId="retry-manager",managerGeneration=1;
 const runtime=Runtime.createEngineRun({taskId:"task",taskCreatedAt:1,itemIndex:null,engineId:engine.id,region:null,
  attemptId,managerTaskId,managerGeneration,engineRunId:Identity.engineRunId("task",engine.id)},1);
 data.engineStatuses[engine.id].managerJob={version:1,managerTaskId,managerGeneration,galleryTaskId:"task",galleryGeneration:1,
  engineId:engine.id,itemIndex:null,state:"queued",attemptId,engineRunId:runtime.engineRunId,region:null,
  runtimeVersion:2,runtime,updatedAt:1};
 const clone=x=>JSON.parse(JSON.stringify(x)),calls={download:0,disk:0,handoff:0,memory:0,collect:0,ready:0,trusted:[],created:0},removed=[],writes=[],groupUpdates=[];
 const tabs={1:{id:1,groupId:5,windowId:1,url:"https://lens.google.com/old"},2:{id:2,groupId:groupChanged?6:5,windowId:1,url:"https://lens.google.com/new"}};
 const disk=()=>{calls.disk++;throw Error("DISK_UPLOAD_FORBIDDEN")};
 const deps={globalManagerSettingsReady:Promise.resolve(),globalSearchManager:require('../adaptive-search-scheduler').createGlobalManager({maxConcurrency:4,kindMaxConcurrency:{keyword:3,upload:1}}),
  readGalleryTask:async()=>clone(data),writeGalleryTask:async (row,_activate,_canWrite,options={})=>{data=clone(row);writes.push(clone(row));return options?.returnReadback===true?clone(data):null},asLocalUploadEngine:e=>e,
  chrome:{downloads:{download:()=>{calls.download++;throw Error("DOWNLOAD_FORBIDDEN")}},storage:{local:{get:async()=>({trustedVisualUpload:trusted})}},runtime:{getURL:path=>"chrome-extension://test/"+path},tabs:{get:async id=>{if(!tabs[id])throw Error("No tab with id");return {...tabs[id]}},query:async()=>[{id:99,url:"chrome-extension://test/gallery.html?task=task",windowId:1,active:true}],remove:async id=>removed.push(id)},tabGroups:{update:async(id,options)=>groupUpdates.push(options)}},
  createTrustedUploadFile:disk,handoffTrustedUpload:()=>{calls.handoff++;return disk()},removeTrustedUploadFile:disk,isTrustedUploadEngine:()=>true,
  recordBugTraceBatch:()=>{},safeRotationMetrics:()=>null,assertDispatchSnapshot:async()=>{},confirmedGalleryTabs:async()=>({[engine.id]:1}),confirmedGalleryTab:async()=>1,withCollectorGroup:async(_id,fn)=>fn(),recoverCollectorGroup:async()=>noGroup?null:{groupId:5,windowId:1},
  JingSouEngineCapabilities:{preflight:()=>failAt==="preflight"?{ok:false,code:"PREFLIGHT_DENIED",message:"fixture"}:{ok:true},describe:e=>({kind:e.category,family:"google"})},
  createRetryCollectorTab:async(_url,g)=>{if(!g)throw Error("ORIGINAL_TASK_GROUP_UNAVAILABLE");calls.created++;return {tab:{...tabs[2]},groupId:g.groupId,windowId:g.windowId}},buildEngineUrl:()=>tabs[2].url,waitForTabReady:async()=>true,
  ensureKeywordResultRoute:async()=>{},runGuardedUpload:async(_id,_e,_url,action)=>action(),
  createUploadResultSession:async()=>({observe(){},assertPublish:async()=>{},snapshot:()=>({fixture:true,handoffMayHaveOccurred:true,
    writeAttemptEvidence:true,resultEvidenceConfirmed:true,resultRouteObserved:true,validUniqueImages:1,baselineCount:0})}),
  uploadSearchImage:async(_id,_e,input)=>{calls.memory++;if(input!==value)throw Error("ORIGINAL_INPUT_CHANGED");if(failAt==="upload")throw Error("UPLOAD_FAILED");return {status:"input-set"}},
  readinessWithYandexTrRetry:async(_id,_e,opts)=>{calls.ready++;calls.trusted.push(opts.trusted);if(opts.trusted!==false)throw Error("TRUSTED_MODE_UNEXPECTED");if(failAt==="ready"){if(closeTab)delete tabs[2];else if(navigated)tabs[2]={...tabs[2],url:"https://unrelated.test/"};else if(pending)tabs[2]={...tabs[2],pendingUrl:"https://unrelated.test/"};else if(loading)tabs[2]={...tabs[2],status:"loading"};throw Error("UPLOAD_NOT_CONFIRMED");}return {session:opts.session,readiness:{first:null}}},
  JingSouUploadResultSession:{wrap:x=>x},createSearchPageAPI:()=>({}),
  JingSouSearchContinuation:{isPartialStop:()=>false,identity:x=>x.url,collect:async(_id,_e,_api,opts)=>{calls.collect++;if(failAt==="collect")throw Error("RESULT_PARSE_EMPTY");if(failAt==="empty")return {visitedPages:1,stoppedReason:"NO_NEXT_PAGE"};await opts.onPage({parsed:1,newImages:[fresh],page:1,maxPages:5,mode:"first"});return {visitedPages:1,stoppedReason:"NO_NEXT_PAGE"}}},
  appendUnmergedResult:(m,x,id,index,runContext)=>{m.set(x.resultId,{...x,engineId:id,...(runContext?{engineRunContexts:[runContext]}:{})});return true},recordEngineDiagnostic:async()=>{},JingSouUploadConfirmation:require("../adapters/upload-confirmation.js"),galleryPageReceipt:()=>null,traceCollectorTab:()=>{},traceCollectorClose:()=>{},
  collectorGroups:new Map([["task",5]]),collectorWindows:new Map(),releaseCollectorTab:async()=>{}
 };
 const fn=new Function(...Object.keys(deps),sources(bg).helpers+src+"\nreturn retryLiveEngine;")(...Object.values(deps));
 return {run:()=>fn(engine,"task",value,{bind(){},current:()=>true}),state:()=>data,calls,removed,writes,groupUpdates};
}
async function checkCases(src){
 const assert=(condition,message)=>{if(!condition)throw Error(message)};
 let count=0,rows=[];
 for(const local of [true,false])for(const trusted of [true,false])for(const failAt of ["","preflight","upload","ready","collect","empty"])for(const groupChanged of [false,true]){
  if(!local&&failAt==="upload")continue;
  const f=fixture(src,{local,trusted,failAt,groupChanged});let error="";
  try{await f.run()}catch(e){error=String(e.message||e)}
  const shouldFail=Boolean(failAt||groupChanged);
  assert(Boolean(error)===shouldFail,"unexpected outcome "+JSON.stringify({local,trusted,failAt,groupChanged,error}));
  assert(f.calls.download===0&&f.calls.disk===0&&f.calls.handoff===0,"download or disk path");
  assert(f.calls.memory===(local&&!groupChanged&&failAt!=="preflight"?1:0),"unexpected memory upload count "+JSON.stringify({local,legacyTrustedUpload:trusted,failAt,groupChanged,calls:f.calls}));
  assert(f.calls.ready===(!groupChanged&&failAt!=="preflight"&&failAt!=="upload"?1:0),"unexpected readiness count");
  assert(f.calls.trusted.every(v=>v===false),"trusted readiness mode unexpectedly enabled");
  assert(f.state().running===false,"stuck running");
  assert(f.state().images.some(x=>x.resultId==="other"),"other lost");
  assert(f.state().engineTabs["bing-visual"]===3,"other tab modified");
  assert(shouldFail?f.state().images.some(x=>x.resultId==="old"):f.state().images.some(x=>x.engineId==="google-lens"&&x.url==="https://image.test/new.png"),"target result preservation mismatch "+JSON.stringify({local,trusted,failAt,groupChanged,images:f.state().images}));
  assert(f.state().engineTabs["google-lens"]===(shouldFail?1:2),"replacement wrong");
  assert(!f.removed.includes(3),"other tab closed");
  assert(shouldFail?f.removed.length===0:f.removed.length===1&&f.removed[0]===1,"incorrect tab cleanup");
  assert(!f.groupUpdates.some(x=>x.collapsed===true),"retry group unexpectedly collapsed");
  count++;
 }
 return count;
}
test("single-engine retry never downloads regardless of legacy upload flag; preserve original group and other results",async()=>{assert.equal(await checkCases(src),44);assert.doesNotMatch(src,/createTrustedUploadFile|handoffTrustedUpload|chrome\.downloads/);});

async function retentionCases(src){
 const assert=(v,m)=>{if(!v)throw Error(m)};
 let count=0;
 for(const oldResults of [false,true])for(const groupChanged of [false,true])for(const noGroup of [false,true])for(const closeTab of [false,true]){
  if(groupChanged&&noGroup||groupChanged&&closeTab)continue;
  const f=fixture(src,{oldResults,groupChanged,noGroup,closeTab,failAt:"ready"});
  let error="";try{await f.run()}catch(e){error=e.message;}
  assert(error.length>0,"expected failure");
  assert(!noGroup||f.calls.created===0,"unconfirmed group cannot create a retry page");
  assert(f.removed.length===0,"failed reverse retry closed a tab");
  assert(!f.groupUpdates.some(x=>x.collapsed===true),"group collapsed");
  assert(f.state().running===false,"running stuck");
  assert(f.state().images.length===(oldResults?2:1),"old images altered");
  const expected=!oldResults&&!groupChanged&&!noGroup&&!closeTab?2:1;
  assert(f.state().engineTabs["google-lens"]===expected,"wrong recovery binding");
  assert(f.state().engineTabs["bing-visual"]===3,"other binding altered");
  assert(f.state().engineStatuses["google-lens"].retryPageRetained===(!closeTab&&!noGroup),"retention status wrong");
  assert(error.includes("重搜网页已保留")===(!closeTab&&!noGroup),"retention message wrong");
  count++;
 }
 return count;
}
test("failed reverse retry preserves page and only rebinds verified zero-result engine",async()=>assert.equal(await retentionCases(src),10));

test("navigated retry tab stays open without rebinding",async()=>{
 const f=fixture(src,{oldResults:false,failAt:"ready",navigated:true});
 await assert.rejects(f.run,/重搜网页已保留/);
 assert.deepEqual(f.removed,[]);assert.equal(f.state().engineTabs["google-lens"],1);
});

for(const mode of ["pending","loading"])test(mode+" retained retry page cannot rebind a zero-result engine",async()=>{
  const f=fixture(src,{oldResults:false,failAt:"ready",[mode]:true});
  await assert.rejects(f.run,/重搜网页已保留/);
  assert.deepEqual(f.removed,[]);assert.equal(f.state().engineTabs["google-lens"],1,mode);
});
})();
