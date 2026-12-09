/* M151 opaque identity sidecar recovery and current/legacy photo-evidence dual read.
 * Source rows are fingerprinted exactly as stored. This module never rewrites gallery
 * cards or the evidence ledger; it only appends a separate, verified identity index.
 */
(function(root,factory){
 const common=typeof module==='object'&&module.exports
  ?[require('./identity-migration.js'),require('../gallery-quality.js'),require('./identity.js')]
  :[root.JingSouIdentityMigration,root.JingSouGalleryQuality,root.JingSouIdentity];
 const api=factory(common[0],common[1],common[2]);
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.JingSouPhotoEvidenceReconcile=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(M,Q,I){
 'use strict';
 if(!M?.dualRead||!M?.fingerprint||!M?.validateRefs||!Q?.photoEvidenceLedger||!Q?.verifiedOriginalMatches)throw Error('identity migration and gallery quality modules must load first');
 const MAX=20000,NAMESPACE='jingsou-photo-evidence-v1';
 const publicUrl=value=>{const u=Q.publicHttpsUrl(value);return u&&u.href===value?value:'';};
 const plain=x=>!!x&&typeof x==='object'&&!Array.isArray(x)&&(Object.getPrototypeOf(x)===Object.prototype||Object.getPrototypeOf(x)===null);
 function readIdentity(raw,taskId,assetId){
  if(raw===undefined||raw===null)return null;
  if(typeof raw==='string')return raw.length>0&&raw.length<=16384?null:false;
  try{const refs=M.validateRefs(raw);if(refs.searchTaskId!==taskId||refs.assetId!==(assetId||null))return false;return refs;}catch{return false;}
 }
 function galleryIdentity(taskId,image,createdAt){
  const resultId=String(image?.resultId||''),engineId=String(image?.engineId||'');
  if(!taskId||!Number.isSafeInteger(createdAt)||createdAt<1||!resultId||!engineId||taskId.length>512||resultId.length>2048||engineId.length>128)return null;
  const refs=readIdentity(image?.identity,taskId,image?.assetId||null);
  if(refs===false)return null;
  return refs?JSON.stringify([refs.searchTaskId,createdAt,refs.galleryId,refs.galleryItemId]):JSON.stringify([taskId,createdAt,engineId,resultId]);
 }
 function mimeForFormat(value){
  return ({PNG:'image/png',JPEG:'image/jpeg',JPG:'image/jpeg',GIF:'image/gif',WEBP:'image/webp',AVIF:'image/avif',BMP:'image/bmp',TIFF:'image/tiff',TIF:'image/tiff'})[String(value||'').toUpperCase()]||'';
 }
 function galleryCommon(image,taskId,createdAt){
  if(!Number.isSafeInteger(createdAt)||createdAt<1)return null;
  const bytes=Q.validOriginalByteEvidence(image?.originalByteEvidence);
  const legacy=image?.originalVerified===true&&image?.originalBytesVerified===true&&
   typeof image.originalSha256==='string'&&/^[a-f0-9]{64}$/.test(image.originalSha256)&&
   image.assetId==='asset:sha256:'+image.originalSha256&&Number.isSafeInteger(image.originalByteLength)&&image.originalByteLength>0&&
   ['PNG','JPEG','GIF','WebP','AVIF','BMP'].includes(image.originalFormat)&&image.originalBytesVerifiedUrl===image.verifiedOriginalUrl;
  if(!bytes&&!legacy)return null;
  const candidate=publicUrl(image.verifiedOriginalUrl||image.originalBytesVerifiedUrl||'');
  const evidence=bytes||{byteLength:image.originalByteLength,sha256:image.originalSha256,mimeType:mimeForFormat(image.originalFormat),finalUrl:image.originalBytesFinalUrl||candidate};
  const finalUrl=publicUrl(evidence.finalUrl||candidate),previewUrl=publicUrl(image.url||'');
  const sourceUrl=publicUrl(image.sourcePage||'')||(Array.isArray(image.sourcePages)?image.sourcePages.map(publicUrl).find(Boolean)||'':'');
  if(!candidate||!finalUrl||!previewUrl||!Number.isSafeInteger(evidence.byteLength)||evidence.byteLength<1||
    !/^[a-f0-9]{64}$/.test(String(evidence.sha256||''))||!evidence.mimeType||
    !Number.isSafeInteger(image.originalWidth)||image.originalWidth<1||!Number.isSafeInteger(image.originalHeight)||image.originalHeight<1)return null;
  if(bytes&&!Q.verifiedOriginalMatches(image))return null;
  const refs=readIdentity(image.identity,taskId,image.assetId||null);if(refs===false)return null;
  let identity=image.identity??null,sourcePages=null;
  if(bytes){
   // Use the same canonical record builder as the gallery publisher; a stale
   // stored ID is never allowed to authenticate a different task generation.
   try{
    const expected=Q.photoEvidenceRecord(image,{url:candidate,width:image.originalWidth,height:image.originalHeight,status:image.originalVerificationStatus,byteEvidence:bytes},{taskId,createdAt});
    if(typeof identity==='string'&&identity!==expected.identity||image.photoEvidenceId&&image.photoEvidenceId!==expected.evidenceId)return null;
    for(const field of ['searchTaskId','engineRunId','galleryId','galleryItemId','assetId','evidenceId','verificationId','sourceId','sourceUrl'])if(Object.hasOwn(image,field)&&image[field]!==expected[field])return null;
    if(!refs)identity=expected.identity;
    sourcePages=expected.sourcePages;
   }catch{return null;}
  }
  return {taskId,createdAt,engineId:String(image.engineId||''),resultId:String(image.resultId||''),identity,sourcePages,
   assetId:image.assetId||'asset:sha256:'+evidence.sha256,sha256:evidence.sha256,byteLength:evidence.byteLength,mimeType:evidence.mimeType,
   width:image.originalWidth,height:image.originalHeight,status:image.originalVerificationStatus||image.status||'verified',
   sourceUrl,previewUrl,candidateUrl:candidate,finalUrl};
 }
 function ledgerCommon(row){
  const createdAt=row?.createdAt??row?.taskCreatedAt;
  if(!Number.isSafeInteger(createdAt)||createdAt<1||row.createdAt!=null&&row.taskCreatedAt!=null&&row.createdAt!==row.taskCreatedAt)return null;
  const canonical=row.format==='jingsou-photo-evidence';
  if(canonical&&!Q.validPhotoEvidenceRecord(row))return null;
  const refs=readIdentity(row?.identity,row?.taskId,row?.assetId||null);if(refs===false)return null;
  const candidate=publicUrl(row?.candidateUrl||''),finalUrl=publicUrl(row?.finalUrl||''),previewUrl=publicUrl(row?.previewUrl||'');
  const mimeType=row?.mimeType||mimeForFormat(row?.format);
  if(!candidate||!finalUrl||!previewUrl||!mimeType||!Number.isSafeInteger(row.byteLength)||row.byteLength<1||
    !/^[a-f0-9]{64}$/.test(String(row.sha256||''))||!Number.isSafeInteger(row.width)||row.width<1||!Number.isSafeInteger(row.height)||row.height<1)return null;
  return {taskId:row.taskId,createdAt,engineId:row.engineId,resultId:row.resultId,identity:row.identity??null,sourcePages:canonical?row.sourcePages:null,
   assetId:row.assetId||refs?.assetId||'asset:sha256:'+row.sha256,sha256:row.sha256,byteLength:row.byteLength,mimeType,
   width:row.width,height:row.height,status:row.status||'verified',sourceUrl:row.sourceUrl||row.sourcePage||'',
   previewUrl,candidateUrl:candidate,finalUrl};
 }
 async function planMigration(storage,{namespace=NAMESPACE,now=Date.now()}={}){
  if(!storage?.get)throw Error('MIGRATION_STORAGE_UNAVAILABLE');
  const all=await storage.get(null),rows=[];let scanned=0,unmappedLegacy=0,invalidIdentity=0;const tasks=new Map();
  for(const [storageKey,task] of Object.entries(all||{})){
   if(!storageKey.startsWith('galleryTask:')||!task?.taskId||storageKey!=='galleryTask:'+task.taskId||!Array.isArray(task.images))continue;
   tasks.set(task.taskId,task);
  }
  const alias=all?.extractedImages;if(alias?.taskId&&!tasks.has(alias.taskId)&&Array.isArray(alias.images))tasks.set(alias.taskId,alias);
  for(const [taskId,task] of tasks){
   for(let i=0;i<task.images.length;i++){
    const image=task.images[i];scanned++;
    if(!image?.identity){unmappedLegacy++;continue;}
    if(typeof image.identity==='string')continue; // current deterministic ID, not an opaque M151 ref
    try{const refs=readIdentity(image.identity,taskId,image.assetId||null);if(!refs)throw Error('IDENTITY_OWNER_MISMATCH');rows.push({store:'galleryTask',key:taskId+':'+String(image.resultId||i),
      record:{taskId,createdAt:task.createdAt||0,image},refs});}
    catch{invalidIdentity++;}
   }
  }
  const evidence=Q.photoEvidenceLedger(all?.[Q.PHOTO_EVIDENCE_KEY]);
  for(const row of evidence.entries){
   scanned++;if(!row.identity){unmappedLegacy++;continue;}
   if(typeof row.identity==='string')continue;
   try{const refs=readIdentity(row.identity,row.taskId,row.assetId||null);if(!refs)throw Error('IDENTITY_OWNER_MISMATCH');rows.push({store:'photoEvidenceLedger',key:row.evidenceId,record:row,refs});}
   catch{invalidIdentity++;}
  }
  rows.sort((a,b)=>(a.store+'|'+a.key).localeCompare(b.store+'|'+b.key));
  const plan=await M.plan({namespace,rows,existing:all?.[M.KEY],now}),audit=await read(storage);
  if(invalidIdentity)plan.unresolved.push({legacyKey:'invalid-identity-records:'+invalidIdentity,reason:'IDENTITY_ENVELOPE_INVALID'});
  if(audit.conflicts)plan.conflicts.push({legacyKey:'cross-module-source-conflicts:'+audit.conflicts,reason:'IDENTITY_REFERENCE_MISMATCH'});
  return {version:1,namespace,plannedAt:now,plan,scanned,mapped:rows.length,unmappedLegacy,invalidIdentity,dualRead:audit};
 }
 async function commitMigration(storage,locks,proposal){
  if(!proposal||proposal.version!==1||!Number.isSafeInteger(proposal.plannedAt)||proposal.invalidIdentity||!proposal.plan||
    proposal.plan.unresolved?.length||proposal.plan.conflicts?.length||proposal.plan.ambiguous?.length||!proposal.plan.additions?.length)throw Error('MIGRATION_PLAN_NOT_CLEAN');
  return Q.withGalleryStorage(locks,async()=>{
   const fresh=await planMigration(storage,{namespace:proposal.namespace,now:proposal.plannedAt});
   if(fresh.invalidIdentity||fresh.unmappedLegacy!==proposal.unmappedLegacy||JSON.stringify(fresh.plan)!==JSON.stringify(proposal.plan))throw Error('MIGRATION_SOURCE_CHANGED');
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
  const alias=all?.extractedImages;if(alias?.taskId&&!tasks.has(alias.taskId)&&Array.isArray(alias.images))tasks.set(alias.taskId,alias);
  const migration=await M.read(storage),migrationEntries=migration.entries.filter(x=>x.namespace===NAMESPACE),migrationMap=new Map(migrationEntries.map(x=>[x.legacyKey,x]));
  const taskIdentityConflicts=[],legacySources=new Map();let identityIndexMissing=0,identityIndexConflicts=0,invalidIdentity=0,duplicateSource=0;
  if(alias?.taskId&&tasks.has(alias.taskId)&&all['galleryTask:'+alias.taskId]){
   try{if(M.canonical(alias)!==M.canonical(tasks.get(alias.taskId)))taskIdentityConflicts.push({identityKey:'gallery-alias:'+alias.taskId,reason:'GALLERY_ALIAS_CONFLICT'});}
   catch{taskIdentityConflicts.push({identityKey:'gallery-alias:'+alias.taskId,reason:'GALLERY_ALIAS_INVALID'});}
  }
  const addLegacy=(store,key,record,rawRefs,taskId,assetId)=>{
   if(rawRefs==null||typeof rawRefs==='string')return;
   const refs=readIdentity(rawRefs,taskId,assetId);
   if(!refs){invalidIdentity++;identityIndexConflicts++;return;}
   const legacyKey=M.legacyKey(NAMESPACE,store,key),prior=legacySources.get(legacyKey);
   if(prior){duplicateSource++;identityIndexConflicts++;return;}
   legacySources.set(legacyKey,{record,refs});
  };
  for(const [taskId,task] of tasks)for(let index=0;index<task.images.length;index++){
   const image=task.images[index];addLegacy('galleryTask',taskId+':'+String(image?.resultId||index),{taskId,createdAt:task.createdAt||0,image},image?.identity,taskId,image?.assetId||null);
  }
  const ledger=Q.photoEvidenceLedger(all?.[Q.PHOTO_EVIDENCE_KEY]);
  for(const row of ledger.entries){
   if(!row||!ledgerCommon(row))throw Error('照片证据记录字段无效');
   addLegacy('photoEvidenceLedger',row.evidenceId,row,row.identity,row.taskId,row.assetId||null);
  }
  let matchedIdentityMappings=0;
  for(const [key,source] of legacySources){
   const entry=migrationMap.get(key);
   if(!entry){identityIndexMissing++;continue;}
   try{const fp=await M.fingerprint(source.record);if(entry.sourceFingerprint!==fp||JSON.stringify(entry.refs)!==JSON.stringify(source.refs)){
     identityIndexConflicts++;taskIdentityConflicts.push({identityKey:'migration:'+key,reason:'MIGRATION_SOURCE_FINGERPRINT_MISMATCH'});
    }else matchedIdentityMappings++;
   }catch{identityIndexConflicts++;taskIdentityConflicts.push({identityKey:'migration:'+key,reason:'MIGRATION_SOURCE_FINGERPRINT_INVALID'});}
  }
  for(const [key] of migrationMap)if(!legacySources.has(key)){identityIndexConflicts++;taskIdentityConflicts.push({identityKey:'migration:'+key,reason:'MIGRATION_SOURCE_MISSING'});}
  const galleryRows=[],ledgerRows=[];
  for(const [taskId,task] of tasks)for(const image of task.images){
   const value=galleryCommon(image,taskId,task.createdAt);
   if(!value){if(image?.originalVerified===true&&(Q.validOriginalByteEvidence(image.originalByteEvidence)||image.originalBytesVerified===true)||image?.photoEvidenceId)taskIdentityConflicts.push({identityKey:JSON.stringify([taskId,task.createdAt??null,image?.resultId??null]),reason:'GALLERY_EVIDENCE_IDENTITY_INVALID'});continue;}
   const identityKey=galleryIdentity(taskId,image,task.createdAt);if(!identityKey){taskIdentityConflicts.push({identityKey:taskId,reason:'GALLERY_ITEM_IDENTITY_INVALID'});continue;}
   galleryRows.push({identityKey,fingerprint:await M.fingerprint(value),value});
   if(galleryRows.length>maxRows)throw Error('PHOTO_EVIDENCE_AUDIT_CAPACITY');
  }
  for(const row of ledger.entries){
   const value=ledgerCommon(row);if(!value)continue;
   const identityKey=galleryIdentity(row.taskId,{engineId:row.engineId,resultId:row.resultId,identity:row.identity,assetId:row.assetId},value.createdAt);
   if(!identityKey){taskIdentityConflicts.push({identityKey:row.taskId,reason:'LEDGER_ITEM_IDENTITY_INVALID'});continue;}
   ledgerRows.push({identityKey,fingerprint:await M.fingerprint(value),value});
   if(ledgerRows.length>maxRows)throw Error('PHOTO_EVIDENCE_AUDIT_CAPACITY');
  }
  const result=M.dualRead(galleryRows,ledgerRows);result.conflicts.push(...taskIdentityConflicts);
  const sourceGroups=new Map(),sourceKey=row=>JSON.stringify([row.value?.taskId||'',row.value?.engineId||'',row.value?.resultId||'']);
  for(const [source,rows] of [['gallery',galleryRows],['ledger',ledgerRows]])for(const row of rows){
   const key=sourceKey(row);if(!key||key==='["","",""]')continue;let group=sourceGroups.get(key);
   if(!group){group={gallery:[],ledger:[]};sourceGroups.set(key,group);}group[source].push(row);
  }
  for(const [key,group] of sourceGroups){
   if(group.gallery.length>1||group.ledger.length>1){result.conflicts.push({identityKey:'source:'+key,reason:'DUPLICATE_SOURCE_ITEM'});continue;}
   const a=group.gallery[0],b=group.ledger[0];if(a&&b&&a.identityKey!==b.identityKey)result.conflicts.push({identityKey:'source:'+key,reason:'IDENTITY_REFERENCE_MISMATCH'});
  }
  const count=source=>result.records.filter(x=>x.source===source).length;
  const matched=count('dual-equal'),galleryOnly=count('legacy'),ledgerOnly=count('canonical'),conflicts=result.conflicts.length;
  const raw=all?.[Q.PHOTO_EVIDENCE_KEY];
  return {version:1,galleryVerified:galleryRows.length,ledgerEntries:ledgerRows.length,matched,galleryOnly,ledgerOnly,
   identityMappings:migrationEntries.length,matchedIdentityMappings,identityIndexMissing,identityIndexConflicts,invalidIdentity,duplicateSource,
   legacyLedgerFormat:!!(raw?.version===1&&Array.isArray(raw.entries)),legacyLedgerEntries:raw?.entries?.length||0,
   conflicts,consistent:conflicts===0&&galleryOnly===0&&ledgerOnly===0&&identityIndexConflicts===0&&identityIndexMissing===0,
   conflictRows:result.conflicts.slice(0,200),unresolvedLegacy:galleryOnly+ledgerOnly+conflicts+identityIndexMissing};
 }
 return Object.freeze({read,planMigration,commitMigration,readMigration,galleryIdentity,galleryCommon,ledgerCommon,MAX,NAMESPACE});
});
