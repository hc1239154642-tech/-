/* Shared validator for persisted, non-executable manual result-page structure evidence. */
(function(root){
'use strict';
const COUNT_KEYS=Object.freeze(['images','loadedImages','laidOutImages','imageScanCount','links','videos','sources','pictures','articles','figures','listItems','buttons','fileInputs','scannedNodes']);
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const keys=value=>value&&typeof value==='object'&&!Array.isArray(value)?Object.keys(value).sort().join(','):'';
function validateStoredSnapshot(snapshot,grant,now=Date.now()){
 try{
  const expected='automatedCollection,automatedSubmit,automatedUpload,capturedAt,counts,engineId,handoffId,origin,pagePath,readOnly,schema,signatures,snapshotId,status,truncated';
  if(keys(snapshot)!==expected||!grant||typeof grant!=='object'||!Number.isSafeInteger(now)||now<0||
     !Number.isSafeInteger(grant.authorizedAt)||!Number.isSafeInteger(grant.expiresAt)||
     grant.authorizedAt<0||grant.authorizedAt>now||grant.expiresAt!==grant.authorizedAt+300000||now>=grant.expiresAt)return null;
  if(snapshot.schema!=='jingsou-manual-page-structure-1'||snapshot.status!=='UNVERIFIED_STRUCTURE_ONLY'||
     snapshot.engineId!==grant.engineId||snapshot.handoffId!==grant.handoffId||snapshot.origin!==grant.origin||
     snapshot.pagePath!==grant.pageUrl||snapshot.snapshotId!==grant.snapshotId||
     snapshot.capturedAt!==grant.capturedAt||!UUID.test(snapshot.snapshotId)||
     !int(snapshot.capturedAt,grant.authorizedAt,Math.min(now,grant.expiresAt-1))||
     snapshot.readOnly!==true||snapshot.automatedUpload!==false||snapshot.automatedSubmit!==false||
     snapshot.automatedCollection!==false||typeof snapshot.truncated!=='boolean')return null;
  if(keys(snapshot.counts)!==COUNT_KEYS.slice().sort().join(','))return null;
  for(const key of COUNT_KEYS)if(!int(snapshot.counts[key],0,100000))return null;
  const c=snapshot.counts;
  if(c.imageScanCount>3000||c.imageScanCount>c.images||c.loadedImages>c.imageScanCount||
     c.laidOutImages>c.imageScanCount||c.scannedNodes>2500)return null;
  if(!Array.isArray(snapshot.signatures)||snapshot.signatures.length>20)return null;
  for(const item of snapshot.signatures){
   if(keys(item)!=='classes,count,samples,tag'||typeof item.tag!=='string'||!/^[a-z][a-z0-9-]{0,15}$/.test(item.tag)||
      !Array.isArray(item.classes)||!item.classes.length||item.classes.length>3||
      item.classes.some(value=>typeof value!=='string'||!/^[A-Za-z0-9_-]{1,64}$/.test(value))||
      new Set(item.classes).size!==item.classes.length||!int(item.count,2,snapshot.counts.scannedNodes)||
      !Array.isArray(item.samples)||item.samples.length<1||item.samples.length>2)return null;
   for(const sample of item.samples){
    if(keys(sample)!=='childCount,imageDescendants,linkDescendants'||
       !int(sample.childCount,0,100000)||!int(sample.imageDescendants,0,100000)||
       !int(sample.linkDescendants,0,100000))return null;
   }
  }
  return Object.freeze({snapshotId:snapshot.snapshotId,capturedAt:snapshot.capturedAt});
 }catch{return null;}
}
const api=Object.freeze({COUNT_KEYS,validateStoredSnapshot});
if(typeof module==='object'&&module.exports)module.exports=api;
else root.JingSouManualResultSnapshot=api;
})(globalThis);
