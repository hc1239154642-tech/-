const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const G=require("../adapters/recovery-guard.js");
const PersistentQueue=require("../persistent-task-queue.js");
const bg=fs.readFileSync("background.js","utf8");
function concurrencyFixture(bg,G,{initial=true,local=true,fail=[],ambiguous=false}={}){
 const cut=(a,b)=>{const i=bg.indexOf(a),j=bg.indexOf(b,i+1);if(i<0||j<=i)throw Error("source boundary "+a);return bg.slice(i,j)};
 const clone=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x));
 const image=(id,version)=>({engineId:id,resultId:id+"-"+version,url:"https://img.test/"+id+"-"+version+".jpg"});
 const A="google-lens",B="bing-visual",C="yandex-tr",ids=[A,B,C];
 const original=ids.map(id=>image(id,"old")),fresh=ids.map(id=>image(id,"new"));
 const base={taskId:"task",createdAt:1000,running:initial,initialSearchRunning:initial,images:original,engineTabs:{[A]:1,[B]:2,[C]:3},
  engineStatuses:{[A]:{status:"failed"},[B]:{status:"failed"},[C]:{status:initial?"searching":"done"}}};
 let data={"galleryTask:task":clone(base),extractedImages:clone(base)};
 const tabs={1:{id:1,groupId:5,windowId:1,url:"https://site.test/a-old"},2:{id:2,groupId:ambiguous?6:5,windowId:1,url:"https://site.test/b-old"},3:{id:3,groupId:5,windowId:1,url:"https://site.test/c-old"}};
 const noop=async()=>{},removed=[],created=[],uploads=[],groupChanges=[],entered=new Set(),release={};
 let both;const bothEntered=new Promise(r=>both=r);
 const gates=Object.fromEntries([A,B].map(id=>[id,new Promise(r=>release[id]=r)]));
 const chrome={storage:{local:{get:async keys=>{await Promise.resolve();return Object.fromEntries((Array.isArray(keys)?keys:[keys]).map(k=>[k,clone(data[k])]))},
  set:async values=>{await Promise.resolve();Object.assign(data,clone(values));},remove:noop}},
  runtime:{getURL:path=>"chrome-extension://test/"+path},
   tabs:{get:async id=>clone(tabs[id]),query:async()=>[{id:99,url:"chrome-extension://test/gallery.html?task=task",windowId:1,active:true}],create:async({url,windowId=1})=>{const id=10+created.length,tab={id,groupId:-1,windowId,url,status:"complete"};created.push(tab);tabs[id]=tab;return clone(tab);},group:async({tabIds,groupId})=>{const id=groupId??5;for(const tabId of tabIds)tabs[tabId].groupId=id;return id;},remove:async id=>{removed.push(id);delete tabs[id];},onRemoved:{addListener(){}}},
  tabGroups:{get:async id=>[5,6].includes(id)?{id,windowId:1}:null,update:async(id,patch)=>groupChanges.push([id,patch])},
  downloads:{download:()=>{throw Error("UNEXPECTED_DOWNLOAD")}}};
 const collectorGroups=new Map([["task",5]]),collectorWindows=new Map([["task",1]]),collectorTabOwners=new Map([[1,{taskId:"task",engineId:A}],[2,{taskId:"task",engineId:B}],[3,{taskId:"task",engineId:C}]]);
 const deps={JingSouTaskRuntime:require("../multi-engine-task-runtime.js"),JingSouIdentity:require("../resource/identity.js"),chrome,windows:{getLastFocused:async()=>({id:1})},recoveryStartup:Promise.resolve(),globalManagerSettingsReady:Promise.resolve(),globalSearchManager:require("../adaptive-search-scheduler.js").createGlobalManager({maxConcurrency:4,kindMaxConcurrency:{keyword:3,upload:2}}),filterNewSearchEngines:async engines=>engines,isCustomReverseEngine:()=>false,admitSearchNetwork:async(_key,run,options)=>{if(options?.current&&!await options.current())throw Error("SEARCH_TASK_CHANGED");return run();},assertDispatchSnapshot:async()=>{},confirmedGalleryTab:async(stored,engineId)=>stored.engineTabs?.[engineId],confirmedGalleryTabs:async stored=>Object.fromEntries(Object.entries(stored.engineTabs||{}).filter(([id,tab])=>Number.isInteger(tab)&&tabs[tab]?.id===tab)),safeRotationMetrics:()=>null,isExistingEngineResultRoute:()=>true,readinessWithYandexTrRetry:async(_tab,_engine,ctx)=>({readiness:{first:{images:[]}},session:ctx.session}),galleryPageReceipt:()=>null,traceCollectorTab:(tabId,taskId,engineId)=>collectorTabOwners.set(tabId,{taskId,engineId}),traceCollectorClose:()=>{},JingSouRecoveryGuard:G,JingSouUploadConfirmation:require("../adapters/upload-confirmation.js"),structuredClone:clone,JingSouGalleryQuality:require("../gallery-quality.js"),navigator:{locks:{request:async(_key,options,callback)=>{const action=typeof options==="function"?options:callback;if(typeof action!=="function")throw Error("WEB_LOCK_CALLBACK_REQUIRED");return action({name:_key});}}},
  collectorGroups,collectorWindows,collectorTabOwners,sourceGalleryTabId:null,invokingGalleryTabId:null,ENGINE_CATALOG:ids.map(id=>({id})),withCollectorGroup:async(_key,action)=>action(),asLocalUploadEngine:e=>e,recordBugTraceBatch:()=>{},
  JingSouEngineCapabilities:{preflight:()=>({ok:true}),describe:e=>({kind:e?.id==="yandex-kz"?"manual":"reverse"})},
  buildEngineUrl:e=>"https://site.test/"+e.id,
  createCollectorTab:async(url,task)=>{const id=10+created.length;const tab={id,groupId:collectorGroups.get(task),windowId:1,url,status:"complete"};created.push(tab);tabs[id]=tab;return {tab,isolated:false};},
  waitForTabReady:async tabId=>{if(tabs[tabId])tabs[tabId].status="complete";return true;},ensureKeywordResultRoute:noop,bindSearchPage:async(_tabId,_url,documentId)=>documentId,withUploadTabFocus:(_t,_g,fn)=>fn(),
  runGuardedUpload:(_t,_e,_u,fn)=>fn(),createUploadResultSession:async()=>({observe(){},assertPublish:noop,snapshot:()=>({})}),
  uploadSearchImage:async(_t,e,v)=>{uploads.push([e.id,v]);return {status:"input-set"}},
  waitForProviderReadiness:async()=>({}),JingSouUploadResultSession:{wrap:x=>x},createSearchPageAPI:()=>({}),
  JingSouSearchContinuation:{identity:x=>x.url,isPartialStop:()=>false,collect:async(_t,e,_api,o)=>{
   await o.onPage({parsed:1,newImages:[image(e.id,"new")],page:1,maxPages:5,mode:"first",intermediate:true,pageUrl:"https://site.test/"+e.id,documentId:"doc-"+e.id});
   if(o.onNext)await o.onNext({page:1,url:"https://site.test/"+e.id,nextUrl:"https://site.test/"+e.id+"?page=2",documentId:"doc-"+e.id});
   entered.add(e.id);if(entered.size===2)both();await gates[e.id];
   if(fail.includes(e.id))throw Error("RESULT_PARSE_EMPTY");
   return {visitedPages:1,stoppedReason:"NO_NEXT_PAGE"};
  }},
  appendUnmergedResult:(m,x)=>{m.set(x.resultId,x);return true},recordEngineDiagnostic:noop,releaseCollectorTab:noop
 };
 const helperStart=bg.indexOf("function isGalleryRetryGeneration("),helperEnd=bg.indexOf("async function retryGalleryEngineOnce(",helperStart);
 const stateStart=bg.indexOf("const cancelledInitialSearchKeys = new Set();"),stateEnd=bg.indexOf("// Service-worker-owned history",stateStart);
 if(helperStart<0||helperEnd<=helperStart||stateStart<0||stateEnd<=stateStart)throw Error("gallery retry manager contract helpers missing");
 const resultContextStart=bg.indexOf("function imageVariants("),resultContextEnd=bg.indexOf("function applyContinuationProvenance(",resultContextStart);
 if(resultContextStart<0||resultContextEnd<=resultContextStart)throw Error("engine result context helper boundaries missing");
 const resultContextHelpers=bg.slice(resultContextStart,resultContextEnd);
 if(!resultContextHelpers.includes("function galleryRetryManifestEvidenceRefs(")||
  !resultContextHelpers.includes("async function digestEngineResultManifest("))
  throw Error("gallery retry result manifest helpers missing from isolated fixture");
 const retryGenerationHelpers=bg.slice(helperStart,helperEnd);
 const retryManagerState=bg.slice(stateStart,stateEnd);
 const uploadPolicyHelpers=cut("function shouldAutoUploadLocalImage(","function asLocalUploadEngine(");
 const keywordCategoryStart=bg.indexOf("function isKeywordSearchCategory("),keywordCategoryEnd=bg.indexOf("\n",keywordCategoryStart);
 if(keywordCategoryStart<0||keywordCategoryEnd<=keywordCategoryStart)throw Error("keyword category compatibility helper missing");
 const keywordCategoryHelper=bg.slice(keywordCategoryStart,keywordCategoryEnd);
 const source=keywordCategoryHelper+"\n"+resultContextHelpers+"\n"+uploadPolicyHelpers+"\n"+retryGenerationHelpers+"\n"+retryManagerState+"\n"+cut("let livePublishQueue=Promise.resolve();","// Explicit recovery:")+"\nconst recoveryGuard=JingSouRecoveryGuard.make();\n"+cut("async function retryGalleryEngineOnce(","\nasync function batchSearch");
 assert.ok(source.includes("function engineRunContextFromManager("),
  "retry fixture must load the production attempt-context validator used by retryLiveEngine");
 const fn=new Function(...Object.keys(deps),source+"\nreturn {galleryTabs,retryGalleryEngineOnce,publishLiveResults,recoverCollectorGroup};")(...Object.values(deps));
 fn.galleryTabs.set(99,"task");
 const value=local?"data:image/png;base64,AA==":"https://img.test/reference.jpg";
 const run=id=>fn.retryGalleryEngineOnce({id,name:id,category:"reverse",mode:local?"assist":"url"},"task",value,null,1000);
 const publish=()=>fn.publishLiveResults(base,new Map([original[0],original[1],fresh[2]].map(x=>[x.resultId,x])),{...base.engineStatuses,[C]:{status:"done"}},false);
 return {A,B,C,run,bothEntered,release,publish,get:()=>clone(data["galleryTask:task"]),removed,created,uploads,groupChanges,group:()=>fn.recoverCollectorGroup("task",base.engineTabs,A)};
}
async function concurrencyCases(bg,G){
 const check=(v,m)=>{if(!v)throw Error(m)};
 let count=0;
 for(const initial of [false,true])for(const local of [false,true])for(const reverse of [false,true])for(const mask of [0,1,2,3]){
  const fail=[...(mask&1?["google-lens"]:[]),...(mask&2?["bing-visual"]:[])];
  const f=concurrencyFixture(bg,G,{initial,local,fail});
  const settle=p=>p.then(v=>({v}),e=>({error:e.message}));
  const a=settle(f.run(f.A)),b=settle(f.run(f.B));
  await Promise.race([f.bothEntered,a.then(x=>{throw Error("A ended before both entered "+JSON.stringify(x))}),b.then(x=>{throw Error("B ended before both entered "+JSON.stringify(x))})]);
  check(f.get().running,"running lost before commit");
  for(const id of [f.A,f.B]){
   const checkpoint=f.get().engineStatuses[id]?.recoveryCheckpoint;
   check(checkpoint?.version===2&&checkpoint.phase==="navigation-pending"&&checkpoint.requiresUserAction===true&&checkpoint.replaySafe===false,
     "in-flight retry checkpoint missing or replayable "+id);
   check(checkpoint.taskId==="task"&&checkpoint.engineId===id&&checkpoint.attemptId===f.get().engineStatuses[id]?.managerJob?.runtime?.attemptId&&checkpoint.tabId!==null&&checkpoint.nextUrl.endsWith("?page=2"),
     "retry checkpoint identity/next-page intent incomplete "+id);
   check(checkpoint.tabIdentity?.tabId===checkpoint.tabId&&checkpoint.tabIdentity.windowId===1&&checkpoint.tabIdentity.groupId===5&&checkpoint.tabIdentity.complete===true&&
     checkpoint.tabIdentity.documentBound===true&&checkpoint.tabIdentity.documentId==="doc-"+id&&checkpoint.tabIdentity.urlMatchesPage===true,
     "retry checkpoint must bind the observed original tab/window/group/document "+id);
   check(checkpoint.recoveryProofEligible===false,"navigation-pending checkpoints are never eligible for automatic continuation "+id);
   check(checkpoint.cursor?.page===2&&checkpoint.cursor.nextUrl===checkpoint.nextUrl&&checkpoint.cursor.documentId==="doc-"+id,
     "retry checkpoint cursor and document receipt must agree "+id);
   check((local?checkpoint.uploadReceipt&&typeof checkpoint.uploadReceipt==="object":checkpoint.uploadReceipt===null)&&checkpoint.committedImages?.count===1&&checkpoint.stagedImages?.count===1&&
     /^[a-f0-9]{64}$/.test(checkpoint.committedImages.sha256)&&/^[a-f0-9]{64}$/.test(checkpoint.stagedImages.sha256)&&/^[a-f0-9]{64}$/.test(checkpoint.checkpointDigest),
     "retry checkpoint must bind upload receipt and committed/staged image identities "+id);
   const sha=async value=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value))),x=>x.toString(16).padStart(2,"0")).join("");
   check(checkpoint.committedImages.sha256===await sha(JSON.stringify(["https://img.test/"+id+"-old.jpg"]))&&
     checkpoint.stagedImages.sha256===await sha(JSON.stringify(["https://img.test/"+id+"-new.jpg"])),
     "checkpoint image-set hashes must describe the exact committed and staged identities "+id);
   const digestMaterial=cursor=>JSON.stringify({version:checkpoint.version,phase:checkpoint.phase,
     taskId:checkpoint.taskId,taskCreatedAt:checkpoint.taskCreatedAt,engineId:checkpoint.engineId,attemptId:checkpoint.attemptId,
     tabId:checkpoint.tabId,tabIdentity:checkpoint.tabIdentity,cursor,
     page:checkpoint.page,pageUrl:checkpoint.pageUrl,nextUrl:checkpoint.nextUrl,
     documentId:checkpoint.documentId,mode:checkpoint.mode,uploadReceipt:checkpoint.uploadReceipt,
     committedImages:checkpoint.committedImages,stagedImages:checkpoint.stagedImages,
     stagedPayload:checkpoint.stagedPayload,localImage:checkpoint.localImage,
     recoveryProofEligible:checkpoint.recoveryProofEligible,
     requiresUserAction:checkpoint.requiresUserAction,replaySafe:checkpoint.replaySafe});
   const proof=digestMaterial(checkpoint.cursor);
   check(checkpoint.checkpointDigest===await sha(proof),"checkpoint digest must cover every recovery identity field "+id);
   const tampered=digestMaterial({...checkpoint.cursor,nextUrl:checkpoint.cursor.nextUrl+"-tampered"});
   check(checkpoint.checkpointDigest!==await sha(tampered),"cursor tampering must invalidate the recovery proof "+id);
  }
  const duplicate=await settle(f.run(f.A));
