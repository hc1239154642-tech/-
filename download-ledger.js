/* JingSou durable download ledger (IndexedDB). No URLs, auth tokens or disk paths. */
(function(root){
"use strict";
const NAME="jingsou-download-ledger", STORE="attempts", CHECKS="checks", META="meta", LEGACY_MIGRATION_KEY="legacy-snapshot-v1";
const FIELDS=new Set(["id","attemptId","identityHash","taskId","resultId","sourceEngine","originalLinkStatus","status","requestedQuality","retryMode","failureCategory","errorCode","updatedAt","createdAt","completedAt","previewWidth","previewHeight","verifiedOriginalWidth","verifiedOriginalHeight","verifiedOriginalByteLength","verifiedOriginalSha256","photoEvidenceId","quality","bytesReceived","totalBytes","reportedMime","submissionAttempts","fileExists","diskCheckedAt","diskProbeId","taskCreatedAt","reconciliationPending","sourceRunContextStatus","sourceRunContextManifest","sourceRunContextSha256","sourceAttemptId","sourceEngineRunId","sourceManagerTaskId","sourceRegion","sourceManagerGeneration","sourceItemIndex"]);
const CFIELDS=new Set(["downloadId","taskId","taskCreatedAt","resultId","sourceEngine","status","reason","format","width","height","bytes","expectedOriginalBytes","checkedAt","originalAuthenticity","sha256","expectedSha256","photoEvidenceId","contentHashStatus","verificationReceipt","sourceRunContextStatus","sourceRunContextManifest","sourceRunContextSha256","sourceAttemptId","sourceEngineRunId","sourceManagerTaskId","sourceRegion","sourceManagerGeneration","sourceItemIndex"]);
function redact(v){
  return String(v??"")
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/\S+/gi,"[URL_REDACTED]")
    .replace(/\b(?:data|blob|mailto|javascript):\S+/gi,"[URL_REDACTED]")
    .replace(/[A-Za-z]:[\\/][^\s]+/g,"[PATH_REDACTED]")
    .replace(/\\\\[^\s\\]+\\[^\s]+/g,"[PATH_REDACTED]")
    .replace(/(?:^|\s)\/(?:home|Users|mnt|tmp|var|etc|opt|root|private|Volumes|workspace|app|data)\/[^\s]+/g," [PATH_REDACTED]")
    .replace(/\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+\/-]+=*/gi,"[SECRET_REDACTED]")
    .replace(/\b(?:sk-[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9_]{20,}|AKIA[A-Z0-9]{16}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}|xox[baprs]-[A-Za-z0-9-]{10,}|ya29\.[A-Za-z0-9._-]{10,})\b/g,"[SECRET_REDACTED]")
    .replace(/\b(authorization|proxy-authorization|auth(?:orization)?|api[_-]?key|client[_-]?secret|access[_-]?token|refresh[_-]?token|id[_-]?token|token|secret|password|passwd|cookie|set-cookie|private[_-]?key|session[_-]?(?:id|token)?|csrf[_-]?token|xsrf[_-]?token)\s*[:=]\s*["']?[^&\s"'<>;,]+/gi,"$1=[SECRET_REDACTED]")
    .replace(/[\r\n\t]/g," ").slice(0,140);
}
function validId(value){if(typeof value==='string'&&/^(0|[1-9]\d*)$/.test(value))value=Number(value);return typeof value==='number'&&Number.isSafeInteger(value)&&value>=0?value:null;}
function validSourceRunManifest(value){
 try{
  if(typeof value!=="string"||!value||value.length>8192)return false;
  const rows=JSON.parse(value);if(!Array.isArray(rows)||!rows.length||rows.length>32)return false;
  const keys="attemptId,engineId,engineRunId,itemIndex,managerGeneration,managerTaskId,region,taskCreatedAt,taskId";
  const id=v=>typeof v==="string"&&/^[A-Za-z0-9][A-Za-z0-9:_-]{0,179}$/.test(v);
  const normalized=rows.map(row=>{
   if(!row||typeof row!=="object"||Array.isArray(row)||Object.keys(row).sort().join(",")!==keys||
      !id(row.taskId)||!Number.isSafeInteger(row.taskCreatedAt)||row.taskCreatedAt<1||!id(row.engineId)||
      !(row.itemIndex===null||Number.isSafeInteger(row.itemIndex)&&row.itemIndex>=0)||
      !(row.region===null||typeof row.region==="string"&&/^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/.test(row.region))||
      !id(row.attemptId)||!id(row.managerTaskId)||!Number.isSafeInteger(row.managerGeneration)||row.managerGeneration<0||
      typeof row.engineRunId!=="string"||!row.engineRunId||row.engineRunId.length>1024)return null;
   return {taskId:row.taskId,taskCreatedAt:row.taskCreatedAt,itemIndex:row.itemIndex,engineId:row.engineId,
    region:row.region,attemptId:row.attemptId,managerTaskId:row.managerTaskId,managerGeneration:row.managerGeneration,engineRunId:row.engineRunId};
  });
  if(normalized.some(row=>!row))return false;
  const scope=JSON.stringify([normalized[0].taskId,normalized[0].taskCreatedAt,normalized[0].itemIndex,normalized[0].engineId]);
  if(normalized.some(row=>JSON.stringify([row.taskId,row.taskCreatedAt,row.itemIndex,row.engineId])!==scope))return false;
  normalized.sort((a,b)=>a.attemptId.localeCompare(b.attemptId)||a.engineRunId.localeCompare(b.engineRunId));
  return new Set(normalized.map(row=>row.attemptId)).size===normalized.length&&JSON.stringify(normalized)===value;
 }catch{return false;}
}
function validateSourceRunFields(out){
 const status=out.sourceRunContextStatus,has=Object.hasOwn(out,"sourceRunContextManifest");
 if(status!==undefined&&!["engine-run-verified","legacy-unbound"].includes(status))throw Error("INVALID_SOURCE_RUN_CONTEXT_STATUS");
 if(has){
  if(status!=="engine-run-verified"||!validSourceRunManifest(out.sourceRunContextManifest)||
     typeof out.sourceRunContextSha256!=="string"||!/^[a-f0-9]{64}$/i.test(out.sourceRunContextSha256))
   throw Error("INVALID_SOURCE_RUN_CONTEXT_MANIFEST");
  const rows=JSON.parse(out.sourceRunContextManifest),keys={sourceAttemptId:"attemptId",sourceEngineRunId:"engineRunId",sourceManagerTaskId:"managerTaskId",
   sourceRegion:"region",sourceManagerGeneration:"managerGeneration",sourceItemIndex:"itemIndex"};
  const supplied=Object.entries(keys).filter(([field])=>out[field]!==undefined);
  if(supplied.length&&!rows.some(row=>supplied.every(([field,key])=>row[key]===out[field])))
   throw Error("INVALID_SOURCE_RUN_CONTEXT_BINDING");
 }else if(status==="engine-run-verified"||out.sourceRunContextSha256||out.sourceAttemptId||out.sourceEngineRunId)
  throw Error("INVALID_SOURCE_RUN_CONTEXT_MISSING");
}
function clean(o,check=false){
  if(!o||typeof o!=="object")throw Error("INVALID_RECORD");
  const allowed=check?CFIELDS:FIELDS,out={};
  for(const k of allowed)if(Object.hasOwn(o,k)){
    if(typeof o[k]==="string")out[k]=k==="sourceRunContextManifest"?o[k].slice(0,8192):check&&k==="verificationReceipt"?o[k].slice(0,4096):redact(o[k]);
    else if(typeof o[k]==="number"&&Number.isFinite(o[k]))out[k]=Math.max(0,o[k]);
    else if(typeof o[k]==="boolean")out[k]=o[k];
  }
  const k=check?"downloadId":"id",id=validId(o[k]);
  if(id===null)throw Error("INVALID_ID");
  out[k]=id;
  const hashFields=check?["sha256","expectedSha256","sourceRunContextSha256"]:["verifiedOriginalSha256","sourceRunContextSha256"];
  for(const field of hashFields)if(out[field]&&!/^[a-f0-9]{64}$/i.test(out[field]))throw Error("INVALID_SHA256");
  validateSourceRunFields(out);
  if(!check&&Object.hasOwn(out,"diskProbeId")&&
     (typeof out.diskProbeId!=="string"||out.diskProbeId.length<1||out.diskProbeId.length>160||!/^[A-Za-z0-9:_-]+$/.test(out.diskProbeId)))
    throw Error("INVALID_DISK_PROBE_ID");
  if(check&&typeof out.verificationReceipt==="string"&&out.verificationReceipt){
    const supplied=out.verificationReceipt;delete out.verificationReceipt;
    const current=JSON.stringify(canonical(out));
    const legacy={...out};delete legacy.downloadId;
    const legacyReceipt=JSON.stringify(canonical(legacy));
    if(supplied!==current&&supplied!==legacyReceipt)throw Error("INVALID_VERIFICATION_RECEIPT");
    out.verificationReceipt=current;
  }
  if(!check)out.attemptId="chrome-"+id;
  return out;
}
function open(){
  return new Promise((resolve,reject)=>{
    const r=indexedDB.open(NAME,2);
    r.onupgradeneeded=()=>{
      const db=r.result;
      if(!db.objectStoreNames.contains(STORE)){
        const s=db.createObjectStore(STORE,{keyPath:"id"});
        s.createIndex("task","taskId",{unique:false});
      }
      if(!db.objectStoreNames.contains(CHECKS))db.createObjectStore(CHECKS,{keyPath:"downloadId"});
      if(!db.objectStoreNames.contains(META))db.createObjectStore(META,{keyPath:"key"});
    };
    r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });
}
async function action(storeName,mode,operation){
  const db=await open();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(storeName,mode),store=tx.objectStore(storeName);
    let result,failed=false;
    try{
      const req=operation(store);
      if(req){req.onsuccess=()=>{result=req.result};req.onerror=()=>{failed=true};}
    }catch(e){db.close();reject(e);return;}
    tx.oncomplete=()=>{db.close();resolve(result);};
    tx.onerror=()=>{db.close();reject(tx.error||Error("TX_ERROR"));};
    tx.onabort=()=>{db.close();reject(tx.error||Error("TX_ABORTED"));};
  });
}
function withLock(operation){
  if(!globalThis.navigator?.locks?.request)throw Error("下载账本同步锁不可用");
  return globalThis.navigator.locks.request("jingsou-download-ledger-sync",operation);
}
const get=id=>{const n=validId(id);if(n===null)return Promise.reject(Error("INVALID_ID"));return action(STORE,"readonly",s=>s.get(n));};
function publicRecord(row){if(!row||typeof row!=="object")return row;const copy={...row};delete copy.diskProbeId;return copy;}
const list=()=>action(STORE,"readonly",s=>s.getAll()).then(rows=>rows.map(publicRecord));
const checks=()=>action(CHECKS,"readonly",s=>s.getAll());
async function snapshot(){const db=await open();return new Promise((resolve,reject)=>{const tx=db.transaction([STORE,CHECKS],"readonly"),a=tx.objectStore(STORE).getAll(),b=tx.objectStore(CHECKS).getAll();tx.oncomplete=()=>{db.close();resolve({rows:a.result.map(publicRecord),checks:b.result});};tx.onerror=tx.onabort=()=>{db.close();reject(tx.error||Error("LEDGER_READ_FAILED"));};});}
const VOLATILE_SIGNATURE_FIELDS=new Set(["fileExists","diskCheckedAt","diskProbeId"]);
function canonical(v){if(Array.isArray(v))return v.map(canonical);if(v&&typeof v==="object")return Object.fromEntries(Object.keys(v).filter(k=>!VOLATILE_SIGNATURE_FIELDS.has(k)).sort().map(k=>[k,canonical(v[k])]));return v;}
function signature(ids,rows,checks){const byId=new Map(rows.map(r=>[r.id,r])),byCheck=new Map(checks.map(r=>[r.downloadId,r]));return JSON.stringify([...ids].sort((a,b)=>a-b).map(id=>[id,canonical(byId.get(id)??null),canonical(byCheck.get(id)??null)]));}
const put=async record=>{const requested=clean(record);return action(STORE,"readwrite",s=>s.put(requested));};
async function putCheck(record,expectedAttempt,diskItem){
  const check=clean(record,true);
  if(check.sourceRunContextManifest){
    const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(check.sourceRunContextManifest));
    const actual=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,"0")).join("");
    if(actual!==check.sourceRunContextSha256)throw Error("VERIFICATION_SOURCE_CONTEXT_DIGEST_MISMATCH");
  }
  // Seal the exact normalized verification fields; later history reads can
  // detect silent edits to dimensions, format, byte count or source binding.
  delete check.verificationReceipt;
  check.verificationReceipt=JSON.stringify(canonical(check));
  // Bind the check to the exact completed ledger snapshot and a fresh
  // browser-owned confirmation that the file still exists on disk.
  if(!expectedAttempt||typeof expectedAttempt!=="object"||
     validId(expectedAttempt.id)!==check.downloadId||expectedAttempt.status!=="completed")
    throw Error("VERIFICATION_BASELINE_REQUIRED");
  // A file from another gallery generation/result/engine is not interchangeable evidence.
  const bindingFields=["taskId","taskCreatedAt","resultId","sourceEngine","sourceRunContextStatus","sourceRunContextManifest","sourceRunContextSha256","sourceAttemptId","sourceEngineRunId","sourceManagerTaskId","sourceRegion","sourceManagerGeneration","sourceItemIndex"];
  const bindingValue=(field,value)=>{
    if(field==="taskCreatedAt"||field==="sourceManagerGeneration"||field==="sourceItemIndex"){
      if(value==null)return null;
      if(typeof value==="number"&&Number.isSafeInteger(value)&&value>=(field==="taskCreatedAt"?1:0))return value;
      if(field==="taskCreatedAt"&&typeof value==="string"&&/^[1-9]\d*$/.test(value)){
        const parsed=Number(value);if(Number.isSafeInteger(parsed)&&parsed>0)return parsed;
      }
      return Symbol("invalid-"+field);
    }
    // Missing/empty optional text is legacy-compatible; a present non-string
    // value is malformed and must not collapse to the same empty identity.
    if(value==null)return "";
    return typeof value==="string"?(field==="sourceRunContextManifest"?value:redact(value)):Symbol("invalid-"+field);
  };
  if(bindingFields.some(field=>bindingValue(field,check[field])!==bindingValue(field,expectedAttempt[field])))
    throw Error("VERIFICATION_IDENTITY_MISMATCH");
  const expectedSha=typeof expectedAttempt.verifiedOriginalSha256==="string"&&/^[a-f0-9]{64}$/i.test(expectedAttempt.verifiedOriginalSha256)?expectedAttempt.verifiedOriginalSha256.toLowerCase():"";
  const expectedOriginalBytes=Number(expectedAttempt.verifiedOriginalByteLength)||0;
  if((check.expectedSha256||"")!==expectedSha||
     (check.photoEvidenceId||"")!==String(expectedAttempt.photoEvidenceId||"")||
     Number(check.expectedOriginalBytes||0)!==expectedOriginalBytes)
    throw Error("VERIFICATION_SOURCE_EVIDENCE_MISMATCH");
  if(!["verified-pass","verified-fail","verification-inconclusive"].includes(check.status))
    throw Error("VERIFICATION_RESULT_INVALID");
  const claimsShaMatch=check.originalAuthenticity==="sha256-match";
  if(check.status==="verified-pass"&&expectedSha&&
     (check.sha256!==expectedSha||!claimsShaMatch||check.contentHashStatus!=="matched"))
    throw Error("VERIFICATION_RESULT_EVIDENCE_MISMATCH");
  if(claimsShaMatch&&(!expectedSha||check.sha256!==expectedSha||check.contentHashStatus!=="matched"))
    throw Error("VERIFICATION_RESULT_EVIDENCE_MISMATCH");
  if(check.status==="verified-pass"&&expectedOriginalBytes>0&&Number(check.bytes)!==expectedOriginalBytes)
    throw Error("VERIFICATION_RESULT_EVIDENCE_MISMATCH");
  const received=Number(diskItem?.bytesReceived),expectedReceived=Number(expectedAttempt.bytesReceived);
  const total=Number(diskItem?.totalBytes)||0,expectedTotal=Number(expectedAttempt.totalBytes)||0;
  if(!diskItem||diskItem.id!==check.downloadId||diskItem.state!=="complete"||diskItem.exists!==true)
    throw Error("DISK_FILE_NOT_CONFIRMED");
  if(!Number.isSafeInteger(received)||received<=0||!Number.isSafeInteger(expectedReceived)||
     expectedReceived<=0||received!==expectedReceived||
     expectedTotal>0&&(!Number.isSafeInteger(total)||total!==expectedTotal))
    throw Error("DISK_FILE_BASELINE_CHANGED");
  // Pin the complete verification basis before awaiting IndexedDB.
  const expectedSignature=JSON.stringify(canonical(expectedAttempt));
  const expectedDiskState={fileExists:expectedAttempt.fileExists??null,diskCheckedAt:expectedAttempt.diskCheckedAt??null};
  if(typeof expectedSignature!=="string")throw Error("INVALID_VERIFICATION_BASELINE");
  const db=await open();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction([STORE,CHECKS],"readwrite");
    const read=tx.objectStore(STORE).get(check.downloadId);let accepted=false;
    read.onsuccess=()=>{
      const current=read.result;
      const diskStateUnchanged=!!current&&!current.diskProbeId&&
        (current.fileExists??null)===expectedDiskState.fileExists&&
        (current.diskCheckedAt??null)===expectedDiskState.diskCheckedAt;
      accepted=current?.status==="completed"&&diskStateUnchanged&&
        (expectedSignature===null||JSON.stringify(canonical(current))===expectedSignature);
      if(accepted){
        // The live browser receipt supersedes a stale/missing existence flag
        // from an earlier completion event. Commit it with the check so
        // currentVerification never treats a fresh disk confirmation as stale.
        const refreshedAttempt={...read.result,fileExists:true,diskCheckedAt:Date.now()};delete refreshedAttempt.diskProbeId;
        tx.objectStore(STORE).put(refreshedAttempt);
        tx.objectStore(CHECKS).put(check);
      }
    };
    tx.oncomplete=()=>{
      db.close();
      if(accepted)resolve(check.downloadId);
      else reject(Error("该下载记录已清理、变化或未完成"));
    };
    tx.onabort=()=>{db.close();reject(tx.error||Error("TX_ABORTED"));};
  });
}
async function normalizeLegacyZeroGenerations(){
  const db=await open();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction([STORE,META],"readwrite"),attempts=tx.objectStore(STORE),meta=tx.objectStore(META);
    const marker=meta.get("task-generation-zero-normalized-v1");
    marker.onsuccess=()=>{
      if(marker.result?.completed===true)return;
      const rows=attempts.getAll();
      rows.onsuccess=()=>{
        for(const row of rows.result||[])if(row&&row.taskCreatedAt===0){
          const normalized={...row};delete normalized.taskCreatedAt;attempts.put(normalized);
        }
        meta.put({key:"task-generation-zero-normalized-v1",completed:true,completedAt:Date.now(),version:1});
      };
    };
    tx.oncomplete=()=>{db.close();resolve(true);};
    tx.onerror=()=>{db.close();reject(tx.error||Error("LEDGER_GENERATION_MIGRATION_FAILED"));};
    tx.onabort=()=>{db.close();reject(tx.error||Error("LEDGER_GENERATION_MIGRATION_ABORTED"));};
  });
}
async function migrate(snapshot){
  // Import the legacy Storage snapshot exactly once per durable IndexedDB
  // database. Re-running this on every download event could resurrect rows
  // that were deliberately removed from the authoritative ledger.
  const rows=[];
  for(const raw of Object.values(snapshot&&typeof snapshot==="object"?snapshot:{})){try{rows.push(clean(raw));}catch{continue;}}
  const db=await open();
  const imported=await new Promise((resolve,reject)=>{
    const tx=db.transaction([STORE,META],"readwrite"),attempts=tx.objectStore(STORE),meta=tx.objectStore(META);
    let count=0;
    const marker=meta.get(LEGACY_MIGRATION_KEY);
    marker.onsuccess=()=>{
      if(marker.result?.completed===true)return;
      for(const row of rows){
        const read=attempts.get(row.id);
        read.onsuccess=()=>{if(!read.result){attempts.put(row);count++;}};
      }
      meta.put({key:LEGACY_MIGRATION_KEY,completed:true,completedAt:Date.now(),version:1});
    };
    tx.oncomplete=()=>{db.close();resolve(count);};
    tx.onerror=()=>{db.close();reject(tx.error||Error("LEDGER_MIGRATION_FAILED"));};
    tx.onabort=()=>{db.close();reject(tx.error||Error("LEDGER_MIGRATION_ABORTED"));};
  });
  await normalizeLegacyZeroGenerations();
  return imported;
}
// A single transaction removes both an attempt and its file-check evidence.
// Active records are never eligible, even if callers supply their IDs.
async function remove(ids,expectedSignature=null){
  const selected=[...new Set((Array.isArray(ids)?ids:[]).map(validId).filter(n=>n!==null))];
  if(!selected.length)return {deleted:0,skipped:0};
  const db=await open();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction([STORE,CHECKS],"readwrite");
    const attempts=tx.objectStore(STORE),verifications=tx.objectStore(CHECKS);
    let deleted=0,skipped=0;
    let mismatch=false;
    function removeRows(rows){const byId=new Map(rows.map(r=>[r.id,r]));for(const id of selected){const row=byId.get(id);if(!row||!["completed","interrupted","canceled"].includes(row.status)){skipped++;continue;}attempts.delete(id);verifications.delete(id);deleted++;}}
    const read=attempts.getAll();
    if(expectedSignature!==null){
      const readChecks=verifications.getAll();let arrived=0;
      const finish=()=>{if(++arrived!==2)return;if(signature(selected,read.result,readChecks.result)!==expectedSignature){mismatch=true;tx.abort();return;}removeRows(read.result);};
      read.onsuccess=readChecks.onsuccess=finish;
    }else read.onsuccess=()=>removeRows(read.result);
    tx.oncomplete=()=>{db.close();resolve({deleted,skipped});};
    tx.onerror=()=>{db.close();reject(tx.error||Error("LEDGER_DELETE_FAILED"));};
    tx.onabort=()=>{db.close();reject(Error(mismatch?"下载记录或核验证据已变化，请重新备份":String(tx.error?.message||"LEDGER_DELETE_ABORTED")));};
  });
}
function eligibleForCleanup(records,{days=30,now=Date.now(),statuses=["completed","interrupted","canceled"]}={}){
  const cutoff=now-Math.max(1,Math.floor(Number(days)||30))*86400000;
  const accepted=new Set(statuses.filter(x=>["completed","interrupted","canceled"].includes(x)));
  return records.filter(r=>r&&accepted.has(r.status)&&Number(r.updatedAt||0)>0&&Number(r.updatedAt)<cutoff)
    .map(r=>validId(r.id)).filter(n=>n!==null);
}
root.JingSouDownloadLedger={get,list,checks,snapshot,signature,put,putCheck,migrate,remove,clean,publicRecord,eligibleForCleanup,withLock};
})(globalThis);
