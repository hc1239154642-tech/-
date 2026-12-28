const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const policy=require("../adapters/upload-confirmation.js");
const caps=require("../search-engine-capabilities.js");
const ctx={URL};ctx.globalThis=ctx;
vm.runInNewContext(fs.readFileSync("engines.js","utf8"),ctx);
const reverse=ctx.ENGINE_CATALOG.filter(e=>e.category==="reverse");
const ready={localUpload:true,errorCode:"PRE_HANDOFF_CONTROL_NOT_FOUND",attempt:0,taskCurrent:true,sameEntry:true,blocked:false};
const engine=reverse[0];
const state={taskCurrent:true,sameEntry:true,blocked:false};
const failure=()=>Object.assign(new Error("missing control before handoff"),{code:"PRE_HANDOFF_CONTROL_NOT_FOUND"});
test("generic retry is not restricted to Google/Bing; all supported reverse catalog entries participate",()=>{
 assert.ok(reverse.length>=31);
 for(const item of reverse.filter(e=>caps.preflight(e,"data:image/png;base64,AA").ok))
  assert.equal(policy.preHandoffRetry({...ready,engine:item}),true,item.id);
 assert.equal(policy.preHandoffRetry({...ready,engine:{category:"reverse",id:"custom-test"}}),true);
 assert.equal(caps.preflight(reverse.find(e=>e.id==="lianty"),"data:image/png;base64,AA").ok,false);
});
test("missing evidence, login/challenge, cancellation, changed route, URL/text search never reupload",()=>{
 for(const changes of [{localUpload:false},{taskCurrent:false},{sameEntry:false},{blocked:true},{attempt:1},
  {errorCode:"UPLOAD_INPUT_EMPTY"},{errorCode:"UPLOAD_FAILED"},{errorCode:"SITE_REQUIRES_VERIFICATION"},
  {engine:{category:"keyword"}},{engine:{category:"design"}}])
  assert.equal(policy.preHandoffRetry({...ready,engine,...changes}),false);
 assert.equal(policy.preHandoffRetry({engine}),false);
});
test("only affirmative pre-file evidence is eligible",()=>{
 const evidence={phase:"FAILED",errorCode:"UPLOAD_CONTROL_NOT_FOUND",fileInputAccepted:false,siteResultRoute:false,steps:[{stage:"ENTRY_FOUND"},{stage:"FAILED"}]};
 assert.equal(policy.noHandoffEvidence(evidence),true);
 for(const steps of [[],[{stage:"INPUT_READY"},{stage:"FAILED"}],[{stage:"FILE_SET"},{stage:"FAILED"}]])
  assert.equal(policy.noHandoffEvidence({...evidence,steps}),false);
 assert.equal(policy.noHandoffEvidence(null),false);
});
test("at most one repeat, including if retry fails; success is never repeated",async()=>{
 for(const failures of [0,1,2]){
  let attempts=0;
  const run=()=>policy.runPreHandoffRetry(async()=>{if(attempts++<failures)throw failure();return "ok"},
    {engine,localUpload:true,inspect:async()=>state});
  if(failures===2)await assert.rejects(run);else assert.equal(await run(),"ok");
  assert.equal(attempts,failures===0?1:2);
 }
});
test("recheck after backoff; do not retry on task cancellation or tab navigation",async()=>{
 for(const invalid of [{...state,taskCurrent:false},{...state,sameEntry:false},{...state,blocked:true}]){
  let attempts=0,reads=0;
  await assert.rejects(()=>policy.runPreHandoffRetry(async()=>{attempts++;throw failure();},{
   engine,localUpload:true,inspect:async()=>reads++===0?state:invalid}));
  assert.equal(attempts,1);
 }
});
test("main/custom/standalone/rerun/batch routes share policy; confirmed file handoff not replayed",()=>{
 const src=fs.readFileSync("background.js","utf8");
 assert.match(src,/noHandoffEvidence\(evidence\)/);
 assert.match(src,/runPreHandoffRetry\(/);
 assert.match(src,/fillCustomReverseUpload\(tab\.id,definition\.uploadRule\?engine:definition,searchValue,actualEntry,\{documentId:boundDoc,isCurrent\}\)/);
 assert.match(src,/runGuardedUpload\(tabId,engine,entry/);
 assert.match(src,/runGuardedUpload\(tab.id,engine,uploadStartUrl/);
 assert.match(src,/JingsouTaskDB.get\(taskId\)\)\?\.status==="running"/);
 assert.match(src,/queueSearchUpload\(/);
});