check(/GALLERY_RETRY_ALREADY_ACTIVE/.test(duplicate.error||""),"same-engine duplicate reservation must be rejected");
  await f.publish();
  check(f.get().running&&f.get().initialSearchRunning===false,"initial completion overwrote active retries");
  check(f.get().images.some(x=>x.resultId===f.C+"-new"),"initial engine missing");
  const first=reverse?f.B:f.A,second=reverse?f.A:f.B;
  f.release[first]();const x=await(first===f.A?a:b);
  check(Boolean(x.error)===fail.includes(first),"first outcome "+JSON.stringify({first,x,fail}));
  check(f.get().running,"other retry running lost");
  f.release[second]();const y=await(second===f.A?a:b);
  check(Boolean(y.error)===fail.includes(second),"second outcome");
  await f.publish();
  const result=f.get();
  check(result.running===false,"running stuck");
  for(const id of [f.A,f.B]){
   const engineRows=result.images.filter(x=>x.engineId===id);
   const expectedUrl="https://img.test/"+id+(fail.includes(id)?"-old":"-new")+".jpg";
   check(engineRows.length===1&&engineRows[0].url===expectedUrl,
     "overwritten engine "+id+"; expectedUrl="+expectedUrl+"; actual="+JSON.stringify(engineRows.map(x=>({resultId:x.resultId,url:x.url})))+"; status="+JSON.stringify(result.engineStatuses[id]));
   if(!fail.includes(id)){
     const status=result.engineStatuses[id],context=engineRows[0].engineRunContexts?.find(x=>x.engineId===id);
     check(context&&context.attemptId===status.managerJob?.attemptId&&context.taskId==="task"&&context.taskCreatedAt===1000,
       "successful retry result lost its exact task/attempt card binding "+id);
   }
   check(result.engineStatuses[id].status===(fail.includes(id)?"failed":"done"),"overwritten status "+id);
   if(!fail.includes(id))check(result.engineStatuses[id].recoveryCheckpoint===null,"successful retry retained stale checkpoint "+id);
   else check(result.engineStatuses[id].recoveryCheckpoint?.requiresUserAction===true,"failed retry lost recovery gate "+id);
  }
  check(result.images.some(x=>x.resultId===f.C+"-new"),"other engine lost");
  check(f.created.length===2&&f.created.every(x=>x.groupId===5),"new group created");
  check(f.removed.length===2-fail.length&&!f.removed.includes(3),"incorrect old tab cleanup");
  check(f.uploads.length===(local?2:0)&&f.uploads.every(x=>x[1]==="data:image/png;base64,AA=="),"memory handoff");
  check(!f.groupChanges.some(([,x])=>x.collapsed===true),"group collapsed");count++;
 }
 const f=concurrencyFixture(bg,G,{ambiguous:true});
 let denied=false;try{await f.group()}catch(e){denied=/ORIGINAL_TASK_GROUP_AMBIGUOUS/.test(e.message)}
 check(denied&&!f.created.length,"ambiguous group accepted");return count+1;
}
test("R3.6 concurrent retries preserve gallery and original group across initial publication, mixed failures and completion order",async()=>{
 assert.match(bg,/serialKey:"gallery-retry:"\+retryKey/,"independent engines in one gallery generation must not share a serial lane");
 assert.equal(await concurrencyCases(bg,G),33);
});






