/* Read-only dual-read audit between legacy verified gallery cards and the photo evidence ledger. */
(function(root,factory){
 const common=typeof module==='object'&&module.exports
  ?[require('./identity-migration.js'),require('../gallery-quality.js'),require('./identity.js')]
  :[root.JingSouIdentityMigration,root.JingSouGalleryQuality,root.JingSouIdentity];
 const api=factory(common[0],common[1],common[2]);
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.JingSouPhotoEvidenceReconcile=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(M,Q,I){
 'use strict';
 if(!M?.dualRead||!M?.fingerprint||!Q?.photoEvidenceLedger||!Q?.verifiedOriginalMatches)throw Error('identity migration and gallery quality modules must load first');
 const MAX=20000;
 const publicUrl=value=>{const u=Q.publicHttpsUrl(value);return u&&u.href===value?value:'';};
 function readIdentity(raw,taskId,assetId){
  if(raw===undefined||raw===null)return null;
  try{const refs=I.validateRefs(raw);if(refs.searchTaskId!==taskId||refs.assetId!==assetId)return false;return refs;}catch{return false;}
 }
 function galleryIdentity(taskId,image){
  const resultId=String(image?.resultId||''),engineId=String(image?.engineId||'');
  if(!taskId||!resultId||!engineId||taskId.length>180||resultId.length>2048||engineId.length>256)return null;
  const refs=readIdentity(image?.identity,taskId,image?.assetId||null);
  if(refs===false)return null;
  return refs?JSON.stringify([refs.searchTaskId,refs.galleryId,refs.galleryItemId]):JSON.stringify([taskId,engineId,resultId]);
 }
 function identityFields(refs,taskId,engineId,resultId){
  return {searchTaskId:refs?.searchTaskId||taskId,engineRunId:refs?.engineRunId||'',
   galleryId:refs?.galleryId||taskId,galleryItemId:refs?.galleryItemId||JSON.stringify([taskId,engineId,resultId]),
   evidenceId:refs?.evidenceId||'',sourceId:refs?.sourceId||'',verificationId:refs?.verificationId||'',
   sessionId:refs?.sessionId||'',identity:refs||null};
 }
 function galleryCommon(image,taskId){
  const candidate=publicUrl(image.originalBytesVerifiedUrl||image.verifiedOriginalUrl||'');
  if(!candidate)return null;
  const finalUrl=publicUrl(image.originalBytesFinalUrl||candidate);
  if(!finalUrl)return null;
  const sourceUrl=publicUrl(image.sourcePage||'')||(Array.isArray(image.sourcePages)?image.sourcePages.map(publicUrl).find(Boolean)||'':'');
  const previewUrl=publicUrl(image.url||'');
  if(!Number.isSafeInteger(image.originalByteLength)||image.originalByteLength<1||
     !/^[a-f0-9]{64}$/.test(String(image.originalSha256||''))||
     !['PNG','JPEG','GIF','WebP','AVIF','BMP'].includes(image.originalFormat)||
     !Number.isSafeInteger(image.originalWidth)||image.originalWidth<1||
     !Number.isSafeInteger(image.originalHeight)||image.originalHeight<1||
     image.assetId!=='asset:sha256:'+image.originalSha256)return null;
  const refs=readIdentity(image.identity,taskId,image.assetId);if(refs===false)return null;
  return {...identityFields(refs,taskId,String(image.engineId||''),String(image.resultId||'')),
   assetId:image.assetId,sha256:image.originalSha256,byteLength:image.originalByteLength,
   format:image.originalFormat,width:image.originalWidth,height:image.originalHeight,
   sourceUrl,previewUrl,candidateUrl:candidate,finalUrl};
 }
 function ledgerCommon(row){
  const refs=readIdentity(row.identity,row.taskId,row.assetId);if(refs===false)return null;
  return {...identityFields(refs,row.taskId,row.engineId,row.resultId),
   assetId:row.assetId,sha256:row.sha256,byteLength:row.byteLength,format:row.format,
   width:row.width,height:row.height,sourceUrl:row.sourceUrl||'',previewUrl:row.previewUrl||'',
   candidateUrl:row.candidateUrl,finalUrl:row.finalUrl};
 }
 async function planMigration(storage,{namespace='jingsou-photo-evidence-v1',now=Date.now()}={}){
  if(!storage?.get)throw Error('MIGRATION_STORAGE_UNAVAILABLE');
  const all=await storage.get(null),rows=[];let scanned=0,unmappedLegacy=0,invalidIdentity=0;const tasks=new Map();
  for(const [storageKey,task] of Object.entries(all||{})){
   if(!storageKey.startsWith('galleryTask:')||!task?.taskId||storageKey!=='galleryTask:'+task.taskId||!Array.isArray(task.images))continue;
   tasks.set(task.taskId,task);
  }
  const alias=all?.extractedImages;if(alias?.taskId&&!tasks.has(alias.taskId)&&Array.isArray(alias.images))tasks.set(alias.taskId,alias);
  for(const [taskId,task] of tasks){
   for(let i=0;i<task.images.length;i++){
    const image=task.images[i];scanned++;if(!image?.identity){unmappedLegacy++;continue;}
    try{const refs=I.validateRefs(image.identity);rows.push({store:'galleryTask',key:taskId+':'+String(image.resultId||i),
      record:{taskId,createdAt:task.createdAt||0,image},refs});}
    catch{invalidIdentity++;}
   }
  }
  const evidence=Q.photoEvidenceLedger(all?.[Q.PHOTO_EVIDENCE_KEY]);
  for(const row of evidence.entries){scanned++;if(!row.identity){unmappedLegacy++;continue;}
   try{rows.push({store:'photoEvidenceLedger',key:row.evidenceId,record:row,refs:I.validateRefs(row.identity)});}
   catch{invalidIdentity++;}
  }
  rows.sort((a,b)=>(a.store+'|'+a.key).localeCompare(b.store+'|'+b.key));
  const plan=await M.plan({namespace,rows,existing:all?.[M.KEY],now}),audit=await read(storage);
  if(invalidIdentity)plan.unresolved.push({legacyKey:'invalid-identity-records:'+invalidIdentity,reason:'IDENTITY_ENVELOPE_INVALID'});
  if(audit.conflicts)plan.conflicts.push({legacyKey:'cross-module-source-conflicts:'+audit.conflicts,reason:'IDENTITY_REFERENCE_MISMATCH'});
  return {version:1,namespace,plannedAt:now,plan,scanned,mapped:rows.length,unmappedLegacy,invalidIdentity,dualRead:audit};
 }
 async function commitMigration(storage,locks,proposal){
  if(!proposal||proposal.version!==1||!Number.isSafeInteger(proposal.plannedAt)||proposal.invalidIdentity||!proposal.plan||proposal.plan.unresolved?.length||
    proposal.plan.conflicts?.length||proposal.plan.ambiguous?.length||!proposal.plan.additions?.length)throw Error('MIGRATION_PLAN_NOT_CLEAN');
  // Serialize the final source snapshot and sidecar append against the same
  // gallery-storage lock used by byte-evidence writers. Otherwise an existing
  // gallery/evidence row could change after the fresh plan but before the
  // append-only fingerprint index commits, creating a permanent stale mapping.
  return Q.withGalleryStorage(locks,async()=>{
   const fresh=await planMigration(storage,{namespace:proposal.namespace,now:proposal.plannedAt});
   if(fresh.invalidIdentity||fresh.unmappedLegacy!==proposal.unmappedLegacy||JSON.stringify(fresh.plan)!==JSON.stringify(proposal.plan))
    throw Error('MIGRATION_SOURCE_CHANGED');
   return M.commit(storage,locks,fresh.plan);
  });
 }
 async function readMigration(storage){return M.read(storage);}
 async function read(storage,{maxRows=MAX}={}){
  if(!storage?.get)throw Error('PHOTO_EVIDENCE_AUDIT_STORAGE_UNAVAILABLE');
  if(!Number.isInteger(maxRows)||maxRows<1||maxRows>MAX)throw Error('PHOTO_EVIDENCE_AUDIT_LIMIT_INVALID');
  const all=await storage.get(null),tasks=new Map();
  for(const [key,value] of Object.entries(all||{})){
   if(!key.startsWith('galleryTask:')||!value?.taskId||key!=='galleryTask:'+value.taskId||!Array.isArray(value.images))continue;
   tasks.set(value.taskId,value);
  }
  const alias=all?.extractedImages;
  if(alias?.taskId&&!tasks.has(alias.taskId)&&Array.isArray(alias.images))tasks.set(alias.taskId,alias);
  const legacyRows=[],taskIdentityConflicts=[],migration=await M.read(storage),migrationEntries=migration.entries.filter(x=>x.namespace==='jingsou-photo-evidence-v1'),migrationMap=new Map(migrationEntries.map(x=>[x.legacyKey,x]));
  let identityIndexMissing=0,identityIndexConflicts=0;
  const checkMigration=async(store,key,record,refs)=>{
   const legacyKey=M.legacyKey('jingsou-photo-evidence-v1',store,key),entry=migrationMap.get(legacyKey);
   if(!entry){identityIndexMissing++;return;}
   try{const fingerprint=await M.fingerprint(record);if(JSON.stringify(entry.refs)!==JSON.stringify(refs)||entry.sourceFingerprint!==fingerprint){
    identityIndexConflicts++;taskIdentityConflicts.push({identityKey:'migration:'+legacyKey,reason:'MIGRATION_SOURCE_FINGERPRINT_MISMATCH'});}}
   catch{identityIndexConflicts++;taskIdentityConflicts.push({identityKey:'migration:'+legacyKey,reason:'MIGRATION_SOURCE_FINGERPRINT_INVALID'});}
  };
  for(const [taskId,task] of tasks){
   for(let index=0;index<task.images.length;index++){
    const image=task.images[index];
    if(image.identity){const refs=readIdentity(image.identity,taskId,image.assetId||null);
     if(refs===false){identityIndexConflicts++;taskIdentityConflicts.push({identityKey:'gallery-task:'+taskId+':'+String(image.resultId||''),reason:'GALLERY_ITEM_IDENTITY_INVALID'});continue;}
     await checkMigration('galleryTask',taskId+':'+String(image.resultId||index),{taskId,createdAt:task.createdAt||0,image},refs);
     if(task.identity&&(refs.searchTaskId!==task.identity.searchTaskId||refs.galleryId!==task.identity.galleryId||refs.sessionId!==task.identity.sessionId)){
      taskIdentityConflicts.push({identityKey:'gallery-task:'+taskId+':'+String(image.resultId||''),reason:'GALLERY_TASK_IDENTITY_MISMATCH'});continue;}}
    if(!Q.verifiedOriginalMatches(image))continue;
    const identityKey=galleryIdentity(taskId,image),value=galleryCommon(image,taskId);
    if(!identityKey||!value)continue;
    legacyRows.push({identityKey,fingerprint:await M.fingerprint(value),value:{taskId,engineId:image.engineId,resultId:image.resultId,...value}});
    if(legacyRows.length>maxRows)throw Error('PHOTO_EVIDENCE_AUDIT_CAPACITY');
   }
  }
  const ledger=Q.photoEvidenceLedger(all?.[Q.PHOTO_EVIDENCE_KEY]),canonicalRows=[];
  for(const row of ledger.entries){
   if(row.identity){const refs=readIdentity(row.identity,row.taskId,row.assetId);if(refs===false){identityIndexConflicts++;taskIdentityConflicts.push({identityKey:'photo-evidence:'+row.evidenceId,reason:'PHOTO_EVIDENCE_IDENTITY_INVALID'});continue;}
    await checkMigration('photoEvidenceLedger',row.evidenceId,row,refs);}
   const value=ledgerCommon(row);if(!value)continue;
   const identityKey=galleryIdentity(row.taskId,{engineId:row.engineId,resultId:row.resultId,identity:row.identity,assetId:row.assetId});
   if(!identityKey)continue;
   canonicalRows.push({identityKey,fingerprint:await M.fingerprint(value),value:row});
   if(canonicalRows.length>maxRows)throw Error('PHOTO_EVIDENCE_AUDIT_CAPACITY');
  }
  const result=M.dualRead(legacyRows,canonicalRows);result.conflicts.push(...taskIdentityConflicts);const sourceGroups=new Map(),sourceKey=row=>JSON.stringify([row.value?.taskId||row.value?.identity?.searchTaskId||'',row.value?.engineId||'',row.value?.resultId||'']);
  for(const [source,rows] of [['gallery',legacyRows],['ledger',canonicalRows]])for(const row of rows){const key=sourceKey(row);if(!key||key==='["","",""]')continue;let group=sourceGroups.get(key);if(!group){group={gallery:[],ledger:[]};sourceGroups.set(key,group);}group[source].push(row);}
  for(const [key,group] of sourceGroups){if(group.gallery.length>1||group.ledger.length>1){result.conflicts.push({identityKey:'source:'+key,reason:'DUPLICATE_SOURCE_ITEM'});continue;}
   const a=group.gallery[0],b=group.ledger[0];if(a&&b&&a.identityKey!==b.identityKey)
    result.conflicts.push({identityKey:'source:'+key,reason:'IDENTITY_REFERENCE_MISMATCH'});}
  const count=source=>result.records.filter(x=>x.source===source).length;
  const matched=count('dual-equal'),galleryOnly=count('legacy'),ledgerOnly=count('canonical'),conflicts=result.conflicts.length;
  return {version:1,galleryVerified:legacyRows.length,ledgerEntries:canonicalRows.length,matched,galleryOnly,ledgerOnly,
   identityMappings:migrationEntries.length,identityIndexMissing,identityIndexConflicts,
   conflicts,consistent:conflicts===0&&galleryOnly===0&&ledgerOnly===0&&identityIndexConflicts===0,conflictRows:result.conflicts.slice(0,200),
   unresolvedLegacy:galleryOnly+ledgerOnly+conflicts};
 }
 return Object.freeze({read,planMigration,commitMigration,readMigration,galleryIdentity,galleryCommon,ledgerCommon,MAX});
});
