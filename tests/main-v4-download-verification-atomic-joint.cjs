'use strict';
const Q=require('../quality-core.js');
const fs=require('node:fs'),path=require('node:path');
const {webcrypto}=require("node:crypto");
async function exercise(ledgerSrc,managerSrc,backgroundSrc,URL,TextEncoder){
 const rows=[],test=async(name,fn)=>{try{await fn();rows.push({name,pass:true})}catch(e){rows.push({name,pass:false,error:String(e.message||e)})}},ok=(x,m)=>{if(!x)throw Error(m||"assertion failed")},eq=(a,b)=>ok(JSON.stringify(a)===JSON.stringify(b),JSON.stringify([a,b])),clone=x=>JSON.parse(JSON.stringify(x));
 function database(initial,initialChecks=[]){
  let state={attempts:new Map(initial.map(x=>[x.id,clone(x)])),checks:new Map(initialChecks.map(x=>[x.downloadId,clone(x)])),meta:new Map()};
  const db={close(){},objectStoreNames:{contains(name){return state[name] instanceof Map;}},createObjectStore(name){state[name]=new Map();return {createIndex(){}};},transaction(names,mode){const local=Object.fromEntries(Object.entries(state).map(([k,m])=>[k,new Map([...m].map(([id,v])=>[id,clone(v)]))]));let pending=0,aborted=false;const tx={error:null,abort(){aborted=true;Promise.resolve().then(()=>tx.onabort?.())},objectStore(k){return {get(id){return req(()=>local[k].get(id))},getAll(){return req(()=>[...local[k].values()])},put(x){return req(()=>{local[k].set(k==="attempts"?x.id:k==="checks"?x.downloadId:x.key,clone(x));return k==="attempts"?x.id:k==="checks"?x.downloadId:x.key})},delete(id){return req(()=>local[k].delete(id))}}}};function req(f){const r={};pending++;Promise.resolve().then(()=>{if(aborted)return;r.result=f();r.onsuccess?.();if(--pending===0){Promise.resolve().then(()=>{if(aborted||pending!==0)return;if(mode==="readwrite")state=local;tx.oncomplete?.()})}});return r}return tx}};
  let openHold=null,openEntered=null;
  let dbVersion=1;
  const indexedDB={open(_name,version=1){const r={result:db},wait=openHold,entered=openEntered;openHold=null;openEntered=null;Promise.resolve().then(async()=>{if(version>dbVersion){dbVersion=version;r.onupgradeneeded?.();}if(wait){entered();await wait;}r.onsuccess?.();});return r}};
  const root={};const L=new Function("globalThis","indexedDB",ledgerSrc+"\nreturn globalThis.JingSouDownloadLedger;")(root,indexedDB);
  return {L,holdOpen(){let release,entered;openHold=new Promise(r=>release=r);const reached=new Promise(r=>entered=r);openEntered=entered;return {release,reached};},read:()=>({rows:[...state.attempts.values()],checks:[...state.checks.values()],meta:[...state.meta.values()]})};
 }
 const attempt={id:12,status:"completed",taskId:"T",taskCreatedAt:1700000000000,resultId:"R",sourceEngine:"google",updatedAt:1,bytesReceived:10,totalBytes:10,verifiedOriginalByteLength:10,fileExists:true,diskCheckedAt:1},other={id:13,status:"completed",updatedAt:1},check={downloadId:12,taskId:"T",taskCreatedAt:1700000000000,resultId:"R",sourceEngine:"google",status:"verified-pass",bytes:10,expectedOriginalBytes:10,sha256:"a".repeat(64)};
 const diskItem={id:12,state:"complete",exists:true,bytesReceived:10,totalBytes:10};
 await test("legacy synthetic zero generation migrates to absent identity",async()=>{
  const d=database([]);
  await d.L.migrate({18:{...attempt,id:18,taskCreatedAt:0}});
  const row=await d.L.get(18);
  ok(row&&!Object.hasOwn(row,"taskCreatedAt"),"old producer's synthetic zero must be normalized to legacy absence");
  await d.L.migrate({18:{...attempt,id:18,taskCreatedAt:0}});
  const reread=await d.L.get(18);
  ok(reread&&!Object.hasOwn(reread,"taskCreatedAt"),"one-time migration must not resurrect synthetic zero");
 });
 await test("browser reconciliation pending marker survives durable ledger roundtrip",async()=>{
  const d=database([]);await d.L.put({...attempt,reconciliationPending:true});
  eq(d.read().rows[0].reconciliationPending,true);
  await d.L.put({...d.read().rows[0],reconciliationPending:false});
  eq(d.read().rows[0].reconciliationPending,false);
 });
 await test("download attempt provenance survives ledger and disk-verification roundtrip",async()=>{
  const context={taskId:"task-1",taskCreatedAt:1700000001000,itemIndex:2,engineId:"bing-visual-uk",region:"en-GB",
   attemptId:"attempt-9",managerTaskId:"batch-engine:manager-9",managerGeneration:1700000001000,engineRunId:"engine-run-9"};
  const sourceRunContextManifest=JSON.stringify([context]);
  const digest=await webcrypto.subtle.digest("SHA-256",new TextEncoder().encode(sourceRunContextManifest));
  const sourceRunContextSha256=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,"0")).join("");
  const source={sourceRunContextStatus:"engine-run-verified",sourceRunContextManifest,sourceRunContextSha256,
   sourceAttemptId:context.attemptId,sourceEngineRunId:context.engineRunId,sourceManagerTaskId:context.managerTaskId,
   sourceRegion:context.region,sourceManagerGeneration:context.managerGeneration,sourceItemIndex:context.itemIndex};
  const attempt={id:24,status:"completed",taskId:context.taskId,taskCreatedAt:context.taskCreatedAt,resultId:"result-9",
   sourceEngine:context.engineId,updatedAt:1,bytesReceived:10,totalBytes:10,fileExists:true,diskCheckedAt:1,
   verifiedOriginalByteLength:10,verifiedOriginalSha256:"b".repeat(64),...source};
  const verification={downloadId:24,taskId:context.taskId,taskCreatedAt:context.taskCreatedAt,resultId:"result-9",
   sourceEngine:context.engineId,status:"verified-pass",bytes:10,expectedOriginalBytes:10,
   expectedSha256:"b".repeat(64),sha256:"b".repeat(64),originalAuthenticity:"sha256-match",contentHashStatus:"matched",...source};
  const d=database([attempt]);
  await d.L.putCheck(verification,attempt,{id:24,state:"complete",exists:true,bytesReceived:10,totalBytes:10});
  eq(d.read().rows[0].sourceRunContextSha256,sourceRunContextSha256);
  eq(d.read().checks[0].sourceAttemptId,context.attemptId);
  let mismatch=false;
  try{await d.L.putCheck({...verification,sourceAttemptId:"foreign-attempt"},attempt,
   {id:24,state:"complete",exists:true,bytesReceived:10,totalBytes:10});}
  catch(error){mismatch=/INVALID_SOURCE_RUN_CONTEXT_BINDING|VERIFICATION_IDENTITY_MISMATCH/.test(String(error.message));}
  ok(mismatch,"a disk check cannot change the originating attempt");
  let tampered=false;
  try{d.L.clean({...attempt,sourceRunContextManifest:"[]"});}
  catch(error){tampered=String(error.message)==="INVALID_SOURCE_RUN_CONTEXT_MANIFEST";}
  ok(tampered,"corrupt attempt manifest is rejected");
  const mixedContext={...context,attemptId:"attempt-11",managerTaskId:"batch-engine:manager-11",
    managerGeneration:1700000001011,engineRunId:"engine-run-11"};
  const mixedManifest=JSON.stringify([context,mixedContext].sort((a,b)=>a.attemptId.localeCompare(b.attemptId)||a.engineRunId.localeCompare(b.engineRunId)));
  const mixedDigest=await webcrypto.subtle.digest("SHA-256",new TextEncoder().encode(mixedManifest));
  const mixedSha=Array.from(new Uint8Array(mixedDigest),byte=>byte.toString(16).padStart(2,"0")).join("");
  let mixedRejected=false;
  try{d.L.clean({...attempt,sourceRunContextManifest:mixedManifest,sourceRunContextSha256:mixedSha,
    sourceAttemptId:context.attemptId,sourceEngineRunId:context.engineRunId,
    sourceManagerTaskId:mixedContext.managerTaskId,sourceRegion:context.region,
    sourceManagerGeneration:mixedContext.managerGeneration,sourceItemIndex:context.itemIndex});}
  catch(error){mixedRejected=String(error.message)==="INVALID_SOURCE_RUN_CONTEXT_BINDING";}
  ok(mixedRejected,"source identity fields must all resolve to one manifest row, never be mixed across attempts");
  const secondContext={...context,attemptId:"attempt-10",managerTaskId:"batch-engine:manager-10",
    managerGeneration:1700000001010,engineRunId:"engine-run-10"};
  const secondManifest=JSON.stringify([secondContext]);
  const secondDigest=await webcrypto.subtle.digest("SHA-256",new TextEncoder().encode(secondManifest));
  const secondSha=Array.from(new Uint8Array(secondDigest),byte=>byte.toString(16).padStart(2,"0")).join("");
  const rewrittenRecord={...d.read().rows[0],sourceRunContextManifest:secondManifest,sourceRunContextSha256:secondSha,
    sourceAttemptId:secondContext.attemptId,sourceEngineRunId:secondContext.engineRunId,
    sourceManagerTaskId:secondContext.managerTaskId,sourceRegion:secondContext.region,
    sourceManagerGeneration:secondContext.managerGeneration,sourceItemIndex:secondContext.itemIndex};
  const stale=Q.summarize({24:rewrittenRecord},{24:d.read().checks[0]})[0].attempts[0].verification;
  eq(stale.status,"verification-inconclusive","a valid disk receipt cannot survive a later source-attempt rewrite");
  eq(stale.reason,"DOWNLOAD_SOURCE_CONTEXT_CHANGED");
 });
 await test("verification accepts legacy attempt with absent optional text identity fields",async()=>{
  const legacy={id:16,status:"completed",bytesReceived:10,totalBytes:10,fileExists:true,diskCheckedAt:1};
  const legacyCheck={downloadId:16,taskId:"",resultId:"",sourceEngine:"",status:"verified-pass",bytes:10,expectedOriginalBytes:0,sha256:"a".repeat(64)};
  const d=database([legacy]);
  await d.L.putCheck(legacyCheck,legacy,{id:16,state:"complete",exists:true,bytesReceived:10,totalBytes:10});
  eq(d.read().checks.length,1);
 });
 await test("verification rejects malformed non-string identity baselines",async()=>{
  for(const [field,value] of [["taskId",123],["resultId",{}],["sourceEngine",false],["taskCreatedAt",true],["taskCreatedAt",0]]){
   const malformed={...attempt,[field]:value},d=database([malformed]);
   let failed=false;
   try{await d.L.putCheck(check,malformed,diskItem)}catch(e){failed=String(e.message).includes("VERIFICATION_IDENTITY_MISMATCH")}
   ok(failed,"malformed "+field+" must not collapse to legacy absence");
   eq(d.read().checks.length,0);
  }
 });
 await test("verification normalizes legacy decimal-string task generation without weakening identity",async()=>{
  const legacy={...attempt,taskCreatedAt:String(attempt.taskCreatedAt)};
  const normalizedCheck={...check,taskCreatedAt:attempt.taskCreatedAt};
  const d=database([legacy]);
  await d.L.putCheck(normalizedCheck,legacy,diskItem);
  eq(d.read().checks.length,1);
  for(const [field,value] of [["taskId","OTHER"],["resultId","OTHER"],["sourceEngine","bing"],["taskCreatedAt",String(attempt.taskCreatedAt+1)]]){
    const rejected=database([legacy]);let failed=false;
    try{await rejected.L.putCheck({...normalizedCheck,[field]:value},legacy,diskItem)}catch(e){failed=String(e.message).includes("VERIFICATION_IDENTITY_MISMATCH")}
    ok(failed,"normalized generation must not permit a changed "+field);
    eq(rejected.read().checks.length,0);
  }
 });
 for(const mode of ["exact","keys-only","changed","removed","active"])await test("verification write "+mode,async()=>{let current=mode==="changed"?{...attempt,bytesReceived:11}:mode==="active"?{...attempt,status:"downloading"}:attempt;const d=database(mode==="removed"?[]:[current]);let failed=false;try{await d.L.putCheck(check,mode==="keys-only"?Object.fromEntries(Object.entries(attempt).reverse()):attempt,diskItem)}catch{failed=true}eq(failed,["changed","removed","active"].includes(mode));const saved=d.read().checks;eq(saved.length,failed?0:1);if(!failed){ok(typeof saved[0].verificationReceipt==="string"&&saved[0].verificationReceipt.length>0);eq(saved[0].verificationReceipt,Q.verificationReceipt(saved[0]));const tampered={...saved[0],width:999};ok(Q.verificationReceipt(tampered)!==saved[0].verificationReceipt,"verification receipt must bind persisted dimensions");}});
 for(const [name,expected] of [["missing-baseline",undefined],["wrong-download-id",{...attempt,id:13}],["unfinished-baseline",{...attempt,status:"interrupted"}],["disk-not-confirmed",{...attempt,fileExists:false}],["disk-check-time-missing",{...attempt,diskCheckedAt:0}]])await test("verification rejects "+name,async()=>{const d=database([attempt]);let failed=false;try{await d.L.putCheck(check,expected)}catch{failed=true}ok(failed,"verification must require the exact completed download attempt");eq(d.read().checks.length,0)});
 for(const [name,receipt] of [["missing-disk-item",undefined],["wrong-id",{...diskItem,id:99}],["not-complete",{...diskItem,state:"in_progress"}],["file-missing",{...diskItem,exists:false}],["bytes-changed",{...diskItem,bytesReceived:11}],["total-bytes-changed",{...diskItem,totalBytes:11}]])await test("verification rejects "+name,async()=>{const d=database([attempt]);let failed=false;try{await d.L.putCheck(check,attempt,receipt)}catch(e){failed=String(e.message).includes("DISK_FILE_")}ok(failed,"file verification requires current browser disk-existence and byte receipt");eq(d.read().checks.length,0)});
 await test("verification refreshes stale disk existence atomically",async()=>{const stale={...attempt,fileExists:false,diskCheckedAt:1},d=database([stale]);await d.L.putCheck(check,stale,diskItem);const saved=d.read().rows[0];eq(saved.fileExists,true);ok(saved.diskCheckedAt>1);eq(d.read().checks.length,1)});
 await test("verification rejects an in-flight disk probe instead of superseding its newer observation",async()=>{const pending={...attempt,diskProbeId:"probe-pending"},d=database([pending]);let failed=false;try{await d.L.putCheck(check,pending,diskItem)}catch(e){failed=String(e.message).includes("该下载记录已清理、变化或未完成")}ok(failed);eq(d.read().rows[0].diskProbeId,"probe-pending");eq(d.read().rows[0].fileExists,true);eq(d.read().checks.length,0);});
 await test("verification rejects a disk observation committed after its baseline",async()=>{const baseline={...attempt,fileExists:true,diskCheckedAt:1},newer={...attempt,fileExists:false,diskCheckedAt:2},d=database([newer]);let failed=false;try{await d.L.putCheck(check,baseline,diskItem)}catch(e){failed=String(e.message).includes("该下载记录已清理、变化或未完成")}ok(failed);eq(d.read().rows[0].fileExists,false);eq(d.read().checks.length,0);});
 for(const [field,value] of [["taskId","OTHER"],["taskCreatedAt",1700000000001],["resultId","OTHER"],["sourceEngine","bing"]])await test("verification rejects cross-identity "+field,async()=>{const d=database([attempt]);let failed=false;try{await d.L.putCheck({...check,[field]:value},attempt,diskItem)}catch(e){failed=String(e.message).includes("VERIFICATION_IDENTITY_MISMATCH")}ok(failed,"receipt must remain bound to the exact gallery source generation");eq(d.read().checks.length,0)});
 await test("verification rejects changed source byte-length receipt",async()=>{const d=database([attempt]);let failed=false;try{await d.L.putCheck({...check,expectedOriginalBytes:9},attempt,diskItem)}catch(e){failed=String(e.message).includes("VERIFICATION_SOURCE_EVIDENCE_MISMATCH")}ok(failed);eq(d.read().checks.length,0)});
 await test("verification binds source SHA and photo evidence ID",async()=>{
  const boundAttempt={...attempt,verifiedOriginalSha256:"a".repeat(64),photoEvidenceId:"photo-evidence-1"};
  const boundCheck={...check,expectedSha256:"a".repeat(64),photoEvidenceId:"photo-evidence-1",originalAuthenticity:"sha256-match",contentHashStatus:"matched"};
  const good=database([boundAttempt]);await good.L.putCheck(boundCheck,boundAttempt,diskItem);eq(good.read().checks.length,1);
  for(const [name,patch] of [["sha",{expectedSha256:"b".repeat(64)}],["photo-evidence",{photoEvidenceId:"photo-evidence-2"}],["missing-photo-evidence",{photoEvidenceId:""}],["forged-actual-sha",{sha256:"b".repeat(64)}],["forged-authenticity",{originalAuthenticity:"not-established"}],["forged-content-status",{contentHashStatus:"pending"}]]){
   const d=database([boundAttempt]);let failed=false;
   try{await d.L.putCheck({...boundCheck,...patch},boundAttempt,diskItem)}catch(e){failed=String(e.message).includes("VERIFICATION_SOURCE_EVIDENCE_MISMATCH")||String(e.message).includes("VERIFICATION_RESULT_EVIDENCE_MISMATCH")}
   ok(failed,"verification must reject "+name+" drift");eq(d.read().checks.length,0);
  }
 });
 for(const mode of ["exact","changed-record","changed-check","active"])await test("atomic cleanup "+mode,async()=>{const d=database([mode==="changed-record"?{...attempt,bytesReceived:11}:mode==="active"?{...attempt,status:"downloading"}:attempt,other],[mode==="changed-check"?{...check,sha256:"b".repeat(64)}:check]);const sig=d.L.signature([12],[attempt,other],[check]);let failed=false;try{await d.L.remove([12],sig)}catch{failed=true}eq(failed,mode!=="exact");eq(d.read().rows.length,mode==="exact"?1:2);eq(d.read().checks.length,mode==="exact"?0:1)});
 await test("backup retains all selected ledger fields even without resultId",()=>{const start=managerSrc.indexOf("function exactCleanupBackup("),end=managerSrc.indexOf("function invalidateBackup(",start);ok(start>=0&&end>start);const core={json:()=>JSON.stringify({schema:"jingsou-download-quality-v1",records:[]}),summarize:()=>[]};const backup=new Function("audit","checks","core","durableAudit",managerSrc.slice(start,end)+"\nreturn JSON.parse(exactCleanupBackup([12,13]));")({12:{...attempt,fileExists:false},13:other,14:{id:14,status:"running"}},{12:check,14:{downloadId:14,status:"verified-pass"}},core,{12:attempt,13:other});eq(backup.attempts,[attempt,other]);eq(backup.checks,[check]);eq(backup.backupSchema,"jingsou-download-ledger-cleanup-v1")});

 // Bind write inputs at invocation across the real async open boundary.
 await test("download attempt cannot be replaced before database opens",async()=>{
  const d=database([]),row={...attempt},hold=d.holdOpen();
  const p=d.L.put(row);await hold.reached;row.id=13;row.resultId="wrong";hold.release();await p;
  eq(d.read().rows[0].id,12);eq(d.read().rows[0].resultId,"R");
 });
 await test("legacy migration retains invocation record",async()=>{
  const d=database([]),row={...attempt},hold=d.holdOpen();
  const p=d.L.migrate({12:row});await hold.reached;row.id=13;row.resultId="wrong";hold.release();eq(await p,1);
  eq(d.read().rows[0].id,12);eq(d.read().rows[0].resultId,"R");
 });
 await test("legacy migration marker prevents deleted row resurrection",async()=>{
  const d=database([]),legacy={...attempt,id:21,resultId:"legacy"};
  eq(await d.L.migrate({"21":legacy}),1);
  eq((await d.L.remove([21])).deleted,1);
  eq(await d.L.migrate({"21":legacy}),0);
  eq(d.read().rows.length,0);
  eq(d.read().meta.map(x=>x.key).sort(),["legacy-snapshot-v1","task-generation-zero-normalized-v1"].sort());
 });

 for(const initiallyMatches of [true,false])await test("verification expected record snapshot initial match="+initiallyMatches,async()=>{
  const d=database([attempt]),expected={...attempt,bytesReceived:initiallyMatches?10:11},hold=d.holdOpen();
  const disk={id:12,state:"complete",exists:true,bytesReceived:expected.bytesReceived,totalBytes:expected.totalBytes};
  const p=d.L.putCheck(check,expected,disk);await hold.reached;expected.bytesReceived=initiallyMatches?11:10;hold.release();
  let failed=false;try{await p}catch{failed=true}
  eq(failed,!initiallyMatches);eq(d.read().checks.length,initiallyMatches?1:0);
 });


 const fallbackStart=managerSrc.indexOf("async function commitFallbackVerification("),fallbackEnd=managerSrc.indexOf("\nfunction statusLabel",fallbackStart);
 ok(fallbackStart>=0&&fallbackEnd>fallbackStart);
 const fallbackSource=managerSrc.slice(fallbackStart,fallbackEnd);
 const makeFallback=(store,{dropAudit=false}={})=>{
  const chrome={storage:{local:{
   get:async keys=>Object.fromEntries(keys.map(k=>[k,clone(store[k])])),
   set:async patch=>{const next=clone(patch);if(dropAudit)delete next.downloadAudit;Object.assign(store,next);}
  }}};
  const navigator={locks:{request:async(name,fn)=>{eq(name,"jingsou-download-ledger-sync");return fn();}}};
  return new Function("chrome","navigator",fallbackSource+"\nreturn commitFallbackVerification;")(chrome,navigator);
 };
 await test("legacy storage fallback commits disk receipt and check with lock/readback",async()=>{
  const stale={...attempt,fileExists:false,diskCheckedAt:1},store={downloadAudit:{"12":stale},downloadQualityChecks:{"13":{downloadId:13,status:"keep"}}};
  const commit=makeFallback(store),saved=await commit(12,stale,check,diskItem);
  eq(saved.audit["12"].fileExists,true);ok(saved.audit["12"].diskCheckedAt>1);
  eq(saved.checks["12"].status,"verified-pass");eq(saved.checks["13"].status,"keep");
 });
 await test("legacy storage fallback rejects stale attempt and missing lock",async()=>{
  const store={downloadAudit:{"12":{...attempt,bytesReceived:11}},downloadQualityChecks:{}};
  const commit=makeFallback(store);let staleRejected=false;try{await commit(12,attempt,check,diskItem)}catch(e){staleRejected=String(e.message)==="DOWNLOAD_ATTEMPT_CHANGED";}
  ok(staleRejected);eq(store.downloadQualityChecks["12"],undefined);
  const diskStore={downloadAudit:{"12":attempt},downloadQualityChecks:{}};
  let diskRejected=false;try{await makeFallback(diskStore)(12,attempt,check,{...diskItem,exists:false})}catch(e){diskRejected=String(e.message)==="DISK_FILE_NOT_CONFIRMED";}
  ok(diskRejected);eq(diskStore.downloadQualityChecks["12"],undefined);
  const noLock=new Function("chrome","navigator",fallbackSource+"\nreturn commitFallbackVerification;")({storage:{local:{}}},{});
  let lockRejected=false;try{await noLock(12,attempt,check,diskItem)}catch(e){lockRejected=String(e.message)==="DOWNLOAD_LEDGER_LOCK_UNAVAILABLE";}
  ok(lockRejected);
 });
 await test("legacy storage fallback rejects incomplete readback",async()=>{
  const stale={...attempt,fileExists:false,diskCheckedAt:1},store={downloadAudit:{"12":stale},downloadQualityChecks:{}};
  const commit=makeFallback(store,{dropAudit:true});let rejected=false;try{await commit(12,stale,check,diskItem)}catch(e){rejected=String(e.message)==="DOWNLOAD_VERIFICATION_READBACK_FAILED";}
  ok(rejected);
 });

 // Execute the production download entry and identity reservation together.
 // A read/digest fault must not submit that item or reject the entire batch.
 const start=backgroundSrc.indexOf('const activeDownloadKeys='),end=backgroundSrc.indexOf('let fluxDownBatchActive',start);
 ok(start>=0&&end>start);
 for(const concurrency of [1,3])for(const mode of ['normal','first-read','last-read','all-read','hash-after-reserve','existing-duplicate','invalid-generation'])await test('batch download '+concurrency+' '+mode,async()=>{
  const ids=['a','b','c'],entries=ids.map(resultId=>({taskId:'T',resultId,url:'https://images.example/'+resultId+'.jpg',...(mode==='invalid-generation'&&resultId==='b'?{taskCreatedAt:'bad'}:{})}));
  const submitted=[],audited=[],hashCounts=new Map();let reads=0;
  const env={URL,TextEncoder,console:{warn(){}},downloadAuditQueue:Promise.resolve(),
   crypto:{subtle:{digest:async(_algorithm,bytes)=>{
    const key=String.fromCharCode(...bytes),id=JSON.parse(key)[1],n=(hashCounts.get(id)||0)+1;hashCounts.set(id,n);
    if(mode==='hash-after-reserve'&&id==='b'&&n===2)throw Error('digest unavailable');
    return Uint8Array.from({length:32},()=>id.charCodeAt(0)).buffer;
   }}},
   chrome:{storage:{local:{get:async keys=>Array.isArray(keys)?{downloadFormat:'original',downloadConcurrency:concurrency}:{downloadAudit:{}}}},
    downloads:{download:async arg=>{submitted.push(arg.url);return submitted.length},search:async()=>[]}},
   JingSouDownloadLedger:{migrate:async()=>0,list:async()=>{reads++;if(mode==='all-read'||mode==='first-read'&&reads===1||mode==='last-read'&&reads===3)throw Error('ledger read failed');
    return mode==='existing-duplicate'?[{id:99,taskId:'T',resultId:'b',status:'completed'}]:[];}},
   JingSouGalleryQuality:{validOriginalByteEvidence:()=>null,verifiedOriginalMatches:()=>false},
   updateDownloadAudit:async(id,row)=>{audited.push({id,...row})},persistQueuedDownloadAudit:async(id,row)=>{audited.push({id,...row})},downloadFailureCategory:()=> 'UNKNOWN'
  };
  const api=new Function(...Object.keys(env),backgroundSrc.slice(start,end)+'\nreturn {downloadImages,activeDownloadKeys};')(...Object.values(env));
  const receipt=await api.downloadImages(entries);
  const failed=mode==='all-read'?3:['first-read','last-read','hash-after-reserve','invalid-generation'].includes(mode)?1:0;
  const skipped=mode==='existing-duplicate'?1:0,queued=3-failed-skipped;
  eq(receipt.failed,failed);eq(receipt.queued,queued);eq(receipt.skippedDuplicates,skipped);
  eq(receipt.failureReasons,mode==='invalid-generation'?{'下载任务代次无效':1}:failed?{'下载记录核验失败':failed}:{});
  eq(submitted.length,queued);eq(audited.length,queued);eq(api.activeDownloadKeys.size,0);
  eq(new Set(audited.map(x=>x.resultId)).size,queued);
  for(const row of audited){ok(ids.includes(row.resultId));eq(row.taskId,'T');ok(submitted.includes('https://images.example/'+row.resultId+'.jpg'));if(mode==='normal')ok(!Object.hasOwn(row,'taskCreatedAt'),'legacy download must not persist synthetic generation zero');}
  if(mode==='hash-after-reserve'||mode==='existing-duplicate')ok(!audited.some(x=>x.resultId==='b'));
 });
 return rows;
}
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
exercise(read('download-ledger.js'),read('quality-manager.js'),read('background.js'),URL,TextEncoder).then(rows=>{for(const r of rows)console.log(r.pass?'PASS':'FAIL',r.name,r.error||'');if(rows.some(r=>!r.pass))process.exitCode=1}).catch(e=>{console.error(e);process.exitCode=1});