test("batch task refresh notifications cannot collapse same-millisecond writes",()=>{
 assert.match(bg,/batchTaskSignal:\{taskId:task\.taskId,status:task\.status,updatedAt:task\.updatedAt,signalId:crypto\.randomUUID\(\)\}/,
  "every persisted task mutation must produce a unique storage-change signal");
 const tasks=fs.readFileSync(require("node:path").join(__dirname,"../tasks.js"),"utf8");
 assert.match(tasks,/changes\.batchTaskSignal\)void refreshTasks\(\)/,
  "all open task-center pages must refresh from the durable signal");
});

test("gallery rollback verifies both named and active-alias storage and compensates partial writes",()=>{
 const start=bg.indexOf("function rollbackPendingGallery");
 const end=bg.indexOf("if(chrome.tabs?.onUpdated)",start);
 assert.ok(start>=0&&end>start,"gallery rollback source boundaries must exist");
 const rollback=bg.slice(start,end);
 assert.match(rollback,/GALLERY_ROLLBACK_READBACK_FAILED/);
 assert.match(rollback,/GALLERY_ROLLBACK_COMPENSATION_READBACK_FAILED/);
 assert.match(rollback,/await restore\(\)/);
 assert.match(rollback,/Object\.hasOwn\(verified,key\)/);
});

