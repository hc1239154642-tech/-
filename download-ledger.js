/* JingSou durable download ledger (IndexedDB). No URLs, auth tokens or disk paths. */
(function(root){
"use strict";
const NAME="jingsou-download-ledger", STORE="attempts", CHECKS="checks";
const FIELDS=new Set(["id","attemptId","identityHash","taskId","resultId","sourceEngine","originalLinkStatus","status","requestedQuality","retryMode","failureCategory","errorCode","updatedAt","createdAt","completedAt","previewWidth","previewHeight","verifiedOriginalWidth","verifiedOriginalHeight","verifiedOriginalSha256","photoEvidenceId","quality","bytesReceived","totalBytes","reportedMime","submissionAttempts"]);
const CFIELDS=new Set(["downloadId","status","reason","format","width","height","bytes","checkedAt","originalAuthenticity","sha256","expectedSha256","photoEvidenceId","contentHashStatus"]);
function redact(v){return String(v??"").replace(/https?:\/\/\S+/gi,"[URL_REDACTED]").replace(/[A-Za-z]:\\[^\s]+/g,"[PATH_REDACTED]").replace(/[\r\n\t]/g," ").slice(0,140);}
function clean(o,check=false){
  if(!o||typeof o!=="object")throw Error("INVALID_RECORD");
  const allowed=check?CFIELDS:FIELDS,out={};
  for(const k of allowed)if(Object.hasOwn(o,k)){
    if(typeof o[k]==="string")out[k]=redact(o[k]);
    else if(typeof o[k]==="number"&&Number.isFinite(o[k]))out[k]=Math.max(0,o[k]);
    else if(typeof o[k]==="boolean")out[k]=o[k];
  }
  const k=check?"downloadId":"id",id=Number(o[k]);
  if(!Number.isSafeInteger(id)||id<0)throw Error("INVALID_ID");
  out[k]=id;
  const hashFields=check?["sha256","expectedSha256"]:["verifiedOriginalSha256"];
  for(const field of hashFields)if(out[field]&&!/^[a-f0-9]{64}$/i.test(out[field]))throw Error("INVALID_SHA256");
  if(!check)out.attemptId="chrome-"+id;
  return out;
}
function open(){
  return new Promise((resolve,reject)=>{
    const r=indexedDB.open(NAME,1);
    r.onupgradeneeded=()=>{
      const db=r.result;
      if(!db.objectStoreNames.contains(STORE)){
        const s=db.createObjectStore(STORE,{keyPath:"id"});
        s.createIndex("task","taskId",{unique:false});
      }
      if(!db.objectStoreNames.contains(CHECKS))db.createObjectStore(CHECKS,{keyPath:"downloadId"});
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
const get=id=>action(STORE,"readonly",s=>s.get(Number(id)));
const list=()=>action(STORE,"readonly",s=>s.getAll());
const checks=()=>action(CHECKS,"readonly",s=>s.getAll());
const put=record=>action(STORE,"readwrite",s=>s.put(clean(record)));
async function putCheck(record){
  const check=clean(record,true);
  const db=await open();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction([STORE,CHECKS],"readwrite");
    const read=tx.objectStore(STORE).get(check.downloadId);
    read.onsuccess=()=>{
      if(read.result?.status==="completed")tx.objectStore(CHECKS).put(check);
    };
    tx.oncomplete=()=>{
      db.close();
      if(read.result?.status==="completed")resolve(check.downloadId);
      else reject(Error("该下载记录已清理或未完成"));
    };
    tx.onabort=()=>{db.close();reject(tx.error||Error("TX_ABORTED"));};
  });
}
async function migrate(snapshot){
  const rows=Object.values(snapshot&&typeof snapshot==="object"?snapshot:{});
  // No overwrite: preserve newer ledger entries and provenance.
  const db=await open();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(STORE,"readwrite"),s=tx.objectStore(STORE);
    let imported=0;
    for(const raw of rows){
      let row;try{row=clean(raw);}catch{continue;}
      const read=s.get(row.id);
      read.onsuccess=()=>{if(!read.result){s.put(row);imported++;}};
    }
    tx.oncomplete=()=>{db.close();resolve(imported);};
    tx.onerror=()=>{db.close();reject(tx.error);};
    tx.onabort=()=>{db.close();reject(tx.error);};
  });
}
// A single transaction removes both an attempt and its file-check evidence.
// Active records are never eligible, even if callers supply their IDs.
async function remove(ids){
  const selected=[...new Set((Array.isArray(ids)?ids:[]).map(Number).filter(n=>Number.isSafeInteger(n)&&n>=0))];
  if(!selected.length)return {deleted:0,skipped:0};
  const db=await open();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction([STORE,CHECKS],"readwrite");
    const attempts=tx.objectStore(STORE),verifications=tx.objectStore(CHECKS);
    let deleted=0,skipped=0;
    for(const id of selected){
      const req=attempts.get(id);
      req.onsuccess=()=>{
        if(!req.result){skipped++;return;}
        if(!["completed","interrupted","canceled"].includes(req.result.status)){skipped++;return;}
        attempts.delete(id);verifications.delete(id);deleted++;
      };
    }
    tx.oncomplete=()=>{db.close();resolve({deleted,skipped});};
    tx.onerror=()=>{db.close();reject(tx.error||Error("LEDGER_DELETE_FAILED"));};
    tx.onabort=()=>{db.close();reject(tx.error||Error("LEDGER_DELETE_ABORTED"));};
  });
}
function eligibleForCleanup(records,{days=30,now=Date.now(),statuses=["completed","interrupted","canceled"]}={}){
  const cutoff=now-Math.max(1,Math.floor(Number(days)||30))*86400000;
  const accepted=new Set(statuses.filter(x=>["completed","interrupted","canceled"].includes(x)));
  return records.filter(r=>r&&accepted.has(r.status)&&Number(r.updatedAt||0)>0&&Number(r.updatedAt)<cutoff)
    .map(r=>Number(r.id)).filter(Number.isSafeInteger);
}
root.JingSouDownloadLedger={get,list,checks,put,putCheck,migrate,remove,clean,eligibleForCleanup,withLock};
})(globalThis);
