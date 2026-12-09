const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const bg=fs.readFileSync("background.js","utf8");
function sources(bg){
 const cut=(a,b)=>{const i=bg.indexOf(a),j=bg.indexOf(b,i+1);if(i<0||j<=i)throw Error("source boundary "+a);return bg.slice(i,j)};
 return {live:cut("async function runLiveSearch(","\n// Main frame is replaced during a real visual-search upload/redirect."),batch:cut("async function collectBatchImage(","\nfunction waitForTabReady("),retry:cut("async function retryLiveEngine(","\nasync function batchSearch(")};
}
function fixture(bg,{kind="live",count=1,local=true,legacy=true,failure="",keyword=false}={}){
 const value=local?"data:image/png;base64,AA==":keyword?"sample keyword":"https://img.test/reference.jpg";
 const engines=Array.from({length:count},(_,i)=>({id:keyword?"keyword-"+i:["google-lens","bing-visual","yandex-tr"][i],name:"engine"+i,category:keyword?"keyword":"reverse",mode:local?"assist":"url"}));
 let seq=10;const calls={disk:0,download:0,memory:[],ready:[],removed:[],errors:[]};
 const denied=()=>{calls.disk++;throw Error("DISK_UPLOAD_FORBIDDEN")},noop=async()=>{};
 const galleryState=new Map();
 const deps={
 chrome:{runtime:{getURL:x=>"chrome-extension://fixture/"+x},downloads:{download:()=>{calls.download++;throw Error("DOWNLOAD_FORBIDDEN")}},storage:{local:{get:async()=>({trustedVisualUpload:legacy,diagnosticLogs:[]})}},tabs:{create:async()=>({id:1,windowId:1}),get:async id=>({id,url:"https://fixture.test/"}),update:noop,remove:async id=>calls.removed.push(id)},tabGroups:{update:noop}},
 crypto:{randomUUID:()=>"task",subtle:require("node:crypto").webcrypto.subtle},asLocalUploadEngine:e=>e,safeRotationMetrics:()=>null,saveSearchHistory:noop,livePublishQueue:Promise.resolve(),galleryTabs:new Map(),collectorWindows:new Map(),collectorGroups:new Map(),readGalleryTask:async id=>galleryState.get(id),writeGalleryTask:async row=>{galleryState.set(row.taskId,structuredClone(row));return null},recoveryGuard:{busy:()=>false},recordBugTraceBatch:()=>{},assertDispatchSnapshot:async()=>{},traceCollectorTab:()=>{},traceCollectorClose:()=>{},galleryPageReceipt:()=>null,publishLiveResults:async()=>true,runConcurrent:async(items,_n,worker)=>{await Promise.all(items.map(worker))},
 isTrustedUploadEngine:()=>true,createTrustedUploadFile:denied,removeTrustedUploadFile:denied,handoffTrustedUpload:denied,
 JingSouEngineCapabilities:{preflight:()=>({ok:true}),describe:e=>({family:e.id.startsWith("google")?"google":e.id.startsWith("bing")?"bing":"yandex"})},JingSouResultReadiness:require("../search-result-readiness.js"),JingSouResultConfirmation:require("../adapters/result-confirmation.js"),
 createCollectorTab:async()=>({tab:{id:++seq},isolated:false}),buildEngineUrl:()=>"https://fixture.test/",waitForTabReady:async()=>true,ensureKeywordResultRoute:noop,queueSearchUpload:fn=>fn(),withUploadTabFocus:(_t,_g,fn)=>fn(),assertUploadTarget:noop,inspectPreHandoffRetry:async()=>({}),
 JingSouUploadConfirmation:require("../adapters/upload-confirmation.js"),runGuardedUpload:(_t,_e,_u,fn)=>fn(),JingsouTaskDB:{get:async()=>({status:"running"})},createUploadResultSession:async()=>({observe(){},assertPublish:noop,snapshot:()=>({baselineCount:0})}),readinessWithYandexTrRetry:async(_t,e,ctx)=>{calls.ready.push([e.id,ctx.trusted]);if(failure==="ready")throw Error("UPLOAD_NOT_CONFIRMED");return {readiness:{first:{images:[]}},session:ctx.session}},
 uploadSearchImage:async(_t,e,v)=>{calls.memory.push([e.id,v]);if(failure==="upload")throw Error("UPLOAD_FAILED");return {status:"input-set"}},
 waitForProviderReadiness:async(_t,e,o)=>{calls.ready.push([e.id,o.trusted]);if(failure==="ready")throw Error("UPLOAD_NOT_CONFIRMED");return {}},
 classifyBingVisualRoute:()=>"FIXTURE",JingSouUploadResultSession:{wrap:x=>x},createSearchPageAPI:()=>({currentUrl:async()=>"https://lens.google.com/search?vsrid=google_12345678",collect:async()=>[]}),
 JingSouSearchContinuation:{isPartialStop:()=>false,collect:async(_t,e,_a,o)=>{if(failure==="collect")throw Error("RESULT_PARSE_EMPTY");await o.onPage({parsed:1,newImages:[{url:"https://img.test/"+e.id+".jpg"}],page:1,maxPages:5,mode:"first"});return {visitedPages:1,stoppedReason:"NO_NEXT_PAGE",pages:[{mode:"first"}]}}},
 appendUnmergedResult:(m,x,id)=>{m.set(x.url,{...x,engineId:id});return true},recordEngineDiagnostic:async x=>{if(x.error)calls.errors.push(x.error)},releaseCollectorTab:noop,
 JingSouReadRecovery:{decide:()=>({allowed:false,code:"FIXTURE"})},identifyCollectionFailure:()=>"RESULT_PARSE_EMPTY",JingSouAdaptiveSearch:{verifiedEvidence:()=>({directLimit:2,reports:{},reason:"fixture"}),evidence:()=>({directLimit:2,reports:{}}),order:x=>x,runProgressive:async(items,o)=>{await Promise.all(items.map(o.onWave))},normalize:()=>"negative"},console:{warn:(...x)=>calls.errors.push(x.map(y=>String(y)).join(" "))},rollbackPendingGallery:noop
 };
 const fn=new Function(...Object.keys(deps),sources(bg)[kind]+"\nreturn "+(kind==="live"?"runLiveSearch":"collectBatchImage")+";")(...Object.values(deps));
 return {calls,value,run:()=>kind==="live"?fn(engines,value,"test",value):fn(engines,value,noop,"task")};
}
async function runCases(bg){
 let cases=0;const check=(v,m)=>{if(!v)throw Error(m)};
 for(const kind of ["live","batch"])for(const count of [1,3])for(const local of [false,true])for(const legacy of [false,true])for(const failure of ["","upload","ready","collect"]){
 if(!local&&failure==="upload")continue;
 const p={kind,count,local,legacy,failure},f=fixture(bg,p),r=await f.run(),c=f.calls;
 check(!c.disk&&!c.download,"automatic download "+JSON.stringify(p));check(c.memory.length===(local?count:0),"memory upload count "+JSON.stringify({p,memory:c.memory,errors:c.errors}));check(c.memory.every(x=>x[1]===f.value),"input mutated");check(c.ready.length===(local&&failure==="upload"?0:count),"missing or duplicate readiness "+JSON.stringify({p,ready:c.ready}));check(c.ready.every(x=>x[1]===false),"wrong readiness");check((kind==="live"?r.count:r.images.length)===(failure?0:count),"unexpected result "+JSON.stringify({p,r,errors:c.errors}));check(!c.removed.length,"tab removed");cases++;
 }
 for(const kind of ["live","batch"]){const f=fixture(bg,{kind,local:false,keyword:true,legacy:true}),r=await f.run();check(!f.calls.disk&&!f.calls.download&&!f.calls.memory.length,"keyword regression");check(f.calls.ready.length===1&&f.calls.ready[0][1]===false,"keyword readiness missing or trusted");check((kind==="live"?r.count:r.images.length)===1,"keyword result");cases++;}
 for(const src of Object.values(sources(bg))){check(!/createTrustedUploadFile|handoffTrustedUpload|chrome\.downloads|trustedUploadFile/.test(src),"disk path reintroduced");check(src.includes("uploadSearchImage("),"memory path missing")}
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
