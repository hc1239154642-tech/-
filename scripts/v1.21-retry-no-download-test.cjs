const {test}=require("node:test");
const fs=require("node:fs"),assert=require("node:assert/strict");
const bg=fs.readFileSync("background.js","utf8");
const a=bg.indexOf("async function retryLiveEngine("),b=bg.indexOf("\nasync function batchSearch(",a);
assert.ok(a>=0&&b>a);
const src=bg.slice(a,b);
function fixture(src,{local=true,failAt="",trusted=true,groupChanged=false,oldResults=true,noGroup=false,closeTab=false,navigated=false}={}){
 const engine={id:"google-lens",name:"Google",category:"reverse",mode:local?"assist":"url"};
 const value=local?"data:image/png;base64,AA==":"https://image.test/original.png";
 const other={engineId:"bing-visual",resultId:"other",url:"https://image.test/other.png"},old={engineId:engine.id,resultId:"old",url:"https://image.test/old.png"},fresh={engineId:engine.id,resultId:"new",url:"https://image.test/new.png"};
 let data={taskId:"task",running:false,images:oldResults?[old,other]:[other],engineTabs:{[engine.id]:1,"bing-visual":3},engineStatuses:{[engine.id]:{status:"failed",count:1},"bing-visual":{status:"done",count:1}}};
 const clone=x=>JSON.parse(JSON.stringify(x)),calls={download:0,disk:0,handoff:0,memory:0,collect:0,ready:0,created:0},removed=[],writes=[],groupUpdates=[];
 const tabs={1:{id:1,groupId:5,windowId:1,url:"https://lens.google.com/old"},2:{id:2,groupId:groupChanged?6:5,windowId:1,url:"https://lens.google.com/new"}};
 const disk=()=>{calls.disk++;throw Error("DISK_UPLOAD_FORBIDDEN")};
 const deps={
  readGalleryTask:async()=>clone(data),writeGalleryTask:async d=>{data=clone(d);writes.push(clone(d))},asLocalUploadEngine:e=>e,
  chrome:{downloads:{download:()=>{calls.download++;throw Error("DOWNLOAD_FORBIDDEN")}},storage:{local:{get:async()=>({trustedVisualUpload:trusted})}},tabs:{get:async id=>tabs[id],remove:async id=>removed.push(id)},tabGroups:{update:async(id,options)=>groupUpdates.push(options)}},
  createTrustedUploadFile:disk,handoffTrustedUpload:()=>{calls.handoff++;return disk()},removeTrustedUploadFile:disk,isTrustedUploadEngine:()=>true,
  recordBugTraceBatch:()=>{},recoverCollectorGroup:async()=>noGroup?null:{groupId:5},
  JingSouEngineCapabilities:{preflight:()=>failAt==="preflight"?{ok:false,code:"PREFLIGHT_DENIED",message:"fixture"}:{ok:true}},
  createCollectorTab:async()=>{calls.created++;return {tab:tabs[2],isolated:false}},buildEngineUrl:()=>tabs[2].url,waitForTabReady:async()=>true,
  ensureKeywordResultRoute:async()=>{},runGuardedUpload:async(_id,_e,_url,action)=>action(),
  createUploadResultSession:async()=>({observe(){},assertPublish:async()=>{},snapshot:()=>({fixture:true})}),
  uploadSearchImage:async(_id,_e,input)=>{calls.memory++;if(input!==value)throw Error("ORIGINAL_INPUT_CHANGED");if(failAt==="upload")throw Error("UPLOAD_FAILED");return {status:"input-set"}},
  waitForProviderReadiness:async(_id,_e,opts)=>{calls.ready++;if(opts.trusted!==false)throw Error("TRUSTED_MODE_UNEXPECTED");if(failAt==="ready"){if(closeTab)delete tabs[2];else if(navigated)tabs[2]={...tabs[2],url:"https://unrelated.test/"};throw Error("UPLOAD_NOT_CONFIRMED");}return {first:null}},
  JingSouUploadResultSession:{wrap:x=>x},createSearchPageAPI:()=>({}),
  JingSouSearchContinuation:{identity:x=>x.url,collect:async(_id,_e,_api,opts)=>{calls.collect++;if(failAt==="collect")throw Error("RESULT_PARSE_EMPTY");if(failAt==="empty")return {visitedPages:1,stoppedReason:"NO_NEXT_PAGE"};await opts.onPage({parsed:1,newImages:[fresh],page:1,maxPages:5,mode:"first"});return {visitedPages:1,stoppedReason:"NO_NEXT_PAGE"}}},
  appendUnmergedResult:(m,x)=>{m.set(x.resultId,x);return true},recordEngineDiagnostic:async()=>{},
  collectorGroups:new Map([["task",5]]),collectorWindows:new Map(),releaseCollectorTab:async()=>{}
 };
 const fn=new Function(...Object.keys(deps),src+"\nreturn retryLiveEngine;")(...Object.values(deps));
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
  assert(f.calls.memory===(local&&!groupChanged&&failAt!=="preflight"?1:0),"unexpected memory upload count");
  assert(f.state().running===false,"stuck running");
  assert(f.state().images.some(x=>x.resultId==="other"),"other lost");
  assert(f.state().engineTabs["bing-visual"]===3,"other tab modified");
  assert(f.state().images.some(x=>x.resultId===(shouldFail?"old":"new")),"target result lost");
  assert(f.state().engineTabs["google-lens"]===(shouldFail?1:2),"replacement wrong");
  assert(!f.removed.includes(3),"other tab closed");
  assert(shouldFail?f.removed.length===0:f.removed.length===1&&f.removed[0]===1,"incorrect tab cleanup");
  assert(!f.groupUpdates.some(x=>x.collapsed===true),"retry group unexpectedly collapsed");
  count++;
 }
 return count;
}
test("single-engine retry never downloads even with compatibility upload enabled; preserve original group and other results",async()=>{assert.equal(await checkCases(src),44);assert.doesNotMatch(src,/createTrustedUploadFile|handoffTrustedUpload|chrome\.downloads/);});

async function retentionCases(src){
 const assert=(v,m)=>{if(!v)throw Error(m)};
 let count=0;
 for(const oldResults of [false,true])for(const groupChanged of [false,true])for(const noGroup of [false,true])for(const closeTab of [false,true]){
  if(groupChanged&&noGroup||groupChanged&&closeTab)continue;
  const f=fixture(src,{oldResults,groupChanged,noGroup,closeTab,failAt:"ready"});
  let error="";try{await f.run()}catch(e){error=e.message;}
  assert(error.length>0,"expected failure");
  assert(f.removed.length===0,"failed reverse retry closed a tab");
  assert(!f.groupUpdates.some(x=>x.collapsed===true),"group collapsed");
  assert(f.state().running===false,"running stuck");
  assert(f.state().images.length===(oldResults?2:1),"old images altered");
  const expected=!oldResults&&!groupChanged&&!noGroup&&!closeTab?2:1;
  assert(f.state().engineTabs["google-lens"]===expected,"wrong recovery binding");
  assert(f.state().engineTabs["bing-visual"]===3,"other binding altered");
  assert(f.state().engineStatuses["google-lens"].retryPageRetained===!closeTab,"retention status wrong");
  assert(error.includes("重搜网页已保留")===!closeTab,"retention message wrong");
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
