const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const S=require("../adapters/upload-confirmation.js");
const H=require("../engine-health.js");
const bg=fs.readFileSync("background.js","utf8");
const runtime=fs.readFileSync("adapters/upload-runtime.js","utf8");
test("handoff attempt is sticky after empty, replaced and unknown confirmation",()=>{
 for(const phase of ["INPUT_REPLACED","INPUT_EMPTY","HANDOFF_UNVERIFIED"]){
  const f=S.make({engineId:"google-lens-fr"});
  f.mark("INPUT_READY");f.mark("HANDOFF_ATTEMPTED");f.mark(phase);
  const v=f.snapshot();
  assert.equal(v.engineId,"google-lens-fr");assert.equal(v.handoffAttempted,true);
  assert.equal(v.fileInputAccepted,false);assert.equal(v.confirmed,false);
  f.mark("INPUT_READY");assert.throws(()=>f.mark("HANDOFF_ATTEMPTED"),/DUPLICATE_UPLOAD_HANDOFF/);
  f.mark("FAILED",{code:"UPLOAD_CONTROL_NOT_FOUND"});assert.equal(S.noHandoffEvidence(f.snapshot()),false);
 }
});
test("file accepted, explicit site acknowledgement, route and positive result are different proofs",()=>{
 const f=S.make({engineId:"bing-visual"});
 f.mark("INPUT_READY");f.mark("HANDOFF_ATTEMPTED");f.mark("FILE_SET");
 assert.equal(f.snapshot().confirmed,false);
 assert.throws(()=>f.mark("SITE_ACCEPTED"),/UPLOAD_ACCEPTANCE_NOT_CONFIRMED/);
 f.mark("SITE_ACCEPTED",{siteAcknowledged:true});assert.equal(f.snapshot().confirmed,false);
 assert.throws(()=>f.mark("RESULT_IMAGES",{count:1}),/RESULT_EVIDENCE_INSUFFICIENT/);
 f.mark("RESULT_ROUTE");
 assert.equal(f.snapshot().confirmed,false);
 for(const count of [0,-1,Infinity,NaN])assert.throws(()=>f.mark("RESULT_IMAGES",{count}),/RESULT_EVIDENCE_INSUFFICIENT/);
 assert.equal(f.mark("RESULT_IMAGES",{count:2}).confirmed,true);
});
test("legacy explicit pre-handoff failure remains eligible; contradictory evidence cannot replay",async()=>{
 const f=S.make();f.mark("ENTRY_FOUND");f.mark("FAILED",{code:"UPLOAD_CONTROL_NOT_FOUND"});
 assert.equal(S.noHandoffEvidence(f.snapshot()),true);
 let calls=0,inspects=0;
 const error=Object.assign(new Error("inconsistent evidence"),{code:"PRE_HANDOFF_CONTROL_NOT_FOUND",evidence:{handoffAttempted:true}});
 await assert.rejects(()=>S.runPreHandoffRetry(async()=>{calls++;throw error;},{
  engine:{category:"reverse"},localUpload:true,inspect:async()=>{inspects++;return {taskCurrent:true,sameEntry:true,blocked:false};}
 }),/inconsistent evidence/);
 assert.equal(calls,1);assert.equal(inspects,0);
});
function injectedFixture(mode){
 let writes=0,events=0,files=[];
 const input={get files(){return files;},set files(v){writes++;if(mode==="setter-throws")throw Error("assignment exception");files=mode==="empty"?[]:v;},
  dispatchEvent(){events++;if(mode==="event-throws")throw Error("site listener exception");return true;}};
 const root={JingSouUploadConfirmation:S,JingSouUploadRules:{engines:{fixture:{selectors:["#upload"],timeoutMs:1000}}}};
 const document={querySelector:s=>s==="#upload"?input:null,querySelectorAll:()=>[],createElement:()=>({style:{},remove(){}}),documentElement:{append(){}}};
 const location={origin:"https://fixture.test",hostname:"fixture.test",pathname:"/"};
 const File=class{},DataTransfer=class{constructor(){this.files=[];this.items={add:f=>this.files.push(f)};}};
 const Event=class{};
 new Function("globalThis","document","location","fetch","File","DataTransfer","Event","setTimeout",runtime)(root,document,location,async()=>({blob:async()=>({type:"image/png"})}),File,DataTransfer,Event,()=>0);
 return {run:()=>root.JingSouUploadRuntime.start({engineId:"fixture",origin:location.origin,dataUrl:"data:image/png;base64,AA"}),stats:()=>({writes,events,evidence:root.JingSouUploadRuntime.lastEvidence})};
}
test("actual ordinary upload: one successful assignment and two events, not search success",async()=>{
 const f=injectedFixture("success");assert.equal(await f.run(),true);
 const r=f.stats();assert.equal(r.writes,1);assert.equal(r.events,2);
 assert.equal(r.evidence.handoffAttempted,true);assert.equal(r.evidence.fileInputAccepted,true);
 assert.equal(r.evidence.confirmed,false);
});
test("actual ordinary upload: failed setter, empty control and listener failure never replay",async()=>{
 for(const mode of ["setter-throws","empty","event-throws"]){
  const f=injectedFixture(mode);assert.equal(await f.run(),false,mode);
  const r=f.stats();assert.equal(r.writes,1,mode);
  assert.equal(r.evidence.handoffAttempted,true);assert.equal(r.evidence.phase,"HANDOFF_UNVERIFIED");
  assert.equal(S.noHandoffEvidence(r.evidence),false);
 }
});
function trustedFixture({mode="success",cancel=false}={}){
 const a=bg.indexOf("async function setTrustedFileInput("),b=bg.indexOf("function inspectVisualSearchResults(",a);
 assert.ok(a>=0&&b>a);let checks=0,writes=0,detach=0;const traces=[];
 const chrome={debugger:{attach:async()=>{},detach:async()=>{detach++;},sendCommand:async(_target,cmd,args)=>{
  if(cmd==="Runtime.evaluate")return {result:{objectId:"fixture"}};
  if(cmd==="DOM.setFileInputFiles"){writes++;if(mode==="command-throws")throw Error("command response lost");return {};}
  if(cmd==="Runtime.callFunctionOn"){
   assert.ok(!args.functionDeclaration.includes("dispatchEvent"));
   if(mode==="context-replaced")throw Error("Execution context was destroyed");
   return {result:{value:{connected:true,count:mode==="empty"?0:1}}};
  }
  throw Error("unexpected command");
 }}};
 const fn=new Function("chrome","JingSouUploadConfirmation","setTimeout","clearTimeout","recordBugTraceBatch","console",bg.slice(a,b)+"\nreturn setTrustedFileInput;")(chrome,S,()=>1,()=>{},rows=>{traces.push(...rows);},{info(){},warn(){}});
 return {run:()=>fn(1,"fixture.png","google-lens-fr","task",async()=>{if(++checks===2&&cancel)throw Error("TASK_CHANGED");}),stats:()=>({writes,detach,traces})};
}
test("actual trusted upload readback is read-only and ambiguous control never replays",async()=>{
 for(const [mode,status] of [["success","input-set"],["context-replaced","input-replaced"],["empty","input-empty-unverified"]]){
  const f=trustedFixture({mode}),result=await f.run(),r=f.stats();
  assert.equal(result.status,status);assert.equal(result.evidence.handoffAttempted,true);
  assert.equal(result.evidence.confirmed,false);assert.equal(r.writes,1);assert.equal(r.detach,1);
  assert.equal(r.traces[0].stage,"UPLOAD_HANDOFF_ATTEMPTED");
 }
});
test("actual trusted upload command rejection is ambiguous and cancellation before write is safe",async()=>{
 const f=trustedFixture({mode:"command-throws"});let e;
 try{await f.run();}catch(error){e=error;}
 assert.equal(e.code,"UPLOAD_HANDOFF_UNVERIFIED");assert.equal(e.evidence.handoffAttempted,true);
 assert.equal(f.stats().writes,1);assert.equal(f.stats().detach,1);
 const cancelled=trustedFixture({cancel:true});await assert.rejects(cancelled.run,/TASK_CHANGED/);
 assert.equal(cancelled.stats().writes,0);assert.equal(cancelled.stats().detach,1);
});
test("queued target check rejects removed tab, navigation and cancellation on first attempt",async()=>{
 const a=bg.indexOf("async function assertUploadTarget("),b=bg.indexOf("async function runLiveSearch(",a);
 assert.ok(a>=0&&b>a);
 const url="https://fixture.test/search";
 for(const mode of ["ok","missing","changed","cancelled","late-cancelled"]){
  let calls=0,checks=0;
  const chrome={tabs:{get:async()=>mode==="missing"?null:{id:1,url:mode==="changed"?"https://other.test/":url}}};
  const isCurrent=()=>mode!=="cancelled"&&(mode!=="late-cancelled"||++checks===1);
  const fn=new Function("chrome","JingSouUploadConfirmation","queueSearchUpload","inspectPreHandoffRetry","setTimeout",bg.slice(a,b)+"\nreturn runGuardedUpload;")(chrome,S,async f=>f(),async()=>({taskCurrent:true,sameEntry:true,blocked:false}),fn=>fn());
  const run=()=>fn(1,{category:"reverse"},url,async()=>++calls,isCurrent);
  if(mode==="ok"){assert.equal(await run(),1);assert.equal(calls,1);}
  else{await assert.rejects(run,/TASK_CHANGED|UPLOAD_CANCELLED/);assert.equal(calls,0);}
 }
});
test("health and source integration preserve unverified handoff classification and prior result gates",()=>{
 assert.equal(H.observation({status:"failed",diagnosis:"UPLOAD_HANDOFF_UNVERIFIED"}).failure,"upload");
 assert.ok(bg.includes("assertUploadTarget(workerTab.id,uploadStartUrl"));
 assert.ok(bg.includes("assertUploadTarget(tab.id,entry"));
 assert.ok(bg.includes("await assertUploadTarget(tabId,entryUrl,isCurrent)"));
 assert.ok(bg.includes('return {status:"unverified",evidence:null}'));
 assert.ok(bg.includes("visual:ms=>waitForVisualSearchResults(tabId,engine,ms,uploadStartUrl)"));
 assert.ok(bg.includes("yandex:(ms,options)=>waitForYandexFirstResults(tabId,engine,ms,options)"));
});
