/* JingSou cross-module entity identity contract. IDs are deterministic within their declared scope. */
(function(root){
'use strict';
function text(value,name,max=2048){if(typeof value!=='string'||!value||value!==value.trim()||value.length>max||/[\x00-\x1f\x7f]/.test(value))throw Error(name+' identity input invalid');return value;}
function searchTaskId(value){return text(value,'searchTaskId',512);}
function bookmarkSearchTaskId(value){const id=searchTaskId(value);if(!/^[a-zA-Z0-9:_-]{20,90}$/.test(id))throw Error('bookmarkSearchTaskId identity input invalid');return id;}
function engineRunId(taskId,engineId){return JSON.stringify([searchTaskId(taskId),text(engineId,'engineId',128)]);}
function galleryId(taskId){return searchTaskId(taskId);}
function galleryItemId(taskId,createdAt,engineId,resultId,previewUrl){if(!Number.isSafeInteger(createdAt)||createdAt<1)throw Error('gallery item timestamp invalid');return JSON.stringify([searchTaskId(taskId),createdAt,text(engineId,'engineId',128),text(resultId,'resultId',2048),text(previewUrl,'previewUrl',8192)]);}
function assetId(sha256){if(typeof sha256!=='string'||! /^[a-f0-9]{64}$/i.test(sha256))throw Error('asset SHA-256 invalid');return 'asset:sha256:'+sha256.toLowerCase();}
function photoEvidenceId(taskId,createdAt,engineId,resultId,sha256,candidateUrl,finalUrl){if(!Number.isSafeInteger(createdAt)||createdAt<1)throw Error('evidence timestamp invalid');return JSON.stringify([searchTaskId(taskId),createdAt,text(engineId,'engineId',128),text(resultId,'resultId',2048),text(sha256,'sha256',64),text(candidateUrl,'candidateUrl',8192),text(finalUrl,'finalUrl',8192)]);}
function verificationId(evidenceId){return 'verification:'+text(evidenceId,'evidenceId',16384);}
function sourceId(sourceUrl){if(!sourceUrl)return null;const u=new URL(text(sourceUrl,'sourceUrl',8192));if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.href!==sourceUrl)throw Error('source URL invalid');return JSON.stringify([u.origin,u.href]);}
function bookmarkTargetRunId(taskId,bookmarkId){return JSON.stringify([bookmarkSearchTaskId(taskId),'bookmark-target',text(bookmarkId,'bookmarkId',512)]);}
function documentRef(index){if(!Number.isInteger(index)||index<1||index>8)throw Error('document index invalid');return 'document-'+index;}
function actionEventId(sessionId,documentId,seq){text(sessionId,'sessionId',128);if(!/^document-[1-8]$/.test(documentId)||!Number.isSafeInteger(seq)||seq<1||seq>64)throw Error('action event identity invalid');return sessionId+':'+documentId+':'+seq;}
const api=Object.freeze({version:1,searchTaskId,bookmarkSearchTaskId,engineRunId,galleryId,galleryItemId,assetId,photoEvidenceId,verificationId,sourceId,bookmarkTargetRunId,documentRef,actionEventId});
if(typeof module==='object'&&module.exports)module.exports=api;else root.JingSouIdentity=api;
})(globalThis);