test("task-center deletion requires a generation token and sends the rendered generation",()=>{
 const tasks=fs.readFileSync(require("node:path").join(__dirname,"../tasks.js"),"utf8");
 const start=bg.indexOf("async function controlBatchTask");
 const end=bg.indexOf("async function resumePendingBatchTasks",start);
 assert.ok(start>=0&&end>start,"batch control handler boundaries must exist");
 const handler=bg.slice(start,end);
 assert.match(handler,/!isBatchTaskGeneration\(message\.createdAt\)/,
  "legacy task-center tabs without a generation token must fail closed");
 assert.match(handler,/message\.createdAt!==task\.createdAt/,
  "a stale task-center snapshot must not delete a replacement generation");
 assert.match(tasks,/type:"clearBatch",taskId:task\.taskId,createdAt:task\.createdAt/,
  "the task center must submit the generation it rendered");
});

test("persistent task queue fences worker leases and keeps restart recovery user-gated",async()=>{
 const Q=require("../persistent-task-queue.js");
 const data=new Map();
 let tail=Promise.resolve();
 const locks={request:(_name,fn)=>{const run=tail.then(fn,fn);tail=run.catch(()=>{});return run;}};
 const clone=value=>value===undefined?undefined:JSON.parse(JSON.stringify(value));
 const storage={
  get:async key=>{const keys=Array.isArray(key)?key:[key];return Object.fromEntries(keys.filter(k=>data.has(k)).map(k=>[k,clone(data.get(k))]));},
  set:async values=>{for(const [key,value] of Object.entries(values))data.set(key,clone(value));}
 };
 const input={id:"gallery:lease-test",kind:"gallery",ownerId:"lease-test",status:"running",
  createdAt:1000,updatedAt:1000,progress:{completed:1,total:3},checkpoint:1,
  requiresUserAction:false,lastError:""};
 const first=await Q.upsert(storage,locks,input,"worker-a",{now:1000});
 assert.equal(first.entries[0].workerId,"worker-a");
 await assert.rejects(
  Q.upsert(storage,locks,{...input,updatedAt:1001},"worker-b",{now:1001}),
  /PERSISTENT_QUEUE_LEASE_HELD/,
  "a second worker incarnation must not steal a live lease"
 );
 const recovered=await Q.recover(storage,locks,"worker-b",{now:1002});
 assert.equal(recovered.entries[0].status,"interrupted");
 assert.equal(recovered.entries[0].workerId,null);
 assert.equal(recovered.entries[0].requiresUserAction,true);
 assert.equal(recovered.entries[0].lastError,"WORKER_RESTARTED");
 const repeated=await Q.recover(storage,locks,"worker-b",{now:1003});
 assert.deepEqual(repeated,recovered,"repeated startup reconciliation must be idempotent");
 await assert.rejects(
  Q.upsert(storage,locks,{...input,updatedAt:1004},"worker-b",{now:1004}),
  /PERSISTENT_QUEUE_USER_ACTION_REQUIRED/,
  "recovery metadata alone must never authorize work replay"
 );
 const stillInterrupted=await Q.list(storage,{now:1004});
 assert.deepEqual(stillInterrupted,recovered,"rejected replay must preserve the durable recovery gate");
 for(const kind of ["batch","gallery","resource","visual-review"]){
  const id=kind+":terminal-test",ownerId="owner-"+kind;
  const done={id,kind,ownerId,status:"done",createdAt:2000,updatedAt:2000,
   progress:{completed:1,total:1},checkpoint:1,requiresUserAction:false,lastError:""};
  await Q.upsert(storage,locks,done,null,{now:2000});
  await assert.rejects(
   Q.upsert(storage,locks,{...done,status:"running",updatedAt:2001},"worker-next",{now:2001}),
   /PERSISTENT_QUEUE_TRANSITION_REJECTED/,
   kind+" completed queue entries must not be resurrected by stale writers"
  );
  const persisted=await Q.list(storage,{now:2001});
  assert.equal(persisted.entries.find(row=>row.id===id)?.status,"done",
   kind+" terminal state must survive rejected stale running update");
 }
});



