const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const bg=fs.readFileSync("background.js","utf8");
function sources(bg){
 const cut=(a,b)=>{const i=bg.indexOf(a),j=bg.indexOf(b,i+1);if(i<0||j<=i)throw Error("source boundary "+a);return bg.slice(i,j)};
 return {live:cut("async function runLiveSearch(","\nfunction isTrustedUploadEngine("),batch:cut("async function collectBatchImage(","\nfunction waitForTabReady("),retry:cut("async function retryLiveEngine(","\nasync function batchSearch(")};
}
function fixture(bg,{kind="live",count=1,local=true,legacy=true,failure="",keyword=false}={}){
 const value=local?"data:image/png;base64,AA==":keyword?"sample keyword":"https://img.test/reference.jpg";
 const engines=Array.from({length:count},(_,i)=>({id:keyword?"keyword-"+i:["google-lens","bing-visual","yandex-tr"][i],name:"engine"+i,category:keyword?"keyword":"reverse",mode:local?"assist":"url"}));
 let seq=10;const calls={disk:0,download:0,memory:[],ready:[],removed:[],errors:[]};
 const denied=()=>{calls.disk++;throw Error("DISK_UPLOAD_FORBIDDEN")},noop=async()=>{};
 const deps={
 chrome:{runtime:{getURL:x=>"chrome-extension://fixture/"+x},downloads:{download:()=>{calls.download++;throw Error("DOWNLOAD_FORBIDDEN")}},storage:{local:{get:async()=>({trustedVisualUpload:legacy,diagnosticLogs:[]})}},tabs:{create:async()=>({id:1,windowId:1}),get:async id=>({id,url:"https://fixture.test/"}),update:noop,remove:async id=>calls.removed.push(id)},tabGroups:{update:noop}},
 crypto:{randomUUID:()=>"task"},asLocalUploadEngine:e=>e,saveSearchHistory:noop,writeGalleryTask:noop,galleryTabs:new Map(),collectorWindows:new Map(),collectorGroups:new Map(),recoveryGuard:{busy:()=>false},recordBugTraceBatch:()=>{},publishLiveResults:async()=>true,runConcurrent:async(items,_n,worker)=>{await Promise.all(items.map(worker))},
 isTrustedUploadEngine:()=>true,createTrustedUploadFile:denied,removeTrustedUploadFile:denied,handoffTrustedUpload:denied,
 JingSouEngineCapabilities:{preflight:()=>({ok:true}),describe:e=>({family:e.id.startsWith("google")?"google":e.id.startsWith("bing")?"bing":"yandex"})},
 createCollectorTab:async()=>({tab:{id:++seq},isolated:false}),buildEngineUrl:()=>"https://fixture.test/",waitForTabReady:async()=>true,ensureKeywordResultRoute:noop,queueSearchUpload:fn=>fn(),withUploadTabFocus:(_t,_g,fn)=>fn(),assertUploadTarget:noop,inspectPreHandoffRetry:async()=>({}),
 JingSouUploadConfirmation:{runPreHandoffRetry:fn=>fn(),preHandoffRetry:()=>false},runGuardedUpload:(_t,_e,_u,fn)=>fn(),JingsouTaskDB:{get:async()=>({status:"running"})},createUploadResultSession:async()=>({observe(){},assertPublish:noop,snapshot:()=>({})}),
 uploadSearchImage:async(_t,e,v)=>{calls.memory.push([e.id,v]);if(failure==="upload")throw Error("UPLOAD_FAILED");return {status:"input-set"}},
 waitForProviderReadiness:async(_t,e,o)=>{calls.ready.push([e.id,o.trusted]);if(failure==="ready")throw Error("UPLOAD_NOT_CONFIRMED");return {}},
 classifyBingVisualRoute:()=>"FIXTURE",JingSouUploadResultSession:{wrap:x=>x},createSearchPageAPI:()=>({}),
 JingSouSearchContinuation:{collect:async(_t,e,_a,o)=>{if(failure==="collect")throw Error("RESULT_PARSE_EMPTY");await o.onPage({parsed:1,newImages:[{url:"https://img.test/"+e.id+".jpg"}],page:1,maxPages:5,mode:"first"});return {visitedPages:1,stoppedReason:"NO_NEXT_PAGE",pages:[{mode:"first"}]}}},
 appendUnmergedResult:(m,x,id)=>{m.set(x.url,{...x,engineId:id});return true},recordEngineDiagnostic:async x=>{if(x.error)calls.errors.push(x.error)},releaseCollectorTab:noop,
 JingSouReadRecovery:{decide:()=>({allowed:false,code:"FIXTURE"})},identifyCollectionFailure:()=>"RESULT_PARSE_EMPTY",JingSouAdaptiveSearch:{evidence:()=>({directLimit:2,reports:{}}),order:x=>x,runProgressive:async(items,o)=>{await Promise.all(items.map(o.onWave))},normalize:()=>"negative"},console:{warn:(...x)=>calls.errors.push(x.map(y=>String(y)).join(" "))},rollbackPendingGallery:noop
 };
 const fn=new Function(...Object.keys(deps),sources(bg)[kind]+"\nreturn "+(kind==="live"?"runLiveSearch":"collectBatchImage")+";")(...Object.values(deps));
 return {calls,value,run:()=>kind==="live"?fn(engines,value,"test",value):fn(engines,value,noop,"task")};
}
async function runCases(bg){
 let cases=0;const check=(v,m)=>{if(!v)throw Error(m)};
 for(const kind of ["live","batch"])for(const count of [1,3])for(const local of [false,true])for(const legacy of [false,true])for(const failure of ["","upload","ready","collect"]){
 if(!local&&failure==="upload")continue;
 const p={kind,count,local,legacy,failure},f=fixture(bg,p),r=await f.run(),c=f.calls;
 check(!c.disk&&!c.download,"automatic download "+JSON.stringify(p));check(c.memory.length===(local?count:0),"memory upload count");check(c.memory.every(x=>x[1]===f.value),"input mutated");check(c.ready.every(x=>x[1]===false),"wrong readiness");check((kind==="live"?r.count:r.images.length)===(failure?0:count),"unexpected result "+JSON.stringify({p,r,errors:c.errors}));check(!c.removed.length,"tab removed");cases++;
 }
 for(const kind of ["live","batch"]){const f=fixture(bg,{kind,local:false,keyword:true,legacy:true}),r=await f.run();check(!f.calls.disk&&!f.calls.download&&!f.calls.memory.length,"keyword regression");check((kind==="live"?r.count:r.images.length)===1,"keyword result");cases++;}
 for(const src of Object.values(sources(bg))){check(!/createTrustedUploadFile|handoffTrustedUpload|chrome\.downloads|trustedUploadFile/.test(src),"disk path reintroduced");check(src.includes("uploadSearchImage("),"memory path missing")}
 check((bg.match(/chrome\.downloads\.download\s*\(/g)||[]).length===1,"explicit download missing or extra download");
 return cases;
}
test("initial and batch search never download input",async()=>assert.equal(await runCases(bg),58));
