/* Bridge validated bookmark collection batches into the existing gallery task store. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.JingSouBookmarkGalleryBridge=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const MAX_TARGETS=10,MAX_IMAGES=2000;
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
  const images=[],engineStatuses={};let resourceCount=0;
  for(const target of targets){
   const batch=batchMap.get(target.id),items=batch?.items||[];resourceCount+=items.length;
   let coverCount=0;
   for(const item of items){
    const sourcePage=safeUrl(item?.url),cover=safeUrl(item?.cover);
    if(!sourcePage||!cover||sourcePage===cover||typeof item.title!=='string'||!item.title.trim())continue;
    const type=typeof item.type==='string'?item.type.slice(0,64):'other',identifier=typeof item.identifier==='string'?item.identifier.slice(0,256):'';
    const resultId='bookmark:'+await digest(JSON.stringify([taskId,target.id,sourcePage,type,identifier]),cryptoProvider);
    images.push({resultId,engineId:target.id,title:item.title.slice(0,512),url:cover,sourcePage,sourcePages:[sourcePage],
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
  const task={taskId,kind:'keyword',title:'书签定向搜索 · '+query,pageTitle:'书签定向搜索 · '+query,pageUrl:'',
   searchValue:query,engineCategory:'keyword',createdAt,updatedAt:Date.now(),running:false,initialSearchRunning:false,
   status:missing.length||!images.length?'partial':'completed',current:resourceCount,total:targets.length,
   engines:targets.map(t=>({id:t.id,name:t.title})),engineStatuses,images,sourceImage:'',engineTabs:{}};
  return {task,resourceCount,galleryImages:images.length,missing,uncollectedFallback,complete:missing.length===0&&images.length>0};
 }
 function sameGallery(a,b){
  if(!plain(a)||!plain(b)||a.taskId!==b.taskId||a.createdAt!==b.createdAt||a.searchValue!==b.searchValue||!Array.isArray(a.images)||!Array.isArray(b.images)||a.images.length!==b.images.length)return false;
  const key=x=>JSON.stringify([x.resultId,x.engineId,x.url,x.sourcePage,x.title]);
  const right=new Set(b.images.map(key));return a.images.every(x=>right.has(key(x)));
 }
 async function persist(storage,locks,task){
  if(!storage?.get||!storage?.set||!locks?.request||!plain(task)||typeof task.taskId!=='string')throw Error('BOOKMARK_GALLERY_STORAGE_UNAVAILABLE');
  const key='galleryTask:'+task.taskId;
  return locks.request('JingSouBookmarkGallery:'+task.taskId,async()=>{
   const prior=(await storage.get(key))[key];
   if(prior){if(!sameGallery(prior,task))throw Error('BOOKMARK_GALLERY_IDENTITY_CONFLICT');return {saved:true,created:false,task:prior};}
   await storage.set({[key]:task});
   const actual=(await storage.get(key))[key];
   if(!sameGallery(actual,task)||actual.images.some((x,i)=>x.resultId!==task.images[i].resultId||x.originalBytesVerified!==false))throw Error('BOOKMARK_GALLERY_READBACK_FAILED');
   return {saved:true,created:true,task:actual};
  });
 }
 return Object.freeze({MAX_TARGETS,MAX_IMAGES,safeUrl,digest,build,persist,sameGallery});
});