test("IndexedDB task operations wait for transaction completion and reject late aborts",async()=>{
 const vm=require("node:vm");
 const source=fs.readFileSync(require("node:path").join(__dirname,"../task-db.js"),"utf8");
 function fixture({abortAfterRequestSuccess=false}={}){
  const state={completed:false,closed:0,modes:[]};
  const tx={
   error:null,
   objectStore(){
    const request=()=>{
     const req={};
     queueMicrotask(()=>{
      req.result={taskId:"durable-task"};req.onsuccess?.();
      queueMicrotask(()=>{
       if(abortAfterRequestSuccess){tx.error=new Error("TX_ABORT_AFTER_REQUEST_SUCCESS");tx.onabort?.();}
       else{state.completed=true;tx.oncomplete?.();}
      });
     });
     return req;
    };
    return {get:request,getAll:request,put:request,delete:request};
   }
  };
  const db={transaction(_name,mode){state.modes.push(mode);return tx;},close(){state.closed++;}};
  const openRequest={};
  const context={indexedDB:{open(){queueMicrotask(()=>{openRequest.result=db;openRequest.onsuccess?.();});return openRequest;}}};
  vm.runInNewContext(source,context);
  return {api:context.JingsouTaskDB,state};
 }
 const operations=[
  ["get","readonly",api=>api.get("durable-task")],
  ["list","readonly",api=>api.list()],
  ["put","readwrite",api=>api.put({taskId:"durable-task"})],
  ["delete","readwrite",api=>api.delete("durable-task")]
 ];
 for(const [name,mode,invoke] of operations){
  const committed=fixture();
  await invoke(committed.api);
  assert.equal(committed.state.completed,true,name+" must not resolve before transaction completion");
  assert.deepEqual(committed.state.modes,[mode],name+" must preserve its transaction mode");
  assert.equal(committed.state.closed,1,name+" must close the database connection once");
  const aborted=fixture({abortAfterRequestSuccess:true});
  await assert.rejects(invoke(aborted.api),/TX_ABORT_AFTER_REQUEST_SUCCESS/,
   name+" must reject when its request succeeds but the transaction later aborts");
  assert.equal(aborted.state.closed,1,name+" aborted transaction must close once");
 }
});


