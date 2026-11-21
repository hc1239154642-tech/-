/* JingSou durable download ledger (IndexedDB). No URLs, auth tokens or disk paths. */
(function(root){
"use strict";
const NAME="jingsou-download-ledger", STORE="attempts", CHECKS="checks";
const FIELDS=new Set(["id","attemptId","taskId","resultId","sourceEngine","originalLinkStatus","status","requestedQuality","retryMode","failureCategory","errorCode","updatedAt","createdAt","completedAt","previewWidth","previewHeight","verifiedOriginalWidth","verifiedOriginalHeight","quality","bytesReceived","totalBytes","reportedMime","submissionAttempts"]);
const CFIELDS=new Set(["downloadId","status","reason","format","width","height","bytes","checkedAt","originalAuthenticity"]);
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
const get=id=>action(STORE,"readonly",s=>s.get(Number(id)));
const list=()=>action(STORE,"readonly",s=>s.getAll());
const checks=()=>action(CHECKS,"readonly",s=>s.getAll());
const put=record=>action(STORE,"readwrite",s=>s.put(clean(record)));
const putCheck=record=>action(CHECKS,"readwrite",s=>s.put(clean(record,true)));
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
async function remove(ids){
  const unique=[...new Set(ids.map(Number).filter(Number.isSafeInteger))];
  return action(STORE,"readwrite",s=>{
    for(const id of unique)s.delete(id);
    return null;
  });
}
root.JingSouDownloadLedger={get,list,checks,put,putCheck,migrate,remove,clean};
})(globalThis);
