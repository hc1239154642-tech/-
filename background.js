importScripts("f4-control.js", "initial-site-config.js", "engines.js", "research/v4-visual-lab/catalog.js", "research/v4-visual-lab/expansion.js", "visual-v4/candidates.js", "engine-registry.js", "visual-v4/manual-handoff.js", "visual-v4/manual-learning-bridge.js", "adapters/google-region-policy.js", "task-db.js", "download-ledger.js", "search-continuation.js", "search-result-readiness.js", "search-engine-capabilities.js", "bookmark-import.js", "keyword-result-route-guard.js", "adaptive-search-scheduler.js", "diagnostic-bugchain.js", "engine-health.js", "adapters/result-rules.js", "adapters/upload-confirmation.js", "adapters/result-confirmation.js", "adapters/upload-result-session.js", "adapters/recovery-guard.js", "adapters/read-recovery.js", "adapters/provider-readiness.js", "selected-image-preparer.js", "resource/identity.js", "multi-engine-task-runtime.js", "resource/bookmark-dispatch.js", "gallery-quality.js", "gallery-hd-rules.js", "gallery-pixels-v3.js", "visual-score.js", "gallery-hd-background.js", "resource/collector.js", "resource/adaptive.js", "resource/scoped-learning.js", "page-image-details.js", "persistent-task-queue.js", "network-admission.js", "visual-v4/formal-bridge.js", "visual-v4/manual-result-reader.js");

const activeBatchTasks = new Set();
const globalSearchManager = JingSouAdaptiveSearch.createGlobalManager({maxConcurrency:4,kindMaxConcurrency:{keyword:3,upload:1}});
function applyGlobalManagerSettings(settings={}){
 globalSearchManager.setLimits({
  maxConcurrency:JingSouAdaptiveSearch.managedConcurrency(settings.searchMaxConcurrency,4),
  kindMaxConcurrency:{
   keyword:JingSouAdaptiveSearch.managedConcurrency(settings.keywordMaxConcurrency,3),
   upload:JingSouAdaptiveSearch.managedConcurrency(settings.uploadMaxConcurrency,1)
  }
 });
 if(typeof globalSearchManager.setEnginePriorities==="function"&&settings.searchEnginePriorities&&typeof settings.searchEnginePriorities==="object")
  globalSearchManager.setEnginePriorities(settings.searchEnginePriorities);
}
const globalManagerSettingsReady=chrome.storage.local.get(["searchMaxConcurrency","keywordMaxConcurrency","uploadMaxConcurrency","searchEnginePriorities"])
 .then(applyGlobalManagerSettings).catch(error=>{console.warn("GLOBAL_MANAGER_SETTINGS_NOT_CONFIRMED",String(error?.message||error));});
chrome.storage.onChanged.addListener((changes,area)=>{
 if(area!=="local"||!["searchMaxConcurrency","keywordMaxConcurrency","uploadMaxConcurrency","searchEnginePriorities"].some(k=>Object.hasOwn(changes,k)))return;
 void chrome.storage.local.get(["searchMaxConcurrency","keywordMaxConcurrency","uploadMaxConcurrency","searchEnginePriorities"])
  .then(applyGlobalManagerSettings).catch(error=>console.warn("GLOBAL_MANAGER_SETTINGS_UPDATE_FAILED",String(error?.message||error)));
});
const cancelledInitialSearchKeys = new Set();
const initialSearchKey=(taskId,createdAt)=>{if(!isGalleryRetryGeneration(createdAt))throw Error("SEARCH_TASK_GENERATION_INVALID");return [String(taskId),String(Number(createdAt))].join("|");};
const cancelledGalleryRetryKeys = new Set();
const galleryRetryManagerTasks = new Map();
const galleryRetryManagerGroups = new Map();
const galleryRetryManagerGroupIds = new Map();
const pausedGalleryRetryGroups = new Set();
const galleryRetryKey=(taskId,createdAt,engineId)=>{if(!isGalleryRetryGeneration(createdAt))throw Error("GALLERY_TASK_GENERATION_INVALID");return JSON.stringify([String(taskId),String(Number(createdAt)),String(engineId)]);};
const galleryRetryGroupKey=(taskId,createdAt)=>{if(!isGalleryRetryGeneration(createdAt))throw Error("GALLERY_TASK_GENERATION_INVALID");return JSON.stringify([String(taskId),Number(createdAt)]);};
function markGalleryRetryCancelled(retryKey){const managerTaskId=galleryRetryManagerTasks.get(retryKey)||null;if(managerTaskId)cancelledGalleryRetryKeys.add(retryKey);return managerTaskId;}
function reserveGalleryRetry(retryKey,managerTaskId){if(typeof retryKey!=="string"||!retryKey||typeof managerTaskId!=="string"||!managerTaskId||galleryRetryManagerTasks.has(retryKey))return false;galleryRetryManagerTasks.set(retryKey,managerTaskId);return true;}
function closeGalleryRetryManagerGroup(taskId,createdAt){
 const key=galleryRetryGroupKey(taskId,createdAt),group=galleryRetryManagerGroups.get(key);
 if(!group){
  const reservedId=galleryRetryManagerGroupIds.get(key);
  if(reservedId&&[...galleryRetryManagerTasks.values()].includes(reservedId))return {accepted:false,busy:true};
  pausedGalleryRetryGroups.delete(key);galleryRetryManagerGroupIds.delete(key);
  return {accepted:false};
 }
 if([...galleryRetryManagerTasks.values()].includes(group.taskId))return {accepted:false,busy:true};
 if(group.closing===true)return {accepted:false,closing:true};
 group.closing=true;
 if(galleryRetryManagerGroupIds.get(key)===group.taskId)galleryRetryManagerGroupIds.delete(key);
 pausedGalleryRetryGroups.delete(key);
 const result=globalSearchManager.closeTaskGroup(group.taskId,group.generation);
 const finalize=()=>{if(galleryRetryManagerGroups.get(key)===group){galleryRetryManagerGroups.delete(key);if(galleryRetryManagerGroupIds.get(key)===group.taskId)galleryRetryManagerGroupIds.delete(key);pausedGalleryRetryGroups.delete(key);}};
 if(result.taskPromise)void result.taskPromise.then(finalize,error=>{if(typeof console!=="undefined")console.warn?.("图库重试任务组关闭未确认",error);finalize();});
 return result;
}

// Service-worker-owned history survives popup closure after the gallery opens.
let searchHistoryQueue = Promise.resolve();
async function createHistoryThumbnail(value) {
  if (!/^data:image\//i.test(String(value || ""))) return "";
  let bitmap;
  try {
    const blob = await (await fetch(value)).blob();
    bitmap = await createImageBitmap(blob);
    const canvas = new OffscreenCanvas(160, 120), ctx = canvas.getContext("2d");
    const scale = Math.min(160 / bitmap.width,120 / bitmap.height);
    ctx.fillStyle="#f4f4f4"; ctx.fillRect(0,0,160,120);
    ctx.drawImage(bitmap,(160-bitmap.width*scale)/2,(120-bitmap.height*scale)/2,bitmap.width*scale,bitmap.height*scale);
    return await blobToDataUrl(await canvas.convertToBlob({type:"image/jpeg",quality:0.7}));
  } catch(error) { console.warn("搜索历史缩略图生成失败",error); return ""; }
  finally { try { bitmap?.close(); } catch{} }
}
function normalizeBookmarkHistoryTargets(taskId,rows,query=null){
 if(!Array.isArray(rows)||!rows.length||rows.length>30)throw Error('BOOKMARK_HISTORY_TARGETS_INVALID');
 const seen=new Set();return Array.from(rows,row=>{
  if(!row||typeof row.id!=='string'||!row.id||row.id.length>512||row.id!==row.id.trim()||/[\x00-\x1f\x7f]/.test(row.id)||seen.has(row.id))throw Error('BOOKMARK_HISTORY_TARGET_ID_INVALID');seen.add(row.id);
  const targetRunId=JingSouIdentity.bookmarkTargetRunId(taskId,row.id);if(row.targetRunId!==targetRunId)throw Error('BOOKMARK_HISTORY_TARGET_RUN_ID_MISMATCH');
  if(typeof row.url!=='string'||!row.url)throw Error('BOOKMARK_HISTORY_URL_INVALID');
  let url;try{url=new URL(row.url);}catch{throw Error('BOOKMARK_HISTORY_URL_INVALID');}
  const host=url.hostname.toLowerCase().replace(/\.+$/,'');
  if(!['https:','http:'].includes(url.protocol)||url.username||url.password||!host||host==='localhost'||host.endsWith('.localhost')||host.endsWith('.local')||host.endsWith('.lan')||host.endsWith('.home.arpa')||host.endsWith('.internal')||host.endsWith('.test')||host.endsWith('.invalid')||/^\d+(?:\.\d+){3}$/.test(host)||host.includes(':'))throw Error('BOOKMARK_HISTORY_URL_INVALID');
  if(!['native','google-site'].includes(row.searchMode))throw Error('BOOKMARK_HISTORY_MODE_INVALID');
  if(row.sourceOrigin!==undefined&&(row.searchMode!=='google-site'||!ResourceBookmarkDispatch.validPreviewOrigin(row.sourceOrigin,row.url,query)))throw Error('BOOKMARK_HISTORY_SOURCE_ORIGIN_INVALID');
  return {bookmarkId:row.id,targetRunId,title:String(row.title||row.id).replace(/[\x00-\x1f\x7f]/g,' ').slice(0,180),host,searchMode:row.searchMode,status:'queued',errorCode:'',...(row.sourceOrigin?{sourceOrigin:row.sourceOrigin}:{})};
 });
}
async function saveSearchHistory(taskId,engines,value,type,options={}) {
  if (!taskId) return false;
  const {historyEnabled}=await chrome.storage.local.get("historyEnabled");
  if (historyEnabled===false) return false;
  const bookmarkSearch=options.bookmarkSearch===true,reportAdmission=bookmarkSearch&&options.reportAdmissionFailure===true,bookmarkTargets=bookmarkSearch?normalizeBookmarkHistoryTargets(taskId,options.bookmarkTargets,value):[];
  const hasKeywordReference=type==="keyword"&&Boolean(options.sourceImage);
  const imageSearch=type==="reverse"||type==="image";
  const thumbnail=hasKeywordReference?await createHistoryThumbnail(options.sourceImage):
    imageSearch?await createHistoryThumbnail(value):"";
  const record={id:taskId,taskId,searchTaskId:JingSouIdentity.searchTaskId(taskId),createdAt:Date.now(),
    type:hasKeywordReference?"keyword-image":imageSearch?"reverse":"keyword",
    thumbnail,value:String(value).startsWith("data:")?"本地图片":String(value||"").slice(0,bookmarkSearch?512:240),
    engines:(engines||[]).map(engine=>engine.id).filter(Boolean),
    engineRuns:(engines||[]).filter(engine=>engine?.id).map(engine=>({engineId:engine.id,engineRunId:JingSouIdentity.engineRunId(taskId,engine.id)})),
    status:"started",count:0,openedCount:0,batch:Boolean(options.batch),itemCount:bookmarkSearch?bookmarkTargets.length:Number(options.itemCount)||1,bookmarkSearch,bookmarkTargets,...(options.batch===true&&Number.isSafeInteger(options.batchCreatedAt)&&options.batchCreatedAt>0?{batchCreatedAt:options.batchCreatedAt}:{})};
  return mutateSearchHistory(async()=>{
    const {searchHistory}=await chrome.storage.local.get("searchHistory");
    if(reportAdmission){
      if((await chrome.storage.local.get('historyEnabled')).historyEnabled===false)throw Error('BOOKMARK_HISTORY_DISABLED_DURING_ADMISSION');
      if(searchHistory!==undefined&&!Array.isArray(searchHistory))throw Error('BOOKMARK_HISTORY_STORAGE_INVALID');
      if(Array.isArray(searchHistory)&&searchHistory.some(item=>item?.id===taskId||item?.taskId===taskId||item?.searchTaskId===taskId))throw Error('BOOKMARK_HISTORY_CREATE_CONFLICT');
    }
    const current=Array.isArray(searchHistory)?searchHistory:[];
    if(options.batch===true&&current.some(item=>item?.id===taskId||item?.taskId===taskId))throw Error("BATCH_HISTORY_CREATE_CONFLICT");
    if(current.some(item=>item?.id===taskId||item?.taskId===taskId))return false;
    if(current.some(item=>item?.searchTaskId===taskId)){if(options.batch===true)throw Error('BATCH_HISTORY_CREATE_CONFLICT');return false;}
    const next=[record,...current].slice(0,30);
    try{await chrome.storage.local.set({searchHistory:next});}catch(e){if(reportAdmission)throw Error('BOOKMARK_HISTORY_WRITE_FAILED');throw e;}
    let verify;try{verify=await chrome.storage.local.get('searchHistory');}catch(e){if(reportAdmission)throw Error('BOOKMARK_HISTORY_READBACK_FAILED');throw e;}
    const canonical=value=>JSON.stringify(value,(_key,v)=>v&&typeof v==="object"&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(key=>[key,v[key]])):v);
    if(!Array.isArray(verify?.searchHistory)||((options.batch===true||bookmarkSearch)?canonical(verify.searchHistory)!==canonical(next):JSON.stringify(verify.searchHistory)!==JSON.stringify(next))){if(options.batch===true)throw Error("BATCH_HISTORY_CREATE_NOT_CONFIRMED");if(reportAdmission)throw Error("BOOKMARK_HISTORY_CREATE_NOT_CONFIRMED");return false;}
    return true;
  });
}
function mutateSearchHistory(action) {
  searchHistoryQueue=searchHistoryQueue.catch(()=>{}).then(action);
  return searchHistoryQueue;
}
async function updateBookmarkSearchHistory(taskId,status,rows){
 if(!/^[a-zA-Z0-9:_-]{20,90}$/.test((typeof taskId==='string'?taskId:''))||!['completed','partial','opened','cancelled','failed'].includes(status)||!Array.isArray(rows)||!rows.length||rows.length>30)return false;
 const seen=new Set();
 for(const row of rows){
  if(!row||typeof row.id!=='string'||!row.id||row.id.length>512||row.id!==row.id.trim()||/[\x00-\x1f\x7f]/.test(row.id)||seen.has(row.id)||row.targetRunId!==JingSouIdentity.bookmarkTargetRunId(taskId,row.id)||
     !['native','google-site'].includes(row.searchMode)||
     row.searchMode==='native'&&row.status==='opened'||row.searchMode==='google-site'&&row.status==='completed'||
     !['completed','opened','failed','stale'].includes(row.status)||!['','TARGET_FAILED','PLAN_STALE'].includes(row.errorCode||'')||
     row.status==='failed'&&(row.errorCode||'')!=='TARGET_FAILED'||row.status==='stale'&&(row.errorCode||'')!=='PLAN_STALE'||
     ['completed','opened'].includes(row.status)&&(row.errorCode||'')!=='')return false;
  seen.add(row.id);
 }
 const stale=rows.some(row=>row.status==='stale'),failed=rows.some(row=>row.status==='failed'),
  completed=rows.some(row=>row.status==='completed'),opened=rows.some(row=>row.status==='opened');
 const expectedStatus=stale?'cancelled':failed?(completed||opened?'partial':'failed'):opened?(completed?'partial':'opened'):'completed';
 if(status!==expectedStatus)return false;
 return mutateSearchHistory(async()=>{
  if((await chrome.storage.local.get('historyEnabled')).historyEnabled===false)return false;
  const {searchHistory}=await chrome.storage.local.get('searchHistory'),current=Array.isArray(searchHistory)?searchHistory:[];
  const matches=current.filter(item=>item?.id===taskId||item?.taskId===taskId||item?.searchTaskId===taskId);
  if(matches.length!==1||matches[0].bookmarkSearch!==true)return false;
  const index=current.indexOf(matches[0]);
  const record=current[index],knownTargets=Array.isArray(record.bookmarkTargets)?record.bookmarkTargets:[];
  const knownIds=new Set();
  if(!knownTargets.length||knownTargets.length>30||!Array.from(knownTargets).every(old=>{
   try{if(!old||knownIds.has(old.bookmarkId)||old.targetRunId!==JingSouIdentity.bookmarkTargetRunId(taskId,old.bookmarkId))return false;
    knownIds.add(old.bookmarkId);return true;}catch{return false;}
  }))return false;
  if(record.id!==taskId||record.taskId!==taskId||record.searchTaskId!==taskId)return false;
  const knownById=new Map(knownTargets.map(old=>[old?.bookmarkId,old]));
  if(rows.length!==knownTargets.length||rows.some(row=>{const old=knownById.get(row.id);return !old||old.targetRunId!==row.targetRunId||old.searchMode!==row.searchMode;}))return false;
  const byId=new Map(rows.map(row=>[row.id,row]));
  const targets=knownTargets.map(old=>{const row=byId.get(old.bookmarkId);return {...old,status:row.status,errorCode:row.errorCode||''};});
  const sameTargets=knownTargets.every(old=>{const next=byId.get(old.bookmarkId);return old.status===next.status&&(old.errorCode||'')===(next.errorCode||'');});
  if(record.status!=='started'&&!sameTargets)return false;
  const count=targets.filter(x=>x.status==='completed').length,openedCount=targets.filter(x=>x.status==='opened').length;
  if(record.status!=='started'&&record.status===status&&record.count===count&&record.openedCount===openedCount&&
     Number.isSafeInteger(record.completedAt)&&record.completedAt>0)return true;
  // Same target outcomes with stale summary fields are a repairable replay, not a conflicting receipt.
  const updated={...record,status,count,openedCount,completedAt:Number.isSafeInteger(record.completedAt)&&record.completedAt>0?record.completedAt:Date.now(),bookmarkTargets:targets};
  const next=[...current];next[index]=updated;if((await chrome.storage.local.get('historyEnabled')).historyEnabled===false)return false;await chrome.storage.local.set({searchHistory:next});
  const verify=await chrome.storage.local.get('searchHistory');
  const canonical=value=>JSON.stringify(value,(_key,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(key=>[key,v[key]])):v);
  if(!Array.isArray(verify.searchHistory)||canonical(verify.searchHistory)!==canonical(next))return false;
  return true;
 });
}


// Explicit single-target retry has a separate compare-and-swap contract.
 // The ordinary initial-history terminal receipt remains immutable.
function planBookmarkTargetRetry(record,taskId,target,outcome,items,now){
 if(!record||record.bookmarkSearch!==true||record.id!==taskId||record.taskId!==taskId||record.searchTaskId!==taskId||!Array.isArray(record.bookmarkTargets)||!record.bookmarkTargets.length||record.bookmarkTargets.length>30||!Number.isSafeInteger(record.completedAt)||record.completedAt<1||!["completed","partial","opened","cancelled","failed"].includes(record.status))throw Error("BOOKMARK_RETRY_HISTORY_CHANGED");
 const [identity]=normalizeBookmarkHistoryTargets(taskId,[target],record.value);
 const matches=record.bookmarkTargets.filter(t=>t.bookmarkId===identity.bookmarkId);
 if(matches.length!==1)throw Error("BOOKMARK_RETRY_TARGET_CHANGED");
 const old=matches[0],google=identity.searchMode==="google-site";
 if(old.targetRunId!==identity.targetRunId||old.host!==identity.host||old.searchMode!==identity.searchMode||old.sourceOrigin!==identity.sourceOrigin||
   !["failed","stale",...(google?["opened"]:[])].includes(old.status)||
   outcome!==(google?"opened":"completed")||old.collectionStatus!==undefined||!Number.isSafeInteger(now)||now<1||
   !Array.isArray(items)||items.length>200||!google&&items.length)throw Error("BOOKMARK_RETRY_TARGET_CHANGED");
 const attempts=Number(old.retryCount)||0;if(!Number.isSafeInteger(attempts)||attempts<0||attempts>=20)throw Error("BOOKMARK_RETRY_LIMIT");
 const targets=record.bookmarkTargets.map(t=>t===old?{...old,status:outcome,errorCode:"",retryCount:attempts+1,lastRetryAt:now}:t);
 const count=targets.filter(t=>t.status==="completed").length,openedCount=targets.filter(t=>t.status==="opened").length,failed=targets.some(t=>t.status==="failed"),stale=targets.some(t=>t.status==="stale");
 const status=stale?"cancelled":failed?(count||openedCount?"partial":"failed"):openedCount?(count?"partial":"opened"):"completed";
 const next={...record,bookmarkTargets:targets,count,openedCount,status};
 if(google&&items.length&&["partial","opened"].includes(status)&&record.bookmarkPreviewRemoved!==true){
  const prior=record.bookmarkPreview?.targets||[];
  if(record.bookmarkPreview!==undefined&&JSON.stringify(ResourceBookmarkDispatch.previewSnapshot(record,prior))!==JSON.stringify(record.bookmarkPreview))throw Error("BOOKMARK_RETRY_PREVIEW_CHANGED");
  // Do not replace an archived preview or resurrect an explicitly deleted one.
  if(prior.some(t=>t.id===identity.bookmarkId))throw Error("BOOKMARK_RETRY_PREVIEW_ALREADY_SAVED");
  next.bookmarkPreview=ResourceBookmarkDispatch.previewSnapshot(next,[...prior,{id:identity.bookmarkId,targetRunId:identity.targetRunId,sourceOrigin:identity.sourceOrigin,items}]);
 }
 return next;
}
async function commitBookmarkTargetRetry(taskId,expected,target,outcome,items){
 return mutateSearchHistory(async()=>{
  const {searchHistory,historyEnabled}=await chrome.storage.local.get(["searchHistory","historyEnabled"]);
  if(historyEnabled===false||!Array.isArray(searchHistory))return false;
  const matches=searchHistory.filter(t=>t?.id===taskId||t?.taskId===taskId||t?.searchTaskId===taskId);
  const canonical=v=>JSON.stringify(v,(_k,x)=>x&&typeof x==="object"&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
  if(matches.length!==1||canonical(matches[0])!==canonical(expected))return false;
  const nextRecord=planBookmarkTargetRetry(matches[0],taskId,target,outcome,items,Date.now());
  const next=searchHistory.map(t=>t===matches[0]?nextRecord:t);
  await chrome.storage.local.set({searchHistory:next});
  return canonical((await chrome.storage.local.get("searchHistory")).searchHistory)===canonical(next);
 });
}

async function updateBookmarkSearchPreview(taskId,entries){
 return mutateSearchHistory(async()=>{
  const {searchHistory,historyEnabled}=await chrome.storage.local.get(['searchHistory','historyEnabled']);
  if(historyEnabled===false||!Array.isArray(searchHistory))return false;
  const matches=searchHistory.filter(item=>item?.id===taskId||item?.taskId===taskId||item?.searchTaskId===taskId);
  if(matches.length!==1||matches[0].id!==taskId||matches[0].taskId!==taskId||matches[0].searchTaskId!==taskId)return false;
  const canonical=value=>JSON.stringify(value,(_key,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(key=>[key,v[key]])):v);
  const record=matches[0];if(record.bookmarkPreviewRemoved===true)return false;let preview;
  try{preview=ResourceBookmarkDispatch.previewSnapshot(record,entries);}catch{return false;}
  if(record.bookmarkPreview!==undefined)return canonical(record.bookmarkPreview)===canonical(preview);
  const next=searchHistory.map(item=>item===record?{...record,bookmarkPreview:preview}:item);
  if((await chrome.storage.local.get('historyEnabled')).historyEnabled===false)return false;
  await chrome.storage.local.set({searchHistory:next});
  const verify=await chrome.storage.local.get('searchHistory');
  return Array.isArray(verify.searchHistory)&&canonical(verify.searchHistory)===canonical(next);
 });
}

async function updateBookmarkCollectionHistory(taskId,rows){
 if(!/^[a-zA-Z0-9:_-]{20,90}$/.test((typeof taskId==='string'?taskId:''))||!Array.isArray(rows)||!rows.length||rows.length>30)return false;
 const seen=new Set();
 for(const row of rows){
  if(!row||typeof row.id!=='string'||!row.id||row.id.length>512||row.id!==row.id.trim()||/[\x00-\x1f\x7f]/.test(row.id)||seen.has(row.id)||row.targetRunId!==JingSouIdentity.bookmarkTargetRunId(taskId,row.id)||
     !['collected','empty','failed'].includes(row.collectionStatus)||!Number.isSafeInteger(row.itemCount)||row.itemCount<0||row.itemCount>200||
     row.collectionStatus==='collected'&&row.itemCount<1||row.collectionStatus!=='collected'&&row.itemCount!==0)return false;
  seen.add(row.id);
 }
 return mutateSearchHistory(async()=>{
  if((await chrome.storage.local.get('historyEnabled')).historyEnabled===false)return false;
  const {searchHistory}=await chrome.storage.local.get('searchHistory'),current=Array.isArray(searchHistory)?searchHistory:[];
  const matches=current.filter(item=>item?.id===taskId||item?.taskId===taskId||item?.searchTaskId===taskId);
  if(matches.length!==1||matches[0].bookmarkSearch!==true)return false;
  const index=current.indexOf(matches[0]);
  const record=current[index],knownTargets=Array.isArray(record.bookmarkTargets)?record.bookmarkTargets:[];
  const knownIds=new Set();
  if(!knownTargets.length||knownTargets.length>30||!Array.from(knownTargets).every(old=>{
   try{if(!old||knownIds.has(old.bookmarkId)||old.targetRunId!==JingSouIdentity.bookmarkTargetRunId(taskId,old.bookmarkId))return false;
    knownIds.add(old.bookmarkId);return true;}catch{return false;}
  }))return false;
  if(record.id!==taskId||record.taskId!==taskId||record.searchTaskId!==taskId||!['completed','partial','cancelled'].includes(record.status)||
     rows.some(row=>!knownTargets.some(old=>old?.bookmarkId===row.id&&old?.targetRunId===row.targetRunId&&old?.status==='completed'&&old?.searchMode==='native')))return false;
  // Collection state is monotonic, but a failed attempt is retryable:
  // pending -> failed -> collected|empty. Success/empty are terminal.
  // A late failure can never downgrade a previously committed success.
  for(const row of rows){
   const old=knownTargets.find(item=>item?.bookmarkId===row.id&&item?.targetRunId===row.targetRunId);
   const terminal=['collected','empty'].includes(old.collectionStatus);
   if(terminal&&(old.collectionStatus!==row.collectionStatus||old.collectedCount!==row.itemCount))return false;
   if(old.collectionStatus==='failed'&&row.collectionStatus==='failed'&&Number(old.collectedCount||0)!==row.itemCount)return false;
  }
  const pending=rows.filter(row=>{
   const old=knownTargets.find(item=>item?.bookmarkId===row.id&&item?.targetRunId===row.targetRunId);
   if(['collected','empty'].includes(old.collectionStatus))return false;
   if(old.collectionStatus==='failed'&&row.collectionStatus==='failed'&&Number(old.collectedCount||0)===row.itemCount)return false;
   return true;
  });
  const now=Date.now(),targets=knownTargets.map(old=>{
   const row=pending.find(item=>item.id===old.bookmarkId);
   if(!row||row.targetRunId!==old.targetRunId)return old;
   return {...old,collectionStatus:row.collectionStatus,collectedCount:row.itemCount,collectionUpdatedAt:now};
  });
  const attempted=targets.filter(x=>['collected','empty','failed'].includes(x.collectionStatus));
  const succeeded=attempted.filter(x=>x.collectionStatus==='collected');
  const failed=attempted.filter(x=>x.collectionStatus==='failed');
  const empty=attempted.filter(x=>x.collectionStatus==='empty');
  const collectionStatus=!attempted.length?'not-started':attempted.length<targets.length?'partial':failed.length?(succeeded.length||empty.length?'partial':'failed'):empty.length?(empty.length===attempted.length?'empty':'partial'):'collected';
  const collectedCount=succeeded.reduce((n,x)=>n+(x.collectedCount||0),0);
  const summaryMatches=record.collectionStatus===collectionStatus&&record.collectedCount===collectedCount&&
   record.collectionSucceededTargets===succeeded.length&&record.collectionFailedTargets===failed.length&&
   record.collectionAttemptedTargets===attempted.length&&Number.isSafeInteger(record.collectionCompletedAt)&&record.collectionCompletedAt>0;
  if(!pending.length&&summaryMatches)return true;
  const updated={...record,collectionStatus,collectedCount,
   collectionSucceededTargets:succeeded.length,collectionFailedTargets:failed.length,
   collectionAttemptedTargets:attempted.length,collectionCompletedAt:now,bookmarkTargets:targets};
  const next=[...current];next[index]=updated;
  if((await chrome.storage.local.get('historyEnabled')).historyEnabled===false)return false;
  await chrome.storage.local.set({searchHistory:next});
  const verify=await chrome.storage.local.get('searchHistory');
  const canonical=value=>JSON.stringify(value,(_key,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(key=>[key,v[key]])):v);
  if(!Array.isArray(verify.searchHistory)||canonical(verify.searchHistory)!==canonical(next))return false;
  return true;
 });
}
// Preview-only deletion shares the sole search history mutation queue.
// Retain the original search identity and native history; a tombstone
// prevents an already-dispatched late preview receipt resurrecting results.
function planPreviewRemoval(current,expected,validate){
 if(!Array.isArray(current)||!Array.isArray(expected)||!expected.length||expected.length>30)throw Error('定向历史删除范围无效');
 const canonical=value=>JSON.stringify(value,(_key,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
 const wanted=new Map();
 for(const snap of expected){
  const id=snap?.searchTaskId;
  if(typeof id!=='string'||!id||wanted.has(id)||JSON.stringify(snap).length>500000)throw Error('定向历史选择无效');
  wanted.set(id,snap);
 }
 for(const [id,snap] of wanted){
  const matches=current.filter(r=>r?.id===id||r?.taskId===id||r?.searchTaskId===id);
  if(matches.length!==1||matches[0].bookmarkPreviewRemoved===true||!matches[0].bookmarkPreview)throw Error('定向历史已变化，请刷新');
  const r=matches[0],actual=validate(r,r.bookmarkPreview.targets);
  if(canonical(actual)!==canonical(r.bookmarkPreview)||canonical(actual)!==canonical(snap))throw Error('定向历史内容已变化，请刷新');
 }
 return current.map(r=>{
  if(!wanted.has(r?.id))return r;
  const {bookmarkPreview,...rest}=r;
  return {...rest,bookmarkPreviewRemoved:true};
 });
}
function removeBookmarkPreviewHistory(expected){
 return mutateSearchHistory(async()=>{
  const current=(await chrome.storage.local.get('searchHistory')).searchHistory;
  const next=planPreviewRemoval(current,expected,ResourceBookmarkDispatch.previewSnapshot);
  await chrome.storage.local.set({searchHistory:next});
  const actual=(await chrome.storage.local.get('searchHistory')).searchHistory;
  if(JSON.stringify(actual)!==JSON.stringify(next))throw Error('定向历史删除未确认，请刷新核对');
  return expected.length;
 });
}

function removeSearchHistory(ids) {
  if(!Array.isArray(ids)||ids.length>1000||ids.some(id=>typeof id!=="string"||!id||id.length>180))
    throw Error("搜索历史选择无效");
  const selected=new Set(ids);
  return mutateSearchHistory(async()=>{
    const {searchHistory}=await chrome.storage.local.get("searchHistory");
    if(searchHistory!==undefined&&!Array.isArray(searchHistory))throw Error("搜索历史存储异常，未执行删除");
    const current=Array.isArray(searchHistory)?searchHistory:[];
    const remaining=current.filter(record=>!selected.has(String(record?.id||record?.taskId||"")));
    if(remaining.length!==current.length){
      await chrome.storage.local.set({searchHistory:remaining});
      const saved=(await chrome.storage.local.get("searchHistory")).searchHistory;
      const canonical=value=>JSON.stringify(value,(_key,v)=>v&&typeof v==="object"&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(key=>[key,v[key]])):v);
      if(!Array.isArray(saved)||canonical(saved)!==canonical(remaining))throw Error("搜索历史删除未确认，请刷新后核对");
    }
    return current.length-remaining.length;
  });
}

let diagnosticQueue = Promise.resolve();
// v1.20: bounded, locally stored phase trace. It records only task/engine IDs,
// stage, status, result counts and coarse failures; never any URLs or image bytes.
// Distinguish FIRST COLLECTED result from FIRST VISIBLE loaded preview.
// Browser signals only that an image entered the viewport and completed loading
// across two frames; this is NOT a precise compositor-paint timestamp.
let firstGalleryVisualQueue=Promise.resolve();
function recordGalleryFirstVisible(message){
  firstGalleryVisualQueue=firstGalleryVisualQueue.catch(()=>{}).then(async()=>{
    const taskId=String(message?.taskId||"");
    const engineId=String(message?.engineId||"");
    if(!/^[a-zA-Z0-9:_-]{4,80}$/.test(taskId)||
       !/^[a-zA-Z0-9_-]{2,80}$/.test(engineId))
      return {ok:false,error:"INVALID_VISUAL_METRIC_ID"};
    const task=await readGalleryTask(taskId);
    if(task?.taskId!==taskId||message.createdAt!==undefined&&message.createdAt!==Number(task.createdAt))return {ok:false,error:"VISUAL_METRIC_TASK_CHANGED"};
    const elapsed=Date.now()-Number(task.createdAt||0);
    // A reopened historical gallery must not be counted as a fresh search.
    if(elapsed<0||elapsed>300000)return {ok:false,error:"VISUAL_METRIC_TASK_TOO_OLD"};
    const saved=await chrome.storage.local.get("diagnosticTraceEvents");
    if((saved.diagnosticTraceEvents||[]).some(item=>item.taskId===taskId&&
         item.stage==="GALLERY_FIRST_VISIBLE_READY"))
       return {ok:true,duplicate:true};
    await recordBugTraceBatch([{taskId,engineId,
      stage:"GALLERY_FIRST_VISIBLE_READY",status:"searching",
      count:1,durationMs:elapsed}]);
    return {ok:true,firstVisibleReadyMs:elapsed,
      description:"可见图片加载就绪（非精确像素呈现时刻）"};
  });
  return firstGalleryVisualQueue;
}
let bugTraceQueue=Promise.resolve();
function safeRotationMetrics(raw){
  if(!raw||typeof raw!=="object")return null;
  const keys=["rotationAngle","originalWidth","originalHeight","rotatedWidth","rotatedHeight"];
  if(!keys.every(k=>typeof raw[k]==="number"&&Number.isFinite(raw[k])&&raw[k]>=0&&raw[k]<=70000000)||raw.rotationAngle>=360||keys.slice(1).some(k=>!raw[k]))return null;
  return Object.fromEntries(keys.map(k=>[k,raw[k]]));
}
function recordBugTraceBatch(entries,options={}) {
 const throwOnError=options?.throwOnError===true;
 const now=Date.now(),cutoff=now-30*24*60*60*1000;
 const safe=(Array.isArray(entries)?entries:[]).slice(0,150).map(entry=>{
   const {collectorTabId,...clean}=entry;
   return JingSouBugChain.normalizeEvent({...collectorTraceContext(collectorTabId,entry.taskId,entry.engineId),...clean,createdAt:entry.createdAt||now});
 }).filter(entry=>entry.taskId&&entry.engineId);
 if(!safe.length)return bugTraceQueue;
 bugTraceQueue=bugTraceQueue.catch(()=>{}).then(async()=>{
   const {diagnosticTraceEvents}=await chrome.storage.local.get("diagnosticTraceEvents");
   const existing=Array.isArray(diagnosticTraceEvents)?diagnosticTraceEvents:[];
   await chrome.storage.local.set({diagnosticTraceEvents:[
     ...safe,...existing.filter(item=>Number(item?.createdAt)>=cutoff)
   ].slice(0,JingSouBugChain.LIMIT_EVENTS)});
 }).catch(error=>{
   console.warn("诊断阶段日志写入失败",error);
   if(throwOnError)throw error;
 });
 return bugTraceQueue;
}
const collectorGroups = new Map();
const collectorTabOwners=new Map(),collectorGroupTraceRefs=new Map();
async function traceCollectorTab(tabId,taskId,engineId){
 if(!Number.isInteger(tabId)||!taskId||!engineId)return false;
 if(collectorTabOwners.size>=1000)collectorTabOwners.delete(collectorTabOwners.keys().next().value);
 const owner={taskId,engineId,attemptRef:crypto.randomUUID(),tabRef:crypto.randomUUID()};
 collectorTabOwners.set(tabId,owner);
 const ownerChanged=async()=>{
  try{await recordBugTraceBatch([{...owner,stage:"COLLECTOR_TAB_OWNERSHIP_CHANGED",status:"searching",errorCode:"COLLECT_TAB_OWNER_CHANGED_DURING_TRACE"}]);}catch{}
  return false;
 };
 const groupUnavailable=async errorCode=>{
  if(collectorTabOwners.get(tabId)!==owner)return ownerChanged();
  collectorTabOwners.delete(tabId);
  try{await recordBugTraceBatch([{...owner,stage:"COLLECTOR_GROUP_UNAVAILABLE",status:"searching",errorCode}]);}catch{}
  return false;
 };
 let failureCode="COLLECTOR_TAB_BOUND_EVENT_WRITE_FAILED";
 try{
  // Tab/group identity is a prerequisite for later Document receipts. Do not
  // advance the owner when the durable trace write is rejected by Storage.
  await recordBugTraceBatch([{...owner,stage:"COLLECTOR_TAB_BOUND",status:"searching"}],{throwOnError:true});
  failureCode="COLLECTOR_TAB_READ_FAILED";
  const tab=await chrome.tabs.get(tabId);
  if(collectorTabOwners.get(tabId)!==owner)return ownerChanged();
  if(tab?.id!==tabId||!Number.isInteger(tab.windowId)||!Number.isInteger(tab.groupId)||tab.groupId<0)
   return groupUnavailable("COLLECTOR_TAB_PLACEMENT_UNAVAILABLE");
  failureCode="COLLECTOR_GROUP_READ_FAILED";
  const group=await chrome.tabGroups.get(tab.groupId);
  failureCode="COLLECTOR_TAB_RECHECK_FAILED";
  const after=await chrome.tabs.get(tabId);
  if(collectorTabOwners.get(tabId)!==owner)return ownerChanged();
  if(!group||!Number.isInteger(group.windowId)||group.windowId!==tab.windowId||
     after?.id!==tabId||after?.groupId!==tab.groupId||after?.windowId!==tab.windowId)
   return groupUnavailable("COLLECTOR_GROUP_PLACEMENT_CHANGED");
  const key=JSON.stringify([taskId,tab.windowId,tab.groupId]);
  if(!collectorGroupTraceRefs.has(key)){
   if(collectorGroupTraceRefs.size>=1000)collectorGroupTraceRefs.delete(collectorGroupTraceRefs.keys().next().value);
   collectorGroupTraceRefs.set(key,crypto.randomUUID());
  }
  const groupRef=collectorGroupTraceRefs.get(key);
  failureCode="COLLECTOR_GROUP_EVENT_WRITE_FAILED";
  await recordBugTraceBatch([{...owner,groupRef,stage:"COLLECTOR_GROUP_OBSERVED",status:"searching"}],{throwOnError:true});
  if(collectorTabOwners.get(tabId)!==owner)return ownerChanged();
  owner.groupRef=groupRef;
  return true;
 }catch(error){
  return groupUnavailable(failureCode);
 }
}
async function traceCollectorDocument(tabId,documentId){
 const owner=collectorTabOwners.get(tabId);
 if(!owner||typeof documentId!=="string"||!documentId)return false;
 // Serialize per-owner Document observations. A failed durable write must not
 // advance lastDocumentId/documentRef, otherwise the same Document is never retried.
 const previous=owner.documentTraceQueue||Promise.resolve();
 const operation=previous.catch(()=>{}).then(async()=>{
  if(collectorTabOwners.get(tabId)!==owner||owner.lastDocumentId===documentId)return false;
  const documentRef=crypto.randomUUID();
  try{
   await recordBugTraceBatch([{...owner,documentRef,stage:"COLLECTOR_DOCUMENT_BOUND",status:"searching"}],{throwOnError:true});
  }catch{return false;}
  if(collectorTabOwners.get(tabId)!==owner)return false;
  owner.lastDocumentId=documentId;
  owner.documentRef=documentRef;
  return true;
 });
 owner.documentTraceQueue=operation;
 return operation;
}
// Link only an explicitly named, currently owned tab. No guessing by engine
// or by latest event; snapshot aliases synchronously before any queued write.
function collectorTraceContext(tabId,taskId,engineId){
 if(!Number.isInteger(tabId))return {};
 const owner=collectorTabOwners.get(tabId);
 if(!owner||owner.taskId!==taskId||owner.engineId!==engineId)return {};
 return Object.fromEntries(["attemptRef","tabRef","groupRef","documentRef"].filter(k=>typeof owner[k]==="string").map(k=>[k,owner[k]]));
}
function traceCollectorClose(tabId){
 const owner=collectorTabOwners.get(tabId);if(!owner)return;
 void recordBugTraceBatch([{...owner,stage:"COLLECTOR_CLOSE_REQUESTED",status:"searching"}]);
}
function cancelGalleryRetryGroupsForTask(galleryTaskId,excludedTabId=null){
 if(typeof galleryTaskId!=="string"||!galleryTaskId)return {cancelled:false};
 if([...galleryTabs.entries()].some(([tabId,taskId])=>tabId!==excludedTabId&&taskId===galleryTaskId))return {cancelled:false,sharedTab:true};
 for(const [retryKey] of galleryRetryManagerTasks){try{const identity=JSON.parse(retryKey);if(identity[0]===galleryTaskId)cancelledGalleryRetryKeys.add(retryKey);}catch{}}
 for(const groupKey of [...pausedGalleryRetryGroups]){try{const identity=JSON.parse(groupKey);if(identity[0]===galleryTaskId)pausedGalleryRetryGroups.delete(groupKey);}catch{}}
 for(const [groupKey,group] of galleryRetryManagerGroups){try{const identity=JSON.parse(groupKey);if(identity[0]!==galleryTaskId||group.closing===true)continue;group.closing=true;if(galleryRetryManagerGroupIds.get(groupKey)===group.taskId)galleryRetryManagerGroupIds.delete(groupKey);pausedGalleryRetryGroups.delete(groupKey);globalSearchManager.cancel(group.taskId,group.generation);const closing=globalSearchManager.closeTaskGroup(group.taskId,group.generation);const finalize=()=>{if(galleryRetryManagerGroups.get(groupKey)===group){galleryRetryManagerGroups.delete(groupKey);if(galleryRetryManagerGroupIds.get(groupKey)===group.taskId)galleryRetryManagerGroupIds.delete(groupKey);pausedGalleryRetryGroups.delete(groupKey);}};if(closing.taskPromise)void closing.taskPromise.then(finalize,error=>{if(typeof console!=="undefined")console.warn?.("图库标签关闭后的重试任务组清理未确认",error);finalize();});}catch{}}
 return {cancelled:true};
}
if(chrome.tabs?.onRemoved)chrome.tabs.onRemoved.addListener(tabId=>{
 const owner=collectorTabOwners.get(tabId);
 if(owner){collectorTabOwners.delete(tabId);void recordBugTraceBatch([{...owner,stage:"COLLECTOR_TAB_REMOVED",status:"searching"}]);}
 const galleryTaskId=galleryTabs.get(tabId);
 if(typeof galleryTaskId==="string")cancelGalleryRetryGroupsForTask(galleryTaskId,tabId);
});
const collectorGroupQueue = new Map();
const collectorWindows = new Map();

function queueCollectorGroup(tabId, groupKey, title) {
  if (!groupKey) return Promise.resolve();
  return withCollectorGroup(groupKey,()=>addToCollectorGroup(tabId,groupKey,title));
}

function withCollectorGroup(groupKey,action){
  const previous = collectorGroupQueue.get(groupKey) || Promise.resolve();
  const next = previous.catch(() => {}).then(action);
  collectorGroupQueue.set(groupKey, next);
  return next.finally(() => {
    if (collectorGroupQueue.get(groupKey) === next) collectorGroupQueue.delete(groupKey);
  });
}

async function addToCollectorGroup(tabId, groupKey, title) {
  if (!groupKey) return;
  let groupId = collectorGroups.get(groupKey);
  if (groupId !== undefined && !(await chrome.tabGroups.get(groupId).catch(() => null))) {
    collectorGroups.delete(groupKey);
    groupId = undefined;
  }
  if (groupId === undefined) {
    groupId = await chrome.tabs.group({ tabIds: tabId });
    collectorGroups.set(groupKey, groupId);
    await chrome.tabGroups.update(groupId, { title, color: "blue", collapsed: false });
    return;
  }
  await chrome.tabs.group({ tabIds: tabId, groupId });
  // Keep collector tabs uncollapsed until their page upload and parsing complete.
}

async function createCollectorTab(url, groupKey = "", groupTitle = "镜搜搜索") {
  // Proven v1.19.2 path: active:false tabs keep Chrome's normal page
  // lifecycle and are removed after parsing. Popup/minimized windows caused
  // the upload pages to be throttled and produced an empty gallery.
  const windowId = collectorWindows.get(groupKey);
  const tab = await chrome.tabs.create({ url, active: false, ...(Number.isInteger(windowId) ? {windowId} : {}) });
  if (!tab?.id) throw new Error("未能创建后台搜索任务标签页");
  await queueCollectorGroup(tab.id, groupKey, groupTitle).catch((error) => console.warn("无法加入镜搜标签群组", error));
  return { tab, isolated: false, grouped: Boolean(groupKey) };
}

async function releaseCollectorTab(_isolated) {}

function uploadHome(engine) {
  // Match the user-verified v1.19.2 entry points. These home pages expose
  // the visual-search controls that lead to the actual result routes.
  if (engine.id.startsWith("google-lens")) {
    const regionalHome=JingSouGoogleRegionPolicy.home(engine);
    if(!regionalHome)throw Error("GOOGLE_REGION_HOME_UNRESOLVED");
    return regionalHome;
  }
  // Turkish Yandex's ordinary /gorsel/ homepage may expose only text image
  // search. Its public CBIR entry displays the explicit "Görsel yükle"
  // button; use that landing route for LOCAL uploads only.
  if (engine.id==="yandex-tr") return "https://www.yandex.com.tr/gorsel/search?rpt=imageview";
  if (engine.id.startsWith("yandex")) return engine.home || new URL(engine.template || "https://yandex.com/images/").origin + "/images/";
  if (/^bing-visual(?:-(?:us|uk|de|fr|jp|ca|au|hk))?$/.test(engine.id)) return engine.home || "https://www.bing.com/images";
  return engine.home || String(engine.template || "").split("?")[0];
}

function shouldAutoUploadLocalImage(engine,value) {
  if(engine?.category!=="reverse"||!String(value).startsWith("data:image/"))return false;
  try{
    const capability=JingSouEngineCapabilities.describe(engine);
    const preflight=JingSouEngineCapabilities.preflight(engine,value);
    return capability.kind==="reverse"&&preflight?.ok===true;
  }catch{return false;}
}

function asLocalUploadEngine(engine, value) {
  return String(value).startsWith("data:image/") && engine.category === "reverse" && (engine.mode === "url"||engine.id==="yandex-tr"||engine.id.startsWith("google-lens"))
    ? { ...engine, mode: "assist", home: uploadHome(engine) }
    : engine;
}

// Gallery re-search: remote source URLs are not file uploads. Convert the
// selected existing image to bytes only after the gallery has asked for the
// image host permission from a user click. Fail clearly on blocked hotlinks.
async function prepareSelectedImageForUpload(rawUrl,{referencePreview=false}={}){
  return JingSouSelectedImageUpload.prepare(rawUrl,{
    permissionContains:origins=>chrome.permissions.contains({origins}),
    // Keyword references may reuse browser-cached preview bytes; normal reverse uploads retain no-store.
    fetch:(url,options)=>fetch(url,referencePreview?{...options,cache:"force-cache"}:options),
    createImageBitmap:typeof createImageBitmap==="function"?createImageBitmap:undefined,
    OffscreenCanvas:globalThis.OffscreenCanvas,
    toDataUrl:blobToDataUrl
  });
}
// Some visual-search forms defer their camera/upload input until the tab is
// foregrounded. During LOCAL upload only, focus this exact tab and restore the
// user's original gallery if it is still safe to do so. Never steal focus
// from a tab the user has chosen while the upload was running.
async function withUploadTabFocus(tabId,galleryTabId,action){
  const tab=await chrome.tabs.get(tabId).catch(()=>null);
  const gallery=await chrome.tabs.get(galleryTabId).catch(()=>null);
  let focused=false;
  if(tab?.id&&gallery?.id&&tab.windowId===gallery.windowId){
    const [active]=await chrome.tabs.query({active:true,windowId:tab.windowId});
    if(active?.id===gallery.id){
      await chrome.tabs.update(tab.id,{active:true});
      focused=true;
      await new Promise(resolve=>setTimeout(resolve,320));
    }
  }
  try{return await action();}
  finally{
    if(focused){
      const [active]=await chrome.tabs.query({active:true,windowId:tab.windowId}).catch(()=>[]);
      if(active?.id===tabId){
        const exists=await chrome.tabs.get(galleryTabId).catch(()=>null);
        if(exists)await chrome.tabs.update(galleryTabId,{active:true}).catch(()=>{});
      }
    }
  }
}
let uploadHandoffQueue = Promise.resolve();
const directUploadQueues=Array.from({length:3},()=>Promise.resolve());
const uploadTabQueues=new Map();
let directUploadCursor=0;
// Only a proven, document-bound input may run without the foreground lock.
// Every upload still has a per-tab exclusion fence across tasks.
function queueSearchUpload(upload,tabId=null,direct=false,{isCurrent=()=>true,timeoutMs=90000}={}) {
  // Expire only WAITING work. The internal lane/tab fence remains held
  // until the prior action really settles; never release an active upload
  // using Promise.race and accidentally permit two file writes in one tab.
  const expires=Date.now()+timeoutMs;
  let admitted=false,expired=false,timer=null;
  const timeoutError=()=>Error("UPLOAD_QUEUE_TIMEOUT: 等待上传通道超时，未交接文件");
  const guarded=async()=>{
    if(expired||Date.now()>=expires)throw timeoutError();
    if(!await isCurrent())throw Error("TASK_CHANGED: 排队上传已取消");
    if(expired||Date.now()>=expires)throw timeoutError();
    admitted=true;
    if(timer!==null)clearTimeout(timer);
    return upload();
  };
  const run=()=>{
    if(direct){
      const index=directUploadCursor++%directUploadQueues.length;
      const next=directUploadQueues[index].catch(()=>{}).then(guarded);
      directUploadQueues[index]=next;return next;
    }
    const next=uploadHandoffQueue.catch(()=>{}).then(guarded);
    uploadHandoffQueue=next;return next;
  };
  let next;
  if(!Number.isInteger(tabId))next=run();
  else{
    next=(uploadTabQueues.get(tabId)||Promise.resolve()).catch(()=>{}).then(run);
    uploadTabQueues.set(tabId,next);
    const clear=()=>{if(uploadTabQueues.get(tabId)===next)uploadTabQueues.delete(tabId);};
    next.then(clear,clear);
  }
  return new Promise((resolve,reject)=>{
    // Some isolated contract fixtures intentionally omit browser timers.
    // The deadline check at admission still prevents a stale write.
    if(typeof setTimeout==="function")timer=setTimeout(()=>{
      if(!admitted){expired=true;reject(timeoutError());}
    },timeoutMs);
    const done=()=>{if(timer!==null)clearTimeout(timer);};
    next.then(value=>{done();resolve(value);},error=>{done();reject(error);});
  });
}

async function uploadSearchImage(tabId, engine, value, taskId="",isCurrent=()=>true,blankReloaded=false,lockedEntry="",expectedDocumentId=null,directSelector=null) {
  const handoffStartedAt=Date.now();
  if(!await isCurrent())throw Error("TASK_CHANGED: 上传任务已取消");
  const tab = await requireCollectorTab(tabId);
  if(lockedEntry&&tab.url!==lockedEntry)throw Error("UPLOAD_TARGET_CHANGED");
  const current = new URL(tab.url);
  if(engine.id==="yandex-tr"&&isYandexTrRemoteImageResultRoute(engine,current.href))throw Error("UPLOAD_TARGET_IS_RESULT_PAGE");
  const expected = new URL(uploadHome(engine));
  const googleRegional=engine.category==="reverse"&&/^google-lens(?:-(?:hk|jp|uk|de|fr|ca|au))?$/.test(engine.id);
  if((googleRegional||/^pinterest-lens(?:-(?:us|uk|de|fr|jp))?$/.test(engine.id)||engine.id==="yandex-kz"||engine.id==="yandex-kz-reverse-images"||engine.id==="yandex-tr")&&!allowedRegionalEntry(engine,current.href))throw Error("UPLOAD_TARGET_HOST_MISMATCH");
  const knownRedirect = /^bing-visual(?:-(?:us|uk|de|fr|jp|ca|au|hk))?$/.test(engine.id)&&allowedRegionalEntry(engine,current.href) || engine.id==="sogou-visual"&&["pic.sogou.com","image.sogou.com"].includes(current.hostname)||engine.id.startsWith("yandex") && isYandexSearchHost(current.hostname) ||
    /^pinterest-lens(?:-(?:us|uk|de|fr|jp))?$/.test(engine.id) && current.protocol==="https:" && allowedRegionalEntry(engine,current.href) ||
    engine.id === "lenso" && /^(?:www\.)?lenso\.ai$/.test(current.hostname) ||
    engine.id.startsWith("google-lens") && /^(?:lens\.google\.com|(?:www\.)?google\.(?:com|com\.hk|co\.jp|co\.uk|de|fr|ca|com\.au))$/.test(current.hostname);
  if (current.protocol !== "https:" || current.username || current.password || current.port || (current.origin !== expected.origin && !knownRedirect))
    throw Error("UPLOAD_TARGET_HOST_MISMATCH: 上传页已跳转至未确认网站，请检查登录或网络状态");
  // Bind the actual committed main document BEFORE asynchronous conversion or
  // adapter injection. A same-URL reload is not the same upload target.
  const entryUrl=current.href;
  const bound=directSelector?(isYandexKzUploadRoute(engine,entryUrl)?await probeYandexKzDocument(tabId,entryUrl,engine,isCurrent,expectedDocumentId):await probeDirectUploadControl(tabId,entryUrl,engine,isCurrent,expectedDocumentId)):await ResourceCollector.executeBound(chrome,tabId,entryUrl,()=>location.href,[],{documentId:expectedDocumentId});
  if(!bound?.documentId||(!directSelector&&bound.result!==entryUrl)||(directSelector&&bound.selector!==directSelector))throw Error("UPLOAD_TARGET_CHANGED");
  const documentId=bound.documentId;
  if(typeof traceCollectorDocument==="function")await traceCollectorDocument(tabId,documentId);
  if (engine.id === "3d66-image" && !/^data:image\/(?:png|jpeg);/i.test(value)) {
    await ensureOffscreenDocument();
    const converted = await chrome.runtime.sendMessage({target:"offscreen",type:"convertImage",url:value,format:"png"});
    if (!converted?.ok || !converted.dataUrl) throw Error("3D 溜溜只支持 JPG 和 PNG，图片转换失败");
    value = converted.dataUrl;
  }
  if (engine.id === "jjkjnet-visual" && /\/(?:home\/user\/)?login(?:[./]|$)/i.test(current.pathname))
    throw Error("集简搜图需要登录，请在已打开的集简标签页登录后重试");
  // All in-memory uploads, including 3D66, let the scoped runtime own
  // the single entry action; never click an unrecorded legacy picker first.
  await assertUploadTarget(tabId,entryUrl,isCurrent);
  try{await injectUploadAdapter(tabId,entryUrl,isCurrent,documentId);}catch(error){
    if(/TASK_CHANGED|UPLOAD_TARGET_CHANGED/.test(String(error?.message||error)))throw error;
    if(taskId)void recordBugTraceBatch([{taskId,engineId:engine.id,collectorTabId:tabId,stage:"UPLOAD_INJECTION",status:"failed",errorCode:"UPLOAD_SCRIPT_INJECTION_FAILED"}]);
    throw Error("UPLOAD_SCRIPT_INJECTION_FAILED: 无法注入搜索上传适配器");
  }
  await assertUploadTarget(tabId,entryUrl,isCurrent);
  try {
    const rows = await chrome.scripting.executeScript({
      target: {tabId,documentIds:[documentId]}, args: [{engineId: engine.id, origin: current.origin, entryUrl, dataUrl: value,directSelector}],
      func: async pending=>{
        const runtime=globalThis.JingSouUploadRuntime;
        try{
          const uploaded=await runtime.start(pending);
          return {uploaded,evidence:runtime.lastEvidence||null,metrics:runtime.metrics||{}};
        }catch(error){
          const runtimeError=String(error?.message||error)==="UPLOAD_TARGET_CHANGED"?"UPLOAD_TARGET_CHANGED":"UPLOAD_RUNTIME_EXCEPTION";
          return {uploaded:false,evidence:runtime?.lastEvidence||null,metrics:runtime?.metrics||{},runtimeError};
        }
      }
    });
    const receipt=Array.isArray(rows)&&rows.length===1?rows[0]:null;
    if(!receipt||receipt.frameId!==0||receipt.documentId!==documentId)throw Error("UPLOAD_HANDOFF_UNVERIFIED");
    const result=receipt.result;
    const uploaded=result?.uploaded===true;
    const rawEvidence=result?.evidence;
    // Exact document receipt above is the only source of formal evidence here.
    // A missing projection never creates an upload success or a retry grant.
    const handoffContract=rawEvidence&&typeof JingSouManualHandoff!=='undefined'?JingSouManualHandoff.uploadHandoffReceipt({mode:'FORMAL_EXECUTOR',engineId:engine.id,handoffId:crypto.randomUUID(),taskId,startedAt:handoffStartedAt,evidence:rawEvidence}):null;
    const evidence=handoffContract?{...rawEvidence,handoffContract}:rawEvidence;
    if(taskId&&evidence&&JingSouUploadConfirmation)
      void recordBugTraceBatch([{taskId,engineId:engine.id,collectorTabId:tabId,
        stage:evidence.phase==="FILE_SET"?"UPLOAD_FILE_INPUT_SET":
          evidence.phase==="FAILED"?"UPLOAD_FAILED":"UPLOAD_HANDOFF_UNVERIFIED",
        status:uploaded?"searching":"failed",
        count:0,durationMs:evidence.elapsedMs,
        errorCode:result?.runtimeError||evidence.errorCode||"",metrics:{...result?.metrics,handoffAttempted:evidence.handoffAttempted?1:0,fileInputAccepted:evidence.fileInputAccepted?1:0}}]);
    if(result?.runtimeError){const err=Error(result.runtimeError);err.evidence=evidence;throw err;}
    if(!uploaded){
      if(engine.id==="sogou-visual"&&!blankReloaded&&JingSouUploadConfirmation.noHandoffEvidence(evidence)&&
          ["pic.sogou.com","image.sogou.com"].includes(current.hostname)&&current.pathname==="/"){
        const context=await inspectPreHandoffRetry(tabId,tab.url,isCurrent);
        if(context.taskCurrent&&context.sameEntry&&!context.blocked){
          const alternate=current.hostname==="pic.sogou.com"?"https://image.sogou.com/":"https://pic.sogou.com/";
          await assertUploadTarget(tabId,tab.url,isCurrent);
          if(taskId)void recordBugTraceBatch([{taskId,engineId:engine.id,collectorTabId:tabId,stage:"UPLOAD_ALTERNATE_ENTRY",status:"searching"}]);
          await chrome.tabs.update(tabId,{url:alternate});
          await waitForTabReady(tabId,25000);
          const moved=await requireCollectorTab(tabId);
          if(moved.url!==alternate)throw Error("UPLOAD_CANCELLED: 备用入口发生未确认跳转");
          await assertUploadTarget(tabId,alternate,isCurrent);
          return uploadSearchImage(tabId,engine,value,taskId,isCurrent,true,alternate);
        }
      }
      // A blank Baidu entry may be a transient page-load failure. Refresh only
      // this verified page once, before any file handoff; never replay a POST.
      if(engine.id==="baidu"&&!blankReloaded&&evidence?.phase==="FAILED"&&
          evidence.errorCode==="UPLOAD_PAGE_BLANK"&&evidence.handoffAttempted===false&&
          Array.isArray(evidence.steps)&&evidence.steps.every(x=>x.stage==="FAILED")){
        await assertUploadTarget(tabId,tab.url,isCurrent);
        await chrome.tabs.reload(tabId);
        await waitForTabReady(tabId,25000);
        await assertUploadTarget(tabId,tab.url,isCurrent);
        return uploadSearchImage(tabId,engine,value,taskId,isCurrent,true,entryUrl);
      }
      // Once the write was attempted, the provider may already have consumed
      // the file even if the input was replaced/cleared by its event handler.
      // Preserve the one-shot fence and continue with read-only route observation;
      // never turn an uncertain handoff into an automatic upload retry.
      if(evidence?.handoffAttempted===true&&
          !["SITE_REJECTED_UPLOAD","PINTEREST_SITE_RESULT_ERROR","UPLOAD_PAGE_BLANK"].includes(evidence.errorCode))
        return {status:"unverified",evidence};
      const error=Error((["SITE_REJECTED_UPLOAD","PINTEREST_SITE_RESULT_ERROR","UPLOAD_PAGE_BLANK"].includes(evidence?.errorCode)?evidence.errorCode:evidence?.handoffAttempted?"UPLOAD_HANDOFF_UNVERIFIED":evidence?.errorCode||"UPLOAD_CONTROL_NOT_FOUND")+": 没有确认写入搜索专用文件控件");
      error.evidence=evidence;
      error.documentId=documentId;
      if(JingSouUploadConfirmation.noHandoffEvidence(evidence)){error.code="PRE_HANDOFF_CONTROL_NOT_FOUND";error.documentId=documentId;}
      throw error;
    }
    return {status:evidence?.phase==="FILE_SET"?"input-set":"unverified",evidence};
  } catch (error) {
    // Navigation after injection is ambiguous, not a confirmed write.
    if (!isTransientFrameRemoved(error)) {
      const code=JingSouUploadConfirmation.classify?.(error)||"UNKNOWN";
      if(taskId&&!error?.evidence?.failed)void recordBugTraceBatch([{taskId,engineId:engine.id,collectorTabId:tabId,stage:"UPLOAD_EXECUTION",status:"failed",errorCode:code==="UNKNOWN"?"UPLOAD_RUNTIME_EXCEPTION":code}]);
      throw error;
    }
    if(taskId)void recordBugTraceBatch([{taskId,engineId:engine.id,collectorTabId:tabId,stage:"UPLOAD_HANDOFF_UNVERIFIED",status:"searching",errorCode:"UPLOAD_HANDOFF_UNVERIFIED"}]);
    return {status:"unverified",evidence:null};
  }
}

// Route categories contain no URL, image, tokens, query strings or account data.
function classifyBingVisualRoute(value){
  try{
    const u=new URL(value);
    if(!/(^|\.)bing\.com$/i.test(u.hostname)||u.protocol!=="https:")return "BING_OTHER_HOST";
    const path=u.pathname.toLowerCase(),q=u.searchParams;
    if(path.includes("/images/searchbyimage"))return "BING_SEARCHBYIMAGE";
    if(path==="/images/search"&&(q.get("cbir")==="sbi"||q.get("iss")==="sbi"||q.has("insightsToken")||/^(SBIIRP|SBIRDI)$/i.test(q.get("FORM")||"")))return "BING_IMAGES_CBIR";
    if(path==="/search"&&(q.has("bcid")||/^(SBIIRP|SBIRDI)$/i.test(q.get("FORM")||"")))return "BING_VISUAL_SEARCH";
    if(path==="/images/search")return "BING_IMAGE_KEYWORDS";
    return "BING_UNKNOWN_ROUTE";
  }catch{return "BING_INVALID_ROUTE";}
}
function isYandexSearchHost(host) {
  return host === "ya.ru" || /^(?:www\.)?yandex\.(?:com|ru|com\.tr|kz|by|uz|az|ge|md|com\.am)$/.test(host);
}

function safeInitFailureCode(error){
 const knownCode=token=>{
  const value=String(token||"").toUpperCase();
  if(!/^[A-Z][A-Z0-9_]{2,60}$/.test(value))return "";
  return /^(?:UPLOAD_|TASK_|SEARCH_|RESULT_|NETWORK_|FETCH_|COLLECT_|PERMISSION_|ERR_|ENGINE_|ORIGINAL_|GALLERY_|TAB_)/.test(value)?value:"INIT_"+value;
 };
 const explicit=knownCode(error?.code);
 if(explicit)return explicit;
 const message=String(error?.message||"").trim().toUpperCase().replace(/^ERROR:\s*/,"");
 const leading=message.match(/^([A-Z][A-Z0-9_]{2,60})(?=$|[:\s])/);
 if(leading&&/^(?:UPLOAD_|TASK_|SEARCH_|RESULT_|NETWORK_|FETCH_|COLLECT_|PERMISSION_|ERR_|ENGINE_|ORIGINAL_|GALLERY_|TAB_)/.test(leading[1]))
  return leading[1];
 const name=String(error?.name||"").toUpperCase();
 if(name==="TYPEERROR")return "INIT_TYPE_ERROR";
 if(name==="NOTALLOWEDERROR")return "INIT_NOT_ALLOWED";
 if(name==="ABORTERROR")return "INIT_ABORTED";
 return "INIT_ERROR";
}
function recordEngineDiagnostic(entry) {
  // Timestamp the observation, not the eventual storage write. A blocked
  // diagnostic queue must not make an old attempt look newer than a retry.
  const observedAt=Date.now();
  const context=Number.isInteger(entry.collectorTabId)&&typeof collectorTraceContext==="function"?collectorTraceContext(entry.collectorTabId,entry.taskId,entry.engineId):{};
  diagnosticQueue = diagnosticQueue.then(async () => {
    const stored = await chrome.storage.local.get(["diagnosticLogs", "engineHealth"]);
    const logs = stored.diagnosticLogs || [];
    const safe = { id: crypto.randomUUID(), createdAt: observedAt, taskId: String(entry.taskId || "").slice(0, 80), engineId: String(entry.engineId || "").slice(0, 80), engineName: String(entry.engineName || "").slice(0, 120), stage: String(entry.stage || "search").slice(0, 80), status:entry.status==="success"&&Number(entry.count)>0?"success":
    entry.status==="partial"?"partial":
    entry.status==="no-results"||(entry.status==="success"&&!(Number(entry.count)>0))
      ?"no-results":"failed",durationMs: Math.max(0, Number(entry.durationMs) || 0), count: Math.max(0, Number(entry.count) || 0), error: String(entry.error || "").replace(/data:image\/[^;]+;base64,[A-Za-z0-9+/=]+/gi, "[image data removed]").replace(/https?:\/\/[^\s"\x27<>]+/gi, "[url removed]").slice(0, 500) };
    Object.assign(safe,context);
    safe.diagnosis = String(entry.diagnosis || "").replace(/[^A-Z0-9_]/g,"").slice(0,45);
    const allowedMismatchFields=new Set(["runtime-version","run-id","runtime-state","runtime-updated-at","manager-state","manager-identity","evidence-refs","attempt-history","result-evidence-refs"]);
    safe.mismatchFields=Array.isArray(entry.mismatchFields)
      ?[...new Set(entry.mismatchFields.filter(value=>typeof value==="string"&&allowedMismatchFields.has(value)))].slice(0,12):[];
    safe.hitPolicyVersion="actual-added-v1";
    // Browser/strategy are coarse labels only; never store user-agent, search words,
    // image URLs, account info, uploaded bytes or exact device identifiers.
    const ua=String(navigator?.userAgent||"");
    safe.browserFamily=/Edg\//.test(ua)?"Edge":/(Chrome|Chromium)\//.test(ua)?"Chrome":"unknown";
    safe.searchStrategy=["adaptive-direct","upload-serial","retry-memory-upload","upload-preparing","upload-direct-lane","upload-focus-lane"].includes(entry.searchStrategy)
      ?entry.searchStrategy:"unknown";
    if (entry.metrics && typeof entry.metrics === "object") {
      safe.metrics = {};
      for (const key of ["rawImages","visibleImages","mediaCards","cssMedia","embeddedYandex","parsed","merged","pageLoadMs","firstResultMs","firstBatchParsed","firstBatchAdded","firstBatchCollectionMs","lastBatchDurationMs","totalSearchMs","totalPages","fileInputs","eligibleInputs","rankedInputs","entryControls","handoffAttempted","fileInputAccepted","probeComplete","probeIncomplete","truncated","scopeCount","scannedNodes","scannedFrames","excludedCrossOriginFrames","excludedUnreadableFrames","excludedFrames","googleUploadModalCount","googleUploadModalTriggerCount","googleUploadModalScoped","googleUploadModalInputAssociated","observed","handoffStage","handoffFailureStage"]) {
        const n = Number(entry.metrics[key]);
        // Preserve genuine long upload/CBIR waits: a 126-second failure must
        // not be exported as 100 seconds. Counts remain bounded separately.
        if(Number.isFinite(n)&&n>=0) safe.metrics[key]=Math.min(key.endsWith("Ms")?600000:100000,n);
      }
      const allowedProbeReasons=new Set(["root-unavailable","scope-limit","root-selector-limit","shadow-selector-limit","frame-scan-limit","frame-unreadable","frame-origin-unreadable","frame-cross-origin","frame-query-failed","selector-query-failed","scope-scan-limit","scope-scan-failed"]);
      if(Array.isArray(entry.metrics.truncationReasons)){
        const reasons=[...new Set(entry.metrics.truncationReasons.filter(reason=>allowedProbeReasons.has(reason)))].slice(0,16);
        if(reasons.length)safe.metrics.truncationReasons=reasons;
      }
      // No image URL, page URL, query, filename, or upload bytes are logged.
    }
    // Separate v1.21 terminal-attempt evidence; retain legacy counters and
    // adaptive scheduler inputs unchanged during M01.
    safe.healthObservation=JingSouEngineHealth.observation({
      ...safe,error:entry.error,diagnosis:entry.healthDiagnosis||entry.diagnosis,
      status:entry.healthStatus||safe.status,count:entry.healthCount??safe.count
    });
    logs.unshift(safe);
    const health = stored.engineHealth || {};
    const old = health[safe.engineId] || { engineName: safe.engineName, attempts: 0, successes: 0, totalDurationMs: 0, totalResults: 0, totalFirstResultMs: 0, firstResultSamples: 0 };
    if(old.hitPolicyVersion!=="actual-added-v1"){
      // Earlier builds counted completed-but-empty tasks as successful. Never
      // combine those totals with the corrected hit-rate denominator. Preserve
      // the old numbers for rollback, without claiming they are true hits.
      old.legacyBeforeHitPolicy={
        attempts:Number(old.attempts)||0,successes:Number(old.successes)||0,
        totalResults:Number(old.totalResults)||0
      };
      old.attempts=0;old.successes=0;old.totalDurationMs=0;old.totalResults=0;
      old.totalFirstResultMs=0;old.firstResultSamples=0;old.lastSuccessAt=0;
      old.hitPolicyVersion="actual-added-v1";
    }
    old.engineName = safe.engineName; old.attempts++; old.totalDurationMs += safe.durationMs; old.totalResults += safe.count; old.lastStatus = safe.status; old.lastError = safe.error; old.lastAttemptAt = safe.createdAt;
    old.totalFirstResultMs=Number(old.totalFirstResultMs)||0;
    old.firstResultSamples=Number(old.firstResultSamples)||0;
    const firstResult=Number(safe.metrics?.firstResultMs)||0;
    if(firstResult>0){old.totalFirstResultMs+=firstResult;old.firstResultSamples++;}
    if (safe.status === "success") { old.successes++; old.lastSuccessAt = safe.createdAt; }
    health[safe.engineId] = old;
    await chrome.storage.local.set({ diagnosticLogs: logs.slice(0, 500), engineHealth: health });
  }).catch(console.error);
  return diagnosticQueue;
}

chrome.runtime.onConnect.addListener((port) => {
  if (port.name === "gallery-continuation") {
    let started = false;
    let disconnected = false;
    const control = {stopped:false};
    port.onDisconnect.addListener(() => {disconnected = true; control.stopped = true;});
    port.onMessage.addListener(message => {
      if (message.type === "stop") control.stopped = true;
      if (message.type !== "start" || started) return;
      started = true;
      void collectExistingEngineResults(message.engineId, message.taskId, message.tabId, true, control,message.createdAt)
        .then(result => ({ok:true,...result}), error => ({ok:false,error:error.message}))
        .then(response => { if (!disconnected) port.postMessage(response); })
        .catch(() => {});
    });
  }
  if (port.name === "batch-task") port.onMessage.addListener(() => {});
});

function interruptedGallery(snapshot,now=Date.now()){
 if(!snapshot?.taskId)return null;
 const statuses={...(snapshot.engineStatuses||{})};let interrupted=snapshot.running===true||snapshot.initialSearchRunning===true;
 const generationValid=isGalleryRetryGeneration(snapshot.createdAt),generation=generationValid?Number(snapshot.createdAt):null;
 for(const [id,status] of Object.entries(statuses)){
  const phase=typeof status?.status==='string'?status.status:'',manager=status?.managerJob;
  const retryManagerCurrent=generationValid&&manager?.version===1&&manager.galleryTaskId===snapshot.taskId&&manager.galleryGeneration===generation&&
   manager.engineId===id&&typeof manager.managerTaskId==="string"&&/^gallery-retry-[a-z0-9:_-]{8,180}$/i.test(manager.managerTaskId)&&
   manager.managerGeneration===generation&&["queued","running"].includes(manager.state);
  const liveManagerCurrent=generationValid&&manager?.version===1&&manager.galleryTaskId===snapshot.taskId&&manager.galleryGeneration===generation&&
   manager.engineId===id&&manager.managerTaskId===snapshot.taskId&&manager.managerGeneration===generation&&["queued","running"].includes(manager.state);
  const customManagerCurrent=generationValid&&manager?.version===1&&manager.galleryTaskId===snapshot.taskId&&manager.galleryGeneration===generation&&
   manager.engineId===id&&typeof manager.managerTaskId==="string"&&/^custom-search:[a-z0-9:_-]{8,180}$/i.test(manager.managerTaskId)&&
   manager.managerGeneration===generation&&["queued","running"].includes(manager.state);
  const batchManagerCurrent=generationValid&&manager?.version===1&&manager.batchTaskId===snapshot.taskId&&manager.batchGeneration===generation&&
   manager.engineId===id&&typeof manager.managerTaskId==="string"&&/^batch-engine:[a-z0-9:_-]{8,180}$/i.test(manager.managerTaskId)&&
   Number.isSafeInteger(manager.managerGeneration)&&manager.managerGeneration>=0&&["queued","running"].includes(manager.state);
  if(retryManagerCurrent||liveManagerCurrent||customManagerCurrent||batchManagerCurrent){
   interrupted=true;
   let runtime=manager.runtime;
   const runtimeMatches=manager.runtimeVersion===2&&runtime?.version===2&&
    JingSouTaskRuntime.matchesContext(runtime,{taskId:snapshot.taskId,taskCreatedAt:generation,engineId:id,
     attemptId:manager.attemptId,managerTaskId:manager.managerTaskId,managerGeneration:manager.managerGeneration,region:manager.region??null});
   if(runtimeMatches&&(JingSouTaskRuntime.NEXT[runtime.state]||[]).includes("interrupted")){
    runtime=JingSouTaskRuntime.transitionRun(runtime,"interrupted",{now:Math.max(now,runtime.updatedAt),phase:"browser-restart",code:"BROWSER_RESTART_INTERRUPTED"});
   }
   statuses[id]={...(status&&typeof status==='object'?status:{}),status:'interrupted',recovery:'manual-retry',
    error:'全局任务管理器在此引擎执行期间重启；保留已提交图片，请人工核对后继续',
    managerJob:{...manager,state:'interrupted',...(runtimeMatches?{runtime}:{}),recoveredAt:now}};
   continue;
  }
  if(!['done','success','partial','no-results','failed','cancelled','skipped','interrupted'].includes(phase)){
   interrupted=true;
   statuses[id]={...(status&&typeof status==='object'?status:{}),status:'interrupted',recovery:'manual-retry',error:'任务状态未完成或不可识别；保留已提交图片，请人工继续'};
  }
 }
 if(!interrupted)return null;
 return {...snapshot,running:false,initialSearchRunning:false,engineStatuses:statuses,recoveredAt:now,updatedAt:now};
}
async function reconcileInterruptedLiveSearch(){
 const all=await chrome.storage.local.get(null),known=new Map();
 for(const [key,value] of Object.entries(all))if(key.startsWith('galleryTask:')&&value?.taskId&&key===galleryStorageKey(value.taskId))known.set(value.taskId,value);
 const alias=all.extractedImages;if(alias?.taskId&&!known.has(alias.taskId))known.set(alias.taskId,alias);
 for(const [id,row] of known){try{
  const next=interruptedGallery(row);
  if(next){
   await writeGalleryTask(next);
   // Redacted advisory index only. Never replay an interrupted engine request.
   try{await JingSouPersistentTaskQueue.upsert(chrome.storage.local,navigator.locks,
    JingSouPersistentTaskQueue.galleryInput(next),recoveryIndexWorker,{now:Date.now(),explicitGalleryRecovery:true});}
   catch(indexError){console.warn('图库中断索引未确认；原图库任务已保留',id,String(indexError?.message||indexError));}
  }
 }catch(error){console.warn('图库任务恢复失败',id,String(error?.message||error));}}
 const base=chrome.runtime.getURL('gallery.html');for(const tab of await chrome.tabs.query({})){try{const u=new URL(tab.url),target=new URL(base),id=u.searchParams.get('task');if(u.protocol===target.protocol&&u.host===target.host&&u.pathname===target.pathname&&Number.isInteger(tab.id)&&known.has(id))galleryTabs.set(tab.id,id);}catch{}}
}
// Optional browser-level clipboard rules, separate from clipboardRead.
// Only explicit consent and selected built-in reverse engines may grant access.
function searchClipboardOrigins(settings,catalog,manifest,home,hidden){
 if(settings.searchByImageEnabled===false)return [];
 const ids=new Set(Array.isArray(settings.enabled?.reverse)?settings.enabled.reverse:[]);
 const hosts=new Set(manifest.host_permissions||[]),out=new Set();
 for(const e of catalog){
  if(e.category!=='reverse'||!ids.has(e.id)||hidden(e,settings.hiddenEngineKeys))continue;
  try{
   const u=new URL(home(e));
   if(u.protocol!=='https:'||u.port||u.username||u.password||!hosts.has(u.origin+'/*'))continue;
   out.add(u.origin);
  }catch{}
 }
 return [...out].sort();
}
async function applySearchClipboardRules(api,origins,stillAllowed){
 // Chrome's clear() only removes this extension's clipboard settings.
 // It restores the underlying user/enterprise rule before inspecting it.
 await api.clear({scope:'regular'});
 let applied=0,already=0,blocked=0;
 try{
  for(const origin of origins){
   if(!await stillAllowed())throw Error('剪贴板授权或网站配置已变化');
   const {setting}=await api.get({primaryUrl:origin+'/',incognito:false});
   if(setting==='block'){blocked++;continue;}
   if(setting==='allow'){already++;continue;}
   if(setting!=='ask')throw Error('浏览器剪贴板策略不可确认');
   if(!await stillAllowed())throw Error('剪贴板授权或网站配置已变化');
   // Explicit HTTPS port, no wildcard subdomains, no path-specific claim.
   await api.set({primaryPattern:origin+':443/*',setting:'allow',scope:'regular'});
   if((await api.get({primaryUrl:origin+'/',incognito:false})).setting!=='allow')throw Error('剪贴板授权回读未确认');
   applied++;
  }
  if(!await stillAllowed())throw Error('剪贴板授权或网站配置已变化');
  return {applied,already,blocked};
 }catch(error){try{await api.clear({scope:'regular'});}catch{}throw error;}
}
let searchClipboardQueue=Promise.resolve(),searchClipboardEpoch=0;
function syncSearchClipboardRules(preference=undefined){
 const epoch=searchClipboardEpoch;
 searchClipboardQueue=searchClipboardQueue.catch(()=>{}).then(async()=>{
  const permission={permissions:['contentSettings']},keys=['searchClipboardOptIn','enabled','hiddenEngineKeys','searchByImageEnabled'];
  const allowed=()=>chrome.permissions.contains(permission);
  if(epoch!==searchClipboardEpoch)throw Error('剪贴板权限已撤销，请重新授权');
  if(typeof preference==='boolean'){
   if(preference&&!await allowed())throw Error('尚未授权浏览器内容设置');
   if(epoch!==searchClipboardEpoch)throw Error('剪贴板权限已撤销');
   await chrome.storage.local.set({searchClipboardOptIn:preference});
  }
  const settings=await chrome.storage.local.get(keys);
  if(!await allowed()){
   if(settings.searchClipboardOptIn===true)await chrome.storage.local.set({searchClipboardOptIn:false});
   return {available:false,applied:0,already:0,blocked:0,cleared:false};
  }
  const api=chrome.contentSettings?.clipboard;
  if(!api)throw Error('当前Chrome版本不支持剪贴板内容设置');
  const selected={...settings,enabled:settings.enabled||DEFAULT_ENABLED},origins=settings.searchClipboardOptIn===true?searchClipboardOrigins(selected,ENGINE_CATALOG,chrome.runtime.getManifest(),uploadHome,jingsouEngineHidden):[];
  const stillAllowed=async()=>{
   if(epoch!==searchClipboardEpoch||!await allowed())return false;
   const now=await chrome.storage.local.get(keys);
   return epoch===searchClipboardEpoch&&keys.every(k=>JSON.stringify(now[k])===JSON.stringify(settings[k]));
  };
  return {available:true,...await applySearchClipboardRules(api,origins,stillAllowed),cleared:settings.searchClipboardOptIn!==true};
 });
 return searchClipboardQueue;
}
function refreshSearchClipboardRules(){
 void syncSearchClipboardRules().catch(e=>console.warn('搜索剪贴板策略未确认',String(e?.message||e).slice(0,120)));
}
chrome.storage.onChanged?.addListener((changes,area)=>{
 if(area==='local'&&['enabled','hiddenEngineKeys','searchByImageEnabled'].some(k=>Object.hasOwn(changes,k))){
  void chrome.storage.local.get('searchClipboardOptIn').then(s=>{if(s.searchClipboardOptIn===true)refreshSearchClipboardRules();}).catch(()=>{});
 }
});
function resetSearchClipboardConsent(change){
 if(change?.permissions?.includes('contentSettings')){
  searchClipboardEpoch++;
  // A grant of the API itself is not consent to change website rules.
  void syncSearchClipboardRules(false).catch(e=>console.warn('剪贴板授权状态未确认',String(e?.message||e).slice(0,120)));
 }
}
chrome.permissions?.onRemoved?.addListener(resetSearchClipboardConsent);
chrome.permissions?.onAdded?.addListener(resetSearchClipboardConsent);

chrome.runtime.onStartup.addListener(async () => {
  try { await persistResourceCategoryMigration(); }
  catch(error) { console.warn("RESOURCE_CATEGORY_MIGRATION_NOT_CONFIRMED",String(error?.message||error)); }
  try { await JingSouF4.ensureDefaultEnabled(); await JingSouF4.activateIfPermitted(); }
  catch(error) { console.warn("F4 启动自动注册失败",String(error?.message||error)); }
  if((await chrome.storage.local.get('searchClipboardOptIn')).searchClipboardOptIn===true)refreshSearchClipboardRules();
  await recoveryStartup;
  await cleanupExpiredBatchTasks(30);
  await scheduleDownloadAuditReconciliation().catch(error=>console.warn('下载账本启动恢复调度失败',String(error?.message||error)));
  void reconcilePendingDownloadAudits().catch(error=>console.warn('下载账本启动补偿核对失败',String(error?.message||error)));
});

async function getSettings() {
  const result = await chrome.storage.local.get(["enabled", "customEngines", "openInBackground", "openAllEngines"]);
  const normalized=JingSouResourceCategoryMigration.normalizeSettings({
    enabled:result.enabled||DEFAULT_ENABLED,
    customEngines:Array.isArray(result.customEngines)?result.customEngines:[]
  });
  return {
    enabled: normalized.enabled || DEFAULT_ENABLED,
    customEngines: normalized.customEngines || [],
    openInBackground: result.openInBackground !== false,
    openAllEngines: result.openAllEngines === true
  };
}

let resourceCategoryMigrationChain=Promise.resolve();
async function persistResourceCategoryMigration(){
 const migrate=async()=>{
  const stored=await chrome.storage.local.get(null);
  const patch=JingSouInitialSites.migrateResourceCategories(stored);
  const keys=Object.keys(patch);
  if(!keys.length)return {changed:false,keys:[]};
  await chrome.storage.local.set(patch);
  const readback=await chrome.storage.local.get(keys);
  const stable=value=>JSON.stringify(value,(_key,item)=>item&&typeof item==="object"&&!Array.isArray(item)?Object.fromEntries(Object.keys(item).sort().map(key=>[key,item[key]])):item);
  if(keys.some(key=>stable(readback[key])!==stable(patch[key])))throw Error("RESOURCE_CATEGORY_MIGRATION_READBACK_MISMATCH");
  return {changed:true,keys};
 };
 const run=resourceCategoryMigrationChain.then(migrate,migrate);
 resourceCategoryMigrationChain=run.catch(()=>{});
 return run;
}

chrome.runtime.onInstalled.addListener(async (details) => {
  if(details.reason==="install"||details.reason==="update"){
    // Fill absent factory settings on install/update, but migrate only exact
    // untouched factory defaults; customized engine choices/order are preserved.
    await JingSouF4.ensureDefaultEnabled();
    const defaults=await chrome.storage.local.get(["trustedVisualUpload","shortcutEnabled","enabled","reverseEngineOrder",...Object.keys(JingSouInitialSites.defaults)]);
    const initial=JingSouInitialSites.missingInitialConfig(defaults);
    if(details.reason==="install"&&defaults.trustedVisualUpload!==false)initial.trustedVisualUpload=false;
    if(typeof defaults.shortcutEnabled!=="boolean")initial.shortcutEnabled=true;
    const migrated=JingSouInitialSites.migrateFactoryReverseDefaults(defaults);
    const patch={...initial,...migrated};
    if(Object.keys(patch).length)await chrome.storage.local.set(patch);
    await persistResourceCategoryMigration();
    void JingSouF4.activateIfPermitted().catch(error=>console.warn("F4 安装自动注册失败",String(error?.message||error)));
  }
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: "jingsou-root", title: "镜搜", contexts: ["all"] });
    chrome.contextMenus.create({ id: "jingsou-image-search", parentId: "jingsou-root", title: "搜索此张图片", contexts: ["image"] });
    chrome.contextMenus.create({ id: "jingsou-page-images", parentId: "jingsou-root", title: "图片搜索（获取该网页全部图片）", contexts: ["page", "image"] });
    chrome.contextMenus.create({ id: "jingsou-page-images-details", parentId: "jingsou-root", title: "抓取网页图片及同源详情页（最多4页）", contexts: ["page", "image"] });
    chrome.contextMenus.create({ id: "jingsou-page-images-selected", parentId: "jingsou-root", title: "抓取选定网页（最多12页）", contexts: ["page"] });
    chrome.contextMenus.create({ id: "jingsou-page-images-group", parentId: "jingsou-root", title: "抓取当前标签组（最多12页）", contexts: ["page"] });
    chrome.contextMenus.create({ id: "jingsou-page-images-pagination", parentId: "jingsou-root", title: "抓取当前网站全部分页（最多30页）", contexts: ["page"] });
    chrome.contextMenus.create({ id: "jingsou-area-search", parentId: "jingsou-root", title: "截图搜索（框选区域）", contexts: ["page", "image"] });
    chrome.contextMenus.create({ id: "jingsou-learn-page", parentId: "jingsou-root", title: "学习当前网页（只读）", contexts: ["page"], documentUrlPatterns: ["https://*/*", "http://*/*"] });
    chrome.contextMenus.create({ id: "jingsou-selection", title: "用镜搜搜索“%s”", contexts: ["selection"] });
  });
  const current = await chrome.storage.local.get(["enabled", "settingsSchemaVersion"]);
  if (!current.enabled) {
    await chrome.storage.local.set({ enabled: DEFAULT_ENABLED, openInBackground: true, openAllEngines: false, settingsSchemaVersion: 5 });
  } else if ((current.settingsSchemaVersion || 0) < 3 && details.reason === "update") {
    const enabled = structuredClone(current.enabled);
    const additions = {
      reverse: ["yandex-ru", "yandex-tr", "yandex-kz", "yandex-kz-reverse-images"],
      keyword: ["xiaohongshu", "huaban", "sogou-images", "so-images", "duckduckgo-images", "flickr"]
    };
    for (const [category, ids] of Object.entries(additions)) {
      enabled[category] ||= [];
      for (const id of ids) if (!enabled[category].includes(id)) enabled[category].push(id);
    }
    await chrome.storage.local.set({ enabled, openAllEngines: false, settingsSchemaVersion: 4 });
  } else if ((current.settingsSchemaVersion || 0) < 4) {
    // v1.19.4: previous builds could retain an old true value and expose every
    // worker page despite the switch appearing off. Reset once on upgrade;
    // users can explicitly re-enable it afterwards.
    await chrome.storage.local.set({ openAllEngines: false, settingsSchemaVersion: 4 });
  }
  if (current.enabled && (current.settingsSchemaVersion || 0) < 5 && details.reason === "update") {
    // Existing installs retain their preferences; add the newly implemented
    // Pinterest reverse engine without replacing keyword Pinterest or custom lists.
    const stored = await chrome.storage.local.get("enabled");
    const enabled = structuredClone(stored.enabled || current.enabled);
    enabled.reverse ||= [];
    if (!enabled.reverse.includes("pinterest-lens")) enabled.reverse.push("pinterest-lens");
    await chrome.storage.local.set({ enabled, settingsSchemaVersion: 5 });
  }
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if(info.menuItemId==='jingsou-learn-page'){
    // Explicit click binds the tab identity only, not a persistent host grant.
    if(!Number.isInteger(tab?.id)||tab.status!=='complete'||tab.pendingUrl)return;
    let u;try{u=new URL(tab.url);}catch{return;}
    if(!['https:','http:'].includes(u.protocol)||u.username||u.password)return;
    await chrome.tabs.create({url:chrome.runtime.getURL('resource/learner.html')+'?tab='+encodeURIComponent(tab.id),openerTabId:tab.id,windowId:tab.windowId});return;
  }
  const settings = await getSettings();
  if (info.menuItemId === "jingsou-image-search" && info.srcUrl) {
    const { searchByImageEnabled } = await chrome.storage.local.get("searchByImageEnabled");
    if (searchByImageEnabled === false) return;
    const engines = ENGINE_CATALOG.filter((engine) => settings.enabled.reverse.includes(engine.id));
    if(!(await filterNewSearchEngines(engines,true)).length)return;
    await liveCollectSearches(engines, info.srcUrl, "图片搜索", info.srcUrl, settings.openAllEngines === true, settings.openInBackground);
  }
  if (["jingsou-page-images","jingsou-page-images-selected","jingsou-page-images-group","jingsou-page-images-pagination","jingsou-page-images-details"].includes(info.menuItemId)) {
    const { extractEnabled } = await chrome.storage.local.get("extractEnabled");
    if (extractEnabled === false) return;
    if (!tab?.id || tab.status!=="complete" || tab.pendingUrl || !/^https?:\/\//i.test(tab.url||"")) return;
    const crawlPages=info.menuItemId==="jingsou-page-images-pagination";
    const followDetails=info.menuItemId==="jingsou-page-images-details";
    let targets=[tab];
    if(info.menuItemId==="jingsou-page-images-selected"){
      targets=(await chrome.tabs.query({windowId:tab.windowId,highlighted:true})).filter(x=>/^https?:\/\//i.test(x.url||"")&&!x.pendingUrl);
    }else if(info.menuItemId==="jingsou-page-images-group"){
      if(!Number.isInteger(tab.groupId)||tab.groupId<0)throw new Error("当前网页不属于 Chrome 标签组");
      targets=(await chrome.tabs.query({groupId:tab.groupId})).filter(x=>/^https?:\/\//i.test(x.url||"")&&!x.pendingUrl);
    }
    if(!targets.length||targets.length>12)throw new Error("请选择 1 至 12 个已加载的普通网页标签");
    if(targets.length>1||crawlPages||followDetails){
      const origins=[...new Set(targets.map(x=>new URL(x.url).origin+"/*"))],missing=[];
      for(const origin of origins)if(!await chrome.permissions.contains({origins:[origin]}))missing.push(origin);
      if(missing.length&&!await chrome.permissions.request({origins:missing}))throw new Error("未获准读取所选网页；未采集任何页面");
    }
    await extractPageImages(targets.length===1?targets[0]:targets,{crawlPages,followDetails});
  }
  if (info.menuItemId === "jingsou-area-search") {
    if (!tab?.id || !tab.url?.startsWith("http")) return;
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["selection.js"] });
  }
  if (info.menuItemId === "jingsou-selection" && info.selectionText) {
    const engines = ENGINE_CATALOG.filter((engine) => settings.enabled.keyword.includes(engine.id));
    // Keyword searches share the live gallery pipeline with reverse search.
    // The old branch opened one (or all) native search tabs and never fed their
    // image cards back to the gallery when the user searched selected text.
    if(!(await filterNewSearchEngines(engines,true)).length)return;
    await liveCollectSearches(engines, info.selectionText.trim(), "关键词找图", "", settings.openAllEngines === true, settings.openInBackground);
  }
});

// Explicit background HD read-only continuation; one bounded card per alarm.
function hdBackgroundQueue(){return JingSouHDBackground.create({storage:chrome.storage.local,locks:navigator.locks,permitted:origin=>chrome.permissions.contains({origins:[origin]}),load:JingSouHDBackground.descriptor,schedule:async()=>{if(!await chrome.alarms.get(JingSouHDBackground.ALARM))await chrome.alarms.create(JingSouHDBackground.ALARM,{delayInMinutes:1,periodInMinutes:1});},clear:()=>chrome.alarms.clear(JingSouHDBackground.ALARM),admit:fn=>admitSearchNetwork('hd-background',fn,{wait:false})});}
if(chrome.alarms?.onAlarm)chrome.alarms.onAlarm.addListener(alarm=>{if(alarm.name===JingSouHDBackground.ALARM)void recoveryStartup.then(()=>hdBackgroundQueue().tick()).catch(error=>console.warn('后台高清续核未确认',error));if(alarm.name===DOWNLOAD_AUDIT_RECONCILE_ALARM)void recoveryStartup.then(()=>reconcilePendingDownloadAudits()).catch(error=>console.warn('下载账本补偿核对失败',String(error?.message||error)));});
function hdGallerySender(sender,taskId){try{const url=new URL(sender.url),base=new URL(chrome.runtime.getURL('gallery.html'));return sender.id===chrome.runtime.id&&url.protocol===base.protocol&&url.host===base.host&&url.pathname===base.pathname&&url.searchParams.get('task')===taskId;}catch{return false;}}
async function openManualVisualHandoff(candidateId,sender){
 const base=chrome.runtime.getURL('/');
 if(!JingSouManualHandoff.senderAllowed(sender,chrome.runtime.id,base))throw Error('人工交接调用来源无效');
 const handoff=JingSouManualHandoff.create(JingSouEngineRegistry,V4Expansion,candidateId);
 const targetOrigin=new URL(handoff.targetUrl).origin,handoffId=crypto.randomUUID(),handoffStartedAt=Date.now();
 const tab=await chrome.tabs.create({url:handoff.targetUrl,active:true});
 if(!Number.isInteger(tab?.id)||tab.id<0)throw Error('官方页面打开未确认');
 const handoffReceipt=JingSouManualHandoff.uploadHandoffReceipt({mode:'MANUAL_ONLY',engineId:handoff.engineId,handoffId,startedAt:handoffStartedAt,handoff,evidence:{status:'OFFICIAL_PAGE_OPENED',tabId:tab.id}});
 if(!handoffReceipt)throw Error('人工交接证据格式无效');
 let auditSaved=false,learnerTabId=null,learningOpened=false,learningContext=null;
 const researchSender=sender?.url?.split(/[?#]/)[0]===chrome.runtime.getURL('research/v4-visual-lab/index.html');
 if(!researchSender&&typeof JingSouManualLearningBridge!=='undefined'&&chrome.storage?.session&&typeof navigator!=='undefined'&&navigator.locks?.request){
  try{
   learningContext=JingSouManualLearningBridge.create(handoff,tab.id);
   const token=await JingSouManualLearningBridge.put(chrome.storage.session,navigator.locks,learningContext);
   const learner=await chrome.tabs.create({url:chrome.runtime.getURL('resource/learner.html')+'?tab='+encodeURIComponent(tab.id)+'&manualHandoff='+encodeURIComponent(token),active:false,openerTabId:tab.id});
   if(!Number.isInteger(learner?.id))throw Error('学习器标签打开未确认');
   learnerTabId=learner.id;learningOpened=true;
  }catch(error){
   if(learningContext?.token)await JingSouManualLearningBridge.discard(chrome.storage.session,navigator.locks,learningContext.token).catch(()=>{});
  }
 }
 try{
  if(!navigator?.locks?.request)throw Error('交接历史安全锁不可用');
  await navigator.locks.request('jingsou:manual-handoff-history:v1',async()=>{
   const saved=await chrome.storage.local.get('manualHandoffHistory');
   const previous=Array.isArray(saved.manualHandoffHistory)?saved.manualHandoffHistory:[];
   const item={handoffId,engineId:handoff.engineId,openedAt:Date.now(),tabId:tab.id,targetOrigin,status:'OFFICIAL_PAGE_OPENED',handoffReceipt,learningOpened,...(learnerTabId===null?{}:{learnerTabId})};
   const next=[...previous.slice(-99),item];
   await chrome.storage.local.set({manualHandoffHistory:next});
   const verify=await chrome.storage.local.get('manualHandoffHistory');
   if(!Array.isArray(verify.manualHandoffHistory)||JSON.stringify(verify.manualHandoffHistory)!==JSON.stringify(next))throw Error('交接记录回读不一致');
   auditSaved=true;
  });
 }catch{}
 return {status:'OFFICIAL_PAGE_OPENED',engineId:handoff.engineId,tabId:tab.id,targetOrigin,handoffId,auditSaved,learningOpened,...(learnerTabId===null?{}:{learnerTabId}),automatedUpload:false,automatedSubmit:false,automatedCollection:false,handoff,handoffReceipt};
}
async function confirmManualVisualResultsPage(message,sender){
 const base=chrome.runtime.getURL('/');
 if(!JingSouManualHandoff.senderAllowed(sender,chrome.runtime.id,base))throw Error('结果页确认调用来源无效');
 const request=JingSouLabBridge.manualConfirmationRequest(JingSouEngineRegistry,V4Expansion,message);
 const handoff=JingSouManualHandoff.create(JingSouEngineRegistry,V4Expansion,request.engineId);
 const expectedOrigin=new URL(handoff.targetUrl).origin;
 const stored=await chrome.storage.local.get('manualHandoffHistory');
 const history=Array.isArray(stored.manualHandoffHistory)?stored.manualHandoffHistory:[];
 const opened=[...history].reverse().find(item=>item?.handoffId===request.handoffId&&item?.engineId===request.engineId&&item?.tabId===request.tabId&&item?.status==='OFFICIAL_PAGE_OPENED'&&item?.targetOrigin===expectedOrigin);
 if(!opened||typeof opened.handoffId!=='string')throw Error('找不到该引擎对应的人工交接标签页；请重新打开官网');
 const tab=await chrome.tabs.get(request.tabId);
 if(tab?.status!=='complete'||typeof tab.url!=='string')throw Error('目标页面尚未加载完成');
 let page;try{page=new URL(tab.url);}catch{throw Error('目标页面地址无效');}
 if(page.protocol!=='https:'||page.username||page.password||page.origin!==expectedOrigin)throw Error('当前页面不是本次人工交接的同源 HTTPS 结果页；不授予读取权限');
 const originPattern=expectedOrigin+'/*';
 if(!await chrome.permissions.contains({origins:[originPattern]}))throw Error('尚未授予该网站的单站读取权限；请在结果页确认按钮中明确授权后重试');
 const injected=await chrome.scripting.executeScript({
  target:{tabId:request.tabId,frameIds:[0]},world:'ISOLATED',
  func:()=>({href:location.href,origin:location.origin,readyState:document.readyState,title:String(document.title||'').slice(0,200)})
 });
 const probe=injected?.[0],documentId=probe?.documentId,observed=probe?.result;
 if(probe?.frameId!==0||typeof documentId!=='string'||!documentId||documentId.length>180||
    !observed||observed.origin!==expectedOrigin||observed.href!==tab.url||observed.readyState!=='complete')
  throw Error('结果页文档身份无法可靠确认；未授予读取权限');
 const now=Date.now(),grant={token:crypto.randomUUID(),handoffId:opened.handoffId,engineId:request.engineId,
  tabId:request.tabId,documentId,origin:expectedOrigin,pageUrl:page.origin+page.pathname,
  authorizedAt:now,expiresAt:now+5*60*1000,status:'READ_ONLY_PAGE_CONFIRMED',
  readOnly:true,automatedUpload:false,automatedSubmit:false,automatedCollection:false};
 await navigator.locks.request('jingsou:manual-handoff-history:v1',async()=>{
  const current=await chrome.storage.local.get(['manualHandoffHistory','manualResultPageGrants']);
  const currentHistory=Array.isArray(current.manualHandoffHistory)?current.manualHandoffHistory:[];
  const index=currentHistory.findIndex(item=>item?.handoffId===opened.handoffId&&item?.engineId===request.engineId&&item?.tabId===request.tabId&&item?.status==='OFFICIAL_PAGE_OPENED');
  if(index<0)throw Error('人工交接记录已变化；请重新确认');
  const updatedHistory=currentHistory.slice();
  updatedHistory[index]={...updatedHistory[index],status:'RESULTS_PAGE_CONFIRMED',documentId,confirmedAt:now,grantExpiresAt:grant.expiresAt};
  const grants=Array.isArray(current.manualResultPageGrants)?current.manualResultPageGrants:[];
  const nextGrants=[...grants.slice(-99),grant];
  await chrome.storage.local.set({manualHandoffHistory:updatedHistory,manualResultPageGrants:nextGrants});
  const verify=await chrome.storage.local.get(['manualHandoffHistory','manualResultPageGrants']);
  const savedHistory=Array.isArray(verify.manualHandoffHistory)&&verify.manualHandoffHistory.find(item=>item?.handoffId===opened.handoffId);
  const savedGrant=Array.isArray(verify.manualResultPageGrants)&&verify.manualResultPageGrants.find(item=>item?.token===grant.token);
  if(savedHistory?.status!=='RESULTS_PAGE_CONFIRMED'||savedHistory.documentId!==documentId||
     !savedGrant||savedGrant.documentId!==documentId||savedGrant.tabId!==request.tabId||savedGrant.expiresAt!==grant.expiresAt)
   throw Error('结果页授权记录写后回读未确认');
 });
 return {status:'RESULTS_PAGE_CONFIRMED',engineId:request.engineId,tabId:request.tabId,documentId,
  origin:expectedOrigin,pageUrl:grant.pageUrl,grantToken:grant.token,expiresAt:grant.expiresAt,
  readOnly:true,automatedUpload:false,automatedSubmit:false,automatedCollection:false};
}
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if(message?.type==="resumePageImageCollection"){
    let senderAllowed=false;
    try{const url=new URL(_sender.url),base=new URL(chrome.runtime.getURL("gallery.html"));senderAllowed=_sender.id===chrome.runtime.id&&url.origin===base.origin&&url.pathname===base.pathname;}catch{}
    if(!senderAllowed||typeof message.extractionId!=="string"||message.extractionId.length>80){sendResponse({ok:false,error:"PAGE_COLLECTION_RESUME_SENDER_INVALID"});return;}
    Promise.resolve().then(async()=>{
      await recoveryStartup;
      const stored=await chrome.storage.local.get("extractedImages"),payload=stored.extractedImages,receipt=payload?.collectionReceipt;
      if(!payload||payload.extractionId!==message.extractionId||!Array.isArray(receipt?.pages)||!Array.isArray(payload.images))
        throw Error("网页分页任务已变化或不具备续采条件");
      const sourceIdentity=receipt.sourceIdentity;
      if(!sourceIdentity||receipt.mode!=="same-origin-pagination"||typeof message.resumeToken!=="string"||
         receipt.resumeToken!==message.resumeToken||receipt.resumeAvailable!==true)
        throw Error("网页分页续采缺少原标签页、Document 或用户触发凭证");
      const sourceTab=await chrome.tabs.get(sourceIdentity.tabId).catch(()=>null);
      const actualIdentity=await readPageImageDocumentIdentity(sourceIdentity.tabId,sourceIdentity.url).catch(()=>null);
      if(!sourceTab||sourceTab.pendingUrl||sourceTab.status!=="complete"||
         !pageImageRecoveryIdentityMatches({id:sourceIdentity.tabId,...sourceIdentity},actualIdentity)||
         sourceTab.windowId!==sourceIdentity.windowId||sourceTab.groupId!==sourceIdentity.groupId)
        throw Error("原网页标签页或 Document 已变化；拒绝续作");
      const sourceUrl=new URL(sourceIdentity.url),origin=sourceUrl.origin;
      if(payload.pageUrl!==sourceUrl.href||!await chrome.permissions.contains({origins:[origin+"/*"]}))
        throw Error("网页权限已失效，请重新授权后续采");
      const last=receipt.pages[receipt.pages.length-1]?.url,decision=safePageImageNextUrl(last,[receipt.nextUrl]);
      if(decision.status!=="next")throw Error("分页续采凭证已失效");
      const observedProof=await pageImageResumeProof(payload.images,receipt);
      if(JSON.stringify(observedProof)!==JSON.stringify(receipt.resumeProof))
        throw Error("已提交图片或分页游标与检查点不一致；拒绝续作");
      const claimed=claimPageImageResumeReceipt(receipt,message.extractionId,message.resumeToken);
      if(!claimed)throw Error("该续采凭证已使用或状态不确定；禁止重复续作");
      let claimedPayload=null;
      await JingSouGalleryQuality.withGalleryStorage(navigator.locks,async()=>{
        const latest=await chrome.storage.local.get("extractedImages");
        const latestPayload=latest.extractedImages,latestReceipt=latestPayload?.collectionReceipt;
        if(latestPayload?.extractionId!==message.extractionId||!Array.isArray(latestPayload?.images)||latestReceipt?.mode!=="same-origin-pagination"||
           latestReceipt?.resumeAvailable!==true||latestReceipt?.resumeToken!==message.resumeToken||
           latestReceipt?.resumeState==="claimed"||
           JSON.stringify(latestReceipt?.sourceIdentity)!==JSON.stringify(sourceIdentity)||
           JSON.stringify(await pageImageResumeProof(latestPayload.images,latestReceipt))!==JSON.stringify(latestReceipt.resumeProof)||
           JSON.stringify(latestReceipt.resumeProof)!==JSON.stringify(receipt.resumeProof))
          throw Error("续采任务、原 Document、图片集合或分页游标已变化；拒绝重复续作");
        claimedPayload=sanitizeGallerySourceProvenance({...latestPayload,collectionReceipt:claimed,
          galleryWriteRevision:(Number.isSafeInteger(latestPayload.galleryWriteRevision)?latestPayload.galleryWriteRevision:0)+1});
        await chrome.storage.local.set({extractedImages:claimedPayload});
        const verified=await chrome.storage.local.get("extractedImages");
        if(verified.extractedImages?.extractionId!==message.extractionId||
           verified.extractedImages?.collectionReceipt?.resumeState!=="claimed"||
           verified.extractedImages?.collectionReceipt?.resumeClaimedForExtractionId!==message.extractionId||
           verified.extractedImages?.collectionReceipt?.resumeToken!==message.resumeToken||
            verified.extractedImages?.galleryWriteRevision!==claimedPayload.galleryWriteRevision||
           JSON.stringify(verified.extractedImages?.collectionReceipt?.sourceIdentity)!==JSON.stringify(sourceIdentity)||
           JSON.stringify(verified.extractedImages?.collectionReceipt?.resumeProof)!==JSON.stringify(receipt.resumeProof))
          throw Error("续采凭证写入回读不一致");
      });
      const result=await extractPageImages({id:sourceIdentity.tabId,url:sourceUrl.href,title:String(payload.pageTitle||"网页图片").slice(0,500),
        windowId:sourceIdentity.windowId,groupId:sourceIdentity.groupId,documentId:sourceIdentity.documentId},
        {crawlPages:true,resumeCheckpoint:{mode:receipt.mode,sourceUrl:sourceUrl.href,nextUrl:decision.url,
          pages:receipt.pages,images:claimedPayload.images,sourceIdentity},expectedExistingExtractionId:message.extractionId,
          expectedExistingCollectionSnapshot:{images:claimedPayload.images,collectionReceipt:claimed},openGallery:false});
      return {count:result.count,extractionId:result.extractionId,diagnosticPersisted:result.diagnosticPersisted};
    }).then(result=>sendResponse({ok:true,...result}),error=>sendResponse({ok:false,error:String(error?.message||error).slice(0,180)}));
    return true;
  }
  if(message?.type==='setSearchClipboardOptIn'){
    if(_sender.url?.split('?')[0]!==chrome.runtime.getURL('options.html')||_sender.tab?.incognito||typeof message.enabled!=='boolean'){sendResponse({ok:false,error:'CLIPBOARD_SETTINGS_SENDER_INVALID'});return;}
    Promise.resolve().then(async()=>{
      return {ok:true,...await syncSearchClipboardRules(message.enabled)};
    }).then(sendResponse,error=>sendResponse({ok:false,error:String(error?.message||error).slice(0,160)}));return true;
  }
  if(message?.type==='bookmarkSearchHistoryStart'||message?.type==='bookmarkSearchHistoryUpdate'||message?.type==='bookmarkSearchCollectionUpdate'||message?.type==='bookmarkSearchPreviewSave'||message?.type==='bookmarkSearchTargetRetryReceipt'){
    if(_sender.url?.split('?')[0]!==chrome.runtime.getURL('resource/hub.html')){sendResponse({ok:false,error:'BOOKMARK_HISTORY_SENDER_INVALID'});return;}
    Promise.resolve().then(async()=>{
      const taskId=JingSouIdentity.bookmarkSearchTaskId(String(message.searchTaskId||''));
      if(message.type==='bookmarkSearchHistoryStart'){
        if(!/^[a-zA-Z0-9:_-]{20,90}$/.test(taskId)||typeof message.query!=='string'||!message.query.trim()||message.query.length>512)throw Error('BOOKMARK_HISTORY_REQUEST_INVALID');
        normalizeBookmarkHistoryTargets(taskId,message.targets,message.query);
        const {historyEnabled}=await chrome.storage.local.get('historyEnabled');
        if(historyEnabled===false)return {ok:true,recorded:false,historyDisabled:true};
        const recorded=await saveSearchHistory(taskId,[],message.query,'keyword',{bookmarkSearch:true,bookmarkTargets:message.targets,reportAdmissionFailure:true});
        return {ok:true,recorded:recorded===true};
      }
      if(message.type==='bookmarkSearchTargetRetryReceipt')return {ok:true,updated:await commitBookmarkTargetRetry(taskId,message.expected,message.target,message.outcome,message.items)};
      if(message.type==='bookmarkSearchPreviewSave')return {ok:true,updated:await updateBookmarkSearchPreview(taskId,message.targets)};
      if(message.type==='bookmarkSearchCollectionUpdate'){
        const updated=await updateBookmarkCollectionHistory(taskId,message.targets);
        return {ok:true,updated};
      }
      const updated=await updateBookmarkSearchHistory(taskId,message.status,message.targets);
      return {ok:true,updated};
    }).then(sendResponse,error=>sendResponse({ok:false,error:String(error?.message||error).slice(0,160)}));return true;
  }
  if(message?.type==='removeBookmarkPreviewHistory'){
    if(_sender.url?.split('?')[0]!==chrome.runtime.getURL('resource/hub.html')){sendResponse({ok:false,error:'BOOKMARK_HISTORY_SENDER_INVALID'});return;}
    Promise.resolve().then(()=>removeBookmarkPreviewHistory(message.expected)).then(removed=>sendResponse({ok:true,removed}),error=>sendResponse({ok:false,error:String(error?.message||error).slice(0,160)}));return true;
  }
  if(message?.type==="removeSearchHistory"){
    if(_sender.url?.split("?")[0]!==chrome.runtime.getURL("popup.html"))return;
    Promise.resolve().then(()=>removeSearchHistory(message.ids))
      .then(removed=>sendResponse({ok:true,removed}),error=>sendResponse({ok:false,error:error.message}));
    return true;
  }
  if(['hdBackgroundStart','hdBackgroundStatus','hdBackgroundStop'].includes(message?.type)){
    if(!hdGallerySender(_sender,message.taskId)){sendResponse({ok:false,error:'图库身份无效'});return;}
    recoveryStartup.then(()=>{const queue=hdBackgroundQueue();return message.type==='hdBackgroundStart'?queue.enqueue(message):message.type==='hdBackgroundStop'?queue.stop(message):queue.status(message.taskId,message.createdAt);}).then(job=>sendResponse({ok:true,job}),error=>sendResponse({ok:false,error:String(error.message||error)}));return true;
  }

  if(message && message.type === "galleryFirstVisibleReady"&&
     _sender.url?.startsWith(chrome.runtime.getURL("gallery.html"))){
    recordGalleryFirstVisible(message)
      .then(result=>sendResponse(result))
      .catch(()=>sendResponse({ok:false,error:"VISUAL_METRIC_WRITE_FAILED"}));
    return true;
  }
  if (message.type === "testFluxDownConnection" && _sender.url?.startsWith(chrome.runtime.getURL("options.html"))) {
    testFluxDownConnection()
      .then(() => sendResponse({ok:true}), error => sendResponse({ok:false,error:error.message}));
    return true;
  }
  if (message.type === "sendFluxDownBatch" && _sender.url?.startsWith(chrome.runtime.getURL("gallery.html"))) {
    sendFluxDownBatch(message.images || message.urls)
      .then(result => sendResponse({ok:true,...result}))
      .catch(error => sendResponse({ok:false,error:error.message}));
    return true;
  }
  if (message.type === "openCustomReverseSearches") {
    let gallerySender=false;
    try{
      const actual=new URL(_sender?.url||""),expected=new URL(chrome.runtime.getURL("gallery.html"));
      gallerySender=_sender?.id===chrome.runtime.id&&Number.isInteger(_sender?.tab?.id)&&
        actual.origin===expected.origin&&actual.pathname===expected.pathname&&
        actual.searchParams.getAll("task").length===1&&actual.searchParams.get("task")===message.taskId;
    }catch{}
    if(message.taskId&&!gallerySender){sendResponse({ok:false,error:"CUSTOM_GALLERY_SENDER_INVALID"});return true;}
    const groupKey=gallerySender?message.taskId:"";
    const execute=async()=>{
      if(!groupKey)return openCustomReverseSearches(message.engineIds,message.value,"","镜搜自定义搜索",message.sourceUrl);
      if(!isGalleryRetryGeneration(message.createdAt))throw Error("GALLERY_TASK_GENERATION_INVALID");
      const initial=await readGalleryTask(groupKey),generation=galleryRetryGeneration(initial,message.createdAt);
      const galleryWindowId=await resolveRetryGalleryWindow(groupKey,_sender.tab.id);
      if(!Number.isInteger(galleryWindowId))throw Error("ORIGINAL_TASK_WINDOW_UNAVAILABLE");
      const confirmed=await confirmedGalleryTabs(initial);
      const recovered=await recoverCollectorGroup(groupKey,confirmed,null,galleryWindowId,confirmed,null);
      if(!Number.isInteger(recovered.windowId))throw Error("ORIGINAL_TASK_WINDOW_UNAVAILABLE");
      collectorWindows.set(groupKey,recovered.windowId);
      if(Number.isInteger(recovered.groupId))collectorGroups.set(groupKey,recovered.groupId);
      const isCurrent=async()=>galleryGenerationMatches(await readGalleryTask(groupKey),groupKey,generation);
      const persist=transform=>{
        const pending=livePublishQueue.catch(()=>{}).then(async()=>{
          for(let attempt=0;attempt<3;attempt++){
            const current=await readGalleryTask(groupKey);
            if(!galleryGenerationMatches(current,groupKey,generation))throw Error("SEARCH_TASK_CHANGED");
            try{
              const written=await writeGalleryTask({...transform(current),updatedAt:Date.now()},false,
                row=>galleryGenerationMatches(row,groupKey,generation),{returnReadback:true});
              if(!written||!galleryGenerationMatches(written,groupKey,generation))
                throw Error("CUSTOM_GALLERY_WRITE_READBACK_MISSING");
              return written;
            }catch(error){
              if(error?.message==="GALLERY_WRITE_REVISION_CONFLICT"&&attempt<2)continue;
              throw error;
            }
          }
          throw Error("CUSTOM_GALLERY_WRITE_CONFLICT");
        });
        livePublishQueue=pending;return pending;
      };
      const runtimeStatus=value=>["failed","cancelled","interrupted","partial"].includes(value)?value:
        value==="queued"?"pending":"searching";
      const options={
        gallerySenderTabId:_sender.tab.id,
        isCurrent,
        onTabCreated:async(engine,tab)=>persist(current=>{
          const previous=current.engineStatuses?.[engine.id]||{};
          return {...current,engineTabs:{...(current.engineTabs||{}),[engine.id]:tab.id},
            engineStatuses:{...(current.engineStatuses||{}),[engine.id]:{
              ...previous,name:engine.name,status:"searching",stage:"CUSTOM_ENGINE_PAGE_OPENED"
            }}};
        }),
        onRuntime:async(engine,managerJob)=>persist(current=>{
          const previous=current.engineStatuses?.[engine.id]||{};
          return {...current,engineStatuses:{...(current.engineStatuses||{}),[engine.id]:{
            ...previous,name:engine.name,status:runtimeStatus(managerJob.state),
            stage:managerJob.runtime?.events?.at(-1)?.phase||previous.stage||"CUSTOM_ENGINE_RUNNING",managerJob
          }}};
        }),
        onResult:async(engine,tab,report,status,error)=>{
          await persist(current=>{
            const previous=current.engineStatuses?.[engine.id]||{},collected=new Map();
            for(const image of current.images||[]){
              if(image?.resultId)collected.set(image.resultId,image);
              else appendUnmergedResult(collected,image,image?.engineId||"legacy",collected.size);
            }
            if(report?.cards?.length){
              let runContext=null;
              try{if(previous.managerJob)runContext=engineRunContextFromManager(previous.managerJob,groupKey,generation,engine.id,null);}catch{}
              for(const image of report.cards)appendUnmergedResult(collected,image,engine.id,collected.size,runContext);
            }
            const count=[...collected.values()].filter(image=>image.engineId===engine.id).length;
            const finalStatus=count?"partial":status==="failed"?"failed":status==="cancelled"?"cancelled":"interrupted";
            return {...current,images:[...collected.values()],
              engineTabs:Number.isInteger(tab?.id)?{...(current.engineTabs||{}),[engine.id]:tab.id}:current.engineTabs,
              engineStatuses:{...(current.engineStatuses||{}),[engine.id]:{
                ...previous,name:engine.name,status:finalStatus,count,
                stage:count?"CUSTOM_RESULTS_STAGED":String(status||"").toUpperCase(),
                diagnosis:count?"LEARNED_PREVIEWS_ONLY":status==="cancelled"?"USER_CANCELLED":"MANUAL_REVIEW_REQUIRED",
                ...(error?.code?{errorCode:String(error.code).slice(0,80)}:{})
              }}
            };
          });
        }
      };
      return openCustomReverseSearches(message.engineIds,message.value,groupKey,
        String(message.groupTitle||"镜搜 · 自定义搜图").slice(0,80),message.sourceUrl,options);
    };
    recoveryStartup.then(()=>admitSearchNetwork("custom:"+crypto.randomUUID(),execute))
      .then(result=>sendResponse({ok:true,...result}))
      .catch(error=>sendResponse({ok:false,error:error.message||"CUSTOM_SEARCH_FAILED"}));
    return true;
  }
  if (message.type === "openSearches" || message.type === "sequentialCollectSearches") {
    const sequential=message.type==="sequentialCollectSearches";
    validateSearchRequest(message.engines)
      .then(() => recoveryStartup).then(()=>globalManagerSettingsReady).then(()=>{
       const taskId=(sequential?"legacy-sequential:":"legacy-open:")+crypto.randomUUID(),generation=Date.now();
       const kind=message.engines.some(engine=>shouldAutoUploadLocalImage(engine,message.value))?"upload":"keyword";
       const action=()=>sequential?sequentialCollectSearches(message.engines,message.value,message.groupTitle):
        openSearches(message.engines,message.value,message.groupTitle,message.background,message.taskId);
       return globalSearchManager.enqueueTask({taskId,generation,isCurrent:()=>true,jobs:[{engine:{id:sequential?"legacy-sequential-group":"legacy-open-group"},kind,run:action}]});
      }).then(result=>{
       if(result.stopped)throw Error("GLOBAL_LEGACY_SEARCH_CANCELLED");
       const row=result.completed?.[0];if(row?.error)throw Error(row.error);
       sendResponse({ok:true,...(row?.value||{})});
      }).catch(error=>sendResponse({ok:false,error:error.message}));
    return true;
  }
  if (message.type === "prepareSelectedImageForUpload") {
    const startedAt=Date.now();
    const taskId=/^[a-zA-Z0-9:_-]{20,90}$/.test(String(message.taskId||""))?message.taskId:crypto.randomUUID();
    const engineId=/^[a-z0-9_-]{2,60}$/.test(String(message.engineId||""))
      ?message.engineId:(_sender.url?.startsWith(chrome.runtime.getURL("popup.html"))?"popup-upload":"gallery-selected");
    const isInline=typeof message.dataUrl==="string";
    const channel=isInline?"INLINE":"REMOTE";
    const trace=(stage,status,errorCode="",result=null)=>{
      if(!taskId)return;
      const metrics=result?{sourceBytes:result.sourceBytes,uploadBytes:result.uploadBytes??result.size,
        sourceWidth:result.sourceWidth,sourceHeight:result.sourceHeight,
        uploadWidth:result.uploadWidth,uploadHeight:result.uploadHeight,
        normalized:result.normalized?1:0,dimensionsVerified:result.dimensionsVerified?1:0}:{};
      void recordBugTraceBatch([{taskId,engineId,stage,status,errorCode,
        count:status==="done"?1:0,durationMs:Date.now()-startedAt,metrics}]);
    };
    trace("SELECTED_IMAGE_PREPARE_STARTED","searching");
    const prepare=isInline
      ?JingSouSelectedImageUpload.prepareInline(message.dataUrl,{toDataUrl:blobToDataUrl})
      :prepareSelectedImageForUpload(message.url,{referencePreview:message.referencePreview===true&&_sender.url?.startsWith(chrome.runtime.getURL("gallery.html"))});
    prepare.then(result=>{
      trace("SELECTED_IMAGE_PREPARED_"+channel,"done","",result);
      sendResponse({ok:true,...result});
    }).catch(error=>{
      const errorCode=JingSouBugChain.code(error?.message||"");
      trace("SELECTED_IMAGE_PREPARE_FAILED","failed",errorCode);
      sendResponse({ok:false,error:error?.message||"图库图片获取失败",errorCode});
    });
    return true;
  }
  if(message?.type==="openManualVisualHandoff"){
    openManualVisualHandoff(message.candidateId,_sender)
      .then(result=>sendResponse({ok:true,...result}))
      .catch(error=>sendResponse({ok:false,error:String(error?.message||error)}));
    return true;
  }
  if(message?.type==='confirmManualVisualResultsPage'){
    confirmManualVisualResultsPage(message,_sender)
      .then(result=>sendResponse({ok:true,...result}))
      .catch(error=>sendResponse({ok:false,error:String(error?.message||error).slice(0,200)}));
    return true;
  }
  if (message.type === "labRunFormalSearch") {
    runLabFormalSearch(message,_sender)
      .then(result=>sendResponse({ok:true,...result}))
      .catch(error=>sendResponse({ok:false,error:error.message||"正式搜索启动失败"}));
    return true;
  }
  if (message.type === "liveCollectSearches") {
    validateSearchRequest(message.engines)
      .then(() => liveCollectSearches(message.engines, message.value, message.groupTitle, message.sourceImage, message.keepTabs === true, message.background !== false, message.customIds || [], message.uploadValue, message.textConstraints, {
        ackOnOpen:message.ackOnOpen===true&&_sender.url?.startsWith(chrome.runtime.getURL("gallery.html")),
        rotation:message.rotation,
        reuseSingle:message.reuseSingle===true&&_sender.url?.startsWith(chrome.runtime.getURL("popup.html")),
        launchKey:message.ackOnOpen===true&&_sender.url?.startsWith(chrome.runtime.getURL("gallery.html"))&&typeof message.requestId==="string"&&/^[0-9a-f-]{36}$/i.test(message.requestId)?String(_sender.tab?.id||_sender.url)+":"+message.requestId:""
      }))
      .then((result) => sendResponse({ ok: true, ...result }))
      .catch((error) => sendResponse({ ok: false, error: String(error?.message || error), code: typeof error?.code === "string" ? error.code : "" }));
    return true;
  }
  if (message.type === "collectExistingEngineResults" || message.type === "collectExistingBingResults") {
    // Legacy Bing requests keep their original no-continuation, no-generation semantics.
    const legacy=message.type === "collectExistingBingResults";
    collectExistingEngineResults(legacy?"bing-visual":message.engineId,message.taskId,message.tabId,legacy?false:message.continuePages === true,undefined,legacy?null:message.createdAt)
      .then(result=>sendResponse({ok:true,...result}))
      .catch(error=>sendResponse({ok:false,error:error.message||"采集失败"}));
    return true;
  }
  if (message.type === "focusGalleryEnginePage") {
    focusGalleryEnginePage(message.taskId,message.engineId,message.createdAt).then(result=>sendResponse({ok:true,...result})).catch(error=>sendResponse({ok:false,error:error.message}));return true;
  }
  if(message.type==="getGlobalSearchManagerSnapshot"||message.type==="controlGlobalSearchManager"){
    const senderUrl=String(_sender.url||"");
    const allowed=["options.html","gallery.html","popup.html","batch.html"].some(path=>senderUrl.startsWith(chrome.runtime.getURL(path)));
    if(_sender.id!==chrome.runtime.id||!allowed){sendResponse({ok:false,error:"GLOBAL_MANAGER_SENDER_INVALID"});return;}
    if(message.type==="getGlobalSearchManagerSnapshot"){sendResponse({ok:true,snapshot:globalSearchManager.snapshot()});return;}
    const action=message.action,taskId=message.taskId,rawGeneration=message.generation,engineId=message.engineId;
    if(action==="enginePriority"&&typeof engineId==="string"){
      const priority=Number(message.priority);
      if(!Number.isFinite(priority)||priority< -100||priority>100){sendResponse({ok:false,error:"GLOBAL_ENGINE_PRIORITY_INVALID"});return;}
      chrome.storage.local.get("searchEnginePriorities").then(async saved=>{
        const priorities=saved.searchEnginePriorities&&typeof saved.searchEnginePriorities==="object"?{...saved.searchEnginePriorities}:{};
        if(priority===0)delete priorities[engineId];else priorities[engineId]=priority;
        await chrome.storage.local.set({searchEnginePriorities:priorities});
        sendResponse({ok:true,result:{changed:globalSearchManager.setEnginePriority(engineId,priority),priority},snapshot:globalSearchManager.snapshot()});
      }).catch(error=>sendResponse({ok:false,error:String(error?.message||error).slice(0,180)}));
      return true;
    }
    if(typeof taskId!=="string"||!isGalleryRetryGeneration(rawGeneration)){sendResponse({ok:false,error:"GLOBAL_TASK_IDENTITY_INVALID"});return;}
    const generation=Number(rawGeneration);
    try{
      let result;
      if(action==="pause")result={accepted:globalSearchManager.pause(taskId,generation)};
      else if(action==="resume")result={accepted:globalSearchManager.resume(taskId,generation)};
      else if(action==="pauseEngine"&&typeof engineId==="string")result=globalSearchManager.pauseEngine(taskId,generation,engineId);
      else if(action==="resumeEngine"&&typeof engineId==="string")result=globalSearchManager.resumeEngine(taskId,generation,engineId);
      else if(action==="cancelEngine"&&typeof engineId==="string")result=globalSearchManager.cancelEngine(taskId,generation,engineId);
      else if(action==="cancel"){
        cancelledInitialSearchKeys.add(initialSearchKey(taskId,generation));
        const retryEntry=[...galleryRetryManagerTasks.entries()].find(([,managerId])=>managerId===taskId);
        if(retryEntry)cancelledGalleryRetryKeys.add(retryEntry[0]);
        result=globalSearchManager.cancel(taskId,generation);
      }
      else if(action==="priority"&&typeof engineId==="string")result={changed:globalSearchManager.setPriority(taskId,generation,engineId,Number(message.priority))};
      else throw Error("GLOBAL_MANAGER_ACTION_INVALID");
      sendResponse({ok:true,result,snapshot:globalSearchManager.snapshot()});
    }catch(error){sendResponse({ok:false,error:String(error?.message||error).slice(0,180)});}
    return;
  }
  if(message.type==="cancelInitialSearch"){
    const taskId=message.taskId,rawCreatedAt=message.createdAt;
    if(_sender.id!==chrome.runtime.id||!Number.isInteger(_sender.tab?.id)||galleryTabs.get(_sender.tab.id)!==taskId||
       typeof taskId!=="string"||!isGalleryRetryGeneration(rawCreatedAt)){
      sendResponse({ok:false,error:"INITIAL_CANCEL_SENDER_OR_IDENTITY_INVALID"});return;
    }
    const createdAt=Number(rawCreatedAt);
    readGalleryTask(taskId).then(task=>{
      if(!galleryGenerationMatches(task,taskId,createdAt))throw Error("SEARCH_TASK_CHANGED");
      cancelledInitialSearchKeys.add(initialSearchKey(taskId,createdAt));
      const result=globalSearchManager.cancel(taskId,createdAt);
      sendResponse({ok:true,cancelRequested:true,queuedCancelled:result.pending||0,active:result.active||0});
    }).catch(error=>sendResponse({ok:false,error:String(error?.message||error)}));
    return true;
  }
  if(message.type==="closeGalleryRetryGroup"||message.type==="pauseGalleryRetryGroup"||message.type==="resumeGalleryRetryGroup"){
    const taskId=message.taskId,rawCreatedAt=message.createdAt;
    if(_sender.id!==chrome.runtime.id||!Number.isInteger(_sender.tab?.id)||galleryTabs.get(_sender.tab.id)!==taskId||typeof taskId!=="string"||!isGalleryRetryGeneration(rawCreatedAt)){
      sendResponse({ok:false,error:"GALLERY_RETRY_GROUP_SENDER_INVALID"});return;
    }
    const createdAt=Number(rawCreatedAt);
    readGalleryTask(taskId).then(task=>{
      if(!galleryGenerationMatches(task,taskId,createdAt))throw Error("SEARCH_TASK_CHANGED");
      const key=galleryRetryGroupKey(taskId,createdAt),group=galleryRetryManagerGroups.get(key);
      if(message.type==="closeGalleryRetryGroup"){
        const closed=closeGalleryRetryManagerGroup(taskId,createdAt);
        sendResponse({ok:true,closed:closed.accepted});return;
      }
      if(message.type==="pauseGalleryRetryGroup"){
        pausedGalleryRetryGroups.add(key);
        const changed=group?globalSearchManager.pause(group.taskId,group.generation):true;
        sendResponse({ok:true,managed:Boolean(group),changed});return;
      }
      pausedGalleryRetryGroups.delete(key);
      const changed=group?globalSearchManager.resume(group.taskId,group.generation):true;
      sendResponse({ok:true,managed:Boolean(group),changed});
    }).catch(error=>sendResponse({ok:false,error:String(error?.message||error)}));
    return true;
  }
  if(message.type==="cancelGalleryEngineRetry"){
    const taskId=message.taskId,engineId=message.engineId,rawCreatedAt=message.createdAt;
    if(_sender.id!==chrome.runtime.id||!Number.isInteger(_sender.tab?.id)||galleryTabs.get(_sender.tab.id)!==taskId||
       typeof taskId!=="string"||typeof engineId!=="string"||!engineId||!isGalleryRetryGeneration(rawCreatedAt)){
      sendResponse({ok:false,error:"RETRY_CANCEL_SENDER_OR_IDENTITY_INVALID"});return;
    }
    const createdAt=Number(rawCreatedAt);
    readGalleryTask(taskId).then(task=>{
      if(!galleryGenerationMatches(task,taskId,createdAt))throw Error("SEARCH_TASK_CHANGED");
      const retryKey=galleryRetryKey(taskId,createdAt,engineId);
      // Fence the retry before looking up its manager task. The queue can be
      // cancelled while retryLiveEngineOnce is still awaiting startup/admission.
      // In that window the manager ID is not registered yet, but the fence
      // must already prevent the later dispatch from starting.
      const managerTaskId=markGalleryRetryCancelled(retryKey);
      if(!managerTaskId){
        sendResponse({ok:true,cancelRequested:true,starting:true,engineId,active:0,pendingCancelled:0});
        return;
      }
      const managed=globalSearchManager.cancelEngine(managerTaskId,createdAt,engineId);
      sendResponse({ok:true,cancelRequested:true,starting:managed.accepted!==true,engineId,active:managed.active||0,pendingCancelled:managed.pending||0});
    }).catch(error=>sendResponse({ok:false,error:String(error?.message||error)}));
    return true;
  }
  if(message?.type==="resumeRetryCheckpoint"){
    let senderAllowed=false;
    try{const url=new URL(_sender.url),base=new URL(chrome.runtime.getURL("tasks.html"));senderAllowed=_sender.id===chrome.runtime.id&&url.origin===base.origin&&url.pathname===base.pathname;}catch{}
    if(!senderAllowed){sendResponse({ok:false,error:"RETRY_RECOVERY_SENDER_INVALID"});return;}
    resumeRetryCheckpoint(message.taskId,message.createdAt,message.engineId)
      .then(result=>sendResponse({ok:true,...result}))
      .catch(error=>sendResponse({ok:false,error:String(error?.message||error).slice(0,180)}));
    return true;
  }
  if (message.type === "retryLiveEngine") {
    retryGalleryEngineOnce(message.engine, message.taskId, message.value,message.rotation,message.createdAt,"shared",_sender?.tab?.id)
      .then((result) => sendResponse({ ok: true, ...result }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }
  if(message?.type==="openBatchItemGallery"){
    openBatchItemGallery(message,_sender).then(result=>sendResponse({ok:true,...result})).catch(error=>sendResponse({ok:false,error:String(error?.message||error)}));return true;
  }
  if (message.type === "batchSearch") {
    validateSearchRequest(message.engines)
      .then(() => batchSearch(message.engines, message.items, message.groupTitle))
      .then((result) => sendResponse({ ok: true, ...result }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }
  if (message.type === "batchKeywordSearch") {
    validateSearchRequest(message.engines)
      .then(() => batchKeywordSearch(message.engines, message.keywords, message.groupTitle))
      .then((result) => sendResponse({ ok: true, ...result }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }
  if (["pauseBatch", "resumeBatch", "cancelBatch", "retryBatchItem", "clearBatch"].includes(message.type)) {
    controlBatchTask(message).then((result) => sendResponse({ ok: true, ...result })).catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }
  if (message.type === "captureVisible") {
    chrome.tabs.captureVisibleTab({ format: "png" })
      .then((dataUrl) => sendResponse({ ok: true, dataUrl }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }
  if (message.type === "startAreaCapture") {
    startAreaCapture()
      .then(() => sendResponse({ ok: true }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }
  if (message.type === "areaSelected") {
    finishAreaCapture(message.rect, _sender.tab)
      .then(() => sendResponse({ ok: true }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }
  if (message.type === "extractPageImages") {
    requireFeature("extractEnabled", "网页图片提取已关闭").then(() => extractPageImages())
      .then((result) => sendResponse({ ok: true, ...result }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }
  if (message.type === "downloadResourcePdf" || message.type === "downloadResourceFile") {
    if(_sender.url?.split("?")[0]!==chrome.runtime.getURL("resource/hub.html")){sendResponse({ok:false,error:"RESOURCE_DOWNLOAD_SENDER_INVALID"});return;}
    (message.type==="downloadResourcePdf"?downloadResourcePdf(message.url):downloadResourceFile(message.url)).then(result=>sendResponse({ok:true,...result}),error=>sendResponse({ok:false,error:String(error?.message||error).slice(0,160)}));return true;
  }
  if (message.type === "downloadImages") {
    downloadImages(message.images || message.urls || [])
      .then((result) => sendResponse({ ok: true, ...result }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }
  if (message.type === "gatherAllPages") {
    requireFeature("extractEnabled", "网页图片提取已关闭").then(() => gatherAllPages(message.startUrl, message.pageTitle))
      .then((result) => sendResponse({ ok: true, ...result }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }
  if (message.type === "f4GatherCurrent") {
    requireFeature("extractEnabled", "网页图片提取已关闭").then(async () => {
      const { shortcutEnabled } = await chrome.storage.local.get("shortcutEnabled");
      if (shortcutEnabled !== true) throw new Error("F4 快捷键未启用");
      return extractPageImages();
    })
      .then((result) => sendResponse({ ok: true, ...result }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }
  if (message.type === "collectSearchResults") {
    requireFeature("extractEnabled", "网页图片提取已关闭").then(() => recoveryStartup).then(async () => {const scope=JSON.stringify((await chrome.storage.local.get("lastSearchTabs")).lastSearchTabs??null);return admitSearchNetwork("legacy-collect:"+crypto.randomUUID(),()=>collectSearchResults(scope));})
      .then((result) => sendResponse({ ok: true, ...result }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }
});

async function requireFeature(key, message) {
  const settings = await chrome.storage.local.get(key);
  if (settings[key] === false) throw new Error(message);
}

async function filterNewSearchEngines(engines=[],allowEmpty=false){
 const {hiddenEngineKeys,customEngines=[],searchByImageEnabled}=await chrome.storage.local.get(["hiddenEngineKeys","customEngines","searchByImageEnabled"]);
 const allowed=jingsouResolveDispatchEngines(engines,ENGINE_CATALOG,customEngines,hiddenEngineKeys);
 if(allowed.some(e=>e.category==="reverse")&&searchByImageEnabled===false)throw Error("以图搜图已关闭");
 if(!allowed.length&&!allowEmpty)throw Error("没有可用的搜索网站（请检查显示／隐藏设置）");
 return allowed;
}
// Shared dispatch boundary: selection resolves once, then saved registry must
// still describe the identical executable definition immediately before use.
async function assertDispatchSnapshot(snapshot){
 const current=await filterNewSearchEngines(snapshot,true);
 if(current.length!==snapshot.length||snapshot.some((e,i)=>JSON.stringify(e)!==JSON.stringify(current[i])))throw Error("引擎配置已变化，请重新选择或继续原断点");
 return current;
}
async function assertEngineVisible(engine){return (await filterNewSearchEngines([engine]))[0];}
// The lab may only select a currently registered built-in definition; research
// candidates and arbitrary executable fields never cross this boundary.
async function runLabFormalSearch(message,sender){
 const senderPath=sender?.url?.split(/[?#]/)[0],allowedSenders=[chrome.runtime.getURL("visual-v4/index.html"),chrome.runtime.getURL("research/v4-visual-lab/index.html")];
 if(sender?.id!==chrome.runtime.id||!allowedSenders.includes(senderPath))throw Error("实验室调用来源无效");
 if(message?.mode==='manual'){
  const request=JingSouLabBridge.manualRequest(JingSouEngineRegistry,V4Expansion,message);
  return openManualVisualHandoff(request.engineId,sender);
 }
 if(typeof message?.engineId!=="string"||!ENGINE_CATALOG.some(e=>e.id===message.engineId))throw Error("正式引擎未登记");
 const [engine]=await filterNewSearchEngines([message.engineId]);
 const {type,value}=JingSouLabBridge.request(engine,message);
 let input=value;
 if(type==="file"){
   const prepared=await JingSouSelectedImageUpload.prepareInline(value,{toDataUrl:blobToDataUrl});
   input=prepared.dataUrl;
 }
 const settings=await chrome.storage.local.get(["openInBackground","openAllEngines"]);
 await assertDispatchSnapshot([engine]);
 return liveCollectSearches([engine],input,"视觉实验室 · 正式搜索",type!=="keyword"?input:"",settings.openAllEngines===true,settings.openInBackground!==false,[],input,null,{ackOnOpen:true});
}
async function validateSearchRequest(engines = []) {
  if (engines.some((engine) => engine.category === "reverse")) {
    await requireFeature("searchByImageEnabled", "以图搜图已关闭");
  }
}


// Only the URLs proved by the learned upload receipt may enter the gallery.
// Bind two independent reads to its exact document; preview links are not originals.
async function collectLearnedUploadCards(tabId,engine,entry,receipt,isCurrent,{onRecovered=()=>{},onPageBound=()=>{},onCheckpoint=async()=>{}}={}){
 const flow=engine.uploadFlow,origin=new URL(entry).origin;
 // Learned upload flows are single-document by default.  Never silently
 // publish a first-page subset when a site reports additional pages unless a
 // versioned pagination contract has been learned and verified separately.
 const paginationEvidence=receipt?.pagination||receipt?.pages||receipt?.pageCount;
 if(paginationEvidence && !flow.paginationContract)
   throw Error("学习上传分页契约未验证；禁止将首屏结果冒充完整采集");
 if(flow.paginationContract){
   const contract=flow.paginationContract;
   if(contract.version!==1||contract.mode!=="observed-next-link"||!Number.isInteger(contract.maxPages)||contract.maxPages<2||contract.maxPages>20)
     throw Error("学习上传分页契约版本或边界未获准");
   if(paginationEvidence && paginationEvidence.pages>contract.maxPages)
     throw Error("学习上传分页超过已验证页数上限");
 }
 if(flow?.navigation){if(receipt?.resultUrl!==flow.navigation.resultUrl||new URL(receipt.resultUrl).origin!==origin||flow.receipt&&(!receipt.businessContractMatched||!receipt.operationAssociationObserved))throw Error("跨文档上传结果路径或业务回执不符");entry=receipt.resultUrl;}else if(receipt?.resultUrl)throw Error("意外上传结果路径");
 if(!flow||receipt?.status!=="new-results-observed"||typeof receipt.documentId!=="string"||!receipt.documentId||!Array.isArray(receipt.stableUrls)||receipt.stableUrls.length>200)throw Error("学习上传结果凭证无效");
 const safe=raw=>{try{if(typeof raw!=="string"||raw.length>8192)return null;const u=new URL(raw);return u.href===raw&&u.origin===origin&&u.protocol==="https:"&&!u.username&&!u.password?u.href:null;}catch{return null;}};
 const cdns=flow.resultRule.coverOrigins||[];
 const safeCover=raw=>typeof raw==='string'&&ResourceCollector.extract(entry,flow.resultRule,raw)===raw;
 const origins=[...new Set([origin,...cdns])].map(o=>o+"/*");
 const proven=new Set(receipt.stableUrls.filter(safe));if(proven.size<2)throw Error("学习上传结果样本不足");
 const observed=new Map();if(flow.resultRule.cover){if(!Array.isArray(receipt.stableCovers)||receipt.stableCovers.length!==proven.size)throw Error('CDN 图片凭证缺失');for(const pair of receipt.stableCovers){if(!Array.isArray(pair)||pair.length!==2||!proven.has(pair[0])||!safeCover(pair[1])||observed.has(pair[0]))throw Error('CDN 图片凭证无效');observed.set(...pair);}}
 // Authorization lookup errors are not read transport errors; never retry them.
 const check=async()=>{try{return await isCurrent()===true&&await chrome.permissions.contains({origins})===true&&await isCurrent()===true;}catch(cause){const error=Error("LEARNED_READ_AUTHORIZATION_UNCERTAIN",{cause});error.code="LEARNED_READ_AUTHORIZATION_UNCERTAIN";throw error;}};
 // Only a read-only execution interruption is recoverable, never a failed proof.
 const read=async()=>{if(!await check())throw Error("搜索任务或授权已变化");let row;
  try{row=await ResourceCollector.executeBound(chrome,tabId,entry,ResourceCollector.extract,[entry,flow.resultRule],{documentId:receipt.documentId,beforeAction:check});}
  catch(error){if(error?.code==="LEARNED_READ_AUTHORIZATION_UNCERTAIN"||/RESULT_CONTEXT_CHANGED|TASK_CHANGED|RULE_CHANGED|TAB_REMOVED|No tab with id|Frame (?:was|is) removed|No frame with id|No document with id|Cannot access contents of|Missing host permission|Cannot access a chrome|页面上下文变化|嵌套采集范围已变化|框架文档已变化|框架文档未就绪或跨来源|框架来源未获核验/i.test(String(error?.message||error)))throw error;const interrupted=Error("LEARNED_READ_INTERRUPTED",{cause:error});interrupted.code="LEARNED_READ_INTERRUPTED";throw interrupted;}
  if(row.documentId!==receipt.documentId||!Array.isArray(row.result)||row.result.length>200||!await check())throw Error("学习上传结果文档已变化");
  const out=new Map(),ambiguous=new Set();for(const r of row.result){if(!proven.has(r?.url)||!safeCover(r.cover)||typeof r.title!=="string"||!r.title.trim())continue;const old=out.get(r.url);if(old&&(old.cover!==r.cover||old.title!==r.title))ambiguous.add(r.url);out.set(r.url,r);}for(const k of ambiguous)out.delete(k);return out;};
 let first,second,recovered=false;
 try{first=await read();second=await read();}
 catch(error){
  if(error?.code!=="LEARNED_READ_INTERRUPTED"||!await check())throw error;
  // Never reuse half of a failed proof, change tab, navigate or upload again.
  const rebound=await ResourceCollector.executeBound(chrome,tabId,entry,()=>location.href,[],{documentId:receipt.documentId,beforeAction:check});
  if(rebound.documentId!==receipt.documentId||rebound.result!==entry||!await check())throw Error("LEARNED_READ_RECOVERY_CONTEXT_CHANGED");
  first=await read();second=await read();recovered=true;
 }
 if(!await check())throw Error("搜索任务或授权已变化");
 const cards=[];for(const [url,r] of second){if(first.get(url)?.cover!==r.cover||first.get(url)?.title!==r.title||flow.resultRule.cover&&observed.get(url)!==r.cover)continue;cards.push({url:r.cover,title:r.title.slice(0,512),sourcePage:url,sourceEngine:engine.name,sourceEngines:[engine.name],width:0,height:0,originalVerified:false});}
 if(recovered&&cards.length)onRecovered();
 if(flow.continuation)await onCheckpoint({cards:structuredClone(cards),entry,documentId:receipt.documentId});
 if(flow.continuation){
  const policy=flow.continuation,seen=new Set([entry]),unique=new Set(cards.map(x=>x.sourcePage));
  let pageUrl=entry,documentId=receipt.documentId;
  try{
  for(let page=1;page<policy.maxPages;page++){
   if(!await check())throw Error('TASK_CHANGED');
   const next=await ResourceCollector.executeBound(chrome,tabId,pageUrl,(selector)=>{
    const links=[...document.querySelectorAll(selector)].filter(el=>el.tagName==='A'&&el.getClientRects().length&&el.getAttribute('aria-disabled')!=='true');
    return links.length===1?links[0].href:null;
   },[policy.nextSelector],{documentId,beforeAction:check});
   if(!next.result)break;
   const target=new URL(next.result);
   if(target.origin!==origin||target.protocol!=='https:'||target.username||target.password||target.hash||seen.has(target.href))break;
   if(!await check())throw Error('TASK_CHANGED');
   await ResourceCollector.navigateBound(chrome,tabId,pageUrl,target.href,documentId);
   const ready=await ResourceCollector.waitNavigationBound(chrome,tabId,pageUrl,target.href,documentId);
   pageUrl=target.href;documentId=ready.documentId;
   if(!documentId||!await check())throw Error('RESULT_CONTEXT_CHANGED');
   seen.add(pageUrl);
   const fetchPage=()=>ResourceCollector.executeBound(chrome,tabId,pageUrl,ResourceCollector.extract,[pageUrl,flow.resultRule],{documentId,beforeAction:check});
   const firstPage=await fetchPage(),secondPage=await fetchPage();
   if(!Array.isArray(firstPage.result)||!Array.isArray(secondPage.result)||firstPage.result.length>200||secondPage.result.length>200)throw Error('LEARNED_PAGE_INVALID');
   const stable=new Map(firstPage.result.map(row=>[row.url,JSON.stringify(row)]));
   for(const row of secondPage.result){if(!safe(row?.url)||!safeCover(row.cover)||typeof row.title!=='string'||!row.title.trim()||stable.get(row.url)!==JSON.stringify(row)||unique.has(row.url))continue;unique.add(row.url);cards.push({url:row.cover,title:row.title.slice(0,512),sourcePage:row.url,sourceEngine:engine.name,sourceEngines:[engine.name],width:0,height:0,originalVerified:false});}
   if(!await check())throw Error('TASK_CHANGED');
   onPageBound({entry:pageUrl,documentId});
   await onCheckpoint({cards:structuredClone(cards),entry:pageUrl,documentId});
  }
  }catch(cause){
   const error=Error('LEARNED_PAGINATION_INTERRUPTED',{cause});
   error.code='LEARNED_PAGINATION_INTERRUPTED';
   // Preserve verified earlier pages for diagnosis, never retry a navigation
   // whose completion is uncertain or certify it against the old document.
   error.partialCards=structuredClone(cards);
   error.lastPage={entry:pageUrl,documentId};
   throw error;
  }
 }
 return cards;
}
async function openCustomReverseSearches(engineIds, value, groupKey = "", groupTitle = "镜搜自定义搜索", sourceUrl, options={}) {
  await requireFeature("searchByImageEnabled", "以图搜图已关闭");
  const engines=options.snapshot|| (await filterNewSearchEngines(engineIds)).filter(isCustomReverseEngine);
  if (!engines.length) throw Error("请先在设置中添加以图搜图网站");

  const results = new Array(engines.length);
  const tabs = [];
  let managerAlive=true;
  const ownerCurrent=async()=>{if(!managerAlive)return false;const current=!options.isCurrent||await options.isCurrent()===true;if(!current)managerAlive=false;return current;};
  const initialGroup=groupKey?await readGalleryTask(groupKey):null;
  const groupCurrent=async()=>{if(!groupKey)return ownerCurrent();const live=await readGalleryTask(groupKey);const current=Boolean(initialGroup&&live&&live.taskId===groupKey&&live.createdAt===initialGroup.createdAt);if(!current){managerAlive=false;return false;}return ownerCurrent();};
  const runCustomEngine=async(engine,index,isCancelled=()=>false,safePoint=()=>false,checkpoint=null)=>{
    let tab,report,status,errorMessage,uploadReceipt=null,entry="",runtimeRun=null,managerJob=null;
    const runtimeAttemptId=crypto.randomUUID(),initialSearchValue=engine.mode==="url"?sourceUrl||value:value;
    const updateRuntime=async(nextStatus,stage,details={})=>{
      if(!groupKey||!initialGroup||typeof options.onRuntime!=="function")return null;
      if(!managerJob){
        let sourceEvidence=[];
        try{
          const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(String(initialSearchValue??"")));
          sourceEvidence=[{kind:"source-input",sha256:Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,"0")).join("")}];
        }catch{}
        const managerGeneration=initialGroup.createdAt,now=Date.now();
        runtimeRun=JingSouTaskRuntime.createEngineRun({taskId:groupKey,taskCreatedAt:managerGeneration,itemIndex:null,
          engineId:engine.id,region:null,attemptId:runtimeAttemptId,engineRunId:JingSouIdentity.engineRunId(groupKey,engine.id),
          managerTaskId,managerGeneration,evidenceRefs:sourceEvidence},now);
        managerJob={version:1,managerTaskId,managerGeneration,galleryTaskId:groupKey,galleryGeneration:managerGeneration,
          engineId:engine.id,itemIndex:null,state:"queued",attemptId:runtimeAttemptId,engineRunId:runtimeRun.engineRunId,
          region:null,runtimeVersion:2,runtime:runtimeRun,updatedAt:now};
        await options.onRuntime(engine,managerJob);
      }
      const receipt=details.uploadResultEvidence||uploadReceipt||null;
      const pageContext=Number.isInteger(details.tabId)&&typeof details.documentId==="string"&&details.documentId
        ?{tabId:details.tabId,documentId:details.documentId}:null;
      const now=Math.max(Date.now(),runtimeRun.updatedAt);
      runtimeRun=JingSouTaskRuntime.transitionFromEngineStatus(runtimeRun,
        {status:nextStatus,stage,uploadResultEvidence:receipt,page:details.page},{
          now,code:details.code||"",pageContext,evidenceRefs:Array.isArray(details.evidenceRefs)?details.evidenceRefs:[]});
      managerJob={...managerJob,state:JingSouTaskRuntime.managerStateFromRun(runtimeRun.state),runtimeVersion:2,runtime:runtimeRun,updatedAt:now};
      await options.onRuntime(engine,managerJob);
      return managerJob;
    };
    const resumed=checkpoint&&checkpoint.version===1&&checkpoint.engineId===engine.id?checkpoint:null;
    try {
      await updateRuntime("pending","QUEUED");
      const isCurrent=async()=>{if(isCancelled()||!await groupCurrent())return false;await assertDispatchSnapshot([engine]);return !isCancelled()&&groupCurrent();};
      const bindCurrentDocument=async(url,expectedDocumentId=null)=>{
        if(!await isCurrent())throw Error("SEARCH_TASK_CHANGED");
        const documentId=await bindSearchPage(tab.id,url,expectedDocumentId);
        if(typeof documentId!=="string"||!documentId||!await isCurrent())throw Error("RESULT_CONTEXT_CHANGED");
        return documentId;
      };
      if(!await isCurrent())throw Error("SEARCH_TASK_CHANGED");
      safePoint(resumed||{version:1,stage:"before-navigation",engineId:engine.id});
      const searchValue = engine.mode === "url" ? sourceUrl || value : value;
      await updateRuntime("searching","ENGINE_PREPARING");
      const definition = customReverseDefinition(engine.mode, engine.home || engine.template, "", engine.uploadSelector, engine.uploadFlow, engine.uploadRule);
      const origin = new URL(definition.home || definition.template).origin;
      if (!await chrome.permissions.contains({origins: [origin + "/*"]})) throw Error("请在扩展的网站访问设置中授权该网站");
      if (definition.mode === "url") {
        const image = new URL(searchValue);
        if (!/^https?:$/.test(image.protocol) || image.username || image.password) throw Error("此网站需要公开的 HTTP(S) 图片网址");
      } else if (!/^data:image\/[^;,]+;base64,/i.test(searchValue)) {
        throw Error("此网站需要图片文件，请先在镜搜中选择本地图片");
      }
      const url = buildEngineUrl(definition, searchValue);
      if (new URL(url).origin !== origin) throw Error("搜图网址超出已授权的网站范围");
      if(resumed&&["after-navigation","before-upload","after-upload"].includes(resumed.stage)){
        if(!Number.isInteger(resumed.tabId)||typeof resumed.entry!=="string"||!resumed.entry)throw Error("CUSTOM_UPLOAD_RESUME_CHECKPOINT_INVALID");
        tab=await chrome.tabs.get(resumed.tabId).catch(()=>null);
        const expectedUrl=typeof resumed.currentUrl==="string"&&resumed.currentUrl?resumed.currentUrl:resumed.entry;
        if(!tab||tab.pendingUrl||tab.url!==expectedUrl)throw Error("CUSTOM_UPLOAD_RESUME_TARGET_CHANGED");
        entry=resumed.entry;
        if(resumed.stage==="after-navigation"||resumed.stage==="before-upload"){
          await waitForTabReady(tab.id,18000);
          const readyTab=await chrome.tabs.get(tab.id).catch(()=>null);
          if(!readyTab||readyTab.pendingUrl||readyTab.status!=="complete"||readyTab.url!==expectedUrl)throw Error("CUSTOM_UPLOAD_RESUME_TARGET_CHANGED");
          if(typeof resumed.documentId!=="string"||!resumed.documentId)throw Error("CUSTOM_UPLOAD_RESUME_DOCUMENT_UNBOUND");
          await bindCurrentDocument(expectedUrl,resumed.documentId);
        }
        if(resumed.stage==="after-upload"){
          if(!resumed.uploadReceipt||typeof resumed.uploadReceipt!=="object")throw Error("CUSTOM_UPLOAD_RESUME_RECEIPT_INVALID");
          uploadReceipt=resumed.uploadReceipt;
          const receiptUrl=uploadReceipt.resultUrl||entry;
          if(expectedUrl!==receiptUrl)throw Error("CUSTOM_UPLOAD_RESUME_RECEIPT_URL_MISMATCH");
          if(uploadReceipt.documentId){
            await waitForTabReady(tab.id,18000);
            const readyTab=await chrome.tabs.get(tab.id).catch(()=>null);
            if(!readyTab||readyTab.pendingUrl||readyTab.status!=="complete"||readyTab.url!==receiptUrl)throw Error("CUSTOM_UPLOAD_RESUME_TARGET_CHANGED");
            await bindCurrentDocument(receiptUrl,uploadReceipt.documentId);
          }else if(definition.uploadFlow)throw Error("CUSTOM_UPLOAD_RESUME_DOCUMENT_UNBOUND");
        }
        const tracked=tabs.find(row=>row.tabId===tab.id);
        if(tracked&&tracked.engineId!==engine.id)throw Error("CUSTOM_UPLOAD_RESUME_IDENTITY_MISMATCH");
        if(!tracked)tabs.push({tabId:tab.id,engineId:engine.id,engineName:engine.name,createdAt:Date.now(),origin});
        if(resumed.stage==="after-upload"&&uploadReceipt)await updateRuntime("searching","UPLOAD_HANDOFF_RETURNED",{uploadResultEvidence:uploadReceipt,tabId:tab.id,documentId:uploadReceipt.documentId||resumed.documentId});
      }else{
        if(!await isCurrent())throw Error("SEARCH_TASK_CHANGED");
        safePoint({version:1,stage:"before-navigation",engineId:engine.id});
        tab = groupKey ? (await createCollectorTab(url, groupKey, groupTitle)).tab :
          await chrome.tabs.create({url, active: tabs.length === 0});
        tabs.push({tabId: tab.id, engineId: engine.id, engineName: engine.name, createdAt: Date.now(), origin});
      }
      if(groupKey&&Number.isInteger(options.gallerySenderTabId)){
        if(!await traceCollectorTab(tab.id,groupKey,engine.id))throw Error("COLLECTOR_GROUP_UNAVAILABLE");
        if(typeof options.onTabCreated==="function")await options.onTabCreated(engine,tab);
      }
      if (definition.mode === "assist") {
        if(!resumed)await waitForTabReady(tab.id,18000);
        if(!entry)entry=(await chrome.tabs.get(tab.id)).url||url;
        // Verify the learned rule and workflow revision before any upload side effect.
        // A stale or revoked rule must stop before handing the image to the remote site.
        let acceptedRule=null;
        let resultCurrent=async()=>await isCurrent();
        if(options.onResult&&definition.uploadFlow){
          acceptedRule=engine.uploadRule?await readCurrentLearnedUploadRule(engine,entry):null;
          resultCurrent=async()=>await isCurrent()===true&&(!acceptedRule||await acceptedRule.isRuleCurrent()===true)&&await isCurrent()===true;
          if(!await resultCurrent())throw Error("LEARNED_UPLOAD_RESULT_RULE_CHANGED");
        }
        if(!uploadReceipt){
          if(!await resultCurrent())throw Error("SEARCH_TASK_CHANGED");
          const beforeTab=await chrome.tabs.get(tab.id).catch(()=>null);
          if(!beforeTab||beforeTab.pendingUrl||beforeTab.status!=="complete"||beforeTab.url!==entry)throw Error("CUSTOM_UPLOAD_RESUME_TARGET_CHANGED");
          let boundDoc=typeof resumed?.documentId==="string"?resumed.documentId:null;
          if(boundDoc)await bindCurrentDocument(entry,boundDoc);
          else boundDoc=await bindCurrentDocument(entry);
          safePoint({version:1,stage:"before-upload",engineId:engine.id,tabId:tab.id,entry,origin,currentUrl:beforeTab.url,documentId:boundDoc});
          await updateRuntime("searching","UPLOAD_HANDOFF_PENDING",{tabId:tab.id,documentId:boundDoc});
          uploadReceipt=await runGuardedUpload(tab.id,engine,entry,
            async actualEntry=>{try{return await fillCustomReverseUpload(tab.id,definition.uploadRule?engine:definition,searchValue,actualEntry,{documentId:boundDoc,isCurrent});}catch(e){if(e.code=== "PRE_HANDOFF_CONTROL_NOT_FOUND")boundDoc=e.documentId;throw e;}},
            isCurrent,fn=>fn(),{resolveEntry:false});
          const afterTab=await chrome.tabs.get(tab.id).catch(()=>null);
          if(!afterTab)throw Error("CUSTOM_UPLOAD_RESUME_TARGET_CHANGED");
          const receiptUrl=uploadReceipt?.resultUrl||entry;
          const receiptDocumentId=uploadReceipt?.documentId||boundDoc;
          if(uploadReceipt?.resultUrl&&(afterTab.pendingUrl||afterTab.status!=="complete"||afterTab.url!==receiptUrl))throw Error("CUSTOM_UPLOAD_RESULT_ROUTE_MISMATCH");
          if(definition.uploadFlow){
            if(!receiptDocumentId||afterTab.pendingUrl||afterTab.status!=="complete"||afterTab.url!==receiptUrl)throw Error("CUSTOM_UPLOAD_RESULT_DOCUMENT_UNBOUND");
            await bindCurrentDocument(receiptUrl,receiptDocumentId);
          }
          safePoint({version:1,stage:"after-upload",engineId:engine.id,tabId:tab.id,entry,origin,currentUrl:afterTab.url||receiptUrl,documentId:receiptDocumentId,uploadReceipt});
          await updateRuntime("searching","UPLOAD_HANDOFF_RETURNED",{uploadResultEvidence:uploadReceipt,tabId:tab.id,documentId:receiptDocumentId});
        }
        if(options.onResult&&definition.uploadFlow){
          // Recheck the same preflight snapshot after upload and throughout collection.
          if(!await resultCurrent())throw Error("LEARNED_UPLOAD_RESULT_RULE_CHANGED");
          let recoveredRead=false,finalPage={entry:uploadReceipt.resultUrl||entry,documentId:uploadReceipt.documentId};
          const cards=await collectLearnedUploadCards(tab.id,engine,entry,uploadReceipt,resultCurrent,{onRecovered:()=>{recoveredRead=true;},onPageBound:page=>{finalPage=page;},onCheckpoint:async page=>{
           if(!await resultCurrent())throw Error('TASK_CHANGED');
           await bindSearchPage(tab.id,page.entry,page.documentId);
           await updateRuntime("searching","COLLECTING",{page:page.page||1,tabId:tab.id,documentId:page.documentId});
           await options.onResult(engine,tab,{...page,isCurrent:resultCurrent,checkpoint:true},'partial');
          }});
          if(!await resultCurrent())throw Error("LEARNED_UPLOAD_RESULT_RULE_CHANGED");
          report={cards,...finalPage,isCurrent:resultCurrent,recoveredRead};
        }
      }else if(!resumed){
        await waitForTabReady(tab.id,18000);
        const currentTab=await chrome.tabs.get(tab.id).catch(()=>null);
        if(!currentTab||currentTab.pendingUrl||currentTab.status!=="complete")throw Error("CUSTOM_SEARCH_TAB_CLOSED");
        const documentId=await bindCurrentDocument(currentTab.url||url);
        safePoint({version:1,stage:"after-navigation",engineId:engine.id,tabId:tab.id,entry:currentTab.url||url,origin,currentUrl:currentTab.url||url,documentId});
      }
      if(!await isCurrent())throw Error("SEARCH_TASK_CHANGED");
      status=definition.mode === "assist" ? (uploadReceipt?.status==="new-results-observed"?uploadReceipt.status:"input-set") : "opened";
    } catch (error) {
      if(error?.code==="MANAGER_SAFE_CHECKPOINT")throw error;
      report=null;status=isCancelled()?"cancelled":tab?"manual":"failed";errorMessage=error.message;
    }
    if(options.onResult&&!isCancelled()&&await groupCurrent()){
      const outcome=await options.onResult(engine,tab,report,status,errorMessage);
      if(outcome&&typeof outcome==="object"){
        if(typeof outcome.status==="string")status=outcome.status;
        if(Object.hasOwn(outcome,"report"))report=outcome.report;
        if(Object.hasOwn(outcome,"error"))errorMessage=outcome.error;
      }
    }
    if(groupKey&&initialGroup&&typeof options.onRuntime==="function"){
      try{
        const imageEvidence=report?.cards?await retryImageSetEvidence(report.cards):null;
        const receiptEvidence=await retryUploadReceiptEvidence(engine.id,uploadReceipt);
        const evidenceRefs=[...(imageEvidence?[{kind:"staged-image-set",sha256:imageEvidence.sha256,count:imageEvidence.count}]:[]),
          ...(receiptEvidence?[receiptEvidence]:[])];
        const runtimeStatus=isCancelled()||status==="cancelled"?"cancelled":
          status==="failed"?"failed":status==="manual"||status==="opened"?"interrupted":
          report?.cards?.length?"partial":status==="new-results-observed"?"searching":status==="input-set"?"searching":"interrupted";
        const runtimeStage=status==="new-results-observed"?"RESULT_READY":status==="input-set"?"UPLOAD_HANDOFF_RETURNED":
          report?.cards?.length?"COLLECTED":status||"MANUAL_REVIEW_REQUIRED";
        await updateRuntime(runtimeStatus,runtimeStage,{uploadResultEvidence:uploadReceipt,evidenceRefs,
          ...(report?.documentId&&Number.isInteger(tab?.id)?{tabId:tab.id,documentId:report.documentId}:{})});
      }catch(e){console.warn("CUSTOM_ENGINE_RUNTIME_PERSIST_FAILED",engine.id,String(e?.message||e).slice(0,120));}
    }
    results[index]={name:engine.name,status,...(errorMessage?{error:errorMessage}:{})};
  };
  const managerTaskId="custom-search:"+String(groupKey||"standalone")+":"+crypto.randomUUID();
  const managerGeneration=Number(initialGroup?.createdAt)||Date.now();
  const managerCurrent=()=>managerAlive;
  const managerJobs=engines.map((engine,index)=>({engine,kind:"upload",domainKey:(()=>{try{return new URL(engine.home||engine.template).hostname.toLowerCase();}catch{return null;}})(),run:({isCancelled,safePoint,checkpoint})=>runCustomEngine(engine,index,isCancelled,safePoint,checkpoint)}));
  const managed=await globalSearchManager.enqueueTask({taskId:managerTaskId,generation:managerGeneration,jobs:managerJobs,isCurrent:managerCurrent});
  const cancelledCustomIds=new Set([...(managed.skipped||[]),...(managed.completed||[]).filter(row=>row.outcome==="cancelled").map(row=>row.engineId)]);
  for(const engineId of cancelledCustomIds){const index=engines.findIndex(row=>row.id===engineId);if(index>=0){const engine=engines[index];results[index]={name:engine.name,status:"cancelled",error:"TASK_CANCELLED"};if(options.onResult&&await groupCurrent())await options.onResult(engine,null,null,"cancelled","TASK_CANCELLED");}}
  if (!groupKey && tabs.length > 1 && await ownerCurrent()) {
    const groupId = await chrome.tabs.group({tabIds: tabs.map(tab => tab.tabId)});
    await chrome.tabGroups.update(groupId, {title: groupTitle, color: "blue"});
  }
  if (tabs.length&&await groupCurrent()) await chrome.storage.local.set({lastSearchTabs: tabs});
  return {results:results.filter(Boolean),stopped:managed.stopped};
}

// Legacy custom upload uses the same document-binding guard as the learner.
// This is an explicit, one-shot input handoff, not proof of site acceptance.
async function readCurrentLearnedUploadRule(engine,entry){
 const id=engine?.id;
 if(typeof id!=='string'||!id)throw Error('LEARNED_UPLOAD_RULE_ID_MISSING');
 const saved=await chrome.storage.local.get('customEngines'),rows=saved.customEngines;
 if(!Array.isArray(rows))throw Error('LEARNED_UPLOAD_RULE_REGISTRY_UNAVAILABLE');
 const matches=rows.filter(x=>x?.id===id);
 if(matches.length>1)throw Error('LEARNED_UPLOAD_RULE_REGISTRY_AMBIGUOUS');
 const current=matches[0];
 if(!current||current.uploadRuleStatus!=='active'||!current.uploadRule||!current.uploadRuleReceipt)throw Error('LEARNED_UPLOAD_RULE_REVOKED_OR_MISSING');
 let entryUrl,snapshotHome,currentHome;try{entryUrl=new URL(entry);snapshotHome=new URL(engine.home);currentHome=new URL(current.home);}catch{throw Error('LEARNED_UPLOAD_RULE_STALE_SNAPSHOT');}
 if(current.category!=='reverse'||current.home!==engine.home||current.uploadSelector!==engine.uploadSelector||JSON.stringify(current.uploadFlow??null)!==JSON.stringify(engine.uploadFlow??null)||JSON.stringify(current.workflowSource??null)!==JSON.stringify(engine.workflowSource??null)||entryUrl.protocol!=='https:'||entryUrl.search||entryUrl.hash||currentHome.protocol!=='https:'||currentHome.origin!==entryUrl.origin||currentHome.pathname!==entryUrl.pathname||currentHome.search||currentHome.hash||currentHome.username||currentHome.password||snapshotHome.protocol!=='https:'||snapshotHome.search||snapshotHome.hash||snapshotHome.origin!==currentHome.origin||snapshotHome.pathname!==currentHome.pathname)throw Error('LEARNED_UPLOAD_RULE_STALE_SNAPSHOT');
 const snapshotKey=JSON.stringify(current);
 const rule=await jingsouVerifyLearnedUploadRule(current.uploadRule,{site:entryUrl.origin,inputSelector:current.uploadSelector});
 const workflowFence=current.workflowSource?await ResourceAdaptive.imageWorkflowExecutionFence(chrome.storage.local,entryUrl.origin,current.workflowSource,current,rule):null;
 const receipt=current.uploadRuleReceipt,history=Array.isArray(current.uploadRuleHistory)?current.uploadRuleHistory:[current.uploadRule];
 if(current.activeUploadRuleRevision!==rule.revision||receipt.ruleId!==rule.ruleId||receipt.revision!==rule.revision||receipt.sha256!==rule.sha256||!history.some(x=>x?.ruleId===rule.ruleId&&x?.revision===rule.revision&&x?.sha256===rule.sha256))throw Error('LEARNED_UPLOAD_RULE_RECEIPT_MISMATCH');
 // A caller holding an older menu snapshot must not silently execute a newer or revoked rule.
 const snapshot=engine.uploadRuleReceipt;
 if(!snapshot||snapshot.ruleId!==receipt.ruleId||snapshot.revision!==receipt.revision||snapshot.sha256!==receipt.sha256||engine.activeUploadRuleRevision!==current.activeUploadRuleRevision)throw Error('LEARNED_UPLOAD_RULE_STALE_SNAPSHOT');
 const isRuleCurrent=async()=>{
  const latest=(await chrome.storage.local.get('customEngines')).customEngines;
  const matching=Array.isArray(latest)?latest.filter(row=>row?.id===id):[];
  return matching.length===1&&JSON.stringify(matching[0])===snapshotKey&&(!workflowFence||await workflowFence.isCurrent()===true);
 };
 if(!await isRuleCurrent())throw Error('LEARNED_UPLOAD_RULE_STALE_SNAPSHOT');
 return {engine:current,rule,isRuleCurrent,receipt:{ruleId:receipt.ruleId,revision:receipt.revision,sha256:receipt.sha256,acceptedAt:receipt.acceptedAt,rollback:receipt.rollback===true}};
}
async function fillCustomReverseUpload(tabId,engine,dataUrl,expectedUrl,options={}){
 await waitForTabReady(tabId,18000);const tab=await chrome.tabs.get(tabId),entry=new URL(tab.url),home=new URL(engine.home);
 if(entry.href!==expectedUrl||engine.uploadFlow&&entry.href!==home.href||entry.origin!==home.origin||entry.pathname!==home.pathname||entry.username||entry.password||tab.pendingUrl)throw Error('自定义上传目标已变化');
 let uploadRule=null,uploadReceipt=null,isRuleCurrent=null;
 if(engine.uploadRule){
  const accepted=await readCurrentLearnedUploadRule(engine,entry.href);
  engine=accepted.engine;uploadRule=accepted.rule;uploadReceipt=accepted.receipt;isRuleCurrent=accepted.isRuleCurrent;
 }
 const callerCurrent=options.isCurrent||(()=>true);
 const bound={...options,...(uploadRule?{uploadRule,uploadRuleReceipt:uploadReceipt,isCurrent:async()=>await callerCurrent()===true&&await isRuleCurrent()===true&&await callerCurrent()===true}:{})};
 if(engine.uploadFlow)return ResourceCollector.withLearnerUploadIntent(chrome.storage.local,navigator.locks,entry.origin,()=>ResourceCollector.executeUploadFlow(chrome,tabId,entry.href,engine.uploadSelector||'',dataUrl,engine.uploadFlow,bound),{releaseVerified:true});
 return ResourceCollector.executeUploadBound(chrome,tabId,entry.href,engine.uploadSelector||'',dataUrl,bound);
}


async function openSearches(engines, value, groupTitle, background = true, taskId = "") {
  engines=await filterNewSearchEngines(engines);
  if(engines.some(isCustomReverseEngine))throw Error("自定义识图请使用专用入口");
  const created = [];
  const searchTabs = [];
  const uploadJobs = [];
  for (let engine of engines) {
    const registered=engine;
    await assertDispatchSnapshot([registered]);
    engine = asLocalUploadEngine(engine, value);
    const url = buildEngineUrl(engine, value);
    const tab = await chrome.tabs.create({ url, active: !background && created.length === 0 });
    if (!tab.id) continue;
    created.push(tab.id);
    searchTabs.push({ tabId: tab.id, engineId: engine.id, engineName: engine.name, createdAt: Date.now() });
    if (shouldAutoUploadLocalImage(engine,value)) {
      uploadJobs.push({tabId: tab.id, engine,registered});
    }
  }
  if (created.length > 1 && chrome.tabs.group) {
    const groupId = await chrome.tabs.group({ tabIds: created });
    await chrome.tabGroups.update(groupId, { title: `镜搜 · ${groupTitle}`, color: "blue", collapsed: background });
  }
  if (searchTabs.length) await chrome.storage.local.set({ lastSearchTabs: searchTabs });
  if (taskId && searchTabs.length) {
    const track = livePublishQueue.catch(() => {}).then(async () => {
      const gallery = await readGalleryTask(taskId);
      if (!gallery || gallery.running) return;
      const entries = Object.fromEntries(searchTabs.map(tab => [tab.engineId, tab.tabId]));
      await writeGalleryTask({...gallery, engineTabs: {...gallery.engineTabs, ...entries}});
    });
    livePublishQueue = track;
    await track;
  }
  await Promise.all(uploadJobs.map(async ({tabId, engine,registered}) => {
    await waitForTabReady(tabId, 25000); // advisory; exact upload guard remains mandatory
    const entry=(await chrome.tabs.get(tabId)).url||"";
    const isCurrent=async()=>{await assertDispatchSnapshot([registered]);return !taskId||Boolean(await readGalleryTask(taskId));};
    let actualEntry=entry;
    const uploadHandoff=await runGuardedUpload(tabId,engine,entry,(url,documentId,directSelector)=>{actualEntry=url;return uploadSearchImage(tabId,engine,value,taskId,isCurrent,false,url,documentId,directSelector);},isCurrent);
    await waitForProviderReadiness(tabId,engine,{local:true,trusted:false,uploadStartUrl:actualEntry,uploadHandoff,mode:"live",isCurrent,query:value});
  }));
  return { count: created.length };
}

async function sequentialCollectSearches(engines, value, groupTitle) {
  engines=await filterNewSearchEngines(engines);
  if(String(value).startsWith("data:image/")||engines.some(e=>e.mode==="assist"))throw Error("旧顺序汇总不执行图片文件交接，请使用主搜索入口");
  if (!engines?.length) throw new Error("没有选择搜索网站");
  const collected = new Map();
  let workerTab;
  let completed = 0;
  try {
    await assertDispatchSnapshot(engines);
    workerTab = await chrome.tabs.create({ url: buildEngineUrl(engines[0], value), active: false });
    for (let index = 0; index < engines.length; index++) {
      const engine = engines[index];
      await assertDispatchSnapshot([engine]);
      if (index) await chrome.tabs.update(workerTab.id, { url: buildEngineUrl(engine, value), active: false });
      await waitForTabReady(workerTab.id, 16000);
      if(isKeywordSearchCategory(engine.category))await ensureKeywordResultRoute(workerTab.id,engine,value);
      await waitForProviderReadiness(workerTab.id,engine,{local:false,trusted:false,uploadStartUrl:(await requireCollectorTab(workerTab.id)).url,mode:"live",query:value,isCurrent:async()=>{await assertDispatchSnapshot([engine]);return true;}});
      try {
        const snapshot=await inspectCollectorSnapshot(workerTab.id, engine);
        if(snapshot?.inspectionError)console.warn("搜索页面检查失败",engine.id,snapshot.inspectionError);
        const outcome=await JingSouSearchContinuation.collect(workerTab.id,engine,createSearchPageAPI(async()=>{await assertDispatchSnapshot([engine]);return true;}),{
        maxPages:5,onPage:async info=>{
          for(const image of info.newImages)appendUnmergedResult(collected,image,engine.id,collected.size);
          if(info.updatedImages?.length)applyContinuationProvenance(collected,info.updatedImages,engine.id);
        }
      });
      if(outcome.visitedPages)completed++;
      } catch (error) { console.warn(`无法采集 ${engine.name}`, error); }
    }
  } finally { if (workerTab?.id) try { await chrome.tabs.remove(workerTab.id); } catch {} }
  const taskId=crypto.randomUUID();
  const snapshot={taskId,pageTitle:`${groupTitle} · 多引擎结果`,pageUrl:"",images:[...collected.values()],createdAt:Date.now(),searchTabs:completed,running:false,engineCategory:engines[0]?.category||"keyword"};
  await publishLegacyGallery(snapshot);
  return {taskId,count:collected.size,engines:completed};
}
// Both legacy aggregate entrypoints now publish named, isolated galleries.
async function publishLegacyGallery(snapshot){
  const {taskId}=snapshot;
  await writeGalleryTask(snapshot,false);
  const saved=await readGalleryTask(taskId);
  if(saved?.taskId!==taskId||saved.createdAt!==snapshot.createdAt||saved.sourceImage!==snapshot.sourceImage||saved.searchValue!==snapshot.searchValue||saved.images?.length!==snapshot.images.length)throw Error("旧汇总结果及参考图保存未确认");
  const tab=await chrome.tabs.create({url:`${chrome.runtime.getURL("gallery.html")}?task=${encodeURIComponent(taskId)}`,active:true});
  if(!Number.isInteger(tab?.id))throw Error("旧汇总图库打开未确认");
  galleryTabs.set(tab.id,taskId);
}

// Extract only visible, explicit "next" links from an already loaded result page.
// Script runs in the page's isolated world; pagination URLs are validated by
// JingSouSearchContinuation.nextPage() before document-bound navigation.
async function inspectResultPagination(tabId,expectedUrl,{documentId=null}={}){
  const current=await requireCollectorTab(tabId),expected=expectedUrl||current.url;
  if(!expected||current.url!==expected||current.pendingUrl&&current.pendingUrl!==expected)throw Error("RESULT_CONTEXT_CHANGED");
  const [record]=await executePageScript(tabId,{expectedUrl:expected,documentId},{target:{tabId},func:JingSouSearchContinuation.inspectLinks,args:[expected]});
  const after=await requireCollectorTab(tabId);
  if(!record||record.frameId!==0||after.url!==expected||after.pendingUrl&&after.pendingUrl!==expected)throw Error("RESULT_CONTEXT_CHANGED");
  return record.result;
}
async function advanceSearchResultContent(tabId,engine,context={}){
  const expectedUrl=context?.url||((await requireCollectorTab(tabId)).url||"");
  if(!expectedUrl||(await requireCollectorTab(tabId)).url!==expectedUrl)throw Error("RESULT_CONTEXT_CHANGED");
  const lensUrl=engine.id.startsWith("google-lens")?(await requireCollectorTab(tabId)).url:"";
  if(lensUrl&&!JingSouResultReadiness.resultRoute(engine.id,lensUrl))return {advanced:false,reason:"NOT_SEARCH_RESULT_PAGE"};
  let expectedHost="";
  try{expectedHost=new URL(engine.template||engine.home||"").hostname.toLowerCase();}catch{}
  const [{result}]=await executePageScript(tabId,{expectedUrl,documentId:context.documentId},{target:{tabId},func:async(engineId,engineCategory,expectedHost,lensUrl,expectedUrl,continuationPolicy,expectedDynamicMode)=>{
    if(location.href!==expectedUrl)throw Error("RESULT_CONTEXT_CHANGED");
    if(lensUrl&&location.href!==lensUrl)throw Error("RESULT_CONTEXT_CHANGED");
    const host=location.hostname.toLowerCase();
    // Only interact with recognized image-result engines, never arbitrary pages.
    const normalizedCategory=engineCategory==="design"?"keyword":engineCategory;
    const allow=Boolean(expectedHost)&&["keyword","reverse"].includes(normalizedCategory);
    const trustedHost=/(^|\.)bing\.com$/.test(host)||/(^|\.)yandex\.(?:com|ru|kz|by|ua|uz|az|ge|md|com\.am|com\.tr)$/.test(host)||host==="ya.ru"||/(^|\.)sogou\.com$/.test(host)||/(^|\.)google\.(?:com|com\.hk|co\.jp|co\.uk|de|fr|ca|com\.au)$/.test(host);
    // Match a configured source, not an arbitrary page or an unrelated host.
    // Some Yandex / Google links redirect to allowed regional result domains.
    const pinterest = /^pinterest-lens(?:-(?:us|uk|de|fr|jp))?$/.test(engineId) && /^(?:in|www|uk|de|fr|jp)\.pinterest\.com$/.test(host);
    const sameConfiguredHost=Boolean(expectedHost&&host===expectedHost);
    if(!allow||!(pinterest||sameConfiguredHost||trustedHost&&/^(?:bing|yandex|sogou|google)/.test(engineId)))
      return {advanced:false,reason:"ENGINE_NOT_SUPPORTED"};
    const path=location.pathname.toLowerCase();
    const resultRoute=normalizedCategory==="keyword"
      ? (location.search.length>1||/\/(search|results|pics|images|i)(?:\/|$)/.test(path))
      : pinterest
        ? /^\/(?:lens-search|search|visual-search|lens)(?:\/|$)/.test(path)
        : engineId==="3d66-image"
          ? /^\/sotu\/search_result\/index(?:\/|$)/.test(path) && new URLSearchParams(location.search).has("file_img")
          : engineId==="lenso"
        ? /\/(?:[a-z]{2}\/)?results\//.test(path)
        : engineId.startsWith("yandex")
          ? /^\/(?:images|gorsel)\/search(?:\/|$)/.test(path)
          : engineId.startsWith("bing")
            ? /\/images\/search|\/search/.test(path)
            : engineId.startsWith("sogou")
              ? /^\/ris(?:\/|$)/.test(path)
              : /\/(?:search|results|matches)(?:\/|$)/.test(path);
    if(!resultRoute)return {advanced:false,reason:"NOT_SEARCH_RESULT_PAGE"};
    const bodyText=(document.body?.innerText||"").slice(0,2000);
    if(/captcha|verify you are human|请完成验证|人机验证|访问受限|机器人验证/i.test(bodyText))
      return {advanced:false,reason:"SITE_REQUIRES_VERIFICATION"};
    const cards=pinterest ? "a[href*='/pin/'] img,[data-test-id=pinWrapper]:has(a[href*='/pin/']):has(img)" : normalizedCategory==="keyword"
      ? "img[src],img[data-src],[data-src],[data-original],a.iusc,[data-imgurl],.serp-item"
      : engineId.startsWith("yandex")
        ? ".serp-item,[data-bem],[class*='Cbir'],[class*='cbir']"
      : engineId.startsWith("bing")
        ? "a.iusc,[data-itemid],[class*='imgpt'],[class*='visual'][class*='result']"
        : engineId.startsWith("sogou")
          ? ".img-cell,.img-card,[data-imgurl],.result-item"
          : "[data-id],[data-result-id],[class*='result'] img";
    const count=()=>document.querySelectorAll(cards).length;
    const containers=[document.scrollingElement||document.documentElement,...document.querySelectorAll("main,[role=main],.serp-list,.serp-list__items,.results,.scroll-container,[data-test-id*=scroll i],[class*=scrollContainer i]")];
    const root=containers.filter(Boolean).filter(el=>{
      const style=getComputedStyle(el);
      return el===document.scrollingElement||el===document.documentElement||
        (/auto|scroll/.test(style.overflowY)&&el.scrollHeight>el.clientHeight+100);
    }).sort((a,b)=>(b.scrollHeight-b.clientHeight)-(a.scrollHeight-a.clientHeight))[0]||
      document.scrollingElement||document.documentElement;
    const before=count(),height=root.scrollHeight;
    if(pinterest && !before)return {advanced:false,reason:"NOT_SEARCH_RESULT_PAGE"};
    const visible=el=>{
      const rect=el.getBoundingClientRect(),css=getComputedStyle(el);
      return rect.width>0&&rect.height>0&&css.display!=="none"&&css.visibility!=="hidden"&&!el.disabled&&!el.closest('[hidden],[aria-hidden="true"],[aria-disabled="true"],form');
    };
    let mode="infinite-scroll",moved=false;
    // Restrict to explicit load-more labels on buttons. Never click arbitrary links,
    // login, consent dialogs, or upload controls.
    const lens=engineId.startsWith("google-lens");
    const lenso=engineId==="lenso";
    const scrollOnly=continuationPolicy==="scroll-only";
    const expandOnly=continuationPolicy==="expand-only"&&lenso;
    const expandThenScroll=continuationPolicy==="expand-then-scroll"&&lenso;
    const allMoreControls=document.querySelectorAll("button,[role=button]");
    // An incomplete probe cannot establish uniqueness: do not click or scroll.
    if(allMoreControls.length>(lens?1200:400))return {advanced:false,reason:"DYNAMIC_PROBE_TRUNCATED"};
    const moreCandidates=[...allMoreControls].filter(el=>{
      if(!visible(el))return false;
      const label=(el.getAttribute("aria-label")||el.innerText||el.textContent||"").trim().slice(0,90);
      if(expandThenScroll||expandOnly)return /^(?:show more|显示更多|查看更多|もっと見る|더 보기|mostrar más|mostrar mais)$/i.test(label);
      if(lens)return /^(?:查看更多结果|查看更多图片|显示更多结果|加载更多结果|更多图片|更多搜索结果|show more results|show more images|more images|more results)$/i.test(label);
      return /^(?:加载更多|显示更多|更多图片|更多结果|查看更多|查看更多结果|显示更多结果|加载更多结果|更多搜索结果|load more|show more|show more results|load more images|more images|показать ещё|показать еще|mehr anzeigen|afficher plus|もっと見る|더 보기|daha fazla göster|mostrar más|mostrar mais)$/i.test(label);
    });
    // A translated label can occur in several widgets. Only click a unique candidate.
    if(!scrollOnly&&moreCandidates.length>1)return {advanced:false,reason:expandThenScroll||expandOnly?"AMBIGUOUS_SITE_EXPANSION":"AMBIGUOUS_DYNAMIC_CONTROL"};
    if(expandOnly&&moreCandidates.length===0)return {advanced:false,reason:"SITE_PANEL_CONTINUATION_MANUAL"};
    const more=moreCandidates.length===1?moreCandidates[0]:null;
    if(location.href!==expectedUrl)throw Error("RESULT_CONTEXT_CHANGED");
    const willClick=Boolean(!scrollOnly&&more&&(!lens||expandThenScroll||expandOnly||root.scrollTop>=root.scrollHeight-root.clientHeight-8));
    // During restart replay, check the recorded action before any DOM write.
    if(expectedDynamicMode!==null&&expectedDynamicMode!==undefined&&expectedDynamicMode!==(willClick?"load-more":"infinite-scroll"))return {advanced:false,reason:"DYNAMIC_REPLAY_MODE_CHANGED"};
    if(willClick){more.click();mode="load-more";moved=true;}
    else {
      // Trigger one bounded scroll step in the existing document. No synthetic
      // navigation or guessed page query parameters.
      const beforeY=root.scrollTop;
      // Trigger the actual result-list sentinel rather than repeatedly moving
      // one viewport from the top (the former could never reach a tall list).
      const viewport=root.clientHeight||innerHeight;
      const end=Math.max(0,root.scrollHeight-viewport);
      const destination=pinterest||lens
        ? beforeY+Math.max(1,Math.round(viewport*0.72))
        : Math.max(beforeY+viewport,end-Math.max(100,viewport*0.35));
      root.scrollTop=Math.min(end,destination);
      moved=root.scrollTop>beforeY;
      root.dispatchEvent(new Event("scroll",{bubbles:true}));
      if(!moved)return {advanced:false,reason:end<=0?"NO_SCROLL_SURFACE":"SCROLL_AT_END"};
    }
    const waitInterval=pinterest?450:650,waitCount=pinterest?4:5;
    for(let i=0;i<waitCount;i++){
      await new Promise(resolve=>setTimeout(resolve,waitInterval));
      if(location.href!==expectedUrl)throw Error("RESULT_CONTEXT_CHANGED");
      if(count()>before||root.scrollHeight>height+50)return {advanced:true,mode};
    }
    // Lazy and virtualized grids can replace cards in place without changing
    // DOM count or scroll height. If we actually moved or clicked, let the
    // extractor run once more and compare original-URL identities itself.
    return moved?{advanced:true,mode,unverifiedDomChange:true}
      :{advanced:false,reason:"DYNAMIC_NO_CHANGE"};
  },args:[engine.id,engine.category,expectedHost,lensUrl,expectedUrl,context.continuationPolicy||"legacy-guarded",context.expectedDynamicMode??null]});
  const after=await requireCollectorTab(tabId);
  if(after.url!==expectedUrl||after.pendingUrl&&after.pendingUrl!==expectedUrl)throw Error("RESULT_CONTEXT_CHANGED");
  return result; // Keep malformed/falsy receipts visible to the continuation guard.
}
async function requireCollectorTab(tabId){
  let tab;
  try{tab=await chrome.tabs.get(tabId);}
  catch(error){
    if(/No tab with id|No tab with id:|Tab not found|Invalid tab ID/i.test(String(error?.message||error)))
      throw new Error("SEARCH_TAB_REMOVED: 搜索标签页已关闭或被浏览器移除；已停止操作旧 tab ID，避免误写图库");
    throw error;
  }
  if(!tab?.id)throw new Error("SEARCH_TAB_REMOVED: 搜索标签页不存在");
  return tab;
}
async function createUploadResultSession(taskId,tabId,engine,entryUrl,isCurrent){
  if(!["google","bing","yandex","pinterest","sogou"].includes(JingSouEngineCapabilities.describe(engine).family)&&engine.id!=="baidu")return null;
  await assertUploadTarget(tabId,entryUrl,isCurrent);
  // On same-address SPA entries, snapshot old visible results BEFORE upload.
  const priorRoute=JingSouResultReadiness.resultRoute(engine.id,entryUrl);
  // A positively identified empty Lens entry is not an old result gallery.
  // Do not skip baseline on a real result surface or a failed DOM probe.
  let emptyLens=false;
  if(priorRoute&&/^pinterest-lens(?:-(?:us|uk|de|fr|jp))?$/.test(engine.id)){
    try{
      const [{result}]=await executeReadAfterNavigation(tabId,()=>chrome.scripting.executeScript({target:{tabId},func:()=>{
        const text=String(document.body?.innerText||"");
        const red=[...document.querySelectorAll("button,[role=button]")].some(n=>/^(?:搜索新图片|搜尋新圖片|search (?:for )?(?:a )?new image|neues bild suchen|rechercher une nouvelle image|新しい画像を検索)$/i.test(String(n.textContent||"").trim())&&n.getClientRects().length);
        const entry=red||Boolean(document.querySelector('input[type="file"][data-test-id="lens-file-upload"],input#lens-file-upload'))||
          /上传图片进行搜索|上傳圖片進行搜尋|upload (?:an? )?image to search|出了点问题|我们暂时无法显示任何结果|something went wrong|can't show any results/i.test(text);
        const cards=Boolean(document.querySelector('[data-test-id="pin"],[data-test-id="pinWrapper"],a[href*="/pin/"]'));
        return entry&&!cards;
      }}),{attempts:4,delayMs:500});
      emptyLens=result===true;
    }catch{}
  }
  let baseline=[];
  if(priorRoute&&!emptyLens){
    let read=false;
    for(let attempt=0;attempt<3;attempt++){
      await assertUploadTarget(tabId,entryUrl,isCurrent);
      try{baseline=await collectImagesFromTab(tabId,engine,{primeScroll:false});read=true;break;}
      catch(error){
        await assertUploadTarget(tabId,entryUrl,isCurrent);
        if(attempt<2){void recordBugTraceBatch([{taskId,engineId:engine.id,stage:"UPLOAD_BASELINE_RECHECK",status:"searching"}]);await new Promise(r=>setTimeout(r,650*(attempt+1)));}
      }
    }
    if(!read)throw Error("UPLOAD_BASELINE_READ_FAILED: 旧结果页未能安全读取，停止上传");
  }
  await assertUploadTarget(tabId,entryUrl,isCurrent);
  return JingSouUploadResultSession.make({taskId,tabId,engineId:engine.id,entryUrl,baseline,
    isCurrent,readTab:requireCollectorTab,readDocument:bindSearchPage,identity:JingSouSearchContinuation.identity,
    projectReceipt:typeof JingSouManualHandoff!=='undefined'?JingSouManualHandoff.continueFormalReceipt:null,
    validImage:JingSouResultConfirmation.validImage,resultRoute:(id,url)=>{
      if(!JingSouResultReadiness.resultRoute(id,url))return false;
      if(JingSouEngineCapabilities.describe(engine).family!=="pinterest")return true;
      const actual=new URL(url),entry=new URL(entryUrl);
      return /^(?:in|www|uk|de|fr|jp)\.pinterest\.com$/.test(actual.hostname)&&actual.protocol==="https:"&&!actual.username&&!actual.password&&!actual.port;
    }});
}
async function bindSearchPage(tabId,url,documentId=null){
  const receipt=await ResourceCollector.executeBound(chrome,tabId,url,()=>location.href,[],{documentId});
  if(typeof receipt?.documentId!=="string"||!receipt.documentId||documentId&&documentId!==receipt.documentId)throw Error("RESULT_CONTEXT_CHANGED");
  if(typeof traceCollectorDocument==="function")await traceCollectorDocument(tabId,receipt.documentId);
  return receipt.documentId;
}
function createSearchPageAPI(isCurrent=null){
  const api={
    currentUrl:async tabId=>(await requireCollectorTab(tabId)).url||"",
    // Diagnostic-only probe after a strict context fence fails. It records an
    // opaque reference to a verified replacement Document; it never rebinds or resumes collection.
    contextProbe:async(tabId,expectedUrl,expectedDocumentId)=>{
      const attemptCurrent=async()=>{
        if(typeof isCurrent!=="function")return true;
        try{return await isCurrent()===true;}catch{return false;}
      };
      if(!await attemptCurrent())return "ATTEMPT_CHANGED";
      const owner=collectorTabOwners.get(tabId);
      const tab=await chrome.tabs.get(tabId).catch(()=>null);
      if(!await attemptCurrent()||collectorTabOwners.get(tabId)!==owner)return "ATTEMPT_CHANGED";
      if(!tab||tab.id!==tabId)return "TAB_REMOVED";
      if(tab.pendingUrl)return "NAVIGATION_PENDING";
      if(tab.url!==expectedUrl)return "URL_CHANGED";
      if(tab.status!=="complete")return "PAGE_LOADING";
      try{
        const receipt=await ResourceCollector.executeBound(chrome,tabId,expectedUrl,()=>location.href,[]);
        // A cancelled/replaced caller lease or tab owner must never let this
        // late diagnostic write a Document ref into an abandoned attempt.
        if(!await attemptCurrent()||collectorTabOwners.get(tabId)!==owner)return "ATTEMPT_CHANGED";
        if(typeof receipt?.documentId!=="string"||!receipt.documentId)return "DOCUMENT_UNREADABLE";
        if(expectedDocumentId&&receipt.documentId!==expectedDocumentId){
          if(typeof traceCollectorDocument==="function"){
            try{await traceCollectorDocument(tabId,receipt.documentId);}catch{}
          }
          return "DOCUMENT_REPLACED";
        }
        return "DOCUMENT_STABLE";
      }catch{
        if(!await attemptCurrent()||collectorTabOwners.get(tabId)!==owner)return "ATTEMPT_CHANGED";
        return "DOCUMENT_UNREADABLE";
      }
    },
    bindPage:bindSearchPage,
    collect:(tabId,engine,context)=>context?.singleRead===true
      ?collectImagesFromTab(tabId,engine,{primeScroll:true,expectedUrl:context.expectedUrl,documentId:context.documentId})
      :collectImagesWithStability(tabId,engine,{
      primeScroll:context?.mode==="first"||(!/^pinterest-lens(?:-(?:us|uk|de|fr|jp))?$/.test(engine.id)&&context?.mode==="next-link")||(engine.id.startsWith("google-lens")&&context?.mode==="load-more"),
      // Pinterest continuation already advances one bounded viewport per page.
      // Re-running the 14-step full sweep after every advance duplicated work.
      resumeSweep:/^(google-lens|bing-visual)/.test(engine.id)&&["load-more","infinite-scroll"].includes(context?.mode),
      onIntermediate:context?.onIntermediate,expectedUrl:context?.expectedUrl,documentId:context?.documentId
    }),
    pagination:inspectResultPagination,
    advanceDynamic:advanceSearchResultContent,
    navigate:(tabId,url,expected,{documentId=null}={})=>ResourceCollector.navigateBound(chrome,tabId,expected,url,documentId),
    ready:(tabId,next,previous,{documentId=null}={})=>ResourceCollector.waitNavigationBound(chrome,tabId,previous,next,documentId),
    delay:()=>new Promise(resolve=>setTimeout(resolve,900))
  };
  if(!isCurrent)return api;
  // Use the same guard for navigation, dynamic click, reads and document
  // binding. Checking only on publication leaves a stale click window.
  return Object.fromEntries(Object.entries(api).map(([key,fn])=>[key,async(...args)=>{
    if(!await isCurrent())throw Error("TASK_CHANGED");
    const result=await fn(...args);
    if(!await isCurrent())throw Error("TASK_CHANGED");
    return result;
  }]));
}

// Single-page legacy and manual collection share the same strict document
// receipt and caller ownership guard, without changing their sampling policy.
async function readBoundSearchPage(api,tabId,engine,expectedUrl,{singleRead=false,onBound=null}={}){
  const documentId=await api.bindPage(tabId,expectedUrl);
  const images=await api.collect(tabId,engine,{mode:"first",expectedUrl,documentId,singleRead});
  await api.bindPage(tabId,expectedUrl,documentId);
  onBound?.(documentId);
  return images;
}

// Yandex CBIR result cards appear asynchronously after the browser reports
// document load. This waits for the same real image parser used by manual
// Shift+right-click, without interpreting the upload homepage as a result.
async function waitForYandexFirstResults(tabId,engine,timeoutMs=95000,{handoffStatus="",session=null,onEvidence=()=>{},onLanding=null,budget=null}={}){
  if(!engine?.id?.startsWith("yandex")||engine.category!=="reverse")
    throw Error("YANDEX_INVALID_ENGINE");
  const startedAt=Date.now();let deadline=startedAt+timeoutMs;
  const hardDeadline=startedAt+(engine.id==='yandex-tr'?Math.max(timeoutMs,95000):timeoutMs);
  let routeBudgetGranted=false;
  let last="等待 Yandex CBIR 结果页";
  let sawResultRoute=false,landingSince=0,kzEntrySeen=false,trDocumentRetried=false,reboundReceipt=null;
  while(budget?budget.open():Date.now()<deadline){
    await budget?.check();
    if(session)await session.current();
    const tab=await chrome.tabs.get(tabId).catch(()=>null);
    if(!tab)throw Error("SEARCH_TAB_REMOVED: Yandex 结果标签页已关闭");
    // A recognized pending/result route is only progress evidence, never a publish receipt.
    // The short budget is for a stalled entry. A recognized TR result route
    // earns the existing full rendering budget, but successful reads return immediately.
    const observedRoute=tab.pendingUrl||tab.url||"";
    budget?.observe({route:JingSouResultReadiness.resultRoute(engine.id,observedRoute),loading:tab.status==="loading"||!!tab.pendingUrl});
    if(!budget&&engine.id==="yandex-tr"&&!routeBudgetGranted&&JingSouResultReadiness.resultRoute(engine.id,observedRoute)){
      routeBudgetGranted=true;deadline=hardDeadline;
    }
    if(session&&(tab.pendingUrl||tab.status!=="complete")){await (budget?budget.pause(650):new Promise(resolve=>setTimeout(resolve,650)));continue;}
    // A verified replacement is a specific document, not permission to
    // capture another document or a different CBIR route on the next turn.
    if(reboundReceipt&&tab.url!==reboundReceipt.url)throw Error("RESULT_CONTEXT_CHANGED");
    if(JingSouResultReadiness.resultRoute(engine.id,tab.url||"")){
      if(!sawResultRoute){sawResultRoute=true;onEvidence("YANDEX_RESULT_ROUTE_OBSERVED",{});}
      let receipt=null;
      try{
        receipt=await session?.capture?.(tab.url,reboundReceipt?.documentId);
        let parsed=await collectImagesFromTab(tabId,engine,{primeScroll:false,...(receipt?.documentId?{expectedUrl:receipt.url,documentId:receipt.documentId}:{})});
        if(session)parsed=await session.accept(parsed,tab.url,receipt);
        const validated=JingSouResultConfirmation.check({
          engineId:engine.id,route:true,images:parsed
        });
        if(validated.confirmed){
          if((await requireCollectorTab(tabId)).url!==tab.url)throw Error("RESULT_CONTEXT_CHANGED");
          if(session)await session.assertPublish();
          return {ready:true,parsed:validated.count,resultUrl:tab.url,
            images:parsed.filter(image=>JingSouResultConfirmation.validImage(image)&&(!image.engineId||image.engineId===engine.id))};
        }
        last="已进入 CBIR 结果页，但图片尚未渲染";
      }catch(error){
        if(/RESULT_NAVIGATION_PENDING/.test(String(error?.message||error))){await (budget?budget.pause(650):new Promise(resolve=>setTimeout(resolve,650)));continue;}
        if(engine.id==="yandex-tr"&&!trDocumentRetried&&receipt?.documentId&&/RESULT_CONTEXT_CHANGED/.test(String(error?.message||error))&&typeof session?.confirmUnpublishedDocumentReplacement==="function"){
          const replacement=await session.confirmUnpublishedDocumentReplacement(receipt);
          if(replacement?.documentId&&replacement.url===receipt.url){reboundReceipt=replacement;trDocumentRetried=true;onEvidence("YANDEX_RESULT_DOCUMENT_REBOUND",{});await budget?.check();continue;}
        }
        if(/SEARCH_TAB_REMOVED|SEARCH_TAB_CLOSED|TASK_CHANGED|RESULT_CONTEXT_CHANGED/.test(String(error?.message||error)))throw error;
        last="CBIR 结果页渲染中："+String(error?.message||error).slice(0,100);
      }
    }else {
      last="尚未进入 Yandex CBIR 结果地址";
      if((engine.id==="yandex-kz"||engine.id==="yandex-kz-reverse-images")&&!kzEntrySeen&&allowedRegionalEntry(engine,tab.url)){
        kzEntrySeen=true;onEvidence("YANDEX_KZ_ENTRY_OBSERVED",{});
      }
      if(onLanding&&Date.now()-startedAt>=12000&&await onLanding()){
        if(!landingSince){landingSince=Date.now();onEvidence("YANDEX_TR_LANDING_DETECTED",{});}
        if(Date.now()-landingSince>=4000)throw Error("YANDEX_TR_LANDING_STUCK: 官方示意图持续显示，未进入结果页");
      }else landingSince=0;
    }
    // Only a rejected/empty trusted upload can fast-fail. A changed route,
    // replaced input or confirmed file acceptance continues normal waiting.
    if(handoffStatus==="input-empty-unverified"&&!sawResultRoute&&
       Date.now()-startedAt>=12000)
      throw Error("YANDEX_UPLOAD_NOT_CONFIRMED: 文件输入仍为空且12秒内没有识图结果地址；已停止95秒无效等待");
    await (budget?budget.pause(650):new Promise(resolve=>setTimeout(resolve,650)));
  }
  if(sawResultRoute){const snap=await inspectCollectorSnapshot(tabId,engine);onEvidence("YANDEX_RESULT_MEDIA_PENDING",snap||{});}
  else if(engine.id==="yandex-kz"||engine.id==="yandex-kz-reverse-images")onEvidence("YANDEX_KZ_ROUTE_PENDING",{});
  throw Error((sawResultRoute?"YANDEX_RESULT_MEDIA_TIMEOUT":"YANDEX_FIRST_RESULTS_TIMEOUT")+": "+last);
}
// R3.10: explicit Turkish landing artwork is a non-result surface.
// This exception to read-only recovery is limited to one new handoff.
async function inspectYandexTrLanding(tabId,isCurrent){
  if(!await isCurrent())throw Error("TASK_CHANGED");
  const tab=await requireCollectorTab(tabId),u=new URL(tab.url);
  if(u.protocol!=="https:"||!["yandex.com.tr","www.yandex.com.tr"].includes(u.hostname)||
    u.pathname!=="/gorsel/search"||u.searchParams.get("rpt")!=="imageview"||
    JingSouResultReadiness.resultRoute("yandex-tr",tab.url))return null;
  if(tab.pendingUrl||tab.status!=="complete")return null;
  const rows=await chrome.scripting.executeScript({target:{tabId,frameIds:[0]},func:()=>{
    const svg=document.querySelector("svg.CbirLandingPage-Image");
    const text=(document.body?.innerText||"").slice(0,12000);
    const visible=svg&&svg.getBoundingClientRect().width>0&&svg.getBoundingClientRect().height>0&&getComputedStyle(svg).visibility!=="hidden"&&getComputedStyle(svg).display!=="none";
    const busy=Boolean(document.querySelector('[aria-busy="true"],[role="progressbar"]'))||/yükleniyor|yükleme devam ediyor|uploading|正在上传|正在上傳/i.test(text);
    const blocked=Boolean(document.querySelector('iframe[src*="captcha"],input[type="password"],[id*="captcha" i]'))||/captcha|verify you are human|access denied|robot olmadığınızı|insan olduğunuzu|人机验证/i.test(text);
    return {landing:Boolean(visible),busy,blocked,complete:document.readyState==="complete"};
  }}).catch(()=>[]);
  const row=Array.isArray(rows)&&rows.length===1?rows[0]:null,result=row?.result;
  if(!await isCurrent())throw Error("TASK_CHANGED");
  if(!result?.landing||!result.complete||result.busy||result.blocked||row.frameId!==0||typeof row.documentId!=="string"||!row.documentId)return null;
  const documentId=await bindSearchPage(tabId,tab.url,row.documentId);
  const after=await requireCollectorTab(tabId);
  if(!await isCurrent()||after.url!==tab.url||after.pendingUrl||after.status!=="complete"||documentId!==row.documentId)throw Error("RESULT_CONTEXT_CHANGED");
  return {url:tab.url,documentId};
}
async function readinessWithYandexTrRetry(tabId,engine,ctx,{taskId,value,isCurrent,withFocus=fn=>fn()}){
  let session=ctx.session;
  let retried=false;
  const run=async()=>{
    const result=await waitForProviderReadiness(tabId,engine,{...ctx,session,isCurrent,query:value,
      onLanding:engine.id==="yandex-tr"&&ctx.local?async()=>{
        if(!session||!ctx.uploadHandoff||!await isCurrent())return false;
        return await inspectYandexTrLanding(tabId,isCurrent);
      }:null});
    if(retried)ctx.onEvidence?.("YANDEX_TR_REUPLOAD_SUCCESS",{});
    return {readiness:result,session};
  };
  try{return await run();}
  catch(error){
    if(engine.id!=="yandex-tr"||!ctx.local||!/^YANDEX_TR_LANDING_STUCK/.test(String(error?.message))||!session||!/^data:image\//i.test(value))throw error;
    const lateRoute=async()=>{
      if(!session.snapshot()?.writeAttemptEvidence)return false;
      const url=await session.current();return JingSouResultReadiness.resultRoute(engine.id,url);
    };
    const resumeLate=()=>{ctx.onEvidence?.("YANDEX_TR_LATE_RESULT_RESUMED",{});return run();};
    const inspectStableLanding=async()=>{try{return await inspectYandexTrLanding(tabId,isCurrent);}catch(e){if(/RESULT_CONTEXT_CHANGED/.test(String(e?.message))&&await lateRoute())return null;throw e;}};
    if(await lateRoute())return resumeLate();
    const first=await inspectStableLanding();
    if(!first){if(await lateRoute())return resumeLate();throw error;}
    await new Promise(resolve=>setTimeout(resolve,1200));
    const sameLanding=(candidate)=>candidate?.url===first.url&&candidate?.documentId===first.documentId&&typeof first.documentId==="string"&&!!first.documentId;
    if(!sameLanding(await inspectStableLanding())){if(await lateRoute())return resumeLate();throw error;}
    retried=true;
    ctx.onEvidence?.("YANDEX_TR_REUPLOAD_STARTED",{});
    try{
      // Exactly one extra actual handoff, no nested pre-handoff retry.
      const next=await queueSearchUpload(()=>withFocus(async()=>{
        if(await lateRoute())return null;
        if(!sameLanding(await inspectStableLanding())){if(await lateRoute())return null;throw Error("RESULT_CONTEXT_CHANGED");}
        let replacement;
        try{
          await assertUploadTarget(tabId,first.url,isCurrent);
          replacement=await createUploadResultSession(taskId,tabId,engine,first.url,isCurrent);
        }catch(e){
          if(/UPLOAD_TARGET_CHANGED|RESULT_CONTEXT_CHANGED/.test(String(e?.message))&&await lateRoute())return null;
          throw e;
        }
        if(await lateRoute())return null;
        if(!sameLanding(await inspectStableLanding())){if(await lateRoute())return null;throw Error("RESULT_CONTEXT_CHANGED");}
        session=replacement;
        // One explicit handoff to the same verified landing document, never a same-URL replacement.
        return uploadSearchImage(tabId,engine,value,taskId,isCurrent,false,first.url,first.documentId);
      }),tabId,false,{isCurrent});
      if(next===null){retried=false;return resumeLate();}
      session?.observe(next);
      ctx={...ctx,uploadStartUrl:first.url,uploadHandoff:next};
      return await run();
    }catch(nextError){
      ctx.onEvidence?.("YANDEX_TR_REUPLOAD_FAILED",{});
      throw nextError;
    }
  }
}

// Read-only retry on a late-rendered CBIR page, using exactly the manual
// Shift+right-click finite, original-preserving collector.
async function waitForProviderReadiness(tabId,engine,{local,trusted,uploadStartUrl,uploadHandoff,mode,onStage,session=null,onEvidence=()=>{},onLanding=null,isCurrent=()=>true,query=""}){
  return JingSouProviderReadiness.run({engine,capability:JingSouEngineCapabilities.describe(engine),
    local,trusted,handoffStatus:uploadHandoff?.status||"",mode},{
    onStage,isCurrent,routeMs:JingSouResultReadiness.waitMs(engine.id),
    onProgress:metrics=>onEvidence("RESULT_WAIT_PROGRESS",metrics),
    yandex:(ms,options)=>waitForYandexFirstResults(tabId,engine,ms,{...options,session,onEvidence,onLanding}),
    visual:(ms,budget)=>waitForVisualSearchResults(tabId,engine,ms,uploadStartUrl,session,budget),
    pinterest:(ms,budget)=>waitForPinterestLensResults(tabId,ms,engine,session,budget),
    route:budget=>waitForRecognizedResultRoute(tabId,engine,JingSouResultReadiness.waitMs(engine.id),session,budget),
    adaptive:budget=>waitForAdaptiveSearchPage(tabId,engine,query,uploadStartUrl,budget)
  });
}
// A generic readiness probe cannot publish images or infer no-results from an empty read.
async function waitForAdaptiveSearchPage(tabId,engine,query,entryUrl,budget){
 const text=isKeywordSearchCategory(engine.category);
 const matches=url=>text?JingSouKeywordRouteGuard.check(engine,url,query).valid:JingSouResultReadiness.resultRoute(engine.id,url);
 let stable=null;
 while(budget.open()){
  await budget.check();
  const tab=await requireCollectorTab(tabId),url=tab.url||"";
  const route=matches(url);
  budget.observe({route:matches(tab.pendingUrl||url),loading:tab.status==="loading"||!!tab.pendingUrl});
  stable=null;
  if(!tab.pendingUrl&&tab.status==="complete"){
   // Unverified same-origin custom/POST routes retain legacy collection, never confirmed readiness.
   let legacy=false;
   if(!text&&!route){
    try{const a=new URL(url),b=new URL(entryUrl);legacy=a.protocol==="https:"&&a.origin===b.origin&&!a.username&&!a.password&&!a.port;}catch{}
   }
   if(route||legacy){
    try{
     const documentId=await bindSearchPage(tabId,url);
     const images=await collectImagesFromTab(tabId,engine,{primeScroll:false,expectedUrl:url,documentId});
     await bindSearchPage(tabId,url,documentId);await budget.check();
     const after=await requireCollectorTab(tabId);
     if(after.url===url&&!after.pendingUrl&&after.status==="complete"&&(route?matches(after.url):legacy)){
      stable={url,documentId,legacy};
      if(images.some(image=>JingSouResultConfirmation.validImage(image)&&(!image.engineId||image.engineId===engine.id)))return {ready:!legacy,...(legacy?{legacy:true}:{})};
     }
    }catch(error){if(/TASK_CHANGED|SEARCH_TAB_REMOVED|SEARCH_TAB_CLOSED/.test(String(error?.message||error)))throw error;}
   }
  }
  await budget.pause(650);
 }
 await budget.check();
 const after=await requireCollectorTab(tabId);
 if(!stable||after.url!==stable.url||after.pendingUrl||after.status!=="complete"||(!stable.legacy&&!matches(after.url)))throw Error("RESULT_ROUTE_UNCONFIRMED: 搜索页面身份或就绪状态未确认");
 await bindSearchPage(tabId,stable.url,stable.documentId);await budget.check();
 return {ready:false,...(stable.legacy?{legacy:true}:{})};
}

async function recoverCurrentResult(tabId,engine,{isCurrent,session=null}){
  return JingSouReadRecovery.read({
    tabId,engine,session,isCurrent,readTab:requireCollectorTab,bindDocument:bindSearchPage,
    route:JingSouResultReadiness.resultRoute,
    collect:(id,e,receipt)=>collectImagesFromTab(id,e,{primeScroll:false,...(receipt?.documentId?{expectedUrl:receipt.url,documentId:receipt.documentId}:{})}),
    validImage:JingSouResultConfirmation.validImage,
    blocked:async(id,expected)=>{
      const context=await inspectPreHandoffRetry(id,expected,isCurrent);
      return !context.taskCurrent||!context.sameEntry||context.blocked;
    }
  });
}
// Lenso renders its /zh/results/<task> route asynchronously after uploading.
// A fixed sleep may finish before that route exists, leaving the gallery empty.
async function waitForRecognizedResultRoute(tabId,engine,timeoutMs=40000,session=null,budget=null){
  const deadline=Date.now()+timeoutMs;
  let lastRoute="";
  while(budget?budget.open():Date.now()<deadline){
    await budget?.check();
    if(session)await session.current();
    const currentTab=await requireCollectorTab(tabId),current=currentTab.url||"";
    budget?.observe({route:JingSouResultReadiness.resultRoute(engine.id,currentTab.pendingUrl||current),loading:currentTab.status==="loading"||!!currentTab.pendingUrl});
    if((session||budget)&&(currentTab.pendingUrl||currentTab.status!=="complete")){await (budget?budget.pause(1100):new Promise(resolve=>setTimeout(resolve,1100)));continue;}
    if(current)lastRoute=current;
    if(current&&(JingSouResultReadiness.resultRoute(engine.id,current) || !session&&["znzmo-visual","jjkjnet-visual"].includes(engine.id))){
      if(session){try{const first=await readBoundReadinessImages(tabId,engine,current,session);if(first)return first;}catch(error){const reason=String(error?.message||error);if(!/RESULT_NAVIGATION_PENDING/.test(reason)&&/TASK_CHANGED|SEARCH_TAB_REMOVED|SEARCH_TAB_CLOSED|RESULT_CONTEXT_CHANGED/.test(reason))throw error;}await (budget?budget.pause(1100):new Promise(resolve=>setTimeout(resolve,1100)));continue;}
      if (["baidu","lenso","3d66-image","znzmo-visual","jjkjnet-visual","saucenao","ascii2d","iqdb","tineye"].includes(engine.id)) {
        try {
          const results = await collectImagesFromTab(tabId,engine,{primeScroll:false});
          if (results.length&&(await requireCollectorTab(tabId)).url===current) return {route:true,media:true,parsed:results.length};
        } catch(error) {if(/SEARCH_TAB_REMOVED|TASK_CHANGED/.test(String(error?.message||error)))throw error;}
      } else {
        const snap = await inspectCollectorSnapshot(tabId,engine);
        if (snap && !snap.inspectionError && ((snap.visibleImages||0)+(snap.mediaCards||0)+(snap.cssMedia||0)+(snap.embeddedYandex||0)) > 0)
          return {route:true,media:true};
      }
      // A recognized route is necessary but not enough: wait for actual cards.
    }
    await (budget?budget.pause(1100):new Promise(resolve=>setTimeout(resolve,1100)));
  }
  throw Error("RESULT_ROUTE_OR_MEDIA_TIMEOUT:"+engine.id+
    "；搜索结果尚未完成渲染或网站拒绝上传（不会采集上传入口页）");
}
// Pinterest's reverse-image upload is not keyword search or Pin creation.
// Require Lens-specific file input acceptance AND a changed result route with media.
// A site's own visible outage screen is not a failed parser or proof that
// an upload was rejected. Read only a bounded boolean, never export page text.
function inspectPinterestPageState() {
  const text=String(document.body?.innerText||"").slice(0,12000);
  const visible=node=>{
    if(!node||node.isConnected===false||node.closest?.("[hidden],[inert],[aria-hidden='true']"))return false;
    let rect,style;
    try{rect=node.getBoundingClientRect?.();style=getComputedStyle(node);}catch{return false;}
    return Boolean(rect&&rect.width>0&&rect.height>0&&style&&style.display!=="none"&&
      style.visibility!=="hidden"&&style.visibility!=="collapse"&&Number(style.opacity||1)>0);
  };
  let controls=[];
  try{controls=[...document.querySelectorAll('iframe[src*="captcha" i],input[type="password"],[id*="captcha" i],[class*="captcha" i]')];}catch{}
  const visibleVerification=controls.some(visible);
  const verificationText=/(?:verify you are human|captcha|人机验证|请登录后)/i.test(text);
  const busy=/正在上传图片|正在上傳圖片|uploading (?:an? |your )?image|uploading (?:an? |your )?photo|画像をアップロード中|bild wird hochgeladen/i.test(text);
  const lens=/^(?:in|www|uk|de|fr|jp)\.pinterest\.com$/i.test(location.hostname)&&/^\/(?:[a-z]{2}\/)?lens-search(?:\/|$)/i.test(location.pathname);
  const pathBlocked=/(?:login|signin|signup|captcha|challenge|sorry|consent)/i.test(String(location.pathname||""));
  const siteError=/something went wrong|暂时无法显示/i.test(text);
  const verificationBlocked=visibleVerification||verificationText;
  return {lens,busy,visibleVerification,verificationText,verificationBlocked,pathBlocked,siteError,
    preHandoffBlocked:pathBlocked||verificationBlocked||busy||(!lens&&siteError)};
}

async function pinterestSiteErrorVisible(tabId){
 try{
   const [{result}]=await executeReadAfterNavigation(tabId,()=>chrome.scripting.executeScript({
     target:{tabId},func:()=>{
       const visible=String(document.body?.innerText||"").slice(0,3500);
       return /(?:出了点问题|我们暂时无法显示任何结果|something went wrong|we couldn't load|can't show any results|try refreshing this page)/i.test(visible);
     }
   }),{attempts:2,delayMs:300});
   return result===true;
 }catch{return false;}
}
async function waitForPinterestLensResults(tabId, timeoutMs = 60000, engine={id:"pinterest-lens",name:"Pinterest Lens"},session=null,budget=null) {
  const deadline=Date.now()+timeoutMs;
  let lastReason="尚未显示有效 Pin 图片",lastError=false,lastBusy=false;
  while(budget?budget.open():Date.now()<deadline){
    await budget?.check();
    if(session)await session.current();
    const tab=await requireCollectorTab(tabId),url=new URL(tab.url);
    budget?.observe({route:JingSouResultReadiness.resultRoute(engine.id,tab.pendingUrl||tab.url),loading:tab.status==="loading"||!!tab.pendingUrl});
    if((session||budget)&&(tab.pendingUrl||tab.status!=="complete")){await (budget?budget.pause(500):new Promise(resolve=>setTimeout(resolve,500)));continue;}
    if(!/^(?:in|www|uk|de|fr|jp)\.pinterest\.com$/i.test(url.hostname)||url.protocol!=="https:")throw Error("RESULT_CONTEXT_CHANGED");
    if(/^\/(?:login|signup)(?:\/|$)/i.test(url.pathname))throw Error("LOGIN_REQUIRED");
    lastError=await pinterestSiteErrorVisible(tabId);
    let probe,receipt;
    try{
      if(JingSouResultReadiness.resultRoute(engine.id,tab.url||""))receipt=await session?.capture?.(tab.url);
      const probeScript=receipt?.documentId?spec=>executePageScript(tabId,{expectedUrl:receipt.url,documentId:receipt.documentId},spec):spec=>chrome.scripting.executeScript(spec);
      const [{result}]=await probeScript({target:{tabId},func:inspectPinterestPageState});
      probe=result;
    }catch{}
    if(probe?.verificationBlocked||probe?.pathBlocked)throw Error("SITE_REQUIRES_VERIFICATION");
    // Fail closed if the state probe was unreadable; don't collect old cards.
    lastBusy=probe?.busy===true;
    if(probe&&!lastBusy&&JingSouResultReadiness.resultRoute(engine.id,tab.url||"")){
      try{
        let images=await collectImagesFromTab(tabId,engine,{primeScroll:false,...(receipt?.documentId?{expectedUrl:receipt.url,documentId:receipt.documentId}:{})});
        if(session)images=await session.accept(images,tab.url,receipt);
        const confirmed=JingSouResultConfirmation.check({engineId:engine.id,route:true,images});
        if(confirmed.confirmed&&(await requireCollectorTab(tabId)).url===tab.url){if(session)await session.assertPublish();return {route:true,media:true,parsed:confirmed.count,...(session?{images:images.filter(image=>JingSouResultConfirmation.validImage(image)&&(!image.engineId||image.engineId===engine.id))}: {})};}
      }catch(error){
        if(/TASK_CHANGED|SEARCH_TAB_REMOVED/.test(String(error?.message||error)))throw error;
        if(/RESULT_NAVIGATION_PENDING/.test(String(error?.message||error))){await (budget?budget.pause(500):new Promise(resolve=>setTimeout(resolve,500)));continue;}
        if(/RESULT_CONTEXT_CHANGED/.test(String(error?.message||error))){
          const next=session?await session.current():(await requireCollectorTab(tabId)).url;
          if(!JingSouResultReadiness.resultRoute(engine.id,next))throw error;
          // Discard this probe; re-read the current recognized result document.
          await (budget?budget.pause(500):new Promise(resolve=>setTimeout(resolve,500)));continue;
        }
        lastReason=String(error?.message||error).slice(0,120);
      }
    }
    await (budget?budget.pause(1000):new Promise(resolve=>setTimeout(resolve,1000)));
  }
  if(lastError&&!lastBusy)throw Error("PINTEREST_SITE_RESULT_ERROR: 结果等待结束后仍显示站点错误");
  throw Error("PINTEREST_LENS_RESULT_TIMEOUT: "+lastReason);
}
// Shared FIFO intent queue; callbacks and upload payloads are never persisted or replayed.
function admitSearchNetwork(owner,action,options={}){
 return JingSouNetworkAdmission.run(chrome.storage.local,globalThis.navigator?.locks,owner,action,options);
}
const activeLiveSearches = new Map();
// Only a popup single-engine submission with an exact original input may
// reuse an existing multi-engine gallery. Never guess across distinct tasks.
async function findPopupRetryTask(engine,value,sourceImage){
  if(engine?.category!=="reverse"||!value||!sourceImage)return null;
  const openTasks=()=>new Set(galleryTabs.values());
  const initial=openTasks();
  const unchanged=()=>{const latest=openTasks();return initial.size===latest.size&&[...initial].every(id=>latest.has(id));};
  const matchesRow=(row,taskId)=>row?.taskId===taskId&&row.engineCategory==="reverse"&&row.searchValue===value&&row.sourceImage===sourceImage&&!!row.engineStatuses?.[engine.id]&&Object.keys(row.engineStatuses).length>=2;
  const matches=[];
  for(const taskId of initial){
    const row=await readGalleryTask(taskId);
    if(!unchanged())throw Error("ORIGINAL_TASK_GROUP_CHANGED: 原图库已变化，请在目标图库重搜");
    if(matchesRow(row,taskId))matches.push({taskId,createdAt:Number(row.createdAt)||0});
  }
  if(matches.length>1)throw Error("ORIGINAL_TASK_GROUP_AMBIGUOUS: 同一图片存在多个打开的图库，请在目标图库右击引擎重搜");
  if(!matches.length)return null;
  const match=matches[0],latest=await readGalleryTask(match.taskId);
  if(!unchanged()||!matchesRow(latest,match.taskId)||(Number(latest.createdAt)||0)!==match.createdAt)
    throw Error("ORIGINAL_TASK_GROUP_CHANGED: 原图库已变化，请在目标图库重搜");
  return match;
}

async function liveCollectSearches(engines, value, groupTitle, sourceImage = "", keepTabs = false, background = true, customIds = [], uploadValue = value, textConstraints = null, options = {}) {
  await recoveryStartup;
  engines=await filterNewSearchEngines(engines,true);
  const customSnapshot=(await filterNewSearchEngines([...new Set([...(customIds||[]),...engines.filter(isCustomReverseEngine).map(e=>e.id)])],true)).filter(isCustomReverseEngine);customIds=customSnapshot.map(e=>e.id);
  engines=engines.filter(e=>!isCustomReverseEngine(e));
  if(!engines.length&&!customSnapshot.some(e=>e.uploadFlow))throw Error("没有可用的内置或已学习搜图网站（请检查显示／隐藏设置）");
  if(options.reuseSingle&&engines.length===1&&!customIds.length&&!options.rotation){
    const engine=engines[0],match=await findPopupRetryTask(engine,value,sourceImage);
    if(match){
      const input=engine.mode==="assist"||engine.id.startsWith("yandex")?uploadValue:value;
      const result=await retryGalleryEngineOnce(engine,match.taskId,input,null,match.createdAt,"standalone");
      return {...result,taskId:match.taskId,engines:1,reusedTask:true};
    }
  }
  const key = JSON.stringify([engines.map(engine => engine.id).sort(), [...new Set(customIds)].sort(), value, uploadValue === value ? "" : uploadValue, textConstraints?.manual || "", sourceImage || "", textConstraints?.ai || "",options.launchKey||""]);
  const prior=activeLiveSearches.get(key);
  if(prior)return options.ackOnOpen?prior.opened:prior.running;
  let resolveOpened,rejectOpened,acknowledged=false;
  const opened=new Promise((resolve,reject)=>{resolveOpened=resolve;rejectOpened=reject;});
  // The original full-result contract and early-open contract are independent.
  // Attach handlers even when only one of them is consumed.
  void opened.catch(()=>{});
  const running = admitSearchNetwork("live:"+crypto.randomUUID(),async()=>{
    await assertDispatchSnapshot(engines);
    await assertDispatchSnapshot(customSnapshot);
    return runLiveSearch(engines, value, groupTitle, sourceImage, keepTabs, background, customIds, uploadValue, textConstraints, info=>{
    if(!acknowledged){acknowledged=true;resolveOpened(info);}
  },options.rotation,customSnapshot);}).then(result=>{
    if(!acknowledged)rejectOpened(Error("GALLERY_OPEN_NOT_CONFIRMED"));
    return result;
  },error=>{if(!acknowledged)rejectOpened(error);throw error;})
    .finally(() => activeLiveSearches.delete(key));
  void running.catch(()=>{});
  activeLiveSearches.set(key,{opened,running});
  return options.ackOnOpen?opened:running;
}
function isKeywordSearchCategory(category){return category==="keyword"||category==="design";}
async function ensureKeywordResultRoute(tabId,engine,query){
  if(!isKeywordSearchCategory(engine.category))return;
  const current=await requireCollectorTab(tabId);
  const initial=JingSouKeywordRouteGuard.check(engine,current.url||"",query);
  if(initial.valid)return;
  const target=JingSouKeywordRouteGuard.retryUrl(engine,query,0);
  if(!target)throw Error("KEYWORD_QUERY_ROUTE_NOT_READY: "+initial.reason);
  const original=new URL(engine.template.replace("{query}","example"));
  const retry=new URL(target);
  const safeGoogle=engine.id==="google-hk-images"&&retry.hostname==="www.google.com";
  if(retry.protocol!=="https:"||(retry.origin!==original.origin&&!safeGoogle))
    throw Error("KEYWORD_RETRY_HOST_DENIED");
  await chrome.tabs.update(tabId,{url:target,active:false});
  if(!(await waitForTabReady(tabId,14000)))
    throw Error("KEYWORD_RETRY_NAVIGATION_TIMEOUT");
  const after=await requireCollectorTab(tabId);
  const verified=JingSouKeywordRouteGuard.check(engine,after.url||"",query);
  if(!verified.valid)throw Error("KEYWORD_QUERY_ROUTE_NOT_READY: "+verified.reason);
}
async function inspectPreHandoffRetry(tabId,entryUrl,isCurrent){
  const current=await chrome.tabs.get(tabId).catch(()=>null);
  let blocked=true;
  if(current?.url===entryUrl&&!current.pendingUrl&&current.status==="complete"&&/^https:\/\//i.test(entryUrl)){
    try{
      const [{result}]=await chrome.scripting.executeScript({target:{tabId},func:inspectPinterestPageState});
      const after=await chrome.tabs.get(tabId).catch(()=>null);
      blocked=!result||result.preHandoffBlocked!==false||!after||after.id!==current.id||after.url!==entryUrl||!!after.pendingUrl||after.status!=="complete";
    }catch{}
  }
  return {taskCurrent:Boolean(current)&&await isCurrent(),
    sameEntry:Boolean(current?.url&&current.url===entryUrl&&!current.pendingUrl),blocked};
}

function isYandexTrRemoteImageResultRoute(engine,raw){
  try{
    const route=new URL(raw);
    if(engine?.id!=="yandex-tr"||engine.category!=="reverse"||
       route.protocol!=="https:"||route.username||route.password||route.port||route.hash||
       !["yandex.com.tr","www.yandex.com.tr"].includes(route.hostname)||
       route.pathname!=="/gorsel/search"||
       route.searchParams.getAll("rpt").length!==1||route.searchParams.get("rpt")!=="imageview"||
       route.searchParams.getAll("img_url").length!==1||
       ![...route.searchParams.keys()].every(key=>key==="rpt"||key==="img_url"))return false;
    const rawImage=route.searchParams.get("img_url");
    if(typeof rawImage!=="string"||!rawImage||rawImage.length>8192||/[\x00-\x20\x7f]/.test(rawImage))return false;
    const image=new URL(rawImage);
    return ["http:","https:"].includes(image.protocol)&&!image.username&&!image.password&&!image.hash&&
      !!image.hostname&&image.hostname!=="localhost"&&!image.hostname.endsWith(".localhost");
  }catch{return false;}
}
function allowedRegionalEntry(engine,url){
  try{const u=new URL(url);if(u.protocol!=="https:"||u.port||u.username||u.password)return false;
    const google=/^google-lens(?:-(?:hk|jp|uk|de|fr|ca|au))?$/.test(engine.id),bing=/^bing-visual(?:-(?:us|uk|de|fr|jp|ca|au|hk))?$/.test(engine.id);
    if(engine.category==="reverse"&&(google||bing)){
      const home=new URL(uploadHome(engine)),host=h=>h.replace(/^www\./,"");
      // Rebind only to the configured provider/market's equivalent landing
      // page. A result, account page, unknown query or changed market is not
      // permission to submit a new file.
      const exactGoogleMarket=google&&host(u.hostname)===host(home.hostname);
      const normalizedGoogleHost=host(u.hostname);
      const sharedGoogleHome=google&&["google.com","google.com.hk"].includes(normalizedGoogleHost)&&
        !exactGoogleMarket&&(normalizedGoogleHost!=="google.com.hk"||home.searchParams.has("gl"));
      const sharedGoogleAccountAlias=google&&normalizedGoogleHost==="google.com.hk"&&!exactGoogleMarket&&home.searchParams.has("gl");
      if(u.hash||home.protocol!=="https:"||home.port||home.username||home.password||(host(u.hostname)!==host(home.hostname)&&!sharedGoogleHome))return false;
      if(google&&(!/^(?:www\.)?google\.(?:com|com\.hk|co\.jp|co\.uk|de|fr|ca|com\.au)$/.test(u.hostname)||u.pathname!=="/"))return false;
      if(bing&&(!/^(?:www\.)?bing\.com$/.test(u.hostname)||!/^\/images\/?$/.test(u.pathname)))return false;
      const keys=google?["hl","gl"]:["mkt","setlang"];
      if(google){
        if(![...u.searchParams.keys()].every(k=>keys.includes(k)))return false;
        return keys.every(k=>{
          const actual=u.searchParams.getAll(k),expected=home.searchParams.getAll(k);
          if(actual.length>1||expected.length>1)return false;
          // "hl" selects Google's interface language, not its search market.
          // Accept one bounded locale token independently; "gl" remains the
          // market fence and must match on the shared google.com alias.
          if(k==="hl"){
            const expectedLocale=expected[0];
            // Signed-in Google accounts may normalize the UI locale to zh-HK
            // while keeping the selected market unchanged in gl.
            if(sharedGoogleAccountAlias)
              return actual.length===1&&/^[a-z0-9-]{1,35}$/i.test(actual[0]);
            if(expectedLocale)return actual.length===1&&actual[0]===expectedLocale;
            return actual.length===0||/^[a-z0-9-]{1,35}$/i.test(actual[0]);
          }
          // A country-specific Google hostname is itself market evidence.
          // Google may omit "gl" on that canonical regional host.
          if(exactGoogleMarket)return actual.length===0||actual[0]===expected[0];
          // Shared google.com/.com.hk aliases cannot prove a market from the
          // hostname; require the exact selected market parameter.
          return actual.length===expected.length&&actual[0]===expected[0];
        });
      }
      return [...u.searchParams.keys()].every(k=>keys.includes(k))&&[...home.searchParams.keys()].every(k=>keys.includes(k))&&keys.every(k=>u.searchParams.getAll(k).length<=1&&home.searchParams.getAll(k).length<=1&&u.searchParams.get(k)===home.searchParams.get(k));
    }
    if(/^pinterest-lens(?:-(?:us|uk|de|fr|jp))?$/.test(engine.id)){
      const home=new URL(uploadHome(engine));
      const hostMatches=u.hostname===home.hostname||(engine.id==="pinterest-lens"&&u.hostname==="www.pinterest.com");
      return !u.hash&&hostMatches&&/^\/(?:[a-z]{2}\/)?lens-search\/?$/.test(u.pathname)&&!u.search;
    }
    if(engine.id==="yandex-tr"&&engine.category==="reverse")return !u.hash&&["yandex.com.tr","www.yandex.com.tr"].includes(u.hostname)&&isYandexTrUploadRoute(engine,u.href);
    if(engine.id==="yandex-kz"||engine.id==="yandex-kz-reverse-images"){
      if(u.hash||!["yandex.kz","www.yandex.kz"].includes(u.hostname))return false;
      if(["/images","/images/"].includes(u.pathname))return [...u.searchParams.keys()].every(k=>k==="source"||k==="from");
      return u.pathname==="/images/search"&&u.searchParams.get("rpt")==="imageview"&&!!u.searchParams.get("img_url")&&u.searchParams.getAll("rpt").length===1&&u.searchParams.getAll("img_url").length===1&&[...u.searchParams.keys()].every(k=>k==="rpt"||k==="img_url");
    }
    if(engine.category==="reverse"&&/^yandex(?:-(?:ru|tr|kz|by|uz|az|ge|md|am))?$/.test(engine.id)&&isYandexSearchHost(u.hostname)){
      const expectedHost=new URL(uploadHome(engine)).hostname.replace(/^www\./,"");
      if(u.hostname.replace(/^www\./,"")!==expectedHost)return false;
      return ["/","/images","/images/","/gorsel","/gorsel/"].includes(u.pathname)&&[...u.searchParams.keys()].every(k=>k==="source"||k==="from")||
        (["/images/search","/gorsel/search"].includes(u.pathname)&&u.searchParams.get("rpt")==="imageview"&&[...u.searchParams.keys()].every(k=>k==="rpt"));
    }
  }catch{}return false;
}
async function resolveQueuedEntry(tabId,engine,original,isCurrent){
  if(!await isCurrent())throw Error("TASK_CHANGED");
  let tab=await requireCollectorTab(tabId);
  if(engine.id==="yandex-tr"&&isYandexTrRemoteImageResultRoute(engine,tab.url))throw Error("UPLOAD_TARGET_IS_RESULT_PAGE");
  const regional=engine.category==="reverse"&&(/^(?:google-lens(?:-(?:hk|jp|uk|de|fr|ca|au))?|bing-visual(?:-(?:us|uk|de|fr|jp|ca|au|hk))?)$/.test(engine.id))||/^pinterest-lens(?:-(?:us|uk|de|fr|jp))?$/.test(engine.id)||/^yandex(?:-(?:ru|tr|kz|by|uz|az|ge|md|am))?$/.test(engine.id)||engine.id==="yandex-kz-reverse-images";
  if(regional&&!allowedRegionalEntry(engine,tab.url)){
    // A pending navigation may not yet expose the committed provider URL.
    // Only wait while loading or on the browser's blank initial document.
    for(let i=0;i<24&&!allowedRegionalEntry(engine,tab.url);i++){
      if(!await isCurrent())throw Error("TASK_CHANGED");
      if(tab.status!=="loading"&&!/^(?:about:blank)?$/.test(tab.url||""))break;
      await new Promise(r=>setTimeout(r,500));tab=await requireCollectorTab(tabId);
    }
    if(!allowedRegionalEntry(engine,tab.url))throw Error("UPLOAD_TARGET_HOST_MISMATCH");
  }
  if(tab.url===original){await assertUploadTarget(tabId,original,isCurrent);return original;}
  if(!allowedRegionalEntry(engine,tab.url)||!allowedRegionalEntry(engine,uploadHome(engine)))throw Error("UPLOAD_TARGET_CHANGED");
  // Never adopt an unverified or still moving document.
  await new Promise(r=>setTimeout(r,350));
  await assertUploadTarget(tabId,tab.url,isCurrent);
  return tab.url;
}
async function assertUploadTarget(tabId,entryUrl,isCurrent){
  if(!await isCurrent())throw Error("TASK_CHANGED: 上传排队任务已取消");
  const tab=await chrome.tabs.get(tabId).catch(()=>null);
  if(!tab||tab.id!==tabId)throw Error("SEARCH_TAB_REMOVED: 上传标签页已关闭");
  if(!entryUrl||tab.url!==entryUrl||tab.pendingUrl||!/^https:\/\//i.test(entryUrl))
    throw Error("UPLOAD_TARGET_CHANGED: 上传目标页面已变化");
  if(!await isCurrent())throw Error("TASK_CHANGED: 上传任务已取消");
}
// Page-ready is a pre-handoff condition of the strict document binder.
// Wait only on the already admitted exact URL, never adopt a new page here.
// A timeout is not a successful page load and cannot trigger a file write.
function isYandexKzUploadRoute(engine,raw){
  try{const u=new URL(raw);return (engine?.id==="yandex-kz"||engine?.id==="yandex-kz-reverse-images")&&engine?.category==="reverse"&&u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&!u.hash&&["yandex.kz","www.yandex.kz"].includes(u.hostname)&&["/images","/images/","/images/search"].includes(u.pathname)&&
    (["/images/search"].includes(u.pathname)?u.searchParams.get("rpt")==="imageview"&&!!u.searchParams.get("img_url")&&u.searchParams.getAll("rpt").length===1&&u.searchParams.getAll("img_url").length===1&&[...u.searchParams.keys()].every(k=>k==="rpt"||k==="img_url"):[...u.searchParams.keys()].every(k=>k==="source"||k==="from"));}catch{return false;}
}
// Bind an interactive KZ Document independently of the delayed CBIR input.
// The adapter owns the later control wait; this probe never clicks or writes a file.
async function probeYandexKzDocument(tabId,entryUrl,engine,isCurrent,expectedDocumentId=null){
  if(!isYandexKzUploadRoute(engine,entryUrl))return null;
  const checkTab=async()=>{
    if(!await isCurrent())throw Error("TASK_CHANGED: 上传任务已取消");
    const tab=await requireCollectorTab(tabId);
    return tab.id===tabId&&tab.url===entryUrl&&!tab.pendingUrl&&["loading","complete"].includes(tab.status);
  };
  const read=async documentId=>{
    let rows;
    try{rows=await chrome.scripting.executeScript({target:documentId?{tabId,documentIds:[documentId]}:{tabId,frameIds:[0]},args:[entryUrl],func:url=>
      location.href===url&&!!document.body&&document.readyState!=="loading"&&!document.querySelector('input[type=password],iframe[src*=captcha i],[id*=captcha i]')});}catch{return null;}
    const row=Array.isArray(rows)&&rows.length===1?rows[0]:null;
    return row?.frameId===0&&typeof row.documentId==="string"&&row.documentId&&(!documentId||row.documentId===documentId)&&row.result===true?row.documentId:null;
  };
  if(!await checkTab())return null;
  const id=await read(expectedDocumentId);
  if(!id||!await checkTab()||await read(id)!==id||!await checkTab())return null;
  return {documentId:id,selector:directUploadSelector(engine,entryUrl)};
}
async function waitForQueuedUploadReady(tabId,entryUrl,isCurrent,delay,engine=null){
  const kz=isYandexKzUploadRoute(engine,entryUrl);
  const maxSteps=kz?120:24;
  for(let step=0;step<=maxSteps;step++){
    if(!await isCurrent())throw Error("TASK_CHANGED: 上传任务已取消");
    const tab=await requireCollectorTab(tabId);
    if(tab.id!==tabId||!entryUrl||tab.url!==entryUrl||tab.pendingUrl||!/^https:\/\//i.test(entryUrl))throw Error("UPLOAD_TARGET_CHANGED: 上传目标页面已变化");
    if(kz){
      const bound=await probeYandexKzDocument(tabId,entryUrl,engine,isCurrent);
      if(bound)return bound;
      if(!["loading","complete"].includes(tab.status)||step===maxSteps)throw Error("UPLOAD_PAGE_NOT_READY: Yandex KZ 页面 Document 未就绪，未交接文件");
      await delay(500);
      continue;
    }
    // Only the observed TR landing page may admit a still-loading document.
    // For the other providers a complete tab remains mandatory.
    if(engine&&(tab.status==="complete"||isYandexTrUploadRoute(engine,entryUrl)&&tab.status==="loading")){
      const direct=await probeDirectUploadControl(tabId,entryUrl,engine,isCurrent);
      if(direct)return direct;
    }
    if(tab.status==="complete"){
      if(!await isCurrent())throw Error("TASK_CHANGED: 上传任务已取消");
      return null;
    }
    if(tab.status!=="loading"||step===24)throw Error("UPLOAD_PAGE_NOT_READY: 上传目标页面未完成加载，尚未交接文件");
    await delay(500);
  }
}
function isYandexTrUploadRoute(engine,raw){
  try{const u=new URL(raw);return engine?.id==="yandex-tr"&&u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&!u.hash&&["yandex.com.tr","www.yandex.com.tr"].includes(u.hostname)&&u.pathname==="/gorsel/search"&&u.searchParams.getAll("rpt").length===1&&u.searchParams.get("rpt")==="imageview"&&[...u.searchParams.keys()].every(k=>k==="rpt");}catch{return false;}
}
function directUploadSelector(engine,entryUrl){
  if(engine?.category!=="reverse"||!allowedRegionalEntry(engine,entryUrl))return null;
  if(isYandexTrUploadRoute(engine,entryUrl)||engine.id==="yandex-kz"||engine.id==="yandex-kz-reverse-images")return "input.CbirCore-FileInput[type=file],input[type=file]#image-search.image-search__picker";
  if(/^google-lens(?:-(?:hk|jp|uk|de|fr|ca|au))?$/.test(engine.id))return "input[type=file][name=encoded_image],input[type=file][jsname=pvR4Pb]";
  if(/^bing-visual(?:-(?:us|uk|de|fr|jp|ca|au|hk))?$/.test(engine.id))return "#sb_fileinput[type=file],#sbi_file[type=file]";
  if(/^pinterest-lens(?:-(?:us|uk|de|fr|jp))?$/.test(engine.id))return "#lens-file-upload[data-test-id='lens-file-upload'][type='file']";
  return null;
}
async function probeDirectUploadControl(tabId,entryUrl,engine,isCurrent,expectedDocumentId=null){
  const selector=directUploadSelector(engine,entryUrl);
  if(!selector)return null;
  const checkTab=async()=>{
    await assertUploadTarget(tabId,entryUrl,isCurrent);
    const tab=await requireCollectorTab(tabId);
    return tab.status==="complete"||isYandexTrUploadRoute(engine,entryUrl)&&tab.status==="loading";
  };
  const read=async documentId=>{
    let rows;
    try{rows=await chrome.scripting.executeScript({target:documentId?{tabId,documentIds:[documentId]}:{tabId,frameIds:[0]},args:[selector,entryUrl],func:(sel,url)=>{
      if(location.href!==url||!document.body||document.readyState==="loading"||document.querySelector('input[type=password],iframe[src*=captcha i],[id*=captcha i]'))return false;
      let hits=[...document.querySelectorAll(sel)];
      // Scope Google direct probing to the active Lens upload modal whenever
      // the observed QdEQIc container is present. This keeps URL input,
      // picker triggers and unrelated encoded_image controls out of the lane.
      if(sel==="input[type=file][name=encoded_image],input[type=file][jsname=pvR4Pb]"){
        let modals=[];
        try{modals=[...document.querySelectorAll("div[jsname='QdEQIc']")].filter(node=>{
          if(!node?.isConnected)return false;
          const rect=node.getBoundingClientRect?.();
          if(!rect||rect.width<=0||rect.height<=0)return false;
          const style=typeof getComputedStyle==="function"?getComputedStyle(node):null;
          return !style||style.display!=="none"&&style.visibility!=="hidden";
        });}catch{return false;}
        if(modals.length>1)return false;
        if(modals.length===1){
          const modal=modals[0];
          const triggers=[...modal.querySelectorAll("span[jsname='tAPGc'][role='button']")].filter(node=>{
            if(!node?.isConnected)return false;
            const rect=node.getBoundingClientRect?.();
            if(!rect||rect.width<=0||rect.height<=0)return false;
            const style=typeof getComputedStyle==="function"?getComputedStyle(node):null;
            return !style||style.display!=="none"&&style.visibility!=="hidden";
          });
          if(triggers.length!==1)return false;
          // encoded_image is document-level in the observed Google DOM, not
          // a descendant of QdEQIc. The exact selector and unique hit bind it.
        }
      }
      // A KZ legacy picker or a competing Yandex TR exact file input makes
      // the direct lane ambiguous. Mirror the adapter's recognized identities.
      if(sel==="input.CbirCore-FileInput[type=file],input[type=file]#image-search.image-search__picker"){
        let entry;try{entry=new URL(url);}catch{return false;}
        const yandexKz=["yandex.kz","www.yandex.kz"].includes(entry.hostname)&&/^\/images(?:\/search)?\/?$/i.test(entry.pathname);
        const yandexTr=["yandex.com.tr","www.yandex.com.tr"].includes(entry.hostname)&&/^\/gorsel\/search\/?$/i.test(entry.pathname)&&entry.searchParams.get("rpt")==="imageview";
        if(!yandexKz&&!yandexTr)return false;
        const exact=[...document.querySelectorAll("input[type=file]")].filter(input=>{
          const classes=String(input.getAttribute("class")||"").split(/\s+/);
          return classes.includes("CbirCore-FileInput")||(input.id==="image-search"&&classes.includes("image-search__picker"));
        });
        if(exact.length!==1||exact[0]!==hits[0])return false;
      }
      return hits.length===1&&hits[0].isConnected&&!hits[0].matches(':disabled,[capture],[aria-disabled=true]')&&!hits[0].closest('[inert],[aria-disabled=true]')&&!hits[0].files?.length;
    }});}catch{return null;}
    const r=Array.isArray(rows)&&rows.length===1?rows[0]:null;
    return r?.frameId===0&&typeof r.documentId==="string"&&r.documentId&&(!documentId||r.documentId===documentId)&&r.result===true?r.documentId:null;
  };
  if(!await checkTab())return null;
  const id=await read(expectedDocumentId);
  if(!id||!await checkTab()||await read(id)!==id||!await checkTab())return null;
  return {documentId:id,selector};
}
// Page preparation is outside the foreground lock. An admitted exact input
// is rechecked after its bounded direct lane wait, without activating the tab.
// The fallback action retains the existing serialized foreground path.
// A late exact Pinterest input can be used once without replaying a click.
function pinterestLateInputEligible(engine,error,attempt){
 const e=error?.evidence;
 return /^pinterest-lens(?:-(?:us|uk|de|fr|jp))?$/.test(engine?.id||"")&&engine.category==="reverse"&&attempt===1&&
   e?.phase==="FAILED"&&e.engineId===engine.id&&["UPLOAD_CONTROL_NOT_FOUND","PINTEREST_PANEL_INPUT_TIMEOUT"].includes(e.errorCode)&&
   typeof error.documentId==="string"&&!!error.documentId&&e.handoffAttempted===false&&e.fileInputAccepted===false&&e.siteResultRoute===false&&
   e.siteAccepted===false&&e.images===0&&Array.isArray(e.steps)&&e.steps.some(x=>x.stage==="FAILED")&&e.steps.every(x=>["ENTRY_FOUND","FAILED"].includes(x.stage));
}
async function recoverPinterestLateInput(tabId,engine,entryUrl,error,attempt,{inspect,isCurrent,probe,queue,action,onRetry,onQueued,delay,clock=()=>Date.now()}){
 if(!pinterestLateInputEligible(engine,error,attempt))throw error;
 const safe=async()=>{const c=await inspect();return c.taskCurrent===true&&c.sameEntry===true&&c.blocked===false&&await isCurrent();};
 const deadline=clock()+5000;
 for(let i=0;i<11&&clock()<=deadline;i++){
  if(!await safe()||clock()>deadline)throw error;
  const ready=await probe(tabId,entryUrl,engine,isCurrent,error.documentId);
  // Browser API reads can settle after the discovery window. A late
  // completion cannot authorize a new upload or enqueue another attempt.
  if(clock()>deadline)throw error;
  if(ready?.documentId===error.documentId&&ready.selector){
   await onRetry();
   if(clock()>deadline||!await safe()||clock()>deadline)throw error;
   const queuedAt=clock();
   return queue(async()=>{
    if(!await safe())throw error;
    const confirmed=await probe(tabId,entryUrl,engine,isCurrent,error.documentId);
    if(!confirmed||confirmed.documentId!==ready.documentId||confirmed.selector!==ready.selector)throw error;
    await onQueued(clock()-queuedAt,"upload-direct-lane");
    // Logging yields control. Recheck blocked/current state before handing
    // off to the production action, which rebinds the exact input/document.
    if(!await safe())throw error;
    return action(entryUrl,ready.documentId,ready.selector);
   },tabId,true,{isCurrent});
  }
  if(i<10&&clock()<deadline)await delay(Math.min(500,deadline-clock()));
 }
 throw error;
}
async function runGuardedUpload(tabId,engine,entryUrl,action,isCurrent,withFocus=fn=>fn(),{
  resolveEntry=true,onQueued=()=>{},onRebound=()=>{},onRetry=async()=>{},delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
}={}){
  const inspect=()=>inspectPreHandoffRetry(tabId,entryUrl,isCurrent);
  let attempt=0,retryDocumentId=null;
  try{return await JingSouUploadConfirmation.runPreHandoffRetry(async()=>{
    if(attempt===0&&resolveEntry){const previous=entryUrl;entryUrl=await resolveQueuedEntry(tabId,engine,entryUrl,isCurrent);if(previous!==entryUrl)await onRebound(entryUrl,previous);}
    const ready=await waitForQueuedUploadReady(tabId,entryUrl,isCurrent,delay,resolveEntry?engine:null);
    const queuedAt=Date.now();
    const execute=async()=>{
      await onQueued(Date.now()-queuedAt,ready?'upload-direct-lane':'upload-focus-lane');
      await assertUploadTarget(tabId,entryUrl,isCurrent);
      if(attempt>0&&!JingSouUploadConfirmation.preHandoffRetry({
        ...await inspect(),engine,localUpload:true,errorCode:"PRE_HANDOFF_CONTROL_NOT_FOUND"
      }))throw Error("UPLOAD_CANCELLED: 重试排队期间页面或任务已变化");
      if(ready&&(!await probeDirectUploadControl(tabId,entryUrl,engine,isCurrent,retryDocumentId||ready.documentId)||retryDocumentId&&retryDocumentId!==ready.documentId))throw Error("UPLOAD_TARGET_CHANGED: 上传控件或文档已变化");
      attempt++;
      try{return await action(entryUrl,retryDocumentId||ready?.documentId||null,ready?.selector||null);}catch(error){if(error?.code==="PRE_HANDOFF_CONTROL_NOT_FOUND")retryDocumentId=error.documentId||null;throw error;}
    };
    return queueSearchUpload(async()=>{
      // Before taking foreground focus, validate queued task and URL again.
      await assertUploadTarget(tabId,entryUrl,isCurrent);
      return ready?execute():withFocus(execute);
    },tabId,!!ready,{isCurrent});
  },{engine,localUpload:true,inspect,onRetry:async()=>{await onRetry();await delay(650);}});}
  catch(error){return recoverPinterestLateInput(tabId,engine,entryUrl,error,attempt,{inspect,isCurrent,probe:probeDirectUploadControl,queue:queueSearchUpload,action,onRetry,onQueued,delay});}
}

async function runLiveSearch(engines, value, groupTitle, sourceImage = "", keepTabs = false, background = true, customIds = [], uploadValue = value, textConstraints = null, onOpened = ()=>{}, rotation=null, customSnapshot=[]) {
  await globalManagerSettingsReady;
  if (!engines?.length&&!customSnapshot.some(e=>e.uploadFlow)) throw new Error("没有选择搜索网站");
  const engineValue = engine => engine.mode === "assist" || engine.id.startsWith("yandex") && engine.category === "reverse" ? uploadValue : value;
  const registeredEngines=new Map(engines.map(e=>[e.id,e]));
  engines = engines.map(engine => asLocalUploadEngine(engine, engineValue(engine)));
  const taskId = crypto.randomUUID();
  await saveSearchHistory(taskId,[...engines,...customSnapshot],value,engines[0]?.category||"reverse",{sourceImage});
  // Search input is not a download request. Use the in-memory file upload
  // path even when a legacy profile has trustedVisualUpload=true.
  let openedGallery=null,terminalFailure=false,previousActive=null;
  const searchGeneration=Date.now();
  const initialTaskKey=initialSearchKey(taskId,searchGeneration);
  try {
  let liveSourceInputEvidence=[];
  try{
    const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(String(uploadValue??value??"")));
    liveSourceInputEvidence=[{kind:"source-input",sha256:Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,"0")).join("")}];
  }catch(error){console.warn("LIVE_SOURCE_EVIDENCE_UNAVAILABLE",String(error?.message||error).slice(0,120));}
  const collected = new Map();
  const engineStatuses = Object.fromEntries([...engines,...customSnapshot].map((engine) => [engine.id, { name: engine.name, status: "pending", count: 0 }]));
  for(const engine of engines){
    const attemptId=crypto.randomUUID(),rawRegion=typeof engine.market==="string"?engine.market:typeof engine.region==="string"?engine.region:null;
    const region=typeof rawRegion==="string"&&/^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/.test(rawRegion.trim())?rawRegion.trim():null;
    const managerTaskId=taskId,managerGeneration=searchGeneration,now=Date.now();
    const runtime=JingSouTaskRuntime.createEngineRun({taskId,taskCreatedAt:searchGeneration,itemIndex:null,engineId:engine.id,region,
      attemptId,engineRunId:JingSouIdentity.engineRunId(taskId,engine.id),managerTaskId,managerGeneration,evidenceRefs:liveSourceInputEvidence},now);
    engineStatuses[engine.id]={...engineStatuses[engine.id],managerJob:{version:1,managerTaskId,managerGeneration,
      galleryTaskId:taskId,galleryGeneration:searchGeneration,engineId:engine.id,itemIndex:null,state:"queued",
      attemptId,engineRunId:runtime.engineRunId,region,runtimeVersion:2,runtime,updatedAt:now}};
  }
  const resultData = { taskId, pageTitle: `${groupTitle} · 实时搜索`, pageUrl: "", engineCategory: engines[0]?.category || "reverse", searchValue: value || "", sourceImage: sourceImage || "", textConstraints: textConstraints && typeof textConstraints.manual==="string" ? {manual:textConstraints.manual.slice(0,350),ai:String(textConstraints.ai||"").slice(0,350),mode:"source-text-index"} : null, images: [], createdAt: searchGeneration, updatedAt: Date.now(), running: true, engineStatuses };
  const rotationInfo=safeRotationMetrics(rotation);
  if(rotationInfo&&typeof rotation.originalDataUrl==="string"&&/^data:image\//.test(rotation.originalDataUrl)&&rotation.originalDataUrl.length<21000000){resultData.rotationOriginal=rotation.originalDataUrl;resultData.rotationInfo=rotationInfo;}
  if(rotationInfo)void recordBugTraceBatch(engines.map(engine=>({taskId,engineId:engine.id,stage:"ROTATION_PREPARED",status:"searching",metrics:rotationInfo})));
  resultData.engineTabs = {};
  resultData.initialSearchRunning=true;
  previousActive=await writeGalleryTask(resultData, true);
  const savedReference=await readGalleryTask(taskId);
  if(savedReference?.taskId!==taskId||savedReference.createdAt!==resultData.createdAt||savedReference.sourceImage!==resultData.sourceImage||savedReference.searchValue!==resultData.searchValue)throw Error("GALLERY_REFERENCE_WRITE_NOT_CONFIRMED");
  const galleryTab = await chrome.tabs.create({ url: `${chrome.runtime.getURL("gallery.html")}?task=${encodeURIComponent(taskId)}`, active: true });
  if(!Number.isInteger(galleryTab?.id))throw Error("GALLERY_OPEN_NOT_CONFIRMED");
  galleryTabs.set(galleryTab.id, taskId);
  collectorWindows.set(taskId, galleryTab.windowId);
  openedGallery=galleryTab.id;
  onOpened({taskId,galleryTabId:galleryTab.id,opened:true,running:true});
  // Custom engines must share the resource budget; do not launch them in a
  // separate unbounded parallel lane while built-in engines are uploading.
  const runCustomSearch = () => customIds.length ?
    openCustomReverseSearches(customIds, uploadValue, taskId, groupTitle, value,{snapshot:customSnapshot,isCurrent:()=>taskCurrent(),onRuntime:async(engine,managerJob)=>{
      if(!taskCurrent())return;
      engineStatuses[engine.id]={...engineStatuses[engine.id],managerJob};
      await publish(true);
    },onResult:async(engine,tab,report,status,error)=>{
      if(!taskCurrent())return;
      if(report){try{
        const current=report.isCurrent;
        if(typeof current!=="function"||!await current())throw Error("LEARNED_UPLOAD_RESULT_RULE_CHANGED");
        const origins=[...new Set([new URL(report.entry).origin,...(engine.uploadFlow?.resultRule?.coverOrigins||[])])].map(o=>o+"/*");
        await assertDispatchSnapshot([engine]);
        if(!await chrome.permissions.contains({origins}))throw Error("学习上传结果授权已变化");
        await bindSearchPage(tab.id,report.entry,report.documentId);
        await assertDispatchSnapshot([engine]);
        if(!await chrome.permissions.contains({origins}))throw Error("学习上传结果授权已变化");
        if(!await current())throw Error("LEARNED_UPLOAD_RESULT_RULE_CHANGED");
        // Rule and permission lookups yield to the tab. Recheck its exact
        // document before adding the learned result to a gallery snapshot.
        await bindSearchPage(tab.id,report.entry,report.documentId);
      }catch(e){report=null;status="manual";error=e.message;}}
      if(!taskCurrent())return;
      if(Number.isInteger(tab?.id))resultData.engineTabs[engine.id]=tab.id;
      const count=report?.cards.length||0;
      const customManager=engineStatuses[engine.id]?.managerJob;
      const customRunContext=engineRunContextFromManager(customManager,taskId,searchGeneration,engine.id,null);
      for(const image of report?.cards||[])if(![...collected.values()].some(row=>row.engineId===engine.id&&row.url===image.url&&row.sourcePage===image.sourcePage))
        appendUnmergedResult(collected,image,engine.id,collected.size,customRunContext);
      engineStatuses[engine.id]={...engineStatuses[engine.id],name:engine.name,count,
        status:count?"partial":status==="failed"?"failed":status==="cancelled"?"cancelled":status==="manual"||status==="opened"||status==="input-set"?"interrupted":"partial",
        diagnosis:count?"LEARNED_PREVIEWS_ONLY":status==="cancelled"?"USER_CANCELLED":"MANUAL_REVIEW_REQUIRED",
        ...(report?.recoveredRead&&count?{readRecovery:"same-document-double-read"}:{}),...(error?{error:String(error).slice(0,200)}:{})};
      if(!report?.checkpoint)completed++;await publish(true).catch(e=>console.warn("CUSTOM_GALLERY_PROGRESS_FAILED",String(e?.message||e).slice(0,90)));
      return {status,report,error};
    }}).catch(error => {for(const e of customSnapshot)if(engineStatuses[e.id]?.status==="pending")engineStatuses[e.id]={name:e.name,count:0,status:"failed",diagnosis:"CUSTOM_SEARCH_INTERRUPTED"};return {results: [], error: error.message};}) : Promise.resolve(null);

  let completed = 0;
  let publishQueue = Promise.resolve();
  const traceFingerprints=new Map();
  const engineModes=new Map(engines.map(engine=>[engine.id,engine.mode]));
  const engineUploadStrategies=new Map();
  const syncLiveEngineRunStatuses=(target=engineStatuses)=>{
    for(const engine of [...engines,...customSnapshot]){
      const status=target[engine.id],job=status?.managerJob;
      if(!job?.runtime||job.runtimeVersion!==2)continue;
      const receipt=status.uploadResultEvidence||{},pageReceipt=status.resultPageReceipt||{};
      const tabId=Number.isInteger(pageReceipt.tabId)?pageReceipt.tabId:Number.isInteger(receipt.tabId)?receipt.tabId:resultData.engineTabs?.[engine.id];
      const documentId=pageReceipt.documentId||receipt.documentId||status.documentId;
      const pageContext=Number.isInteger(tabId)&&typeof documentId==="string"&&documentId?{tabId,documentId}:null;
      const now=Math.max(Date.now(),job.runtime.updatedAt);
      const runtime=JingSouTaskRuntime.transitionFromEngineStatus(job.runtime,status,{now,
        code:status.errorCode||status.diagnosis||"",pageContext,evidenceRefs:Array.isArray(status.runtimeEvidenceRefs)?status.runtimeEvidenceRefs:[]});
      const nextStatus={...status,managerJob:{...job,state:JingSouTaskRuntime.managerStateFromRun(runtime.state),runtimeVersion:2,runtime,updatedAt:now}};
      delete nextStatus.runtimeEvidenceRefs;target[engine.id]=nextStatus;
    }
  };
  const publish = (running) => {
    if(terminalFailure)return Promise.resolve(false);
    const at=Date.now(),changes=[];
    for(const [engineId,status] of Object.entries(engineStatuses)){
      const current=status||{},signature=[
        current.stage||"",current.status||"",current.page||0,
        current.count||0,current.diagnosis||"",current.error||""
      ].join("|");
      if(traceFingerprints.get(engineId)===signature)continue;
      traceFingerprints.set(engineId,signature);
      changes.push({createdAt:at,taskId,engineId,collectorTabId:resultData.engineTabs?.[engineId],
        stage:current.stage||String(current.status||"pending").toUpperCase(),
        status:current.status||"pending",page:current.page||0,
        count:current.count||0,durationMs:current.totalSearchMs||0,
        searchStrategy:engineUploadStrategies.get(engineId)||(engineModes.get(engineId)==="assist"?"upload-preparing":"adaptive-direct"),
        errorCode:current.diagnosis||current.error||""});
    }
    if(changes.length)void recordBugTraceBatch(changes);
    const statusSnapshot=structuredClone(engineStatuses);
    const imageSnapshot=[...collected.entries()].map(([key,image])=>[key,structuredClone(image)]);
    const baseSnapshot={...resultData,engineTabs:{...(resultData.engineTabs||{})}};
    publishQueue = publishQueue.catch(()=>{}).then(async()=>{
      const snapshotImages=imageSnapshot.map(([,image])=>image);
      for(const engine of [...engines,...customSnapshot]){
        const status=statusSnapshot[engine.id],job=status?.managerJob;
        if(!job?.runtime||job.runtimeVersion!==2)continue;
        const context=engineRunContextFromManager(job,taskId,searchGeneration,engine.id,null);
        const kind=["done","partial"].includes(status.status)?"committed-image-set":"staged-image-set";
        const manifest=await digestEngineResultManifest(engine.id,snapshotImages,context,kind);
        status.runtimeEvidenceRefs=[...(status.runtimeEvidenceRefs||[]).filter(row=>!["staged-image-set","committed-image-set"].includes(row.kind)),manifest];
      }
      syncLiveEngineRunStatuses(statusSnapshot);
      for(const engine of [...engines,...customSnapshot]){
        const accepted=statusSnapshot[engine.id]?.managerJob,current=engineStatuses[engine.id]?.managerJob;
        if(!accepted?.runtime||!current||accepted.attemptId!==current.attemptId||
          accepted.managerTaskId!==current.managerTaskId||accepted.managerGeneration!==current.managerGeneration)continue;
        engineStatuses[engine.id]={...engineStatuses[engine.id],managerJob:{...current,state:accepted.state,
          runtimeVersion:accepted.runtimeVersion,runtime:accepted.runtime,updatedAt:accepted.updatedAt}};
      }
      return publishLiveResults(baseSnapshot,new Map(imageSnapshot),statusSnapshot,running);
    });
    return publishQueue;
  };
  const searchEngine = async (engine, {isCancelled=()=>false,safePoint=()=>false,checkpoint=null}={}) => {
    const input = engineValue(engine);
    const managerJob=engineStatuses[engine.id]?.managerJob;
    const runContext=engineRunContextFromManager(managerJob,taskId,searchGeneration,engine.id,null);
    const taskCurrent=async()=>{
      if(isCancelled()||galleryTabs.get(galleryTab.id)!==taskId||cancelledInitialSearchKeys.has(initialTaskKey)||!globalSearchManager.isTaskCurrent(taskId,searchGeneration))return false;
      await assertDispatchSnapshot([registeredEngines.get(engine.id)]);
      return !isCancelled()&&galleryTabs.get(galleryTab.id)===taskId&&!cancelledInitialSearchKeys.has(initialTaskKey)&&globalSearchManager.isTaskCurrent(taskId,searchGeneration);
    };
    let stage = "INIT";
    let failurePhase = "START";
    let snapshot = null;
    let yandexFirstImages=[],uploadSession=null;
    let workerTab;
    let isolated = false;
    const startedAt = Date.now();
    let pageLoadMs=0,firstResultMs=0,firstBatchParsed=0,firstBatchAdded=0;
    let firstBatchCollectionMs=0,lastBatchDurationMs=0;
    let searchStrategy=engine.mode==="assist"?"upload-preparing":"adaptive-direct";
    engineStatuses[engine.id] = { ...engineStatuses[engine.id], status: "searching" };
    await publish(true);
    try {
      if(!await taskCurrent())throw Error("TASK_CHANGED");
      failurePhase="ENGINE_PREFLIGHT";
      const webCheck=JingSouEngineCapabilities.preflight(engine,input);
      if(!webCheck.ok)throw Error(webCheck.code+": "+webCheck.message);
      failurePhase="SAFE_POINT";
      safePoint(checkpoint??{stage:"before-engine-navigation"});
      const navigationStartedAt=Date.now();
      failurePhase="COLLECTOR_TAB_CREATE";
      const created = await createCollectorTab(buildEngineUrl(engine, input), taskId, `${groupTitle} · 搜索`);
      workerTab = created.tab;
      resultData.engineTabs[engine.id] = workerTab.id;
      failurePhase="COLLECTOR_TAB_TRACE";
      if(!await traceCollectorTab(workerTab.id,taskId,engine.id))throw Error("COLLECTOR_GROUP_UNAVAILABLE");
      isolated = created.isolated;
      failurePhase="COLLECTOR_PAGE_READY";
      const pageLoadCompleted=await waitForTabReady(workerTab.id,engine.mode==="assist"?25000:14000);
      if(pageLoadCompleted)pageLoadMs=Math.max(0,Date.now()-navigationStartedAt);
      if(!pageLoadCompleted){
        engineStatuses[engine.id]={...engineStatuses[engine.id],
          pageLoadWarning:"PAGE_LOAD_TIMEOUT",stage:"PAGE_LOAD_TIMEOUT_CONTINUED"};
        if(engine.id.startsWith("google-lens"))void recordBugTraceBatch([{taskId,engineId:engine.id,collectorTabId:workerTab.id,
          stage:"COLLECTOR_PAGE_READY_TIMEOUT",status:"searching",errorCode:"PAGE_LOAD_TIMEOUT"}]);
        await publish(true);
      }
      // Slow SPA pages may be usable before browser 'complete'; continue the
      // page-specific readiness probe but never record timeout as loaded.
      stage = pageLoadCompleted ? "PAGE_LOADED" : "PAGE_LOAD_TIMEOUT_CONTINUED";
      // Slow Lens SPA may expose a valid file input before complete.
      if(isKeywordSearchCategory(engine.category)){
        stage="VERIFY_KEYWORD_ROUTE";
        await ensureKeywordResultRoute(workerTab.id,engine,input);
      }
      let uploadStartUrl = (await chrome.tabs.get(workerTab.id).catch(() => ({ url: "" }))).url || "";
      const localUpload=shouldAutoUploadLocalImage(engine,input);
      // Multi-engine image search uploads are serialized, but a hidden visual
      // picker may not initialize until this tab has briefly been foregrounded.
      // Focus only while handing off the file; then return to the gallery.
      const trusted=false;
      let uploadHandoff=null;
      if(localUpload){
        uploadHandoff=await runGuardedUpload(workerTab.id,engine,uploadStartUrl,async (actualEntry,documentId,directSelector)=>{
          uploadStartUrl=actualEntry;
          uploadSession=await createUploadResultSession(taskId,workerTab.id,engine,uploadStartUrl,taskCurrent);
          return uploadSearchImage(workerTab.id,engine,input,taskId,taskCurrent,false,actualEntry,documentId,directSelector);
        },taskCurrent,fn=>withUploadTabFocus(workerTab.id,galleryTab.id,fn),{
          onQueued:(queueWaitMs,lane)=>{
            searchStrategy=lane;engineUploadStrategies.set(engine.id,lane);
            engineStatuses[engine.id]={...engineStatuses[engine.id],stage:"UPLOAD_QUEUE_ENTERED",status:"searching"};
            void publish(true);
            void recordBugTraceBatch([{taskId,engineId:engine.id,collectorTabId:workerTab?.id,stage:"UPLOAD_QUEUE_ENTERED",status:"searching",searchStrategy:lane,metrics:{queueWaitMs}}]);
          },
          onRebound:()=>void recordBugTraceBatch([{taskId,engineId:engine.id,collectorTabId:workerTab?.id,stage:"UPLOAD_ENTRY_REBOUND",status:"searching",metrics:{entryRebound:1}}]),
          onRetry:async()=>{stage="UPLOAD_PRE_HANDOFF_RETRY";engineStatuses[engine.id]={...engineStatuses[engine.id],stage,status:"searching"};await publish(true);}
        });
        uploadSession?.observe(uploadHandoff);
        engineStatuses[engine.id]={...engineStatuses[engine.id],stage:"UPLOAD_HANDOFF_RETURNED",status:"searching",
          ...(uploadSession?{uploadResultEvidence:uploadSession.snapshot()}:{})};
        await publish(true);
      }
      const runReadiness=()=>readinessWithYandexTrRetry(workerTab.id,engine,{local:localUpload,trusted,uploadStartUrl,uploadHandoff,mode:"live",session:uploadSession,onEvidence:(stage,metrics)=>void recordBugTraceBatch([{taskId,engineId:engine.id,collectorTabId:workerTab?.id,stage,status:"searching",metrics}]),onStage:next=>{stage=next;engineStatuses[engine.id]={...engineStatuses[engine.id],stage:next,status:"searching"};void publish(true);}},{taskId,value:input,isCurrent:taskCurrent,withFocus:fn=>withUploadTabFocus(workerTab.id,galleryTab.id,fn)});
      const checked=await runReadiness();
      uploadSession=checked.session;const ready=checked.readiness;
      engineStatuses[engine.id]={...engineStatuses[engine.id],stage:"RESULT_READY",status:"searching",
        ...(uploadSession?{uploadResultEvidence:uploadSession.snapshot()}:{})};
      await publish(true);
      if(!await taskCurrent())throw Error("TASK_CHANGED");
      if(ready.first)yandexFirstImages=ready.first.images||[];
      let added=0,parsed=0;
      const publishedImageKeys=new Map();
      const publishImages=images=>appendEngineImageBatch(collected,images,engine.id,publishedImageKeys,runContext);
      // The first CBIR readiness probe has already parsed result images:
      // publish NOW rather than risking losing these cards in a later sweep.
      if(uploadSession&&yandexFirstImages.length)await uploadSession.assertPublish();
      if(yandexFirstImages.length){
        added+=publishImages(yandexFirstImages);
        parsed+=yandexFirstImages.length;
        if(added>0){
          firstResultMs=Date.now()-startedAt;
          firstBatchParsed=yandexFirstImages.length;
          firstBatchAdded=added;
          void recordBugTraceBatch([{taskId,engineId:engine.id,collectorTabId:workerTab?.id,
            stage:"RESULT_IMAGES_CONFIRMED",status:"done",
            count:added,durationMs:firstResultMs}]);
        }
        engineStatuses[engine.id]={...engineStatuses[engine.id],status:"searching",
          stage:engine.id.startsWith("yandex")?"YANDEX_FIRST_RESULTS_SAVED":"RESULT_IMAGES_CONFIRMED",count:added,parsed,firstResultMs,
          firstBatchParsed,firstBatchAdded,batchCount:1};
        await publish(true);
      }
      if(/^bing-visual(?:-(?:us|uk|de|fr|jp|ca|au|hk))?$/.test(engine.id)){
        const routeUrl=(await chrome.tabs.get(workerTab.id).catch(()=>({url:""}))).url||"";
        const routeClass=classifyBingVisualRoute(routeUrl);
        engineStatuses[engine.id]={...engineStatuses[engine.id],resultSurface:routeClass};
        void recordBugTraceBatch([{taskId,engineId:engine.id,collectorTabId:workerTab?.id,stage:routeClass,
          status:"searching",count:added,searchStrategy}]);
      }
      stage="COLLECTING";
      engineStatuses[engine.id]={...engineStatuses[engine.id],stage};
      const continuation=await JingSouSearchContinuation.collect(workerTab.id,engine,JingSouUploadResultSession.wrap(createSearchPageAPI(taskCurrent),uploadSession),{
        maxPages:5,
        onPage:async info=>{
          if(!await taskCurrent())throw Error("TASK_CHANGED");
          if(uploadSession)await uploadSession.assertPublish();
          parsed+=info.parsed;
          const beforeAdded=added;
          added+=publishImages(info.newImages);
          if(info.updatedImages?.length)applyContinuationProvenance(collected,info.updatedImages,engine.id);
          const elapsedMs=Date.now()-startedAt;
          // A parsed empty page, or an already-known image, is NOT the first result.
          if(!firstResultMs&&added>beforeAdded){
            firstResultMs=elapsedMs;
            firstBatchParsed=info.parsed;
            firstBatchAdded=added-beforeAdded;
            firstBatchCollectionMs=Number(info.elapsedMs)||0;
            // Actual collector additions, never "website opened" or suggestions,
            // are the only proof of a first matched result in the Bug chain.
            void recordBugTraceBatch([{taskId,engineId:engine.id,collectorTabId:workerTab?.id,
              stage:"RESULT_IMAGES_CONFIRMED",status:"done",
              count:added-beforeAdded,durationMs:elapsedMs}]);
          }
          lastBatchDurationMs=Number(info.pageDurationMs)||0;
          const resultPageReceipt=galleryPageReceipt(workerTab.id,info);
          engineStatuses[engine.id]={...engineStatuses[engine.id],...(resultPageReceipt?{resultPageReceipt}:{}),status:"searching",
            page:info.page,maxPages:info.maxPages,batchMode:info.mode,count:added,parsed,
            firstResultMs,firstBatchParsed,firstBatchAdded,firstBatchCollectionMs,
            lastBatchDurationMs,batchCount:info.page,totalSearchMs:elapsedMs};
          await publish(true);
        }
      });
      if(continuation.stoppedReason==="RESULT_CONTEXT_CHANGED"&&continuation.contextPhase){
        const phases=new Set(["URL_CHANGED","NAVIGATION_PENDING","PAGE_LOADING","TAB_REMOVED","DOCUMENT_REPLACED","DOCUMENT_UNREADABLE","DOCUMENT_STABLE","PROBE_FAILED","BIND_CONTEXT_CHANGED","COLLECT_CONTEXT_CHANGED","EXPECTED_NEXT_MISMATCH","DYNAMIC_URL_MISMATCH","RESULT_ROUTE_MISMATCH","NAVIGATION_RECEIPT_INVALID","DYNAMIC_ADVANCE_CONTEXT_CHANGED"]);
        if(phases.has(continuation.contextPhase))void recordBugTraceBatch([{taskId,engineId:engine.id,collectorTabId:workerTab?.id,
          stage:"RESULT_CONTEXT_"+continuation.contextPhase,status:"partial",errorCode:"RESULT_CONTEXT_CHANGED"}]);
      }
      if(!await taskCurrent())throw Error("TASK_CHANGED");
      if(!added&&!parsed&&(["google","bing","yandex","pinterest","sogou"].includes(JingSouEngineCapabilities.describe(engine).family)||engine.id==="baidu"))throw Error("NO_RESULTS");
      stage = "MERGED";
      const totalSearchMs=Date.now()-startedAt;
      const performanceMetrics={...snapshot,parsed,merged:added,pageLoadMs,firstResultMs,firstBatchParsed,
        firstBatchAdded,firstBatchCollectionMs,lastBatchDurationMs,
        totalSearchMs,totalPages:continuation.visitedPages};
      let liveResultEvidenceRefs=[];
      try{
        const imageEvidence=await retryImageSetEvidence([...collected.values()].filter(image=>image.engineId===engine.id));
        const receiptEvidence=await retryUploadReceiptEvidence(engine.id,uploadSession?.snapshot());
        liveResultEvidenceRefs=[{kind:"staged-image-set",sha256:imageEvidence.sha256,count:imageEvidence.count},...(receiptEvidence?[receiptEvidence]:[])];
      }catch(e){console.warn("LIVE_RESULT_EVIDENCE_UNAVAILABLE",engine.id,String(e?.message||e).slice(0,120));}
      engineStatuses[engine.id] = { ...engineStatuses[engine.id],
        stage:"MERGED",status:JingSouSearchContinuation.isPartialStop(continuation.stoppedReason)?"partial":"done",
        page:continuation.visitedPages,maxPages:5,batchMode:continuation.pages.at(-1)?.mode||"first",
        paginationStop:continuation.stoppedReason,
        count:added, added, diagnosis:added?(JingSouSearchContinuation.isPartialStop(continuation.stoppedReason)?continuation.stoppedReason:"OK"):parsed?"DEDUP_ALL":"RESULT_PARSE_EMPTY",
        firstResultMs,firstBatchParsed,firstBatchAdded,firstBatchCollectionMs,
        lastBatchDurationMs,totalSearchMs,metrics:performanceMetrics,uploadResultEvidence:uploadSession?.snapshot(),
        runtimeEvidenceRefs:liveResultEvidenceRefs };
      completed++;
      await recordEngineDiagnostic({ taskId, engineId: engine.id, collectorTabId:workerTab?.id, engineName: engine.name,
        stage,status:added>0?(engineStatuses[engine.id].status==="partial"?"partial":"success"):"no-results",
        durationMs:totalSearchMs,count:added,
        diagnosis:engineStatuses[engine.id].diagnosis,
        searchStrategy,metrics:performanceMetrics,
        healthStatus:engineStatuses[engine.id].status==="partial"?(added>0?"partial":"failed"):added>0?"success":"no-results",
        healthDiagnosis:engineStatuses[engine.id].status==="partial"?continuation.stoppedReason:undefined });
      return {outcome:added>0&&engineStatuses[engine.id].status!=="partial"?"positive":"neutral"};
    } catch (error) {
      if(error?.code==="MANAGER_SAFE_CHECKPOINT")throw error;
      if(cancelledInitialSearchKeys.has(initialTaskKey)){
        const retained=[...collected.values()].filter(item=>item.engineId===engine.id).length;
        engineStatuses[engine.id]={...engineStatuses[engine.id],status:retained?"partial":"cancelled",
          stage:"USER_CANCELLED",diagnosis:"USER_CANCELLED",count:retained};
        await publish(true);
        return {outcome:"cancelled"};
      }
      // RC3.3: a result-reading retry MUST NOT submit a second upload.
      // Authentication, missing upload input, or unconfirmed file transfers
      // cannot be "fixed" by collecting arbitrary public image thumbnails.
      let recoveryDiagnosis="";
      const retryPolicy=JingSouReadRecovery.decide({
        family:JingSouEngineCapabilities.describe(engine).family,category:engine.category,error,
        localUpload:shouldAutoUploadLocalImage(engine,input),handoffPossible:uploadSession?.snapshot().handoffMayHaveOccurred===true,
        hasResults:[...collected.values()].some(item=>item.engineId===engine.id),
        attempt:0,taskCurrent:galleryTabs.get(galleryTab.id)===taskId
      });
      if(workerTab?.id&&retryPolicy.allowed){
        try{
          const isCurrent=taskCurrent;
          const {images:recovered,resultUrl,documentId}=await recoverCurrentResult(workerTab.id,engine,{isCurrent,session:uploadSession});
          if(uploadSession)await uploadSession.assertPublish();
          else{if(!documentId)throw Error("RESULT_CONTEXT_CHANGED");await bindSearchPage(workerTab.id,resultUrl,documentId);}
          if(!await isCurrent()||(await requireCollectorTab(workerTab.id)).url!==resultUrl||!await isCurrent())throw Error("RESULT_CONTEXT_CHANGED");
          let recoveredAdded=0;
          recoveredAdded=appendEngineImageBatch(collected,recovered,engine.id,publishedImageKeys,runContext);
          if(recovered.length){
            const totalSearchMs=Date.now()-startedAt;
            if(!firstResultMs&&recoveredAdded>0){firstResultMs=totalSearchMs;firstBatchParsed=recovered.length;firstBatchAdded=recoveredAdded;}
            const performanceMetrics={pageLoadMs,firstResultMs,firstBatchParsed,firstBatchAdded,
              firstBatchCollectionMs,lastBatchDurationMs,totalSearchMs,totalPages:1};
            engineStatuses[engine.id]={...engineStatuses[engine.id],
              status:"done",stage:"AUTO_READ_RECOVERED",
              count:[...collected.values()].filter(item=>item.engineId===engine.id).length,
              parsed:recovered.length,added:recoveredAdded,
              firstResultMs,firstBatchParsed,firstBatchAdded,lastBatchDurationMs,totalSearchMs,
              metrics:performanceMetrics,uploadResultEvidence:uploadSession?.snapshot(),
              diagnosis:recoveredAdded?"AUTO_RECOVERED":"DEDUP_ALL"};
            await publish(true);
            completed++;
            await recordEngineDiagnostic({ taskId, engineId: engine.id, collectorTabId:workerTab?.id,engineName:engine.name,
              stage:"AUTO_READ_RECOVERED",status:recoveredAdded>0?"success":"no-results",durationMs:totalSearchMs,
              count:recoveredAdded,diagnosis:recoveredAdded?"AUTO_RECOVERED":"DEDUP_ALL",
              searchStrategy,metrics:performanceMetrics});
            return {outcome:recoveredAdded>0?"positive":"neutral"};
          }
        }catch(recoveryError){
          const code=JingSouReadRecovery.classify(recoveryError);
          const specific=JingSouEngineHealth.failureCode({error:recoveryError});
          if(code!=="UNKNOWN")recoveryDiagnosis=specific!=="UNKNOWN"?specific:code==="CONTEXT_LOST"?"RESULT_CONTEXT_CHANGED":code==="UPLOAD_FAILURE"?"UPLOAD_FAILED":code;
          void recordBugTraceBatch([{taskId,engineId:engine.id,collectorTabId:workerTab?.id,stage:"AUTO_READ_RECOVERY_FAILED",status:"failed",errorCode:JingSouReadRecovery.classify(recoveryError)}]);
        }
      }else if(["google","bing","pinterest","yandex"].includes(JingSouEngineCapabilities.describe(engine).family)){
        void recordBugTraceBatch([{taskId,engineId:engine.id,collectorTabId:workerTab?.id,
          stage:"AUTO_RETRY_SKIPPED",status:"searching",count:0,
          durationMs:Date.now()-startedAt,errorCode:retryPolicy.code}]);
      }
      const reason=recoveryDiagnosis||String(error?.message||error||"");
      // Separate site-displayed errors and missing upload controls from
      // genuine no-result parsing. Diagnose only by finite allowlisted codes.
      const exactDiagnosis=JingSouUploadConfirmation.classify(error);
      const diagnosis=recoveryDiagnosis||(exactDiagnosis!=="UNKNOWN"?exactDiagnosis:/PRE_HANDOFF_CONTROL_NOT_FOUND/.test(reason)?"UPLOAD_CONTROL_NOT_FOUND":/KEYWORD_QUERY_ROUTE_NOT_READY|KEYWORD_RETRY_NAVIGATION_TIMEOUT/.test(reason)
        ?"KEYWORD_QUERY_NOT_SUBMITTED":/PINTEREST_NAVIGATION_TIMEOUT/.test(reason)
        ?"PINTEREST_NAVIGATION_TIMEOUT":/PINTEREST_LENS_RESULT_TIMEOUT/.test(reason)?"PINTEREST_LENS_RESULT_TIMEOUT":/PINTEREST_SITE_RESULT_ERROR/.test(reason)
        ?"PINTEREST_SITE_RESULT_ERROR":/UPLOAD_CONTROL_NOT_FOUND|未找到可用的图片上传控件/.test(reason)
        ?"UPLOAD_CONTROL_NOT_FOUND":/UPLOAD_INPUT_EMPTY/.test(reason)
        ?"UPLOAD_INPUT_EMPTY":/YANDEX_TR_VISUAL_ENTRY_NOT_READY/.test(reason)
        ?"YANDEX_TR_VISUAL_ENTRY_NOT_READY":/YANDEX_RESULT_MEDIA_TIMEOUT/.test(reason)?"YANDEX_RESULT_MEDIA_TIMEOUT":/YANDEX_FIRST_RESULTS_TIMEOUT/.test(reason)?"YANDEX_FIRST_RESULTS_TIMEOUT":/YANDEX_UPLOAD_NOT_CONFIRMED/.test(reason)
        ?"UPLOAD_NOT_CONFIRMED":/RESULT_ROUTE_UNCONFIRMED/.test(reason)?"RESULT_ROUTE_UNCONFIRMED":stage==="COLLECTING"
        ?identifyCollectionFailure(snapshot,0,0,0)
        :stage==="FILE_INPUT_SET"?"UPLOAD_NOT_CONFIRMED"
        :stage==="RESULT_READY"?"RESULT_PARSE_EMPTY"
        :stage==="PAGE_LOADED"?"UPLOAD_FAILED":stage==="INIT"?safeInitFailureCode(error):"TASK_FAILED");
      if(error?.code==="ENGINE_RUN_COMMIT_READBACK_MISMATCH")
        void recordBugTraceBatch([{taskId,engineId:engine.id,collectorTabId:workerTab?.id,
          stage:"ENGINE_RUN_COMMIT_READBACK_MISMATCH",status:"failed",durationMs:Date.now()-startedAt,
          errorCode:"ENGINE_RUN_COMMIT_READBACK_MISMATCH",mismatchFields:Array.isArray(error.details)?error.details:[]}]);
      if(stage==="INIT")
        void recordBugTraceBatch([{taskId,engineId:engine.id,collectorTabId:workerTab?.id,
          stage:"ENGINE_INIT_"+failurePhase+"_FAILED",status:"failed",durationMs:Date.now()-startedAt,errorCode:diagnosis}]);
      if(engine.id.startsWith("google-lens")&&shouldAutoUploadLocalImage(engine,input))
        void recordBugTraceBatch([{taskId,engineId:engine.id,collectorTabId:workerTab?.id,
          stage:"GOOGLE_UPLOAD_PIPELINE_FAILED",status:"failed",durationMs:Date.now()-startedAt,errorCode:diagnosis}]);
      const needsHuman=engine.id==="tineye"&&/SITE_REQUIRES_VERIFICATION|captcha|human verification/i.test(reason);
      const unreachable=engine.id==="yandex-ge"&&/ERR_|NET::|network|unreachable|timed out|timeout|无法访问|cannot access|SEARCH_TAB_REMOVED/i.test(reason);
      const retained=[...collected.values()].some(item=>item.engineId===engine.id);
      const totalSearchMs=Date.now()-startedAt;
      const performanceMetrics={...snapshot,pageLoadMs,firstResultMs,firstBatchParsed,firstBatchAdded,
        firstBatchCollectionMs,lastBatchDurationMs,totalSearchMs,
        totalPages:Number(engineStatuses[engine.id]?.page)||0};
      let failureEvidenceRefs=[];
      try{
        const imageEvidence=await retryImageSetEvidence([...collected.values()].filter(item=>item.engineId===engine.id));
        const receiptEvidence=await retryUploadReceiptEvidence(engine.id,uploadSession?.snapshot());
        failureEvidenceRefs=[{kind:"staged-image-set",sha256:imageEvidence.sha256,count:imageEvidence.count},...(receiptEvidence?[receiptEvidence]:[])];
      }catch{}
      engineStatuses[engine.id] = { ...engineStatuses[engine.id],
        status:retained?"partial":needsHuman?"verification-required":unreachable?"site-unreachable":"failed",
        stage,diagnosis:needsHuman?"SITE_REQUIRES_VERIFICATION":unreachable?"SITE_UNREACHABLE":diagnosis,
        firstResultMs,firstBatchParsed,firstBatchAdded,firstBatchCollectionMs,
        lastBatchDurationMs,totalSearchMs,metrics:performanceMetrics,error:reason||"采集失败",
        ...(uploadSession?{uploadResultEvidence:uploadSession.snapshot()}:{}),runtimeEvidenceRefs:failureEvidenceRefs };
      console.warn(`无法采集 ${engine.name}`, error);
      await recordEngineDiagnostic({ taskId, engineId: engine.id, collectorTabId:workerTab?.id, engineName: engine.name, stage, status: "failed",
        durationMs: totalSearchMs, diagnosis, searchStrategy, metrics:performanceMetrics, error: reason,
        mismatchFields:Array.isArray(error?.details)?error.details:[],
        healthStatus:retained?"partial":needsHuman?"verification-required":unreachable?"site-unreachable":"failed",
        healthCount:retained?[...collected.values()].filter(item=>item.engineId===engine.id).length:0 });
      return {outcome:JingSouAdaptiveSearch.normalize({status:"failed",diagnosis,error:reason})};
    } finally {
      // Keep collected pages in their collapsed task group. The user can close
      // the group once to remove every search page, without tab-strip clutter.
      await releaseCollectorTab(isolated);
      await publish(true);
    }
  };
  const directEngines=engines.filter(engine=>engine.mode!=="assist");
  const uploadEngines=engines.filter(engine=>engine.mode==="assist");
  const {diagnosticLogs=[],searchMaxConcurrency=4,keywordMaxConcurrency=3,uploadMaxConcurrency=1}=await chrome.storage.local.get(["diagnosticLogs","searchMaxConcurrency","keywordMaxConcurrency","uploadMaxConcurrency"]).catch(()=>({}));
  const agent=String(navigator?.userAgent||"");
  const browserFamily=/Edg\//.test(agent)?"Edge":/(Chrome|Chromium)\//.test(agent)?"Chrome":"unknown";
  const prior=JingSouAdaptiveSearch.verifiedEvidence(diagnosticLogs,directEngines.map(x=>x.id),{browserFamily});
  const ordered=directEngines; // Preserve the user-selected engine order; explicit order outranks health-based default ranking.
  let maxConcurrency=JingSouAdaptiveSearch.managedConcurrency(searchMaxConcurrency,4);
  let kindMaxConcurrency={keyword:JingSouAdaptiveSearch.managedConcurrency(keywordMaxConcurrency,3),upload:JingSouAdaptiveSearch.managedConcurrency(uploadMaxConcurrency,1)};
  const initialLimit=maxConcurrency;
  resultData.scheduler={mode:"unified-engine-manager",configuredMaxConcurrency:maxConcurrency,effectiveConcurrency:initialLimit,
   currentDirectLimit:Math.min(kindMaxConcurrency.keyword,prior.directLimit),uploadLimit:kindMaxConcurrency.upload,
   uploadHandoffLimit:1,reason:prior.reason,completedDirect:0,totalDirect:directEngines.length,
   completedUpload:0,totalUpload:uploadEngines.length,active:0,maxObservedConcurrency:0};
  await publish(true);
  const taskBaseCurrent=()=>galleryTabs.get(galleryTab.id)===taskId&&!cancelledInitialSearchKeys.has(initialTaskKey);
  const taskCurrent=()=>taskBaseCurrent()&&globalSearchManager.isTaskCurrent(taskId,searchGeneration);
  const engineDomain=engine=>{try{return new URL(engine.template||engine.home).hostname.toLowerCase();}catch{return null;}};
  const managedJobs=engines.map(engine=>({engine,kind:engine.mode==="assist"?"upload":"keyword",domainKey:engineDomain(engine),run:({isCancelled,safePoint,checkpoint})=>searchEngine(engine,{isCancelled,safePoint,checkpoint})}));
  const completedDirectIds=new Set(),completedUploadIds=new Set();
  const wakeManagedScheduler=()=>globalSearchManager.wake();
  globalSearchManager.setLimits({maxConcurrency,kindMaxConcurrency});
  const onConcurrencySetting=(changes,area)=>{
   if(area!=="local")return;
   if(changes.searchMaxConcurrency)maxConcurrency=JingSouAdaptiveSearch.managedConcurrency(changes.searchMaxConcurrency.newValue,4);
   if(changes.keywordMaxConcurrency)kindMaxConcurrency={...kindMaxConcurrency,keyword:JingSouAdaptiveSearch.managedConcurrency(changes.keywordMaxConcurrency.newValue,3)};
   if(changes.uploadMaxConcurrency)kindMaxConcurrency={...kindMaxConcurrency,upload:JingSouAdaptiveSearch.managedConcurrency(changes.uploadMaxConcurrency.newValue,1)};
   if(changes.searchMaxConcurrency||changes.keywordMaxConcurrency||changes.uploadMaxConcurrency){globalSearchManager.setLimits({maxConcurrency,kindMaxConcurrency});wakeManagedScheduler();}
  };
  chrome.storage.onChanged.addListener(onConcurrencySetting);
  const managedRun=globalSearchManager.enqueueTask({taskId,generation:searchGeneration,jobs:managedJobs,
   initialKindConcurrency:{keyword:prior.directLimit,upload:kindMaxConcurrency.upload},isCurrent:taskBaseCurrent,onProgress:async wave=>{
   if(!taskCurrent())return;const result=wave.results[0];
   if(result?.kind==="upload")completedUploadIds.add(result.engineId);else if(result?.engineId)completedDirectIds.add(result.engineId);
   resultData.scheduler={...resultData.scheduler,effectiveConcurrency:wave.nextLimit,
    currentDirectLimit:wave.kindLimits.keyword,uploadLimit:wave.kindLimits.upload,
    active:wave.active,maxObservedConcurrency:wave.maxObservedConcurrency,completedDirect:completedDirectIds.size,
    completedUpload:completedUploadIds.size,lastCompletedEngine:result?.engineId||"",lastOutcome:result?.outcome||"neutral"};
   await publish(true);
  }});
  let managedResult;
  try{managedResult=await managedRun;}finally{chrome.storage.onChanged.removeListener(onConcurrencySetting);}
  if(taskBaseCurrent()){
   const cancelledEngineIds=new Set([...(managedResult?.skipped||[]),...(managedResult?.completed||[]).filter(row=>row.outcome==="cancelled").map(row=>row.engineId)]);
   for(const engineId of cancelledEngineIds){const status=engineStatuses[engineId];if(!status)continue;const retained=[...collected.values()].filter(item=>item.engineId===engineId).length;engineStatuses[engineId]={...status,status:retained?"partial":"cancelled",stage:"ENGINE_CANCELLED",diagnosis:"USER_CANCELLED",count:retained};}
   if(cancelledEngineIds.size)await publish(true);
  }
  await publishQueue.catch(error=>console.warn("GALLERY_PROGRESS_WRITE_FAILED",String(error?.code||"storage-failure")));
  if(cancelledInitialSearchKeys.has(initialTaskKey)){
    for(const [engineId,status] of Object.entries(engineStatuses)){
      if(["pending","searching","continuing"].includes(status?.status)){
        const retained=[...collected.values()].filter(item=>item.engineId===engineId).length;
        engineStatuses[engineId]={...status,status:retained?"partial":"cancelled",stage:"USER_CANCELLED",diagnosis:"USER_CANCELLED",count:retained};
      }
    }
    resultData.running=false;resultData.initialSearchRunning=false;
    await publish(false);collectorGroups.delete(taskId);
    return {taskId,count:collected.size,engines:completed,stopped:true,cancelled:true};
  }
  if(!taskCurrent()){collectorGroups.delete(taskId);return {taskId,count:collected.size,engines:completed,stopped:true};}
  // Only collapse the finished collector group: premature collapse can
  // background-throttle upload dialogs and dynamically rendered results.
  const customResult=await runCustomSearch();
  if(!taskCurrent()){collectorGroups.delete(taskId);return {taskId,count:collected.size,engines:completed,stopped:true};}
  if(await publishLiveResults(resultData, collected, engineStatuses, false)===false)return {taskId,count:0,engines:0,stopped:true};
  const completedGroupId=collectorGroups.get(taskId);
  if(completedGroupId!==undefined){
    if(!recoveryGuard.busy(taskId)){
      await chrome.tabGroups.update(completedGroupId,{collapsed:true}).catch(()=>{});
      collectorGroups.delete(taskId);
    }
  }
  if (galleryTab?.id) try { await chrome.tabs.update(galleryTab.id, { active: true }); } catch {}
  return { taskId, count: collected.size, engines: completed, custom: customResult };
  } catch(error){
    terminalFailure=true;
    if(openedGallery!==null){
      const failed=livePublishQueue.catch(()=>{}).then(async()=>{
        const current=()=>galleryTabs.get(openedGallery)===taskId;
        const sameGeneration=row=>row?.taskId===taskId&&row.createdAt===searchGeneration;
        if(!current())return;
        const latest=await readGalleryTask(taskId);
        if(!current()||!sameGeneration(latest))return;
        const statuses=Object.fromEntries(Object.entries(latest.engineStatuses||{}).map(([id,status])=>[
          id,!status.manualRecovery&&["pending","searching","continuing"].includes(status.status)?
            {...status,status:status.count>0?"partial":"failed",stage:"LIVE_SEARCH_INTERRUPTED",diagnosis:"LIVE_SEARCH_INTERRUPTED"}:status
        ]));
        await writeGalleryTask({...latest,engineStatuses:statuses,initialSearchRunning:false,running:Object.values(statuses).some(x=>["pending","searching","continuing"].includes(x.status)),updatedAt:Date.now(),taskFailure:"LIVE_SEARCH_INTERRUPTED"},false,row=>current()&&sameGeneration(row));
      });
      livePublishQueue=failed;
      await failed.catch(()=>{});
    }else await rollbackPendingGallery(taskId,previousActive,searchGeneration).catch(()=>{});
    throw error;
  } finally {
    cancelledInitialSearchKeys.delete(initialTaskKey);
    if(!recoveryGuard.busy(taskId))collectorWindows.delete(taskId);
  }
}


// Main frame is replaced during a real visual-search upload/redirect.
// Reattach to the current document on the next read; never replay a file upload.
// Only retry injection of definitions before file handoff, never replay upload.
async function injectUploadAdapter(tabId,entry,isCurrent,documentId){
  if(typeof documentId!=="string"||!documentId)throw Error("UPLOAD_TARGET_CHANGED");
  for(let attempt=0;attempt<3;attempt++){
    if(!await isCurrent())throw Error("TASK_CHANGED");
    const t=await requireCollectorTab(tabId);
    if(t.url!==entry||t.pendingUrl)throw Error("UPLOAD_TARGET_CHANGED");
    try{
      const rows=await chrome.scripting.executeScript({target:{tabId,documentIds:[documentId]},files:["adapters/upload-rules.js","adapters/visual-entry.js","adapters/upload-confirmation.js","adapters/upload-runtime.js"]});
      const row=Array.isArray(rows)&&rows.length===1?rows[0]:null;
      if(!row||row.frameId!==0||row.documentId!==documentId)throw Error("UPLOAD_TARGET_CHANGED");
      return;
    }catch(e){if(attempt===2||!isTransientFrameRemoved(e))throw e;await new Promise(r=>setTimeout(r,380));}
  }
}
function isTransientFrameRemoved(error){
  return /Frame with ID \d+ was removed|frame.*(?:removed|detached)|No frame with id|Execution context was destroyed|Cannot find context|Cannot find object with given id/i.test(String(error?.message||error||""));
}
async function executeReadAfterNavigation(tabId,operation,{attempts=5,delayMs=380}={}){
  let lastError;
  for(let attempt=0;attempt<attempts;attempt++){
    try{return await operation();}
    catch(error){
      if(!isTransientFrameRemoved(error))throw error;
      lastError=error;
      const tab=await chrome.tabs.get(tabId).catch(()=>null);
      if(!tab)throw new Error("SEARCH_TAB_CLOSED_DURING_NAVIGATION: 搜索页在重定向期间关闭");
      if(attempt+1<attempts)await new Promise(resolve=>setTimeout(resolve,delayMs*(attempt+1)));
    }
  }
  throw new Error("SEARCH_FRAME_TRANSITION_TIMEOUT: 搜索页主框架持续切换，无法读取新结果页；"+String(lastError?.message||""));
}
function inspectVisualSearchResults(engineId, uploadStartUrl, trustedUploadConfirmed=false) {
  if(/^bing-visual(?:-(?:us|uk|de|fr|jp|ca|au|hk))?$/.test(engineId))engineId="bing-visual";
  const host = location.hostname.toLowerCase();
  const path = location.pathname.toLowerCase();
  const query = new URLSearchParams(location.search);
  const present=key=>Boolean(query.get(key)?.trim());
  const domImageCount = [...document.images].filter((img) => {
    const width = img.naturalWidth || img.width || 0;
    const height = img.naturalHeight || img.height || 0;
    return width >= 110 && height >= 85 && width * height >= 20000;
  }).length;
  // New Yandex Images pages may keep their cards in embedded initialState,
  // with no rendered <img> elements in the initial DOM.
  let embeddedImageCount = 0;
  if (engineId.startsWith("yandex")) {
    for (const el of document.querySelectorAll('[data-state]')) {
      const raw = el.getAttribute("data-state");
      if (!raw || raw.length < 100) continue;
      try {
        const data=JSON.parse(raw);
        const initial=data?.initialState||data?.state||data;
        const cards=initial?.serpList?.items;
        embeddedImageCount+=Array.isArray(cards?.keys)?cards.keys.length:0;
        const sites=initial?.cbirSites?.sites;
        embeddedImageCount+=Array.isArray(sites)?sites.length:0;
        // New CBIR states store cards in nested result arrays without keys.
        // Detect image records rather than counting every object as a result.
        const stack=[initial],seen=new Set();
        let inspected=0;
        while(stack.length&&inspected<1500&&embeddedImageCount<2){
          const node=stack.pop();
          if(!node||typeof node!=="object"||seen.has(node))continue;
          seen.add(node);inspected++;
          if(Array.isArray(node)){
            for(const v of node.slice(0,240))if(v&&typeof v==="object")stack.push(v);
          }else{
            const candidate=node.originalImage?.url||node.origUrl||node.img_href||
              node.du||node.thumb?.url||node.preview?.url||node.image?.url;
            if(typeof candidate==="string"&&/^https?:\/\//i.test(candidate))
              embeddedImageCount++;
            for(const v of Object.values(node).slice(0,70))
              if(v&&typeof v==="object")stack.push(v);
          }
        }
      } catch {}
      if (embeddedImageCount >= 2) break;
    }
  }
  const imageCount = Math.max(domImageCount, embeddedImageCount);
  const pageText = document.body?.innerText || "";
  // Capture actual site-side upload errors rather than labeling a failed
  // request as a network problem with no actionable evidence.
  const sogouSiteError=engineId==="sogou-visual" &&
    /(?:上传失败.{0,18}请检查网络|请检查网络后重试|图片上传失败|图片上传出错|upload failed.{0,50}retry)/i.test(pageText.slice(0,6000)+" "+pageText.slice(-6000));
  const bingVisualSurface = /视觉匹配项|视觉匹配结果|visual matches|pages with this image|similar images|visually similar/i.test(pageText) ||
    Boolean(document.querySelector("[data-result-id][class*='visual'],[class*='visual'][class*='match'],[class*='visual'][class*='result']"));
  const google = /^google-lens(?:-(?:hk|jp|uk|de|fr|ca|au))?$/.test(engineId) && (host==="lens.google.com"&&/^\/(?:v3\/)?search(?:\/|$)/.test(path)||/^(?:www\.)?google\.(?:com|com\.hk|co\.jp|co\.uk|de|fr|ca|com\.au)$/.test(host)&&path==="/search"&&(present("vsrid")||present("lns_surface")||query.get("udm")==="26"));
  const yandex = /^yandex(?:-(?:ru|tr|kz|by|uz|az|ge|md|am))?$/.test(engineId) && (host==="ya.ru"||/^(?:www\.)?yandex\.(?:com|ru|com\.tr|kz|by|uz|az|ge|md|com\.am)$/.test(host)) && /^\/(?:images|gorsel)\/search(?:\/|$)/.test(path) && (["cbir_id","cbir_url","img_url"].some(present)||query.get("rpt")==="imageview"&&present("url"));
  const bing = engineId === "bing-visual" && /^(?:www\.)?bing\.com$/.test(host) && (
    ((path==="/images/searchbyimage"||path==="/images/search") &&
      (present("insightsToken")||query.get("iss")==="sbi"||query.get("cbir")==="sbi"||present("imgurl"))) ||
    (path==="/search"&&present("bcid")&&/^(SBIIRP|SBIRDI)$/i.test(query.get("FORM")||""))
  );
  const sogou = engineId === "sogou-visual" && (host === "pic.sogou.com" || host === "image.sogou.com") &&
    (path === "/ris" || path.startsWith("/ris/")) &&
    (query.has("query") || query.has("image") || query.has("url") || query.has("src"));
  const resultCards = document.querySelectorAll(
    "a.iusc,[m],[data-m],[data-bem],.serp-item,[class*='Cbir'],[class*='cbir'],[class*='visual'][class*='result']"
  ).length;
  const imageSearchRoute = google || yandex || bing || sogou;
  // Bing's localized visual results may lack a recognizable English/Chinese label.
  // After THIS upload, real cards on a navigated result page are stronger evidence.
  // A home page or generic keyword page with decorative images is NOT enough.
  const bingHost=engineId==="bing-visual" && /^(?:www\.)?bing\.com$/.test(host);
  const bingRouteHint=bing;
  const bingCardCount=bingHost ? document.querySelectorAll("a.iusc,[m],[data-m],[data-itemid],[class*='imgpt'],[class*='visual'][class*='result']").length : 0;
  const bingNavigated=bingHost && location.href!==uploadStartUrl &&
    !["/","/images","/images/"].includes(path);
  const bingDedicatedUploadRoute=bingHost &&
    (path==="/images/searchbyimage"||path==="/images/search") &&
    (present("insightsToken")||query.get("iss")==="sbi"||query.get("cbir")==="sbi"||present("imgurl"));
  const bingUploadSurfaceEvidence=bingVisualSurface || bingDedicatedUploadRoute;
  const bingResultEvidence=trustedUploadConfirmed && bingNavigated && bingRouteHint &&
    bingUploadSurfaceEvidence && (bingCardCount>=1||imageCount>=2);
  const ready=!sogouSiteError && (
    (imageSearchRoute && location.href!==uploadStartUrl &&
      (imageCount>=2 || resultCards>=1) &&
      (engineId!=="bing-visual" || trustedUploadConfirmed && bingUploadSurfaceEvidence)) ||
    bingResultEvidence);
  return {ready,url:location.origin+location.pathname,imageCount,resultCards,
    imageSearchRoute,bingVisualSurface,bingDedicatedUploadRoute,bingUploadSurfaceEvidence,bingResultEvidence,bingCardCount,sogouSiteError};
}

// Use the same actual parser before any scroll. Local upload evidence must
// belong to the admitted result document; a DOM readiness hint is not a batch.
async function readBoundReadinessImages(tabId,engine,url,session,expectedDocument=null){
  const receipt=await session.capture(url,expectedDocument);
  if(receipt?.url!==url||typeof receipt.documentId!=="string"||!receipt.documentId||expectedDocument&&receipt.documentId!==expectedDocument)throw Error("RESULT_CONTEXT_CHANGED");
  let images=await collectImagesFromTab(tabId,engine,{primeScroll:false,expectedUrl:receipt.url,documentId:receipt.documentId});
  images=await session.accept(images,url,receipt);
  const confirmed=JingSouResultConfirmation.check({engineId:engine.id,route:true,images});
  if(!confirmed.confirmed)return null;
  await session.assertPublish();
  return {ready:true,route:true,media:true,parsed:confirmed.count,images:images.filter(image=>JingSouResultConfirmation.validImage(image)&&(!image.engineId||image.engineId===engine.id))};
}
async function waitForVisualSearchResults(tabId, engine, timeoutMs = 45000, uploadStartUrl = "", session=null,budget=null) {
  if (!uploadStartUrl) uploadStartUrl = (await chrome.tabs.get(tabId).catch(() => ({ url: "" }))).url || "";
  const startedAt=Date.now(),deadline=startedAt+timeoutMs;
  let last = "等待搜索页面响应";
  while (budget?budget.open():Date.now() < deadline) {
    await budget?.check();
    if(budget){const observed=await requireCollectorTab(tabId);budget.observe({route:JingSouResultReadiness.resultRoute(engine.id,observed.pendingUrl||observed.url),loading:observed.status==="loading"||!!observed.pendingUrl});if(observed.pendingUrl||observed.status!=="complete"){await budget.pause(1200);continue;}}
    if(session){
      await session.current();
      const tab=await requireCollectorTab(tabId);
      if(tab.pendingUrl||tab.status!=="complete"){await (budget?budget.pause(1200):new Promise(resolve=>setTimeout(resolve,1200)));continue;}
      if(JingSouResultReadiness.resultRoute(engine.id,tab.url||"")){
        try{
          let expectedDocument=null;
          if(engine.id==="sogou-visual"){
            const receipt=await session.capture(tab.url);
            expectedDocument=receipt.documentId;
            const [{result}]=await executePageScript(tabId,{expectedUrl:receipt.url,documentId:expectedDocument},{target:{tabId},func:inspectVisualSearchResults,args:[engine.id,uploadStartUrl,true]});
            if(result?.sogouSiteError)throw Error("SOGOU_SITE_REJECTED_UPLOAD: 搜狗页面明确显示上传失败/检查网络");
            if(!result)throw Error("结果页预检不可读");
          }
          // Bing route parameters may persist on ordinary keyword pages. Require
          // this task's handoff and visual-result evidence in the same document.
          if(/^bing-visual(?:-(?:us|uk|de|fr|jp|ca|au|hk))?$/.test(engine.id)){
            const receipt=await session.capture(tab.url);
            expectedDocument=receipt.documentId;
            const [{result}]=await executePageScript(tabId,{expectedUrl:receipt.url,documentId:expectedDocument},{target:{tabId},func:inspectVisualSearchResults,args:[engine.id,uploadStartUrl,true]});
            if(!result?.ready||result?.bingResultEvidence!==true){
              last="Bing 已出现搜索上下文，但尚未观察到可归属本次上传的视觉结果证据";
              await (budget?budget.pause(1200):new Promise(resolve=>setTimeout(resolve,1200)));
              continue;
            }
          }
          const first=await readBoundReadinessImages(tabId,engine,tab.url,session,expectedDocument);if(first)return first;
        }catch(error){if(/RESULT_NAVIGATION_PENDING/.test(String(error?.message||error))){await (budget?budget.pause(1200):new Promise(resolve=>setTimeout(resolve,1200)));continue;}if(/SOGOU_SITE_REJECTED_UPLOAD|TASK_CHANGED|SEARCH_TAB_REMOVED|SEARCH_TAB_CLOSED|RESULT_CONTEXT_CHANGED/.test(String(error?.message||error)))throw error;last="结果图片尚不可读";}
      }
    }
    try {
      const [{ result }] = await executeReadAfterNavigation(tabId,()=>chrome.scripting.executeScript({ target: { tabId }, func: inspectVisualSearchResults, args: [engine.id, uploadStartUrl, true] }),{attempts:3,delayMs:350});
      if(result?.sogouSiteError)throw Error("SOGOU_SITE_REJECTED_UPLOAD: 搜狗页面明确显示上传失败/检查网络，请检查网站服务状态、图片格式与实际上传请求；不是结果采集失败");
      if (!session&&result?.ready) {
        const current=await requireCollectorTab(tabId);
        if(JingSouResultReadiness.resultRoute(engine.id,current.url||""))return result;
      }
      // v1.17-compatible direct collection after this upload:
      // detect navigated Bing results, sample current cards, no language gate.
      if(!session&&/^bing-visual(?:-(?:us|uk|de|fr|jp|ca|au|hk))?$/.test(engine.id) && Date.now()-startedAt>=900){
        const tab=await chrome.tabs.get(tabId).catch(()=>null);
        let candidate=false;
        try{
          const page=new URL(tab?.url||"");
          const imageRoute=JingSouResultReadiness.resultRoute(engine.id,page.href);
          candidate=result?.ready===true && result?.bingResultEvidence===true &&
            /(^|\.)bing\.com$/i.test(page.hostname) &&
            page.href!==uploadStartUrl && !["/","/images","/images/"].includes(page.pathname) &&
            imageRoute;
        }catch{}
        if(candidate){
          try{
            // Sample before scrolling so top cards are not lost to virtualization.
            // Main first-page collection below still performs a finite scroll sweep.
            const parsed=await collectImagesFromTab(tabId,engine,{primeScroll:false});
            const after=await requireCollectorTab(tabId);
            const verified=JingSouResultConfirmation.check({engineId:engine.id,route:true,images:parsed});
            if(verified.confirmed&&after.url===tab.url)
              return {ready:true,legacyBingResultFallback:true,parsed:verified.count,
                imageSearchRoute:true,url:result?.url||"https://www.bing.com/search"};
          }catch(error){
            if(!isTransientFrameRemoved(error))
              console.warn("Bing result-card preflight failed",String(error?.message||error));
          }
        }
      }
      last = `页面 ${result?.url || "未知"}；结果图 ${result?.imageCount || 0}；已识别搜索地址 ${result?.imageSearchRoute ? "是" : "否"}`;
    } catch (error) {
      if(String(error.message||"").startsWith("SOGOU_SITE_REJECTED_UPLOAD"))throw error;
      last = "页面正在跳转或尚不可读取：" + error.message;
    }
    await (budget?budget.pause(1200):new Promise(resolve=>setTimeout(resolve,1200)));
  }
  throw new Error(`RESULT_ROUTE_UNCONFIRMED: ${engine.name} 上传后没有检测到真实识图结果（${timeoutMs / 1000} 秒）：${last}`);
}

async function runConcurrent(items, limit, worker) {
  let nextIndex = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (nextIndex < items.length) {
      const item = items[nextIndex++];
      await worker(item);
    }
  });
  await Promise.all(runners);
}

// Serialize writes per active task and refuse updates to another search's gallery.
// Every engine shares the same collected map, but older searches must never
// overwrite the newest task after a new search has started.
let livePublishQueue=Promise.resolve();
const galleryTabs = new Map();
function sanitizeGallerySourceProvenance(snapshot){
  if(!snapshot||!Array.isArray(snapshot.images))return snapshot;
  let changed=false;
  const images=snapshot.images.map(image=>{
    if(!image||typeof image!=="object"||
       !(Object.hasOwn(image,"sourcePage")||Object.hasOwn(image,"sourcePages")||Object.hasOwn(image,"sourcePageStatus")))return image;
    const pages=imageSourcePages(image),sourcePage=pages[0]||"",sourcePageStatus=pages.length?"found":"missing";
    const previousPages=Array.isArray(image.sourcePages)?image.sourcePages:[];
    if(image.sourcePage===sourcePage&&JSON.stringify(previousPages)===JSON.stringify(pages)&&image.sourcePageStatus===sourcePageStatus)return image;
    changed=true;return {...image,sourcePage,sourcePages:pages,sourcePageStatus};
  });
  return changed?{...snapshot,images}:snapshot;
}
function galleryStorageKey(taskId) { return "galleryTask:" + taskId; }

async function readGalleryTask(taskId) {
  if (!taskId) return (await chrome.storage.local.get("extractedImages")).extractedImages;
  const key = galleryStorageKey(taskId);
  const saved = await chrome.storage.local.get([key, "extractedImages"]);
  const named = saved[key];
  if (named && named.taskId === taskId) return named;
  return saved.extractedImages?.taskId === taskId ? saved.extractedImages : null;
}

let galleryWriteQueue = Promise.resolve();
function writeGalleryTask(snapshot, activate = false, canWrite = () => true, options = {}) {
  function stableGalleryStorageJson(value){
    return JSON.stringify(value,(_key,row)=>row&&typeof row==="object"&&!Array.isArray(row)
      ?Object.fromEntries(Object.keys(row).sort().map(key=>[key,row[key]])):row);
  }
  // Capture the caller's transaction state synchronously, before the async
  // queue/lock. Later caller mutation must not rewrite this queued write.
  if(snapshot&&typeof snapshot==="object"){
    snapshot=typeof structuredClone==="function"
      ?structuredClone(snapshot):JSON.parse(JSON.stringify(snapshot));
  }
  galleryWriteQueue = galleryWriteQueue.catch(() => {}).then(() => JingSouGalleryQuality.withGalleryStorage(navigator.locks,async () => {
    if (!snapshot?.taskId) throw Error("GALLERY_TASK_ID_REQUIRED");
    if(!isGalleryRetryGeneration(snapshot.createdAt))throw Error("GALLERY_TASK_GENERATION_INVALID");
    const key = galleryStorageKey(snapshot.taskId);
    const saved=await chrome.storage.local.get([key,"extractedImages"]),current=saved.extractedImages;
    if (saved[key] && saved[key].taskId !== snapshot.taskId) throw Error("GALLERY_TASK_ID_MISMATCH");
    const named=saved[key],alias=current?.taskId===snapshot.taskId?current:null;
    const sameGeneration=row=>galleryGenerationMatches(row,snapshot.taskId,snapshot.createdAt);
    if(!await canWrite(named||alias))return false;
    // A named record and its active alias may refer to different generations.
    // Never replace a conflicting named record or revive an old alias-only task.
    if(named&&!sameGeneration(named)||!named&&alias&&!sameGeneration(alias)||activate&&alias&&!sameGeneration(alias))
      throw Error("GALLERY_TASK_GENERATION_MISMATCH");
    const expectedRevision=Number.isSafeInteger(snapshot.galleryWriteRevision)?snapshot.galleryWriteRevision:0;
    const namedRevision=sameGeneration(named)?(Number.isSafeInteger(named.galleryWriteRevision)?named.galleryWriteRevision:0):null;
    const aliasRevision=sameGeneration(alias)?(Number.isSafeInteger(alias.galleryWriteRevision)?alias.galleryWriteRevision:0):null;
    if(namedRevision!==null&&aliasRevision!==null&&namedRevision!==aliasRevision)
      throw Error("GALLERY_ALIAS_REVISION_MISMATCH");
    const actualRevision=namedRevision??aliasRevision??0;
    if(expectedRevision!==actualRevision)throw Error("GALLERY_WRITE_REVISION_CONFLICT");
    const safeSnapshot=sanitizeGallerySourceProvenance(snapshot);
    const safeExisting=sanitizeGallerySourceProvenance(named||alias);
    const merged=sanitizeGallerySourceProvenance({
      ...JingSouGalleryQuality.preserveGalleryEvidence(safeSnapshot,safeExisting),
      galleryWriteRevision:actualRevision+1
    });
    const values = {[key]: merged};
    const writeAlias=activate||sameGeneration(alias);
    if(writeAlias)values.extractedImages=merged;
    const before=Object.fromEntries(Object.keys(values).filter(k=>Object.hasOwn(saved,k)).map(k=>[k,saved[k]]));
    const stable=stableGalleryStorageJson;
    try{
      await chrome.storage.local.set(values);
      const readback=(await chrome.storage.local.get(Object.keys(values)))||{};
      if(stable(readback[key])!==stable(merged))throw Error("GALLERY_WRITE_READBACK_MISMATCH");
      if(writeAlias&&stable(readback.extractedImages)!==stable(merged))throw Error("GALLERY_ALIAS_READBACK_MISMATCH");
      // Return the exact named record read back inside the storage lock when a caller needs
      // transaction-local evidence. A later unlocked read may observe a newer legitimate write.
      return options?.returnReadback===true ? readback[key] : current;
    }catch(error){
      const latest=(await chrome.storage.local.get(Object.keys(values)))||{},restore={},remove=[];
      for(const name of Object.keys(values)){
        if(stable(latest[name])!==stable(values[name]))continue;
        if(Object.hasOwn(before,name))restore[name]=before[name];else remove.push(name);
      }
      if(Object.keys(restore).length)await chrome.storage.local.set(restore);
      if(remove.length)await chrome.storage.local.remove(remove);
      const verified=(await chrome.storage.local.get(Object.keys(values)))||{};
      const rollbackOk=Object.keys(values).every(name=>
        Object.hasOwn(verified,name)===Object.hasOwn(before,name)&&stable(verified[name])===stable(before[name]));
      if(!rollbackOk)throw Error("GALLERY_WRITE_COMPENSATION_FAILED");
      throw error;
    }
  }));
  return galleryWriteQueue;
}
function rollbackPendingGallery(taskId,previousActive,expectedCreatedAt=null){
  galleryWriteQueue=galleryWriteQueue.catch(()=>{}).then(()=>JingSouGalleryQuality.withGalleryStorage(navigator.locks,async()=>{
    const key=galleryStorageKey(taskId),names=[key,"extractedImages"];
    const saved=await chrome.storage.local.get(names),current=saved.extractedImages;
    if(saved[key]&&saved[key].taskId!==taskId)throw Error("GALLERY_TASK_ID_MISMATCH");
    const matches=row=>row?.taskId===taskId&&(expectedCreatedAt===null||row.createdAt===expectedCreatedAt);
    // A late failure owns only its original generation, never a replacement.
    if(saved[key]&&!matches(saved[key]))return false;
    if(!matches(saved[key])&&!matches(current))return false;
    let previousAlias=current;
    if(matches(current)){
      previousAlias=previousActive?.taskId?
        (await chrome.storage.local.get(galleryStorageKey(previousActive.taskId)))[galleryStorageKey(previousActive.taskId)]:previousActive;
      if(previousAlias&&previousActive?.taskId&&previousAlias.taskId!==previousActive.taskId)throw Error("GALLERY_TASK_ID_MISMATCH");
      if(previousAlias)previousAlias=sanitizeGallerySourceProvenance(previousAlias);
    }
    const stable=value=>JSON.stringify(value,(_key,v)=>v&&typeof v==="object"&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
    const restore=async()=>{
      const values={},remove=[];
      for(const name of names){if(Object.hasOwn(saved,name))values[name]=saved[name];else remove.push(name);}
      if(Object.keys(values).length)await chrome.storage.local.set(values);
      if(remove.length)await chrome.storage.local.remove(remove);
      const verified=await chrome.storage.local.get(names);
      if(!names.every(name=>Object.hasOwn(verified,name)===Object.hasOwn(saved,name)&&stable(verified[name])===stable(saved[name])))
        throw Error("GALLERY_ROLLBACK_COMPENSATION_READBACK_FAILED");
    };
    try{
      if(matches(current)){
        if(previousAlias)await chrome.storage.local.set({extractedImages:previousAlias});
        else await chrome.storage.local.remove("extractedImages");
      }
      await chrome.storage.local.remove(key);
      const verified=await chrome.storage.local.get(names);
      if(Object.hasOwn(verified,key)||matches(verified.extractedImages)||(
        matches(current)?previousAlias?stable(verified.extractedImages)!==stable(previousAlias):Object.hasOwn(verified,"extractedImages"):
        stable(verified.extractedImages)!==stable(saved.extractedImages)))
        throw Error("GALLERY_ROLLBACK_READBACK_FAILED");
      return true;
    }catch(error){
      try{await restore();}
      catch(rollbackError){const failure=Error("GALLERY_ROLLBACK_COMPENSATION_FAILED");failure.cause=rollbackError;throw failure;}
      throw error;
    }
  }));
  return galleryWriteQueue;
}

if(chrome.tabs?.onUpdated)chrome.tabs.onUpdated.addListener((tabId,change,tab)=>{
 if(!change.url&&change.status!=='complete')return;
 void recoveryStartup.then(async()=>{
  const previousTaskId=galleryTabs.get(tabId);
  try{
   const u=new URL(tab.url),base=new URL(chrome.runtime.getURL('gallery.html')),id=u.searchParams.get('task');
   if(u.protocol===base.protocol&&u.host===base.host&&u.pathname===base.pathname&&id&&await readGalleryTask(id)){
    const latest=await chrome.tabs.get(tabId);
    if(latest.url===tab.url){if(typeof previousTaskId==="string"&&previousTaskId!==id)cancelGalleryRetryGroupsForTask(previousTaskId,tabId);galleryTabs.set(tabId,id);}
   }else{if(typeof previousTaskId==="string")cancelGalleryRetryGroupsForTask(previousTaskId,tabId);galleryTabs.delete(tabId);}
  }catch{if(typeof previousTaskId==="string")cancelGalleryRetryGroupsForTask(previousTaskId,tabId);galleryTabs.delete(tabId);}
 }).catch(console.warn);
});
if (chrome.tabs?.onRemoved) chrome.tabs.onRemoved.addListener(tabId => {
  const taskId = galleryTabs.get(tabId);
  if (!taskId) return;
  galleryTabs.delete(tabId);
  const remove = livePublishQueue.catch(() => {}).then(() => {
    galleryWriteQueue=galleryWriteQueue.catch(()=>{}).then(()=>JingSouGalleryQuality.withGalleryStorage(navigator.locks,async()=>{
      // Ownership can change while either storage read or write is pending.
      const reopened=()=>[...galleryTabs.values()].includes(taskId);
      if(reopened())return;
      const key=galleryStorageKey(taskId);
      const saved=await chrome.storage.local.get([key,"extractedImages"]),snapshot=saved[key],current=saved.extractedImages;
      if(reopened())return;
      if(snapshot && snapshot.taskId!==taskId)throw Error("GALLERY_TASK_ID_MISMATCH");
      const ownsAlias=current?.taskId===taskId&&(!snapshot||galleryGenerationMatches(current,taskId,snapshot.createdAt));
      const stopped=interruptedGallery(snapshot);
      const stable=value=>JSON.stringify(value,(_key,v)=>v&&typeof v==="object"&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
      let stoppedRevision=null;
      if(stopped){
        stoppedRevision=(Number.isSafeInteger(snapshot.galleryWriteRevision)?snapshot.galleryWriteRevision:0)+1;
        const stoppedValue=sanitizeGallerySourceProvenance({...stopped,galleryWriteRevision:stoppedRevision});
        await chrome.storage.local.set({[key]:stoppedValue});
        if(stable((await chrome.storage.local.get(key))[key])!==stable(stoppedValue))throw Error("GALLERY_CLOSE_READBACK_FAILED");
        if(reopened()){
          const restored=sanitizeGallerySourceProvenance({...snapshot,galleryWriteRevision:stoppedRevision+1});
          await chrome.storage.local.set({[key]:restored,...(ownsAlias?{extractedImages:restored}:{})});
          const verify=await chrome.storage.local.get(ownsAlias?[key,"extractedImages"]:[key]);
          if(stable(verify[key])!==stable(restored)||ownsAlias&&stable(verify.extractedImages)!==stable(restored))throw Error("GALLERY_CLOSE_ROLLBACK_READBACK_FAILED");
          return;
        }
      }
      // Retain named history; never remove a different generation's alias.
      if(ownsAlias&&!reopened()){
        await chrome.storage.local.remove("extractedImages");
        if(reopened()){
          const restored=sanitizeGallerySourceProvenance({...snapshot,galleryWriteRevision:(stoppedRevision??(Number.isSafeInteger(snapshot.galleryWriteRevision)?snapshot.galleryWriteRevision:0))+1});
          await chrome.storage.local.set({[key]:restored,extractedImages:restored});
          const verify=await chrome.storage.local.get([key,"extractedImages"]);
          if(stable(verify[key])!==stable(restored)||stable(verify.extractedImages)!==stable(restored))throw Error("GALLERY_REOPEN_ROLLBACK_READBACK_FAILED");
        }
      }
    }));
    return galleryWriteQueue;
  });
  livePublishQueue = remove;
});

async function publishLiveResults(base, collected, engineStatuses, running) {
  livePublishQueue=livePublishQueue.catch(()=>{}).then(async()=>{
    // A closed gallery must not be resurrected by the legacy extractedImages alias.
    const current=()=>[...galleryTabs.values()].includes(base.taskId);
    if(!current())return false;
    const sameGeneration=row=>galleryGenerationMatches(row,base.taskId,base.createdAt);
    for(let attempt=0;attempt<3;attempt++){
      const existing=await readGalleryTask(base.taskId);
      if(!sameGeneration(existing)||!current())return false;
      const merged=new Map(collected),continued=new Set();
      const statuses=Object.fromEntries(Object.entries(engineStatuses||{}).map(([id,status])=>
        [id,{...(existing.engineStatuses?.[id]||{}),...(status||{})}]));
      for(const [engineId,status] of Object.entries(existing.engineStatuses||{})){
        // A retry owns the engine's replacement result set once it has
        // committed (or retained the previous set after a failed attempt).
        // A delayed initial-search publication must not resurrect stale rows.
        if(!status.continuedFromOpenTab&&!status.manualRecovery)continue;
        continued.add(engineId);statuses[engineId]=status;
      }
      for(const image of existing.images||[]){
        if(continued.has(image.engineId))merged.set(image.resultId,image);
        else if(merged.has(image.resultId))merged.set(image.resultId,JingSouGalleryQuality.retainAudit(merged.get(image.resultId),image,{taskId:base.taskId,createdAt:base.createdAt}));
      }
      const tabs={...(existing.engineTabs||{})};
      // The live-search base owns the exact tabs created for this gallery
      // generation. Persist those bindings alongside result-page receipts;
      // otherwise an MV3 worker restart loses the only route back to the
      // original Chrome tab group even though the pages are still open.
      for(const [engineId,tabId] of Object.entries(base.engineTabs||{})){
        if(!Number.isInteger(tabId)||tabId<0)continue;
        const collision=Object.entries(tabs).find(([otherId,otherTabId])=>otherId!==engineId&&otherTabId===tabId);
        if(collision)throw Error("GALLERY_TAB_ENGINE_CONFLICT: 搜索标签页已绑定到其他引擎");
        tabs[engineId]=tabId;
      }
      for(const [engineId,status] of Object.entries(existing.engineStatuses||{})){
        if(!status.manualRecovery&&!status.continuedFromOpenTab)continue;
        statuses[engineId]=status;
        for(const [key,image] of merged)if(image.engineId===engineId)merged.delete(key);
        for(const image of existing.images||[])if(image.engineId===engineId)merged.set(image.resultId,image);
        if(Number.isInteger(existing.engineTabs?.[engineId]))tabs[engineId]=existing.engineTabs[engineId];
      }
      const mergedImages=[...merged.values()];
      for(const [engineId,status] of Object.entries(statuses)){
        const actualCount=mergedImages.filter(image=>image.engineId===engineId).length;
        const reportedCount=Number.isFinite(Number(status?.count))?Number(status.count):actualCount;
        statuses[engineId]={...status,count:actualCount,
          ...(reportedCount!==actualCount?{reportedCount}:{reportedCount:undefined})};
      }
      try{
        const written=await writeGalleryTask({...existing,images:mergedImages,engineTabs:tabs,
          engineStatuses:statuses,initialSearchRunning:running,
          running:running||Object.values(statuses).some(x=>["searching","pending","continuing"].includes(x.status)),updatedAt:Date.now()},
          false,row=>current()&&sameGeneration(row));
        return written!==false;
      }catch(error){
        if(error?.message!=="GALLERY_WRITE_REVISION_CONFLICT"||attempt===2)throw error;
      }
    }
    return false;
  });
  return livePublishQueue;
}
// Explicit recovery: read an EXISTING search-result tab and merge to this
// gallery. Never open a new site page, resubmit a file, or rewrite another task.
// A persisted tab number alone is not an identity after an MV3/browser restart.
// Receipts attest only a completed read, never an upload or an automatic replay.
function galleryPageReceipt(tabId,info){
 if(info?.intermediate!==false||!Number.isSafeInteger(info.page)||info.page<1||!Number.isInteger(tabId)||tabId<0||typeof info.documentId!=="string"||!info.documentId||info.documentId.length>180||typeof info.pageUrl!=="string"||info.pageUrl.length>8192||!["first","next-link","load-more","infinite-scroll"].includes(info.mode))return null;
 try{const u=new URL(info.pageUrl);if(!["https:","http:"].includes(u.protocol)||u.username||u.password||u.href!==info.pageUrl)return null;}catch{return null;}
 return {tabId,documentId:info.documentId,url:info.pageUrl,page:info.page,mode:info.mode};
}
async function confirmedGalleryTab(stored,engineId,candidates){
 const id=stored.engineTabs?.[engineId],r=stored.engineStatuses?.[engineId]?.resultPageReceipt;
 if(!r||r.tabId!==id||!galleryPageReceipt(id,{intermediate:false,page:r.page,documentId:r.documentId,pageUrl:r.url,mode:r.mode}))return undefined;
 const tab=candidates.find(t=>t.id===id&&t.url===r.url);if(!tab)return undefined;
 try{return await bindSearchPage(id,r.url,r.documentId)===r.documentId?id:undefined;}catch{return undefined;}
}
async function confirmedGalleryTabs(stored){
 const candidates=await chrome.tabs.query({}),entries=[];
 for(const id of Object.keys(stored.engineTabs||{})){const tab=await confirmedGalleryTab(stored,id,candidates);if(tab!==undefined)entries.push([id,tab]);}
 return Object.fromEntries(entries);
}
function isExistingEngineResultRoute(engine,raw,expectedQuery){
  if(!engine||!raw)return false;
  if(engine.category==="keyword")return JingSouKeywordRouteGuard.existing(engine,raw,expectedQuery);
  return engine.category==="reverse"&&JingSouResultReadiness.resultRoute(engine.id,raw);
}
const recoveryGuard = JingSouRecoveryGuard.make();
function isGalleryEngineBusy(gallery, engineId) {
  return gallery.running && ["pending", "searching"].includes(gallery.engineStatuses?.[engineId]?.status);
}
async function collectExistingEngineResults(engineId,taskId,chosenTabId=null,continuePages=false,control={stopped:false},createdAt=null){
  await recoveryStartup;await assertEngineVisible(engineId);
  return recoveryGuard.run(taskId,continuePages?"continue":"existing",lease=>
    admitSearchNetwork("gallery:"+taskId,()=>collectExistingEngineResultsLocked(engineId,taskId,chosenTabId,continuePages,control,lease,createdAt),{current:async()=>{const task=await readGalleryTask(taskId);return !control.stopped&&Boolean(task&&task.taskId===taskId&&(createdAt==null||createdAt===(Number(task.createdAt)||0)));}}),engineId);
}
async function collectExistingEngineResultsLocked(engineId,taskId,chosenTabId,continuePages,control,lease,createdAt=null){
  const builtin=ENGINE_CATALOG.find(item=>item.id===engineId);
  if(!builtin||!["reverse","keyword"].includes(builtin.category))
    throw Error("EXISTING_ENGINE_NOT_SUPPORTED: 此搜索引擎暂不支持接管已有结果页");
  const engine=await assertEngineVisible(engineId);
  const stored=await readGalleryTask(taskId);
  if(!taskId||stored?.taskId!==taskId)throw Error("SEARCH_TASK_CHANGED: 图库任务已切换，请重新打开目标图库");
  const generation=galleryRetryGeneration(stored,createdAt);
  if(isGalleryEngineBusy(stored,engineId))throw Error("GALLERY_OPERATION_BUSY: 此引擎仍在搜索，请稍后续采");
  const expectedQuery=engine.category==="keyword"&&typeof stored.searchValue==="string"&&stored.searchValue.trim()?stored.searchValue:undefined;
  const candidates=(await chrome.tabs.query({})).filter(tab=>isExistingEngineResultRoute(engine,tab.url||"",expectedQuery));
  const otherIds=Object.entries(stored.engineTabs||{}).filter(([id])=>id!==engineId).map(([,id])=>id);
  // For ambiguous visual routes or legacy keyword tasks without the input,
  // even an unchanged document is not proof of the original search session.
  const canAutoSelect=engine.category==="keyword"?Boolean(expectedQuery):Boolean(JingSouResultReadiness.uploadResumeIdentity(engineId,stored.engineStatuses?.[engineId]?.resultPageReceipt?.url));
  const tracked=chosenTabId==null&&canAutoSelect?await confirmedGalleryTab(stored,engineId,candidates):undefined;
  const selection=JingSouRecoveryGuard.choose(candidates,tracked,chosenTabId,otherIds);
  if(!selection.target){
    if(!selection.candidates.length)throw Error("ENGINE_RESULT_TAB_NOT_FOUND: 未找到已打开的 "+engine.name+" 搜索结果页");
    return {needsSelection:true,candidates:selection.candidates.map(tab=>({
      tabId:tab.id,title:String(tab.title||engine.name).slice(0,75),
      label:(()=>{try{const u=new URL(tab.url);return u.hostname+u.pathname;}catch{return engine.name;}})()
    }))};
  }
  const target=selection.target;
  lease.bind(target.id);
  let expectedUrl=target.url,boundDocument=tracked===target.id?stored.engineStatuses?.[engineId]?.resultPageReceipt?.documentId:null;
  const verify=async(expected=expectedUrl)=>{
    await assertDispatchSnapshot([engine]);
    return JingSouRecoveryGuard.check({
      taskId,engineId,tabId:target.id,expectedUrl:expected,readTask:async id=>{const task=await readGalleryTask(id);return task&&(Number(task.createdAt)||0)===generation?task:null;},
      readTab:requireCollectorTab,validRoute:url=>isExistingEngineResultRoute(engine,url,expectedQuery),lease,allowRunning:true
    });
  };
  const continuationStarted=Date.now();
  void recordBugTraceBatch([{taskId,engineId,stage:continuePages?
    "CONTINUATION_STARTED":"EXISTING_RESULTS_STARTED",status:"searching",count:0}]);
  let outcome;
  let totalAdded = 0;
  let lastPublishedPage = 0;
  const save = (result, progress = false) => {
    const expected=expectedUrl,documentId=boundDocument;
    const write = livePublishQueue.catch(() => {}).then(async()=>{
      await verify(expected);
      if(!documentId)throw Error("RESULT_CONTEXT_CHANGED");
      await bindSearchPage(target.id,expected,documentId);
      await verify(expected);
      return appendExistingEngineResults(taskId,engine,target.id,result,continuePages,progress,
        () => !progress || !control.stopped,generation);
    });
    livePublishQueue = write;
    return write;
  };
  try {
    await verify();
    if (/^pinterest-lens(?:-(?:us|uk|de|fr|jp))?$/.test(engineId)) await waitForPinterestLensResults(target.id, 20000,engine,null,JingSouProviderReadiness.makeBudget({softMs:20000}));
    if (continuePages) {
      const api = createSearchPageAPI();
      const collect=api.collect,pagination=api.pagination,navigate=api.navigate,advance=api.advanceDynamic,bind=api.bindPage;
      api.bindPage=async(tabId,url,documentId=null)=>{await verify();const id=await bind(tabId,url,documentId||boundDocument);boundDocument=id;return id;};
      api.currentUrl=async()=>{await verify();return expectedUrl;};
      api.collect=async(tabId,e,ctx)=>{
        await verify();
        const images=await collect(tabId,e,{...ctx,onIntermediate:async batch=>{
          await verify();if(!control.stopped)await ctx.onIntermediate?.(batch);
        }});
        await verify();return images;
      };
      api.pagination=async(...args)=>{await verify();return pagination(...args);};
      api.navigate=async(tabId,url,expected,context)=>{await verify();const result=await navigate(tabId,url,expected,context);expectedUrl=url;boundDocument=null;return result;};
      api.advanceDynamic=async(...args)=>{await verify();const result=await advance(...args);await verify();return result;};
      outcome = await JingSouSearchContinuation.collect(target.id, engine, api, {
        unlimited:true,
        isStopped:() => control.stopped,
        onPage:async info => {
          if(control.stopped)return;
          await verify();
          const result = await save({
            images:info.newImages, updatedImages:info.updatedImages, visitedPages:info.page, pages:[info], parsed:info.total, priorAdded:totalAdded, resultPageReceipt:galleryPageReceipt(target.id,info)
          }, true);
          if(result.stopped)return;
          totalAdded = result.added;
          lastPublishedPage = info.page;
          void recordBugTraceBatch([{taskId,engineId,stage:"CONTINUATION_PAGE",
            status:"searching",page:info.page,count:totalAdded,
            durationMs:Date.now()-continuationStarted}]);
        }
      });
    } else {
      await verify();
      const api=createSearchPageAPI(async()=>{await verify();return true;});
      if(boundDocument){const bind=api.bindPage;api.bindPage=(tabId,url,doc=null)=>bind(tabId,url,doc||boundDocument);}
      outcome = {images:await readBoundSearchPage(api,target.id,engine,expectedUrl,{onBound:id=>{boundDocument=id;}}),visitedPages:1};
      outcome.resultPageReceipt=galleryPageReceipt(target.id,{intermediate:false,page:1,pageUrl:expectedUrl,documentId:boundDocument,mode:"first"});
      await verify();
    }
    if(continuePages && control.stopped){
      outcome.stoppedReason="USER_STOPPED";
      outcome.visitedPages=lastPublishedPage;
      outcome.pages=outcome.pages.filter(page=>page.page<=lastPublishedPage);
    }
    if(outcome.stoppedReason==="USER_STOPPED"&&!outcome.visitedPages){
      void recordBugTraceBatch([{taskId,engineId,stage:"CONTINUATION_STOPPED",
        status:"cancelled",count:totalAdded,durationMs:Date.now()-continuationStarted}]);
      return {added:0,count:0,pages:0,stopped:true};
    }
    if (!outcome.images.length) throw Error("ENGINE_RESULT_PARSE_EMPTY: 结果页已打开，但尚未提取到有效图片");
    const result=await save(continuePages
      ? {...outcome, images:[], parsed:outcome.images.length, priorAdded:totalAdded}
      : outcome);
    void recordBugTraceBatch([{taskId,engineId,stage:"CONTINUATION_DONE",
      status:"done",page:outcome.visitedPages,count:result.added||0,
      durationMs:Date.now()-continuationStarted}]);
    return result;
  } catch(error){
    if(continuePages&&lease.current()){
      const job=livePublishQueue.catch(()=>{}).then(async()=>{
        const latest=await readGalleryTask(taskId).catch(()=>null);
        if(latest?.taskId===taskId&&latest.engineStatuses?.[engineId]?.status==="continuing"){
          const statuses={...latest.engineStatuses,[engineId]:{...latest.engineStatuses[engineId],status:"partial",paginationStop:"RESULT_CONTEXT_OR_COLLECTION_FAILED",partialResultsPreserved:true}};
          await writeGalleryTask({...latest,engineStatuses:statuses,running:latest.initialSearchRunning===true||Object.values(statuses).some(x=>["pending","searching","continuing"].includes(x.status)),updatedAt:Date.now()});
        }
      });
      livePublishQueue=job;await job.catch(()=>{});
    }
    void recordBugTraceBatch([{taskId,engineId,stage:"CONTINUATION_FAILED",
      status:"failed",count:totalAdded,durationMs:Date.now()-continuationStarted,
      errorCode:error?.message||"PAGE_COLLECTION_FAILED"}]);
    throw error;
  }
}

async function appendExistingEngineResults(taskId, engine, tabId, outcome, continuePages, progress=false, canWrite=()=>true,createdAt=null){
  const engineId = engine.id;
  const {images, visitedPages, stoppedReason} = outcome;
  const partial = continuePages&&!progress&&JingSouSearchContinuation.isPartialStop(stoppedReason);
  const latest=await readGalleryTask(taskId);
  if(latest?.taskId!==taskId||createdAt!=null&&createdAt!==(Number(latest.createdAt)||0))throw Error("SEARCH_TASK_CHANGED");
  if(continuePages && isGalleryEngineBusy(latest, engineId))throw Error("该引擎还在搜索，请稍后重试");
  const prior=new Map();
  for(const image of latest.images||[]){
    if(image.resultId)prior.set(image.resultId,image);
    else appendUnmergedResult(prior,image,image.engineId||"legacy",prior.size);
  }
  const seen=new Set([...prior.values()].filter(item=>item.engineId===engineId)
    .map(item=>JingSouSearchContinuation.identity(item)));
  let added=outcome.priorAdded || 0;
  const updates=[...(outcome.updatedImages||[])];
  for(const image of images){
    const identity=JingSouSearchContinuation.identity(image);
    if(!identity)continue;
    if(seen.has(identity)){updates.push(image);continue;}
    seen.add(identity);
    if(appendUnmergedResult(prior,image,engineId,prior.size))added++;
  }
  if(updates.length)applyContinuationProvenance(prior,updates,engineId);
  const statuses={...(latest.engineStatuses||{}),[engineId]:{
    ...latest.engineStatuses?.[engineId],name:engine.name,
    status:progress?"continuing":partial?"partial":"done",stage:"EXISTING_RESULT_COLLECTED",
    ...(continuePages ? {page:visitedPages,maxPages:null,batchMode:outcome.pages.at(-1)?.mode,paginationStop:stoppedReason,continuedFromOpenTab:true} : {}),
    ...(outcome.resultPageReceipt?{resultPageReceipt:outcome.resultPageReceipt}:{}),
    manualRecovery:true,count:seen.size,added,parsed:outcome.parsed ?? images.length,
    diagnosis:added?"OK":"DEDUP_ALL"
  }};
  const written=await writeGalleryTask({
    ...latest,images:[...prior.values()],engineStatuses:statuses,engineTabs:{...latest.engineTabs,[engineId]:tabId},running:latest.initialSearchRunning===true||Object.values(statuses).some(x=>["pending","searching","continuing"].includes(x.status)),updatedAt:Date.now()
  },false,canWrite);
  if(written===false)return {stopped:true};
  return {added,count:outcome.parsed ?? images.length,total:prior.size,tabId,pages:visitedPages,partial,stopped:stoppedReason==="USER_STOPPED"};
}

async function focusGalleryEnginePage(taskId,engineId,createdAt=null){
  const task=await readGalleryTask(taskId);
  const generation=galleryRetryGeneration(task,createdAt);
  const sameTask=latest=>galleryGenerationMatches(latest,taskId,generation);
  let engine=ENGINE_CATALOG.find(e=>e.id===engineId);
  if(!engine){
    const savedCustom=await chrome.storage?.local?.get?.("customEngines")||{};
    engine=Array.isArray(savedCustom.customEngines)
      ?savedCustom.customEngines.find(e=>e?.id===engineId&&isCustomReverseEngine(e)):null;
  }
  if(!engine)throw Error("UNKNOWN_ENGINE");
  const id=task.engineTabs?.[engineId];
  const tab=Number.isInteger(id)?await chrome.tabs.get(id).catch(()=>null):null;
  const latest=await readGalleryTask(taskId);
  if(!sameTask(latest)||latest.engineTabs?.[engineId]!==id)throw Error("SEARCH_TASK_CHANGED");
  if(tab){
    const owner=collectorTabOwners.get(id);
    const owned=owner?.taskId===taskId&&owner.engineId===engineId;
    const verified=owned||!owner&&await confirmedGalleryTab(latest,engineId,[tab])===id;
    let allowed=verified&&isExistingEngineResultRoute(engine,tab.url);
    try{
      const u=new URL(tab.url),home=new URL(uploadHome(engine));
      allowed=allowed||(verified&&u.protocol==="https:"&&u.origin===home.origin);
    }catch{}
    const fresh=await readGalleryTask(taskId);
    const current=await chrome.tabs.get(id).catch(()=>null);
    const currentOwner=collectorTabOwners.get(id);
    if(!sameTask(fresh)||fresh.engineTabs?.[engineId]!==id)throw Error("SEARCH_TASK_CHANGED");
    if(allowed&&currentOwner===owner&&current?.url===tab.url&&!current.pendingUrl&&
       !Object.entries(fresh.engineTabs||{}).some(([key,v])=>key!==engineId&&v===id)){
      await chrome.tabs.update(id,{active:true});
      return {focused:true};
    }
  }
  return {focused:false,busy:isGalleryEngineBusy(latest,engineId)||latest.engineStatuses?.[engineId]?.status==="continuing"};
}
function isGalleryRetryGeneration(value){
 return (typeof value==="number"&&Number.isSafeInteger(value)&&value>=0)||
  (typeof value==="string"&&Number.isSafeInteger(Number(value))&&Number(value)>=0&&String(Number(value))===value);
}
function galleryRetryGeneration(snapshot,requested){
 if(!snapshot?.taskId)throw Error("GALLERY_TASK_NOT_FOUND");
 if(!isGalleryRetryGeneration(snapshot.createdAt))throw Error("GALLERY_TASK_GENERATION_INVALID");
 const generation=Number(snapshot.createdAt);
 if(requested!==null&&requested!==undefined){
  if(!isGalleryRetryGeneration(requested))throw Error("GALLERY_TASK_GENERATION_INVALID");
  if(Number(requested)!==generation)throw Error("SEARCH_TASK_CHANGED");
 }
 return generation;
}
function galleryGenerationMatches(row,taskId,generation){
 return row?.taskId===taskId&&isGalleryRetryGeneration(row.createdAt)&&
  isGalleryRetryGeneration(generation)&&Number(row.createdAt)===Number(generation);
}
async function retryGalleryEngineOnce(engine, taskId, value,rotation=null,createdAt=null,groupMode="shared",sourceGalleryTabId=null){
  if(!engine?.id)throw new Error("缺少重试引擎");
  let gallerySnapshot=null;
  if(createdAt==null){gallerySnapshot=await readGalleryTask(taskId);createdAt=galleryRetryGeneration(gallerySnapshot,createdAt);}
  else createdAt=galleryRetryGeneration({taskId,createdAt},createdAt);
  const retryKey=galleryRetryKey(taskId,createdAt,engine.id),groupKey=galleryRetryGroupKey(taskId,createdAt);
  let managerTaskId,retryValue,standaloneGroupOpen=false,persistManagerJobState=null,runtimeRun=null,retryLease=null,sourceInputEvidence=[],attemptId=null;
  if(groupMode==="standalone")managerTaskId="gallery-retry-standalone:"+crypto.randomUUID();
  else {const currentGroup=galleryRetryManagerGroups.get(groupKey);managerTaskId=(currentGroup&&currentGroup.closing!==true?currentGroup.taskId:null)||galleryRetryManagerGroupIds.get(groupKey)||("gallery-retry-group:"+crypto.randomUUID());galleryRetryManagerGroupIds.set(groupKey,managerTaskId);}
  if(!reserveGalleryRetry(retryKey,managerTaskId))throw Error("GALLERY_RETRY_ALREADY_ACTIVE");
  try {
   attemptId=crypto.randomUUID();
    await recoveryStartup;
   await globalManagerSettingsReady;
   if(!gallerySnapshot){gallerySnapshot=await readGalleryTask(taskId);const persistedGeneration=galleryRetryGeneration(gallerySnapshot,createdAt);createdAt=persistedGeneration;}
   if(cancelledGalleryRetryKeys.has(retryKey))throw Error("TASK_CANCELLED");
   [engine]=await filterNewSearchEngines([engine]);
   if(!engine)throw Error("引擎已隐藏或删除");
   const inputDigest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(String(value)));
   sourceInputEvidence=[{kind:"source-input",sha256:Array.from(new Uint8Array(inputDigest),value=>value.toString(16).padStart(2,"0")).join("")}];
   if(isCustomReverseEngine(engine))throw Error("自定义识图请使用已登记的专用入口");
   const domainKey=(()=>{try{return new URL(engine.template||engine.home).hostname.toLowerCase();}catch{return null;}})();
   let group=groupMode==="standalone"?null:galleryRetryManagerGroups.get(groupKey);
   if(!group||group.closing===true||group.taskId!==managerTaskId){
    const opened=globalSearchManager.openTaskGroup({taskId:managerTaskId,generation:Number(createdAt)||0,isCurrent:()=>true});
    if(!opened.accepted)throw Error("GALLERY_RETRY_GROUP_OPEN_FAILED");
    group={taskId:managerTaskId,generation:Number(createdAt)||0};
    if(groupMode==="standalone")standaloneGroupOpen=true;
    else {galleryRetryManagerGroups.set(groupKey,group);if(pausedGalleryRetryGroups.has(groupKey))globalSearchManager.pause(group.taskId,group.generation);}
   }else managerTaskId=group.taskId;
   if(cancelledGalleryRetryKeys.has(retryKey))throw Error("TASK_CANCELLED");
   const galleryGeneration=Number(createdAt)||0;
   persistManagerJobState=(state,error=null,forcedRuntimeState=null)=>{
     const job=livePublishQueue.catch(()=>{}).then(async()=>{
      const current=await readGalleryTask(taskId);
      if(!galleryGenerationMatches(current,taskId,galleryGeneration))throw Error("SEARCH_TASK_CHANGED");
      const previous=current.engineStatuses?.[engine.id]||{};
      const evidence=retryLease?.retryEvidence||retryValue?.evidence||null;
      const evidenceMatches=evidence?.taskId===taskId&&evidence.taskCreatedAt===galleryGeneration&&
       evidence.engineId===engine.id&&evidence.attemptId===attemptId;
      const runtimeState=forcedRuntimeState||({queued:"queued",running:"preparing",done:"succeeded",failed:"failed",cancelled:"cancelled"})[state];
      if(!runtimeState)throw Error("ENGINE_RUN_MANAGER_STATE_INVALID");
      const evidenceRefs=evidenceMatches
       ?galleryRetryManifestEvidenceRefs(evidence,state,retryValue?.partial===true):[];
      const rawRegion=typeof engine.market==="string"?engine.market:typeof engine.region==="string"?engine.region:null;
      const region=typeof rawRegion==="string"&&/^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/.test(rawRegion.trim())?rawRegion.trim():null;
      const pageContext=evidenceMatches&&Number.isInteger(evidence.tabId)&&typeof evidence.documentId==="string"&&evidence.documentId
       ?{tabId:evidence.tabId,documentId:evidence.documentId}:null;
      const runContext={taskId,taskCreatedAt:galleryGeneration,itemIndex:null,engineId:engine.id,region,
       attemptId,managerTaskId,managerGeneration:group.generation,engineRunId:JingSouIdentity.engineRunId(taskId,engine.id)};
      const committedManifest=state==="done"&&!retryValue?.partial
       ?await digestEngineResultManifest(engine.id,(current.images||[]).filter(image=>image.engineId===engine.id),runContext,
        "committed-image-set"):null;
      const runOptions={now:Math.max(Date.now(),runtimeRun?.updatedAt||0),
       phase:evidenceMatches&&typeof evidence.phase==="string"?evidence.phase:"manager-"+state,
       code:error?.code||"",checkpointDigest:evidenceMatches?evidence.checkpointDigest:null,pageContext,
       evidenceRefs:[...sourceInputEvidence,...evidenceRefs,...(committedManifest?[committedManifest]:[])]};
      const runtimeStatus={...previous,status:state,stage:evidenceMatches?evidence.phase:previous.stage};
      const nextRun=runtimeRun
       ?(!forcedRuntimeState&&["failed","cancelled"].includes(state)
         ?JingSouTaskRuntime.transitionFromEngineStatus(runtimeRun,runtimeStatus,runOptions)
         :JingSouTaskRuntime.transitionRun(runtimeRun,runtimeState,runOptions))
       :JingSouTaskRuntime.createEngineRun({taskId,taskCreatedAt:galleryGeneration,itemIndex:null,engineId:engine.id,
        evidenceRefs:sourceInputEvidence,region,attemptId,engineRunId:JingSouIdentity.engineRunId(taskId,engine.id),
        managerTaskId,managerGeneration:group.generation},runOptions.now);
      if(!JingSouTaskRuntime.matchesContext(nextRun,{taskId,taskCreatedAt:galleryGeneration,itemIndex:null,engineId:engine.id,
       attemptId,managerTaskId,managerGeneration:group.generation}))throw Error("ENGINE_RUN_CONTEXT_MISMATCH");
      let engineRunHistory=Array.isArray(previous.engineRunHistory)?previous.engineRunHistory:[];
      const previousManager=previous.managerJob;
      if(previousManager?.runtimeVersion===2&&previousManager.runtime?.runId!==nextRun.runId){
       engineRunContextFromManager(previousManager,taskId,galleryGeneration,engine.id,null);
       engineRunHistory=JingSouTaskRuntime.appendAttemptHistory(engineRunHistory,previousManager.runtime,8);
      }
      const managerJob={version:1,managerTaskId,managerGeneration:group.generation,galleryTaskId:taskId,
       galleryGeneration,engineId:engine.id,itemIndex:null,state:JingSouTaskRuntime.managerStateFromRun(nextRun.state),
       outcome:state==="done"&&retryValue?.partial===true?"partial":state,attemptId,engineRunId:nextRun.engineRunId,
       region:nextRun.region,runtimeVersion:2,runtime:nextRun,updatedAt:runOptions.now};
      const written=await writeGalleryTask({...current,engineStatuses:{...current.engineStatuses,
       [engine.id]:{...previous,engineRunHistory,managerJob}},updatedAt:runOptions.now},
       false,row=>galleryGenerationMatches(row,taskId,galleryGeneration),{returnReadback:true});
      if(!written||!galleryGenerationMatches(written,taskId,galleryGeneration))throw Error("ENGINE_RUN_COMMIT_READBACK_MISSING");
      const accepted=written.engineStatuses?.[engine.id],acceptedJob=accepted?.managerJob;
      const readbackMismatchFields=[];
      if(acceptedJob?.runtimeVersion!==2)readbackMismatchFields.push("runtime-version");
      if(acceptedJob?.runtime?.runId!==nextRun.runId)readbackMismatchFields.push("run-id");
      if(acceptedJob?.runtime?.state!==nextRun.state)readbackMismatchFields.push("runtime-state");
      if(acceptedJob?.runtime?.updatedAt!==nextRun.updatedAt)readbackMismatchFields.push("runtime-updated-at");
      if(acceptedJob?.state!==JingSouTaskRuntime.managerStateFromRun(nextRun.state))readbackMismatchFields.push("manager-state");
      if(acceptedJob?.attemptId!==nextRun.attemptId||acceptedJob?.engineRunId!==nextRun.engineRunId||
         acceptedJob?.managerTaskId!==managerTaskId||acceptedJob?.managerGeneration!==group.generation)
        readbackMismatchFields.push("manager-identity");
      const stableReadbackJson=value=>JSON.stringify(value,(_key,row)=>row&&typeof row==="object"&&!Array.isArray(row)
        ?Object.fromEntries(Object.keys(row).sort().map(key=>[key,row[key]])):row);
      if(stableReadbackJson(acceptedJob?.runtime?.evidenceRefs)!==stableReadbackJson(nextRun.evidenceRefs))
        readbackMismatchFields.push("evidence-refs");
      if(JSON.stringify((accepted?.engineRunHistory||[]).map(row=>row.runId))!==JSON.stringify(engineRunHistory.map(row=>row.runId)))
        readbackMismatchFields.push("attempt-history");
      if(readbackMismatchFields.length){
        console.warn("ENGINE_RUN_COMMIT_READBACK_MISMATCH",engine.id,readbackMismatchFields.join(","));
        const mismatch=Error("ENGINE_RUN_COMMIT_READBACK_MISMATCH: "+readbackMismatchFields.join(","));
        mismatch.code="ENGINE_RUN_COMMIT_READBACK_MISMATCH";
        mismatch.details=readbackMismatchFields;
        throw mismatch;
      }
      if(committedManifest){
       const verifiedManifest=await digestEngineResultManifest(engine.id,written.images||[],runContext,"committed-image-set");
       if(verifiedManifest.sha256!==committedManifest.sha256||verifiedManifest.count!==committedManifest.count||
        !acceptedJob.runtime.evidenceRefs.some(row=>row.kind==="committed-image-set"&&row.sha256===verifiedManifest.sha256&&row.count===verifiedManifest.count))
        throw Error("ENGINE_RUN_RESULT_EVIDENCE_READBACK_MISMATCH");
      }
      runtimeRun=nextRun;
      return acceptedJob;
     });
     livePublishQueue=job;return job;
    };await persistManagerJobState("queued");
   const added=globalSearchManager.addTaskGroupJob(managerTaskId,group.generation,{engine,kind:engine.mode==="assist"?"upload":"keyword",domainKey,serialKey:"gallery-retry:"+retryKey,run:async({isCancelled=()=>false,safePoint=()=>false,checkpoint=null}={})=>{
     await persistManagerJobState("running");
     if(isCancelled()||cancelledGalleryRetryKeys.has(retryKey))throw Error("TASK_CANCELLED");
     retryValue=await recoveryGuard.run(taskId,"retry",lease=>{
      retryLease=lease;lease.attemptId=attemptId;
      lease.onRunCheckpoint=evidence=>{
       const phaseState=({"collector-create-pending":"preparing","upload-handoff-pending":"uploading","upload-handoff-returned":"waiting-result",
        "result-readiness-pending":"waiting-result","result-readiness-confirmed":"waiting-result","page-collecting":"collecting",
        "page-committed":"collecting","navigation-pending":"collecting","recovery-state-unknown":"recovering"})[evidence?.phase]||"preparing";
       return persistManagerJobState("running",null,phaseState);
      };
      const originalCurrent=lease.current;
      lease.current=()=>!isCancelled()&&!cancelledGalleryRetryKeys.has(retryKey)&&originalCurrent();
      lease.withUploadFocus=action=>{
       const gallery=[...galleryTabs.entries()].find(([,id])=>id===taskId)?.[0];
       return Number.isInteger(gallery)?withUploadTabFocus(lease.retryTabId,gallery,action):action();
      };
      lease.mutate=action=>{
       const job=livePublishQueue.catch(()=>{}).then(action);
       livePublishQueue=job;return job;
      };
      // Park only before network admission; recoveryGuard releases its lease.
      safePoint(checkpoint??{stage:"before-network"});
      return admitSearchNetwork("gallery:"+taskId,async()=>{if(isCancelled()||cancelledGalleryRetryKeys.has(retryKey))throw Error("TASK_CANCELLED");await assertDispatchSnapshot([engine]);return retryLiveEngine(engine,taskId,value,lease,rotation,createdAt,sourceGalleryTabId,attemptId);},{current:async()=>{const task=await readGalleryTask(taskId);return !isCancelled()&&!cancelledGalleryRetryKeys.has(retryKey)&&Boolean(task&&galleryGenerationMatches(task,taskId,createdAt));}});
     },engine.id);
     return {outcome:"positive"};
   }});
   if(!added.accepted)throw Error("GALLERY_RETRY_GROUP_NOT_ACCEPTING");
   const outcome=await added.jobPromise;
   if(outcome.outcome==="cancelled")throw Object.assign(Error("TASK_CANCELLED"),{code:"TASK_CANCELLED"});
   if(outcome.outcome!=="positive"||outcome.error){
    const failure=Error(outcome.error||"GALLERY_RETRY_FAILED");
    if(typeof outcome.errorCode==="string"&&outcome.errorCode)failure.code=outcome.errorCode;
    if(Array.isArray(outcome.errorDetails))failure.details=outcome.errorDetails;
    throw failure;
   }
   if(cancelledGalleryRetryKeys.has(retryKey))throw Error("TASK_CANCELLED");
   if(!retryValue)throw Error("GALLERY_RETRY_FAILED");
   await persistManagerJobState("done",null,retryValue?.partial?"partial":null);
   return retryValue;
  } catch(error) {
   const state=error?.code==="TASK_CANCELLED"||error?.message==="TASK_CANCELLED"?"cancelled":"failed";
   if(state!=="cancelled"){
    const rawCode=String(error?.code||String(error?.message||"").match(/^[A-Z][A-Z0-9_]{2,60}/)?.[0]||"").toUpperCase();
    const knownCode=/^(?:UPLOAD_|TASK_|SEARCH_|RESULT_|NETWORK_|FETCH_|COLLECT_|PERMISSION_|ERR_|ENGINE_|INIT_)/.test(rawCode);
    const failureCode=rawCode?(knownCode?rawCode:"ENGINE_RETRY_"+rawCode):"RETRY_FAILED";
    const retryFailureStage=failureCode==="ENGINE_RUN_COMMIT_READBACK_MISMATCH"?failureCode:"ENGINE_RETRY_PIPELINE_FAILED";
    try{
     const traceWrite=recordBugTraceBatch([{taskId,engineId:engine.id,stage:retryFailureStage,status:"failed",
      errorCode:failureCode,mismatchFields:Array.isArray(error.details)?error.details:[]}]);
     if(traceWrite&&typeof traceWrite.catch==="function")void traceWrite.catch(()=>{});
    }catch{}
   }
   if(persistManagerJobState)await persistManagerJobState(state,error).catch(()=>{});
   throw error;
  } finally {
   try {
    if(standaloneGroupOpen){
     const closed=globalSearchManager.closeTaskGroup(managerTaskId,Number(createdAt)||0);
     if(closed.taskPromise)await closed.taskPromise;
    }
   } finally {
    cancelledGalleryRetryKeys.delete(retryKey);
    if(galleryRetryManagerTasks.get(retryKey)===managerTaskId)galleryRetryManagerTasks.delete(retryKey);
    if(groupMode!=="standalone"&&!galleryRetryManagerGroups.has(groupKey)&&![...galleryRetryManagerTasks.values()].includes(managerTaskId))galleryRetryManagerGroupIds.delete(groupKey);
   }
  }
}
// Recover the browser's actual task group after an MV3 service-worker restart.
// Never guess by tab title. The caller supplies only document-verified tabs;
// an in-memory group created by this worker is the other eligible anchor.
async function recoverCollectorGroup(taskId, engineTabs, preferredEngineId, fallbackWindowId, sessionTabs={}, verifiedTask=null) {
  // Current worker-owned tabs remain identifiable even when the initial
  // collection produced no final result-page receipt. Never use persisted
  // numeric IDs alone after a worker restart.
  engineTabs={...engineTabs};
  // Failed retries can retain a user-visible tab without replacing the old
  // gallery engine binding. Recover all live worker-owned task tabs, not just
  // the last persisted tab per engine. Keep multiple anchors for one engine.
  const ownedAnchors=new Map();
  const candidates=[...new Map([...Object.entries(sessionTabs||{}),...Array.from(collectorTabOwners,([id,owner])=>[owner?.engineId,id])].map(([engine,id])=>[id,[engine,id]])).values()];
  for(const [engineId,id] of candidates){
    const owner=collectorTabOwners.get(id);
    if(!Number.isInteger(id)||owner?.taskId!==taskId||owner.engineId!==engineId)continue;
    const engine=ENGINE_CATALOG.find(item=>item.id===engineId);
    const tab=engine?await chrome.tabs.get(id).catch(()=>null):null;
    if(!tab)continue;
    let allowed=isExistingEngineResultRoute(engine,tab.url);
    try{const u=new URL(tab.url),home=new URL(uploadHome(engine));allowed=allowed||(u.protocol==="https:"&&u.origin===home.origin);}catch{}
    if(allowed){
      if(tab.pendingUrl)throw Error("ORIGINAL_TASK_GROUP_CHANGED: 原任务标签页正在导航，请稍后重搜");
      ownedAnchors.set(id,{url:tab.url,owner});
    }
  }
  const known=collectorGroups.get(taskId);
  const knownGroup=Number.isInteger(known)&&known>=0?await chrome.tabGroups.get(known).catch(()=>null):null;
  const ids=[...Object.entries(engineTabs).filter(([engineId,id])=>{const owner=collectorTabOwners.get(id);return !owner||owner.taskId===taskId&&owner.engineId===engineId;}).map(([,id])=>id),...ownedAnchors.keys()].filter(Number.isInteger);
  const groups=new Map(),windows=new Set();
  const verifiedEngines=new Map(Object.entries(engineTabs).map(([engineId,id])=>[id,engineId]));
  let windowId;
  for(const id of [...new Set(ids)]){
    const tab=await chrome.tabs.get(id).catch(()=>null);
    const anchor=ownedAnchors.get(id);
    if(!tab)continue;
    // A live owner is not evidence for a page that navigated or changed
    // ownership after the first read. Never create a replacement group
    // just because this transient identity check failed.
    if(tab.pendingUrl||anchor&&(tab.url!==anchor.url||collectorTabOwners.get(id)!==anchor.owner))
      throw Error("ORIGINAL_TASK_GROUP_CHANGED: 原任务标签页身份已变化，请稍后重搜");
    // A receipt verified by the caller may become stale during other tab reads.
    // Rebind it to the exact document before adopting its group.
    if(verifiedTask&&verifiedEngines.has(id)){
      if(await confirmedGalleryTab(verifiedTask,verifiedEngines.get(id),[tab])!==id)
        throw Error("ORIGINAL_TASK_GROUP_CHANGED: 原任务结果文档已变化");
    }
    const group=Number.isInteger(tab.groupId)&&tab.groupId>=0?await chrome.tabGroups.get(tab.groupId).catch(()=>null):null;
    const after=await chrome.tabs.get(id).catch(()=>null);
    if(!after||after.pendingUrl||after.url!==tab.url||after.groupId!==tab.groupId||after.windowId!==tab.windowId||anchor&&collectorTabOwners.get(id)!==anchor.owner)
      throw Error("ORIGINAL_TASK_GROUP_CHANGED: 原任务群组核验期间已变化");
    if(Number.isInteger(after.windowId))windows.add(after.windowId);
    if(group?.windowId===after.windowId)groups.set(after.groupId,after.windowId);
  }
  if(windows.size>1)
    throw Error("ORIGINAL_TASK_GROUP_AMBIGUOUS: 原任务标签页分散在不同窗口，请先核对");
  if(windows.size===1)windowId=windows.values().next().value;
  if(knownGroup&&groups.size&&(!groups.has(known)||groups.get(known)!==knownGroup.windowId))
    throw Error("ORIGINAL_TASK_GROUP_AMBIGUOUS: 缓存群组与原任务标签页不一致，请先核对");
  if(groups.size>1)throw Error("ORIGINAL_TASK_GROUP_AMBIGUOUS: 原任务标签页分散在不同群组，请先核对");
  if(!Number.isInteger(windowId)&&Number.isInteger(fallbackWindowId)){
    const win=await chrome.windows.get(fallbackWindowId).catch(()=>null);
    if(win)windowId=win.id;
  }
  // A cached group id is not a task-ownership receipt. Without a live,
  // independently validated task-tab anchor, never adopt the cached group.
  if(groups.size===0&&knownGroup){
    collectorGroups.delete(taskId);
    collectorWindows.delete(taskId);
    return {groupId:null,windowId:Number.isInteger(windowId)?windowId:null};
  }
  if(known!==undefined&&!knownGroup){
    collectorGroups.delete(taskId);
    collectorWindows.delete(taskId);
  }
  if(groups.size===1){
    const [groupId,groupWindowId]=groups.entries().next().value;
    collectorGroups.set(taskId,groupId);collectorWindows.set(taskId,groupWindowId);
    await chrome.tabGroups.update(groupId,{collapsed:false}).catch(()=>{});
    return {groupId,windowId:groupWindowId};
  }
  // A closed group may leave verified tabs ungrouped. Use their window as a
  // placement hint, without reassigning those tabs.
  return {groupId:null,windowId};
}

async function createRetryCollectorTab(url,original,taskId,title){
  if(!original||!Number.isInteger(original.windowId))throw Error("ORIGINAL_TASK_WINDOW_UNAVAILABLE");
  const windowId=original.windowId,reuseGroup=Number.isInteger(original.groupId)&&original.groupId>=0;
  let groupId=reuseGroup?original.groupId:null;
  if(reuseGroup){
    const existing=await chrome.tabGroups.get(groupId).catch(()=>null);
    if(!existing||existing.windowId!==windowId)throw Error("ORIGINAL_TASK_GROUP_CHANGED");
  }
  const tab=await chrome.tabs.create({url,active:false,windowId});
  try{
    if(reuseGroup){
      const joined=await chrome.tabs.group({tabIds:[tab.id],groupId});
      if(joined!==groupId)throw Error("ORIGINAL_TASK_GROUP_CHANGED");
    }else{
      // The active gallery tab supplies a task-bound window. If its original
      // group no longer exists, create a replacement browser group for this
      // same gallery task; never create a new gallery task.
      groupId=await chrome.tabs.group({tabIds:[tab.id]});
    }
    const placed=await chrome.tabs.get(tab.id);
    const group=await chrome.tabGroups.get(groupId).catch(()=>null);
    if(!Number.isInteger(groupId)||groupId<0||!group||group.windowId!==windowId||
       placed.groupId!==groupId||placed.windowId!==windowId)throw Error("RETRY_GROUP_BINDING_UNVERIFIED");
    await chrome.tabGroups.update(groupId,{title}).catch(()=>{});
    collectorGroups.set(taskId,groupId);collectorWindows.set(taskId,windowId);
    return {tab:placed,groupId,windowId,createdGroup:!reuseGroup};
  }catch(error){
    const current=await chrome.tabs.get(tab.id).catch(()=>null);
    if(current&&(current.groupId===-1||current.groupId===groupId))await chrome.tabs.remove(tab.id).catch(()=>{});
    throw error;
  }
}
async function retryCheckpointDigest(checkpoint){
  const material=JSON.stringify({version:checkpoint.version,phase:checkpoint.phase,
    taskId:checkpoint.taskId,taskCreatedAt:checkpoint.taskCreatedAt,engineId:checkpoint.engineId,attemptId:checkpoint.attemptId,
    tabId:checkpoint.tabId,tabIdentity:checkpoint.tabIdentity,cursor:checkpoint.cursor,
    page:checkpoint.page,pageUrl:checkpoint.pageUrl,nextUrl:checkpoint.nextUrl,
    documentId:checkpoint.documentId,mode:checkpoint.mode,
    uploadReceipt:checkpoint.uploadReceipt,committedImages:checkpoint.committedImages,
    stagedImages:checkpoint.stagedImages,stagedPayload:checkpoint.stagedPayload,
    localImage:checkpoint.localImage,recoveryProofEligible:checkpoint.recoveryProofEligible,
    requiresUserAction:checkpoint.requiresUserAction,replaySafe:checkpoint.replaySafe});
  const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(material));
  return Array.from(new Uint8Array(digest),value=>value.toString(16).padStart(2,"0")).join("");
}

async function retryImageSetEvidence(rows){
  const keys=[...new Set((Array.isArray(rows)?rows:[]).map(image=>JingSouSearchContinuation.identity(image)).filter(key=>typeof key==="string"&&key))].sort();
  const bytes=new TextEncoder().encode(JSON.stringify(keys));
  const digest=await crypto.subtle.digest("SHA-256",bytes);
  return {count:keys.length,sha256:Array.from(new Uint8Array(digest),value=>value.toString(16).padStart(2,"0")).join("")};
}
async function retryUploadReceiptEvidence(engineId,receipt){
  if(!receipt||typeof receipt!=="object")return null;
  const material={engineId,handoffMayHaveOccurred:receipt.handoffMayHaveOccurred===true,
    writeAttemptEvidence:receipt.writeAttemptEvidence===true,resultEvidenceConfirmed:receipt.resultEvidenceConfirmed===true,
    resultRouteObserved:receipt.resultRouteObserved===true,
    baselineCount:Number.isSafeInteger(receipt.baselineCount)?receipt.baselineCount:null,
    validUniqueImages:Number.isSafeInteger(receipt.validUniqueImages)?receipt.validUniqueImages:null};
  if(!material.writeAttemptEvidence&&!material.resultEvidenceConfirmed)return null;
  const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(material)));
  return {kind:"upload-receipt",sha256:Array.from(new Uint8Array(digest),value=>value.toString(16).padStart(2,"0")).join("")};
}

function retryCheckpointReadOnlyRecoveryEligible(phase,cursor,tabIdentity,uploadConfirmed,committedImages,stagedImages,stagedPayload){
  if(phase!=="page-committed"||uploadConfirmed!==true||!cursor||!tabIdentity||
     cursor.mode!=="same-document-read-only"||cursor.nextUrl!==""||cursor.collectionComplete!==true||
     !Number.isSafeInteger(cursor.page)||cursor.page<1||cursor.page>5||
     typeof cursor.documentId!=="string"||!cursor.documentId||
      !Number.isSafeInteger(tabIdentity.tabId)||tabIdentity.tabId<0||!Number.isSafeInteger(tabIdentity.windowId)||tabIdentity.windowId<0||
     !Number.isSafeInteger(tabIdentity.groupId)||tabIdentity.groupId< -1||cursor.tabId!==tabIdentity.tabId||
     cursor.windowId!==tabIdentity.windowId||cursor.groupId!==tabIdentity.groupId||
     tabIdentity.documentId!==cursor.documentId||
     tabIdentity.documentBound!==true||tabIdentity.urlMatchesPage!==true||
     tabIdentity.pending!==false||tabIdentity.complete!==true||
     tabIdentity.observedUrl!==cursor.pageUrl||
     !committedImages||!Number.isSafeInteger(committedImages.count)||committedImages.count<0||
     typeof committedImages.sha256!=="string"||!/^[a-f0-9]{64}$/.test(committedImages.sha256)||
     !stagedImages||!Number.isSafeInteger(stagedImages.count)||stagedImages.count<0||
     typeof stagedImages.sha256!=="string"||!/^[a-f0-9]{64}$/.test(stagedImages.sha256)||
     !stagedPayload||stagedPayload.version!==1||stagedPayload.engineId!==cursor.engineId||
     stagedPayload.count!==stagedImages.count||!Number.isSafeInteger(stagedPayload.byteLength)||
     stagedPayload.byteLength<2||stagedPayload.byteLength>768*1024||
     typeof stagedPayload.serialized!=="string"||stagedPayload.serialized.length>768*1024)return false;
  if(new TextEncoder().encode(stagedPayload.serialized).byteLength!==stagedPayload.byteLength)return false;
  let records;
  try{records=JSON.parse(stagedPayload.serialized);}catch{return false;}
  if(!Array.isArray(records)||records.length!==stagedPayload.count||JSON.stringify(records)!==stagedPayload.serialized||
     records.some(row=>!row||typeof row!=="object"||Array.isArray(row)||row.engineId!==cursor.engineId||
       !(typeof row.url==="string"&&row.url||typeof row.originalUrl==="string"&&row.originalUrl)))return false;
  if(typeof cursor.pageUrl!=="string"||!cursor.pageUrl||cursor.pageUrl.length>8192)return false;
  try{
    const page=new URL(cursor.pageUrl);
    return ["http:","https:"].includes(page.protocol)&&!page.username&&!page.password&&page.href===cursor.pageUrl;
  }catch{return false;}
}

function retryCheckpointPayloadReadbackMatches(stored,expected){
  // chrome.storage returns structured-cloned objects; property enumeration
  // order is not part of the persistence contract. Compare canonical object
  // keys while preserving array order and exact serialized payload bytes.
  const stable=value=>JSON.stringify(value??null,(_key,v)=>v&&typeof v==="object"&&!Array.isArray(v)
    ?Object.fromEntries(Object.keys(v).sort().map(key=>[key,v[key]])):v);
  return stable(stored)===stable(expected);
}

function assertRetryCheckpointReadback(persisted,taskId,generation,engineId,checkpoint,stagedPayload){
  let readbackPart="";
  if(!galleryGenerationMatches(persisted,taskId,generation))readbackPart="TASK_GENERATION";
  else{
    const stored=persisted?.engineStatuses?.[engineId]?.recoveryCheckpoint;
    if(stored?.attemptId!==checkpoint?.attemptId)readbackPart="ATTEMPT_ID";
    else if(stored?.checkpointDigest!==checkpoint?.checkpointDigest)readbackPart="CHECKPOINT_DIGEST";
    else if(!retryCheckpointPayloadReadbackMatches(stored?.stagedPayload,stagedPayload))readbackPart="STAGED_PAYLOAD";
  }
  if(readbackPart){
    const error=Error("RETRY_CHECKPOINT_READBACK_MISMATCH");
    error.code="RETRY_CHECKPOINT_READBACK_MISMATCH";
    error.readbackPart=readbackPart;
    throw error;
  }
  return persisted.engineStatuses[engineId].recoveryCheckpoint;
}


function retryStagedPayloadSnapshot(rows,engineId){
  if(!Array.isArray(rows)||rows.length>300||typeof engineId!=="string"||!engineId)return null;
  try{
    const records=[];
    for(const row of rows){
      if(!row||typeof row!=="object"||Array.isArray(row)||row.engineId!==engineId||
         !(typeof row.url==="string"&&row.url||typeof row.originalUrl==="string"&&row.originalUrl)||
         Object.getPrototypeOf(row)!==Object.prototype)return null;
      records.push(row);
    }
    const serialized=JSON.stringify(records);
    const byteLength=new TextEncoder().encode(serialized).byteLength;
    if(byteLength>768*1024)return null;
    return {version:1,engineId,count:records.length,byteLength,serialized};
  }catch{return null;}
}

function retryCheckpointStatusEligible(status){
  return Boolean(status&&["interrupted","failed","partial"].includes(status.status)&&
    !(status.managerJob&&["admitting","queued","running"].includes(status.managerJob.state)));
}

function retryUploadReceiptConfirmed(localImage,receipt){
  if(localImage!==true)return receipt===null;
  return receipt?.handoffMayHaveOccurred===true&&receipt?.writeAttemptEvidence===true&&
    receipt?.resultEvidenceConfirmed===true&&receipt?.resultRouteObserved===true&&
    Number.isSafeInteger(receipt?.validUniqueImages)&&receipt.validUniqueImages>0;
}

async function resumeRetryCheckpoint(taskId,createdAt,engineId){
  await recoveryStartup;
  if(typeof taskId!=="string"||!taskId||!Number.isSafeInteger(createdAt)||typeof engineId!=="string"||!engineId)
    throw Error("RETRY_RECOVERY_REQUEST_INVALID");
  const initial=await readGalleryTask(taskId),generation=galleryRetryGeneration(initial,createdAt);
  if(initial.running===true||initial.initialSearchRunning===true)
    throw Error("SEARCH_TASK_CHANGED");
  const engine=ENGINE_CATALOG.find(item=>item.id===engineId);
  if(!engine||!["reverse","keyword"].includes(engine.category))throw Error("RETRY_RECOVERY_ENGINE_INVALID");
  const status=initial.engineStatuses?.[engineId],checkpoint=status?.recoveryCheckpoint;
  if(!retryCheckpointStatusEligible(status)||!checkpoint||
     checkpoint.version!==2||checkpoint.taskId!==taskId||checkpoint.taskCreatedAt!==generation||
     checkpoint.engineId!==engineId||checkpoint.requiresUserAction!==true||checkpoint.replaySafe!==false||
     checkpoint.phase!=="page-committed"||checkpoint.recoveryProofEligible!==true||
     checkpoint.recoveryState==="committed"||checkpoint.localImage!==true&&checkpoint.localImage!==false)
    throw Error("RETRY_RECOVERY_CHECKPOINT_NOT_ELIGIBLE");
  if(checkpoint.attemptId!=null&&(typeof checkpoint.attemptId!=="string"||!/^[A-Za-z0-9:_-]{1,180}$/.test(checkpoint.attemptId)))throw Error("RETRY_CHECKPOINT_ATTEMPT_INVALID");
  if(status.managerJob?.runtime?.version===2&&status.managerJob.runtime.attemptId!==checkpoint.attemptId)throw Error("RETRY_CHECKPOINT_ATTEMPT_MISMATCH");
  if(await retryCheckpointDigest(checkpoint)!==checkpoint.checkpointDigest)throw Error("RETRY_CHECKPOINT_DIGEST_MISMATCH");
  const payload=checkpoint.stagedPayload;
  if(!payload||payload.version!==1||payload.engineId!==engineId||!Number.isSafeInteger(payload.count)||
     !Number.isSafeInteger(payload.byteLength)||payload.byteLength>768*1024||
     typeof payload.serialized!=="string"||payload.serialized.length>768*1024)
    throw Error("RETRY_STAGED_PAYLOAD_INVALID");
  let records;try{records=JSON.parse(payload.serialized);}catch{throw Error("RETRY_STAGED_PAYLOAD_INVALID");}
  if(!Array.isArray(records)||records.length!==payload.count||JSON.stringify(records)!==payload.serialized||
     new TextEncoder().encode(payload.serialized).byteLength!==payload.byteLength||
     records.some(row=>!row||typeof row!=="object"||Array.isArray(row)||row.engineId!==engineId||
       !(typeof row.url==="string"&&row.url||typeof row.originalUrl==="string"&&row.originalUrl)))
    throw Error("RETRY_STAGED_PAYLOAD_INVALID");
  const stagedProof=await retryImageSetEvidence(records);
  if(stagedProof.count!==checkpoint.stagedImages?.count||stagedProof.sha256!==checkpoint.stagedImages?.sha256)
    throw Error("RETRY_STAGED_PAYLOAD_DIGEST_MISMATCH");
  const committedRows=(initial.images||[]).filter(image=>image.engineId===engineId);
  const committedProof=await retryImageSetEvidence(committedRows);
  if(committedProof.count!==checkpoint.committedImages?.count||committedProof.sha256!==checkpoint.committedImages?.sha256)
    throw Error("RETRY_COMMITTED_IMAGE_SET_CHANGED");
  if(!retryUploadReceiptConfirmed(checkpoint.localImage,checkpoint.uploadReceipt))
    throw Error("RETRY_UPLOAD_RECEIPT_UNCONFIRMED");
  const cursor=checkpoint.cursor,identity=checkpoint.tabIdentity,tabId=checkpoint.tabId;
  if(!cursor||!identity||!Number.isInteger(tabId)||tabId<0||cursor.tabId!==tabId||
     !Number.isInteger(identity.windowId)||identity.windowId<0||!Number.isInteger(identity.groupId)||identity.groupId< -1||
     identity.tabId!==tabId||cursor.windowId!==identity.windowId||cursor.groupId!==identity.groupId||
     cursor.documentId!==identity.documentId||cursor.pageUrl!==identity.observedUrl)
    throw Error("RETRY_TAB_IDENTITY_INVALID");
  const expectedQuery=isKeywordSearchCategory(engine.category)&&typeof initial.searchValue==="string"&&initial.searchValue.trim()?initial.searchValue:undefined;
  const tab=await chrome.tabs.get(tabId).catch(()=>null);
  if(!tab||tab.id!==tabId||tab.windowId!==identity.windowId||tab.groupId!==identity.groupId||
     tab.url!==cursor.pageUrl||tab.pendingUrl||tab.status!=="complete"||
     !isExistingEngineResultRoute(engine,tab.url,expectedQuery))
    throw Error("RETRY_RESULT_DOCUMENT_CHANGED");
  if(await bindSearchPage(tabId,cursor.pageUrl,cursor.documentId)!==cursor.documentId)
    throw Error("RETRY_RESULT_DOCUMENT_CHANGED");
  const eligible=retryCheckpointReadOnlyRecoveryEligible(checkpoint.phase,cursor,identity,
    retryUploadReceiptConfirmed(checkpoint.localImage,checkpoint.uploadReceipt),
    checkpoint.committedImages,checkpoint.stagedImages,payload);
  if(!eligible)throw Error("RETRY_RECOVERY_PROOF_REJECTED");
  const latest=await readGalleryTask(taskId);
  if(!galleryGenerationMatches(latest,taskId,generation)||latest.running===true||latest.initialSearchRunning===true)
    throw Error("SEARCH_TASK_CHANGED");
  const latestStatus=latest.engineStatuses?.[engineId];
  const latestCheckpoint=latestStatus?.recoveryCheckpoint;
  if(!retryCheckpointStatusEligible(latestStatus)||latestCheckpoint?.checkpointDigest!==checkpoint.checkpointDigest||await retryCheckpointDigest(latestCheckpoint)!==checkpoint.checkpointDigest||latestCheckpoint?.recoveryState==="committed")
    throw Error("RETRY_RECOVERY_ALREADY_CLAIMED");
  const latestCommitted=await retryImageSetEvidence((latest.images||[]).filter(image=>image.engineId===engineId));
  if(latestCommitted.count!==checkpoint.committedImages.count||latestCommitted.sha256!==checkpoint.committedImages.sha256)
    throw Error("RETRY_COMMITTED_IMAGE_SET_CHANGED");
  const resultStatus={...latestStatus,status:"done",manualRecovery:true,count:records.length,
    added:records.length,uploadResultEvidence:checkpoint.uploadReceipt,
    resultPageReceipt:{tabId,documentId:cursor.documentId,url:cursor.pageUrl,page:cursor.page,mode:cursor.collectionMode||"first"},
    recoveryCheckpoint:{...checkpoint,recoveryState:"committed",recoveredAt:Date.now()}};
  const statuses={...latest.engineStatuses,[engineId]:resultStatus};
  const nextImages=[...(latest.images||[]).filter(image=>image.engineId!==engineId),...records];
  const running=latest.initialSearchRunning===true||Object.values(statuses).some(item=>["pending","searching","continuing"].includes(item.status));
  const written=await writeGalleryTask({...latest,images:nextImages,engineTabs:{...latest.engineTabs,[engineId]:tabId},
    engineStatuses:statuses,running,updatedAt:Date.now()},false,async current=>{
      if(!galleryGenerationMatches(current,taskId,generation)||current.running===true||current.initialSearchRunning===true)return false;
      const currentStatus=current.engineStatuses?.[engineId];
      const cp=currentStatus?.recoveryCheckpoint;
      if(!retryCheckpointStatusEligible(currentStatus)||cp?.checkpointDigest!==checkpoint.checkpointDigest||await retryCheckpointDigest(cp)!==checkpoint.checkpointDigest||cp?.recoveryState==="committed"||
         Object.entries(current.engineTabs||{}).some(([id,otherTab])=>id!==engineId&&otherTab===tabId))return false;
      const currentTab=await chrome.tabs.get(tabId).catch(()=>null);
      if(!currentTab||currentTab.id!==tabId||currentTab.windowId!==identity.windowId||
         currentTab.groupId!==identity.groupId||currentTab.url!==cursor.pageUrl||
         currentTab.pendingUrl||currentTab.status!=="complete")return false;
      if(await bindSearchPage(tabId,cursor.pageUrl,cursor.documentId)!==cursor.documentId)return false;
      const nowProof=await retryImageSetEvidence((current.images||[]).filter(image=>image.engineId===engineId));
      return nowProof.count===checkpoint.committedImages.count&&nowProof.sha256===checkpoint.committedImages.sha256;
    });
  if(written===false)throw Error("RETRY_RECOVERY_ALREADY_CLAIMED");
  const saved=await readGalleryTask(taskId),savedCheckpoint=saved?.engineStatuses?.[engineId]?.recoveryCheckpoint;
  const savedProof=await retryImageSetEvidence((saved?.images||[]).filter(image=>image.engineId===engineId));
  if(savedCheckpoint?.checkpointDigest!==checkpoint.checkpointDigest||savedCheckpoint?.recoveryState!=="committed"||
     savedProof.count!==stagedProof.count||savedProof.sha256!==stagedProof.sha256)
    throw Error("RETRY_RECOVERY_COMMIT_READBACK_MISMATCH");
  return {count:records.length,engineId,taskId,recovered:true};
}

async function resolveRetryGalleryWindow(taskId,sourceGalleryTabId=null){
 const matches=tab=>{
  if(!tab||!Number.isInteger(tab.windowId)||tab.pendingUrl||!tab.url)return false;
  try{const actual=new URL(tab.url),expected=new URL(chrome.runtime.getURL("gallery.html"));
   return actual.origin===expected.origin&&actual.pathname===expected.pathname&&actual.searchParams.getAll("task").length===1&&actual.searchParams.get("task")===taskId;
  }catch{return false;}
 };
 if(Number.isInteger(sourceGalleryTabId)){
  const source=await chrome.tabs.get(sourceGalleryTabId).catch(()=>null);
  if(matches(source))return source.windowId;
 }
 const tabs=await chrome.tabs.query({});
 const candidates=(tabs||[]).filter(matches);
 if(candidates.length===1)return candidates[0].windowId;
 if(candidates.length>1){const active=candidates.filter(tab=>tab.active===true);if(active.length===1)return active[0].windowId;throw Error("ORIGINAL_TASK_GALLERY_AMBIGUOUS");}
 return null;
}
async function retryLiveEngine(engine, taskId, value,lease,rotation=null,createdAt=null,sourceGalleryTabId=null,attemptId=null) {
  if (!engine?.id || !value) throw new Error("缺少重试参数");
  if(attemptId!==null&&(typeof attemptId!=="string"||!/^[A-Za-z0-9:_-]{1,180}$/.test(attemptId)))throw Error("RETRY_ATTEMPT_ID_INVALID");
  const data = await readGalleryTask(taskId);
  if (!data || (taskId && data.taskId !== taskId) || !isGalleryRetryGeneration(data.createdAt) || createdAt!=null&&(!isGalleryRetryGeneration(createdAt)||Number(createdAt)!==Number(data.createdAt))) throw new Error("找不到此图库的搜索任务，请打开对应的结果页");
  const generation=Number(data.createdAt), sameTask=task=>galleryGenerationMatches(task,taskId,generation);
  taskId = data.taskId;
  const retryRunContext=engineRunContextFromManager(data.engineStatuses?.[engine.id]?.managerJob,taskId,generation,engine.id,null);
  if(attemptId!==null&&retryRunContext.attemptId!==attemptId)throw Error("ENGINE_RUN_ATTEMPT_MISMATCH");
  if (!taskId || (data.running&&["pending","searching","continuing"].includes(data.engineStatuses?.[engine.id]?.status))) throw new Error("此引擎正在搜索或续采，请稍后重试");
  const mutate=lease.mutate|| (action=>action());
  const writeRetry=async snapshot=>{
    const written=await writeGalleryTask(snapshot,false,row=>sameTask(row)&&lease.current(),{returnReadback:true});
    if(written===false)throw Error("SEARCH_TASK_CHANGED");
    return written;
  };
  const stillRunning=(snapshot,states)=>snapshot.initialSearchRunning===true||Object.values(states).some(x=>["pending","searching","continuing"].includes(x.status));
  // Durable retry journal: evidence for explicit recovery only. Never replay
  // an upload or an uncertain navigation automatically after an MV3 restart.
  const safeRetryUrl=(value,max)=>{if(typeof value!=="string"||!value||value.length>max)return "";try{const u=new URL(value);return ["http:","https:"].includes(u.protocol)&&!u.username&&!u.password?u.href:"";}catch{return "";}};
  const safeRetryDocumentId=value=>typeof value==="string"&&value.length<=256&&!value.split("").some(ch=>ch.charCodeAt(0)<32)?value:"";
  let lastCheckpoint=null;
  const persistRetryCheckpoint=async(phase,details={})=>{
   const checkpoint=await mutate(async()=>{
    const latest=await readGalleryTask(taskId);
    if(!sameTask(latest)||!lease.current())throw Error("SEARCH_TASK_CHANGED");
    const pageUrl=safeRetryUrl(details.pageUrl||"",8192);
    let nextUrl=safeRetryUrl(details.nextUrl||"",2048);
    if(nextUrl&&pageUrl){try{if(new URL(nextUrl).origin!==new URL(pageUrl).origin)nextUrl="";}catch{nextUrl="";}}else if(nextUrl)nextUrl="";
    const phaseName=["collector-create-pending","upload-handoff-pending","upload-handoff-returned","result-readiness-pending","result-readiness-confirmed","page-collecting","page-committed","navigation-pending"].includes(phase)?phase:"recovery-state-unknown";
    const tabId=Number.isInteger(details.tabId)?details.tabId:(Number.isInteger(tab?.id)?tab.id:null);
    const observedTab=Number.isInteger(tabId)?await chrome.tabs.get(tabId).catch(()=>null):null;
    const documentId=safeRetryDocumentId(details.documentId);
    let documentConfirmed=false;
    if(Number.isInteger(tabId)&&pageUrl&&documentId&&observedTab?.id===tabId&&observedTab.url===pageUrl&&
       !observedTab.pendingUrl&&observedTab.status==="complete"){
      try{documentConfirmed=(await bindSearchPage(tabId,pageUrl,documentId))===documentId;}catch{documentConfirmed=false;}
    }
    const committedRows=(latest.images||[]).filter(image=>image.engineId===engine.id);
    const stagedRows=[...(staged?.values?.()||[])];
    const committedImages=await retryImageSetEvidence(committedRows);
    const stagedImages=await retryImageSetEvidence(stagedRows);
    // Persist the actual staged records beside their checkpoint. A digest alone
    // cannot reconstruct a retry after the MV3 worker is terminated.
    const stagedPayload=retryStagedPayloadSnapshot(stagedRows,engine.id);
    const stagedManifest=stagedRows.length
      ?await digestEngineResultManifest(engine.id,stagedRows,retryRunContext,"staged-image-set"):null;
    const uploadReceipt=uploadSession?.snapshot()||null;
    const cursor={page:Number.isSafeInteger(details.page)?Math.max(1,Math.min(5,details.page)):1,
      pageUrl,nextUrl,documentId,mode:typeof details.mode==="string"?details.mode.slice(0,32):"",
      engineId:engine.id,collectionMode:typeof details.collectionMode==="string"?details.collectionMode.slice(0,32):(typeof details.mode==="string"?details.mode.slice(0,32):""),collectionComplete:details.collectionComplete===true,
      tabId:Number.isInteger(observedTab?.id)?observedTab.id:null,
      windowId:Number.isInteger(observedTab?.windowId)?observedTab.windowId:null,
      groupId:Number.isInteger(observedTab?.groupId)?observedTab.groupId:null};
    const tabIdentity={tabId:Number.isInteger(observedTab?.id)?observedTab.id:null,
      windowId:Number.isInteger(observedTab?.windowId)?observedTab.windowId:null,
      groupId:Number.isInteger(observedTab?.groupId)?observedTab.groupId:null,
      observedUrl:safeRetryUrl(observedTab?.url||"",8192),
      documentId,documentBound:documentConfirmed,urlMatchesPage:Boolean(pageUrl&&observedTab?.url===pageUrl),
      pending:!!observedTab?.pendingUrl,complete:observedTab?.status==="complete"};
    const uploadEvidenceConfirmed=retryUploadReceiptConfirmed(localImage,uploadReceipt);
    const recoveryProofEligible=retryCheckpointReadOnlyRecoveryEligible(phaseName,cursor,tabIdentity,uploadEvidenceConfirmed,committedImages,stagedImages,stagedPayload);
    const proofMaterial=JSON.stringify({version:2,phase:phaseName,taskId,taskCreatedAt:generation,engineId:engine.id,attemptId,
      tabId,tabIdentity,cursor,page:cursor.page,pageUrl:cursor.pageUrl,nextUrl:cursor.nextUrl,
      documentId:cursor.documentId,mode:cursor.mode,uploadReceipt,committedImages,stagedImages,
      stagedPayload,localImage,recoveryProofEligible,requiresUserAction:true,replaySafe:false});
    const proofBytes=new TextEncoder().encode(proofMaterial);
    const proofDigest=await crypto.subtle.digest("SHA-256",proofBytes);
    const checkpoint={version:2,phase:phaseName,taskId,taskCreatedAt:generation,engineId:engine.id,attemptId,
      tabId,tabIdentity,cursor,page:cursor.page,pageUrl,nextUrl,documentId,mode:cursor.mode,
      uploadReceipt,committedImages,stagedImages,stagedPayload,localImage,recoveryProofEligible,
      checkpointDigest:Array.from(new Uint8Array(proofDigest),value=>value.toString(16).padStart(2,"0")).join(""),
      updatedAt:Date.now(),requiresUserAction:true,replaySafe:false};
    statuses[engine.id]={...statuses[engine.id],...(details.statusPatch||{}),recoveryCheckpoint:checkpoint};
    const persisted=await writeRetry({...latest,engineStatuses:{...latest.engineStatuses,[engine.id]:statuses[engine.id]},running:true,updatedAt:Date.now()});
    assertRetryCheckpointReadback(persisted,taskId,generation,engine.id,checkpoint,stagedPayload);
    lastCheckpoint=checkpoint;
    if(lease&&typeof lease==="object")lease.retryEvidence={version:1,taskId,taskCreatedAt:generation,engineId:engine.id,attemptId,
      phase:phaseName,checkpointDigest:checkpoint.checkpointDigest,committedImages,stagedImages,
      ...(stagedManifest?{resultManifest:stagedManifest}:{}),
      tabId:checkpoint.tabIdentity?.tabId??null,documentId:checkpoint.documentId||""};
    return checkpoint;
   });
   if(typeof lease?.onRunCheckpoint==="function")await lease.onRunCheckpoint(lease.retryEvidence);
   return checkpoint;
  };
  // On worker restart the cache is empty; derive group membership only
  // from exact document receipts, not recycled persistent numeric tab IDs.
  const trustedTabs=await confirmedGalleryTabs(data);
  const oldTabId=trustedTabs?.[engine.id];
  const oldTabSnapshot=Number.isInteger(oldTabId)?await chrome.tabs.get(oldTabId).catch(()=>null):null;
  const statuses = {...(data.engineStatuses || {})};
  statuses[engine.id] = { ...statuses[engine.id], name: engine.name, status: "searching", stagedCount:0, count:(data.images||[]).filter(item=>item.engineId===engine.id).length };
  const registered=engine;
  engine = asLocalUploadEngine(engine, value);
  const localImage=shouldAutoUploadLocalImage(engine,value);
  // Gallery retry reuses the original input in memory, never a downloaded file.
  // A provider refusing synthetic input fails visibly; no silent disk fallback.
  let tab;
  const startedAt = Date.now();
  void recordBugTraceBatch([{taskId,engineId:engine.id,stage:"RETRY_STARTED",
    status:"searching",count:(data.images||[]).filter(item=>item.engineId===engine.id).length,
    searchStrategy:localImage?"retry-memory-upload":engine.mode==="assist"?"upload-serial":"adaptive-direct"}]);
  const rotationInfo=safeRotationMetrics(rotation);
  if(rotationInfo)void recordBugTraceBatch([{taskId,engineId:engine.id,stage:"ROTATION_PREPARED",status:"searching",metrics:rotationInfo}]);
  const sourceOverrides=current=>{const next={...current.engineSourceOverrides};if(rotationInfo&&localImage)next[engine.id]={dataUrl:value,rotationInfo};return next;};
  let originalGroupId,originalWindowId,committed=false,groupConfirmed=false,retainedRetryPage=false,retryEntryUrl="";
  const preserveRetryPage=engine.category==="reverse";
  const staged=new Map();let uploadSession=null,added=0,parsed=0,partialSaved=0,partialReason="",retryPageReceipt=null;
  try {
    await mutate(async()=>{
      const latest=await readGalleryTask(taskId);if(!sameTask(latest)||!lease.current())throw Error("SEARCH_TASK_CHANGED");
      statuses[engine.id].manualRecovery=true;
      await writeRetry({...latest,running:true,engineStatuses:{...latest.engineStatuses,[engine.id]:statuses[engine.id]},updatedAt:Date.now()});
    });
    await persistRetryCheckpoint("collector-create-pending",{page:1});
    await assertDispatchSnapshot([registered]);
    const webCheck=JingSouEngineCapabilities.preflight(engine,value);
    if(!webCheck.ok)throw Error(webCheck.code+": "+webCheck.message);
    const created=await withCollectorGroup(taskId,async()=>{
      const latest=await readGalleryTask(taskId);
      if(!sameTask(latest)||!lease.current())throw Error("SEARCH_TASK_CHANGED");
      const confirmed=await confirmedGalleryTabs(latest);
      const galleryWindowId=await resolveRetryGalleryWindow(taskId,sourceGalleryTabId);
      const fallbackWindowId=galleryWindowId;
      const recovered=await recoverCollectorGroup(taskId,confirmed,engine.id,fallbackWindowId,latest.engineTabs,latest);
      return createRetryCollectorTab(buildEngineUrl(engine,value),recovered,taskId,data.pageTitle||`镜搜 · ${engine.name} 重搜`);
    });
    tab = created.tab;
    originalGroupId=created.groupId;originalWindowId=created.windowId;
    if (!tab?.id||!Number.isInteger(originalGroupId)||!Number.isInteger(originalWindowId))
      throw new Error("TASK_GROUP_REBUILD_FAILED");
    lease.bind(tab.id);lease.retryTabId=tab.id;
    if(!await traceCollectorTab(tab.id,taskId,engine.id))throw Error("COLLECTOR_GROUP_UNAVAILABLE");
    const placed=await chrome.tabs.get(tab.id).catch(()=>null);
    if(placed?.groupId!==originalGroupId||placed.windowId!==originalWindowId)
      throw Error("ORIGINAL_TASK_GROUP_CHANGED");
    groupConfirmed=true;
    await waitForTabReady(tab.id, 25000);
    if(isKeywordSearchCategory(engine.category))await ensureKeywordResultRoute(tab.id,engine,value);
    let uploadStartUrl = (await chrome.tabs.get(tab.id).catch(() => ({ url: "" }))).url || "";
    retryEntryUrl=uploadStartUrl;
    await persistRetryCheckpoint(localImage?"upload-handoff-pending":"result-readiness-pending",{tabId:tab.id,page:1,pageUrl:uploadStartUrl});
    const isCurrent=async()=>{if(!lease.current()||!sameTask(await readGalleryTask(taskId)))return false;await assertDispatchSnapshot([registered]);return lease.current();};
    let uploadHandoff;
    if(localImage)uploadHandoff=await runGuardedUpload(tab.id,engine,uploadStartUrl,
      async (actualEntry,documentId,directSelector)=>{if(uploadStartUrl!==actualEntry)void recordBugTraceBatch([{taskId,engineId:engine.id,collectorTabId:tab?.id,stage:"UPLOAD_ENTRY_REBOUND",status:"searching",metrics:{entryRebound:1}}]);uploadStartUrl=actualEntry;retryEntryUrl=actualEntry;uploadSession=await createUploadResultSession(taskId,tab.id,engine,uploadStartUrl,isCurrent);
        return uploadSearchImage(tab.id,engine,value,taskId,isCurrent,false,actualEntry,documentId,directSelector);},isCurrent,lease.withUploadFocus||(fn=>fn()));
    uploadSession?.observe(uploadHandoff);
    if(localImage)await persistRetryCheckpoint("upload-handoff-returned",{tabId:tab.id,page:1,pageUrl:uploadStartUrl});
    const checked=await readinessWithYandexTrRetry(tab.id,engine,{local:localImage,trusted:false,uploadStartUrl,uploadHandoff,mode:"retry",session:uploadSession,onEvidence:(stage,metrics)=>void recordBugTraceBatch([{taskId,engineId:engine.id,collectorTabId:tab?.id,stage,status:"searching",metrics}])},{taskId,value,isCurrent,withFocus:lease.withUploadFocus||(fn=>fn())});
    uploadSession=checked.session;const readiness=checked.readiness;
    await persistRetryCheckpoint("result-readiness-confirmed",{tabId:tab.id,page:1,pageUrl:(await chrome.tabs.get(tab.id).catch(()=>({url:uploadStartUrl}))).url||uploadStartUrl});
    // Stage the new engine results separately. Do NOT overwrite the old engine
    // data until the new search really returned images and its task is current.
    const seen=new Set();
    if(readiness.first?.images?.length){
      if(uploadSession)await uploadSession.assertPublish();
      if(!await isCurrent())throw Error("TASK_CHANGED");
      for(const image of readiness.first.images){const key=JingSouSearchContinuation.identity(image);if(!key||seen.has(key))continue;seen.add(key);if(appendUnmergedResult(staged,image,engine.id,staged.size,retryRunContext))added++;}
      parsed+=readiness.first.images.length;
    }
    const result=await JingSouSearchContinuation.collect(tab.id,engine,JingSouUploadResultSession.wrap(createSearchPageAPI(isCurrent),uploadSession),{
      maxPages:5,
      onPage:async info=>{
        if(!await isCurrent())throw Error("TASK_CHANGED");
        if(uploadSession)await uploadSession.assertPublish();
        const observedPageUrl=safeRetryUrl(info.pageUrl||((await chrome.tabs.get(tab.id).catch(()=>({url:""}))).url||""),8192);
        parsed+=info.parsed;
        for(const image of info.newImages){
          const key=JingSouSearchContinuation.identity(image);
          if(!key||seen.has(key))continue;
          seen.add(key);
          if(appendUnmergedResult(staged,image,engine.id,staged.size,retryRunContext))added++;
        }
        if(info.updatedImages?.length)applyContinuationProvenance(staged,info.updatedImages,engine.id);
        const receipt=galleryPageReceipt(tab.id,info);if(receipt)retryPageReceipt=receipt;
        const checkpoint=await persistRetryCheckpoint(info.intermediate?"page-collecting":"page-committed",{
          tabId:tab.id,page:info.page,pageUrl:observedPageUrl,documentId:info.documentId,mode:info.mode,
          statusPatch:{status:"searching",page:info.page,maxPages:info.maxPages,batchMode:info.mode,
            count:(await readGalleryTask(taskId))?.images?.filter(image=>image.engineId===engine.id).length||0,
            stagedCount:seen.size,parsed}
        });
        void recordBugTraceBatch([{taskId,engineId:engine.id,collectorTabId:tab?.id,stage:"RETRY_BATCH_STAGED",
          status:"searching",page:info.page,count:added,durationMs:Date.now()-startedAt}]);
      },
      onNext:async info=>{
        await persistRetryCheckpoint("navigation-pending",{tabId:tab.id,page:info.page+1,pageUrl:info.url,nextUrl:info.nextUrl,documentId:info.documentId,mode:"next-link"});
      }
    });
    if(result.stoppedReason==="NO_NEXT_PAGE"&&retryPageReceipt&&staged.size){
      // Mint recovery proof only after the collector itself confirms a bounded
      // terminal page. Per-page callbacks run before pagination is probed.
      await persistRetryCheckpoint("page-committed",{tabId:tab.id,page:result.visitedPages,
        pageUrl:retryPageReceipt.url,documentId:retryPageReceipt.documentId,
        mode:"same-document-read-only",collectionMode:retryPageReceipt.mode,collectionComplete:true});
    }
    if(!await isCurrent())throw Error("TASK_CHANGED");
    if(["RESULT_CONTEXT_CHANGED","PAGE_URL_UNAVAILABLE","PAGE_URL_INVALID","USER_STOPPED"].includes(result.stoppedReason))throw Error("RESULT_CONTEXT_CHANGED");
    if(!staged.size)throw Error("RETRY_NO_NEW_RESULTS_OLD_ENGINE_PRESERVED");
    if(retryPageReceipt)await bindSearchPage(tab.id,retryPageReceipt.url,retryPageReceipt.documentId);
    statuses[engine.id] = { ...statuses[engine.id],name: engine.name,manualRecovery:true,recoveryCheckpoint:null,...(retryPageReceipt?{resultPageReceipt:retryPageReceipt}:{}),
      status:JingSouSearchContinuation.isPartialStop(result.stoppedReason)?"partial":"done",
      count: seen.size,
      page:result.visitedPages,maxPages:5,paginationStop:result.stoppedReason,added,uploadResultEvidence:uploadSession?.snapshot() };
    const latest=await mutate(async()=>{
      const current=await readGalleryTask(taskId);
      if(!sameTask(current)||!lease.current())throw Error("SEARCH_TASK_CHANGED");
      if(uploadSession)await uploadSession.assertPublish();
      if(retryPageReceipt)await bindSearchPage(tab.id,retryPageReceipt.url,retryPageReceipt.documentId);
      const placed=await chrome.tabs.get(tab.id).catch(()=>null);
      if(placed?.pendingUrl||placed?.status&&placed.status!=="complete"||retryPageReceipt&&placed?.url!==retryPageReceipt.url)throw Error("RESULT_CONTEXT_CHANGED");
      if(!placed||placed.groupId!==originalGroupId||placed.windowId!==originalWindowId||
         Object.entries(current.engineTabs||{}).some(([id,t])=>id!==engine.id&&t===tab.id))throw Error("ORIGINAL_TASK_GROUP_CHANGED");
      if(statuses[engine.id].status==="partial"&&(current.images||[]).some(image=>image.engineId===engine.id))
        throw Error("RETRY_PARTIAL_OLD_ENGINE_PRESERVED: 续采未完整成功，保留旧引擎结果");
      if(!lease.current())throw Error("SEARCH_TASK_CHANGED");
      const states={...current.engineStatuses,[engine.id]:statuses[engine.id]};
      await writeRetry({...current,engineSourceOverrides:sourceOverrides(current),images:[...(current.images||[]).filter(image=>image.engineId!==engine.id),...staged.values()],
        running:stillRunning(current,states),engineTabs:{...current.engineTabs,[engine.id]:tab.id},engineStatuses:states,updatedAt:Date.now()});
      committed=true;return current;
    });
    // Replacement is committed: only now close this engine's previous page.
    // Never close another engine or a tab which was subsequently reassigned.
    if(Number.isInteger(oldTabId)&&oldTabId!==tab.id){
      const oldTab=await chrome.tabs.get(oldTabId).catch(()=>null);
      if(oldTab && oldTabSnapshot && originalGroupId!==undefined && oldTab.groupId===originalGroupId && oldTab.url===oldTabSnapshot.url && oldTab.windowId===oldTabSnapshot.windowId && !Object.entries(latest.engineTabs||{}).some(([id,t])=>id!==engine.id&&t===oldTabId)&&await confirmedGalleryTab(data,engine.id,[oldTab])===oldTabId)
        {traceCollectorClose(oldTabId);await chrome.tabs.remove(oldTabId).catch(()=>{});}
    }
    void recordBugTraceBatch([{taskId,engineId:engine.id,collectorTabId:tab?.id,stage:"RETRY_REPLACED",
      status:statuses[engine.id].status,page:result.visitedPages,count:added,errorCode:statuses[engine.id].status==="partial"?result.stoppedReason:"",durationMs:Date.now()-startedAt}]);
    await recordEngineDiagnostic({ taskId, engineId: engine.id, collectorTabId:tab?.id, engineName: engine.name, stage: "RETRY", status: statuses[engine.id].status==="partial"?"partial":"success", diagnosis:statuses[engine.id].status==="partial"?result.stoppedReason:"OK", durationMs: Date.now() - startedAt, count: added,
      metrics:{parsed,merged:added,totalPages:result.visitedPages,totalSearchMs:Date.now()-startedAt},
      healthStatus:statuses[engine.id].status==="partial"?"partial":"success",
      healthDiagnosis:statuses[engine.id].status==="partial"?result.stoppedReason:undefined });
    return { count: added, total:seen.size, evidence:lease?.retryEvidence||lastCheckpoint&&{version:1,taskId,taskCreatedAt:generation,engineId:engine.id,attemptId,phase:lastCheckpoint.phase,checkpointDigest:lastCheckpoint.checkpointDigest,committedImages:lastCheckpoint.committedImages,stagedImages:lastCheckpoint.stagedImages,tabId:lastCheckpoint.tabIdentity?.tabId??null,documentId:lastCheckpoint.documentId||""}||null };
  } catch (error) {
    const latest=await mutate(async()=>{
    const latest=await readGalleryTask(taskId);
    if(!committed&&sameTask(latest)&&lease.current()){
      const count=(latest.images||[]).filter(image=>image.engineId===engine.id).length;
      let removalConfirmed=false;
      const retained=preserveRetryPage&&Number.isInteger(tab?.id)?await chrome.tabs.get(tab.id).catch(err=>{
        removalConfirmed=/No tab with id|Tab not found|Invalid tab ID/i.test(String(err?.message||err));return null;
      }):null;
      retainedRetryPage=retained?.id===tab?.id&&Number.isInteger(retained?.id);
      // A removed page cannot be re-read. Only save already validated batches,
      // never replace existing images on partial failure or bind a removed tab.
      const failure=String(error?.message||error||"");
      const verifiedRemoval=Number.isInteger(tab?.id)&&removalConfirmed&&!retainedRetryPage&&
        /SEARCH_TAB_REMOVED|RESULT_CONTEXT_CHANGED|PAGE_URL_UNAVAILABLE/.test(failure);
      const evidence=uploadSession?.snapshot();
      const verifiedContextChange=retainedRetryPage&&/RESULT_CONTEXT_CHANGED/.test(failure)&&originalGroupId!==undefined&&retained.groupId===originalGroupId&&retained.windowId===originalWindowId&&lease.current();
      if((verifiedRemoval||verifiedContextChange)&&groupConfirmed&&localImage&&count===0&&staged.size>0&&
         evidence?.writeAttemptEvidence===true&&evidence?.resultEvidenceConfirmed===true&&
         !Object.entries(latest.engineTabs||{}).some(([id,t])=>id!==engine.id&&t===tab.id)){
        const nextTabs={...latest.engineTabs};if(nextTabs[engine.id]===tab.id)delete nextTabs[engine.id];
        const partial={...statuses[engine.id],name:engine.name,status:"partial",count:staged.size,
          diagnosis:verifiedRemoval?"SEARCH_TAB_REMOVED":"RESULT_CONTEXT_CHANGED",partialResultsPreserved:true,uploadResultEvidence:evidence};
        const states={...latest.engineStatuses,[engine.id]:partial};
        await writeRetry({...latest,engineSourceOverrides:sourceOverrides(latest),images:[...(latest.images||[]),...staged.values()],engineTabs:nextTabs,
          engineStatuses:states,running:stillRunning(latest,states),updatedAt:Date.now()});
        partialSaved=staged.size;partialReason=partial.diagnosis;return latest;
      }
      // Keep old image records and their binding if they exist. For a failed
      // engine with zero results, remember its new page for manual recovery,
      // only if the original group, lease and ownership are still confirmed.
      const samePage=Boolean(retained?.url&&(retained.url===retryEntryUrl||retained.url===tab?.url));
      const bindRetained=retainedRetryPage&&samePage&&!retained.pendingUrl&&(!retained.status||retained.status==="complete")&&groupConfirmed&&originalGroupId!==undefined&&
        retained.groupId===originalGroupId&&retained.windowId===tab.windowId&&lease.current()&&
        !Object.entries(latest.engineTabs||{}).some(([id,t])=>id!==engine.id&&t===retained.id)&&count===0;
      statuses[engine.id] = { ...statuses[engine.id],name: engine.name,status: "failed",stagedCount:0,
        recoveryCheckpoint:statuses[engine.id]?.recoveryCheckpoint||{version:1,phase:"recovery-state-unknown",taskId,taskCreatedAt:generation,engineId:engine.id,tabId:Number.isInteger(tab?.id)?tab.id:null,page:1,pageUrl:"",nextUrl:"",documentId:"",mode:"",updatedAt:Date.now(),requiresUserAction:true,replaySafe:false},
        error: error.message || "重试失败",
        ...(error?.readbackPart ? {retryCheckpointReadbackPart:error.readbackPart} : {}),
        diagnosis:JingSouUploadConfirmation.classify(error),partialResultsPreserved:true,retryPageRetained:retainedRetryPage };
      await writeRetry({
        ...latest,running:stillRunning(latest,{...latest.engineStatuses,[engine.id]:statuses[engine.id]}),
        engineTabs:bindRetained?{...latest.engineTabs,[engine.id]:retained.id}:latest.engineTabs,
        engineStatuses:{...latest.engineStatuses,[engine.id]:{...statuses[engine.id],count}},
        // Staged results never touched the gallery, so preserve current images verbatim.
        updatedAt:Date.now() });
    }
    return latest;
    });
    if(partialSaved){
      await recordBugTraceBatch([{taskId,engineId:engine.id,collectorTabId:tab?.id,stage:"RETRY_PARTIAL_SAVED",status:"partial",count:partialSaved,errorCode:partialReason,durationMs:Date.now()-startedAt}]);
      return {count:partialSaved,total:partialSaved,partial:true};
    }
    if(committed)return {count:(latest?.images||[]).filter(image=>image.engineId===engine.id).length,diagnosticWarning:"POST_COMMIT_DIAGNOSTIC_FAILED"};
    const failureText=String(error?.message||error||"");
    const specificCode=JingSouUploadConfirmation.classify(error);
    const diagnosticCode=specificCode!=="UNKNOWN"?specificCode:/UPLOAD_NOT_CONFIRMED|YANDEX_FIRST_RESULTS_TIMEOUT|FILE_INPUT_SET/.test(failureText)
      ?"UPLOAD_NOT_CONFIRMED":/UPLOAD_FAILED|UPLOAD_CONTROL_NOT_FOUND|UPLOAD_INPUT_EMPTY/.test(failureText)
      ?"UPLOAD_FAILED":/RESULT_PARSE_EMPTY|RETRY_NO_NEW_RESULTS/.test(failureText)
      ?"RESULT_PARSE_EMPTY":/RESULT_CONTEXT_CHANGED/.test(failureText)
      ?"RESULT_CONTEXT_CHANGED":/SEARCH_TAB_/.test(failureText)
      ?"SEARCH_TAB_REMOVED":"RETRY_FAILED";
    void recordBugTraceBatch([{taskId,engineId:engine.id,collectorTabId:tab?.id,stage:"RETRY_ROLLED_BACK",
      status:"failed",count:(data.images||[]).filter(item=>item.engineId===engine.id).length,
      durationMs:Date.now()-startedAt,errorCode:diagnosticCode,
      ...(error?.readbackPart ? {metrics:{retryCheckpointReadbackPart:error.readbackPart}} : {}),
      searchStrategy:localImage?"retry-memory-upload":engine.mode==="assist"?"upload-serial":"adaptive-direct"}]);
    await recordEngineDiagnostic({ taskId, engineId: engine.id, collectorTabId:tab?.id, engineName: engine.name, stage: "RETRY", status: "failed", durationMs: Date.now() - startedAt, diagnosis: diagnosticCode, searchStrategy:localImage?"retry-memory-upload":engine.mode==="assist"?"upload-serial":"adaptive-direct", error: error.message });
    if(retainedRetryPage)throw Error((error.message||"重试失败")+"；重搜网页已保留，可在浏览器中手动处理后续采");
    throw error;
  } finally {
    // Reverse-search pages are user-visible recovery surfaces, not disposable
    // workers. Never close a failed retry page, even if its task changed.
    // Keep legacy keyword retry cleanup unchanged.
    if(tab?.id&&!preserveRetryPage){
      const current=await readGalleryTask(taskId).catch(()=>null);
      const claimed=Object.values(current?.engineTabs||{}).includes(tab.id);
      const live=await chrome.tabs.get(tab.id).catch(()=>null);
      if(!claimed&&live?.groupId===originalGroupId&&live.windowId===originalWindowId){
        traceCollectorClose(tab.id);await chrome.tabs.remove(tab.id).catch(()=>{});
      }
    }
    // Shared group stays available while another engine is still using it.
    // Initial search and subsequent retries share the same group identity.
    const groupId=collectorGroups.get(taskId);
    const finalTask=await readGalleryTask(taskId).catch(()=>null);
    if(!finalTask?.running){
      if(groupId!==undefined&&!preserveRetryPage)await chrome.tabGroups.update(groupId,{collapsed:true}).catch(()=>{});
      collectorGroups.delete(taskId);collectorWindows.delete(taskId);
    }
    // This retry path creates no temporary download.
  }
}

// Explicit snapshot of a committed batch row. A fresh gallery ID prevents
// ordinary gallery actions from overwriting the authoritative batch checkpoint.
async function openBatchItemGallery(message,sender){
  let u;try{u=new URL(sender?.url||"");}catch{throw Error("批量图集调用来源无效");}
  const base=new URL(chrome.runtime.getURL("batch.html"));
  if(sender?.id!==chrome.runtime.id||u.protocol!==base.protocol||u.host!==base.host||u.pathname!==base.pathname||u.searchParams.get("task")!==message.taskId)throw Error("批量图集调用来源无效");
  const task=await JingsouTaskDB.get(message.taskId);
  const row=task?.results?.[message.index];
  const imageTask=task?.kind==="image",keywordTask=task?.kind==="keyword";
  if(!task||task.taskId!==message.taskId||task.createdAt!==message.createdAt||!Number.isSafeInteger(message.index)||row?.index!==message.index||!(imageTask&&/^data:image\//.test(row.sourceImage||"")||keywordTask&&typeof row.sourceImage==="string"&&row.sourceImage.trim()&&row.sourceImage===row.fileName))throw Error("批量图集身份无效");
  const taskId=crypto.randomUUID(),createdAt=Date.now();
  const snapshot={taskId,createdAt,updatedAt:createdAt,pageTitle:task.title+" · "+row.fileName+" · 当前快照",pageUrl:"",engineCategory:"reverse",searchValue:row.sourceImage,sourceImage:row.sourceImage,rotationInfo:row.rotationInfo||null,images:structuredClone(row.images||[]),engineStatuses:structuredClone(row.engineStatuses||{}),running:false,initialSearchRunning:false};
  if(keywordTask){snapshot.engineCategory="keyword";snapshot.sourceImage="";snapshot.rotationInfo=null;}
  for(const st of Object.values(snapshot.engineStatuses))if(["pending","searching","continuing"].includes(st.status))st.status="interrupted";
  await publishLegacyGallery(snapshot);
  return {taskId,count:snapshot.images.length};
}

async function batchSearch(engines, items, groupTitle = "批量搜图") {
 await recoveryStartup;
  engines=await filterNewSearchEngines(engines);
  if(engines.some(isCustomReverseEngine))throw Error("自定义识图暂不支持批量文件交接");
  if (!engines?.length) throw new Error("没有选择搜索网站");
  if(!Array.isArray(items)||!items.length||items.length>30)throw Error("批量图片必须为1至30张");
  const queue=items;
  if(queue.some(item=>!item||typeof item.dataUrl!=="string"||!/^data:image\/(?:png|jpeg|webp|gif|bmp);base64,/i.test(item.dataUrl)||item.dataUrl.length>Math.ceil(5*1024*1024/3)*4+128))throw Error("批量图片上传副本无效或超过5 MiB");
  const taskId = crypto.randomUUID();
  const task = { taskId, batchHistoryVersion:1, kind: "image", title: groupTitle, status: "running", current: 0, total: queue.length, engines, createdAt: Date.now(), updatedAt: Date.now(), results: queue.map((item, index) => ({ index, fileName: item.fileName || `图片-${index + 1}.png`, sourceImage: item.dataUrl, rotationInfo:safeRotationMetrics(item.rotationInfo), status: "pending", images: [], engineStatuses: {} })) };
  await saveBatchTask(task);
  const saved=await JingsouTaskDB.get(taskId);
  if(!saved||saved.taskId!==taskId||saved.createdAt!==task.createdAt||saved.kind!=="image"||saved.batchHistoryVersion!==1||saved.status!=="running"||saved.total!==task.total||
     !Array.isArray(saved.results)||saved.results.length!==task.results.length||saved.results.some((row,i)=>row.index!==i||row.fileName!==task.results[i].fileName||row.sourceImage!==task.results[i].sourceImage)||
     JSON.stringify(saved.engines)!==JSON.stringify(task.engines))throw Error("BATCH_REFERENCE_WRITE_NOT_CONFIRMED");
  let historyPending=true;
  try{
    await saveSearchHistory(taskId,engines,queue[0]?.dataUrl||"","image",{batch:true,itemCount:queue.length,batchCreatedAt:task.createdAt});
    historyPending=false;
    const tab=await chrome.tabs.create({ url: `${chrome.runtime.getURL("batch.html")}?task=${encodeURIComponent(taskId)}`, active: true });
    if(!Number.isInteger(tab?.id))throw Error("BATCH_GALLERY_OPEN_NOT_CONFIRMED");
  }catch(error){
    await mutateBatchTask(taskId,current=>{if(current.createdAt!==task.createdAt||current.status!=="running")return false;current.status="paused";current.pauseReason=historyPending?"批量历史写入未确认，请从任务中心手动恢复":"批量图集未打开，请从任务中心手动恢复";});
    throw error;
  }
  // Opening the task page closes a popup; acknowledge durable creation now.
  // Processing continues via the existing batch runner/keepalive/recovery.
  processBatchTask(taskId).catch(console.error);
  return { taskId, images:queue.length, opened:true, running:true };
}

async function batchKeywordSearch(engines, keywords, groupTitle = "批量关键词找图") {
 await recoveryStartup;
  engines=await filterNewSearchEngines(engines);
  if (!engines?.length) throw new Error("没有选择搜索网站");
  const queue = (keywords || []).map((item) => String(item).trim()).filter(Boolean).slice(0, 50);
  if (!queue.length) throw new Error("没有有效关键词");
  const taskId = crypto.randomUUID();
  const task = { taskId, batchHistoryVersion:1, kind: "keyword", title: groupTitle, status: "running", current: 0, total: queue.length, engines, createdAt: Date.now(), updatedAt: Date.now(), results: queue.map((keyword, index) => ({ index, fileName: keyword, sourceImage: keyword, status: "pending", images: [], engineStatuses: {} })) };
  await saveBatchTask(task);
  const saved=await JingsouTaskDB.get(taskId);
  if(!saved||saved.taskId!==taskId||saved.createdAt!==task.createdAt||saved.kind!=="keyword"||saved.batchHistoryVersion!==1||saved.status!=="running"||saved.total!==task.total||
     !Array.isArray(saved.results)||saved.results.length!==task.results.length||saved.results.some((row,i)=>row.index!==i||row.fileName!==task.results[i].fileName||row.sourceImage!==task.results[i].sourceImage)||
     JSON.stringify(saved.engines)!==JSON.stringify(task.engines))throw Error("BATCH_KEYWORD_WRITE_NOT_CONFIRMED");
  let historyPending=true;
  try{
    await saveSearchHistory(taskId,engines,queue.join("；"),"keyword",{batch:true,itemCount:queue.length,batchCreatedAt:task.createdAt});
    historyPending=false;
    const tab=await chrome.tabs.create({ url: `${chrome.runtime.getURL("batch.html")}?task=${encodeURIComponent(taskId)}`, active: true });
    if(!Number.isInteger(tab?.id))throw Error("BATCH_GALLERY_OPEN_NOT_CONFIRMED");
  }catch(error){
    await mutateBatchTask(taskId,current=>{if(current.createdAt!==task.createdAt||current.status!=="running")return false;current.status="paused";current.pauseReason=historyPending?"批量历史写入未确认，请从任务中心手动恢复":"批量图集未打开，请从任务中心手动恢复";});
    throw error;
  }
  processBatchTask(taskId).catch(console.error);
  return { taskId, keywords: queue.length, opened:true, running:true };
}

// Serialize each read/modify/write against controls, without holding the data
// lock during network access. All batch writers in the worker use this path.
function withBatchState(taskId,action){
 const locks=globalThis.navigator?.locks;
 if(!locks?.request)throw Error("无法确认批量任务状态保护");
 return locks.request("jingsou:batch-state:"+taskId,action);
}
function isBatchTaskGeneration(value){
 return typeof value==="number"&&Number.isSafeInteger(value)&&value>0;
}
async function mutateBatchTask(taskId,change){
 return withBatchState(taskId,async()=>{
  const task=await JingsouTaskDB.get(taskId);if(!task)return null;
  if(!isBatchTaskGeneration(task.createdAt))throw Error("BATCH_TASK_GENERATION_INVALID");
  if(change(task)===false)return task;
  task.updatedAt=Date.now();await saveBatchTask(task);return task;
 });
}
// Retain partial checkpoint cards across an explicitly resumed input. Match
// exact engine/URL/source tuples only; preserve independent cards within a run.
function mergeResumedBatchImages(prior,fresh){
 const result=[...prior],counts=new Map(),ids=new Set(prior.map(x=>x.resultId).filter(Boolean));
 const key=x=>JSON.stringify([x.engineId||"",x.url||"",x.originalUrl||"",x.sourcePage||""]);
 const contexts=rows=>{const seen=new Map();for(const row of rows)for(const context of Array.isArray(row?.engineRunContexts)?row.engineRunContexts:[]){if(context&&typeof context==="object")seen.set(JSON.stringify(context),context);}return [...seen.values()];};
 for(const [i,x] of prior.entries()){const k=key(x);if(!counts.has(k))counts.set(k,[]);counts.get(k).push(i);}
 const consumed=new Map();
 for(const x of fresh){const k=key(x),indices=counts.get(k)||[],offset=consumed.get(k)||0;if(offset<indices.length){const i=indices[offset],merged=JingSouSearchContinuation.joinProvenance(result[i],x),runContexts=contexts([result[i],x]);result[i]={...merged,...(runContexts.length?{engineRunContexts:runContexts}:{})};consumed.set(k,offset+1);continue;}
  let next=x;if(x.resultId&&ids.has(x.resultId))next={...x,resultId:x.resultId+":resume:"+crypto.randomUUID()};
  if(next.resultId)ids.add(next.resultId);result.push(next);
 }
 return result;
}
function batchEngineDefinition(engine){return JSON.stringify(engine);}
function commitBatchPageReceipts(row,allEngines,statuses,{taskId,generation,index,attempt}){
 const prior=Array.isArray(row.pageCheckpoints)?row.pageCheckpoints:[];
 const map=new Map(prior.filter(x=>x&&x.taskId===taskId&&x.generation===generation&&x.index===index&&allEngines.some(e=>e.id===x.engineId&&batchEngineDefinition(e)===x.definition)).map(x=>[x.engineId,x]));
 for(const engine of allEngines){
  const st=statuses[engine.id];if(!st||!["completedPage","completedPageTab","completedPageDocument","completedPageMode","completedPageUrl"].some(k=>Object.hasOwn(st,k)))continue;
  if(!Number.isSafeInteger(st.completedPage)||st.completedPage<1||st.completedPage>5||!Number.isInteger(st.completedPageTab)||st.completedPageTab<0||typeof st.completedPageDocument!=="string"||!st.completedPageDocument||st.completedPageDocument.length>180||!["first","next-link","load-more","infinite-scroll"].includes(st.completedPageMode))throw Error("批量分页凭证无效");
  const previous=map.get(engine.id);
  const page=st.completedPage,tab=st.completedPageTab,doc=st.completedPageDocument,mode=st.completedPageMode;
  const url=st.completedPageUrl;
  if(Object.hasOwn(st,"completedPageUrl")){
   let parsed;try{parsed=new URL(url);}catch{throw Error("批量分页地址无效");}
   if(typeof url!=="string"||url.length>8192||!["http:","https:"].includes(parsed.protocol)||parsed.username||parsed.password)throw Error("批量分页地址无效");
  }
  if(previous?.url!==undefined&&!url)throw Error("批量分页地址凭证缺失");
  if(previous?.attempt===attempt&&previous.url!==undefined){
   if(page===previous.page||mode!=="next-link"){
    if(url!==previous.url)throw Error("批量分页地址变化");
   }else{
    const a=new URL(previous.url),b=new URL(url);
    if(previous.nextUrl&&url!==previous.nextUrl||a.origin!==b.origin||a.pathname!==b.pathname||!JingSouSearchContinuation.paginationContext(a,b))throw Error("批量分页搜索身份变化");
   }
  }
  // Within one attempt, dynamic expansion is document-local. Across attempts,
  // require page one, an observed next link, or a verified replay prefix.
  if(previous?.attempt!==attempt){
   const replayed=st.completedPageReplayed===true&&previous?.page===page&&previous.url===url&&previous.mode===mode&&Array.isArray(previous.replayProofs)&&previous.replayProofs.length===page&&JingSouSearchContinuation.validReplayProofs(previous.replayProofs,url)&&JSON.stringify(previous.replayProofs[page-1])===JSON.stringify(st.completedPageReplayProof);
   if(st.completedPageReplayed===true&&!replayed)throw Error("动态恢复凭证不匹配");
   if((page!==1||mode!=="first")&&!replayed&&(!previous?.nextUrl||page!==previous.page+1||mode!=="next-link"||url!==previous.nextUrl))throw Error("批量分页凭证缺少起点");
  }else if(tab!==previous.tabId||page<previous.page||page>previous.page+1||
    page===previous.page&&(doc!==previous.documentId||mode!==previous.mode)||
    page>previous.page&&(mode==="first"||(mode==="next-link"?doc===previous.documentId:doc!==previous.documentId)))throw Error("批量分页凭证倒退或身份变化");
  let nextUrl=previous?.attempt===attempt&&previous.page===page?previous.nextUrl:undefined;
  if(Object.hasOwn(st,"completedPageNextUrl")){
   if(!isKeywordSearchCategory(engine.category)||!url||typeof st.completedPageNextUrl!=="string"||JingSouSearchContinuation.nextPage(url,[{href:st.completedPageNextUrl,next:true}])!==st.completedPageNextUrl||page>=5)throw Error("批量下一页凭证无效");
   if(nextUrl&&nextUrl!==st.completedPageNextUrl)throw Error("批量下一页凭证变化");
   nextUrl=st.completedPageNextUrl;
  }
  let proofs=[];
  if(st.completedPageReplayProof!==undefined){
   const proof=st.completedPageReplayProof;
   const prefix=(previous?.attempt===attempt||st.completedPageReplayed===true)&&Array.isArray(previous?.replayProofs)?previous.replayProofs.slice(0,page-1):[];
   const candidate=[...prefix,proof];
   const eligible=isKeywordSearchCategory(engine.category)||engine.category==="reverse"&&st.uploadResultEvidence?.resultEvidenceConfirmed===true&&st.uploadResultEvidence?.writeAttemptEvidence===true&&st.uploadResultEvidence?.baselineCount===0&&/^[a-f0-9]{64}$/.test(st.uploadSourceDigest||"")&&Boolean(JingSouResultReadiness.uploadResumeIdentity(engine.id,url));
   if(!eligible||proof?.page!==page||proof.mode!==mode||proof.url!==url||typeof proof.digest!=="string"||!/^[a-f0-9]{64}$/.test(proof.digest))throw Error("动态分页凭证无效");
   if(candidate.length===page){if(!JingSouSearchContinuation.validReplayProofs(candidate,url))throw Error("动态分页凭证无效");proofs=candidate;}
   // Mixed explicit-link/dynamic sessions do not have a replayable prefix.
   if(previous?.attempt===attempt&&previous.page===page&&previous.replayProofs?.length&&JSON.stringify(previous.replayProofs)!==JSON.stringify(proofs))throw Error("动态分页凭证变化");
  }else if(previous?.attempt===attempt&&previous.page===page&&previous.replayProofs?.length)throw Error("动态分页凭证缺失");
  map.set(engine.id,{taskId,generation,index,attempt,engineId:engine.id,definition:batchEngineDefinition(engine),tabId:st.completedPageTab,documentId:st.completedPageDocument,page:st.completedPage,mode:st.completedPageMode,...(url!==undefined?{url}:{}),...(nextUrl?{nextUrl}:{}),...(proofs.length?{replayProofs:proofs}:{})});
 }
 if(map.size||row.pageCheckpoints!==undefined)row.pageCheckpoints=[...map.values()];
}
function readBatchEngineCheckpoint(item,engines){
 const ids=new Set();for(const e of engines){if(!e||typeof e.id!=="string"||ids.has(e.id))throw Error("引擎身份无效");ids.add(e.id);}
 if(item.engineCheckpoints===undefined)return new Map();
 if(!Array.isArray(item.engineCheckpoints)||item.engineCheckpoints.length>engines.length)throw Error("断点无效");
 const result=new Map();for(const row of item.engineCheckpoints){const engine=engines.find(e=>e.id===row?.id);if(!engine||result.has(row.id)||row.definition!==batchEngineDefinition(engine)||item.engineStatuses?.[row.id]?.status!=="done")throw Error("断点与当前引擎定义不一致");result.set(row.id,row.definition);}return result;
}
function batchResumeLinks(item,engines,{taskId,generation,index}){
 const result=new Map();
 for(const e of engines){
  const textEngine=isKeywordSearchCategory(e.category);
  const imageEngine=e.category==="reverse"&&/^data:image\//i.test(String(item.sourceImage||""));
  if(!textEngine&&!imageEngine)continue;
  const matches=(Array.isArray(item.pageCheckpoints)?item.pageCheckpoints:[]).filter(r=>r?.engineId===e.id&&r.taskId===taskId&&r.generation===generation&&r.index===index&&r.definition===batchEngineDefinition(e));
  if(matches.length!==1)continue;
  const r=matches[0];if(!Number.isInteger(r.page)||r.page<1||r.page>JingSouSearchContinuation.MAX_PAGES)continue;
  if(imageEngine){
   const st=item.engineStatuses?.[e.id],evidence=st?.uploadResultEvidence;
   const identity=JingSouResultReadiness.uploadResumeIdentity(e.id,r.url);
   if(!r.nextUrl&&identity&&evidence?.resultEvidenceConfirmed===true&&evidence.writeAttemptEvidence===true&&evidence.handoffMayHaveOccurred===true&&evidence.baselineCount===0&&/^[a-f0-9]{64}$/.test(st.uploadSourceDigest||"")&&Array.isArray(r.replayProofs)&&r.replayProofs.length===r.page&&JingSouSearchContinuation.validReplayProofs(r.replayProofs,r.url))result.set(e.id,{kind:"upload-result",page:r.page,url:r.url,proofs:r.replayProofs,identity,evidence,sourceDigest:st.uploadSourceDigest});
   continue;
  }
  if(!r.nextUrl){
   if((item.engineStatuses?.[e.id]?.dynamicIntent===true||["load-more","infinite-scroll"].includes(r.mode))&&Array.isArray(r.replayProofs)&&r.replayProofs.length===r.page&&JingSouSearchContinuation.validReplayProofs(r.replayProofs,r.url)&&JingSouKeywordRouteGuard.check(e,r.url,item.sourceImage).valid)result.set(e.id,{kind:"dynamic",page:r.page,url:r.url,proofs:r.replayProofs});
   continue;
  }
  if(r.page>=JingSouSearchContinuation.MAX_PAGES||JingSouSearchContinuation.nextPage(r.url,[{href:r.nextUrl,next:true}])!==r.nextUrl)continue;
  if(!JingSouKeywordRouteGuard.check(e,r.url,item.sourceImage).valid||!JingSouKeywordRouteGuard.check(e,r.nextUrl,item.sourceImage).valid)continue;
  result.set(e.id,{page:r.page+1,previousUrl:r.url,url:r.nextUrl});
 }
 return result;
}
// A previous external handoff or dynamic click is not a replayable page URL.
// Keep its evidence until the user explicitly chooses "重新搜索此图/词".
function batchRecoveryBlocks(item,engines,links){
 const blocked=new Map();
 for(const engine of engines){
  const st=item.engineStatuses?.[engine.id];
  const receipts=(Array.isArray(item.pageCheckpoints)?item.pageCheckpoints:[]).filter(r=>r?.engineId===engine.id);
  if(engine.category==="reverse"&&/^data:image\//i.test(String(item.sourceImage||""))&&
     links.get(engine.id)?.kind!=="upload-result"&&(st?.uploadIntent===true||st?.uploadResultEvidence?.handoffMayHaveOccurred===true||receipts.length||["searching","partial","failed"].includes(st?.status))){
   blocked.set(engine.id,"UPLOAD_SESSION_RECOVERY_UNVERIFIED");continue;
  }
  if(!links.has(engine.id)&&(st?.dynamicIntent===true||receipts.some(r=>["load-more","infinite-scroll"].includes(r.mode))))blocked.set(engine.id,"DYNAMIC_RECOVERY_UNVERIFIED");
 }
 return blocked;
}
async function processBatchTask(taskId) {
 if(activeBatchTasks.has(taskId))return;
 activeBatchTasks.add(taskId);
 try{
  let generation=null;
  for(;;){
   const task=await JingsouTaskDB.get(taskId);
   if(!task||task.status!=="running")return;
   if(!isBatchTaskGeneration(task.createdAt))throw Error("BATCH_TASK_GENERATION_INVALID");
   if(generation===null)generation=task.createdAt;
   if(task.createdAt!==generation)return;
   const index=task.results.findIndex(x=>x.status!=="done");
   if(index<0){await mutateBatchTask(taskId,t=>{if(t.createdAt!==generation||t.status!=="running"||t.results.some(x=>x.status!=="done"))return false;t.status="done";delete t.pauseReason;});return;}
   const attempt=crypto.randomUUID();
   try{
    if(task.results[index].status!=="pending"||task.results[index].attempt)throw Error("未确认的旧尝试，请暂停后人工恢复");
    // Reserve ownership before admission. A queue rejection must be able to
    // pause its own input, but must never clear another worker's reservation.
    const reserved=await mutateBatchTask(taskId,t=>{
     const row=t.results[index];if(t.createdAt!==task.createdAt||t.status!=="running"||row?.status!=="pending"||row.attempt)return false;
     row.attempt=attempt;t.current=index+1;delete t.pauseReason;
    });
    if(reserved?.createdAt!==task.createdAt||reserved?.status!=="running"||reserved.results[index]?.attempt!==attempt||reserved.results[index]?.status!=="pending")throw Error("TASK_CHANGED");
    // Admission happens per input item, so a large batch does not monopolize
    // a slot and cannot bypass already waiting gallery jobs.
    await admitSearchNetwork("batch:"+taskId,async()=>{
     const started=await mutateBatchTask(taskId,t=>{
      const row=t.results[index];if(t.createdAt!==task.createdAt||t.status!=="running"||row?.status!=="pending"||row.attempt!==attempt)return false;
      row.status="searching";delete t.pauseReason;
     });
     if(started?.createdAt!==task.createdAt||started?.status!=="running"||started.results[index]?.attempt!==attempt||started.results[index]?.status!=="searching")throw Error("TASK_CHANGED");
     const item=started.results[index],allEngines=item.retryEngineSnapshot||started.engines||[],priorImages=item.images||[];
     const checkpoint=readBatchEngineCheckpoint(item,allEngines),pending=allEngines.filter(e=>!checkpoint.has(e.id));
     const links=batchResumeLinks(item,pending,{taskId,generation:task.createdAt,index});
     const blocked=batchRecoveryBlocks(item,pending,links),engines=pending.filter(e=>!blocked.has(e.id));
     if(engines.length)await assertDispatchSnapshot(engines);
     const completed=Object.fromEntries([...checkpoint.keys(),...blocked.keys()].map(id=>[id,item.engineStatuses?.[id]||{status:"partial"}]));
     function commitProgress(row,statuses,images){commitBatchPageReceipts(row,allEngines,statuses,{taskId,generation:task.createdAt,index,attempt});row.engineStatuses={...completed,...structuredClone(statuses)};row.images=mergeResumedBatchImages(priorImages,images);row.engineCheckpoints=allEngines.filter(e=>row.engineStatuses[e.id]?.status==="done").map(e=>({id:e.id,definition:batchEngineDefinition(e)}));}
     if(item.rotationInfo)void recordBugTraceBatch(engines.map(engine=>({taskId,engineId:engine.id,stage:"ROTATION_PREPARED",status:"searching",metrics:item.rotationInfo})));
     const result=engines.length?await collectBatchImage(engines,item.sourceImage,async(engineStatuses,images)=>{
      let committed=false;
      await mutateBatchTask(taskId,t=>{
       const row=t.results[index];if(t.createdAt!==task.createdAt||t.status!=="running"||row?.status!=="searching"||row.attempt!==attempt)return false;
       commitProgress(row,engineStatuses,images);committed=true;
      });
      if(!committed)throw Error("TASK_CHANGED");
     },taskId,async()=>{const t=await JingsouTaskDB.get(taskId);return t?.createdAt===task.createdAt&&t.status==="running"&&t.results[index]?.attempt===attempt;},links,task.createdAt,index):{engineStatuses:{},images:[]};
     if(blocked.size)throw Error([...blocked].map(([id,reason])=>id+": "+reason).join("；")+"；原结果保留，请明确选择重新搜索此图/词");
     // A terminal input means every requested engine returned an explicit
     // terminal result (including partial/failed), not merely a resolved promise.
     const finalStatuses=result?.engineStatuses;
     if(!finalStatuses||Object.keys(finalStatuses).length!==engines.length||engines.some(e=>!Object.hasOwn(finalStatuses,e.id)||!["done","partial","failed"].includes(finalStatuses[e.id]?.status)))throw Error("引擎终态不完整；请手动继续");
     await mutateBatchTask(taskId,t=>{
      const row=t.results[index];if(t.createdAt!==task.createdAt||row?.attempt!==attempt)return false;
      delete row.attempt;
      if(t.status!=="running"){row.status="pending";return;}
      commitProgress(row,result.engineStatuses,result.images);
      // Retain terminal partial/failed results without marking them completed checkpoints.
      Object.assign(row,{status:"done",completedAt:Date.now()});
     });
    },{current:async()=>{const latest=await JingsouTaskDB.get(taskId);return latest?.createdAt===task.createdAt&&latest.status==="running"&&latest.results[index]?.status==="pending"&&latest.results[index]?.attempt===attempt;}});
   }catch(error){
    await mutateBatchTask(taskId,t=>{
     if(t.createdAt!==task.createdAt)return false;
     const row=t.results[index];
     // A stale worker must never clear or pause a newer attempt that has
     // already acquired this input. Only the exact attempt owner may mutate it.
     if(!row||row.attempt!==attempt)return false;
     delete row.attempt;row.status="pending";
     if(t.status!=="running")return;
     t.status="paused";t.pauseReason="执行未确认："+String(error?.message||"未知错误").slice(0,240)+"；已确认结果保留，请手动继续。";
    });
    return;
   }
  }
 }finally{activeBatchTasks.delete(taskId);}
}

const recoveryIndexWorker=crypto.randomUUID();
async function mirrorBatchTaskIndex(task,{explicitBatchRetry=false}={}){
 // IndexedDB is authoritative; this compact index is a validated mirror.
 // Use the queue transition API rather than replacing rows wholesale, so
 // stale writers cannot silently bypass identity/status invariants.
 try{
  const q=JingSouPersistentTaskQueue,now=Date.now();
  await q.upsert(chrome.storage.local,navigator.locks,q.batchInput(task),recoveryIndexWorker,{now,explicitBatchRetry});
 }catch(error){
  // Never roll back an already committed IndexedDB task because its advisory
  // index/alarm mirror failed. Surface the degraded mirror for reconciliation.
  console.warn('批量检查点已保存；持久化队列索引未确认',error);
 }
}
async function removeBatchIndex(taskId){try{await JingSouPersistentTaskQueue.remove(chrome.storage.local,navigator.locks,'batch:'+taskId);}catch(error){console.warn('批量索引清理未确认',error);}}
async function updateBatchSearchHistory(taskId) {
 return mutateSearchHistory(async()=>{
  const task=await JingsouTaskDB.get(taskId);
  if(!task||task.taskId!==taskId||!Array.isArray(task.results))return false;
  const {searchHistory}=await chrome.storage.local.get("searchHistory");
  const current=Array.isArray(searchHistory)?searchHistory:[];
  const matches=current.filter(row=>row?.id===taskId&&row.taskId===taskId&&row.batch===true);
  if(matches.length!==1)return false;
  const record=matches[0];
  // New tasks cannot project into an older generation's history.
  // Legacy records without bindings retain their existing ID-only behavior.
  if((task.batchHistoryVersion===1||Object.hasOwn(record,'batchCreatedAt'))&&(!Number.isSafeInteger(task.createdAt)||task.createdAt<1||record.batchCreatedAt!==task.createdAt))return false;
  const count=task.results.reduce((sum,item)=>sum+(Array.isArray(item.images)?item.images.length:0),0);
  let status;
  if(task.status==="running")status="started";
  else if(["paused","cancelled"].includes(task.status))status="interrupted";
  else if(task.status==="failed")status="failed";
  else if(task.status==="done")status=task.results.some(item=>item.status!=="done"||Object.values(item.engineStatuses||{}).some(row=>row.status!=="done"))?"partial":"completed";
  else return false;
  const updated={...record,status,count};
  if(status==="started")delete updated.completedAt;
  const next=current.map(row=>row===record?updated:row);
  if(JSON.stringify(next)===JSON.stringify(current))return true;
  await chrome.storage.local.set({searchHistory:next});
  const read=await chrome.storage.local.get("searchHistory");
  const canonical=value=>JSON.stringify(value,(_key,v)=>v&&typeof v==="object"&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(key=>[key,v[key]])):v);
  if(!Array.isArray(read.searchHistory)||canonical(read.searchHistory)!==canonical(next))throw Error("BATCH_HISTORY_READBACK_FAILED");
  return true;
 });
}
async function saveBatchTask(task,options) {
 if(!task||typeof task.taskId!=="string"||!task.taskId||!isBatchTaskGeneration(task.createdAt))throw Error("BATCH_TASK_GENERATION_INVALID");
 await JingsouTaskDB.put(task);
 const saved=await JingsouTaskDB.get(task.taskId);
 const canonical=value=>JSON.stringify(value,(_key,v)=>v&&typeof v==="object"&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
 if(!saved||canonical(saved)!==canonical(task))throw Error("BATCH_TASK_WRITE_READBACK_FAILED");
 await mirrorBatchTaskIndex(task,options);
 try{await updateBatchSearchHistory(task.taskId);}catch(error){console.warn("批量任务已保存，历史状态回写未确认",error);}
 // The notification is not the authoritative checkpoint. Never replay a
 // committed item just because sending a refresh signal failed.
 try{await chrome.storage.local.set({batchTaskSignal:{taskId:task.taskId,status:task.status,updatedAt:task.updatedAt,signalId:crypto.randomUUID()}});}catch(error){console.warn("批量任务已保存，刷新通知失败",error);}
}

async function controlBatchTask(message) {
 await recoveryStartup;
 const taskId=message.taskId;
 if(typeof taskId!=="string"||!taskId||!isBatchTaskGeneration(message.createdAt))throw Error("BATCH_TASK_GENERATION_REQUIRED");
 const result=await withBatchState(taskId,async()=>{
  const task=await JingsouTaskDB.get(taskId);
  if(!task&&message.type!=="clearBatch")throw Error("任务不存在");
  if(task&&(!isBatchTaskGeneration(task.createdAt)||message.createdAt!==task.createdAt))throw Error("批量任务已变化，请重新打开任务页");
  if(message.type==="clearBatch"){
   if(activeBatchTasks.has(taskId)||task&&["running","paused"].includes(task.status))throw Error("任务仍在运行或收尾，请先取消并等待结束");
   await JingsouTaskDB.delete(taskId);await removeBatchIndex(taskId);return {};
  }
  if(message.type==="pauseBatch"&&task.status==="running"){task.status="paused";task.pauseReason="已暂停；未确认输入需要重新搜索。";}
  if(message.type==="cancelBatch"&&["running","paused"].includes(task.status))task.status="cancelled";
  const explicitBatchRetry=message.type==="retryBatchItem"&&task.status==="cancelled";
  if(["resumeBatch","retryBatchItem"].includes(message.type)){
   if(activeBatchTasks.has(taskId))throw Error("当前输入仍在收尾，请等待后继续");
   if(message.type==="resumeBatch"&&task.status!=="paused")throw Error("仅暂停任务可以继续");
   if(message.type==="retryBatchItem"){
    if(task.status==="running")throw Error("请先暂停批量任务");
    const item=task.results[message.index];if(!item)throw Error("图片任务不存在");
    // A cancelled task may contain a reservation from a worker killed before cleanup.
    // No local worker remains; retain every other input's evidence for safe recovery.
    if(explicitBatchRetry)for(const row of task.results)if(row.status==="searching"||row.status==="pending"&&row.attempt){row.status="pending";delete row.attempt;}
    item.retryEngineSnapshot=await filterNewSearchEngines(task.engines||[]);item.status="pending";item.images=[];item.engineStatuses={};delete item.engineCheckpoints;delete item.pageCheckpoints;delete item.attempt;
   }
   task.status="running";delete task.pauseReason;
  }
  task.updatedAt=Date.now();await saveBatchTask(task,{explicitBatchRetry});return {status:task.status};
 });
 if(result.status==="running")processBatchTask(taskId).catch(console.error);
 return result;
}

async function resumePendingBatchTasks() {
 // After a browser restart, an unconfirmed item may have already uploaded
 // externally. Keep its last checkpoint; never automatically resend it.
 const tasks=await JingsouTaskDB.list(),recoveryFailures=[];
 for(const task of tasks.filter(x=>x.status==="running"||x.status==="paused"&&x.results.some(i=>i.attempt||i.status==="searching")))try{await mutateBatchTask(task.taskId,t=>{
  if(!["running","paused"].includes(t.status)||activeBatchTasks.has(t.taskId))return false;
  const recoveredAt=Date.now();
  for(const item of t.results)if(item.status==="searching"||item.status==="pending"&&item.attempt){
   item.status="pending";delete item.attempt;
   const statuses={...(item.engineStatuses||{})};
   for(const [engineId,status] of Object.entries(statuses)){
    if(!status||!["pending","searching","interrupted"].includes(status.status))continue;
    const manager=status.managerJob,run=manager?.runtime;
    let nextStatus={...status,status:"interrupted",recovery:"manual-resume"};
    if(manager?.runtimeVersion===2&&run?.version===2&&manager.batchTaskId===t.taskId&&manager.batchGeneration===t.createdAt&&
       manager.itemIndex===item.index&&manager.engineId===engineId&&
       JingSouTaskRuntime.matchesContext(run,{taskId:t.taskId,taskCreatedAt:t.createdAt,itemIndex:item.index,engineId,
        attemptId:manager.attemptId,managerTaskId:manager.managerTaskId,managerGeneration:manager.managerGeneration,region:manager.region??null})){
     try{
      const at=Math.max(recoveredAt,run.updatedAt);
      const runtime=JingSouTaskRuntime.transitionRun(run,"interrupted",{now:at,phase:"worker-restarted",code:"WORKER_RESTARTED"});
      nextStatus.managerJob={...manager,state:"interrupted",runtime,updatedAt:at};
     }catch{nextStatus.managerJob={...manager,state:"interrupted",runtimeVersion:undefined,runtime:undefined};}
    }else if(manager)nextStatus.managerJob={...manager,state:"interrupted",runtimeVersion:undefined,runtime:undefined};
    statuses[engineId]=nextStatus;
   }
   item.engineStatuses=statuses;
  }
  if(t.status==="running"||!t.pauseReason)t.pauseReason="浏览器重启导致任务中断；已确认输入保留，请手动继续未确认输入。";
  t.status="paused";
 });}catch(error){console.warn("批量任务中断恢复未确认",task.taskId,error);recoveryFailures.push(error);}
 // Retry local history projection even for completed tasks whose last write
 // failed. This reads saved task state and never resumes external work.
 for(const task of tasks){
  try{await updateBatchSearchHistory(task.taskId);}
  catch(error){console.warn("批量历史恢复未确认",task.taskId,error);}
 }
 // Finish independent local reconciliation, but keep new network admission closed.
 if(recoveryFailures.length)throw new AggregateError(recoveryFailures,"BATCH_STARTUP_RECOVERY_NOT_CONFIRMED");
}

async function cleanupExpiredBatchTasks(days = 30) {
  const cutoff = Date.now() - Math.max(1, days) * 86400000;
  const tasks = await JingsouTaskDB.list();
  for (const task of tasks) if (["done", "cancelled"].includes(task.status) && (task.updatedAt || task.createdAt || 0) < cutoff) await withBatchState(task.taskId,async()=>{const latest=await JingsouTaskDB.get(task.taskId);if(latest&&!activeBatchTasks.has(task.taskId)&&["done","cancelled"].includes(latest.status)&&(latest.updatedAt||latest.createdAt||0)<cutoff){await JingsouTaskDB.delete(task.taskId);await removeBatchIndex(task.taskId);}});
}

async function collectBatchImage(engines, value, onProgress, taskId = "",current=null,resumeLinks=new Map(),taskCreatedAt=null,itemIndex=null) {
  await globalManagerSettingsReady;
  if(!Number.isSafeInteger(taskCreatedAt)||taskCreatedAt<=0||taskCreatedAt>8640000000000000||!Number.isSafeInteger(itemIndex)||itemIndex<0)throw Error("BATCH_ENGINE_RUN_SCOPE_INVALID");
  const sourceDigestBytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(String(value)));
  const sourceInputEvidence={kind:"source-input",sha256:Array.from(new Uint8Array(sourceDigestBytes),value=>value.toString(16).padStart(2,"0")).join("")};
  const collected = new Map();
  // Initialize all recovery markers before any sibling worker publishes.
  const statuses = Object.fromEntries(engines.map(engine=>{
   const plan=resumeLinks.get(engine.id);
   return [engine.id,{name:engine.name,status:"pending",count:0,...(plan?.kind==="upload-result"?{uploadIntent:true,uploadResultEvidence:plan.evidence,uploadSourceDigest:plan.sourceDigest}:{}),...(["upload-result","dynamic"].includes(plan?.kind)?{dynamicIntent:true}:{})}];
  }));
  const ownerCurrent=current|| (async()=>Boolean(taskId)&&(await JingsouTaskDB.get(taskId))?.status==="running");
  let fatalError=null;
  const isCurrent=async(managerCancelled=()=>false)=>!fatalError&&!managerCancelled()&&await ownerCurrent()&&!fatalError&&!managerCancelled();
  // Persist immutable snapshots in order. A checkpoint write failure is a
  // task-level fault, not an engine/provider failure. Never turn it into a
  // terminal success or retry the same uncertain write during cleanup.
  let progressTail=Promise.resolve();
  function syncEngineRunStatuses(target=statuses){
    for(const engine of engines){
      const st=target[engine.id],job=st?.managerJob;if(!job?.runtime)continue;
      const pageTab=Number.isInteger(st.currentPageTab)?st.currentPageTab:st.completedPageTab;
      const pageDocument=typeof st.currentPageDocument==="string"&&st.currentPageDocument?st.currentPageDocument:st.completedPageDocument;
      const pageContext=Number.isInteger(pageTab)&&typeof pageDocument==="string"&&pageDocument?{tabId:pageTab,documentId:pageDocument}:null;
      const evidenceRefs=Array.isArray(st.runtimeEvidenceRefs)?st.runtimeEvidenceRefs:[];
      const now=Math.max(Date.now(),job.runtime.updatedAt);
      const runtime=JingSouTaskRuntime.transitionFromEngineStatus(job.runtime,st,{now,code:st.errorCode||st.diagnosis||"",pageContext,evidenceRefs});
      const managerState=JingSouTaskRuntime.managerStateFromRun(runtime.state);
      const nextStatus={...st,managerJob:{...job,state:managerState,runtimeVersion:2,runtime,updatedAt:now}};
      delete nextStatus.runtimeEvidenceRefs;target[engine.id]=nextStatus;
    }
  }
  async function digestBatchUploadReceipt(engineId,receipt){
    if(!receipt||typeof receipt!=="object")return null;
    const material={engineId,handoffMayHaveOccurred:receipt.handoffMayHaveOccurred===true,
      writeAttemptEvidence:receipt.writeAttemptEvidence===true,resultEvidenceConfirmed:receipt.resultEvidenceConfirmed===true,
      resultRouteObserved:receipt.resultRouteObserved===true,
      baselineCount:Number.isSafeInteger(receipt.baselineCount)?receipt.baselineCount:null,
      validUniqueImages:Number.isSafeInteger(receipt.validUniqueImages)?receipt.validUniqueImages:null};
    if(!material.writeAttemptEvidence&&!material.resultEvidenceConfirmed)return null;
    const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(material)));
    return {kind:"upload-receipt",sha256:Array.from(new Uint8Array(digest),value=>value.toString(16).padStart(2,"0")).join("")};
  }
  function persistProgress(){
    const job=progressTail.then(async()=>{
      if(fatalError)throw fatalError;
      let state,images;
      try{state=structuredClone(statuses);images=structuredClone([...collected.values()]);}
      catch(error){fatalError ||= error||Error("批量检查点快照失败");throw fatalError;}
      try{
        for(const engine of engines){
          const st=state[engine.id],manager=st?.managerJob;if(!manager?.runtime)continue;
          const context={taskId,taskCreatedAt,itemIndex,engineId:engine.id,region:manager.region??null,
            attemptId:manager.attemptId,managerTaskId:manager.managerTaskId,managerGeneration:manager.managerGeneration,
            engineRunId:manager.engineRunId};
          if(manager.runtimeVersion!==2||!JingSouTaskRuntime.matchesContext(manager.runtime,context))throw Error("BATCH_ENGINE_RUN_CONTEXT_MISMATCH");
          const kind=["done","partial"].includes(st.status)?"committed-image-set":"staged-image-set";
          const ref=await digestEngineResultManifest(engine.id,images,context,kind);
          state[engine.id]={...st,runtimeEvidenceRefs:[...(st.runtimeEvidenceRefs||[]).filter(x=>!["staged-image-set","committed-image-set"].includes(x.kind)),ref]};
        }
        syncEngineRunStatuses(state);
        // Carry only the accepted runtime projection back to live status rows.
        // Provider fields may have advanced while the immutable snapshot was hashed.
        for(const engine of engines){
          const accepted=state[engine.id]?.managerJob,current=statuses[engine.id]?.managerJob;
          if(!accepted?.runtime||!current||accepted.attemptId!==current.attemptId||
            accepted.managerTaskId!==current.managerTaskId||accepted.managerGeneration!==current.managerGeneration)continue;
          statuses[engine.id]={...statuses[engine.id],managerJob:{...current,state:accepted.state,
            runtimeVersion:accepted.runtimeVersion,runtime:accepted.runtime,updatedAt:accepted.updatedAt}};
        }
        await onProgress(state,images);
      }catch(error){fatalError ||= error||Error("批量检查点写入失败");throw fatalError;}
    });
    progressTail=job.catch(()=>{});
    return job;
  }
  const worker = async (engine,managerIsCancelled=()=>false) => {
    if(managerIsCancelled()||!await isCurrent(managerIsCancelled))return;
    const registered=engine;
    // Revalidate the original registry definition, not its local-upload
    // adaptation. A queued sibling may have waited while settings changed.
    const engineCurrent=async()=>{
      if(!await isCurrent(managerIsCancelled))return false;
      try{await assertDispatchSnapshot([registered]);}catch(error){fatalError ||= error;throw fatalError;}
      return isCurrent(managerIsCancelled);
    };
    const assertEngineCurrent=async()=>{if(!await engineCurrent())throw fatalError||Error("TASK_CHANGED");};
    await assertEngineCurrent();
    const managerJob=statuses[engine.id]?.managerJob;
    const runContext={taskId,taskCreatedAt,itemIndex,engineId:engine.id,region:managerJob?.region??null,
      attemptId:managerJob?.attemptId,managerTaskId:managerJob?.managerTaskId,
      managerGeneration:managerJob?.managerGeneration,engineRunId:managerJob?.engineRunId};
    if(managerJob?.runtimeVersion!==2||!JingSouTaskRuntime.matchesContext(managerJob.runtime,runContext))
      throw Error("BATCH_ENGINE_RUN_CONTEXT_MISMATCH");
    let tab;
    let isolated = false;
    engine = asLocalUploadEngine(engine, value);
    const local=shouldAutoUploadLocalImage(engine,value);
     const startedAt = Date.now();
    statuses[engine.id] = { ...statuses[engine.id], status: "searching" };
    await persistProgress();
    await assertEngineCurrent();
    const resume=resumeLinks.get(engine.id)||null;
    const uploadReplay=resume?.kind==="upload-result",replaying=uploadReplay||resume?.kind==="dynamic";
    try {
      if(local){const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(String(value)));const sourceDigest=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,"0")).join("");if(uploadReplay&&sourceDigest!==resume.sourceDigest)throw Error("UPLOAD_RECOVERY_SOURCE_CHANGED");statuses[engine.id].uploadSourceDigest=sourceDigest;}
       const webCheck=JingSouEngineCapabilities.preflight(engine,value);
      if(!webCheck.ok)throw Error(webCheck.code+": "+webCheck.message);
      const created = await createCollectorTab(resume?.url||buildEngineUrl(engine, value), taskId, "镜搜批量搜索");
      tab = created.tab;
      if(!await traceCollectorTab(tab.id,taskId,engine.id))throw Error("COLLECTOR_GROUP_UNAVAILABLE");
      isolated = created.isolated;
      if (!tab?.id) throw new Error("无法创建后台搜索页面");
      await waitForTabReady(tab.id, 25000);await assertEngineCurrent();
      if(resume){if((await requireCollectorTab(tab.id)).url!==resume.url||(uploadReplay?JingSouResultReadiness.uploadResumeIdentity(engine.id,resume.url)!==resume.identity:!JingSouKeywordRouteGuard.check(engine,resume.url,value).valid))throw Error("RESUME_CONTEXT_CHANGED");}
      else if(isKeywordSearchCategory(engine.category))await ensureKeywordResultRoute(tab.id,engine,value);
      let uploadStartUrl = (await chrome.tabs.get(tab.id).catch(() => ({ url: "" }))).url || "";
      await assertEngineCurrent();
      let uploadSession=null,uploadHandoff;
      if(local&&!uploadReplay){
        // Commit uncertainty before the first external write, not after handoff.
        statuses[engine.id]={...statuses[engine.id],uploadIntent:true};await persistProgress();await assertEngineCurrent();
        uploadHandoff=await runGuardedUpload(tab.id,engine,uploadStartUrl,
        async (actualEntry,documentId,directSelector)=>{if(uploadStartUrl!==actualEntry)void recordBugTraceBatch([{taskId,engineId:engine.id,collectorTabId:tab?.id,stage:"UPLOAD_ENTRY_REBOUND",status:"searching",metrics:{entryRebound:1}}]);uploadStartUrl=actualEntry;uploadSession=await createUploadResultSession(taskId,tab.id,engine,uploadStartUrl,engineCurrent);
          return uploadSearchImage(tab.id,engine,value,taskId,engineCurrent,false,actualEntry,documentId,directSelector);},engineCurrent);}
      uploadSession?.observe(uploadHandoff);await assertEngineCurrent();
      // Never invoke upload/reupload readiness for a resumed result session.
      const checked=uploadReplay?{session:null,readiness:await waitForRecognizedResultRoute(tab.id,engine,JingSouResultReadiness.waitMs(engine.id),null,JingSouProviderReadiness.makeBudget({softMs:JingSouResultReadiness.waitMs(engine.id),isCurrent:engineCurrent}))}:await readinessWithYandexTrRetry(tab.id,engine,{local,trusted:false,uploadStartUrl,uploadHandoff,mode:"batch",session:uploadSession,onEvidence:(stage,metrics)=>void recordBugTraceBatch([{taskId,engineId:engine.id,collectorTabId:tab?.id,stage,status:"searching",metrics}])},{taskId,value,isCurrent:engineCurrent});
      uploadSession=checked.session;const readiness=checked.readiness;await assertEngineCurrent();
       const readinessEvidence=uploadSession?.snapshot()||(uploadReplay?resume.evidence:undefined);
       if(readinessEvidence){statuses[engine.id]={...statuses[engine.id],uploadResultEvidence:readinessEvidence};
        const receiptRef=await digestBatchUploadReceipt(engine.id,readinessEvidence);
        if(receiptRef)statuses[engine.id].runtimeEvidenceRefs=[...(statuses[engine.id].runtimeEvidenceRefs||[]),receiptRef];
        await persistProgress();}
      let added=0,parsed=0;
      // Each engine worker owns its publication identity map; sibling engines never share it.
      const publishedImageKeys=new Map();
      const publishImages=images=>appendEngineImageBatch(collected,images,engine.id,publishedImageKeys,runContext);
      if(!replaying&&readiness.first?.images?.length){
        if(uploadSession)await uploadSession.assertPublish();
        await assertEngineCurrent();
        added+=publishImages(readiness.first.images);
        parsed+=readiness.first.images.length;
        statuses[engine.id]={...statuses[engine.id],count:added,parsed};await persistProgress();
      }
      const api=createSearchPageAPI(async()=>{await assertEngineCurrent();return true;});
      if(uploadReplay){
        const getUrl=api.currentUrl,collect=api.collect;
        api.currentUrl=async(...args)=>{const url=await getUrl(...args);if(JingSouResultReadiness.uploadResumeIdentity(engine.id,url)!==resume.identity)throw Error("RESULT_CONTEXT_CHANGED");return url;};
        const valid=images=>(Array.isArray(images)?images:[]).filter(image=>JingSouResultConfirmation.validImage(image)&&(!image.engineId||image.engineId===engine.id));
        api.collect=async(t,e,c)=>valid(await collect(t,e,{...c,onIntermediate:async batch=>c.onIntermediate?.(valid(batch))}));
      }
      const uploadProofEligible=uploadReplay||Boolean(uploadSession&&uploadSession.snapshot()?.baselineCount===0&&JingSouResultReadiness.uploadResumeIdentity(engine.id,await api.currentUrl(tab.id)));
      const outcome=await JingSouSearchContinuation.collect(tab.id,engine,JingSouUploadResultSession.wrap(api,uploadSession),{
        maxPages:5,resume:replaying?null:resume,replay:replaying?resume:null,allowReverseReplay:uploadReplay,captureReplayProof:uploadProofEligible||isKeywordSearchCategory(engine.category),onDynamic:async()=>{
          await assertEngineCurrent();statuses[engine.id]={...statuses[engine.id],dynamicIntent:true};await persistProgress();
        },onNext:async info=>{
          if(!isKeywordSearchCategory(engine.category))return;
          await assertEngineCurrent();
          const st=statuses[engine.id];
          if(st.completedPage!==info.page||st.completedPageUrl!==info.url||st.completedPageDocument!==info.documentId)throw Error("RESUME_CHECKPOINT_INVALID");
          if(!JingSouKeywordRouteGuard.check(engine,info.nextUrl,value).valid)return;
          statuses[engine.id]={...st,completedPageNextUrl:info.nextUrl};await persistProgress();
        },onPage:async info=>{
          await assertEngineCurrent();
          if(uploadSession)await uploadSession.assertPublish();
          parsed+=info.parsed;
          added+=publishImages(info.newImages);
          if(info.updatedImages?.length)applyContinuationProvenance(collected,info.updatedImages,engine.id);
          if(info.intermediate===false){delete statuses[engine.id].completedPageNextUrl;delete statuses[engine.id].completedPageReplayProof;delete statuses[engine.id].completedPageReplayed;}
          const uploadEvidence=uploadSession?.snapshot()||(uploadReplay?resume.evidence:null);
          if(uploadEvidence)statuses[engine.id].uploadResultEvidence=uploadEvidence;
          if(info.replayProof&&(!local||uploadEvidence?.writeAttemptEvidence===true&&uploadEvidence?.resultEvidenceConfirmed===true&&uploadEvidence?.baselineCount===0&&JingSouResultReadiness.uploadResumeIdentity(engine.id,info.pageUrl)))statuses[engine.id].completedPageReplayProof=info.replayProof;
          if(info.replayed)statuses[engine.id].completedPageReplayed=true;
          statuses[engine.id]={...statuses[engine.id],status:"searching",currentPageTab:tab.id,currentPageDocument:info.documentId,
            page:info.page,maxPages:info.maxPages,batchMode:info.mode,count:added,parsed,...(info.intermediate===false?{completedPage:info.page,completedPageMode:info.mode,completedPageDocument:info.documentId,completedPageTab:tab.id,...(info.pageUrl!==undefined?{completedPageUrl:info.pageUrl}:{})}:{})};
          await persistProgress();
        }
      });
      // The continuation layer may convert a rejected intermediate callback
      // into a partial outcome. The persistence fault still owns the task.
      if(fatalError)throw fatalError;
      await assertEngineCurrent();
      if(resume&&!outcome.pages?.some(p=>p.page===resume.page&&!p.partial))throw Error("RESUME_PAGE_NOT_CONFIRMED");
      const finalImageEvidence=await retryImageSetEvidence([...collected.values()].filter(image=>image.engineId===engine.id));
       const finalUploadEvidence=uploadSession?.snapshot()||(uploadReplay?resume.evidence:undefined);
       const finalReceiptRef=await digestBatchUploadReceipt(engine.id,finalUploadEvidence);
       statuses[engine.id]={...statuses[engine.id],runtimeEvidenceRefs:[...(statuses[engine.id].runtimeEvidenceRefs||[]),
         {kind:"staged-image-set",sha256:finalImageEvidence.sha256,count:finalImageEvidence.count},...(finalReceiptRef?[finalReceiptRef]:[])],
         status:JingSouSearchContinuation.isPartialStop(outcome.stoppedReason)?"partial":"done",
        count:added,page:outcome.visitedPages,paginationStop:outcome.stoppedReason,uploadResultEvidence:uploadSession?.snapshot()||(uploadReplay?resume.evidence:undefined)};
      await recordEngineDiagnostic({ taskId, engineId: engine.id, collectorTabId:tab?.id,engineName:engine.name,
        stage:"batch-search",
        status:added>0?(statuses[engine.id].status==="partial"?"partial":"success"):"no-results",
        durationMs:Date.now()-startedAt,count:added,
        diagnosis:added?"OK":parsed?"DEDUP_ALL":"RESULT_PARSE_EMPTY",
        metrics:{parsed,merged:added,totalPages:outcome.visitedPages},
        healthStatus:JingSouSearchContinuation.isPartialStop(outcome.stoppedReason)?(added>0?"partial":"failed"):added>0?"success":"no-results",
        healthDiagnosis:outcome.stoppedReason});
    } catch (error) {
      if(fatalError)throw fatalError;
      if(resume){fatalError=error||Error("RESUME_PAGE_NOT_CONFIRMED");throw fatalError;}
      statuses[engine.id] = { ...statuses[engine.id], status: "failed",errorCode:error?.code||"BATCH_ENGINE_FAILED", error: error.message || "采集失败" };
      await recordEngineDiagnostic({ taskId, engineId: engine.id, collectorTabId:tab?.id, engineName: engine.name, stage: "batch-search", status: "failed", durationMs: Date.now() - startedAt, error: error.message });
    } finally {
      // Batch pages stay in the collapsed task group; close the group to clear.
      await releaseCollectorTab(isolated);
       if(!fatalError)await persistProgress();
    }
  };
  // A failed checkpoint must not release the global slot while sibling
  // collectors are still running. Stop dispatching and drain in-flight work.
  await runConcurrent(engines, 3, async engine=>{if(fatalError)return;try{
   const managerTaskId="batch-engine:"+crypto.randomUUID(),managerGeneration=Date.now(),attemptId=crypto.randomUUID();
    const rawRegion=typeof engine.market==="string"?engine.market:typeof engine.region==="string"?engine.region:null;
    const region=typeof rawRegion==="string"&&/^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/.test(rawRegion.trim())?rawRegion.trim():null;
    const engineRun=JingSouTaskRuntime.createEngineRun({taskId,taskCreatedAt,itemIndex,engineId:engine.id,region,attemptId,
     engineRunId:JingSouIdentity.engineRunId(taskId,engine.id),managerTaskId,managerGeneration,evidenceRefs:[sourceInputEvidence]},managerGeneration);
    statuses[engine.id]={...statuses[engine.id],managerJob:{version:1,managerTaskId,managerGeneration,batchTaskId:taskId,
     batchGeneration:taskCreatedAt,itemIndex,engineId:engine.id,region,attemptId,engineRunId:engineRun.engineRunId,
     state:"queued",runtimeVersion:2,runtime:engineRun,updatedAt:managerGeneration}};
    await persistProgress();
   const kind=shouldAutoUploadLocalImage(engine,value)?"upload":"keyword";
   const domainKey=(()=>{try{return new URL(engine.template||engine.home).hostname.toLowerCase();}catch{return null;}})();
   const managed=await globalSearchManager.enqueueTask({taskId:managerTaskId,generation:managerGeneration,
    isCurrent:()=>!fatalError,jobs:[{engine,kind,domainKey,run:({isCancelled})=>worker(engine,isCancelled)}]});
   if((managed.skipped||[]).includes(engine.id)||(managed.completed||[]).some(row=>row.engineId===engine.id&&row.outcome==="cancelled"))
    statuses[engine.id]={...statuses[engine.id],status:"cancelled",diagnosis:"USER_CANCELLED",error:"任务已取消"};
   await persistProgress();
    if(managed.completed.some(row=>row.error))throw Error(managed.completed.find(row=>row.error)?.error||"批量采集执行失败");
  }catch(error){statuses[engine.id]={...statuses[engine.id],status:"failed",errorCode:error?.code||"BATCH_ENGINE_FAILED",error:String(error?.message||error||"批量采集执行失败").slice(0,240)};await persistProgress().catch(()=>{});fatalError ||= error||Error("批量采集执行失败");}});
  if(fatalError)throw fatalError;
  return { images: [...collected.values()], engineStatuses: statuses };
}

function waitForTabReady(tabId, timeoutMs) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (ready=false) => {
      if(settled)return;
      settled=true;chrome.tabs.onUpdated.removeListener(listener);
      clearTimeout(timer);resolve(ready);
    };
    const listener = (id,info) => {
      if(id===tabId&&info.status==="complete")finish(true);
    };
    const timer=setTimeout(()=>finish(false),timeoutMs);
    chrome.tabs.onUpdated.addListener(listener);
    chrome.tabs.get(tabId).then(tab=>{
      if(tab.status==="complete")finish(true);
    }).catch(()=>finish(false));
  });
}

// Shared strict injection for page reads and dynamic controls. Unbound legacy
// callers retain their original behaviour; a supplied document never falls back.
async function executePageScript(tabId,{expectedUrl,documentId}={},spec){
 if(!expectedUrl&&!documentId)return chrome.scripting.executeScript(spec);
 if(!expectedUrl)throw Error("RESULT_CONTEXT_CHANGED");
 return [await ResourceCollector.executeBound(chrome,tabId,expectedUrl,spec.func,spec.args||[],{documentId})];
}
async function collectImagesFromTab(tabId, engine, {primeScroll=true,expectedUrl=null,documentId=null}={}) {
  const rule = (globalThis.JingSouResolveResultRule ? globalThis.JingSouResolveResultRule(engine.id) : (typeof engine.id === "string" && Object.hasOwn(globalThis.JingSouResultRules || {},engine.id) ? globalThis.JingSouResultRules[engine.id] : null)) || {};
  // Explicit legacy reads must not rebind to another document on navigation.
  const run=expectedUrl?async(_tab,operation)=>operation():executeReadAfterNavigation;
  const execute=spec=>executePageScript(tabId,{expectedUrl,documentId},spec);
  const [{ result }] = await run(tabId,()=>execute({ target: { tabId }, args: [engine.id, engine.name, rule, primeScroll], func: async (engineId, engineName, rule, shouldPrimeScroll) => {
    const sourceScopedDesign=["znzmo-visual","jjkjnet-visual","sogou-visual"].includes(engineId);
    // No guessed priming scroll for providers whose pagination contract is unknown.
    if(shouldPrimeScroll&&!sourceScopedDesign)for (let round = 0; round < 4; round++) { window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }); await new Promise((resolve) => setTimeout(resolve, 450)); }
    const found = new Map();
    // A structured Bing keyword card already supplied this DOM image. Avoid
    // re-emitting its weaker preview as a second result; other nodes stay eligible.
    const parsedBingKeywordNodes = new WeakSet();
    const bingKeyword = /^bing-images(?:-(?:us|uk|de|fr|jp|ca|au|hk))?$/.test(engineId);
    const absolute = (value) => { if (!value) return ""; try { return new URL(value, location.href).href; } catch { return ""; } };
    const valid = (url) => {
      if(!url||/\.(?:svg)(?:$|[?#])/i.test(url))return false;
      if(/^data:image\//i.test(url))return true;
      try{const u=new URL(url);return ["http:","https:"].includes(u.protocol)&&!u.username&&!u.password;}catch{return false;}
    };
    // Keep every query field and its encoding/order: a CDN may use source/ref
    // (or even a tracking-looking field) as part of the image identity/signature.
    // Match the continuation identity contract; only strip the fragment.
    const canonical = (value) => { try { const url = new URL(value); url.hash = ""; return url.href; } catch { return value || ""; } };
    // URL provenance is tracked separately from display dimensions. A preview
    // URL cannot be called a confirmed original merely because it was the
    // only available candidate.
    const imageUrl = (value) => {
      if (typeof value !== "string" || !value.trim()) return "";
      const resolved=absolute(value);
      return valid(resolved) ? resolved : "";
    };
    // Responsive/lazy image variants are candidates, not proof of original quality.
    // Pick the largest advertised srcset entry, then verify its actual pixels later.
    const bestSrcsetUrl = (img) => responsiveImageUrls(img)[0] || "";
    // srcset is NOT a comma-separated CSV. A URL may contain commas inside
    // query strings or filenames (e.g. CDN crop/transform parameters). Scan
    // URL tokens until whitespace, then read optional size descriptors.
    const parseSrcsetEntries = (raw) => {
      const text=String(raw||"").slice(0,36000),entries=[];
      let pos=0,order=0;
      while(pos<text.length&&entries.length<80){
        while(pos<text.length&&/[\s,]/.test(text[pos]))pos++;
        if(pos>=text.length)break;
        const start=pos;
        while(pos<text.length&&!/\s/.test(text[pos]))pos++;
        let token=text.slice(start,pos);
        const endedWithComma=/,+$/.test(token);
        if(endedWithComma)token=token.replace(/,+$/,"");
        let descriptor="";
        if(!endedWithComma){
          while(pos<text.length&&/\s/.test(text[pos]))pos++;
          const dStart=pos;
          while(pos<text.length&&text[pos]!==",")pos++;
          descriptor=text.slice(dStart,pos).trim();
          if(pos<text.length)pos++;
        }
        if(!token||/^data:/i.test(token))continue;
        const parsed=/^(\d+(?:\.\d+)?)(w|x)$/i.exec(descriptor);
        const n=parsed?Number(parsed[1]):0;
        if(parsed&&(n<=0||!Number.isFinite(n)))continue;
        const weight=parsed?(parsed[2].toLowerCase()==="w"?n:n*1000):0;
        entries.push({value:token,weight,order:order++});
      }
      return entries;
    };
    const responsiveImageUrls = (img) => {
      if(!img)return [];
      const sets=[img.getAttribute?.("data-srcset"),img.getAttribute?.("srcset")];
      const picture=img.closest?.("picture");
      for(const source of picture?.querySelectorAll?.("source[srcset],source[data-srcset]")||[])
        sets.push(source.getAttribute("data-srcset")||source.getAttribute("srcset"));
      const ranked=[];
      for(const set of sets)for(const entry of parseSrcsetEntries(set)){
        const url=imageUrl(entry.value);
        if(url)ranked.push({url,weight:entry.weight,index:ranked.length});
      }
      ranked.sort((a,b)=>b.weight-a.weight||b.index-a.index);
      // Spec width/x descriptors are promises by the site, not measured
      // source pixels. Keep candidates, then verify the real bytes in gallery.
      return [...new Set(ranked.map(x=>x.url))].slice(0,8);
    };
    const bestImageCandidate = (img, ...preferred) => {
      const preview = imageUrl(img?.currentSrc || img?.getAttribute?.("src") ||
        img?.getAttribute?.("data-src") || img?.getAttribute?.("data-lazy-src") || "");
      const values = [...preferred,img?.getAttribute?.("data-original"),
        img?.getAttribute?.("data-full"),img?.getAttribute?.("data-original-src"),
        bestSrcsetUrl(img)];
      const urls = values.map(imageUrl).filter(Boolean);
      return urls.find(url=>url!==preview) || preview || urls[0] || "";
    };
    const publisherUrl = (value) => {
      const resolved=absolute(value);
      if(!/^https?:\/\//i.test(resolved)) return "";
      try {
        const u=new URL(resolved);if(u.username||u.password)return "";
        const host=u.hostname.toLowerCase().replace(/\.+$/,"");
        if (/(^|\.)(?:bing\.com|google\.[a-z.]+|yandex\.[a-z.]+|ya\.ru|sogou\.com|tineye\.com|lenso\.ai|saucenao\.com|ascii2d\.net|iqdb\.org|(?:www\.)?baidu\.com(?:\.cn)?|image\.baidu\.com|graph\.baidu\.com|so\.com|(?:[a-z0-9-]+\.)*search\.yahoo\.com|startpage\.com|dogpile\.com|qwant\.com|oscobo\.com|gibiru\.com|swisscows\.com|leptons\.xyz|paulgo\.io|search\.naver\.com|duckduckgo\.com)$/.test(host)) return "";
        for (const key of [...u.searchParams.keys()]) if (/^(?:token|access[_-]?token|auth(?:orization)?|auth[_-]?token|session(?:[_-]?id)?|sid|signature|sig|key|api[_-]?key|jwt|auth[_-]?key|hdnts|hdnea|awsaccesskeyid|googleaccessid|key-pair-id|policy|expires|x-amz-.+|x-goog-.+|__gda__|cf_clearance|__cf_bm)$/i.test(key)) u.searchParams.delete(key);
        u.hash = "";
        return u.href;
      }catch{return "";}
    };
    const publisherPageUrl = (value) => {
      const resolved=publisherUrl(value);if(!resolved)return "";
      try{return /\.(?:avif|bmp|gif|jpe?g|png|svg|tiff?|webp)(?:$|[?#])/i.test(new URL(resolved).pathname)?"":resolved;}catch{return "";}
    };
    const unwrapImageLink = (value) => {
      if (typeof value !== "string" || !value) return "";
      let current=absolute(value);
      for(let depth=0;depth<3;depth++){
        let nested="";
        try{
          const url=new URL(current);
          if(url.username||url.password)return "";
          for(const key of ["imgurl","mediaurl","murl","image_url","img_url","originalUrl","origUrl","url"]){
            const candidate=url.searchParams.get(key);
            if(candidate && /^(?:https?:\/\/|\/\/)/i.test(candidate)) {nested=absolute(candidate);break;}
          }
        }catch{break;}
        if(!nested || nested===current)break;
        current=nested;
      }
      return imageUrl(current);
    };
    const add = (preview, original, sourcePage, title = "", width = 0, height = 0, sourceText = "", imgNode = null) => {
      const rawPreview=imageUrl(preview);
      const explicitOriginal=unwrapImageLink(original);
      const shown=rawPreview||explicitOriginal;
      if(!shown)return;
      if(bingKeyword&&rule.parser==="bing"&&imgNode)parsedBingKeywordNodes.add(imgNode);
      const confirmedDistinct=Boolean(explicitOriginal && explicitOriginal!==shown);
      const effectiveOriginal=explicitOriginal||shown;
      const source=publisherPageUrl(sourcePage);
      const key=canonical(effectiveOriginal||shown);
      const candidate={
        url:shown, originalUrl:effectiveOriginal,
        originalCandidateUrl:confirmedDistinct?explicitOriginal:"",
        originalLinkStatus:confirmedDistinct?"candidate":"preview-only",
        // Responsive alternatives remain unverified URLs; never copy advertised
        // srcset dimensions into originalWidth/originalHeight.
        originalCandidateUrls:[...new Set([explicitOriginal,...responsiveImageUrls(imgNode)]
          .map(unwrapImageLink).filter(url=>url&&url!==shown))].slice(0,8),
        originalSource:engineName+" 搜索结果",
        sourcePage:source,sourcePageStatus:source?"found":"missing",sourceEngine:engineName,engineId,
        alt:title,sourceText:String(sourceText||"").replace(/\s+/g," ").slice(0,600),width:Number(width)||0,height:Number(height)||0
      };
      const existing=found.get(key);
      if(!existing){found.set(key,candidate);return;}
      const chosen=candidate.width*candidate.height>existing.width*existing.height?candidate:existing;
      const bestOriginal=[existing,candidate].find(item=>item.originalLinkStatus==="candidate");
      found.set(key,{
        ...chosen,
        originalUrl:bestOriginal?.originalUrl||chosen.originalUrl,
        originalCandidateUrl:bestOriginal?.originalCandidateUrl||chosen.originalCandidateUrl,
        originalLinkStatus:bestOriginal?.originalLinkStatus||chosen.originalLinkStatus,
        originalCandidateUrls:[...new Set([...(existing.originalCandidateUrls||[]),
          ...(candidate.originalCandidateUrls||[])])].slice(0,8),
        sourcePage:chosen.sourcePage||existing.sourcePage||candidate.sourcePage||
          existing.sourcePages?.[0]||candidate.sourcePages?.[0]||"",
        sourcePages:[...new Set([existing.sourcePage,candidate.sourcePage,...(existing.sourcePages||[]),...(candidate.sourcePages||[])].filter(Boolean))],
        sourcePageStatus:(chosen.sourcePage||existing.sourcePage||candidate.sourcePage||
          existing.sourcePages?.length||candidate.sourcePages?.length)?"found":"missing",
        sourceText:[...new Set([existing.sourceText,candidate.sourceText].filter(Boolean))].join(" ").slice(0,1200)
      });
    };
    // HOST-002-B: observed Turkish CBIR cards store the result image in
    // img_url; url is the uploaded reference, never a collected result.
    if(engineId==="yandex-tr"&&["yandex.com.tr","www.yandex.com.tr"].includes(location.hostname)&&location.pathname==="/gorsel/search"){
      const page=new URL(location.href),params=page.searchParams;
      const reference=canonical(imageUrl(params.get("url"))),cbir=params.get("cbir_id")||"";
      if(params.get("rpt")==="imageview"&&!cbir&&!reference){
        if(shouldPrimeScroll)window.scrollTo({top:0,behavior:"instant"});
        return [];
      }
      const cards=[...document.querySelectorAll("a.CbirSimilarList-ThumbImage[href]")];
      const sites=[...document.querySelectorAll(".CbirSites-ItemTitle a[href]")];
      if(cards.length||sites.length){
        const validResult=raw=>{
          const u=imageUrl(raw);
          if(!u||!/^https?:\/\//i.test(u)||canonical(u)===reference)return "";
          try{const parsed=new URL(u);if(parsed.origin===page.origin&&parsed.pathname==="/gorsel/search")return "";return u;}catch{return "";}
        };
        const validContext=page.protocol==="https:"&&!page.username&&!page.password&&!page.port&&params.getAll("rpt").length===1&&params.get("rpt")==="imageview"&&params.getAll("cbir_id").length===1&&cbir&&params.getAll("url").length===1&&reference;
        if(validContext){
          for(const card of cards.slice(0,1000)){
            try{
              const link=new URL(card.getAttribute("href"),page.href),q=link.searchParams;
              if(link.origin!==page.origin||link.pathname!==page.pathname||link.username||link.password||
                q.getAll("cbir_id").length!==1||q.get("cbir_id")!==cbir||
                q.getAll("url").length!==1||canonical(imageUrl(q.get("url")))!==reference||
                q.getAll("img_url").length!==1||q.getAll("rpt").length!==1||q.get("rpt")!=="imageview"||
                q.getAll("cbir_page").length!==1||q.get("cbir_page")!=="similar")continue;
              const original=validResult(q.get("img_url"));if(!original)continue;
              const thumb=card.querySelector(".Thumb-Image");
              const css=thumb?getComputedStyle(thumb).backgroundImage:"";
              const preview=validResult(css.match(/url\(["']?([^"')]+)["']?\)/i)?.[1]||"");
              add(preview||original,original,"",thumb?.getAttribute("aria-label")||"",0,0);
            }catch{}
          }
          // Do not associate a title with an adjacent image by DOM order.
          // Explicit same-item container required; the real container still
          // needs host verification.
          for(const title of sites.slice(0,300)){
            const item=title.closest(".CbirSites-Item");if(!item||item.querySelectorAll(".CbirSites-ItemTitle a[href]").length!==1)continue;
            const links=[...item.querySelectorAll("a.Thumb[href]")].filter(a=>a.querySelector("img.Thumb-Image")&&a.querySelector(".Thumb-Mark"));
            if(links.length!==1)continue;
            const link=links[0],img=link.querySelector("img.Thumb-Image"),original=validResult(link.getAttribute("href"));
            const preview=validResult(img.currentSrc||img.getAttribute("src"));if(!original||!preview)continue;
            const source=publisherPageUrl(title.href);
            if(!source||canonical(source)===canonical(original)||canonical(source)===canonical(preview))continue;
            add(preview,original,source,img.alt||title.textContent||"",img.naturalWidth||0,img.naturalHeight||0,link.querySelector(".Thumb-Mark")?.textContent||"",img);
          }
        }
        if(shouldPrimeScroll)window.scrollTo({top:0,behavior:"instant"});
        return [...found.values()];
      }
    }
    // Pinterest Lens: capture only real Pin-linked result cards. The upload
    // preview and generic site thumbnails cannot be counted as reverse results.
    const pinKeywordRoute=rule.parser==="pinterest-keyword"&&/^\/(?:[a-z]{2}\/)?search\/pins(?:\/|$)/i.test(location.pathname)&&Boolean(new URLSearchParams(location.search).get("q"));
    if((rule.parser==="pinterest"||rule.parser==="pinterest-keyword") && /^(?:in|www|uk|de|fr|jp)\.pinterest\.com$/.test(location.hostname) &&
      (pinKeywordRoute||rule.parser==="pinterest"&&(/^\/(?:[a-z]{2}\/)?(?:lens-search|visual-search|lens)(?:\/|$)/i.test(location.pathname)||
        /^\/(?:[a-z]{2}\/)?search\/pins(?:\/|$)/i.test(location.pathname)&&
        /[?&](?:lens|image_id|visual_search)=/i.test(location.search)))){
      for(const card of document.querySelectorAll(rule.itemSelector)){
        const link=card.matches("a[href*='/pin/']")?card:
          card.querySelector("a[href*='/pin/']")||card.closest("a[href*='/pin/']");
        if(!link)continue;
        let pinUrl;try{pinUrl=new URL(link.href,location.href);}catch{continue;}
        if(!/(^|\.)pinterest\.com$/i.test(pinUrl.hostname)||!/^\/pin\/\d+(?:\/|$)/.test(pinUrl.pathname))continue;
        const img=link.querySelector("img")||card.querySelector("img");
        if(!img)continue;
        const preview=img.currentSrc||img.getAttribute("src")||img.getAttribute("data-src")||"";
        const original=bestImageCandidate(img,img.getAttribute("data-original"),img.getAttribute("data-src"))||preview;
        const attrSize=(name)=>{const value=Number.parseInt(img.getAttribute(name)||"",10);return Number.isFinite(value)&&value>0?value:0;};
        // Prefer intrinsic decoded dimensions, then the provider's width/height
        // attributes. Rendered img.width/height can be clamped by extension CSS
        // and must not turn a full-size Pin into a false small-decoration filter.
        const w=img.naturalWidth||attrSize("width")||img.width||0,h=img.naturalHeight||attrSize("height")||img.height||0;
        if(w&&h&&(w<90||h<80))continue;
        add(preview||original,original,pinUrl.href,img.alt||img.title||"",w,h,"",img);
      }
    }
    // Reuse original ImgScope's strong idea (public result metadata) without
    // relying on its old private Bing endpoint. A "related search" thumbnail
    // is not an independently sourced visually similar photograph.
    if(rule.parser==="bing")for(const link of [...document.querySelectorAll(rule.itemSelector)].slice(0,450)){
      try{
        const raw=link.getAttribute("m")||link.getAttribute("data-m")||"";
        if(!raw||raw.length>32000)continue;
        const meta=JSON.parse(raw),img=link.querySelector("img");
        const preview=meta.turl||meta.thumbnailUrl||meta.thumbnail?.url||
          img?.currentSrc||img?.getAttribute("data-src")||img?.src||"";
        const original=meta.murl||meta.contentUrl||meta.mediaUrl||
          meta.originalUrl||meta.originalImage?.url||"";
        const source=meta.purl||meta.hostPageUrl||meta.pageUrl||meta.sourceUrl||"";
        add(preview||original,original||preview,source,
          meta.t||meta.name||meta.title||img?.alt||"",
          img?.naturalWidth||0,img?.naturalHeight||0,"",img);
      }catch{}
    }
    if (rule.parser === "yandex") document.querySelectorAll(rule.itemSelector).forEach((item) => {
      try {
        const raw=JSON.parse(item.getAttribute("data-bem")||"{}");
        const meta=raw["serp-item"]||Object.values(raw)[0]||{};
        const img=item.matches("img")?item:item.querySelector("img");
        const preview=img?.currentSrc||img?.getAttribute("data-src")||img?.src||
          meta?.thumb?.url||meta?.preview?.url||meta?.image?.url||"";
        const original=bestImageCandidate(img,meta.img_href,meta.du,meta.origUrl,
          meta.originalImage?.url,meta?.image?.url)||preview;
        add(preview||original,original,meta.detail_url||meta.url||item.querySelector("a[href]")?.href,
          meta.snippet?.title||meta.title||img?.alt,img?.naturalWidth||0,img?.naturalHeight||0,"",img);
      }catch{}
    });
    if (rule.parser === "yandex" && /^\/(?:images|gorsel)\/search(?:\/|$)/i.test(location.pathname)) {
      // Modern Yandex results can be serialized in HTML data-state while
      // the result grid remains empty or lazy-rendered.
      for (const node of document.querySelectorAll('[data-state]')) {
        const raw = node.getAttribute("data-state");
        if (!raw || raw.length < 100 || raw.length > 850000) continue;
        let state;
        try {
          const parsed=JSON.parse(raw);
          state=parsed?.initialState||parsed?.state||parsed;
        } catch { continue; }
        if (!state||typeof state!=="object") continue;
        const items=state.serpList?.items||state.imageSearch?.serpList?.items||
          state.images?.items;
        // The old ImgScope R2 handled keys/entities AND array/entity-only
        // states. The former JingSou branch dropped the latter two formats.
        let records=[];
        if(Array.isArray(items))records=items.slice(0,250);
        else if(Array.isArray(items?.keys)&&items?.entities)
          records=items.keys.slice(0,250).map(key=>items.entities[key]);
        else if(items?.entities&&typeof items.entities==="object")
          records=Object.values(items.entities).slice(0,250);
        for(const item of records){
          if(!item||typeof item!=="object")continue;
          const original=item.origUrl||item.img_href||item.viewerData?.img_href||
            item.originalImage?.url||item.du||"";
          const preview=typeof item.image==="string"?item.image:
            item.image?.url||item.thumb?.url||item.preview?.url||
            item.preview?.src||"";
          const source=item.viewerData?.url||item.detail_url||item.url||"";
          // Serialized dimensions are metadata, not actually loaded preview
          // pixels; real verification belongs to the gallery image loader.
          add(preview||original,original||preview,source,
            item.alt||item.title||item.snippet?.title||"",0,0);
        }
        const sites = state.cbirSites?.sites;
        if (Array.isArray(sites)) {
          for (const site of sites.slice(0, 150)) {
            const original = site?.originalImage?.url || "";
            const preview = site?.thumb?.url || original;
            // Serialized original dimensions are not decoded preview pixels.
            add(preview, original, site?.url || "", site?.title || "", 0, 0);
          }
        }
      }
    }
    // Cross-provider source-page recovery. Keep extraction scoped to the image's
    // own card; never infer a publisher from an unrelated neighbouring card.
    const sourcePageFromCard = (img, card, imageLinks = []) => {
      const values = [];
      const sourceAttributes = ["data-lpage","data-source-url","data-source-page","data-page-url",
        "data-original-page-url","data-landing-page","data-purl","data-host-page-url"];
      const metadataAttributes = ["m","data-m","data-bem","data-state"];
      const sourceKeys = /^(?:purl|detail_url|sourceurl|sourcepage|hostpageurl|pageurl|landingpageurl|originalpageurl|source)$/i;
      const nodes = [];
      for (let node = img || card, depth = 0; node && depth < 7; node = node.parentElement, depth++) {
        nodes.push(node);
        if (node === card) break;
      }
      const push = value => {
        if (typeof value === "string" && value.trim() && value.length <= 8192) values.push(value.trim());
      };
      for (const node of nodes) {
        for (const name of sourceAttributes) push(node.getAttribute?.(name));
        for (const name of metadataAttributes) {
          const raw = node.getAttribute?.(name);
          if (!raw || raw.length > 32000 || !/^[\[{]/.test(raw.trim())) continue;
          try {
            let visited = 0;
            const walk = (value, depth = 0) => {
              if (!value || typeof value !== "object" || depth > 5 || visited++ > 500) return;
              if (Array.isArray(value)) {
                for (const item of value.slice(0, 80)) walk(item, depth + 1);
                return;
              }
              for (const [key, item] of Object.entries(value).slice(0, 100)) {
                if (sourceKeys.test(key) && typeof item === "string") push(item);
                else if (item && typeof item === "object") walk(item, depth + 1);
              }
            };
            walk(JSON.parse(raw));
          } catch {}
        }
      }
      const ownLink = img?.closest?.("a[href]");
      if (ownLink?.href) push(ownLink.href);
      if (card?.querySelectorAll?.("img")?.length === 1) {
        for (const link of [...(card.querySelectorAll("a[href]") || [])].slice(0, 30)) push(link?.href);
      }
      const seen = new Set();
      for (const raw of values) {
        if (seen.has(raw)) continue;
        seen.add(raw);
        const candidates = [raw];
        try {
          const wrapped = new URL(raw, location.href);
          if (wrapped.username || wrapped.password) continue;
          if (/(^|\.)(?:bing\.com|google\.[a-z.]+|yandex\.[a-z.]+|ya\.ru|sogou\.com)$/.test(wrapped.hostname)) {
            for (const key of ["url","rurl","u","target","imgrefurl","purl","page","source","q"]) {
              const value = wrapped.searchParams.get(key);
              if (value && /^(?:https?:\/\/|\/\/)/i.test(value)) candidates.push(value);
            }
          }
        } catch {}
        for (const candidate of candidates) {
          const page = publisherPageUrl(candidate);
          if (!page) continue;
          const normalized = canonical(page);
          if (imageLinks.some(value => value && canonical(value) === normalized)) continue;
          return page;
        }
      }
      return "";
    };
    // Bing SBIIRP result pages and newer Yandex CBIR grids do not always use
    // the legacy a.iusc / .serp-item selectors. Read result card metadata
    // and visible media surfaces before allowing the generic page fallback.
    if (rule.parser === "bing" || rule.parser === "yandex") {
      const bing = rule.parser === "bing";
      const cards = bing
        ? document.querySelectorAll('a.iusc,[m],[data-m],[data-itemid],[class*="imgpt"],[class*="visual"][class*="result"]')
        : document.querySelectorAll('.serp-item,[data-bem],[class*="Cbir"],[class*="cbir"],[class*="serp"][class*="item"],[class*="Image"][class*="item"]');
      const backgroundUrl = (node) => {
        try { const css = getComputedStyle(node).backgroundImage || "";
          return css.match(/url\(["']?([^"')]+)["']?\)/i)?.[1] || "";
        } catch { return ""; }
      };
      const pick = (obj, names) => {
        if (!obj || typeof obj !== "object") return "";
        for (const name of names) if (typeof obj[name] === "string" && obj[name]) return obj[name];
        return "";
      };
      for (const card of [...cards].slice(0, 240)) {
        let meta = {};
        try {
          const raw = card.getAttribute("m") || card.getAttribute("data-m") || card.getAttribute("data-bem") || "{}";
          const parsed = JSON.parse(raw);
          meta = parsed["serp-item"] || parsed || {};
        } catch {}
        const img = card.matches("img") ? card : card.querySelector("img");
        const picture = img?.getAttribute("data-src") || img?.getAttribute("data-original") ||
          img?.getAttribute("data-lazy-src") || img?.currentSrc || img?.src;
        const preview = pick(meta, ["turl","thumb","previewUrl","preview","image","src"]) ||
          picture || backgroundUrl(card) || backgroundUrl(card.querySelector("[style]") || card);
        const original = bestImageCandidate(img,pick(meta, ["murl","img_href","origUrl","du","originalUrl","url"])) || preview;
        const pageCandidate = pick(meta, ["purl","detail_url","sourceUrl","source","hostPageUrl","pageUrl","landingPageUrl","originalPageUrl"]) ||
          card.closest("a[href]")?.href || card.querySelector("a[href]")?.href || "";
        const page = publisherPageUrl(pageCandidate) || sourcePageFromCard(img, card, [preview, original]);
        add(preview, original, page, meta.t || meta.title || img?.alt || "",
          img?.naturalWidth || img?.width || 0, img?.naturalHeight || img?.height || 0);
      }
    }
    // Adapter V2: recognize structured image records nested inside modern
    // Bing/Yandex result card metadata, not only their legacy flat fields.
    const bingCbir = rule.parser === "bing" && /(^|\.)bing\.com$/i.test(location.hostname) &&
      ((location.pathname === "/search" && /(?:[?&]bcid=|[?&]FORM=SBIIRP)/i.test(location.search)) ||
        /\/images\/search(?:byimage)?/i.test(location.pathname));
    const yandexCbir = rule.parser === "yandex" &&
      (/(^|\.)yandex\./i.test(location.hostname) || location.hostname === "ya.ru") &&
      /^\/(?:images|gorsel)\/search(?:\/|$)/i.test(location.pathname) &&
      /[?&](?:cbir_id|cbir_page|cbir_url|rpt|img_url|url)=/i.test(location.search);
    if (bingCbir || yandexCbir) {
      const cards = document.querySelectorAll(bingCbir
        ? "a.iusc,[m],[data-m],[data-itemid],[class*='imgpt']"
        : ".serp-item,[data-bem],[data-state],[class*='Cbir'],[class*='cbir']");
      const pick = (item, keys) => {
        if (!item || typeof item !== "object") return "";
        for (const key of keys) {
          const value = item[key];
          if (typeof value === "string" && /^(https?:\/\/|\/\/)/i.test(value)) return value;
          if (typeof value?.url === "string") return value.url;
        }
        return "";
      };
      const walk = (item, depth = 0) => {
        if (!item || typeof item !== "object" || depth > 6) return;
        if (Array.isArray(item)) return item.slice(0, 120).forEach(child => walk(child, depth + 1));
        const original = pick(item, ["murl","contentUrl","mediaUrl","origUrl","originalUrl","img_href","du","originalImage"]);
        const preview = pick(item, ["turl","thumbnailUrl","thumb","thumbnail","previewUrl","preview","image"]);
        const source = pick(item, ["purl","hostPageUrl","detail_url","sourceUrl","sourcePage","pageUrl"]);
        if (original || preview) add(preview || original, original || preview, source,
          String(item.title || item.t || "").slice(0, 200), 0, 0);
        for(const [name,value] of Object.entries(item).slice(0,50)){
          // These are navigation suggestions, not confirmed image matches.
          if(bingCbir&&["relatedSearches","imageBasedRelatedSearches"].includes(name))continue;
          if(value&&typeof value==="object")walk(value,depth+1);
        }
      };
      for (const card of [...cards].slice(0, 200)) for (const attr of ["m","data-m","data-bem","data-state"]) {
        const raw = card.getAttribute(attr);
        if (!raw || raw.length > 600000) continue;
        try { walk(JSON.parse(raw)); } catch {}
      }
    }
    // CBIR data-state payloads may contain result records directly or under
    // state/initialState; legacy serpList.keys is not always present.
    if(yandexCbir){
      const imageKeys=["origUrl","img_href","du","originalImage","murl"];
      const previewKeys=["thumb","thumbnail","preview","previewUrl","image","src"];
      const takeUrl=(obj,names)=>{
        for(const name of names){
          const value=obj?.[name];
          if(typeof value==="string"&&/^https?:\/\//i.test(value))return value;
          if(typeof value?.url==="string"&&/^https?:\/\//i.test(value.url))return value.url;
        }
        return "";
      };
      const walkState=(data,depth=0)=>{
        if(!data||depth>8||typeof data!=="object")return;
        if(Array.isArray(data)){for(const child of data.slice(0,250))walkState(child,depth+1);return;}
        const original=takeUrl(data,imageKeys);
        const preview=takeUrl(data,previewKeys);
        if(original||preview) add(preview||original,original||preview,
          takeUrl(data,["purl","detail_url","sourceUrl","sourcePage","url"]),
          data.title||data.alt||"");
        for(const value of Object.values(data).slice(0,90))walkState(value,depth+1);
      };
      for(const node of [...document.querySelectorAll("[data-state]")].slice(0,40)){
        const raw=node.getAttribute("data-state");
        if(!raw||raw.length>750000)continue;
        try{walkState(JSON.parse(raw));}catch{}
      }
    }
    const googleResults = /^(?:lens\.google\.com|(?:www\.)?google\.(?:com|com\.hk|co\.jp|co\.uk|de|fr|ca|com\.au))$/i.test(location.hostname) &&
      /^\/(?:v3\/)?(?:search|images)(?:\/|$)/i.test(location.pathname);
    const googlePreviews = new Set();
    const googleRealImage = raw => {
      const url=imageUrl(raw);
      return url&&!/(?:transparent|placeholder|spacer|blank)[._-]|^data:image\/svg/i.test(url)&&(!url.startsWith("data:")||url.length>180)?url:"";
    };
    const googlePreview = img => {
      const displayed=googleRealImage(img.currentSrc||img.getAttribute("src"));
      if(img.naturalWidth>1&&img.naturalHeight>1&&displayed)return displayed;
      const lazy=[img.getAttribute("data-src"),img.getAttribute("data-lazy-src"),img.getAttribute("data-original"),bestSrcsetUrl(img)].map(googleRealImage).find(Boolean);
      // An advertised remote image URL is a candidate even before decoding.
      // Never treat an empty/tiny inline placeholder as a photograph.
      return lazy||(/^https?:\/\//i.test(displayed)?displayed:"");
    };
    if (googleResults) {
      const googleLink = (raw, imageLinks) => {
        try {
          const link = new URL(raw, location.href);
          if (link.username || link.password) return "";
          const googleHost = /(^|\.)google\.[a-z.]+$/i.test(link.hostname);
          const targets = googleHost
            ? [link.searchParams.get("imgrefurl"),
               ...(link.pathname === "/url" ? [link.searchParams.get("url"), link.searchParams.get("q")] : [])]
            : [link.href];
          for (let target of targets.filter(value => typeof value === "string" && value.trim())) {
            target = target.trim();
            for (let depth = 0; depth < 2 && !/^(?:https?:\/\/|\/\/)/i.test(target); depth++) {
              try { target = decodeURIComponent(target); } catch { break; }
            }
            if (!/^(?:https?:\/\/|\/\/)/i.test(target)) continue;
            const page = new URL(target, location.href);
            if (page.username || page.password || imageLinks.includes(page.href) ||
                /\.(?:avif|webp|jpe?g|png|gif|bmp|tiff?|svg)$/i.test(page.pathname) ||
                /(^|\.)(?:gstatic\.com|googleusercontent\.com)$/i.test(page.hostname)) continue;
            const accepted = publisherPageUrl(page.href);
            if (accepted) return accepted;
          }
          return "";
        } catch { return ""; }
      };
      const googleLinksForImage = (img, card, ownLink, imageLinks) => {
        const cardImages = card?.querySelectorAll?.("img") || [];
        const cardLinks = [...(card?.querySelectorAll?.("a[href]") || [])].slice(0, 60);
        const candidates = [...new Set([ownLink, ...cardLinks].filter(Boolean))];
        const normalizedImages = new Set((imageLinks || []).map(value => {
          try { const url = new URL(value, location.href); url.hash = ""; return url.href; }
          catch { return ""; }
        }).filter(Boolean));
        return candidates.filter(link => {
          try {
            const url = new URL(link.href, location.href);
            if (url.username || url.password) return false;
            const googleHost = /(^|\.)google\.[a-z.]+$/i.test(url.hostname);
            if (googleHost) {
              const rawImage = url.searchParams.get("imgurl");
              if (rawImage) {
                const image = new URL(rawImage, location.href);
                image.hash = "";
                if (normalizedImages.has(image.href)) return true;
                // The own anchor is a fallback only when the observed image URL
                // is itself a Google proxy; a conflicting external URL is rejected.
                const hasExternalImageEvidence = [...normalizedImages].some(value => {
                  try {
                    const observed = new URL(value);
                    const labels = observed.hostname.toLowerCase().split(".");
                    return !labels.some(label => label === "google" || label === "gstatic" || label === "googleusercontent");
                  } catch { return true; }
                });
                return link === ownLink && !hasExternalImageEvidence;
              }
              // Without an image binding, a wrapper is only safe on a single-image card.
              return cardImages.length === 1;
            }
            // A direct publisher link is scoped to the image's own anchor, or to a
            // single-image card. Never borrow an unrelated sibling image's link.
            return link === ownLink || cardImages.length === 1;
          } catch { return false; }
        });
      };
      const googleSourcePage = (img, card, links, imageLinks, wrapped) => {
        const values = [wrapped?.href, img?.getAttribute?.("data-lpage"),
          card?.getAttribute?.("data-lpage")];
        const sourceAttributes = ["data-lpage", "data-source-url", "data-source-page",
          "data-page-url", "data-original-page-url", "data-landing-page"];
        const metadataAttributes = ["data-m", "m", "data-bem", "data-state"];
        const sourceKeys = /^(?:imgrefurl|purl|pageurl|sourceurl|hostpageurl|landingpageurl|lpage|sourcepage|originalpageurl)$/i;
        const nodes = [];
        for (let node = img, depth = 0; node && depth < 7; node = node.parentElement, depth++) {
          nodes.push(node);
          if (node === card) break;
        }
        for (const node of nodes) {
          for (const name of sourceAttributes) {
            const value = node.getAttribute?.(name);
            if (value) values.push(value);
          }
          for (const name of metadataAttributes) {
            const raw = node.getAttribute?.(name);
            if (!raw || raw.length > 32000 || !/^[\[{]/.test(raw.trim())) continue;
            try {
              const parsed = JSON.parse(raw);
              let visited = 0;
              const walk = (value, depth = 0) => {
                if (!value || typeof value !== "object" || depth > 5 || visited++ > 500) return;
                if (Array.isArray(value)) {
                  for (const item of value.slice(0, 80)) walk(item, depth + 1);
                  return;
                }
                for (const [key, item] of Object.entries(value).slice(0, 100)) {
                  if (sourceKeys.test(key) && typeof item === "string") values.push(item);
                  else if (item && typeof item === "object") walk(item, depth + 1);
                }
              };
              walk(parsed);
            } catch {}
          }
          if (node.querySelectorAll?.("img").length === 1) {
            for (const link of [...(node.querySelectorAll?.("a[href]") || [])].slice(0, 30)) {
              if (link?.href) values.push(link.href);
            }
          }
        }
        for (const link of links || []) if (link?.href) values.push(link.href);
        const seen = new Set();
        for (const value of values) {
          if (typeof value !== "string" || !value.trim() || seen.has(value)) continue;
          seen.add(value);
          const page = googleLink(value, imageLinks);
          if (page) return page;
        }
        return "";
      };
      for (const img of [...document.querySelectorAll("img")].slice(0, 500)) {
        const preview = engineId.startsWith("google-lens")?googlePreview(img):img.currentSrc||img.src;
        const ownLink = img.closest("a[href]");
        const card = img.closest("[data-docid],[data-ri],[data-result-index],[data-lpage],article");
        const imageLinks = [absolute(preview), absolute(bestImageCandidate(img, ""))].filter(Boolean);
        const distinctLinks = googleLinksForImage(img, card, ownLink, imageLinks);
        const wrapped = distinctLinks.map(link => {
          try { return new URL(link.href, location.href); } catch { return null; }
        }).find(link => link && /(^|\.)google\.[a-z.]+$/i.test(link.hostname) &&
          (link.searchParams.has("imgrefurl") || link.searchParams.has("imgurl")));
        const original = engineId.startsWith("google-lens")?(googleRealImage(wrapped?.searchParams.get("imgurl"))||googleRealImage(img.getAttribute("data-original"))||googleRealImage(bestSrcsetUrl(img))||preview):(bestImageCandidate(img,wrapped?.searchParams.get("imgurl"))||preview);
        if(!preview&&!original)continue;
        const source = googleSourcePage(img, card, distinctLinks, imageLinks, wrapped);
        if (!source && !wrapped) continue;
        if (preview) googlePreviews.add(preview);
        add(preview, original, source, img.alt || img.title, img.naturalWidth || img.width, img.naturalHeight || img.height,"",img);
      }
    }
    if (engineId === "baidu-images" && rule.parser === "baidu" && location.hostname === "image.baidu.com" && /^\/search\/index\/?$/i.test(location.pathname)) {
      for(const item of document.querySelectorAll(rule.itemSelector)){
        const img=item.matches("img")?item:item.querySelector("img");
        const link=item.matches("a[href]")?item:item.querySelector("a[href]")||item.closest("a[href]");
        const preview=img?.currentSrc||img?.getAttribute("src")||img?.getAttribute("data-src")||"";
        const original=bestImageCandidate(img,item.getAttribute("data-objurl"),item.getAttribute("data-imgurl"),
          img?.getAttribute("data-original"),img?.getAttribute("data-full"))||preview;
        const source=publisherPageUrl(link?.href||"");
        if(!preview||!source)continue;
        add(preview,original,source,img.alt||img.title||"",img.naturalWidth||img.width||0,
          img.naturalHeight||img.height||0,item.innerText||"",img);
      }
    }
    if (rule.parser === "sogou-images" && location.hostname === "pic.sogou.com" && /^\/pics\/?$/i.test(location.pathname)) {
      for(const item of document.querySelectorAll(rule.itemSelector)){
        const img=item.querySelector("img"),link=item.matches("a[href]")?item:item.querySelector("a[href]");
        const preview=img?.currentSrc||img?.getAttribute("src")||img?.getAttribute("data-src")||"";
        const original=bestImageCandidate(img,img?.getAttribute("data-original"),img?.getAttribute("data-full"),
          img?.getAttribute("data-src"))||preview;
        const source=publisherPageUrl(link?.href||"");
        if(!preview||!source)continue;
        add(preview,original,source,img.alt||img.title||"",img.naturalWidth||img.width||0,
          img.naturalHeight||img.height||0,item.innerText||"",img);
      }
    }
    if (rule.parser === "so-images" && location.hostname === "image.so.com" && /^\/i\/?$/i.test(location.pathname)) {
      for(const item of document.querySelectorAll(rule.itemSelector)){
        const img=item.querySelector("img"),link=item.matches("a[href]")?item:item.querySelector("a[href]");
        const preview=img?.currentSrc||img?.getAttribute("src")||img?.getAttribute("data-src")||"";
        const original=bestImageCandidate(img,img?.getAttribute("data-original"),img?.getAttribute("data-full"),
          img?.getAttribute("data-src"))||preview;
        const source=publisherPageUrl(link?.href||"");
        if(!preview||!source)continue;
        add(preview,original,source,img.alt||img.title||"",img.naturalWidth||img.width||0,
          img.naturalHeight||img.height||0,item.innerText||"",img);
      }
    }
    if (engineId === "baidu" && rule.parser === "baidu") document.querySelectorAll(rule.itemSelector).forEach((item) => {
      const img=item.matches("img")?item:item.querySelector("img");
      const preview=img?.currentSrc||img?.getAttribute("src")||img?.getAttribute("data-src")||"";
      const original=bestImageCandidate(img,item.getAttribute("data-objurl")||item.getAttribute("data-imgurl"))||preview;
      const link=item.matches("a[href]")?item:item.closest("a[href]")||item.querySelector("a[href]");
      const source=publisherPageUrl(link?.href||"");
      if(!preview||!source)return;
      add(preview,original,source,img?.alt,img?.naturalWidth,img?.naturalHeight,"",img);
    });
    if (rule.parser === "tineye") document.querySelectorAll(rule.itemSelector).forEach((item) => {
      const img=item.querySelector("img"),links=[...item.querySelectorAll("a[href]")];
      const linkOriginal=links.map(link=>link.href).find(href=>/\.(?:jpe?g|png|webp|gif|bmp|tiff?)(?:$|[?#])/i.test(href));
      const preview=img?.currentSrc||img?.getAttribute("src")||"";
      const original=bestImageCandidate(img,linkOriginal)||preview;
      const source=links.map(link=>publisherPageUrl(link.href)).find(Boolean)||"";
      if(preview||original)add(preview||original,original,source,img?.alt||img?.title||"",
        img?.naturalWidth||img?.width||0,img?.naturalHeight||img?.height||0,item.innerText||"",img);
    });
    // SauceNAO HTML result cards use resulttable/resultimage/resultcontent.
    // This is a site-specific parser: upload preview, page chrome and logos are
    // never considered because only complete resulttable records are accepted.
    if (rule.parser === "saucenao" && location.hostname === "saucenao.com" && location.pathname === "/search.php") {
      for (const item of document.querySelectorAll(rule.itemSelector)) {
        const img=item.querySelector(".resultimage img");
        const content=item.querySelector(".resultcontent");
        const titleNode=content?.querySelector(".resulttitle");
        const sourceLink=titleNode?.querySelector("a[href]")||content?.querySelector("a[href]");
        const similarity=(item.querySelector(".resultsimilarityinfo")?.textContent||"").trim();
        const preview=img?.currentSrc||img?.getAttribute("src")||img?.getAttribute("data-src")||"";
        if(!preview||!sourceLink?.href)continue;
        const source=publisherPageUrl(sourceLink.href);
        if(!source)continue;
        const title=(titleNode?.textContent||img.alt||img.title||"").trim();
        const original=img.getAttribute("data-original")||img.getAttribute("data-full")||preview;
        add(preview,original,source,title,img.naturalWidth||img.width||0,img.naturalHeight||img.height||0,
          [similarity,item.querySelector(".resultimage")?.getAttribute("title")||"",item.innerText||""].join(" "),img);
      }
    }
    // Ascii2D has a two-mode result view (color / feature). Parse only the
    // documented div.row.item-box result records; mode links are not pages.
    if (rule.parser === "ascii2d" && location.hostname === "ascii2d.net" && /^\/search\//i.test(location.pathname)) {
      for (const item of document.querySelectorAll(rule.itemSelector)) {
        const img=item.querySelector("img");
        const preview=img?.currentSrc||img?.getAttribute("src")||img?.getAttribute("data-src")||"";
        if(!preview)continue;
        const details=item.querySelector("div.detail-box.gray-link");
        const links=[...(details?.querySelectorAll("a[href]")||[])];
        const backup=item.querySelector("div.pull-xs-right > a[href]");
        if(!details&&!publisherPageUrl(backup?.href||""))continue;
        const source=links.map(link=>publisherPageUrl(link.href)).find(Boolean)||publisherPageUrl(backup?.href||"");
        const title=(links[0]?.textContent||details?.querySelector("h6")?.textContent||item.querySelector("h6")?.textContent||"").trim();
        const original=img.getAttribute("data-original")||img.getAttribute("data-full")||preview;
        const hash=item.querySelector("div.hash")?.textContent||"";
        const detail=item.querySelector("small")?.textContent||"";
        add(preview,original,source,title,img.naturalWidth||img.width||0,img.naturalHeight||img.height||0,
          [hash,detail,details?.innerText||"",links.map(link=>publisherPageUrl(link.href)).filter(Boolean).join(" ")].join(" "),img);
      }
    }
    // IQDB primary matches are tables after the first (query-image) table;
    // #more1 contains additional low-similarity matches in the same document.
    if (rule.parser === "iqdb" && location.hostname === "iqdb.org" && (location.pathname === "/"||location.pathname === "/index.php")) {
      const primary=[...document.querySelectorAll("#pages > div > table")].slice(1);
      const additional=[...document.querySelectorAll("#more1 > div.pages > div > table")];
      for (const table of [...primary,...additional]) {
        let rows=[...table.querySelectorAll("tr")];
        if(rows.length>=5&&rows[0].querySelector("th")){
          const heading=(rows[0].querySelector("th")?.textContent||"").trim();
          if(/no relevant matches/i.test(heading))continue;
          rows=rows.slice(1);
        }
        if(rows.length<4)continue;
        const firstCell=rows[0].querySelector("td");
        const link=firstCell?.querySelector("a[href]");
        const img=link?.querySelector("img");
        const preview=img?.getAttribute("src")||img?.getAttribute("data-src")||"";
        if(!preview)continue;
        const sourceRow=rows[1];
        const sourceLabels=[...sourceRow.querySelectorAll("img")].map(node=>node.getAttribute("alt")||node.getAttribute("title")||"").filter(Boolean);
        const otherSources=[...sourceRow.querySelectorAll("td > a[href]")].map(node=>publisherPageUrl(node.href)).filter(Boolean);
        const size=(rows[2].querySelector("td")?.textContent||"").trim();
        const similarity=(rows[3].querySelector("td")?.textContent||"").trim();
        const source=publisherPageUrl(link?.href||"");
        const heading=(table.querySelector("tr th")?.textContent||"").trim();
        const title=heading||sourceLabels.join(" / ")||sourceRow.textContent.trim()||"IQDB match";
        add(preview,preview,source,title,img.naturalWidth||img.width||0,img.naturalHeight||img.height||0,
          [sourceLabels.join(" / "),otherSources.join(" "),size,similarity,sourceRow.textContent||""].join(" "),img);
      }
    }
    if (rule.parser === "lenso" && /^(?:www\.)?lenso\.ai$/.test(location.hostname) &&
        /^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?results\/[a-z0-9_-]+\/?$/i.test(location.pathname)) document.querySelectorAll(rule.itemSelector).forEach((item) => {
      // Result selectors can match the image itself, not just its card parent.
      const img=item.matches("img")?item:item.querySelector("img");
      if(!img)return;
      const link=img.closest("a[href]")||item.closest("a[href]")||item.querySelector("a[href]");
      const preview=img.currentSrc||img.getAttribute("src")||img.getAttribute("data-src")||"";
      const original=bestImageCandidate(img,img.getAttribute("data-original"),img.getAttribute("data-full"))||preview;
      const references = [item.getAttribute?.("data-source-url"), item.getAttribute?.("data-page-url"), item.getAttribute?.("data-source-page"),
        link?.getAttribute?.("data-source-url"), link?.href];
      const source = references.map(raw => {
        if (!raw) return "";
        const direct = publisherUrl(raw);
        if (direct) return direct;
        try {
          const redirect = new URL(raw, location.href);
          if (!/^(?:www\.)?lenso\.ai$/.test(redirect.hostname)) return "";
          for (const key of ["sourceUrl","source_url","pageUrl","page_url","url"]) {
            const target = redirect.searchParams.get(key);
            if (/^https?:\/\//i.test(target || "") && publisherUrl(target)) return publisherUrl(target);
          }
        } catch {}
        return "";
      }).find(raw => raw && !/\.(?:png|jpe?g|webp|avif|gif)$/i.test(new URL(raw).pathname));
      add(preview||original,original,source||"",img.alt||img.title,
        img.naturalWidth||img.width||0,img.naturalHeight||img.height||0,"",img);
    });
    // S61–S63: these provider adapters have only source-derived DOM hints.
    // Do not treat arbitrary recommendations, hidden cards or a route alone
    // as reverse-search evidence. A SPA may legitimately render a grid in place.
    if (sourceScopedDesign) {
      const hosts=engineId==="znzmo-visual"?["su.znzmo.com"]:engineId==="jjkjnet-visual"?["www.jjkjnet.com"]:["pic.sogou.com","image.sogou.com"];
      if(location.protocol!=="https:"||location.username||location.password||location.port||!hosts.includes(location.hostname)||/\/(?:login|signin|signup|register|account|captcha)(?:[./]|$)/i.test(location.pathname))return [];
      if(engineId==="sogou-visual"&&!/^\/ris(?:\/|$)/i.test(location.pathname))return [];
      const visible=n=>!n.closest("[hidden],[inert],[aria-hidden=true]")&&n.getClientRects().length>0&&getComputedStyle(n).visibility!=="hidden";
      const images=new Set();
      for(const card of document.querySelectorAll(rule.itemSelector||":not(*)")){
        if(!visible(card))continue;
        if(engineId==="sogou-visual"){
          if(card.matches("img"))images.add(card);else for(const img of card.querySelectorAll("img"))images.add(img);
        }else for(const img of card.querySelectorAll("a[href] img"))images.add(img);
      }
      for(const img of images){
        if(!visible(img)||/logo|avatar|favicon|upload[-_ ]?preview|query[-_ ]?image/i.test([img.getAttribute("src"),img.className,img.alt,img.parentElement?.className].join(" ")))continue;
        const w=img.naturalWidth||img.width||0,h=img.naturalHeight||img.height||0;
        if(w<90||h<70)continue;
        const preview=img.currentSrc||img.getAttribute("src")||img.getAttribute("data-src")||"";
        const original=bestImageCandidate(img,img.getAttribute("data-original"))||preview;
        add(preview||original,original,img.closest("a[href]")?.href,img.alt||img.title,w,h,"",img);
      }
      return [...found.values()];
    }
    const is3d66 = engineId === "3d66-image";
    if (is3d66 && !(
      location.hostname === "www.3d66.com" && /^\/sotu\/search_result\/index(?:\/|$)/.test(location.pathname) &&
      new URLSearchParams(location.search).has("file_img")
    )) return [];
    const requiresStructuredResults = /^(google-lens|yandex|bing-visual|pinterest-lens|saucenao|ascii2d|iqdb|tineye)/.test(engineId) || engineId === "lenso";
    const strictStructuredResults = /^(?:saucenao|ascii2d|iqdb|tineye)$/.test(engineId);
    // Site markup changes often before an adapter selector is updated. Once
    // the URL itself proves that an upload has reached a result view, retain a
    // conservative generic fallback instead of presenting a blank gallery.
    // On the upload landing page we still reject generic images completely.
    const pathAndQuery = `${location.pathname}${location.search}`;
    const confirmedResultView = (engineId.startsWith("google-lens") && /\/search|ep=gisbubb|vsrid=/i.test(pathAndQuery)) ||
      (engineId.startsWith("yandex") && /\/(?:images|gorsel)\/search|rpt=imageview/i.test(pathAndQuery)) ||
      (/^bing-visual(?:-(?:us|uk|de|fr|jp|ca|au|hk))?$/.test(engineId) && (/[?&](insights|iss=sbi|cbir=sbi)/i.test(location.search) || (/[?&]bcid=[^&]+/i.test(location.search) && /[?&]FORM=SBIIRP/i.test(location.search)) || (/FORM=SBIRDI/i.test(location.search) && /视觉匹配项|视觉搜索|visual matches|pages with this image/i.test(document.body?.innerText || ""))) ||
      (/^pinterest-lens(?:-(?:us|uk|de|fr|jp))?$/.test(engineId) && found.size>0 && /^\/(?:[a-z]{2}\/)?(?:lens-search|search|visual-search|lens)(?:\/|$)/i.test(location.pathname)));
    if (!strictStructuredResults && rule.parser!=="pinterest-keyword" && !/^pinterest-lens(?:-(?:us|uk|de|fr|jp))?$/.test(engineId) && engineId !== "lenso" && (!requiresStructuredResults || found.size || confirmedResultView)) document.querySelectorAll("img").forEach((img) => { if (parsedBingKeywordNodes.has(img) || googlePreviews.has(img.currentSrc || img.src) || (is3d66 && absolute(img.currentSrc || img.src) === absolute(new URLSearchParams(location.search).get("file_img")))) return; const width=img.naturalWidth||img.width||Number(img.getAttribute("width"))||0, height=img.naturalHeight||img.height||Number(img.getAttribute("height"))||0; const preview=googleResults&&engineId.startsWith("google-lens")?googlePreview(img):img.currentSrc||img.getAttribute("src")||img.getAttribute("data-src")||img.getAttribute("data-lazy-src")||bestSrcsetUrl(img)||img.src; if(!preview)return; const original=(googleResults&&engineId.startsWith("google-lens")?(googleRealImage(img.getAttribute("data-original"))||googleRealImage(bestSrcsetUrl(img))):bestImageCandidate(img))||preview; const hasDistinctOriginal=Boolean(original&&preview&&absolute(original)!==absolute(preview)); if ((width<100||height<80||width*height<16000)&&!hasDistinctOriginal) return; const link=img.closest("a[href]"); if (/logo|icon|avatar|sprite|favicon|emoji/i.test(`${img.src} ${img.className} ${img.alt}`)) return; add(preview||original, original, googleResults ? "" : link?.href, img.alt || img.title, width, height, (img.closest("article,figure,li,[role=listitem],.image-item,.result-item")?.innerText||"").slice(0,600),img); });
    // Preserve the scroll position for incremental loads: returning to the top
    // on every sampling pass previously prevented scrolling past first-page items.
    if(shouldPrimeScroll)window.scrollTo({ top: 0, behavior: "instant" });
    return [...found.values()];
  }}));
  if(expectedUrl&&!Array.isArray(result))throw Error("RESULT_PARSE_INVALID");
  return result || [];
}

// P1/P0 diagnostic snapshot: counts only. Never export page image URLs,
// uploaded image bytes, keywords, or authentication-related query strings.
async function inspectCollectorSnapshot(tabId, engine) {
  try {
    const [{result}] = await chrome.scripting.executeScript({
      target:{tabId},args:[engine.id],func:(engineId)=>{
        const positive=(img)=>{
          const w=img.naturalWidth||img.width||0,h=img.naturalHeight||img.height||0;
          return w>=100&&h>=80&&w*h>=16000;
        };
        const domImages=document.querySelectorAll("img");
        const mediaCards=document.querySelectorAll(
          "a.iusc,[m],[data-m],[data-bem],.serp-item,[class*='Cbir'],[class*='cbir'],[data-itemid],.resulttable,div.row.item-box,#pages > div > table"
        );
        let cssMedia=0,embeddedYandex=0;
        for(const node of document.querySelectorAll("[style*='background']")) {
          if(cssMedia>=1000) break;
          if(/url\(/.test(node.style.backgroundImage||""))cssMedia++;
        }
        if(engineId.startsWith("yandex"))for(const node of document.querySelectorAll("[data-state]")){
          const raw=node.getAttribute("data-state")||"";
          if(raw.length<100)continue;
          try{
            const data=JSON.parse(raw)?.initialState;
            embeddedYandex+=(data?.serpList?.items?.keys?.length||0)+(data?.cbirSites?.sites?.length||0);
          }catch{}
          if(embeddedYandex>=1000)break;
        }
        return {pageHost:location.hostname,route:location.pathname,
          visibleImages:[...domImages].filter(positive).length,
          rawImages:domImages.length,mediaCards:mediaCards.length,
          cssMedia,embeddedYandex};
      }});
    return result||null;
  }catch(error){return {inspectionError:String(error?.message||error).slice(0,120)};}
}

function identifyCollectionFailure(snapshot, parsedCount, mergedCount, visibleCount) {
  if(!snapshot)return "SNAPSHOT_UNAVAILABLE";
  if(snapshot.inspectionError)return "PAGE_INSPECTION_FAILED";
  if((snapshot.visibleImages||0)+(snapshot.mediaCards||0)+(snapshot.cssMedia||0)+(snapshot.embeddedYandex||0)===0)return "RESULT_PAGE_NO_MEDIA";
  if(parsedCount===0)return "RESULT_PARSE_EMPTY";
  if(mergedCount===0)return "DEDUP_ALL";
  if(visibleCount===0)return "FILTERED_ALL";
  return "OK";
}

async function collectLensViewportBatches(tabId,engine,{primeScroll=true,resumeSweep=false,onIntermediate=null,expectedUrl=null,documentId=null}={}){
  const expected=expectedUrl||(await requireCollectorTab(tabId)).url;
  const verify=async()=>{
    if(!JingSouResultReadiness.resultRoute(engine.id,expected)||(await requireCollectorTab(tabId)).url!==expected)
      throw Error("RESULT_CONTEXT_CHANGED");
  };
  const found=new Map(),wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const take=async()=>{
    await verify();
    const images=await collectImagesFromTab(tabId,engine,{primeScroll:false,expectedUrl,documentId});
    await verify();
    const fresh=[];
    for(const image of images){
      if(!image||(image.engineId&&image.engineId!==engine.id))continue;
      const key=JingSouSearchContinuation.identity(image);
      if(key){if(!found.has(key)){found.set(key,image);fresh.push(image);}else found.set(key,JingSouSearchContinuation.joinProvenance(found.get(key),image));}
    }
    if(fresh.length&&onIntermediate)await onIntermediate(fresh);
    return fresh.length;
  };
  const move=async rewind=>{
    await verify();
    const [{result}]=await executePageScript(tabId,{expectedUrl,documentId},{
      target:{tabId},args:[rewind,expected],func:(rewind,url)=>{
        if(location.href!==url)throw Error("RESULT_CONTEXT_CHANGED");
        const doc=document.scrollingElement||document.documentElement;
        const candidates=[...new Set([doc,...document.querySelectorAll("main,[role=main],[style*='overflow'],[class*='scroll']")])];
        const score=node=>{
          const count=[...node.querySelectorAll("img")].filter(img=>{
            const r=img.getBoundingClientRect();return r.width>=90&&r.height>=70;
          }).length;
          return count*100000+Math.min(99999,node.scrollHeight-node.clientHeight);
        };
        const root=candidates.filter(Boolean).filter(node=>node.scrollHeight>node.clientHeight+80&&
          (node===doc||/auto|scroll/.test(getComputedStyle(node).overflowY))).sort((a,b)=>score(b)-score(a))[0];
        if(!root)return {moved:false,atEnd:true};
        const before=root.scrollTop,viewport=root.clientHeight||innerHeight||700;
        root.scrollTop=rewind?0:Math.min(root.scrollHeight-viewport,before+Math.max(1,Math.round(viewport*.72)));
        root.dispatchEvent(new Event("scroll",{bubbles:true}));
        return {moved:Math.abs(root.scrollTop-before)>1,atEnd:root.scrollTop>=root.scrollHeight-viewport-3};
      }});
    await verify();
    return result||{moved:false,atEnd:true};
  };
  await take();
  if(primeScroll||resumeSweep){
    if(primeScroll&&(await move(true)).moved){await wait(850);await take();}
    let stalled=0;
    for(let step=0;step<32;step++){
      const movement=await move(false);
      await wait(850);
      let added=await take();
      // A stable scroll offset or DOM count does not prove lazy images are loaded.
      if(!added||movement.atEnd){await wait(1100);added+=await take();}
      stalled=added?0:stalled+1;
      if(stalled>=3&&(!movement.moved||movement.atEnd))break;
    }
    await wait(1400);await take();
  }
  if(!found.size)throw Error(engine.name+" 结果页未采集到图片");
  return [...found.values()];
}

// Google Lens may virtualize previous screens. Preserve each slice before
// scrolling it out of the DOM, rather than jumping to the bottom first.
async function collectGoogleLensSweep(tabId,engine,{primeScroll=true,resumeSweep=false,onIntermediate=null,expectedUrl=null,documentId=null}={}){
  const isLens=engine.id.startsWith("google-lens");
  if(isLens)return collectLensViewportBatches(tabId,engine,{primeScroll,resumeSweep,onIntermediate,expectedUrl,documentId});
  const sweepLimit=14;
  const found=new Map();
  const take=async()=>{
    const images=await collectImagesFromTab(tabId,engine,{primeScroll:false,expectedUrl,documentId});
    const fresh=[];
    for(const image of images){
      if(!image||(image.engineId&&image.engineId!==engine.id))continue;
      const key=JingSouSearchContinuation.identity(image);
      if(key){if(!found.has(key)){found.set(key,image);fresh.push(image);}else found.set(key,JingSouSearchContinuation.joinProvenance(found.get(key),image));}
    }
    if(fresh.length&&onIntermediate)await onIntermediate(fresh);
    return fresh.length;
  };
  // Always capture the currently visible cards before interacting with scroll.
  await take();
  if(primeScroll||resumeSweep){
    if(/^pinterest-lens(?:-(?:us|uk|de|fr|jp))?$/.test(engine.id) && !found.size) throw Error("Pinterest Lens 尚未显示有效 Pin 图片结果");
    let stalled=0;
    for(let step=0;step<sweepLimit;step++){
      const scrollUrl=(await requireCollectorTab(tabId)).url;
      const run=documentId?async(_tab,operation)=>operation():executeReadAfterNavigation;
      const [{result:movement}]=await run(tabId,async()=>{
        if((await requireCollectorTab(tabId)).url!==scrollUrl)throw Error("RESULT_CONTEXT_CHANGED");
        return executePageScript(tabId,{expectedUrl,documentId},{
        target:{tabId},func:()=>{
          const candidates=[document.scrollingElement||document.documentElement,
            ...document.querySelectorAll("main,[role=main],[style*='overflow'],[class*='scroll']")];
          const scrollables=candidates.filter(Boolean).filter(node=>{
            const style=getComputedStyle(node);
            return node.scrollHeight>node.clientHeight+80&&
              (node===document.scrollingElement||node===document.documentElement||/auto|scroll/.test(style.overflowY));
          });
          const root=scrollables.sort((a,b)=>(b.scrollHeight-b.clientHeight)-(a.scrollHeight-a.clientHeight))[0];
          if(!root)return {moved:false,atEnd:true};
          const before=root.scrollTop;
          const viewport=root.clientHeight||innerHeight||700;
          root.scrollTop=Math.min(root.scrollHeight-viewport,before+Math.max(320,Math.round(viewport*0.72)));
          root.dispatchEvent(new Event("scroll",{bubbles:true}));
          return {moved:root.scrollTop>before+1,
            atEnd:root.scrollTop>=root.scrollHeight-viewport-3};
        }});},{attempts:3,delayMs:400});
      if((await requireCollectorTab(tabId)).url!==scrollUrl)throw Error("RESULT_CONTEXT_CHANGED");
      await new Promise(resolve=>setTimeout(resolve,600));
      let added=await take();
      if(!added||movement?.atEnd){await new Promise(resolve=>setTimeout(resolve,900));added+=await take();}
      stalled=added?0:stalled+1;
      // A transient no-new frame is not the end of a lazy results grid.
      if(stalled>=3&&(!movement?.moved||movement?.atEnd))break;
    }
    // Give late image cards one final opportunity to load.
    await new Promise(resolve=>setTimeout(resolve,900));
    await take();
  }
  if(!found.size)throw Error(engine.name+" 结果页未采集到图片");
  return [...found.values()];
}

async function collectImagesWithStability(tabId, engine, {primeScroll=true,resumeSweep=false,onIntermediate=null,expectedUrl=null,documentId=null}={}) {
  // Dynamic result sites can virtualize away earlier cards.
  // Reuse the tested viewport collector, with a shorter limit for non-Lens.
  if(/^(google-lens|bing-visual|yandex|lenso|pinterest-lens)/.test(engine.id))
    return collectGoogleLensSweep(tabId,engine,{primeScroll,resumeSweep,onIntermediate,expectedUrl,documentId});
  // Virtualized result grids can remove previously seen DOM cards while scrolling.
  // Union the three bounded sampling passes, rather than keeping only one snapshot.
  const accumulated=new Map();
  const delays=[0,1200,2600];
  for(let round=0;round<delays.length;round++){
    if(delays[round])await new Promise(resolve=>setTimeout(resolve,delays[round]));
    const images=await collectImagesFromTab(tabId,engine,{primeScroll:primeScroll&&round===0,expectedUrl,documentId});
    const fresh=[];
    for(const image of images){
      if(!image||(image.engineId&&image.engineId!==engine.id))continue;
      const key=JingSouSearchContinuation.identity(image);
      if(!key)continue;
      if(!accumulated.has(key)){accumulated.set(key,image);fresh.push(image);}
      else accumulated.set(key,JingSouSearchContinuation.joinProvenance(accumulated.get(key),image));
    }
    if(fresh.length&&onIntermediate)await onIntermediate(fresh);
    // One unchanged sample does not prove the last lazy batch has loaded.
    // Take all three bounded samples, without additional scroll interactions.
  }
  if(!accumulated.size)throw new Error("页面已加载，但暂未采集到可下载的搜索结果");
  return [...accumulated.values()];
}

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !tab.url?.startsWith("http")) throw new Error("当前页面不支持此操作");
  return tab;
}

async function startAreaCapture() {
  const tab = await getActiveTab();
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["selection.js"] });
}

async function finishAreaCapture(rect, tab) {
  if (!tab?.windowId || !rect?.width || !rect?.height) throw new Error("截图区域无效");
  const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, { format: "png" });
  const blob = await (await fetch(dataUrl)).blob();
  const bitmap = await createImageBitmap(blob);
  const scaleX = bitmap.width / rect.viewportWidth;
  const scaleY = bitmap.height / rect.viewportHeight;
  const width = Math.max(1, Math.round(rect.width * scaleX));
  const height = Math.max(1, Math.round(rect.height * scaleY));
  const canvas = new OffscreenCanvas(width, height);
  canvas.getContext("2d").drawImage(bitmap, Math.round(rect.x * scaleX), Math.round(rect.y * scaleY), width, height, 0, 0, width, height);
  const cropped = await canvas.convertToBlob({ type: "image/png" });
  const captureDataUrl = await blobToDataUrl(cropped);
  await chrome.storage.local.set({ pendingCapture: { dataUrl: captureDataUrl, createdAt: Date.now() } });
  try { await chrome.action.openPopup(); } catch { await chrome.tabs.create({ url: chrome.runtime.getURL("capture.html") }); }
}

async function blobToDataUrl(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 8192) binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  return `data:${blob.type};base64,${btoa(binary)}`;
}

function googleResultEngine(rawUrl) {
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== "https:" || !/^\/(?:v3\/)?(?:search|images)(?:\/|$)/i.test(url.pathname)) return null;
    if (url.hostname === "lens.google.com") return {id: "google-lens", name: "Google Lens"};
    if (/^(?:www\.)?google\.(?:com|com\.hk|co\.jp|co\.uk|de|fr|ca|com\.au)$/i.test(url.hostname))
      return {id: "google-images", name: "Google 图片"};
  } catch {}
  return null;
}

async function runPageImageExtraction(options = {}) {
  const storage = options.storage;
  const tabs = options.tabs;
  const galleryUrl = options.galleryUrl;
  const now = typeof options.now === "function" ? options.now : () => Date.now();
  const makeId = typeof options.makeId === "function" ? options.makeId : () => crypto.randomUUID();
  const safePublisherPageUrl = value => {
    try {
      const url = new URL(String(value || ""));
      if (!["http:", "https:"].includes(url.protocol) || url.username || url.password ||
          /\.(?:avif|bmp|gif|jpe?g|png|svg|tiff?|webp)$/i.test(url.pathname)) return "";
      const host = url.hostname.toLowerCase().replace(/\.+$/,"");
      if (/(^|\.)(?:bing\.com|google\.[a-z.]+|yandex\.[a-z.]+|ya\.ru|sogou\.com|tineye\.com|lenso\.ai|saucenao\.com|ascii2d\.net|iqdb\.org|(?:www\.)?baidu\.com(?:\.cn)?|image\.baidu\.com|graph\.baidu\.com|so\.com|(?:[a-z0-9-]+\.)*search\.yahoo\.com|startpage\.com|dogpile\.com|qwant\.com|oscobo\.com|gibiru\.com|swisscows\.com|leptons\.xyz|paulgo\.io|search\.naver\.com|duckduckgo\.com)$/.test(host)) return "";
      for (const key of [...url.searchParams.keys()]) if (/^(?:token|access[_-]?token|auth(?:orization)?|auth[_-]?token|session(?:[_-]?id)?|sid|signature|sig|key|api[_-]?key|jwt|auth[_-]?key|hdnts|hdnea|awsaccesskeyid|googleaccessid|key-pair-id|policy|expires|x-amz-.+|x-goog-.+|__gda__|cf_clearance|__cf_bm)$/i.test(key)) url.searchParams.delete(key);
      url.hash = "";
      return url.href;
    } catch { return ""; }
  };
  const attemptId = makeId();
  const trace = {
    attemptId, startedAt: now(), status: "RUNNING",
    sourceTabId: null, galleryTabId: null, imageCount: null,
    phases: [], failureCode: "", failurePhase: "", rollbackStatus: "NOT_REQUIRED"
  };
  let currentPhase = "initialize";
  const canonical = value => JSON.stringify(value, (_key, item) =>
    item && typeof item === "object" && !Array.isArray(item)
      ? Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]]))
      : item
  );
  const phase = name => {
    currentPhase = name;
    trace.phases.push({ name, status: "RUNNING", startedAt: now(), durationMs: null });
  };
  const phaseDone = (status, name = null) => {
    const last = name
      ? [...trace.phases].reverse().find(step => step.name === name && step.status === "RUNNING")
      : trace.phases[trace.phases.length - 1];
    if (last && last.status === "RUNNING") {
      last.status = status;
      last.durationMs = Math.max(0, now() - last.startedAt);
    }
  };
  const errorFor = (code, name) => {
    const messages = {
      EXTRACT_SOURCE_TAB_INVALID: "当前页面无效或不支持网页图片提取",
      EXTRACT_DOM_EXTRACTION_FAILED: "网页图片提取脚本执行失败",
      EXTRACT_RESULT_INVALID: "网页图片提取结果格式无效",
      EXTRACT_STORAGE_LOCK_FAILED: "图库数据正在被其他任务占用或存储锁不可用",
      EXTRACT_STORAGE_SNAPSHOT_FAILED: "读取原有网页提取数据失败，未覆盖原数据",
      EXTRACT_TASK_CHANGED: "网页采集任务已被替换，已取消旧任务写入",
      EXTRACT_STORAGE_WRITE_FAILED: "保存网页提取结果失败",
      EXTRACT_STORAGE_READBACK_FAILED: "网页提取结果写入后无法读取确认",
      EXTRACT_STORAGE_READBACK_MISMATCH: "网页提取结果写入后校验不一致，已尝试恢复原数据",
      EXTRACT_STORAGE_ROLLBACK_FAILED: "网页提取失败且原数据恢复未能确认，请检查提取图库",
      EXTRACT_GALLERY_TAB_CREATE_FAILED: "提取数据已保存，但图库标签页创建失败",
      EXTRACT_GALLERY_TAB_VERIFY_FAILED: "提取数据已保存，但图库标签页身份未能确认"
    };
    const error = new Error(messages[code] || "网页图片提取失败");
    error.code = code;
    error.phase = name || currentPhase;
    return error;
  };
  const persistDiagnostic = async () => {
    trace.finishedAt = now();
    const item = {
      attemptId: trace.attemptId,
      startedAt: trace.startedAt,
      finishedAt: trace.finishedAt,
      status: trace.status,
      sourceTabId: trace.sourceTabId,
      sourceTabCount: trace.sourceTabCount,
      galleryTabId: trace.galleryTabId,
      imageCount: trace.imageCount,
      phases: trace.phases.map(step => ({
        name: step.name, status: step.status, durationMs: step.durationMs
      })),
      failureCode: trace.failureCode,
      failurePhase: trace.failurePhase,
      rollbackStatus: trace.rollbackStatus
    };
    try {
      const current = await storage.get("pageImageExtractionDiagnostics");
      const list = Array.isArray(current?.pageImageExtractionDiagnostics)
        ? current.pageImageExtractionDiagnostics : [];
      const next = [...list.filter(row => row?.attemptId !== attemptId), item].slice(-20);
      await storage.set({ pageImageExtractionDiagnostics: next });
      const verified = await storage.get("pageImageExtractionDiagnostics");
      return Array.isArray(verified?.pageImageExtractionDiagnostics) &&
        canonical(verified.pageImageExtractionDiagnostics) === canonical(next);
    } catch {
      return false;
    }
  };
  const rollbackInLock = async (previousValue, hadPreviousValue, originalCode) => {
    phase("storage_rollback");
    try {
      if (hadPreviousValue) await storage.set({ extractedImages: previousValue });
      else await storage.remove("extractedImages");
      const restored = await storage.get("extractedImages");
      const exists = Object.prototype.hasOwnProperty.call(restored || {}, "extractedImages");
      const valid = hadPreviousValue
        ? exists && canonical(restored.extractedImages) === canonical(previousValue)
        : !exists;
      if (!valid) throw new Error("restore mismatch");
      trace.rollbackStatus = "RESTORED";
      phaseDone("PASS");
    } catch {
      trace.rollbackStatus = "FAILED";
      phaseDone("FAIL");
      const error = errorFor("EXTRACT_STORAGE_ROLLBACK_FAILED", "storage_rollback");
      error.originalCode = originalCode || "";
      throw error;
    }
  };

  try {
    phase("source_tab");
    let sourceTabs=[];
    try {
      const candidates=Array.isArray(options.targetTabs)?options.targetTabs:
        [options.targetTab || await options.getActiveTab()];
      if(!candidates.length||candidates.length>12)throw new Error("source tab count invalid");
      const seenTabs=new Set();
      sourceTabs=candidates.map(tab=>{
        const sourceUrl=new URL(String(tab?.url||""));
        if(!Number.isSafeInteger(tab?.id)||tab.id<0||seenTabs.has(tab.id)||
           !["http:","https:"].includes(sourceUrl.protocol)||sourceUrl.username||sourceUrl.password||
           tab.pendingUrl)throw new Error("invalid source tab");
        seenTabs.add(tab.id);
        return {id:tab.id,url:sourceUrl.href,title:String(tab.title||"网页图片").slice(0,500),windowId:tab.windowId,groupId:tab.groupId,...(typeof tab.documentId==="string"?{documentId:tab.documentId}:{})};
      });
      trace.sourceTabId=sourceTabs[0].id;
      trace.sourceTabCount=sourceTabs.length;
      if(options.crawlPages===true&&!sourceTabs[0].detachedResume){
        const identity=await options.readDocumentIdentity?.(sourceTabs[0]);
        if(!identity||identity.tabId!==sourceTabs[0].id||identity.url!==sourceTabs[0].url||
           identity.windowId!==sourceTabs[0].windowId||identity.groupId!==sourceTabs[0].groupId||
           typeof identity.documentId!=="string"||!identity.documentId||identity.complete!==true)
          throw new Error("EXTRACT_SOURCE_DOCUMENT_IDENTITY_UNCONFIRMED");
        sourceTabs[0].documentId=identity.documentId;
      }
      phaseDone("PASS");
    } catch {
      phaseDone("FAIL");
      throw errorFor("EXTRACT_SOURCE_TAB_INVALID","source_tab");
    }

    phase("dom_extraction");
    let images=[],pages=[],skippedTabIds=[],collectionReceipt=null;
    try {
      const merged=new Map();
      for(const tab of sourceTabs){
        try {
          const rows=await options.collect(tab);
          if(!Array.isArray(rows))throw errorFor("EXTRACT_RESULT_INVALID","dom_extraction");
          if(rows.collectionReceipt)collectionReceipt=rows.collectionReceipt;
          if(options.tabs?.get&&Number.isSafeInteger(tab.id)){
            const current=await options.tabs.get(tab.id);
            if(current?.id!==tab.id||(current.url||current.pendingUrl)!==tab.url||current.pendingUrl)
              throw new Error("EXTRACT_SOURCE_TAB_CHANGED");
          }
          pages.push({tabId:tab.id,title:tab.title,url:tab.url});
          if(sourceTabs.length===1){
            images=rows.slice(0,600).map(row=>{
              if(!row||typeof row!=="object")return row;
              const pageUrls=[...new Set([...(Array.isArray(row.sourcePages)?row.sourcePages:[]),
                row.sourcePage,safePublisherPageUrl(tab.url)].map(safePublisherPageUrl).filter(Boolean))].slice(0,12);
              return {...row,sourcePage:safePublisherPageUrl(row.sourcePage)||pageUrls[0]||"",
                sourcePages:pageUrls};
            });
            continue;
          }
          for(const row of rows.slice(0,600)){
            if(!row||typeof row!=="object")continue;
            const key=String(row.url||row.originalUrl||"");
            if(!key)continue;
            const previous=merged.get(key);
            const pageUrls=[...new Set([...(previous?.sourcePages||[]),
              ...(Array.isArray(row.sourcePages)?row.sourcePages:[]),row.sourcePage,safePublisherPageUrl(tab.url)]
              .map(safePublisherPageUrl).filter(Boolean))].slice(0,12);
            const candidates=[...new Set([...(previous?.originalCandidateUrls||[]),...(row.originalCandidateUrls||[])])].slice(0,12);
            merged.set(key,{...(previous||{}),...row,
              sourcePage:previous?.sourcePage||safePublisherPageUrl(row.sourcePage)||safePublisherPageUrl(tab.url)||"",
              sourcePages:pageUrls,
              ...(candidates.length?{originalCandidateUrls:candidates}:{})});
          }
        } catch (caught) {
          skippedTabIds.push(tab.id);
          if(sourceTabs.length===1&&caught?.code)throw caught;
        }
      }
      if(sourceTabs.length>1)images=[...merged.values()].slice(0,600);
      if(!images.length)throw new Error("EXTRACT_NO_IMAGES");
      phaseDone("PASS");
    } catch (caught) {
      phaseDone("FAIL");
      throw caught?.code ? caught : errorFor("EXTRACT_DOM_EXTRACTION_FAILED","dom_extraction");
    }
    if(collectionReceipt&&sourceTabs.length===1){
      const identity=await options.readDocumentIdentity?.(sourceTabs[0]),expected=sourceTabs[0];
      if(!identity||identity.tabId!==expected.id||identity.url!==expected.url||identity.windowId!==expected.windowId||
         identity.groupId!==expected.groupId||identity.documentId!==expected.documentId||identity.complete!==true)
        throw errorFor("EXTRACT_TASK_CHANGED","dom_extraction");
      collectionReceipt={...collectionReceipt,sourceIdentity:{tabId:identity.tabId,windowId:identity.windowId,
        groupId:identity.groupId,url:identity.url,documentId:identity.documentId,complete:true},
        resumeToken:crypto.randomUUID()};
      if(collectionReceipt.resumeAvailable!==true)collectionReceipt.resumeToken="";
      else collectionReceipt={...collectionReceipt,resumeProof:await pageImageResumeProof(images,collectionReceipt)};
    }
    trace.imageCount=images.length;
    phaseDone("PASS");

    const payload = {
      extractionId: attemptId,
      sourceTabId: sourceTabs[0].id,
      pageTitle: sourceTabs.length===1?sourceTabs[0].title:`网页图片采集 · ${sourceTabs.length} 个页面`,
      pageUrl: sourceTabs[0].url,
      ...(sourceTabs.length>1?{sourceTabIds:sourceTabs.map(x=>x.id),pages,partial:skippedTabIds.length>0,skippedTabIds}:{}),
      ...(collectionReceipt?{collectionReceipt,partial:collectionReceipt.status!=="complete"}:{}),
      images,
      createdAt: trace.startedAt
    };

    phase("storage_lock");
    try {
      await options.withStorageLock(async () => {
        phaseDone("PASS", "storage_lock");
        let previousValue;
        let hadPreviousValue = false;
        phase("storage_snapshot");
        try {
          const snapshot = await storage.get("extractedImages");
          hadPreviousValue = Object.prototype.hasOwnProperty.call(snapshot || {}, "extractedImages");
          previousValue = snapshot?.extractedImages;
          if (options.expectedExistingExtractionId !== undefined &&
              previousValue?.extractionId !== options.expectedExistingExtractionId) {
            throw errorFor("EXTRACT_TASK_CHANGED", "storage_snapshot");
          }
          if (options.expectedExistingCollectionSnapshot !== undefined) {
            const expected = options.expectedExistingCollectionSnapshot;
            if (canonical(previousValue?.images) !== canonical(expected.images) ||
                canonical(previousValue?.collectionReceipt) !== canonical(expected.collectionReceipt)) {
              throw errorFor("EXTRACT_TASK_CHANGED", "storage_snapshot");
            }
          }
          phaseDone("PASS");
        } catch (caught) {
          phaseDone("FAIL");
          throw caught?.code ? caught : errorFor("EXTRACT_STORAGE_SNAPSHOT_FAILED", "storage_snapshot");
        }

        phase("storage_write");
        try {
          await storage.set({ extractedImages: payload });
          phaseDone("PASS");
        } catch {
          phaseDone("FAIL");
          await rollbackInLock(previousValue, hadPreviousValue, "EXTRACT_STORAGE_WRITE_FAILED");
          throw errorFor("EXTRACT_STORAGE_WRITE_FAILED", "storage_write");
        }

        phase("storage_readback");
        try {
          const readback = await storage.get("extractedImages");
          if (canonical(readback?.extractedImages) !== canonical(payload)) {
            throw errorFor("EXTRACT_STORAGE_READBACK_MISMATCH", "storage_readback");
          }
          phaseDone("PASS");
        } catch (caught) {
          phaseDone("FAIL");
          const error = caught?.code === "EXTRACT_STORAGE_READBACK_MISMATCH"
            ? caught : errorFor("EXTRACT_STORAGE_READBACK_FAILED", "storage_readback");
          await rollbackInLock(previousValue, hadPreviousValue, error.code);
          throw error;
        }
      });
    } catch (error) {
      if (error?.code) throw error;
      phaseDone("FAIL", "storage_lock");
      throw errorFor("EXTRACT_STORAGE_LOCK_FAILED", "storage_lock");
    }

    let created=null;
    if(options.openGallery!==false){
      phase("gallery_tab_create");
      try {
        created = await tabs.create({ url: galleryUrl });
        if (!Number.isSafeInteger(created?.id) || created.id < 0) throw new Error("missing tab id");
        trace.galleryTabId = created.id;
        phaseDone("PASS");
      } catch {
        phaseDone("FAIL");
        throw errorFor("EXTRACT_GALLERY_TAB_CREATE_FAILED", "gallery_tab_create");
      }

      phase("gallery_tab_verify");
      try {
        const observed = await tabs.get(created.id);
        const observedUrl = observed?.url || observed?.pendingUrl || "";
        if (observed?.id !== created.id || observedUrl !== galleryUrl) throw new Error("tab mismatch");
        phaseDone("PASS");
      } catch {
        phaseDone("FAIL");
        throw errorFor("EXTRACT_GALLERY_TAB_VERIFY_FAILED", "gallery_tab_verify");
      }


    }

    trace.status = "SUCCEEDED";
    const diagnosticPersisted = await persistDiagnostic();
    return { count: images.length, extractionId: attemptId, galleryTabId: created?.id ?? null, diagnosticPersisted };
  } catch (caught) {
    const error = caught?.code ? caught : errorFor("EXTRACT_DOM_EXTRACTION_FAILED", currentPhase);
    trace.status = "FAILED";
    trace.failureCode = error.code || "EXTRACT_UNKNOWN";
    trace.failurePhase = error.phase || currentPhase;
    error.diagnosticPersisted = await persistDiagnostic();
    throw error;
  }
}


async function readPageImageDocumentIdentity(tabId,expectedUrl){
 const before=await chrome.tabs.get(tabId).catch(()=>null);
 if(!before||before.id!==tabId||before.url!==expectedUrl||before.pendingUrl||before.status!=="complete")return null;
 const results=await chrome.scripting.executeScript({target:{tabId,allFrames:false},args:[expectedUrl],
  func:expected=>({url:location.href,ready:document.readyState==="complete"&&location.href===expected&&window===window.top&&!document.prerendering})});
 const injected=Array.isArray(results)?results[0]:null;
 const after=await chrome.tabs.get(tabId).catch(()=>null);
 if(!injected||typeof injected.documentId!=="string"||!injected.documentId||injected.result?.url!==expectedUrl||
    injected.result?.ready!==true||!after||after.id!==tabId||after.url!==expectedUrl||after.pendingUrl||after.status!=="complete"||
    after.windowId!==before.windowId||after.groupId!==before.groupId)return null;
 return {tabId,windowId:after.windowId,groupId:after.groupId,url:after.url,documentId:injected.documentId,complete:true};
}
function pageImageRecoveryIdentityMatches(expected,actual){
 return Boolean(expected&&actual&&expected.id===actual.tabId&&expected.windowId===actual.windowId&&
  expected.groupId===actual.groupId&&expected.url===actual.url&&expected.documentId===actual.documentId&&actual.complete===true);
}
async function pageImageResumeProof(images,receipt){
 const identities=[...new Set((Array.isArray(images)?images:[]).map(row=>{
  const raw=String(row?.url||row?.originalUrl||"");if(!raw)return "";
  if(/^data:image\//i.test(raw))return raw;
  try{const url=new URL(raw);if(!["http:","https:"].includes(url.protocol)||url.username||url.password)return "";url.hash="";return url.href;}catch{return "";}
 }).filter(Boolean))].sort();
 const digest=async value=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(value)))),x=>x.toString(16).padStart(2,"0")).join("");
 const cursor={mode:receipt?.mode,sourceUrl:receipt?.sourceUrl,nextUrl:receipt?.nextUrl,
  pages:receipt?.pages,sourceIdentity:receipt?.sourceIdentity};
 const imagesSha256=await digest(identities),cursorSha256=await digest(cursor);
 return {imageCount:identities.length,imagesSha256,cursorSha256,proofSha256:await digest({imageCount:identities.length,imagesSha256,cursorSha256})};
}
function claimPageImageResumeReceipt(receipt,extractionId,resumeToken,now=Date.now()){
 if(!receipt||receipt.resumeAvailable!==true||receipt.mode!=="same-origin-pagination"||
    typeof extractionId!=="string"||!extractionId||typeof resumeToken!=="string"||!resumeToken||
    receipt.resumeToken!==resumeToken||receipt.resumeState==="claimed"||
    !receipt.resumeProof||!Number.isSafeInteger(receipt.resumeProof.imageCount)||
    !/^[a-f0-9]{64}$/.test(receipt.resumeProof.proofSha256||""))return null;
 return {...receipt,resumeAvailable:false,resumeState:"claimed",resumeClaimedForExtractionId:extractionId,resumeClaimedAt:now};
}

async function reconcileInterruptedPageImageResumeClaim(){
 const stored=await chrome.storage.local.get("extractedImages"),payload=stored.extractedImages,receipt=payload?.collectionReceipt;
 if(!payload||typeof payload.extractionId!=="string"||!receipt||receipt.mode!=="same-origin-pagination"||
    receipt.resumeAvailable!==false||receipt.resumeState!=="claimed"||receipt.resumeClaimedForExtractionId!==payload.extractionId||
    !Number.isSafeInteger(receipt.resumeClaimedAt)||typeof receipt.resumeToken!=="string"||!receipt.resumeToken||
    !Array.isArray(receipt.pages)||!receipt.pages.length||!receipt.resumeProof||
    !Number.isSafeInteger(receipt.resumeProof.imageCount)||!/^[a-f0-9]{64}$/.test(receipt.resumeProof.proofSha256||""))return false;
 const identity=receipt.sourceIdentity;
 if(!identity||!Number.isInteger(identity.tabId)||!Number.isInteger(identity.windowId)||!Number.isInteger(identity.groupId)||
    typeof identity.url!=="string"||identity.url!==receipt.sourceUrl||payload.pageUrl!==identity.url||
    typeof identity.documentId!=="string"||!identity.documentId)return false;
 const lastPage=receipt.pages[receipt.pages.length-1]?.url;
 if(safePageImageNextUrl(lastPage,[receipt.nextUrl]).status!=="next")return false;
 const matches=actual=>pageImageRecoveryIdentityMatches({id:identity.tabId,...identity},actual);
 const actual=await readPageImageDocumentIdentity(identity.tabId,identity.url).catch(()=>null);
 if(!matches(actual))return false;
 const observedProof=await pageImageResumeProof(payload.images,receipt).catch(()=>null);
 if(!observedProof||JSON.stringify(observedProof)!==JSON.stringify(receipt.resumeProof))return false;
 let restored=false;
 await JingSouGalleryQuality.withGalleryStorage(navigator.locks,async()=>{
  const latest=await chrome.storage.local.get("extractedImages"),latestPayload=latest.extractedImages,latestReceipt=latestPayload?.collectionReceipt;
  if(latestPayload?.extractionId!==payload.extractionId||latestPayload?.pageUrl!==identity.url||
     latestReceipt?.mode!=="same-origin-pagination"||latestReceipt?.resumeAvailable!==false||latestReceipt?.resumeState!=="claimed"||
     latestReceipt?.resumeClaimedForExtractionId!==payload.extractionId||latestReceipt?.resumeClaimedAt!==receipt.resumeClaimedAt||
     latestReceipt?.resumeToken!==receipt.resumeToken||
     JSON.stringify(latestReceipt?.sourceIdentity)!==JSON.stringify(identity)||
     JSON.stringify(latestReceipt?.resumeProof)!==JSON.stringify(receipt.resumeProof))return;
  const currentIdentity=await readPageImageDocumentIdentity(identity.tabId,identity.url).catch(()=>null);
  if(!matches(currentIdentity))return;
  const currentProof=await pageImageResumeProof(latestPayload.images,latestReceipt).catch(()=>null);
  if(!currentProof||JSON.stringify(currentProof)!==JSON.stringify(latestReceipt.resumeProof))return;
  const available={...latestReceipt,resumeAvailable:true,resumeState:"available"};
  delete available.resumeClaimedForExtractionId;delete available.resumeClaimedAt;
  const revision=Number.isSafeInteger(latestPayload.galleryWriteRevision)?latestPayload.galleryWriteRevision:0;
  const next=sanitizeGallerySourceProvenance({...latestPayload,collectionReceipt:available,galleryWriteRevision:revision+1});
  await chrome.storage.local.set({extractedImages:next});
  const verified=(await chrome.storage.local.get("extractedImages")).extractedImages;
  if(verified?.extractionId!==payload.extractionId||verified?.galleryWriteRevision!==next.galleryWriteRevision||
     verified?.collectionReceipt?.resumeAvailable!==true||verified?.collectionReceipt?.resumeState!=="available"||
     verified?.collectionReceipt?.resumeToken!==receipt.resumeToken||
     Object.hasOwn(verified.collectionReceipt,"resumeClaimedAt")||
     Object.hasOwn(verified.collectionReceipt,"resumeClaimedForExtractionId")||
     JSON.stringify(verified.collectionReceipt?.sourceIdentity)!==JSON.stringify(identity)||
     JSON.stringify(verified.collectionReceipt?.resumeProof)!==JSON.stringify(receipt.resumeProof))
   throw Error("PAGE_IMAGE_RESUME_RECOVERY_READBACK_MISMATCH");
  restored=true;
 });
 return restored;
}
function safePageImageNextUrl(currentUrl,candidates){
 let current;try{current=new URL(currentUrl)}catch{return{status:"invalid-current"}}
 if(!["http:","https:"].includes(current.protocol)||current.username||current.password)return{status:"invalid-current"};
 if(!Array.isArray(candidates)||!candidates.length)return{status:"end"};
 if(candidates.length!==1)return{status:"ambiguous"};
 let next;try{next=new URL(candidates[0])}catch{return{status:"invalid-next"}}
 if(!["http:","https:"].includes(next.protocol)||next.username||next.password||next.origin!==current.origin||next.href===current.href||next.hash||
   /(?:^|\/)(?:login|logout|signin|signup|register|account|auth|oauth|checkout|payment|captcha|challenge|consent|verify)(?:\/|$)/i.test(next.pathname))return{status:"unsafe-next"};
 return{status:"next",url:next.href};
}
async function inspectPageImageNextLink(tabId,expectedUrl){
 const [{result:observed}]=await chrome.scripting.executeScript({
  target:{tabId,allFrames:false},args:[expectedUrl],func:expected=>{
   if(location.href!==expected||window!==window.top||document.prerendering)return{status:"context-changed"};
   const visible=node=>{const rect=node.getBoundingClientRect(),style=getComputedStyle(node);
    return rect.width>0&&rect.height>0&&style.display!=="none"&&style.visibility!=="hidden"&&
     !node.closest("[hidden],[inert],[aria-hidden=true],[aria-disabled=true],form");};
   const links=[...document.querySelectorAll("a[href]")];
   if(links.length>2000)return{status:"probe-truncated"};
   const labels=/^(?:next(?: page)?|下一页|下一頁|后页|後頁|›|»|→)$/i;
   const rel=links.filter(node=>visible(node)&&node.relList?.contains("next"));
   const named=links.filter(node=>visible(node)&&(
    labels.test((node.getAttribute("aria-label")||"").trim())||
    labels.test((node.getAttribute("title")||"").trim())||
    labels.test((node.innerText||node.textContent||"").trim())));
   const urls=[...new Set([...rel,...named].map(node=>node.href).filter(Boolean))];
   if(urls.length>1)return{status:"ambiguous"};
   if(!urls.length)return{status:"end"};
   return{status:"candidate",urls};
  }
 });
 const current=await chrome.tabs.get(tabId).catch(()=>null);
 if(!current||current.id!==tabId||current.url!==expectedUrl||current.pendingUrl)return{status:"context-changed"};
 return observed&&typeof observed==="object"?observed:{status:"unreadable"};
}
function waitForPageImageTabReady(tabId,expectedUrl,timeoutMs){
 return new Promise(resolve=>{
  let settled=false,timer;
  const finish=ready=>{if(settled)return;settled=true;clearTimeout(timer);
   chrome.tabs.onUpdated.removeListener(onUpdated);chrome.tabs.onRemoved.removeListener(onRemoved);resolve(ready);};
  const verify=async()=>{const current=await chrome.tabs.get(tabId).catch(()=>null);
   if(!current||current.id!==tabId)return finish(false);
   if(current.status==="complete")finish(current.url===expectedUrl&&!current.pendingUrl);};
  const onUpdated=(id,change)=>{if(id===tabId&&change.status==="complete")void verify();};
  const onRemoved=id=>{if(id===tabId)finish(false);};
  chrome.tabs.onUpdated.addListener(onUpdated);chrome.tabs.onRemoved.addListener(onRemoved);
  timer=setTimeout(()=>finish(false),timeoutMs);void verify();
 });
}
function navigatePageImageTab(tabId,expectedUrl,timeoutMs){
 return new Promise(resolve=>{
  let settled=false,timer;
  const finish=ready=>{if(settled)return;settled=true;clearTimeout(timer);
   chrome.tabs.onUpdated.removeListener(onUpdated);chrome.tabs.onRemoved.removeListener(onRemoved);resolve(ready);};
  const verify=async()=>{const current=await chrome.tabs.get(tabId).catch(()=>null);
   if(!current||current.id!==tabId)return finish(false);
   if(current.status==="complete")finish(current.url===expectedUrl&&!current.pendingUrl);};
  const onUpdated=(id,change)=>{if(id===tabId&&change.status==="complete")void verify();};
  const onRemoved=id=>{if(id===tabId)finish(false);};
  chrome.tabs.onUpdated.addListener(onUpdated);chrome.tabs.onRemoved.addListener(onRemoved);
  timer=setTimeout(()=>finish(false),timeoutMs);
  chrome.tabs.update(tabId,{url:expectedUrl}).then(updated=>{
   if(updated?.status==="complete"&&updated.url===expectedUrl)finish(true);
  }).catch(()=>finish(false));
 });
}
function awaitPageImageBudget(value,deadline){
 const remaining=Math.max(0,deadline-Date.now());
 if(!remaining){const error=Error("PAGE_IMAGE_COLLECTION_BUDGET_EXHAUSTED");error.code="PAGE_IMAGE_COLLECTION_BUDGET_EXHAUSTED";return Promise.reject(error);}
 let timer=null;
 const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{const error=Error("PAGE_IMAGE_COLLECTION_BUDGET_EXHAUSTED");error.code="PAGE_IMAGE_COLLECTION_BUDGET_EXHAUSTED";reject(error);},remaining);});
 return Promise.race([Promise.resolve(value),timeout]).finally(()=>{if(timer!==null)clearTimeout(timer);});
}
async function collectPageImagePagination(sourceTab,collectOne,checkpoint=null){
 const MAX_PAGES=30,MAX_IMAGES=600,MAX_DURATION_MS=300000,resuming=checkpoint!==null;
 let origin;try{origin=new URL(resuming?checkpoint.sourceUrl:sourceTab.url)}catch{throw Error("分页采集来源无效");}
 if(!["http:","https:"].includes(origin.protocol)||origin.username||origin.password)throw Error("分页采集只支持普通 HTTP(S) 网页");
 let startUrl=origin.href,pages=[],visited=new Set(),merged=new Map();
 if(resuming){
  if(!Number.isSafeInteger(sourceTab?.id)||!checkpoint?.sourceIdentity||
     sourceTab.id!==checkpoint.sourceIdentity.tabId||sourceTab.documentId!==checkpoint.sourceIdentity.documentId||
     sourceTab.url!==checkpoint.sourceIdentity.url||sourceTab.windowId!==checkpoint.sourceIdentity.windowId||
     sourceTab.groupId!==checkpoint.sourceIdentity.groupId||checkpoint.sourceIdentity.complete!==true||
     checkpoint?.mode!=="same-origin-pagination"||!Array.isArray(checkpoint.pages)||!Array.isArray(checkpoint.images)||
     checkpoint.pages.length<1||checkpoint.pages.length>=MAX_PAGES||checkpoint.images.length>MAX_IMAGES)
    throw Error("分页续采检查点原标签页或 Document 身份无效");
  pages=checkpoint.pages.map((row,index)=>{
   let url;try{url=new URL(row?.url)}catch{throw Error("分页续采历史页身份无效");}
   if(url.origin!==origin.origin||url.username||url.password||row.index!==index+1)throw Error("分页续采历史页身份不匹配");
   if(visited.has(url.href))throw Error("分页续采历史页重复");
   visited.add(url.href);return {index:index+1,url:url.href,imageCount:Math.max(0,Math.min(MAX_IMAGES,Number(row.imageCount)||0))};
  });
  if(pages[0].url!==origin.href)throw Error("分页续采起始页身份不匹配");
  const decision=safePageImageNextUrl(pages[pages.length-1].url,[checkpoint.nextUrl]);
  if(decision.status!=="next"||visited.has(decision.url))throw Error("分页续采下一页凭证无效");
  startUrl=decision.url;
  for(const row of checkpoint.images){
   if(!row||typeof row!=="object")continue;
   const raw=String(row.url||row.originalUrl||"");if(!raw)continue;
   let key=raw;if(!/^data:image\//i.test(raw)){try{const u=new URL(raw);if(!["http:","https:"].includes(u.protocol)||u.username||u.password)continue;u.hash="";key=u.href;}catch{continue;}}
   if(!merged.has(key))merged.set(key,row);
  }
  if(!merged.size)throw Error("分页续采没有可恢复的历史图片");
 }else{
  const source=await chrome.tabs.get(sourceTab.id).catch(()=>null);
  const documentIdentity=await readPageImageDocumentIdentity(sourceTab.id,origin.href).catch(()=>null);
  if(!source||source.id!==sourceTab.id||source.url!==origin.href||source.pendingUrl||
     !pageImageRecoveryIdentityMatches(sourceTab,documentIdentity))throw Error("分页采集来源标签或 Document 身份已变化");
 }
 const created=await chrome.tabs.create({url:startUrl,active:false,...(Number.isInteger(sourceTab.windowId)?{windowId:sourceTab.windowId}:{}),...(Number.isInteger(sourceTab.id)?{openerTabId:sourceTab.id}:{})});
 if(!Number.isSafeInteger(created?.id)||created.id<0)throw Error("分页采集临时标签创建失败");
 const crawlTabId=created.id,deadline=Date.now()+MAX_DURATION_MS;
 let status="complete",reason="",nextUrl=startUrl;
 try{
  if(!await waitForPageImageTabReady(crawlTabId,startUrl,25000))throw Error("分页首页加载或身份核验失败");
  for(let pageIndex=pages.length;pageIndex<MAX_PAGES;pageIndex++){
   if(Date.now()>=deadline){status="time-limit";reason="max-duration";break;}
   if(Number.isSafeInteger(sourceTab.id)){
    const original=await chrome.tabs.get(sourceTab.id).catch(()=>null);
    const identity=await readPageImageDocumentIdentity(sourceTab.id,origin.href).catch(()=>null);
    if(!original||original.id!==sourceTab.id||original.url!==origin.href||original.pendingUrl||
       !pageImageRecoveryIdentityMatches(sourceTab,identity)){status="partial";reason="source-tab-identity-changed";break;}
   }
   const current=await chrome.tabs.get(crawlTabId).catch(()=>null);
   if(!current||current.id!==crawlTabId||current.pendingUrl||current.status!=="complete"||current.url!==nextUrl){status="partial";reason="page-tab-identity-changed";break;}
   const pageUrl=new URL(current.url);
   if(pageUrl.origin!==origin.origin||pageUrl.username||pageUrl.password||/(?:^|\/)(?:login|logout|signin|signup|register|account|auth|oauth|checkout|payment|captcha|challenge|consent|verify)(?:\/|$)/i.test(pageUrl.pathname)){status="partial";reason="navigation-boundary";break;}
   if(visited.has(current.url)){status="partial";reason="pagination-cycle";break;}
   visited.add(current.url);
   try{
    const rows=await awaitPageImageBudget(collectOne(current),deadline);if(!Array.isArray(rows))throw Error("EXTRACT_RESULT_INVALID");
    if(Number.isSafeInteger(sourceTab.id)){
     const originalAfter=await chrome.tabs.get(sourceTab.id).catch(()=>null);
     const identityAfter=await readPageImageDocumentIdentity(sourceTab.id,origin.href).catch(()=>null);
     if(!originalAfter||originalAfter.id!==sourceTab.id||originalAfter.url!==origin.href||originalAfter.pendingUrl||
        !pageImageRecoveryIdentityMatches(sourceTab,identityAfter)){
      status="partial";reason="source-tab-identity-changed";break;
     }
    }
    if(Date.now()>=deadline){status="time-limit";reason="max-duration";visited.delete(current.url);break;}
    pages.push({index:pageIndex+1,url:current.url,imageCount:rows.length});
    for(const row of rows){
     if(!row||typeof row!=="object")continue;
     const raw=String(row.url||row.originalUrl||"");if(!raw)continue;
     let key=raw;if(!/^data:image\//i.test(raw)){try{const parsed=new URL(raw);if(!["http:","https:"].includes(parsed.protocol)||parsed.username||parsed.password)continue;parsed.hash="";key=parsed.href;}catch{continue;}}
     const previous=merged.get(key);if(!previous&&merged.size>=MAX_IMAGES){status="image-limit";reason="max-images";break;}
     const sourcePages=[...new Set([...(previous?.sourcePages||[]),current.url])].slice(0,MAX_PAGES);
     const candidates=[...new Set([...(previous?.originalCandidateUrls||[]),...(row.originalCandidateUrls||[])])].slice(0,12);
     const oldArea=(Number(previous?.width)||0)*(Number(previous?.height)||0),newArea=(Number(row.width)||0)*(Number(row.height)||0),preferred=!previous||newArea>oldArea?row:previous;
     merged.set(key,{...(previous||{}),...row,...preferred,sourcePage:previous?.sourcePage||current.url,sourcePages,...(candidates.length?{originalCandidateUrls:candidates}:{})});
    }
    if(status==="image-limit")break;
    if(rows.length>MAX_IMAGES){status="image-limit";reason="max-images";break;}
   }catch(error){status="partial";reason=error?.code==="PAGE_IMAGE_COLLECTION_BUDGET_EXHAUSTED"?"page-extraction-timeout":"page-extraction-failed";visited.delete(current.url);if(!pages.length)throw Error("分页首页图片读取失败");break;}
   let next;
   try{
    next=await awaitPageImageBudget(inspectPageImageNextLink(crawlTabId,current.url),deadline);
   }catch(error){
    status="partial";
    reason=error?.code==="PAGE_IMAGE_COLLECTION_BUDGET_EXHAUSTED"?"next-link-inspection-timeout":"next-link-inspection-failed";
    nextUrl="";
    break;
   }
   if(next.status==="end"){nextUrl="";break;}
   if(next.status!=="candidate"||!Array.isArray(next.urls)){status="partial";reason=next.status||"next-link-unavailable";nextUrl="";break;}
   const decision=safePageImageNextUrl(current.url,next.urls);
   if(decision.status!=="next"){if(decision.status!=="end"){status="partial";reason=decision.status;}nextUrl="";break;}
   if(visited.has(decision.url)){status="partial";reason="pagination-cycle";nextUrl="";break;}
   nextUrl=decision.url;
   if(pageIndex===MAX_PAGES-1){status="page-limit";reason="max-pages";break;}
   if(Date.now()>=deadline){status="time-limit";reason="max-duration";break;}
   if(!await navigatePageImageTab(crawlTabId,nextUrl,20000)){status="partial";reason="next-page-timeout-or-identity-change";break;}
  }
  // A timed-out or identity-changed navigation is ambiguous: never replay it.
  // Only read-only extraction failures and a known pre-navigation time budget stop are resumable.
  const rows=[...merged.values()],resumableReasons=new Set(["page-extraction-failed","page-extraction-timeout","max-duration"]);
  const resumeAvailable=pages.length>0&&pages.length<MAX_PAGES&&resumableReasons.has(reason)&&Boolean(nextUrl)&&!visited.has(nextUrl);
  rows.collectionReceipt={mode:"same-origin-pagination",sourceUrl:origin.href,maxPages:MAX_PAGES,maxImages:MAX_IMAGES,status,reason,pages,pageCount:pages.length,imageCount:rows.length,nextUrl:resumeAvailable?nextUrl:"",resumeAvailable};
  return rows;
 }finally{await chrome.tabs.remove(crawlTabId).catch(()=>{});}
}

let pageImageExtractionQueue = Promise.resolve();
function extractPageImages(targetTab = null, { crawlPages = false, resumeCheckpoint = null, expectedExistingExtractionId = undefined, expectedExistingCollectionSnapshot = undefined, openGallery = true, followDetails = false } = {}) {
  const targetTabs=Array.isArray(targetTab)?targetTab:null;
  const primaryTab=targetTabs?targetTabs[0]:targetTab;
  const action = pageImageExtractionQueue.catch(() => {}).then(() => runPageImageExtraction({
    targetTab:primaryTab,
    crawlPages,
    readDocumentIdentity:async tab=>readPageImageDocumentIdentity(tab.id,tab.url),
    expectedExistingExtractionId,
    expectedExistingCollectionSnapshot,
    openGallery,
    targetTabs,
    getActiveTab,
    collect: async tab => {
      const collectOne = async (tab, skipDetails = false) => {
          const google = googleResultEngine(tab.url);
          const [{ result }] = google ? [{result: await collectImagesFromTab(tab.id, google, {primeScroll: false})}] : await chrome.scripting.executeScript({
            target: { tabId: tab.id, allFrames: false },
            func: async () => {
              // This branch has no engine rule in its injected scope.
              if(/^(?:www\.)?tineye\.com$/i.test(location.hostname)){
                const text=(document.body?.innerText||"").slice(0,4500);
                if(/(?:captcha|verify you are human|human verification|security check|checking your browser|确认您是真人|人机验证|验证码)/i.test(text))
                  throw new Error("SITE_REQUIRES_VERIFICATION: TinEye 需要人工完成人机验证；插件不会尝试绕过");
              }
             const found = new Map();
              // Discover bounded open shadow roots and same-origin iframe documents.
              // Cross-origin frames, closed roots and inaccessible documents remain out of scope.
              const extractionRoots=[{root:document,baseUrl:document.baseURI||location.href}];
              const seenDocuments=new Set([document]);
              let inspectedNodes=0;
              for(let rootIndex=0;rootIndex<extractionRoots.length&&rootIndex<24&&inspectedNodes<4000;rootIndex++){
                let nodes;
                try{nodes=extractionRoots[rootIndex].root.querySelectorAll("*");}catch{continue;}
                for(const node of nodes){
                  if(++inspectedNodes>4000)break;
                  if(node.shadowRoot&&extractionRoots.length<24)
                    extractionRoots.push({root:node.shadowRoot,baseUrl:node.ownerDocument?.baseURI||extractionRoots[rootIndex].baseUrl});
                  if(node.tagName==="IFRAME"&&extractionRoots.length<24){
                    try{
                      const child=node.contentDocument;
                      const parentDocument=node.ownerDocument||document;
                      const parentOrigin=parentDocument.location?.origin;
                      if(child&&child!==parentDocument&&!seenDocuments.has(child)&&parentOrigin&&
                         child.location.origin===parentOrigin&&child.prerendering!==true){
                        seenDocuments.add(child);
                        extractionRoots.push({root:child,baseUrl:child.baseURI||node.src||extractionRoots[rootIndex].baseUrl});
                      }
                    }catch{}
                  }
                }
              }
              // Bounded lazy-load discovery plus explicit, narrowly labelled load-more controls.
              // Never click links, submit forms, or navigate to guessed pagination URLs.
              const extractionDocumentUrl = location.href;
              const initialScroll = {x:window.scrollX,y:window.scrollY};
              try {
                const moreLabels=/^(?:load more|load more images|show more|show more images|more images|加载更多|显示更多|查看更多|查看更多图片|更多图片|更多结果)$/i;
                for(let round=0;round<3&&location.href===extractionDocumentUrl;round++){
                  const controls=[...document.querySelectorAll('button[type="button"],[role="button"]')].filter(node=>{
                    const rect=node.getBoundingClientRect(),style=getComputedStyle(node);
                    const label=(node.getAttribute("aria-label")||node.innerText||node.textContent||"").trim();
                    return node.tagName!=="A"&&rect.width>0&&rect.height>0&&style.display!=="none"&&style.visibility!=="hidden"&&
                      !node.disabled&&node.getAttribute("aria-disabled")!=="true"&&
                      !node.closest("form,[hidden],[inert],[aria-hidden=true],[aria-disabled=true]")&&moreLabels.test(label);
                  });
                  if(controls.length!==1)break;
                  controls[0].click();
                  await new Promise(resolve=>setTimeout(resolve,350));
                }
                const root=document.scrollingElement||document.documentElement;
                for(let step=0;step<5&&location.href===extractionDocumentUrl;step++){
                  const before=root.scrollHeight;
                  window.scrollTo({top:Math.min(root.scrollHeight,window.scrollY+Math.max(500,Math.floor(window.innerHeight*0.85))),behavior:"instant"});
                  await new Promise(resolve=>setTimeout(resolve,180));
                  if(location.href!==extractionDocumentUrl||root.scrollHeight<=before&&window.scrollY+window.innerHeight>=root.scrollHeight-2)break;
                }
              } finally {
                if(location.href===extractionDocumentUrl)window.scrollTo({left:initialScroll.x,top:initialScroll.y,behavior:"instant"});
              }
              if(location.href!==extractionDocumentUrl)return [];
              const absoluteUrl = (value, base = location.href) => {
                if (!value) return "";
                try { return new URL(value, base).href; } catch { return ""; }
              };
              const pinDetail=location.protocol==='https:'&&!location.username&&!location.password&&!location.port&&/^(?:(?:in|www|uk|de|fr|jp)\.)?pinterest\.com$/.test(location.hostname)&&/^\/pin\/\d+\/?$/.test(location.pathname);
              const pinAsset=value=>{try{const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||u.hash||u.hostname!=='i.pinimg.com')return '';const m=u.pathname.match(/^\/(?:vwebp\/)?(?:originals|\d{2,4}x\d{0,4})\/([a-f0-9]{2}\/[a-f0-9]{2}\/[a-f0-9]{2}\/[a-f0-9]{16,64})\.(?:jpe?g|png|gif|webp)$/i);return m?m[1]:'';}catch{return '';}};
              const pinMeta=pinDetail?[...document.querySelectorAll('meta[property="og:image"],meta[property="og:image:secure_url"],meta[name="twitter:image"]')].slice(0,16).map(n=>absoluteUrl(n.content)).filter(pinAsset):[];
              const responsiveEntries=raw=>{const text=String(raw||'').slice(0,36000),out=[];let pos=0;while(pos<text.length&&out.length<80){while(pos<text.length&&/[\s,]/.test(text[pos]))pos++;const start=pos;while(pos<text.length&&!/\s/.test(text[pos]))pos++;let url=text.slice(start,pos);if(!url)break;const trailing=/,+$/.test(url);url=url.replace(/,+$/,'');let descriptor='';if(!trailing){while(pos<text.length&&/\s/.test(text[pos]))pos++;const a=pos;while(pos<text.length&&text[pos]!==',')pos++;descriptor=text.slice(a,pos).trim();if(pos<text.length)pos++;}const m=/^(\d+(?:\.\d+)?)(w|x)$/.exec(descriptor);if(descriptor&&!m||!url||/^data:/i.test(url)||m&&(!Number.isFinite(+m[1])||+m[1]<=0))continue;out.push({url,score:m?+m[1]*(m[2]==='x'?1000:1):1});}return out;};
              const upgradeKnownThumbnail = (value) => {
                const absolute = absoluteUrl(value);
                if (!absolute) return "";
                try {
                  const parsed = new URL(absolute);
                  if (parsed.pathname === "/_next/image" && parsed.searchParams.get("url")) return absoluteUrl(decodeURIComponent(parsed.searchParams.get("url")));
                  if (parsed.hostname === "i.pinimg.com") parsed.pathname = parsed.pathname.replace(/^\/(?:75x75_RS|136x136|236x|474x|564x|736x)\//, "/originals/");
                  parsed.pathname = parsed.pathname.replace(/-\d+x\d+(?=\.(?:avif|webp|jpe?g|png|gif)$)/i, "");
                  return parsed.href;
                } catch { return absolute; }
              };
              const add = (url, width = 0, height = 0, alt = "", originalUrl = "", originalSource = "页面地址", observed=[]) => {
                try {
                  const absolute = new URL(url, location.href).href;
                  if (!(absolute.startsWith("http") || absolute.startsWith("data:image/"))) return;
                  const existing = found.get(absolute);
                  const original = pinDetail&&pinAsset(absolute)?(pinAsset(originalUrl)===pinAsset(absolute)?originalUrl:absolute):(upgradeKnownThumbnail(originalUrl || absolute) || absolute);
                  const pinEvidence=pinDetail&&pinAsset(absolute)?{...(pinMeta.some(x=>pinAsset(x)===pinAsset(absolute))?{sourcePage:location.origin+location.pathname}:{}),originalCandidateUrls:[...new Set([...(existing?.originalCandidateUrls||[]),...observed].filter(x=>x!==absolute&&pinAsset(x)===pinAsset(absolute)))].slice(0,8)}:{};
                  if (!existing || width * height > existing.width * existing.height) found.set(absolute, { url: absolute, originalUrl: existing?.originalCandidateUrls?.length&&original===absolute?existing.originalUrl:original, originalSource:existing?.originalCandidateUrls?.length&&original===absolute?existing.originalSource:originalSource, width, height, alt,...pinEvidence });
                  else if(pinEvidence.originalCandidateUrls?.length)found.set(absolute,{...existing,...pinEvidence});
                } catch {}
              };
              const imageNodes=[];
              for(const entry of extractionRoots){
                try{
                  for(const img of entry.root.querySelectorAll("img")){
                    if(imageNodes.length>=4000)break;
                    imageNodes.push({img,baseUrl:img.ownerDocument?.baseURI||entry.baseUrl});
                  }
                }catch{}
                if(imageNodes.length>=4000)break;
              }
              for(const {img,baseUrl} of imageNodes){
                const candidates = [];
                const push = (url, score, source) => { if (url) candidates.push({ url: absoluteUrl(url,baseUrl), score, source }); };
                push(img.src, 10, "图片地址");
                push(img.currentSrc, 20, "当前最佳图片");
                ["data-src", "data-lazy-src", "data-original", "data-full", "data-full-src", "data-large-file", "data-zoom-image"].forEach((name, index) => push(img.getAttribute(name), 50 + index, name));
                const sets=[img.getAttribute('srcset'),img.getAttribute('data-srcset')];
                for(const node of [...(img.closest('picture')?.querySelectorAll('source[srcset],source[data-srcset]')||[])].slice(0,16))sets.push(node.getAttribute('srcset'),node.getAttribute('data-srcset'));
                for(const set of sets)for(const item of responsiveEntries(set))push(item.url,item.score,'srcset 高清源');
                const visible=absoluteUrl(img.currentSrc||img.src,baseUrl);
                if(pinDetail&&pinAsset(visible))for(const url of pinMeta)if(pinAsset(url)===pinAsset(visible))push(url,200000,'Pin 公开图片元数据');
                const link = img.closest("a[href]")?.href;
                if (link && /\.(?:avif|webp|jpe?g|png|gif|bmp|tiff?)(?:$|[?#])/i.test(link)) push(link, 100000, "图片外层原图链接");
                candidates.sort((a, b) => b.score - a.score);
                const best = candidates.find((item) => item.url&&(!pinDetail||!pinAsset(visible)||pinAsset(item.url)===pinAsset(visible))) || { url: img.currentSrc || img.src, source: "图片地址" };
                const preview = absoluteUrl(img.currentSrc || img.src || best.url,baseUrl);
                add(preview || best.url, img.naturalWidth || img.width, img.naturalHeight || img.height, img.alt || "", best.url, best.source,candidates.map(x=>x.url));
              }
              const backgroundNodes=[];
              for(const entry of extractionRoots){
                try{
                  for(const element of entry.root.querySelectorAll("*")){
                    if(backgroundNodes.length>=4000)break;
                    backgroundNodes.push({element,baseUrl:element.ownerDocument?.baseURI||entry.baseUrl});
                  }
                }catch{}
                if(backgroundNodes.length>=4000)break;
              }
              for (const {element,baseUrl} of backgroundNodes) {
                for (const pseudo of [null,"::before","::after"]) {
                  const view=element.ownerDocument?.defaultView||window;
                  const bg = view.getComputedStyle(element,pseudo).backgroundImage;
                  if (!bg || bg==="none") continue;
                  for (const match of bg.matchAll(/url\(["']?(.+?)["']?\)/g)) {
                    const absolute=absoluteUrl(match[1],baseUrl);
                    add(absolute, element.clientWidth, element.clientHeight, pseudo ? "伪元素背景图片" : "背景图片", absolute, pseudo ? "CSS 伪元素背景原图" : "CSS 背景原图");
                  }
                }
              }
              // Publisher metadata is a low-confidence discovery hint, never an automatic original-image upgrade.
              const addMetadataCandidate=(raw,baseUrl,kind)=>{
                if(metadataCount>=24||typeof raw!=="string"||!raw.trim())return;
                const url=absoluteUrl(raw.trim(),baseUrl);
                let parsed;try{parsed=new URL(url);}catch{return;}
                if(!["http:","https:"].includes(parsed.protocol)||parsed.username||parsed.password)return;
                metadataCount++;
                const previous=found.get(url);
                if(previous){
                  found.set(url,{...previous,publisherMetadataCandidate:true,
                    publisherMetadataSources:[...new Set([...(previous.publisherMetadataSources||[]),kind])].slice(0,4)});
                  return;
                }
                found.set(url,{url,originalUrl:"",originalSource:"",width:0,height:0,
                  alt:"网页元数据候选（低置信度）",sourcePage:baseUrl,sourcePages:[baseUrl],
                  sourceText:"OG/JSON-LD 元数据候选；未验证原图身份或尺寸",
                  candidateKind:"publisher-metadata",candidateConfidence:"low",
                  publisherMetadataCandidate:true,publisherMetadataSources:[kind]});
              };
              let metadataCount=0;
              const collectJsonLdImages=(value,baseUrl,depth=0,budget={nodes:0})=>{
                if(depth>5||budget.nodes++>=120||metadataCount>=24)return;
                if(Array.isArray(value)){for(const item of value.slice(0,24))collectJsonLdImages(item,baseUrl,depth+1,budget);return;}
                if(!value||typeof value!=="object")return;
                const imageValue=value.image;
                const readImage=(item,d=0)=>{
                  if(d>3||metadataCount>=24)return;
                  if(typeof item==="string"){addMetadataCandidate(item,baseUrl,"JSON-LD image");return;}
                  if(Array.isArray(item)){for(const entry of item.slice(0,16))readImage(entry,d+1);return;}
                  if(item&&typeof item==="object"){
                    for(const key of ["url","contentUrl","thumbnailUrl"])if(typeof item[key]==="string")addMetadataCandidate(item[key],baseUrl,"JSON-LD image");
                    if(item.image)readImage(item.image,d+1);
                  }
                };
                if(imageValue!==undefined)readImage(imageValue);
                for(const [key,child] of Object.entries(value))if(key!=="image")collectJsonLdImages(child,baseUrl,depth+1,budget);
              };
              for(const entry of extractionRoots){
                const root=entry.root,baseUrl=entry.baseUrl;
                try{
                  for(const meta of [...root.querySelectorAll('meta[property="og:image"],meta[property="og:image:secure_url"],meta[name="twitter:image"]')].slice(0,16))
                    addMetadataCandidate(meta.content,baseUrl,"Open Graph/Twitter meta");
                }catch{}
                try{
                  for(const script of [...root.querySelectorAll('script[type="application/ld+json"]')].slice(0,32)){
                    const raw=String(script.textContent||"");
                    if(!raw.trim()||raw.length>65536)continue;
                    try{collectJsonLdImages(JSON.parse(raw),baseUrl);}catch{}
                    if(metadataCount>=24)break;
                  }
                }catch{}
                if(metadataCount>=24)break;
              }
              return [...found.values()];
            }
          });
      const rows = result || [];
      if (followDetails && !skipDetails) return JingSouPageImageDetails.collect({
        sourceTab: tab, rows, chromeApi: chrome,
        collectOne: detailTab => collectOne(detailTab, true),
        waitForReady: (id, url, timeout) => waitForPageImageTabReady(id, url, timeout)
      });
      return rows;
      };
      return crawlPages ? collectPageImagePagination(tab,collectOne,resumeCheckpoint) : collectOne(tab);
    },
    storage: chrome.storage.local,
    tabs: chrome.tabs,
    galleryUrl: chrome.runtime.getURL("gallery.html"),
    withStorageLock: action => JingSouGalleryQuality.withGalleryStorage(navigator.locks, action),
    now: () => Date.now(),
    makeId: () => crypto.randomUUID()
  }));
  pageImageExtractionQueue = action.catch(() => {});
  return action;
}

function imageVariants(image) {
  const variants = new Map();
  const add = (item) => {
    const url = item?.url;
    if (typeof url !== "string" || !/^(https?:\/\/|data:image\/)/i.test(url)) return;
    const width = Number(item.width) || 0, height = Number(item.height) || 0;
    const bytes = Number(item.bytes) > 0 ? Number(item.bytes) : null;
    const previous = variants.get(url);
    if (!previous || width * height > previous.width * previous.height || (!previous.bytes && bytes)) {
      variants.set(url, {url,width,height,bytes});
    }
  };
  for (const item of image.variants || []) add(item);
  add({url:image.url,width:image.width,height:image.height,bytes:image.bytes});
  add({url:image.originalUrl,width:image.originalWidth || 0,height:image.originalHeight || 0,bytes:image.originalBytes});
  return [...variants.values()];
}

function isActualPublisherPage(value) {
  if(typeof value !== "string") return false;
  try {
    const u=new URL(value);
    if(!["http:","https:"].includes(u.protocol)||u.username||u.password)return false;
    const host=u.hostname.toLowerCase().replace(/\.+$/,"");
    // These are search results / proxies, not the original publisher page.
    if (/(^|\.)(?:bing\.com|google\.[a-z.]+|yandex\.[a-z.]+|ya\.ru|sogou\.com|tineye\.com|lenso\.ai|saucenao\.com|ascii2d\.net|iqdb\.org|(?:www\.)?baidu\.com(?:\.cn)?|image\.baidu\.com|graph\.baidu\.com|so\.com|(?:[a-z0-9-]+\.)*search\.yahoo\.com|startpage\.com|dogpile\.com|qwant\.com|oscobo\.com|gibiru\.com|swisscows\.com|leptons\.xyz|paulgo\.io|search\.naver\.com|duckduckgo\.com)$/.test(host))
      return false;
    return true;
  }catch{return false;}
}

function imageSourcePages(image) {
  const pages=new Set();
  const sensitive=/^(?:token|access[_-]?token|auth(?:orization)?|auth[_-]?token|session(?:[_-]?id)?|sid|signature|sig|key|api[_-]?key|jwt|auth[_-]?key|hdnts|hdnea|awsaccesskeyid|googleaccessid|key-pair-id|policy|expires|x-amz-.+|x-goog-.+|__gda__|cf_clearance|__cf_bm)$/i;
  const values=[image?.sourcePage,...(Array.isArray(image?.sourcePages)?image.sourcePages:[])];
  for(const value of values) {
    if (!isActualPublisherPage(value)) continue;
    const url=new URL(value);
    for(const key of [...url.searchParams.keys()])if(sensitive.test(key))url.searchParams.delete(key);
    url.hash="";
    pages.add(url.href);
  }
  return [...pages];
}

// P1: preserve per-engine result cards. A same URL on two engines remains two
// independent cards with distinct IDs; preview and original URLs are untouched.
function appendUnmergedResult(map,image,engineId,index,runContext=null) {
  if (!image?.url && !image?.originalUrl) return false;
  const context=normalizeEngineRunContext(runContext,engineId);
  const id=String(engineId||image.engineId||"unknown")+":"+String(index);
  const key=map.has(id)?id+":"+crypto.randomUUID():id;
  const validPages=imageSourcePages(image);
  const {engineRunContexts:_untrustedRunContexts,...cleanImage}=image;
  map.set(key,{...cleanImage,resultId:key,engineId:engineId||image.engineId||"",
    sourcePage:validPages[0]||"",sourcePages:validPages,
    sourcePageStatus:validPages.length?"found":"missing",variants:imageVariants(image),
    ...(context?{engineRunContexts:[context]}:{})});
  return true;
}

// Publish a single engine's first-page and continuation images through one identity set.
// Cross-engine cards remain independent; duplicate same-engine images retain the first card ID
// while accumulating source-page and variant provenance.
function normalizeEngineRunContext(context,engineId){
 if(context===null||context===undefined)return null;
 if(!context||typeof context!=="object"||Array.isArray(context)||context.engineId!==engineId||
  typeof context.taskId!=="string"||!context.taskId||context.taskId.length>180||
  !Number.isSafeInteger(context.taskCreatedAt)||context.taskCreatedAt<=0||
  !(context.itemIndex===null||Number.isSafeInteger(context.itemIndex)&&context.itemIndex>=0)||
  !(context.region===null||typeof context.region==="string"&&/^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/.test(context.region))||
  typeof context.attemptId!=="string"||!context.attemptId||context.attemptId.length>180||
  typeof context.managerTaskId!=="string"||!context.managerTaskId||context.managerTaskId.length>180||
  !Number.isSafeInteger(context.managerGeneration)||context.managerGeneration<0||
  typeof context.engineRunId!=="string"||!context.engineRunId||context.engineRunId.length>1024)
  throw Error("ENGINE_IMAGE_RUN_CONTEXT_INVALID");
 return {taskId:context.taskId,taskCreatedAt:context.taskCreatedAt,itemIndex:context.itemIndex,
  engineId:context.engineId,region:context.region,attemptId:context.attemptId,
  managerTaskId:context.managerTaskId,managerGeneration:context.managerGeneration,engineRunId:context.engineRunId};
}
function engineRunContextFromManager(managerJob,taskId,taskCreatedAt,engineId,itemIndex=null){
 if(!managerJob||managerJob.runtimeVersion!==2||managerJob.engineId!==engineId||managerJob.itemIndex!==itemIndex)
  throw Error("ENGINE_RUN_CONTEXT_MANAGER_MISMATCH");
 const context=normalizeEngineRunContext({taskId,taskCreatedAt,itemIndex,engineId,region:managerJob.region??null,
  attemptId:managerJob.attemptId,managerTaskId:managerJob.managerTaskId,
  managerGeneration:managerJob.managerGeneration,engineRunId:managerJob.engineRunId},engineId);
 if(!context||!JingSouTaskRuntime.matchesContext(managerJob.runtime,context))
  throw Error("ENGINE_RUN_CONTEXT_MANAGER_MISMATCH");
 return context;
}
function galleryRetryManifestEvidenceRefs(evidence,state,isPartial=false){
 const refs=[];
 for(const [kind,row] of [["committed-image-set",evidence?.committedImages],["staged-image-set",evidence?.stagedImages]])
  if(row&&Number.isSafeInteger(row.count)&&row.count>=0&&typeof row.sha256==="string"&&/^[a-f0-9]{64}$/i.test(row.sha256))
   refs.push({kind,sha256:row.sha256,count:row.count});
 const manifest=evidence?.resultManifest;
 if(manifest&&["staged-image-set","committed-image-set"].includes(manifest.kind)&&
   Number.isSafeInteger(manifest.count)&&manifest.count>=0&&typeof manifest.sha256==="string"&&/^[a-f0-9]{64}$/i.test(manifest.sha256))
  refs.push(manifest);
 return refs;
}
function appendEngineImageBatch(map, images, engineId, seen, runContext=null) {
  if (!(seen instanceof Map)) throw new TypeError("ENGINE_IMAGE_SEEN_REQUIRED");
  const context=normalizeEngineRunContext(runContext,engineId);
  let added = 0;
  for (const image of Array.isArray(images) ? images : []) {
    if (!image?.url && !image?.originalUrl) continue;
    if (image.engineId && image.engineId !== engineId) continue;
    const identity = JingSouSearchContinuation.identity(image);
    if (!identity) continue;
    if (seen.has(identity)) {
      const id = seen.get(identity), existing = map.get(id);
      if (existing) {
        const merged = JingSouSearchContinuation.joinProvenance(existing, image);
        const pages = imageSourcePages(merged), variants = new Map();
        for (const item of [...(existing.variants || []), ...imageVariants(image)]) {
          if (item?.url) variants.set(item.url, item);
        }
        const contexts=new Map((Array.isArray(existing.engineRunContexts)?existing.engineRunContexts:[]).map(x=>[JSON.stringify(x),x]));
        if(context)contexts.set(JSON.stringify(context),context);
        map.set(id, {...merged, resultId:existing.resultId||id,
          engineId:existing.engineId||engineId||"", sourcePage:pages[0]||"",
          sourcePages:pages,sourcePageStatus:pages.length?"found":"missing",
          variants:[...variants.values()],...(contexts.size?{engineRunContexts:[...contexts.values()]}:{})});
        continue;
      }
      seen.delete(identity);
    }
    const index=map.size, baseId=String(engineId||image.engineId||"unknown")+":"+String(index);
    const id=map.has(baseId)?baseId+":"+crypto.randomUUID():baseId;
    const pages=imageSourcePages(image);
    const {engineRunContexts:_untrustedRunContexts,...cleanImage}=image;
    map.set(id,{...cleanImage,resultId:id,engineId:engineId||image.engineId||"",
      sourcePage:pages[0]||"",sourcePages:pages,
      sourcePageStatus:pages.length?"found":"missing",variants:imageVariants(image),
      ...(context?{engineRunContexts:[context]}:{})});
    seen.set(identity,id);added++;
  }
  return added;
}
async function digestEngineResultManifest(engineId,images,context,kind="staged-image-set"){
 const runContext=normalizeEngineRunContext(context,engineId);
 if(!runContext||!["staged-image-set","committed-image-set"].includes(kind))throw Error("ENGINE_RESULT_MANIFEST_CONTEXT_INVALID");
 const rows=(Array.isArray(images)?images:[]).filter(image=>image?.engineId===engineId&&
  Array.isArray(image.engineRunContexts)&&image.engineRunContexts.some(row=>JSON.stringify(row)===JSON.stringify(runContext))).map(image=>{
  const contexts=image.engineRunContexts;
  return {resultId:String(image.resultId||""),identity:JingSouSearchContinuation.identity(image),
   sourcePage:imageSourcePages(image)[0]||"",sourcePages:imageSourcePages(image),engineRunContexts:contexts};
 });
 rows.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
 const manifest={version:1,context:runContext,results:rows};
 const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(manifest)));
 return {kind,sha256:Array.from(new Uint8Array(digest),value=>value.toString(16).padStart(2,"0")).join(""),count:rows.length};
}

// Metadata-only continuation updates never insert a card or change its ID.
// Scope by engine and exact collector identity; keep all prior audit fields.
function applyContinuationProvenance(map, updates, engineId){
  if(!Array.isArray(updates)||!updates.length)return 0;
  const byIdentity=new Map();
  for(const item of updates){
    if(!item||(item.engineId&&item.engineId!==engineId))continue;
    const key=JingSouSearchContinuation.identity(item);
    if(key)byIdentity.set(key,byIdentity.has(key)?JingSouSearchContinuation.joinProvenance(byIdentity.get(key),item):item);
  }
  let changed=0;
  for(const [id,current] of map){
    if(current.engineId!==engineId)continue;
    const next=byIdentity.get(JingSouSearchContinuation.identity(current));
    if(!next)continue;
    const merged=JingSouSearchContinuation.joinProvenance(current,next);
    if(merged===current)continue;
    const validPages=imageSourcePages(merged);
    map.set(id,{...merged,sourcePage:validPages[0]||"",sourcePages:validPages,
      sourcePageStatus:validPages.length?"found":"missing"});
    changed++;
  }
  return changed;
}

// Persistent, privacy-minimized download state. Chrome's download event is the
// authority for completed/interrupted; download() returning an ID is only queued.
let downloadAuditQueue=Promise.resolve();
function updateDownloadAudit(id, patch, {browserConfirmed=false}={}) {
  if (!Number.isInteger(id) || id < 0) return Promise.resolve();
  downloadAuditQueue=downloadAuditQueue.catch(()=>{}).then(()=>JingSouDownloadLedger.withLock(async()=>{
    const {downloadAudit}=await chrome.storage.local.get("downloadAudit");
    const audit=downloadAudit && typeof downloadAudit==="object" ? downloadAudit : {};
    const key=String(id);
    // IndexedDB is authoritative after the one-time legacy import performed by
    // the quality manager. Never re-import the compatibility cache here: a
    // stale cache row could resurrect an attempt deliberately removed from IDB.
    const existing=typeof JingSouDownloadLedger!=="undefined"
      ? await JingSouDownloadLedger.get(id)
      : audit[key];
    if (!existing && patch.status!=="queued") return;
    const known=existing||{};
    const terminal=["completed","interrupted","canceled"].includes(known.status);
    // A delayed event must never downgrade a completed download. Interrupted
    // and canceled rows also remain terminal against stale queued/downloading
    // notifications; a later browser-confirmed completion may still upgrade.
    const browserResumed=browserConfirmed&&known.status==="interrupted"&&patch.status==="downloading";
    const staleTerminal=terminal&&(
      patch.status==="queued"||
      patch.status==="downloading"&&!browserResumed||
      known.status==="completed"&&patch.status!=="completed"||
      known.status==="canceled"&&patch.status!=="completed"
    );
    const safePatch=staleTerminal
      ? {...patch,status:known.status,errorCode:known.errorCode,failureCategory:known.failureCategory,
         ...(["completed","canceled"].includes(known.status)?{reconciliationPending:known.reconciliationPending===true}:{})}
      : patch;
    const next={...known,...safePatch,id,updatedAt:Date.now()};
    // Browser-owned audit updates supersede in-flight disk probes.
    delete next.diskProbeId;
    // Durable write first. Failure must not be reported as a persisted audit.
    if(typeof JingSouDownloadLedger!=="undefined")await JingSouDownloadLedger.put(next);
    audit[key]=next;
    const all=Object.values(audit).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
    const active=all.filter(r=>["queued","downloading"].includes(r.status));
    const recent=all.filter(r=>!["queued","downloading"].includes(r.status)).slice(0,200);
    const snapshot=Object.fromEntries([...active,...recent].map(r=>[String(r.id),r]));
    await chrome.storage.local.set({downloadAudit:snapshot});
  }));
  return downloadAuditQueue;
}
const DOWNLOAD_AUDIT_RECONCILE_ALARM="jingsou-download-audit-reconcile";
let downloadAuditReconcilePromise=null;
let downloadAuditReconcileRequested=false;
async function scheduleDownloadAuditReconciliation(){
 if(!chrome.alarms?.create)return false;
 await chrome.alarms.create(DOWNLOAD_AUDIT_RECONCILE_ALARM,{delayInMinutes:1,periodInMinutes:1});
 return true;
}
const DOWNLOAD_AUDIT_SEARCH_TIMEOUT_MS=10000;
const downloadAuditSearchEpochs=new Map();
let downloadAuditSearchSequence=0;
function searchDownloadAuditItem(downloadId,timeoutMs=DOWNLOAD_AUDIT_SEARCH_TIMEOUT_MS){
 const limit=Number.isSafeInteger(timeoutMs)&&timeoutMs>0?timeoutMs:DOWNLOAD_AUDIT_SEARCH_TIMEOUT_MS;
 // Search calls may settle out of order. A delayed older DownloadsItem snapshot
 // must never overwrite a newer browser observation for the same download ID.
 const epoch=++downloadAuditSearchSequence;
 downloadAuditSearchEpochs.set(downloadId,epoch);
 return new Promise((resolve,reject)=>{
  let settled=false;
  const finish=(error,rows)=>{
   if(settled)return;settled=true;clearTimeout(timer);
   if(downloadAuditSearchEpochs.get(downloadId)===epoch)downloadAuditSearchEpochs.delete(downloadId);
   if(error)reject(error);else resolve(rows);
  };
  const timer=setTimeout(()=>finish(Error("DOWNLOAD_AUDIT_SEARCH_TIMEOUT")),limit);
  Promise.resolve().then(()=>chrome.downloads.search({id:downloadId})).then(rows=>{
   if(downloadAuditSearchEpochs.get(downloadId)!==epoch){finish(Error("DOWNLOAD_AUDIT_SEARCH_SUPERSEDED"));return;}
   finish(null,rows);
  },error=>finish(error));
 });
}
async function reconcileDownloadAuditItem(downloadId){
 const [item]=await searchDownloadAuditItem(downloadId);
 if(!item||item.id!==downloadId)return false;
 const observed=extractDownloadDelta({id:item.id,state:{current:item.state},error:{current:item.error}});
 if(!observed)return false;
 await updateDownloadAudit(downloadId,{
  ...observed,
  bytesReceived:Math.max(0,Number(item.bytesReceived)||0),
  totalBytes:Math.max(0,Number(item.totalBytes)||0),
  reportedMime:typeof item.mime==="string"?item.mime.slice(0,100):"",
  ...(typeof item.exists==="boolean"?{fileExists:item.exists,diskCheckedAt:Date.now()}: {}),
  reconciliationPending:false
 },{browserConfirmed:true});
 if(observed.status==="downloading")await scheduleDownloadAuditReconciliation();
 return true;
}
async function reconcilePendingDownloadAuditsPass(){
  const rows=(await JingSouDownloadLedger.list())
   .filter(row=>Number.isSafeInteger(row?.id)&&(row?.reconciliationPending===true||["queued","downloading"].includes(row?.status)))
   .sort((a,b)=>a.id-b.id);
  const state=await chrome.storage.local.get("downloadAuditReconcileCursor");
  const cursor=Number.isSafeInteger(state.downloadAuditReconcileCursor)?state.downloadAuditReconcileCursor:-1;
  let start=rows.findIndex(row=>row.id>cursor);if(start<0)start=0;
  const batch=rows.slice(start).concat(rows.slice(0,start)).slice(0,100);
  let checked=0,nextIndex=0,active=0,maxActive=0;
  async function worker(){
   while(true){
    const index=nextIndex++;if(index>=batch.length)return;
    const row=batch[index];checked++;active++;maxActive=Math.max(maxActive,active);
    try{await reconcileDownloadAuditItem(row.id);}
    catch(error){console.warn("下载账本浏览器状态回读待重试",row.id,String(error?.message||error));}
    finally{active--;}
   }
  }
  await Promise.all(Array.from({length:Math.min(6,batch.length)},worker));
  if(batch.length)await chrome.storage.local.set({downloadAuditReconcileCursor:batch[batch.length-1].id});
  const latest=await JingSouDownloadLedger.list();
  const remains=latest.some(row=>row?.reconciliationPending===true||["queued","downloading"].includes(row?.status));
  if(remains)await scheduleDownloadAuditReconciliation();
  else{
   if(chrome.alarms?.clear)await chrome.alarms.clear(DOWNLOAD_AUDIT_RECONCILE_ALARM);
   await chrome.storage.local.remove("downloadAuditReconcileCursor");
  }
  return {checked,pending:latest.filter(row=>row?.reconciliationPending===true||["queued","downloading"].includes(row?.status)).length};
}

async function reconcilePendingDownloadAudits(){
 if(downloadAuditReconcilePromise){
  // A caller may have committed a new queued row after the active pass took
  // its snapshot. Joining the promise alone would silently miss that row.
  downloadAuditReconcileRequested=true;
  return downloadAuditReconcilePromise;
 }
 const running=(async()=>{
  let summary={checked:0,pending:0},passes=0;
  do{
   downloadAuditReconcileRequested=false;
   summary=await reconcilePendingDownloadAuditsPass();
   passes++;
  }while(downloadAuditReconcileRequested&&passes<3);
  if(downloadAuditReconcileRequested){
   downloadAuditReconcileRequested=false;
   await scheduleDownloadAuditReconciliation().catch(()=>{});
  }
  return summary;
 })();
 downloadAuditReconcilePromise=running;
 return running.finally(()=>{
  if(downloadAuditReconcilePromise===running)downloadAuditReconcilePromise=null;
  // A request can arrive after the bounded pass loop and its in-loop alarm
  // check but before this single-flight owner is released.
  if(downloadAuditReconcileRequested){
   downloadAuditReconcileRequested=false;
   void scheduleDownloadAuditReconciliation().catch(()=>{});
  }
 });
}

async function persistQueuedDownloadAudit(downloadId,queuedAudit){
 let saved=false,lastError=null;
 for(let attempt=0;attempt<3&&!saved;attempt++){
  try{await updateDownloadAudit(downloadId,{...queuedAudit,reconciliationPending:true});saved=true;}
  catch(error){lastError=error;if(attempt<2)await new Promise(resolve=>setTimeout(resolve,40*(attempt+1)));}
 }
 if(!saved){
  try{await chrome.downloads.cancel(downloadId);}catch{}
  const failure=Error("DOWNLOAD_AUDIT_PERSIST_FAILED");failure.cause=lastError;throw failure;
 }
 // A terminal/in-progress browser event may have arrived before the queued
 // audit row existed. Re-read Chrome after durable admission; if the read is
 // temporarily unavailable, retain a durable pending flag and retry on alarm
 // and the next MV3 worker startup instead of silently losing that transition.
 try{
  if(!await reconcileDownloadAuditItem(downloadId))await scheduleDownloadAuditReconciliation();
 }catch(error){
  console.warn("下载准入后的浏览器状态回读待重试",downloadId,String(error?.message||error));
  await scheduleDownloadAuditReconciliation().catch(()=>{});
 }
 return true;
}

function downloadFailureCategory(errorCode) {
  const value=String(errorCode||"").toUpperCase();
  if (/SERVER_(?:FORBIDDEN|UNAUTHORIZED)|403|401/.test(value)) return "ACCESS_DENIED";
  if (/SERVER_(?:BAD_CONTENT|NO_RANGE|UNREACHABLE|FAILED)|404|410/.test(value)) return "REMOTE_UNAVAILABLE";
  if (/NETWORK_|SERVER_TIMEOUT/.test(value)) return "NETWORK_ERROR";
  if (/FILE_(?:NO_SPACE|ACCESS_DENIED|NAME_TOO_LONG|TOO_LARGE)/.test(value)) return "LOCAL_FILE_ERROR";
  if (/USER_CANCELED|USER_SHUTDOWN/.test(value)) return "CANCELED";
  return "DOWNLOAD_INTERRUPTED";
}
function extractDownloadDelta(delta) {
  if (!delta || !Number.isInteger(delta.id)) return null;
  const state=delta.state?.current;
  if (!["complete","interrupted","in_progress"].includes(state))return null;
  return {
    status:state==="complete"?"completed":state==="interrupted"?"interrupted":"downloading",
    ...(state==="interrupted"
      ? {errorCode:String(delta.error?.current||"UNKNOWN").slice(0,80).replace(/[^A-Z0-9_]/gi,""),
          failureCategory:downloadFailureCategory(delta.error?.current)} : {})
  };
}
if (typeof chrome!=="undefined" && chrome.downloads?.onChanged?.addListener)
chrome.downloads.onChanged.addListener(delta=>{
  const patch=extractDownloadDelta(delta);
  if (!patch) return;
  // Reconcile every state transition against the current browser-owned item.
  // This also distinguishes a genuinely resumed interrupted download from a
  // stale in_progress event that arrived after a newer completion.
  void (async()=>{
    const evidence={...patch,reconciliationPending:true};
    let browserConfirmed=false;
    try{
      const [item]=await searchDownloadAuditItem(delta.id);
      if(item?.id===delta.id){
        const observed=extractDownloadDelta({id:item.id,state:{current:item.state},error:{current:item.error}});
        if(observed){
          Object.assign(evidence,observed);
          evidence.reconciliationPending=false;
          browserConfirmed=true;
        }
        evidence.bytesReceived=Math.max(0,Number(item.bytesReceived)||0);
        evidence.totalBytes=Math.max(0,Number(item.totalBytes)||0);
        evidence.reportedMime=String(item.mime||"").slice(0,100);
        if(typeof item.exists==="boolean"){evidence.fileExists=item.exists;evidence.diskCheckedAt=Date.now();}
      }
    }catch(error){
      // A newer browser search owns this ID. Persist only the retry marker;
      // the older event delta is not authoritative enough to replace status
      // or failure details while that newer observation is pending.
      if(error?.message==="DOWNLOAD_AUDIT_SEARCH_SUPERSEDED"){
        evidence.status=undefined;
        delete evidence.errorCode;delete evidence.failureCategory;
      }
    }
    const reconciledPatch=evidence.status===undefined?{reconciliationPending:true}:evidence;
    await updateDownloadAudit(delta.id,reconciledPatch,{browserConfirmed});
    if(reconciledPatch.reconciliationPending||reconciledPatch.status==="downloading")await scheduleDownloadAuditReconciliation().catch(()=>{});
  })().catch(error=>console.warn("下载审计更新失败",String(error?.message||error)));
});

// Serialize admission per image identity while requests may overlap.
const activeDownloadKeys=new Set();
function downloadTaskGeneration(item) {
  if(!Object.hasOwn(item||{},"taskCreatedAt"))return 0;
  const value=item.taskCreatedAt;
  if(typeof value==="number")return Number.isSafeInteger(value)&&value>0?value:null;
  if(typeof value==="string"&&/^[1-9]\d*$/.test(value)){
    const parsed=Number(value);
    return Number.isSafeInteger(parsed)&&parsed>0?parsed:null;
  }
  return null;
}
function downloadLegacyIdentity(item) {
  return item?.taskId && item?.resultId ? JSON.stringify([String(item.taskId),String(item.resultId)]) : "";
}
function downloadIdentity(item) {
  const generation=downloadTaskGeneration(item);
  return item?.taskId&&item?.resultId&&generation!==null
    ?JSON.stringify([String(item.taskId),generation,String(item.resultId)])
    :"";
}
async function downloadIdentityHash(item) {
  // Keep the durable legacy hash stable for history compatibility; generation
  // is an independent, explicit dimension in reservation and group identity.
  const key=downloadLegacyIdentity(item);
  if(!key)return "";
  const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(key));
  return Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,"0")).join("");
}
async function reserveDownloadIdentity(item) {
  const key=downloadIdentity(item);
  if(!key)return "";
  if(activeDownloadKeys.has(key))return null;
  activeDownloadKeys.add(key);
  try {
    await downloadAuditQueue.catch(()=>{});
    const {downloadAudit}=await chrome.storage.local.get("downloadAudit");
    const records=new Map();
    if(typeof JingSouDownloadLedger!=="undefined"){
      await JingSouDownloadLedger.migrate(downloadAudit||{});
      for(const row of await JingSouDownloadLedger.list())records.set(String(row.id),row);
    }else{
      for(const [id,row] of Object.entries(downloadAudit||{}))records.set(id,row);
    }
    const identityHash=await downloadIdentityHash(item);
    const generation=downloadTaskGeneration(item);
    const existing=[...records.values()].some(r=>{
      const sameBase=r?.taskId===String(item.taskId)&&r?.resultId===String(item.resultId);
      // The task/result tuple is authoritative. A stale or corrupt digest
      // must never bypass de-duplication; bounded fields also cover legacy
      // rows whose identifiers were truncated before persistence.
      const boundedBase=r?.taskId===String(item.taskId).slice(0,140)&&r?.resultId===String(item.resultId).slice(0,140);
      const rowGeneration=downloadTaskGeneration(r);
      // A legacy row without a generation is ambiguous and blocks conservatively;
      // two known, different generations are distinct download identities.
      const sameGeneration=!generation||!rowGeneration||generation===rowGeneration;
      // Full tuples are authoritative; truncated rows use the stable digest
      // to distinguish long identifiers, while hashless legacy rows block safely.
      const sameIdentity=sameBase||(boundedBase&&(!r?.identityHash||r.identityHash===identityHash));
      return sameIdentity&&sameGeneration&&["queued","downloading","completed"].includes(r?.status);
    });
    if(existing){activeDownloadKeys.delete(key);return null;}
    return key;
  }catch(error){activeDownloadKeys.delete(key);throw error;}
}
async function readBatchTaskForDownload(taskId){
 const db=await new Promise((resolve,reject)=>{
  const request=indexedDB.open("jingsou-tasks",1);
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error||Error("BATCH_TASK_DB_OPEN_FAILED"));
 });
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction("tasks","readonly"),request=tx.objectStore("tasks").get(taskId);
  let value=null;request.onsuccess=()=>{value=request.result||null;};
  request.onerror=()=>reject(request.error||Error("BATCH_TASK_DB_READ_FAILED"));
  tx.oncomplete=()=>resolve(value);tx.onerror=tx.onabort=()=>reject(tx.error||Error("BATCH_TASK_DB_READ_FAILED"));
 });}finally{db.close();}
}
function canonicalDownloadRunContexts(value,taskId,generation,engineId){
 if(!Array.isArray(value)||!value.length||value.length>32)throw Error("DOWNLOAD_SOURCE_CONTEXT_INVALID");
 const keys="attemptId,engineId,engineRunId,itemIndex,managerGeneration,managerTaskId,region,taskCreatedAt,taskId";
 const id=v=>typeof v==="string"&&/^[A-Za-z0-9][A-Za-z0-9:_-]{0,179}$/.test(v);
 const rows=value.map(row=>{
  if(!row||typeof row!=="object"||Array.isArray(row)||Object.keys(row).sort().join(",")!==keys||
     !id(row.taskId)||row.taskId!==taskId||row.taskCreatedAt!==generation||!id(row.engineId)||row.engineId!==engineId||
     !(row.itemIndex===null||Number.isSafeInteger(row.itemIndex)&&row.itemIndex>=0)||
     !(row.region===null||typeof row.region==="string"&&/^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/.test(row.region))||
     !id(row.attemptId)||!id(row.managerTaskId)||!Number.isSafeInteger(row.managerGeneration)||row.managerGeneration<0||
     typeof row.engineRunId!=="string"||!row.engineRunId||row.engineRunId.length>1024)
    throw Error("DOWNLOAD_SOURCE_CONTEXT_INVALID");
  return {taskId:row.taskId,taskCreatedAt:row.taskCreatedAt,itemIndex:row.itemIndex,engineId:row.engineId,
   region:row.region,attemptId:row.attemptId,managerTaskId:row.managerTaskId,managerGeneration:row.managerGeneration,engineRunId:row.engineRunId};
 });
 const scope=JSON.stringify([rows[0].taskId,rows[0].taskCreatedAt,rows[0].itemIndex,rows[0].engineId]);
 if(rows.some(row=>JSON.stringify([row.taskId,row.taskCreatedAt,row.itemIndex,row.engineId])!==scope))
  throw Error("DOWNLOAD_SOURCE_CONTEXT_SCOPE_MISMATCH");
 rows.sort((a,b)=>a.attemptId.localeCompare(b.attemptId)||a.engineRunId.localeCompare(b.engineRunId));
 if(new Set(rows.map(row=>row.attemptId)).size!==rows.length)throw Error("DOWNLOAD_SOURCE_CONTEXT_DUPLICATE_ATTEMPT");
 return {rows,manifest:JSON.stringify(rows)};
}
async function resolveDownloadSourceRunContext(item,generation){
 const first=Array.isArray(item?.engineRunContexts)?item.engineRunContexts[0]:null;
 const taskId=String(item?.taskId||first?.taskId||"");
 const engineId=String(item?.engineId||item?.sourceEngine||first?.engineId||"");
 const legacy={status:"legacy-unbound",...(taskId?{taskId}:{}),...(generation>0?{taskCreatedAt:generation}:{}),...(engineId?{sourceEngine:engineId}:{})};
 let images=[],managerJob=null;
 if(taskId&&generation>0){
  const gallery=await readGalleryTask(taskId).catch(()=>null);
  if(gallery?.taskId===taskId&&Number(gallery.createdAt)===generation&&Array.isArray(gallery.images)){
   images=gallery.images;managerJob=gallery.engineStatuses?.[engineId]?.managerJob;
  }else{
   const batch=await readBatchTaskForDownload(taskId).catch(()=>null);
   if(batch?.taskId===taskId&&Number(batch.createdAt)===generation&&Array.isArray(batch.results)){
    const wanted=first&&Number.isSafeInteger(first.itemIndex)?first.itemIndex:null;
    const candidates=batch.results.filter(row=>wanted===null?true:row.index===wanted);
    const matched=candidates.filter(row=>(row.images||[]).some(image=>image?.resultId===item.resultId&&image?.engineId===engineId));
    if(matched.length===1){images=matched[0].images||[];managerJob=matched[0].engineStatuses?.[engineId]?.managerJob;}
   }
  }
 }
 if(!Array.isArray(item?.engineRunContexts)||!item.engineRunContexts.length){
  if(managerJob?.runtimeVersion===2)throw Error("DOWNLOAD_SOURCE_CONTEXT_MISSING");
  return legacy;
 }
 if(!taskId||!engineId||!Number.isSafeInteger(generation)||generation<1)throw Error("DOWNLOAD_SOURCE_TASK_ID_INVALID");
 const {rows,manifest}=canonicalDownloadRunContexts(item.engineRunContexts,taskId,generation,engineId);
 const itemIndex=rows[0].itemIndex;
 if(!Array.isArray(images)||!managerJob)throw Error("DOWNLOAD_SOURCE_TASK_SNAPSHOT_MISSING");
 const identity=JingSouSearchContinuation.identity(item);
 if(!identity||typeof item.resultId!=="string"||!item.resultId)throw Error("DOWNLOAD_SOURCE_RESULT_IDENTITY_MISSING");
 const savedRows=images.filter(image=>image?.engineId===engineId&&image?.resultId===item.resultId&&JingSouSearchContinuation.identity(image)===identity);
 if(savedRows.length!==1)throw Error("DOWNLOAD_SOURCE_RESULT_CARD_MISMATCH");
 if(canonicalDownloadRunContexts(savedRows[0].engineRunContexts,taskId,generation,engineId).manifest!==manifest)
  throw Error("DOWNLOAD_SOURCE_CONTEXT_SNAPSHOT_MISMATCH");
 const runContext=engineRunContextFromManager(managerJob,taskId,generation,engineId,itemIndex);
 if(!rows.some(row=>JSON.stringify(row)===JSON.stringify(runContext)))throw Error("DOWNLOAD_SOURCE_ATTEMPT_NOT_CURRENT");
 const refs=Array.isArray(managerJob.runtime?.evidenceRefs)?managerJob.runtime.evidenceRefs:[];
 let confirmed=false;
 for(const ref of refs.filter(row=>row&&["staged-image-set","committed-image-set"].includes(row.kind)&&/^[a-f0-9]{64}$/i.test(row.sha256||""))){
  try{const actual=await digestEngineResultManifest(engineId,images.filter(image=>image?.engineId===engineId),runContext,ref.kind);
   if(actual.sha256===ref.sha256&&actual.count===ref.count){confirmed=true;break;}}catch{}
 }
 if(!confirmed)throw Error("DOWNLOAD_SOURCE_RUNTIME_MANIFEST_MISMATCH");
 const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(manifest));
 const sha256=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,"0")).join("");
 return {status:"engine-run-verified",taskId,taskCreatedAt:generation,sourceEngine:engineId,manifest,sha256,
  sourceAttemptId:runContext.attemptId,sourceEngineRunId:runContext.engineRunId,sourceManagerTaskId:runContext.managerTaskId,
  sourceRegion:runContext.region,sourceManagerGeneration:runContext.managerGeneration,
  ...(runContext.itemIndex!==null?{sourceItemIndex:runContext.itemIndex}:{})};
}
async function downloadImages(entries) {
  const { downloadFormat, downloadConcurrency, downloadFolder, downloadNameTemplate } = await chrome.storage.local.get(["downloadFormat", "downloadConcurrency", "downloadFolder", "downloadNameTemplate"]);
  const items = entries.map((entry) => {if(typeof entry === "string")return {downloadUrl:entry,url:entry};const first=Array.isArray(entry?.engineRunContexts)?entry.engineRunContexts[0]:null;return {...entry,...(entry?.taskId===undefined&&first?{taskId:first.taskId}:{}),...(entry?.taskCreatedAt===undefined&&first?{taskCreatedAt:first.taskCreatedAt}:{})};});
  const format = downloadFormat || "original";
  if (format !== "original") await ensureOffscreenDocument();
  let queued = 0;
  let failed = 0;
  const failureReasons = {};
  const fail = reason => { failed++; failureReasons[reason] = (failureReasons[reason] || 0) + 1; };
  let nextIndex = 0;
  let skippedDuplicates=0;
  const downloadOne = async (item, index) => {
    let lock="";
    try {
    const generation=downloadTaskGeneration(item);
     if(generation===null){fail("下载任务代次无效");return;}
     const sourceRunContext=await resolveDownloadSourceRunContext(item,generation);
     if(sourceRunContext.taskId&&!item.taskId)item={...item,taskId:sourceRunContext.taskId};
     lock=await reserveDownloadIdentity(item);
    if(lock===null){skippedDuplicates++;return;}
    const identityHash=await downloadIdentityHash(item);
    const url = item.downloadUrl || item.originalUrl || item.url;
    if (typeof url!=="string" || !/^(?:https?:\/\/|data:image\/)/i.test(url)) {
      fail("图片链接无效");
      return;
    }
    let stage = "准备图片";
    try {
      let downloadUrl = url;
      let converted = false;
      if (format !== "original") {
        stage = "图片格式转换失败";
        const result = await chrome.runtime.sendMessage({ target: "offscreen", type: "convertImage", url, format });
        if (result?.ok && result.dataUrl) { downloadUrl = result.dataUrl; converted = true; }
        else throw new Error(result?.error || `无法转换为 ${format.toUpperCase()} 格式`);
      }
      const inlineExt=url.startsWith("data:")?({"image/png":"png","image/jpeg":"jpg","image/webp":"webp","image/gif":"gif","image/avif":"avif"}[/^data:([^;,]+)/i.exec(url)?.[1]?.toLowerCase()]||"png"):null;
      const path = inlineExt ? "base64-image."+inlineExt : new URL(url).pathname;
      const tail = path.split("/").pop() || `image-${index + 1}.jpg`;
      let rawName = tail;
      try { rawName = decodeURIComponent(tail); } catch {}
      rawName = rawName.split("?")[0];
      const baseName = rawName.replace(/\.[a-z0-9]{2,5}$/i, "").replace(/[\\/:*?"<>|]/g, "_").slice(-110) || `image-${index + 1}`;
      const originalExt = rawName.match(/\.([a-z0-9]{2,5})$/i)?.[1] || "jpg";
      const extension = converted ? (format === "jpeg" ? "jpg" : format) : originalExt;
      const clean = (value) => String(value || "").replace(/[\\/:*?"<>|]/g, "_").trim();
      const template = downloadNameTemplate || "{index}-{name}";
      const fileName = template.replaceAll("{index}", String(index + 1).padStart(3, "0")).replaceAll("{name}", baseName).replaceAll("{engine}", clean(item.sourceEngine || "未知引擎")).replaceAll("{width}", String(item.width || 0)).replaceAll("{height}", String(item.height || 0));
      const folder = clean(downloadFolder || "镜搜图片") || "镜搜图片";
      stage = "浏览器未接收下载请求";
      const downloadId=await chrome.downloads.download({ url: downloadUrl, filename: `${folder}/${clean(fileName).slice(0, 150)}.${extension}`, conflictAction: "uniquify", saveAs: false });
      if (!Number.isInteger(downloadId) || downloadId<0) throw new Error("浏览器未返回下载任务 ID");
      const originalByteEvidence=JingSouGalleryQuality.validOriginalByteEvidence(item.originalByteEvidence);
      const originalVerified = !converted && url === item.verifiedOriginalUrl &&
        JingSouGalleryQuality.verifiedOriginalMatches(item) && !!originalByteEvidence &&
        item.photoEvidenceSyncStatus==="synced" && typeof item.photoEvidenceId==="string" && !!item.photoEvidenceId &&
        typeof item.taskId==="string" && !!item.taskId && generation>0 &&
        typeof item.resultId==="string" && !!item.resultId && typeof (item.engineId||item.sourceEngine)==="string" && !!(item.engineId||item.sourceEngine) && sourceRunContext.status==="engine-run-verified";
      const queuedAudit={
        status:"queued",identityHash,resultId:String(item.resultId||"").slice(0,140),
        sourceEngine:String(item.engineId||item.sourceEngine||"").slice(0,100),
        sourceRunContextStatus:sourceRunContext.status,
        ...(sourceRunContext.manifest?{sourceRunContextManifest:sourceRunContext.manifest,sourceRunContextSha256:sourceRunContext.sha256,
          sourceAttemptId:sourceRunContext.sourceAttemptId,sourceEngineRunId:sourceRunContext.sourceEngineRunId,
          sourceManagerTaskId:sourceRunContext.sourceManagerTaskId,sourceRegion:sourceRunContext.sourceRegion,
          sourceManagerGeneration:sourceRunContext.sourceManagerGeneration,
          ...(sourceRunContext.sourceItemIndex!==undefined?{sourceItemIndex:sourceRunContext.sourceItemIndex}:{})}:{}),
        originalLinkStatus:String(item.originalLinkStatus||"unknown").slice(0,40),
        taskId:String(item.taskId||"").slice(0,140),
        ...(generation>0?{taskCreatedAt:generation}:{}),
        requestedQuality:String(item.requestedQuality||"").slice(0,35),
        retryMode:String(item.retryMode||"").slice(0,20),
        previewWidth:Math.max(0,Number(item.width)||0),
        previewHeight:Math.max(0,Number(item.height)||0),
        verifiedOriginalWidth:originalVerified ? Math.max(0,Number(item.originalWidth)||0) : 0,
        verifiedOriginalHeight:originalVerified ? Math.max(0,Number(item.originalHeight)||0) : 0,
        verifiedOriginalByteLength:originalVerified ? originalByteEvidence.byteLength : 0,
        verifiedOriginalSha256:originalVerified ? originalByteEvidence.sha256 : "",
        photoEvidenceId:originalVerified ? String(item.photoEvidenceId||"").slice(0,140) : "",
        quality:originalVerified?"verified-original":url===item.url?"preview-only":"unverified-candidate",
        bytesReceived:0
      };
      // An accepted download is counted only after its owned audit row is durable.
      stage="下载记录持久化失败";
      await persistQueuedDownloadAudit(downloadId,queuedAudit);
      queued++;
      return;
    } catch (error) { fail(stage); console.warn("图片下载提交失败", downloadFailureCategory(error?.message)); }
    } catch (error) {
      // An unconfirmed ledger read or identity digest must block only this
      // item. Other workers must finish before the batch receipt is returned.
      fail("下载记录核验失败");
      console.warn("下载身份核验失败",downloadFailureCategory(error?.message));
    } finally { if(lock)activeDownloadKeys.delete(lock); }
  };
  const concurrency = Math.min(Math.max(1, Number(downloadConcurrency) || (format === "original" ? 8 : 4)), format === "original" ? 16 : 8, Math.max(1, items.length));
  await Promise.all(Array.from({ length: concurrency }, async () => { while (nextIndex < items.length) { const index = nextIndex++; await downloadOne(items[index], index); } }));
  // queued means Chrome accepted a download request, not that bytes were saved.
  return { count:queued, queued, failed, failureReasons, skippedDuplicates };
}

// Direct PDF resources use their own bounded byte path, never image conversion.
function directResourceUrl(raw){
 if(typeof raw!=='string'||raw.length>8192||ResourceBookmarkDispatch.safeTargetUrl(raw)!==raw)return null;
 const url=new URL(raw),ext=/\.(pdf|pptx|mp4)$/i.exec(url.pathname)?.[1]?.toLowerCase();
 if(url.protocol!=='https:'||url.port||url.hash||!ext)return null;
 const mime={pdf:'application/pdf',pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation',mp4:'video/mp4'}[ext];
 return {url,ext,mime};
}
function directPdfUrl(raw){
 const entry=directResourceUrl(raw);return entry?.ext==='pdf'?entry.url:null;
}
function validPdfHeader(bytes){
 return bytes?.length>=8&&[37,80,68,70,45].every((v,i)=>bytes[i]===v)&&
   bytes[5]>=48&&bytes[5]<=57&&bytes[6]===46&&bytes[7]>=48&&bytes[7]<=57;
}
// Container evidence only: no extraction, XML execution or macro handling.
function validPptxContainer(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length<22)return false;
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),n=bytes.length;
 let end=-1;
 for(let i=n-22;i>=Math.max(0,n-65557);i--)if(v.getUint32(i,true)===0x06054b50&&i+22+v.getUint16(i+20,true)===n){end=i;break;}
 if(end<0||v.getUint16(end+4,true)||v.getUint16(end+6,true))return false;
 const count=v.getUint16(end+10,true),size=v.getUint32(end+12,true),offset=v.getUint32(end+16,true);
 if(!count||count>4096||count!==v.getUint16(end+8,true)||offset+size!==end)return false;
 const seen=new Set(),required=new Set(['[Content_Types].xml','_rels/.rels','ppt/presentation.xml']);
 let p=offset;
 for(let k=0;k<count;k++){
  if(p+46>end||v.getUint32(p,true)!==0x02014b50)return false;
  const flags=v.getUint16(p+8,true),method=v.getUint16(p+10,true),packed=v.getUint32(p+20,true),nameLen=v.getUint16(p+28,true),extra=v.getUint16(p+30,true),comment=v.getUint16(p+32,true),local=v.getUint32(p+42,true);
  if(flags&1||![0,8].includes(method)||v.getUint16(p+34,true)||!nameLen||nameLen>1024||p+46+nameLen+extra+comment>end||local+30>offset||v.getUint32(local,true)!==0x04034b50)return false;
  const localName=v.getUint16(local+26,true),localExtra=v.getUint16(local+28,true),dataStart=local+30+localName+localExtra;
  if(localName!==nameLen||dataStart+packed>offset||v.getUint16(local+6,true)!==flags||v.getUint16(local+8,true)!==method)return false;
  const name=String.fromCharCode(...bytes.subarray(p+46,p+46+nameLen));
  if(name!==String.fromCharCode(...bytes.subarray(local+30,local+30+localName))||seen.has(name)||name.startsWith('/')||name.includes('\\')||name.includes('\0')||name.split('/').includes('..')||/vbaProject|(?:^|\/)activeX\//i.test(name))return false;
  seen.add(name);
  if(required.has(name)){if(!packed||!v.getUint32(p+24,true))return false;required.delete(name);}
  p+=46+nameLen+extra+comment;
 }
 return p===end&&!required.size;
}
function validMp4Container(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length<24)return false;
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),n=bytes.length;
 let p=0,moov=false,mdat=false,boxes=0;
 while(p<n){
  if(++boxes>4096||p+8>n)return false;
  const size=v.getUint32(p),kind=String.fromCharCode(...bytes.subarray(p+4,p+8));
  // Support only complete, bounded ordinary boxes on this download path.
  if(size<8||p+size>n)return false;
  if(p===0&&(kind!=='ftyp'||size<16||(size-16)%4!==0))return false;
  if(kind==='moov'){if(moov||size<=8)return false;moov=true;}
  if(kind==='mdat'){if(size<=8)return false;mdat=true;}
  p+=size;
 }
 return p===n&&moov&&mdat;
}
const activeResourcePdf=new Set();
async function downloadResourcePdf(raw){
 if(!directPdfUrl(raw))throw Error('PDF直链无效');
 return downloadResourceFile(raw);
}
async function downloadResourceFile(raw){
 const entry=directResourceUrl(raw);if(!entry)throw Error('资源直链无效');
 const {url,ext,mime:expectedMime}=entry;
 const origins=[url.origin+'/*'],allowed=()=>chrome.permissions.contains({origins});
 if(activeResourcePdf.has(url.href))throw Error('此文件正在提交下载，请勿重复操作');
 activeResourcePdf.add(url.href);
 const limit=8*1024*1024;
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),20000);
 let reader;
 try{
  if(!await allowed())throw Error('未授权读取PDF来源');
  const response=await fetch(url.href,{credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store',signal:ctrl.signal});
  const mime=(response.headers.get('content-type')||'').split(';')[0].trim().toLowerCase(),size=Number(response.headers.get('content-length'));
  if(!response.ok||response.status!==200||response.url!==url.href||mime!==expectedMime||size>limit||!response.body)throw Error('来源未返回完整、类型匹配的文件，或超过8 MiB');
  reader=response.body.getReader();const chunks=[];let total=0;
  for(;;){const {done,value}=await reader.read();if(done)break;if(!value||!value.byteLength)continue;total+=value.byteLength;if(total>limit)throw Error('资源文件超过8 MiB');chunks.push(value);}
  const bytes=new Uint8Array(total);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
  if(!(ext==='pdf'?validPdfHeader(bytes):ext==='pptx'?validPptxContainer(bytes):validMp4Container(bytes)))throw Error('文件容器证据不匹配，未提交下载');
  if(ctrl.signal.aborted||!await allowed())throw Error('来源授权或读取时限已变化');
  const pieces=[];for(let i=0;i<bytes.length;i+=16384)pieces.push(String.fromCharCode(...bytes.subarray(i,i+16384)));
  const dataUrl='data:'+expectedMime+';base64,'+btoa(pieces.join(''));
  let filename=url.pathname.split('/').pop()||'resource.'+ext;try{filename=decodeURIComponent(filename);}catch{}
  filename=filename.replace(/[\\/:*?"<>|\x00-\x1f\x7f]/g,'_').replace(/\.(pdf|pptx|mp4)$/i,'').slice(0,100).trim()||'resource';
  if(!await allowed()||ctrl.signal.aborted)throw Error('提交前授权已变化');
  const id=await chrome.downloads.download({url:dataUrl,filename:'镜搜资源/'+filename+'.'+ext,conflictAction:'uniquify',saveAs:false});
  if(!Number.isInteger(id)||id<0)throw Error('浏览器未确认下载任务');
  const auditConfirmed=await persistQueuedDownloadAudit(id,{
   status:'queued',sourceEngine:url.hostname,requestedQuality:'resource-file',
   quality:'resource-file',reportedMime:expectedMime,bytesReceived:0
  });
  // MIME and bounded container evidence, not full file parsing or saved disk bytes.
  return {queued:1,downloadId:id,auditConfirmed,checkedBytes:total};
 }finally{clearTimeout(timer);if(reader)try{await reader.cancel();}catch{}ctrl.abort();activeResourcePdf.delete(url.href);}
}

let fluxDownBatchActive = false;
async function fluxDownConnection() {
  const {fluxDownToken,fluxDownPort=17800} = await chrome.storage.local.get(["fluxDownToken","fluxDownPort"]);
  if (typeof fluxDownToken!=="string"||!fluxDownToken.trim()||/[\r\n]/.test(fluxDownToken)||!await chrome.permissions.contains({origins:["http://127.0.0.1/*"]}))
    throw Error("请先在镜搜设置中连接 FluxDown 批量下载");
  const port = Number(fluxDownPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error("FluxDown 端口无效");
  return {origin:"http://127.0.0.1:"+port, headers:{"Authorization":"Bearer "+fluxDownToken}};
}

function fluxDownHttpError(status) {
  if (status === 401) return "FluxDown 拒绝密钥（HTTP 401），请核对本地管理 API 密钥";
  if (status === 403 || status === 404) return "FluxDown 管理 API 不可用（HTTP "+status+"），请确认已开启并核对密钥与端口";
  return "FluxDown 返回 HTTP "+status;
}

async function testFluxDownConnection() {
  const {origin,headers} = await fluxDownConnection();
  let response;
  try {
    response = await fetch(origin + "/api/v1/tasks", {
      headers, redirect:"error", credentials:"omit", signal:AbortSignal.timeout(5000)
    });
  } catch {
    throw Error("无法连接本机 FluxDown，请启动桌面端并确认本地 API 端口");
  }
  if (!response.ok) throw Error(fluxDownHttpError(response.status));
  if (!response.headers.get("content-type")?.includes("application/json"))
    throw Error("该端口未返回 FluxDown 管理 API 数据，请核对端口");
}

async function sendFluxDownBatch(values) {
  if (fluxDownBatchActive) throw Error("已有一批图片正在提交 FluxDown");
  const {origin,headers} = await fluxDownConnection();
  const requests = new Map();
  const input=Array.isArray(values)?values:[];let skippedInvalid=0,skippedDuplicates=0;
  for (const value of input) {
    try {
      const url = JingSouGalleryQuality.externalDownloadUrl(typeof value === "string" ? value : value?.url);
      if (!url){skippedInvalid++;continue;}
      if (requests.has(url.href)){skippedDuplicates++;continue;}
      const request = {url:url.href};
      try {
        const source = JingSouGalleryQuality.externalDownloadUrl(value?.sourcePage);
        if (source) request.referrer = source.origin + "/";
      } catch {}
      requests.set(url.href, request);
    } catch {skippedInvalid++;}
  }
  if (!requests.size) throw Error("选中项没有可提交的网络图片链接");
  if (fluxDownBatchActive) throw Error("已有一批图片正在提交 FluxDown");
  fluxDownBatchActive = true;
  let queued = 0;
  const result=(stopped)=>({queued,total:requests.size,requested:input.length,skippedInvalid,skippedDuplicates,...(stopped?{stopped}:{})});
  try {
    for (const entry of requests.values()) {
      // Never keep submitting with a revoked permission or changed credentials.
      let current;
      try{current=await fluxDownConnection();}catch{return result("本机下载授权已变化，停止后续提交");}
      if(current.origin!==origin||current.headers.Authorization!==headers.Authorization)return result("本机下载配置已变化，停止后续提交");
      let response;
      try {
        response = await fetch(origin + "/api/v1/tasks", {
          method:"POST", redirect:"error", credentials:"omit",
          headers: {...headers,"Content-Type":"application/json"},
          body: JSON.stringify(entry), signal:AbortSignal.timeout(8000)
        });
      } catch {
        return result("连接中断，最后一项状态未知，请在 FluxDown 内核对");
      }
      if (!response.ok) return result(fluxDownHttpError(response.status));
      queued++;
    }
    return result();
  } finally {
    fluxDownBatchActive = false;
  }
}

async function ensureOffscreenDocument() {
  if (await chrome.offscreen.hasDocument()) return;
  await chrome.offscreen.createDocument({ url: "offscreen.html", reasons: ["DOM_SCRAPING", "BLOBS"], justification: "解析分页网页、提取图片并转换下载格式" });
}

function normalizeGatherSetting(value, min, max, fallback) {
  const n = typeof value === "number" || (typeof value === "string" && value.trim()) ? Number(value) : NaN;
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.trunc(n))) : fallback;
}

async function gatherAllPages(startUrl, pageTitle = "全站图片") {
  let start;
  try { start = new URL(startUrl); } catch { throw new Error("起始网址无效"); }
  if (!["http:", "https:"].includes(start.protocol)) throw new Error("起始网址无效");
  const startOrigin = start.origin;
  const initialGalleryState = await chrome.storage.local.get("extractedImages");
  const initialGalleryExists = Object.prototype.hasOwnProperty.call(initialGalleryState || {}, "extractedImages");
  const initialGallery = initialGalleryState?.extractedImages;
  const stableGalleryState = value => JSON.stringify(value, (_key, item) =>
    item && typeof item === "object" && !Array.isArray(item)
      ? Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]]))
      : item
  );
  await ensureOffscreenDocument();
  const settings = await chrome.storage.local.get(["gatherDelay", "maxGatherPages", "localRules", "cloudRules"]);
  const delay = normalizeGatherSetting(settings.gatherDelay, 0, 30000, 500);
  const maxPages = normalizeGatherSetting(settings.maxGatherPages, 1, 200, 30);
  const rules = [...(settings.localRules || []), ...(settings.cloudRules || [])];
  const rule = rules.find((item) => hostMatches(new URL(startUrl).hostname, item.match));
  const queue = [startUrl];
  const visited = new Set();
  const images = new Map();

  while (queue.length && visited.size < Math.min(maxPages, normalizeGatherSetting(rule?.pageLimit, 1, 200, maxPages))) {
    const url = queue.shift();
    if (visited.has(url)) continue;
    visited.add(url);
    const response = await fetch(url, { credentials: "include", redirect: "follow" });
    if (new URL(response.url).origin !== startOrigin) throw new Error("分页请求被重定向到其他网站，已停止抓取");
    if (!response.ok) continue;
    const html = await response.text();
    const parsed = await chrome.runtime.sendMessage({ target: "offscreen", type: "parseGatherPage", html, url, rule });
    if (parsed?.ok) {
      for (const image of parsed.images || []) if (!images.has(image.originalUrl || image.url)) images.set(image.originalUrl || image.url, image);
      for (const next of parsed.nextUrls || []) if (!visited.has(next) && new URL(next).origin === startOrigin) queue.push(next);
    }
    if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
  }

  await JingSouGalleryQuality.withGalleryStorage(navigator.locks, async () => {
    const currentState = await chrome.storage.local.get("extractedImages");
    const currentExists = Object.prototype.hasOwnProperty.call(currentState || {}, "extractedImages");
    if (currentExists !== initialGalleryExists ||
        stableGalleryState(currentState?.extractedImages) !== stableGalleryState(initialGallery)) {
      throw new Error("GALLERY_TASK_CHANGED");
    }
    const snapshot=sanitizeGallerySourceProvenance({ pageTitle: `${pageTitle} · 全部分页`, pageUrl: startUrl, images: [...images.values()], createdAt: Date.now(), pages: visited.size, galleryWriteRevision:1 });
     await chrome.storage.local.set({ extractedImages: snapshot });
     const readback=await chrome.storage.local.get("extractedImages");
     if(stableGalleryState(readback.extractedImages)!==stableGalleryState(snapshot))throw Error("GALLERY_INITIAL_COLLECTION_READBACK_FAILED");
  });
  await chrome.tabs.create({ url: chrome.runtime.getURL("gallery.html") });
  return { count: images.size, pages: visited.size, rule: rule?.name || "通用分页识别" };
}

function hostMatches(host, pattern = "") {
  const normalized = pattern.replace(/^https?:\/\//, "").replace(/\/.*$/, "").toLowerCase();
  if (!normalized) return false;
  if (normalized.startsWith("*.")) return host === normalized.slice(2) || host.endsWith(`.${normalized.slice(2)}`);
  return host === normalized;
}

// A legacy tab must still match a visible registered engine. Known reverse
// providers require their result-route contract; unknown/custom sites may only
// be explicitly collected on a same-origin non-entry page, marked unverified.
function legacyResultPolicy(engine,raw,origin){
  let url,entry;try{url=new URL(raw);entry=new URL(engine.home||engine.template.replace(/\{(?:imageUrl|query)\}/g,"example"));}catch{return null;}
  if(url.protocol!=="https:"||url.username||url.password||url.port!==entry.port||!JingSouEngineCapabilities.preflight(engine,"").ok)return null;
  if(origin&&url.origin!==origin)return null;
  if(isExistingEngineResultRoute(engine,raw))return "confirmed-route";
  const family=JingSouEngineCapabilities.describe(engine).family;
  if(engine.category==="reverse"&&(family!=="generic"||["baidu","tineye","3d66-image","znzmo-visual","jjkjnet-visual"].includes(engine.id)))return null;
  if(url.origin!==entry.origin||/(?:^|\/)(?:login|signin|signup|captcha|challenge|consent)(?:\/|$)/i.test(url.pathname))return null;
  if(engine.mode==="assist"&&url.pathname===entry.pathname)return null;
  return "manual-unverified";
}
async function collectSearchResults(expectedScope=null) {
  const {lastSearchTabs}=await chrome.storage.local.get("lastSearchTabs");
  if(expectedScope!==null&&JSON.stringify(lastSearchTabs)!==expectedScope)throw Error("SEARCH_TASK_CHANGED: 排队期间搜索范围已变化");
  if(!Array.isArray(lastSearchTabs)||!lastSearchTabs.length)throw Error("还没有可汇总的多引擎搜索，请先执行一次以图搜图");
  const scope=JSON.stringify(lastSearchTabs),collected=new Map(),statuses={},engineTabs={},seen=new Set(),seenEngines=new Set();let scannedTabs=0,skipped=0;
  const assertScope=async()=>{if(JSON.stringify((await chrome.storage.local.get("lastSearchTabs")).lastSearchTabs)!==scope)throw Error("SEARCH_TASK_CHANGED: 搜索范围已变化");};
  for(const entry of lastSearchTabs){
    try{
      await assertScope();
      if(!entry||!Number.isInteger(entry.tabId)||typeof entry.engineId!=="string"||(seen.has(entry.tabId)||seenEngines.has(entry.engineId)))throw Error("搜索标签身份无效或重复");
      seen.add(entry.tabId);seenEngines.add(entry.engineId);
      const engine=await assertEngineVisible(entry.engineId),tab=await requireCollectorTab(entry.tabId);
      const policy=legacyResultPolicy(engine,tab.url,entry.origin);if(!policy||tab.pendingUrl)throw Error("未确认结果页；请在网页手动核验");
      // Bind before collection; no legacy upload, redirect, generic fallback parser or active gallery alias write.
      const api=createSearchPageAPI(async()=>{await assertScope();await assertDispatchSnapshot([engine]);return true;});
      const images=await readBoundSearchPage(api,tab.id,engine,tab.url,{singleRead:true});
      const before=collected.size;for(const image of images)appendUnmergedResult(collected,image,engine.id,collected.size);
      const count=collected.size-before;scannedTabs++;engineTabs[engine.id]=tab.id;
      statuses[engine.id]={name:engine.name,count,status:policy==="manual-unverified"?"partial":"done",diagnosis:policy==="manual-unverified"?"MANUAL_REVIEW_REQUIRED":count?"OK":"RESULT_PARSE_EMPTY"};
    }catch(error){skipped++;console.warn("旧汇总跳过未确认引擎",entry?.engineId,error?.message);}
  }
  await assertScope();if(!collected.size)throw Error("结果页尚未加载、已关闭，或网站结构暂不支持；请打开结果页后重试");
  const taskId=crypto.randomUUID();
  await publishLegacyGallery({taskId,pageTitle:"多引擎以图搜图结果",pageUrl:"",images:[...collected.values()],createdAt:Date.now(),searchTabs:scannedTabs,running:false,engineStatuses:statuses,engineTabs,engineCategory:"reverse"});
  return {taskId,count:collected.size,tabs:scannedTabs,skipped};
}

// Each MV3 worker evaluation reconciles interrupted batch intents before accepting new work.
// No automatic upload/replay; a failed database recovery blocks batch admission.
const recoveryStartup=Promise.resolve().then(async()=>{
 await JingSouNetworkAdmission.reconcile(chrome.storage.local,navigator.locks);
 await resumePendingBatchTasks();
 // The index is advisory; rebuild batch rows from the authoritative IDB on worker start.
 try{const queue=JingSouPersistentTaskQueue,now=Date.now(),tasks=await JingsouTaskDB.list(),rows=[];for(const t of tasks.slice().sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0))){try{const row=queue.make(queue.batchInput(t),recoveryIndexWorker,now);queue.validate({version:1,entries:[row]},now);rows.push(row);}catch(error){console.warn('隔离无效批量索引行',error);}}await queue.transact(chrome.storage.local,navigator.locks,before=>{const others=before.entries.filter(x=>x.kind!=='batch');return {version:1,entries:[...others,...rows.slice(0,Math.max(0,queue.LIMIT-others.length))]};},{now});}catch(error){console.warn('批量任务索引重建未确认；不覆盖实际任务',error);}
 await reconcileInterruptedLiveSearch().catch(error=>console.warn('图库中断标记未确认',error));
 await reconcileInterruptedPageImageResumeClaim().catch(error=>console.warn('分页续采凭证恢复未确认',error));
 await reconcilePendingDownloadAudits().catch(error=>console.warn('下载账本启动恢复未确认',error));
 if(chrome.alarms)await hdBackgroundQueue().rearm().catch(error=>console.warn('后台高清续核调度未确认',error));
});
void recoveryStartup.catch(error=>console.warn('批量任务恢复门禁未确认',error));
