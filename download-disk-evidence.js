/* Bounded current-disk readback for durable download history. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;if(root)root.JingSouDownloadDiskEvidence=api;})(typeof globalThis!=="undefined"?globalThis:this,function(){
 "use strict";
 const validId=value=>typeof value==="number"&&Number.isSafeInteger(value)&&value>=0;
 const VOLATILE_FIELDS=new Set(["diskProbeId","diskEvidenceFresh"]);
 function canonical(value){
  if(value===null||typeof value!=="object")return JSON.stringify(value);
  if(Array.isArray(value))return "["+value.map(canonical).join(",")+"]";
  return "{"+Object.keys(value).filter(key=>value[key]!==undefined).sort().map(key=>JSON.stringify(key)+":"+canonical(value[key])).join(",")+"}";
 }
 const PROBE_SLOT_COUNT=6;
 let probeSequence=0;
 // Compare the complete persisted attempt, not a hand-picked subset. New
 // quality/source fields must automatically participate in the disk-probe
 // CAS; only the probe lease and view-only freshness flag are excluded.
 function sameAttempt(a,b){
  if(!a||!b||typeof a!=="object"||typeof b!=="object")return false;
  // IndexedDB/Chrome storage reads return fresh object identities. Compare the
  // full JSON-persistable nested evidence structurally, not by reference, so
  // a legitimate readback is not rejected while any nested evidence mutation
  // still invalidates the probe's compare-and-swap lease.
  const project=value=>Object.fromEntries(Object.keys(value).filter(key=>!VOLATILE_FIELDS.has(key)&&value[key]!==undefined).sort().map(key=>[key,value[key]]));
  return canonical(project(a))===canonical(project(b));
 }
 async function withProbeSlot(operation,locks=globalThis.navigator?.locks){
  if(typeof locks?.request!=="function")return operation();
  const prefix="jingsou-download-disk-probe:";
  for(let slot=0;slot<PROBE_SLOT_COUNT;slot++){
   let acquired=false;
   const result=await locks.request(prefix+slot,{ifAvailable:true},async lock=>{
    if(!lock)return undefined;
    acquired=true;
    return operation();
   });
   if(acquired)return result;
  }
  // All six cross-page slots are busy. Queue behind one stable slot instead
  // of exceeding the shared browser-query budget.
  return locks.request(prefix+"0",()=>operation());
 }
 async function withAttemptSlot(id,operation,locks=globalThis.navigator?.locks){
  if(typeof locks?.request!=="function")return {acquired:true,result:await operation(()=>{})};
  return new Promise(resolve=>{
   let finished=false;
   const request=locks.request("jingsou-download-disk-attempt:"+String(id),{ifAvailable:true},async lock=>{
    if(!lock){finished=true;resolve({acquired:false});return;}
    let holdUntil=null;
    const result=await operation(promise=>{holdUntil=Promise.resolve(promise);});
    // Return the caller's timed result promptly, but retain the per-download
    // Web Lock until Chrome's underlying search settles. This prevents a
    // second page from launching the same search after a UI timeout.
    finished=true;resolve({acquired:true,result});
    if(holdUntil)await holdUntil.catch(()=>{});
   });
   Promise.resolve(request).catch(error=>{if(!finished){finished=true;resolve({acquired:false,error});}});
  });
 }
 function newProbeId(id,now){return globalThis.crypto?.randomUUID?.()||String(id)+":"+String(now())+":"+String(++probeSequence)+":"+Math.random().toString(36).slice(2);}
 async function releaseProbe(id,row,probeId,ledger){
  if(!probeId)return;
  try{await ledger.withLock(async()=>{const current=await ledger.get(id);if(current?.diskProbeId===probeId){const next={...current};delete next.diskProbeId;await ledger.put(next);}});}catch{}
 }
 async function refresh(rows,{downloads=globalThis.chrome?.downloads,ledger=globalThis.JingSouDownloadLedger,now=()=>Date.now(),timeoutMs=10000,probeLocks=globalThis.navigator?.locks}={}){
  const searchTimeout=Number.isSafeInteger(timeoutMs)&&timeoutMs>0?timeoutMs:10000;
  // Keep the global Web Lock until the underlying Chrome API promise settles.
  // A caller timeout alone must not release a slot for a still-pending browser query.
  const searchCurrentItem=id=>Promise.resolve().then(()=>downloads.search({id}));
  const waitForSearch=(promise,timeout)=>new Promise((resolve,reject)=>{
   let settled=false;
   const timer=setTimeout(()=>{if(!settled){settled=true;reject(Error("DOWNLOAD_DISK_SEARCH_TIMEOUT"));}},timeout);
   Promise.resolve(promise).then(value=>{
    if(settled)return;settled=true;clearTimeout(timer);resolve(value);
   },error=>{if(settled)return;settled=true;clearTimeout(timer);reject(error);});
  });
  const source=Array.isArray(rows)?rows:[];
  const selected=source.filter(r=>r?.status==="completed"&&validId(r.id)).sort((a,b)=>(Number(b.updatedAt)||0)-(Number(a.updatedAt)||0)||b.id-a.id).slice(0,50);
  const observed=new Map();let cursor=0,active=0,maxActive=0;
  async function worker(){while(true){const i=cursor++;if(i>=selected.length)return;const row=selected[i],id=row.id;active++;maxActive=Math.max(maxActive,active);let exists=null,checkedAt=0,persisted=false,probeId="";
   let outcome={fileExists:null,diskCheckedAt:0,fresh:false};
   try{
    const guarded=await withAttemptSlot(id,async holdUntil=>{
     try{
      if(typeof downloads?.search!=="function"||!ledger?.withLock||!ledger?.get||!ledger?.put)throw Error("LIVE_DISK_READ_UNAVAILABLE");
      probeId=newProbeId(id,now);
      const reserved=await ledger.withLock(async()=>{const current=await ledger.get(id);if(!sameAttempt(row,current))return false;await ledger.put({...current,diskProbeId:probeId});return true;});
      if(!reserved)throw Error("DISK_PROBE_SUPERSEDED");
      let timedOut=false;
      const lockedSearch=withProbeSlot(()=>timedOut?null:searchCurrentItem(id),probeLocks);
      holdUntil(lockedSearch);
      let found;
      try{found=await waitForSearch(lockedSearch,searchTimeout);}
      catch(error){timedOut=true;throw error;}
      const item=Array.isArray(found)?found.find(v=>v?.id===id):null;
      if(item&&item.id===id&&item.state==="complete"&&typeof item.exists==="boolean"){
       exists=item.exists;checkedAt=now();
       persisted=await ledger.withLock(async()=>{
        const current=await ledger.get(id);
        if(!sameAttempt(row,current)||current.diskProbeId!==probeId)return false;
        const next={...current,fileExists:exists,diskCheckedAt:checkedAt};delete next.diskProbeId;
        await ledger.put(next);return true;
       });
       if(!persisted){await releaseProbe(id,row,probeId,ledger);exists=null;checkedAt=0;}
      }else await releaseProbe(id,row,probeId,ledger);
     }catch{await releaseProbe(id,row,probeId,ledger);exists=null;checkedAt=0;persisted=false;}
     return {fileExists:exists,diskCheckedAt:checkedAt,fresh:exists!==null&&persisted};
    },probeLocks);
    if(guarded.acquired)outcome=guarded.result||outcome;
   }catch{await releaseProbe(id,row,probeId,ledger);}
   observed.set(id,outcome);active--;
  }}
  await Promise.all(Array.from({length:Math.min(6,selected.length)},worker));
  return source.map(row=>{
   if(row?.status!=="completed"){const next={...row,fileExists:null,diskEvidenceFresh:false};delete next.diskProbeId;return next;}
   const result=observed.get(row.id),fresh=result?.fresh===true;
   const next={...row,fileExists:fresh?result.fileExists:null,diskEvidenceFresh:fresh};
   delete next.diskProbeId;
   if(fresh)next.diskCheckedAt=result.diskCheckedAt;else delete next.diskCheckedAt;
   return next;
  });
 }
 return {refresh,sameAttempt};
});
