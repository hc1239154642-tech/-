/* Read-only dual-read audit between legacy verified gallery cards and the photo evidence ledger. */
(function(root,factory){
 const common=typeof module==='object'&&module.exports
  ?[require('./identity-migration.js'),require('../gallery-quality.js')]
  :[root.JingSouIdentityMigration,root.JingSouGalleryQuality];
 const api=factory(common[0],common[1]);
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.JingSouPhotoEvidenceReconcile=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(M,Q){
 'use strict';
 if(!M?.dualRead||!M?.fingerprint||!Q?.photoEvidenceLedger||!Q?.verifiedOriginalMatches)throw Error('identity migration and gallery quality modules must load first');
 const MAX=20000;
 const publicUrl=value=>{const u=Q.publicHttpsUrl(value);return u&&u.href===value?value:'';};
 function galleryIdentity(taskId,image){
  const resultId=String(image?.resultId||''),engineId=String(image?.engineId||'');
  if(!taskId||!resultId||!engineId||taskId.length>180||resultId.length>2048||engineId.length>256)return null;
  return JSON.stringify([taskId,engineId,resultId]);
 }
 function galleryCommon(image){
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
  return {assetId:image.assetId,sha256:image.originalSha256,byteLength:image.originalByteLength,
   format:image.originalFormat,width:image.originalWidth,height:image.originalHeight,
   sourceUrl,previewUrl,candidateUrl:candidate,finalUrl};
 }
 function ledgerCommon(row){
  return {assetId:row.assetId,sha256:row.sha256,byteLength:row.byteLength,format:row.format,
   width:row.width,height:row.height,sourceUrl:row.sourceUrl||'',previewUrl:row.previewUrl||'',
   candidateUrl:row.candidateUrl,finalUrl:row.finalUrl};
 }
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
  const legacyRows=[];
  for(const [taskId,task] of tasks){
   for(const image of task.images){
    if(!Q.verifiedOriginalMatches(image))continue;
    const identityKey=galleryIdentity(taskId,image),value=galleryCommon(image);
    if(!identityKey||!value)continue;
    legacyRows.push({identityKey,fingerprint:await M.fingerprint(value),value:{taskId,engineId:image.engineId,resultId:image.resultId,...value}});
    if(legacyRows.length>maxRows)throw Error('PHOTO_EVIDENCE_AUDIT_CAPACITY');
   }
  }
  const ledger=Q.photoEvidenceLedger(all?.[Q.PHOTO_EVIDENCE_KEY]),canonicalRows=[];
  for(const row of ledger.entries){
   const identityKey=galleryIdentity(row.taskId,{engineId:row.engineId,resultId:row.resultId});
   if(!identityKey)continue;
   const value=ledgerCommon(row);
   canonicalRows.push({identityKey,fingerprint:await M.fingerprint(value),value:row});
   if(canonicalRows.length>maxRows)throw Error('PHOTO_EVIDENCE_AUDIT_CAPACITY');
  }
  const result=M.dualRead(legacyRows,canonicalRows),count=source=>result.records.filter(x=>x.source===source).length;
  const matched=count('dual-equal'),galleryOnly=count('legacy'),ledgerOnly=count('canonical'),conflicts=result.conflicts.length;
  return {version:1,galleryVerified:legacyRows.length,ledgerEntries:canonicalRows.length,matched,galleryOnly,ledgerOnly,
   conflicts,consistent:result.consistent&&galleryOnly===0&&ledgerOnly===0,conflictRows:result.conflicts.slice(0,200),
   unresolvedLegacy:galleryOnly+conflicts};
 }
 return Object.freeze({read,galleryIdentity,galleryCommon,ledgerCommon,MAX});
});