test("batch task generation is validated before writes, controls and worker replay",()=>{
 const match=bg.match(/function isBatchTaskGeneration\(value\)\{[\s\S]*?\n\}/);
 assert.ok(match,"background must expose the batch generation validator");
 const valid=new Function(match[0]+";return isBatchTaskGeneration;")();
 assert.equal(valid(1),true);
 assert.equal(valid(Date.now()),true);
 for(const value of [undefined,null,""," ","0","123",0,-1,true,false,NaN,Infinity,-Infinity,1.5,Number.MAX_SAFE_INTEGER+1])
  assert.equal(valid(value),false,"invalid batch generation must fail closed: "+String(value));
 const block=(start,end)=>{const i=bg.indexOf(start),j=bg.indexOf(end,i+start.length);assert.ok(i>=0&&j>i,"missing source block "+start);return bg.slice(i,j);};
 assert.match(block("async function mutateBatchTask(","// Retain partial checkpoint cards"),/isBatchTaskGeneration\(task\.createdAt\)/);
 assert.match(block("async function processBatchTask(","async function saveBatchTask"),/isBatchTaskGeneration\(task\.createdAt\)/);
 assert.match(block("async function saveBatchTask(","async function controlBatchTask"),/isBatchTaskGeneration\(task\.createdAt\)/);
 assert.match(block("async function controlBatchTask(","async function resumePendingBatchTasks"),/isBatchTaskGeneration\(message\.createdAt\)/);
 assert.match(block("async function controlBatchTask(","async function resumePendingBatchTasks"),/message\.createdAt!==task\.createdAt/);
});

