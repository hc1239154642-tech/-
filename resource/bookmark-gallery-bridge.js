/* Bridge validated bookmark collection batches into the existing gallery task store. */
(function(root,factory){
 const identity=typeof module==='object'&&module.exports?require('./identity.js'):root.JingSouIdentity;
 const api=factory(identity);
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.JingSouBookmarkGalleryBridge=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(I){
 'use strict';
 const MAX_TARGETS=10,MAX_IMAGES=2000;
 if(!I?.validateRefs)throw Error('JingSouIdentity must load before bookmark gallery bridge');
 const plain=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
 function safeUrl(raw){try{if(typeof raw!=='string'||raw.length>8192)return null;const u=new URL(raw);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:null;}catch{return null;}}
 async function digest(value,cryptoProvider=globalThis.crypto){
  if(!cryptoProvider?.subtle?.digest)throw Error('BOOKMARK_GALLERY_SHA256_UNAVAILABLE');
  const bytes=new TextEncoder().encode(value),hash=await cryptoProvider.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
 }
 async function build({taskId,query,createdAt,targets,batches,errors=[],cryptoProvider=globalThis.crypto}={}){
  if(typeof taskId!=='string'||!/^[0-9a-f-]{36}$/i.test(taskId)||typeof query!=='string'||!query.trim()||query.length>512||!Number.isSafeInteger(createdAt)||createdAt<1||!Array.isArray(targets)||targets.length<1||targets.length>MAX_TARGETS||!Array.isArray(batches)||!Array.isArray(errors))throw Error('BOOKMARK_GALLERY_INPUT_INVALID');
  const ids=new Set();for(const t of targets){if(!plain(t)||typeof t.id!=='string'||!t.id||t.id.length>256||typeof t.title!=='string'||!t.title.trim()||!['native','google-site'].includes(t.searchMode)||ids.has(t.id))throw Error('BOOKMARK_GALLERY_TARGET_INVALID');ids.add(t.id);}
  const batchMap=new Map();for(const b of batches){if(!plain(b)||typeof b.siteId!=='string'||!ids.has(b.siteId)||batchMap.has(b.siteId)||!Array.isArray(b.items)||b.items.length>200)throw Error('BOOKMARK_GALLERY_BATCH_INVALID');batchMap.set(b.siteId,b);}
  const errorIds=new Set();for(const e of errors){if(!plain(e)||typeof e.id!=='string'||!ids.has(e.id)||typeof e.error!=='string'||errorIds.has(e.id))throw Error('BOOKMARK_GALLERY_ERROR_INVALID');errorIds.add(e.id);}
  const galleryId='gallery:bookmark:'+taskId,sessionId='session:bookmark:'+taskId;
  const images=[],engineStatuses={};let resourceCount=0;
  for(const target of targets){
   const batch=batchMap.get(target.id),items=batch?.items||[];resourceCount+=items.length;
   let coverCount=0;
   for(const item of items){
    const sourcePage=safeUrl(item?.url),cover=safeUrl(item?.cover);
    if(!sourcePage||!cover||sourcePage===cover||typeof item.title!=='string'||!item.title.trim())continue;
    const type=typeof item.type==='string'?item.type.slice(0,64):'other',identifier=typeof item.identifier==='string'?item.identifier.slice(0,256):'';
    const sourceKey=await digest(sourcePage,cryptoProvider),itemKey=await digest(JSON.stringify([taskId,target.id,sourcePage,type,identifier]),cryptoProvider);
    const resultId='bookmark:'+itemKey,engineRunId='run:bookmark:'+await digest(JSON.stringify([taskId,target.id]),cryptoProvider);
    const identity=I.validateRefs({searchTaskId:taskId,engineRunId,galleryId,galleryItemId:'item:bookmark:'+itemKey,
      assetId:null,evidenceId:'evidence:bookmark:'+itemKey,sourceId:'source:bookmark:'+sourceKey,
      verificationId:'verification:bookmark:'+itemKey,sessionId});
    images.push({resultId,identity,engineId:target.id,title:item.title.slice(0,512),url:cover,sourcePage,sourcePages:[sourcePage],
      sourceEngines:[target.id],sourceEngineNames:[target.title],type,identifier,
      ...(plain(item.metadata)?{metadata:item.metadata}:{}),width:0,height:0,
      originalVerified:false,originalBytesVerified:false,originalByteLength:0,originalSha256:'',assetId:''});
    coverCount++;if(images.length>MAX_IMAGES)throw Error('BOOKMARK_GALLERY_IMAGE_LIMIT');
   }
   engineStatuses[target.id]={name:target.title,status:batch?'completed':'failed',count:coverCount,resourceCount:items.length,
    diagnosis:batch?'BOOKMARK_RESOURCE_COLLECTION':'BOOKMARK_RESOURCE_COLLECTION_MISSING',
    ...(errorIds.has(target.id)?{error:'COLLECTION_FAILED'}:{})};
  }
  const missing=targets.filter(t=>!batchMap.has(t.id)).map(t=>t.id),uncollectedFallback=targets.filter(t=>t.searchMode==='google-site'&&!batchMap.has(t.id)).map(t=>t.id);
  const task={taskId,identity:{searchTaskId:taskId,galleryId,sessionId},galleryId,kind:'keyword',title:'书签定向搜索 · '+query,pageTitle:'书签定向搜索 · '+query,pageUrl:'',
   searchValue:query,engineCategory:'keyword',createdAt,updatedAt:Date.now(),running:false,initialSearchRunning:false,
   status:missing.length||!images.length?'partial':'completed',current:resourceCount,total:targets.length,
   engines:targets.map(t=>({id:t.id,name:t.title})),engineStatuses,images,sourceImage:'',engineTabs:{}};
  return {task,resourceCount,galleryImages:images.length,missing,uncollectedFallback,complete:missing.length===0&&images.length>0};
 }
 function sameItem(a,b){
  if(!plain(a)||!plain(b)||a.resultId!==b.resultId||a.engineId!==b.engineId||a.url!==b.url||a.sourcePage!==b.sourcePage||a.title!==b.title)return false;
  const x=a.identity,y=b.identity;if(!x&&!y)return true;if(!x||!y)return false;
  return ['searchTaskId','engineRunId','galleryId','galleryItemId','sourceId','sessionId'].every(k=>x[k]===y[k]);
 }
 function sameGallery(a,b){
  if(!plain(a)||!plain(b)||a.taskId!==b.taskId||a.createdAt!==b.createdAt||a.searchValue!==b.searchValue||a.galleryId!==b.galleryId||
   JSON.stringify(a.identity)!==JSON.stringify(b.identity)||!Array.isArray(a.images)||!Array.isArray(b.images))return false;
  const right=new Map(b.images.map(x=>[x.resultId,x]));return a.images.every(x=>sameItem(x,right.get(x.resultId)));
 }
 function mergeGallery(prior,incoming){
  if(!plain(prior)||!plain(incoming)||prior.taskId!==incoming.taskId||prior.createdAt!==incoming.createdAt||prior.searchValue!==incoming.searchValue||
   prior.galleryId!==incoming.galleryId||JSON.stringify(prior.identity)!==JSON.stringify(incoming.identity)||!Array.isArray(prior.images)||!Array.isArray(incoming.images))throw Error('BOOKMARK_GALLERY_IDENTITY_CONFLICT');
  const rows=new Map(prior.images.map(x=>[x.resultId,x]));
  for(const image of incoming.images){const old=rows.get(image.resultId);if(old&&!sameItem(old,image))throw Error('BOOKMARK_GALLERY_RESULT_CONFLICT');if(!old)rows.set(image.resultId,image);}
  const statuses={...(prior.engineStatuses||{}),...(incoming.engineStatuses||{})};
  const images=[...rows.values()].map(image=>{const old=prior.images.find(x=>x.resultId===image.resultId);return old?{...image,...old}:image;});
  return {...prior,...incoming,images,engineStatuses:statuses,updatedAt:Math.max(Number(prior.updatedAt)||0,Number(incoming.updatedAt)||0)};
 }
 async function persist(storage,locks,task){
  if(!storage?.get||!storage?.set||!locks?.request||!plain(task)||typeof task.taskId!=='string')throw Error('BOOKMARK_GALLERY_STORAGE_UNAVAILABLE');
  const key='galleryTask:'+task.taskId;
  return locks.request('JingSouBookmarkGallery:'+task.taskId,async()=>{
   const prior=(await storage.get(key))[key],next=prior?mergeGallery(prior,task):task;
   await storage.set({[key]:next});
   const actual=(await storage.get(key))[key];
   if(!sameGallery(actual,next)||actual.images.some(x=>x.originalBytesVerified!==false&&x.originalBytesVerified!==true))throw Error('BOOKMARK_GALLERY_READBACK_FAILED');
   return {saved:true,created:!prior,task:actual};
  });
 }
 return Object.freeze({MAX_TARGETS,MAX_IMAGES,safeUrl,digest,build,persist,sameGallery});
});
