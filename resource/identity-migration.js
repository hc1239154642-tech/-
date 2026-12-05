/* Append-only legacy identity migration and read-only dual-read reconciliation. */
(function(root,factory){
 const identity=typeof module==='object'&&module.exports?require('./identity.js'):root.JingSouIdentity;
 const api=factory(identity);
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.JingSouIdentityMigration=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(I){
 'use strict';
 const REF_KEYS=['searchTaskId','engineRunId','galleryId','galleryItemId','assetId','evidenceId','sourceId','verificationId','sessionId'];
 function validateRefs(value){
  if(!plain(value)||Object.keys(value).sort().join(',')!==REF_KEYS.slice().sort().join(','))throw Error('IDENTITY_REFS_SHAPE_INVALID');
  const safe=(v,k,max=512)=>{if(typeof v!=='string'||!v.trim()||v!==v.trim()||v.length>max||/[\x00-\x1f\x7f]/.test(v))throw Error('IDENTITY_REF_INVALID:'+k);return v;};
  const out={searchTaskId:safe(value.searchTaskId,'searchTaskId'),engineRunId:safe(value.engineRunId,'engineRunId'),galleryId:safe(value.galleryId,'galleryId'),galleryItemId:safe(value.galleryItemId,'galleryItemId'),assetId:value.assetId===null?null:safe(value.assetId,'assetId',80).toLowerCase(),evidenceId:safe(value.evidenceId,'evidenceId',16384),sourceId:safe(value.sourceId,'sourceId',8192),verificationId:safe(value.verificationId,'verificationId',16384),sessionId:safe(value.sessionId,'sessionId',128)};
  if(out.engineRunId===out.searchTaskId||out.galleryItemId===out.galleryId)throw Error('IDENTITY_REF_COLLISION');
  if(out.assetId!==null&&!/^asset:sha256:[a-f0-9]{64}$/i.test(out.assetId))throw Error('IDENTITY_ASSET_REF_INVALID');
  return out;
 }
 const KEY='jingsouIdentityMigrationV1',LOCK='jingsouIdentityMigrationV1:lock',LIMIT=20000,MAX_RECORD_BYTES=2*1024*1024;
 const plain=x=>!!x&&typeof x==='object'&&!Array.isArray(x)&&(Object.getPrototypeOf(x)===Object.prototype||Object.getPrototypeOf(x)===null);
 const exact=(x,keys)=>plain(x)&&Object.keys(x).sort().join(',')===keys.slice().sort().join(',');
 function canonical(value,seen=new Set()){
  if(value===null||typeof value==='string'||typeof value==='boolean')return JSON.stringify(value);
  if(typeof value==='number')return Number.isFinite(value)?JSON.stringify(value):null;
  if(typeof value!=='object'||seen.has(value))throw Error('MIGRATION_RECORD_NOT_SERIALIZABLE');
  seen.add(value);
  let out;
  if(Array.isArray(value))out='['+value.map(v=>canonical(v,seen)??'null').join(',')+']';
  else if(plain(value))out='{'+Object.keys(value).sort().filter(k=>value[k]!==undefined).map(k=>JSON.stringify(k)+':'+canonical(value[k],seen)).join(',')+'}';
  else throw Error('MIGRATION_RECORD_NOT_PLAIN_DATA');
  seen.delete(value);return out;
 }
 async function fingerprint(record,cryptoProvider=globalThis.crypto){
  if(!plain(record))throw Error('MIGRATION_RECORD_INVALID');
  const text=canonical(record),bytes=new TextEncoder().encode(text);
  if(bytes.byteLength>MAX_RECORD_BYTES)throw Error('MIGRATION_RECORD_TOO_LARGE');
  if(!cryptoProvider?.subtle?.digest)throw Error('MIGRATION_SHA256_UNAVAILABLE');
  const digest=await cryptoProvider.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
 }
 function empty(){return {version:1,entries:[]};}
 function safePart(v,name,max=512){if(typeof v!=='string'||!v.trim()||v!==v.trim()||v.length>max||/[\x00-\x1f\x7f]/.test(v))throw Error(name+'_INVALID');return v;}
 function legacyKey(namespace,store,key){
  safePart(namespace,'NAMESPACE',128);safePart(store,'STORE',64);safePart(key,'LEGACY_KEY',1024);
  return JSON.stringify([namespace,store,key]);
 }
 function entry(raw){
  if(!exact(raw,['legacyKey','namespace','store','key','sourceFingerprint','refs','createdAt','updatedAt']))throw Error('MIGRATION_ENTRY_SHAPE_INVALID');
  const expected=legacyKey(raw.namespace,raw.store,raw.key);
  if(raw.legacyKey!==expected||!/^[a-f0-9]{64}$/.test(raw.sourceFingerprint)||!Number.isSafeInteger(raw.createdAt)||raw.createdAt<1||!Number.isSafeInteger(raw.updatedAt)||raw.updatedAt<raw.createdAt)throw Error('MIGRATION_ENTRY_INVALID');
  return {legacyKey:raw.legacyKey,namespace:raw.namespace,store:raw.store,key:raw.key,sourceFingerprint:raw.sourceFingerprint,refs:validateRefs(raw.refs),createdAt:raw.createdAt,updatedAt:raw.updatedAt};
 }
 function ledger(raw){
  if(raw===undefined||raw===null)return empty();
  if(!exact(raw,['version','entries'])||raw.version!==1||!Array.isArray(raw.entries)||raw.entries.length>LIMIT)throw Error('MIGRATION_LEDGER_INVALID');
  const seen=new Set(),entries=raw.entries.map(row=>{const x=entry(row);if(seen.has(x.legacyKey))throw Error('MIGRATION_LEDGER_DUPLICATE_KEY');seen.add(x.legacyKey);return x;});
  return {version:1,entries};
 }
 async function plan({namespace,rows,existing,now=Date.now(),cryptoProvider=globalThis.crypto}={}){
  safePart(namespace,'NAMESPACE',128);if(!Array.isArray(rows)||rows.length>LIMIT||!Number.isSafeInteger(now)||now<1)throw Error('MIGRATION_PLAN_INPUT_INVALID');
  const old=ledger(existing),known=new Map(old.entries.map(x=>[x.legacyKey,x])),counts=new Map();
  for(const row of rows){if(!plain(row))throw Error('MIGRATION_ROW_INVALID');const k=legacyKey(namespace,row.store,row.key);counts.set(k,(counts.get(k)||0)+1);}
  const additions=[],unchanged=[],conflicts=[],ambiguous=[],unresolved=[];
  for(const row of rows){
   const k=legacyKey(namespace,row.store,row.key);
   if(counts.get(k)!==1){ambiguous.push({legacyKey:k,reason:'DUPLICATE_LEGACY_KEY'});continue;}
   let refs;try{refs=validateRefs(row.refs);}catch{unresolved.push({legacyKey:k,reason:'CANONICAL_IDENTITY_INCOMPLETE'});continue;}
   let sourceFingerprint;
   try{sourceFingerprint=await fingerprint(row.record,cryptoProvider);}
   catch(error){
    if(error?.message==='MIGRATION_RECORD_TOO_LARGE'){unresolved.push({legacyKey:k,reason:'LEGACY_RECORD_TOO_LARGE'});continue;}
    if(['MIGRATION_RECORD_INVALID','MIGRATION_RECORD_NOT_SERIALIZABLE','MIGRATION_RECORD_NOT_PLAIN_DATA','MIGRATION_NON_PLAIN_OBJECT','MIGRATION_CYCLE'].includes(error?.message)){unresolved.push({legacyKey:k,reason:'LEGACY_RECORD_INVALID'});continue;}
    throw error;
   }
   const prior=known.get(k);
   if(prior){
    if(prior.sourceFingerprint===sourceFingerprint&&JSON.stringify(prior.refs)===JSON.stringify(refs))unchanged.push(k);
    else conflicts.push({legacyKey:k,reason:'LEGACY_SOURCE_CHANGED_OR_IDENTITY_CONFLICT'});
    continue;
   }
   additions.push(entry({legacyKey:k,namespace,store:row.store,key:row.key,sourceFingerprint,refs,createdAt:now,updatedAt:now}));
  }
  return {version:1,namespace,additions,unchanged,conflicts,ambiguous,unresolved,baseCount:old.entries.length,baseSignature:canonical(old)};
 }
 function dualRead(legacyRows=[],canonicalRows=[]){
  if(!Array.isArray(legacyRows)||!Array.isArray(canonicalRows)||legacyRows.length+canonicalRows.length>LIMIT)throw Error('DUAL_READ_INPUT_INVALID');
  const groups=new Map(),add=(row,source)=>{
   if(!plain(row)||typeof row.identityKey!=='string'||!row.identityKey||row.identityKey.length>1024||!/^[a-f0-9]{64}$/.test(row.fingerprint))throw Error('DUAL_READ_ROW_INVALID');
   let group=groups.get(row.identityKey);if(!group){group={identityKey:row.identityKey,legacy:[],canonical:[]};groups.set(row.identityKey,group);}group[source].push(row);
  };
  for(const row of legacyRows)add(row,'legacy');for(const row of canonicalRows)add(row,'canonical');
  const records=[],conflicts=[];
  for(const g of groups.values()){
   if(g.legacy.length>1||g.canonical.length>1){conflicts.push({identityKey:g.identityKey,reason:'DUPLICATE_IDENTITY'});continue;}
   const a=g.legacy[0],b=g.canonical[0];
   if(a&&b){if(a.fingerprint!==b.fingerprint){conflicts.push({identityKey:g.identityKey,reason:'DUAL_READ_CONTENT_CONFLICT'});continue;}records.push({identityKey:g.identityKey,source:'dual-equal',fingerprint:b.fingerprint,value:b.value});}
   else {const x=b||a;records.push({identityKey:g.identityKey,source:b?'canonical':'legacy',fingerprint:x.fingerprint,value:x.value});}
  }
  return {records,conflicts,consistent:conflicts.length===0};
 }
 async function commit(storage,locks,proposed,{now=Date.now()}={}){
  if(!storage?.get||!storage?.set||!locks?.request)throw Error('MIGRATION_STORAGE_UNAVAILABLE');
  if(!proposed||proposed.version!==1||!Array.isArray(proposed.additions)||proposed.additions.length>LIMIT||proposed.conflicts?.length||proposed.ambiguous?.length||proposed.unresolved?.length)throw Error('MIGRATION_PLAN_NOT_CLEAN');
  const baseCount=proposed.baseCount,baseSignature=proposed.baseSignature,additions=proposed.additions.map(entry);
  if(!Number.isSafeInteger(baseCount)||typeof baseSignature!=='string'||!baseSignature)throw Error('MIGRATION_PLAN_NOT_CLEAN');
  return locks.request(LOCK,async()=>{
   const beforeRaw=(await storage.get(KEY))[KEY],before=ledger(beforeRaw),map=new Map(before.entries.map(x=>[x.legacyKey,x]));
   if(before.entries.length!==baseCount||canonical(before)!==baseSignature)throw Error('MIGRATION_BASE_CHANGED');
   for(const x of additions){const prior=map.get(x.legacyKey);if(prior)throw Error('MIGRATION_IDEMPOTENCY_CONFLICT');map.set(x.legacyKey,x);}
   if(map.size>LIMIT)throw Error('MIGRATION_LEDGER_LIMIT');
   const next={version:1,entries:[...map.values()]};let attempted=false;
   try{
    attempted=true;await storage.set({[KEY]:next});
    const actual=ledger((await storage.get(KEY))[KEY]);
    if(JSON.stringify(actual)!==JSON.stringify(next))throw Error('MIGRATION_READBACK_FAILED');
    return {version:1,added:additions.length,total:actual.entries.length,readback:true};
   }catch(error){
    if(attempted){
     try{
      const currentRaw=(await storage.get(KEY))[KEY];
      if(canonical(ledger(currentRaw))===canonical(next)){
       if(beforeRaw===undefined){if(!storage.remove)throw Error('MIGRATION_ROLLBACK_REMOVE_UNAVAILABLE');await storage.remove(KEY);}
       else await storage.set({[KEY]:beforeRaw});
       const restored=(await storage.get(KEY))[KEY];
       if(beforeRaw===undefined?restored!==undefined:restored===undefined||canonical(restored)!==canonical(beforeRaw))throw Error('MIGRATION_ROLLBACK_READBACK_FAILED');
      }else{
       const current=ledger(currentRaw);
       if(JSON.stringify(current)!==JSON.stringify(before))throw Error('MIGRATION_ROLLBACK_CONFLICT');
      }
     }catch(rollbackError){const failure=new Error('MIGRATION_ROLLBACK_FAILED');failure.cause=rollbackError;throw failure;}
    }
    throw error;
   }
  });
 }
 async function read(storage){if(!storage?.get)throw Error('MIGRATION_STORAGE_UNAVAILABLE');return ledger((await storage.get(KEY))[KEY]);}
 return Object.freeze({KEY,LOCK,LIMIT,MAX_RECORD_BYTES,canonical,fingerprint,legacyKey,validateRefs,ledger,plan,dualRead,commit,read});
});