test("gallery task index keeps failed and partial engine outcomes user-actionable",()=>{
 const input=statuses=>PersistentQueue.galleryInput({taskId:"gallery-task",createdAt:100,updatedAt:120,running:false,
  engineStatuses:Object.fromEntries(statuses.map((status,index)=>["engine-"+index,{status}]))});
 for(const status of ["failed","partial","interrupted","pending","searching","continuing","verification-required"]){
  const row=input([status]);
  assert.equal(row.status,"interrupted",status+" must not be flattened into a completed gallery");
  assert.equal(row.requiresUserAction,true,status+" must preserve the user recovery gate");
  assert.match(row.lastError,/GALLERY_INTERRUPTED/);
 }
 const mixed=input(["done","failed"]);
 assert.equal(mixed.status,"interrupted","one failed engine keeps a partially completed multi-engine task actionable");
 assert.equal(mixed.requiresUserAction,true);
 for(const statuses of [["done"],["success"],["no-results"],["cancelled"],["skipped"]]){
  const row=input(statuses);
  assert.equal(row.status,"done",statuses[0]+" is a resolved terminal outcome");
  assert.equal(row.requiresUserAction,false);
 }
});

test("durable gallery index cannot hide terminal Engine Run v2 attention behind done manager status",()=>{
 for(const state of ["queued","preparing","uploading","waiting-result","collecting","partial","failed","handoff-uncertain","result-timeout","paused","recovering","interrupted"]){
  const row=PersistentQueue.galleryInput({taskId:"gallery-runtime-attention",createdAt:200,updatedAt:220,running:false,
   engineStatuses:{engine:{status:"done",managerJob:{runtimeVersion:2,state:"done",runtime:{version:2,state}}}}});
  assert.equal(row.status,"interrupted",state+" Engine Run must keep the durable task actionable");
  assert.equal(row.requiresUserAction,true,state+" Engine Run must retain the manual recovery gate");
 }
 const legacy=PersistentQueue.galleryInput({taskId:"gallery-runtime-legacy",createdAt:201,updatedAt:221,running:false,
  engineStatuses:{engine:{status:"done",managerJob:{runtimeVersion:1,state:"done",runtime:{state:"partial"}}}}});
 assert.equal(legacy.status,"done","unversioned legacy runtime data is not treated as a v2 recovery contract");
 const activeManager=PersistentQueue.galleryInput({taskId:"gallery-manager-attention",createdAt:202,updatedAt:222,running:false,
  engineStatuses:{engine:{status:"done",managerJob:{version:1,state:"running",runtimeVersion:2,runtime:{version:2,state:"succeeded"}}}}});
 assert.equal(activeManager.status,"interrupted","a non-done manager remains actionable even when the outer gallery status is done");
 assert.equal(activeManager.requiresUserAction,true);
});
