Warning: truncated output (original token count: 94737)
Total output lines: 5580

importScripts("initial-site-config.js", "engines.js", "research/v4-visual-lab/catalog.js", "research/v4-visual-lab/expansion.js", "visual-v4/candidates.js", "engine-registry.js", "visual-v4/manual-handoff.js", "visual-v4/manual-learning-bridge.js", "adapters/google-region-policy.js", "task-db.js", "download-ledger.js", "search-continuation.js", "search-result-readiness.js", "search-engine-capabilities.js", "bookmark-import.js", "keyword-result-route-guard.js", "adaptive-search-scheduler.js", "diagnostic-bugchain.js", "engine-health.js", "adapters/result-rules.js", "adapters/upload-confirmation.js", "adapters/result-confirmation.js", "adapters/upload-result-session.js", "adapters/recovery-guard.js", "adapters/read-recovery.js", "adapters/provider-readiness.js", "selected-image-preparer.js", "resource/identity.js", "gallery-quality.js", "gallery-hd-rules.js", "gallery-pixels-v3.js", "visual-score.js", "gallery-hd-background.js", "resource/collector.js", "resource/scoped-learning.js", "persistent-task-queue.js", "network-admission.js", "visual-v4/formal-bridge.js", "visual-v4/manual-result-reader.js");

const activeBatchTasks = new Set();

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
function normalizeBookmarkHistoryTargets(taskId,rows){
 if(!Array.isArray(rows)||!rows.length||rows.length>10)throw Error('BOOKMARK_HISTORY_TARGETS_INVALID');
 const seen=new Set();return rows.map(row=>{
  if(!row||typeof row.id!=='string'||!row.id||row.id.length>512||seen.has(row.id))throw Error('BOOKMARK_HISTORY_TARGET_ID_INVALID');seen.add(row.id);
  const targetRunId=JingSouIdentity.bookmarkTargetRunId(taskId,row.id);if(row.targetRunId!==targetRunId)throw Error('BOOKMARK_HISTORY_TARGET_RUN_ID_MISMATCH');
  let url;try{url=new URL(row.url);}catch{throw Error('BOOKMARK_HISTORY_URL_INVALID');}
  if(!['https:','http:'].includes(url.protocol)||url.username||url.password||!url.hostname||url.hostname==='localhost'||url.hostname.endsWith('.localhost')||url.hostname.endsWith('.local')||url.hostname.endsWith('.lan')||url.hostname.endsWith('.home.arpa')||url.hostname.endsWith('.internal')||url.hostname.endsWith('.test')||url.hostname.endsWith('.invalid')||/^\d+(?:\.\d+){3}$/.test(url.hostname)||url.hostname.includes(':'))throw Error('BOOKMARK_HISTORY_URL_INVALID');
  if(!['native','google-site'].includes(row.searchMode))throw Error('BOOKMARK_HISTORY_MODE_INVALID');
  return {bookmarkId:row.id,targetRunId,title:String(row.title||row.id).replace(/[\x00-\x1f\x7f]/g,' ').slice(0,180),host:url.hostname.toLowerCase(),searchMode:row.searchMode,status:'queued',errorCode:''};
 });
}
async function saveSearchHistory(taskId,engines,value,type,options={}) {
  if (!taskId) return false;
  const {historyEnabled}=await chrome.storage.local.get("historyEnabled");
  if (historyEnabled===false) return false;
  const bookmarkSearch=options.bookmarkSearch===true,bookmarkTargets=bookmarkSearch?normalizeBookmarkHistoryTargets(taskId,options.bookmarkTargets):[];
  const hasKeywordReference=type==="keyword"&&Boolean(options.sourceImage);
  const imageSearch=type==="reverse"||type==="image";
  const thumbnail=hasKeywordReference?await createHistoryThumbnail(options.sourceImage):
    imageSearch?await createHistoryThumbnail(value):"";
  const record={id:taskId,taskId,searchTaskId:JingSouIdentity.searchTaskId(taskId),createdAt:Date.now(),
    type:hasKeywordReference?"keyword-image":imageSearch?"reverse":type==="design"?"design":"keyword",
    thumbnail,value:String(value).startsWith("data:")?"本地图片":String(value||"").slice(0,bookmarkSearch?512:240),
    engines:(engines||[]).map(engine=>engine.id).filter(Boolean),
    engineRuns:(engines||[]).filter(engine=>engine?.id).map(engine=>({engineId:engine.id,engineRunId:JingSouIdentity.engineRunId(taskId,engine.id)})),
    status:"started",count:0,openedCount:0,batch:Boolean(options.batch),itemCount:bookmarkSearch?bookmarkTargets.length:Number(options.itemCount)||1,bookmarkSearch,bookmarkTargets};
  return mutateSearchHistory(async()=>{
    const {searchHistory}=await chrome.storage.local.get("searchHistory");
    const current=Array.isArray(searchHistory)?searchHistory:[];
    if(current.some(item=>item?.id===taskId||item?.taskId===taskId))return false;
    const next=[record,...current].slice(0,30);
    await chrome.storage.local.set({searchHistory:next});
    const verify=await chrome.storage.local.get('searchHistory');
    if(!Array.isArray(verify.searchHistory)||JSON.stringify(verify.searchHistory)!==JSON.stringify(next))return false;
    return true;
  });
}
function mutateSearchHistory(action) {
  searchHistoryQueue=searchHistoryQueue.catch(()=>{}).then(action);
  return searchHistoryQueue;
}
async function updateBookmarkSearchHistory(taskId,status,rows){
 if(!/^[a-zA-Z0-9:_-]{20,90}$/.test(String(taskId||''))||!['completed','partial','opened','cancelled','failed'].includes(status)||!Array.isArray(rows)||!rows.length||rows.length>10)return false;
 const seen=new Set();
 for(const row of rows){
  if(!row||typeof row.id!=='string'||!row.id||seen.has(row.id)||row.targetRunId!==JingSouIdentity.bookmarkTargetRunId(taskId,row.id)||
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
  const {searchHistory}=await chrome.storage.local.get('searchHistory'),current=Array.isArray(searchHistory)?searchHistory:[];
  const index=current.findIndex(item=>item?.taskId===taskId&&item?.bookmarkSearch===true);if(index<0)return false;
  const record=current[index],knownTargets=Array.isArray(record.bookmarkTargets)?record.bookmarkTargets:[];
  if(record.id!==taskId||record.searchTaskId!==taskId)return false;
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
  const next=[...current];next[index]=updated;await chrome.storage.local.set({searchHistory:next});
  const verify=await chrome.storage.local.get('searchHistory');
  if(!Array.isArray(verify.searchHistory)||JSON.stringify(verify.searchHistory)!==JSON.stringify(next))return false;
  return true;
 });
}

async function updateBookmarkCollectionHistory(taskId,rows){
 if(!/^[a-zA-Z0-9:_-]{20,90}$/.test(String(taskId||''))||!Array.isArray(rows)||!rows.length||rows.length>10)return false;
 const seen=new Set();
 for(const row of rows){
  if(!row||typeof row.id!=='string'||!row.id||seen.has(row.id)||row.targetRunId!==JingSouIdentity.bookmarkTargetRunId(taskId,row.id)||
     !['collected','empty','failed'].includes(row.collectionStatus)||!Number.isSafeInteger(row.itemCount)||row.itemCount<0||row.itemCount>200||
     row.collectionStatus==='collected'&&row.itemCount<1||row.collectionStatus!=='collected'&&row.itemCount!==0)return false;
  seen.add(row.id);
 }
 return mutateSearchHistory(async()=>{
  const {searchHistory}=await chrome.storage.local.get('searchHistory'),current=Array.isArray(searchHistory)?searchHistory:[];
  const index=current.findIndex(item=>item?.taskId===taskId&&item?.bookmarkSearch===true);if(index<0)return false;
  const record=current[index],knownTargets=Array.isArray(record.bookmarkTargets)?record.bookmarkTargets:[];
  if(record.id!==taskId||record.searchTaskId!==taskId||!['completed','partial','cancelled'].includes(record.status)||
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
  await chrome.storage.local.set({searchHistory:next});
  const verify=await chrome.storage.local.get('searchHistory');
  if(!Array.isArray(verify.searchHistory)||JSON.stringify(verify.searchHistory)!==JSON.stringify(next))return false;
  return true;
 });
}
function removeSearchHistory(ids) {
  if(!Array.isArray(ids)||ids.length>1000||ids.some(id=>typeof id!=="string"||!id||id.length>180))
    throw Error("搜索历史选择无效");
  const selected=new Set(ids);
  return mutateSearchHistory(async()=>{
    const {searchHistory}=await chrome.storage.local.get("searchHistory");
    const current=Array.isArray(searchHistory)?searchHistory:[];
    const remaining=current.filter(record=>!selected.has(String(record?.id||record?.taskId||"")));
    if(remaining.length!==current.length)await chrome.storage.local.set({searchHistory:remaining});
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
function recordBugTraceBatch(entries) {
 const now=Date.now(),cutoff=now-30*24*60*60*1000;
 const safe=(Array.isArray(entries)?entries:[]).slice(0,150).map(entry=>
   JingSouBugChain.normalizeEvent({...entry,createdAt:entry.createdAt||now})
 ).filter(entry=>entry.taskId&&entry.engineId);
 if(!safe.length)return bugTraceQueue;
 bugTraceQueue=bugTraceQueue.catch(()=>{}).then(async()=>{
   const {diagnosticTraceEvents}=await chrome.storage.local.get("diagnosticTraceEvents");
   const existing=Array.isArray(diagnosticTraceEvents)?diagnosticTraceEvents:[];
   await chrome.storage.local.set({diagnosticTraceEvents:[
     ...safe,...existing.filter(item=>Number(item?.createdAt)>=cutoff)
   ].slice(0,JingSouBugChain.LIMIT_EVENTS)});
 }).catch(error=>console.warn("诊断阶段日志写入失败",error));
 return bugTraceQueue;
}
const collectorGroups = new Map();
const collectorTabOwners=new Map();
function traceCollectorTab(tabId,taskId,engineId){
 if(!Number.isInteger(tabId)||!taskId||!engineId)return;
 if(collectorTabOwners.size>=1000)collectorTabOwners.delete(collectorTabOwners.keys().next().value);
 collectorTabOwners.set(tabId,{taskId,engineId});
 void recordBugTraceBatch([{taskId,engineId,stage:"COLLECTOR_TAB_BOUND",status:"searching"}]);
}
function traceCollectorClose(tabId){
 const owner=collectorTabOwners.get(tabId);if(!owner)return;
 void recordBugTraceBatch([{...owner,stage:"COLLECTOR_CLOSE_REQUESTED",status:"searching"}]);
}
if(chrome.tabs?.onRemoved)chrome.tabs.onRemoved.addListener(tabId=>{
 const owner=collectorTabOwners.get(tabId);if(!owner)return;
 collectorTabOwners.delete(tabId);
 void recordBugTraceBatch([{...owner,stage:"COLLECTOR_TAB_REMOVED",status:"searching"}]);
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
  if (engine.id==="yandex-tr") return "https://yandex.com.tr/gorsel/search?rpt=imageview";
  if (engine.id==="yandex-kz") return "https://yandex.kz/?source=tabbar";
  if (engine.id.startsWith("yandex")) return engine.home || new URL(engine.template || "https://yandex.com/images/").origin + "/images/";
  if (/^bing-visual(?:-(?:us|uk|de|fr|jp|ca|au|hk))?$/.test(engine.id)) return engine.home || "https://www.bing.com/images";
  return engine.home || String(engine.template || "").split("?")[0];
}

function asLocalUploadEngine(engine, value) {
  if(engine.id==="yandex-kz" && engine.category==="reverse" && (engine.mode==="assist" || String(value).startsWith("data:image/")))return {...engine,mode:"assist",home:uploadHome(engine)};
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
function queueSearchUpload(upload) {
  const next = uploadHandoffQueue.catch(() => {}).then(upload);
  uploadHandoffQueue = next;
  return next;
}

async function handoffTrustedUpload(tabId, engineId, path, taskId="",isCurrent=()=>true) {
  if(!await isCurrent())throw Error("TASK_CHANGED: 上传任务已取消");
  const original=await requireCollectorTab(tabId);
  const originalOrigin=new URL(original.url).origin;
  const opened=await openVisualUploadPicker(tabId,engineId);
  if(engineId.startsWith("yandex")){
    // Real file input readiness, not merely a camera-click return value.
    // Previously this waited 18s after the picker search had already failed.
    const deadline=Date.now()+6500;
    let ready=false;
    while(Date.now()<deadline&&!ready){
      const [{result}]=await executeReadAfterNavigation(tabId,()=>
        chrome.scripting.executeScript({
          target:{tabId},
          args:[engineId],
          func:id=>{
            // Match the same open shadow roots used by the camera locator.
            // Do not mistake unrelated avatar/profile inputs for CBIR upload.
            const matcher=globalThis.JingSouVisualEntry;
            if(matcher)return matcher.scan(id).status==="input-ready";
            const roots=[document],seen=new Set();
            while(roots.length&&seen.size<16){
              const root=roots.shift();
              if(!root||seen.has(root))continue;seen.add(root);
              for(const node of root.querySelectorAll("input[type=file]")){
                if(node.disabled||node.hasAttribute("capture"))continue;
                const accept=(node.getAttribute("accept")||"").toLowerCase();
                const label=[node.id,node.name,node.className,node.getAttribute("aria-label"),
                  node.parentElement?.className].join(" ").toLowerCase();
                if(!/avatar|profile|account|video|audio/.test(label)&&
                   (/image|\\.(?:jpg|jpeg|png|webp)/.test(accept)||
                    /cbir|image|photo|upload|file|görsel|сурет|surat|rasm|şəkil|სურათ/.test(label)))
                  return true;
              }
              let scanned=0;
              for(const node of root.querySelectorAll("*")){
                if(++scanned>2500)break;
                if(node.shadowRoot)roots.push(node.shadowRoot);
              }
            }
            return false;
          }
        }),{attempts:2,delayMs:250});
      ready=Boolean(result);
      if(!ready)await new Promise(resolve=>setTimeout(resolve,350));
    }
    if(!ready){
      const error=Error((engineId==="yandex-tr"?"YANDEX_TR_VISUAL_ENTRY_NOT_READY":"UPLOAD_CONTROL_NOT_FOUND")+
        ": Yandex 入口未显示有效图片上传控件；未上传图片，不代表搜索无结果");
      error.code="PRE_HANDOFF_CONTROL_NOT_FOUND";throw error;
    }
  }
  return await setTrustedFileInput(tabId,path,engineId,taskId,async()=>{
    if(!await isCurrent())throw Error("TASK_CHANGED: 上传任务已取消");
    const current=new URL((await requireCollectorTab(tabId)).url);
    if(current.origin!==originalOrigin&&!(engineId.startsWith("google-lens")&&current.origin==="https://lens.google.com")&&!(engineId.startsWith("yandex")&&current.protocol==="https:"&&isYandexSearchHost(current.hostname)))throw Error("UPLOAD_CANCELLED: 文件交接目标已变化");
  });
}

async function uploadSearchImage(tabId, engine, value, taskId="",isCurrent=()=>true,blankReloaded=false,lockedEntry="",expectedDocumentId=null) {
  const handoffStartedAt=Date.now();
  if(!await isCurrent())throw Error("TASK_CHANGED: 上传任务已取消");
  const tab = await requireCollectorTab(tabId);
  if(lockedEntry&&tab.url!==lockedEntry)throw Error("UPLOAD_TARGET_CHANGED");
  const current = new URL(tab.url);
  const expected = new URL(uploadHome(engine));
  if((/^pinterest-lens(?:-(?:us|uk|de|fr|jp))?$/.test(engine.id)||engine.id==="yandex-kz")&&!allowedRegionalEntry(engine,current.href))throw Error("UPLOAD_TARGET_HOST_MISMATCH");
  const knownRedirect = /^bing-visual(?:-(?:us|uk|de|fr|jp|ca|au|hk))?$/.test(engine.id)&&allowedRegionalEntry(engine,current.href) || engine.id==="sogou-visual"&&["pic.sogou.com","image.sogou.com"].includes(current.hostname)||engine.id.startsWith("yandex") && isYandexSearchHost(current.hostname) ||
    /^pinterest-lens(?:-(?:us|uk|de|fr|jp))?$/.test(engine.id) && current.protocol==="https:" && allowedRegionalEntry(engine,current.href) ||
    engine.id === "lenso" && /^(?:www\.)?lenso\.ai$/.test(current.hostname) ||
    engine.id.startsWith("google-lens") && /^(?:lens\.google\.com|(?:www\.)?google\.(?:com|com\.hk|co\.jp|co\.uk|de|fr|ca|com\.au))$/.test(current.hostname);
  if (current.protocol !== "https:" || current.username || current.password || current.port || (current.origin !== expected.origin && !knownRedirect))
    throw Error("UPLOAD_TARGET_HOST_MISMATCH: 上传页已跳转至未确认网站，请检查登录或网络状态");
  // Bind the actual committed main document BEFORE asynchronous conversion or
  // adapter injection. A same-URL reload is not the same upload target.
  const entryUrl=current.href;
  const bound=await ResourceCollector.executeBound(chrome,tabId,entryUrl,()=>location.href,[],{documentId:expectedDocumentId});
  if(bound.result!==entryUrl||!bound.documentId)throw Error("UPLOAD_TARGET_CHANGED");
  const documentId=bound.documentId;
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
    if(taskId)void recordBugTraceBatch([{taskId,engineId:engine.id,stage:"UPLOAD_INJECTION",status:"failed",errorCode:"UPLOAD_SCRIPT_INJECTION_FAILED"}]);
    throw Error("UPLOAD_SCRIPT_INJECTION_FAILED: 无法注入搜索上传适配器");
  }
  await assertUploadTarget(tabId,entryUrl,isCurrent);
  try {
    const rows = await chrome.scripting.executeScript({
      target: {tabId,documentIds:[documentId]}, args: [{engineId: engine.id, origin: current.origin, entryUrl, dataUrl: value}],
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
      void recordBugTraceBatch([{taskId,engineId:engine.id,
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
          if(taskId)void recordBugTraceBatch([{taskId,engineId:engine.id,stage:"UPLOAD_ALTERNATE_ENTRY",status:"searching"}]);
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
      const error=Error((["SITE_REJECTED_UPLOAD","PINTEREST_SITE_RESULT_ERROR","UPLOAD_PAGE_BLANK"].includes(evidence?.errorCode)?evidence.errorCode:evidence?.handoffAttempted?"UPLOAD_HANDOFF_UNVERIFIED":evidence?.errorCode||"UPLOAD_CONTROL_NOT_FOUND")+": 没有确认写入搜索专用文件控件");
      error.evidence=evidence;
      if(JingSouUploadConfirmation.noHandoffEvidence(evidence)){error.code="PRE_HANDOFF_CONTROL_NOT_FOUND";error.documentId=documentId;}
      throw error;
    }
    return {status:evidence?.phase==="FILE_SET"?"input-set":"unverified",evidence};
  } catch (error) {
    // Navigation after injection is ambiguous, not a confirmed write.
    if (!isTransientFrameRemoved(error)) {
      const code=JingSouUploadConfirmation.classify?.(error)||"UNKNOWN";
      if(taskId&&!error?.evidence?.failed)void recordBugTraceBatch([{taskId,engineId:engine.id,stage:"UPLOAD_EXECUTION",status:"failed",errorCode:code==="UNKNOWN"?"UPLOAD_RUNTIME_EXCEPTION":code}]);
      throw error;
    }
    if(taskId)void recordBugTraceBatch([{taskId,engineId:engine.id,stage:"UPLOAD_HANDOFF_UNVERIFIED",status:"searching",errorCode:"UPLOAD_HANDOFF_UNVERIFIED"}]);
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

function recordEngineDiagnostic(entry) {
  diagnosticQueue = diagnosticQueue.then(async () => {
    const stored = await chrome.storage.local.get(["diagnosticLogs", "engineHealth"]);
    const logs = stored.diagnosticLogs || [];
    const safe = { id: crypto.randomUUID(), createdAt: Date.now(), taskId: String(entry.taskId || "").slice(0, 80), engineId: String(entry.engineId || "").slice(0, 80), engineName: String(entry.engineName || "").slice(0, 120), stage: String(entry.stage || "search").slice(0, 80), status:entry.status==="success"&&Number(entry.count)>0?"success":
    entry.status==="partial"?"partial":
    entry.status==="no-results"||(entry.status==="success"&&!(Number(entry.count)>0))
      ?"no-results":"failed",durationMs: Math.max(0, Number(entry.durationMs) || 0), count: Math.max(0, Number(entry.count) || 0), error: String(entry.error || "").replace(/data:image\/[^;]+;base64,[A-Za-z0-9+/=]+/gi, "[image data removed]").replace(/https?:\/\/[^\s"\x27<>]+/gi, "[url removed]").slice(0, 500) };
    safe.diagnosis = String(entry.diagnosis || "").replace(/[^A-Z0-9_]/g,"").slice(0,45);
    safe.hitPolicyVersion="actual-added-v1";
    // Browser/strategy are coarse labels only; never store user-agent, search words,
    // image URLs, account info, uploaded bytes or exact device identifiers.
    const ua=String(navigator?.userAgent||"");
    safe.browserFamily=/Edg\//.test(ua)?"Edge":/(Chrome|Chromium)\//.test(ua)?"Chrome":"unknown";
    safe.searchStrategy=["adaptive-direct","upload-serial","retry-memory-upload"].includes(entry.searchStrategy)
      ?entry.searchStrategy:"unknown";
    if (entry.metrics && typeof entry.metrics === "object") {
      safe.metrics = {};
      for (const key of ["rawImages","visibleImages","mediaCards","cssMedia","embeddedYandex","parsed","merged","firstResultMs","firstBatchParsed","firstBatchAdded","firstBatchCollectionMs","lastBatchDurationMs","totalSearchMs","totalPages"]) {
        const n = Number(entry.metrics[key]);
        // Preserve genuine long upload/CBIR waits: a 126-second failure must
        // not be exported as 100 seconds. Counts remain bounded separately.
        if(Number.isFinite(n)&&n>=0) safe.metrics[key]=Math.min(key.endsWith("Ms")?600000:100000,n);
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
 for(const [id,status] of Object.entries(statuses))if(['searching','pending','continuing'].includes(status?.status)){interrupted=true;statuses[id]={...status,status:'interrupted',recovery:'manual-retry',error:'任务中断；保留已提交图片，请人工继续'};}
 if(!interrupted)return null;
 return {...snapshot,running:false,initialSearchRunning:false,engineStatuses:statuses,recoveredAt:now,updatedAt:now};
}
async function reconcileInterruptedLiveSearch(){
 const all=await chrome.storage.local.get(null),known=new Map();
 for(const [key,value] of Object.entries(all))if(key.startsWith('galleryTask:')&&value?.taskId&&key===galleryStorageKey(value.taskId))known.set(value.taskId,value);
 const alias=all.extractedImages;if(alias?.taskId&&!known.has(alias.taskId))known.set(alias.taskId,alias);
 for(const [id,row] of known){try{const next=interruptedGallery(row);if(next)await writeGalleryTask(next);}catch(error){console.warn('图库任务恢复失败',id,String(error?.message||error));}}
 const base=chrome.runtime.getURL('gallery.html');for(const tab of await chrome.tabs.query({})){try{const u=new URL(tab.url),target=new URL(base),id=u.searchParams.get('task');if(u.protocol===target.protocol&&u.host===target.host&&u.pathname===target.pathname&&Number.isInteger(tab.id)&&known.has(id))galleryTabs.set(tab.id,id);}catch{}}
}
chrome.runtime.onStartup.addListener(async () => {
  await recoveryStartup;
  await cleanupExpiredBatchTasks(30);
});

async function getSettings() {
  const result = await chrome.storage.local.get(["enabled", "customEngines", "openInBackground", "openAllEngines"]);
  return {
    enabled: result.enabled || DEFAULT_ENABLED,
    customEngines: result.customEngines || [],
    openInBackground: result.openInBackground !== false,
    openAllEngines: result.openAllEngines === true
  };
}

chrome.runtime.onInstalled.addListener(async (details) => {
  if(details.reason==="install"){
    // These are preferences, not granted website permissions. An explicit
    // F4 activation click is still required for optional wildcard origins.
    const defaults=await chrome.storage.local.get(["trustedVisualUpload","shortcutEnabled",...Object.keys(JingSouInitialSites.defaults)]);
    const initial=JingSouInitialSites.missingInitialConfig(defaults);
    if(defaults.trustedVisualUpload!==false)initial.trustedVisualUpload=false;
    if(typeof defaults.shortcutEnabled!=="boolean")initial.shortcutEnabled=true;
    if(Object.keys(initial).length)await chrome.storage.local.set(initial);
  }
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: "jingsou-root", title: "镜搜", contexts: ["all"] });
    chrome.contextMenus.create({ id: "jingsou-image-search", parentId: "jingsou-root", title: "搜索此张图片", contexts: ["image"] });
    chrome.contextMenus.create({ id: "jingsou-page-images", parentId: "jingsou-root", title: "图片搜索（获取该网页全部图片）", contexts: ["page", "image"] });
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
      reverse: ["yandex-ru", "yandex-tr", "yandex-kz"],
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
  if (info.menuItemId === "jingsou-page-images") {
    const { extractEnabled } = await chrome.storage.local.get("extractEnabled");
    if (extractEnabled === false) return;
    if (!tab?.id || !tab.url?.startsWith("http")) return;
    await extractPageImages(tab);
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
if(chrome.alarms?.onAlarm)chrome.alarms.onAlarm.addListener(alarm=>{if(alarm.name===JingSouHDBackground.ALARM)void recoveryStartup.then(()=>hdBackgroundQueue().tick()).catch(error=>console.warn('后台高清续核未确认',error));});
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
  if(message?.type==='bookmarkSearchHistoryStart'||message?.type==='bookmarkSearchHistoryUpdate'||message?.type==='bookmarkSearchCollectionUpdate'){
    if(_sender.url?.split('?')[0]!==chrome.runtime.getURL('resource/hub.html')){sendResponse({ok:false,error:'BOOKMARK_HISTORY_SENDER_INVALID'});return;}
    Promise.resolve().then(async()=>{
      const taskId=JingSouIdentity.bookmarkSearchTaskId(String(message.searchTaskId||''));
      if(message.type==='bookmarkSearchHistoryStart'){
        if(!/^[a-zA-Z0-9:_-]{20,90}$/.test(taskId)||typeof message.query!=='string'||!message.query.trim()||message.query.length>512)throw Error('BOOKMARK_HISTORY_REQUEST_INVALID');
        normalizeBookmarkHistoryTargets(taskId,message.targets);
        const {historyEnabled}=await chrome.storage.local.get('historyEnabled');
        if(historyEnabled===false)return {ok:true,recorded:false,historyDisabled:true};
        const recorded=await saveSearchHistory(taskId,[],message.query,'keyword',{bookmarkSearch:true,bookmarkTargets:message.targets});
        return {ok:true,recorded:recorded===true};
      }
      if(message.type==='bookmarkSearchCollectionUpdate'){
        const updated=await updateBookmarkCollectionHistory(taskId,message.targets);
        return {ok:true,updated};
      }
      const updated=await updateBookmarkSearchHistory(taskId,message.status,message.targets);
      return {ok:true,updated};
    }).then(sendResponse,error=>sendResponse({ok:false,error:String(error?.message||error).slice(0,160)}));return true;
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
    recoveryStartup.then(()=>admitSearchNetwork("custom:"+crypto.randomUUID(),()=>openCustomReverseSearches(message.engineIds, message.value, "", undefined, message.sourceUrl)))
      .then(result => sendResponse({ok: true, ...result}))
      .catch(error => sendResponse({ok: false, error: error.message}));
    return true;
  }
  if (message.type === "openSearches") {
    validateSearchRequest(message.engines)
      .then(() => recoveryStartup).then(() => admitSearchNetwork("legacy-open:"+crypto.randomUUID(),()=>openSearches(message.engines, message.value, message.groupTitle, message.background, message.taskId)))
      .then((result) => sendResponse({ ok: true, ...result }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }
  if (message.type === "sequentialCollectSearches") {
    validateSearchRequest(message.engines)
      .then(() => recoveryStartup).then(() => admitSearchNetwork("legacy-sequential:"+crypto.randomUUID(),()=>sequentialCollectSearches(message.engines, message.value, message.groupTitle)))
      .then((result) => sendResponse({ ok: true, ...result }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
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
      const metrics=result?{sourceBytes:result.sourceBytes,uploadBytes:result.size,
        uploadWidth:result.uploadWidth,uploadHeight:result.uploadHeight,
        normalized:result.normalized?1:0}:{};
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
        launchKey:message.ackOnOpen===true&&_sender.url?.startsWith(chrome.runtime.getURL("gallery.html"))&&typeof message.requestId==="string"&&/^[0-9a-f-]{36}$/i.test(message.requestId)?String(_sender.tab?.id||_sender.url)+":"+message.requestId:""
      }))
      .then((result) => sendResponse({ ok: true, ...result }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }
  if (message.type === "collectExistingEngineResults") {
    collectExistingEngineResults(message.engineId,message.taskId,message.tabId,message.continuePages === true,undefined,message.createdAt)
      .then(result=>sendResponse({ok:true,...result}))
      .catch(error=>sendResponse({ok:false,error:error.message||"采集失败"}));
    return true;
  }
  if (message.type === "collectExistingBingResults") {
    collectExistingBingResults(message.taskId,message.tabId)
      .then(result=>sendResponse({ok:true,...result}))
      .catch(error=>sendResponse({ok:false,error:error.message||"采集失败"}));
    return true;
  }
  if (message.type === "focusGalleryEnginePage") {
    focusGalleryEnginePage(message.taskId,message.engineId,message.createdAt).then(result=>sendResponse({ok:true,...result})).catch(error=>sendResponse({ok:false,error:error.message}));return true;
  }
  if (message.type === "retryLiveEngine") {
    retryGalleryEngineOnce(message.engine, message.taskId, message.value,message.rotation,message.createdAt)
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
async function collectLearnedUploadCards(tabId,engine,entry,receipt,isCurrent){
 const flow=engine.uploadFlow,origin=new URL(entry).origin;
 if(flow?.navigation){if(receipt?.resultUrl!==flow.navigation.resultUrl||new URL(receipt.resultUrl).origin!==origin||flow.receipt&&(!receipt.businessContractMatched||!receipt.operationAssociationObserved))throw Error("跨文档上传结果路径或业务回执不符");entry=receipt.resultUrl;}else if(receipt?.resultUrl)throw Error("意外上传结果路径");
 if(!flow||receipt?.status!=="new-results-observed"||typeof receipt.documentId!=="string"||!receipt.documentId||!Array.isArray(receipt.stableUrls)||receipt.stableUrls.length>200)throw Error("学习上传结果凭证无效");
 const safe=raw=>{try{if(typeof raw!=="string"||raw.length>8192)return null;const u=new URL(raw);return u.href===raw&&u.origin===origin&&u.protocol==="https:"&&!u.username&&!u.password?u.href:null;}catch{return null;}};
 const cdns=flow.resultRule.coverOrigins||[];
 const safeCover=raw=>typeof raw==='string'&&ResourceCollector.extract(entry,flow.resultRule,raw)===raw;
 const origins=[...new Set([origin,...cdns])].map(o=>o+"/*");
 const proven=new Set(receipt.stableUrls.filter(safe));if(proven.size<2)throw Error("学习上传结果样本不足");
 const observed=new Map();if(flow.resultRule.cover){if(!Array.isArray(receipt.stableCovers)||receipt.stableCovers.length!==proven.size)throw Error('CDN 图片凭证缺失');for(const pair of receipt.stableCovers){if(!Array.isArray(pair)||pair.length!==2||!proven.has(pair[0])||!safeCover(pair[1])||observed.has(pair[0]))throw Error('CDN 图片凭证无效');observed.set(...pair);}}
 const check=async()=>await isCurrent()===true&&await chrome.permissions.contains({origins})===true&&await isCurrent()===true;
 const read=async()=>{if(!await check())throw Error("搜索任务或授权已变化");const row=await ResourceCollector.executeBound(chrome,tabId,entry,ResourceCollector.extract,[entry,flow.resultRule],{documentId:receipt.documentId,beforeAction:check});
  if(row.documentId!==receipt.documentId||!Array.isArray(row.result)||row.result.length>200||!await check())throw Error("学习上传结果文档已变化");
  const out=new Map(),ambiguous=new Set();for(const r of row.result){if(!proven.has(r?.url)||!safeCover(r.cover)||typeof r.title!=="string"||!r.title.trim())continue;const old=out.get(r.url);if(old&&(old.cover!==r.cover||old.title!==r.title))ambiguous.add(r.url);out.set(r.url,r);}for(const k of ambiguous)out.delete(k);return out;};
 const first=await read(),second=await read();if(!await check())throw Error("搜索任务或授权已变化");
 const cards=[];for(const [url,r] of second){if(first.get(url)?.cover!==r.cover||first.get(url)?.title!==r.title||flow.resultRule.cover&&observed.get(url)!==r.cover)continue;cards.push({url:r.cover,title:r.title.slice(0,512),sourcePage:url,sourceEngine:engine.name,sourceEngines:[engine.name],width:0,height:0,originalVerified:false});}
 return cards;
}
async function openCustomReverseSearches(engineIds, value, groupKey = "", groupTitle = "镜搜自定义搜索", sourceUrl, options={}) {
  await requireFeature("searchByImageEnabled", "以图搜图已关闭");
  const engines=options.snapshot|| (await filterNewSearchEngines(engineIds)).filter(isCustomReverseEngine);
  if (!engines.length) throw Error("请先在设置中添加以图搜图网站");

  const results = [];
  const tabs = [];
  const ownerCurrent=async()=>!options.isCurrent||await options.isCurrent()===true;
  const initialGroup=groupKey?await readGalleryTask(groupKey):null;
  const groupCurrent=async()=>{if(!groupKey)return ownerCurrent();const live=await readGalleryTask(groupKey);return Boolean(initialGroup&&live&&live.taskId===groupKey&&live.createdAt===initialGroup.createdAt)&&await ownerCurrent();};
  for (const engine of engines) {
    let tab,report,status,errorMessage;
    try {
      const isCurrent=async()=>{if(!await groupCurrent())return false;await assertDispatchSnapshot([engine]);return groupCurrent();};
      if(!await isCurrent())throw Error("SEARCH_TASK_CHANGED");
      const searchValue = engine.mode === "url" ? sourceUrl || value : value;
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
      if(!await isCurrent())throw Error("SEARCH_TASK_CHANGED");
      tab = groupKey ? (await createCollectorTab(url, groupKey, groupTitle)).tab :
        await chrome.tabs.create({url, active: tabs.length === 0});
      tabs.push({tabId: tab.id, engineId: engine.id, engineName: engine.name, createdAt: Date.now(), origin});
      let uploadReceipt;
      if (definition.mode === "assist") {
        await waitForTabReady(tab.id,18000);
        const entry=(await chrome.tabs.get(tab.id)).url||url;
        let boundDoc=null;
        if(!await isCurrent())throw Error("SEARCH_TASK_CHANGED");
        uploadReceipt=await runGuardedUpload(tab.id,engine,entry,
          async actualEntry=>{try{return await fillCustomReverseUpload(tab.id,definition.uploadRule?engine:definition,searchValue,actualEntry,{documentId:boundDoc,isCurrent});}catch(e){if(e.code=== "PRE_HANDOFF_CONTROL_NOT_FOUND")boundDoc=e.documentId;throw e;}},isCurrent,
          fn=>fn(),{resolveEntry:false});
        if(options.onResult&&definition.uploadFlow){const cards=await collectLearnedUploadCards(tab.id,engine,entry,uploadReceipt,isCurrent);if(!await isCurrent())throw Error("SEARCH_TASK_CHANGED");report={cards,documentId:uploadReceipt.documentId,entry:uploadReceipt.resultUrl||entry};}
      }
      if(!await isCurrent())throw Error("SEARCH_TASK_CHANGED");
      status=definition.mode === "assist" ? (uploadReceipt?.status==="new-results-observed"?uploadReceipt.status:"input-set") : "opened";
    } catch (error) {
      report=null;status=tab?"manual":"failed";errorMessage=error.message;
    }
    if(options.onResult&&await groupCurrent())await options.onResult(engine,tab,report,status,errorMessage);
    results.push({name:engine.name,status,...(errorMessage?{error:errorMessage}:{})});
  }
  if (!groupKey && tabs.length > 1 && await ownerCurrent()) {
    const groupId = await chrome.tabs.group({tabIds: tabs.map(tab => tab.tabId)});
    await chrome.tabGroups.update(groupId, {title: groupTitle, color: "blue"});
  }
  if (tabs.length&&await groupCurrent()) await chrome.storage.local.set({lastSearchTabs: tabs});
  return {results};
}

// Legacy custom upload uses the same document-binding guard as the learner.
// This is an explicit, one-shot input handoff, not proof of site acceptance.
async function readCurrentLearnedUploadRule(engine,entry){
 const id=engine?.id;
 if(typeof id!=='string'||!id)throw Error('LEARNED_UPLOAD_RULE_ID_MISSING');
 const saved=await chrome.storage.local.get('customEngines'),rows=saved.customEngines;
 if(!Array.isArray(rows))throw Error('LEARNED_UPLOAD_RULE_REGISTRY_UNAVAILABLE');
 const current=rows.find(x=>x?.id===id);
 if(!current||current.uploadRuleStatus!=='active'||!current.uploadRule||!current.uploadRuleReceipt)throw Error('LEARNED_UPLOAD_RULE_REVOKED_OR_MISSING');
 let entryUrl,snapshotHome,currentHome;try{entryUrl=new URL(entry);snapshotHome=new URL(engine.home);currentHome=new URL(current.home);}catch{throw Error('LEARNED_UPLOAD_RULE_STALE_SNAPSHOT');}
 if(current.category!=='reverse'||current.home!==engine.home||current.uploadSelector!==engine.uploadSelector||JSON.stringify(current.uploadFlow??null)!==JSON.stringify(engine.uploadFlow??null)||entryUrl.protocol!=='https:'||entryUrl.search||entryUrl.hash||currentHome.protocol!=='https:'||currentHome.origin!==entryUrl.origin||currentHome.pathname!==entryUrl.pathname||currentHome.search||currentHome.hash||currentHome.username||currentHome.password||snapshotHome.protocol!=='https:'||snapshotHome.search||snapshotHome.hash||snapshotHome.origin!==currentHome.origin||snapshotHome.pathname!==currentHome.pathname)throw Error('LEARNED_UPLOAD_RULE_STALE_SNAPSHOT');
 const rule=await jingsouVerifyLearnedUploadRule(current.uploadRule,{site:entryUrl.origin,inputSelector:current.uploadSelector});
 const receipt=current.uploadRuleReceipt,history=Array.isArray(current.uploadRuleHistory)?current.uploadRuleHistory:[current.uploadRule];
 if(current.activeUploadRuleRevision!==rule.revision||receipt.ruleId!==rule.ruleId||receipt.revision!==rule.revision||receipt.sha256!==rule.sha256||!history.some(x=>x?.ruleId===rule.ruleId&&x?.revision===rule.revision&&x?.sha256===rule.sha256))throw Error('LEARNED_UPLOAD_RULE_RECEIPT_MISMATCH');
 // A caller holding an older menu snapshot must not silently execute a newer or revoked rule.
 const snapshot=engine.uploadRuleReceipt;
 if(!snapshot||snapshot.ruleId!==receipt.ruleId||snapshot.revision!==receipt.revision||snapshot.sha256!==receipt.sha256||engine.activeUploadRuleRevision!==current.activeUploadRuleRevision)throw Error('LEARNED_UPLOAD_RULE_STALE_SNAPSHOT');
 return {engine:current,rule,receipt:{ruleId:receipt.ruleId,revision:receipt.revision,sha256:receipt.sha256,acceptedAt:receipt.acceptedAt,rollback:receipt.rollback===true}};
}
async function fillCustomReverseUpload(tabId,engine,dataUrl,expectedUrl,options={}){
 await waitForTabReady(tabId,18000);const tab=await chrome.tabs.get(tabId),entry=new URL(tab.url),home=new URL(engine.home);
 if(entry.href!==expectedUrl||engine.uploadFlow&&entry.href!==home.href||entry.origin!==home.origin||entry.pathname!==home.pathname||entry.username||entry.password||tab.pendingUrl)throw Error('自定义上传目标已变化');
 let uploadRule=null,uploadReceipt=null;
 if(engine.uploadRule){
  const accepted=await readCurrentLearnedUploadRule(engine,entry.href);
  engine=accepted.engine;uploadRule=accepted.rule;uploadReceipt=accepted.receipt;
 }
 const bound={...options,...(uploadRule?{uploadRule,uploadRuleReceipt:uploadReceipt}:{})};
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
    if (engine.category === "reverse" && String(value).startsWith("data:image/")) {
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
    await runGuardedUpload(tabId,engine,entry,(actualEntry,documentId)=>uploadSearchImage(tabId,engine,value,taskId,isCurrent,false,actualEntry,documentId),isCurrent);
    if (/^pinterest-lens(?:-(?:us|uk|de|fr|jp))?$/.test(engine.id)) await waitForPinterestLensResults(tabId, 60000,engine);
    if (engine.id.startsWith("yandex")&&engine.category==="reverse") await waitForYandexFirstResults(tabId,engine,engine.id==="yandex-tr"?45000:95000);
    if (["3d66-image","znzmo-visual","jjkjnet-visual"].includes(engine.id)) await waitForRecognizedResultRoute(tabId,engine,60000);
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
      if(["keyword","design"].includes(engine.category))await ensureKeywordResultRoute(workerTab.id,engine,value);
      await new Promise((resolve) => setTimeout(resolve, collectorDelay(engine, 1700)));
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
    const allow=Boolean(expectedHost)&&["keyword","design","reverse"].includes(engineCategory);
    const trustedHost=/(^|\.)bing\.com$/.test(host)||/(^|\.)yandex\.(?:com|ru|kz|by|ua|uz|az|ge|md|com\.am|com\.tr)$/.test(host)||host==="ya.ru"||/(^|\.)sogou\.com$/.test(host)||/(^|\.)google\.(?:com|com\.hk|co\.jp|co\.uk|de|fr|ca|com\.au)$/.test(host);
    // Match a configured source, not an arbitrary page or an unrelated host.
    // Some Yandex / Google links redirect to allowed regional result domains.
    const pinterest = /^pinterest-lens(?:-(?:us|uk|de|fr|jp))?$/.test(engineId) && /^(?:in|www|uk|de|fr|jp)\.pinterest\.com$/.test(host);
    const sameConfiguredHost=Boolean(expectedHost&&host===expectedHost);
    if(!allow||!(pinterest||sameConfiguredHost||trustedHost&&/^(?:bing|yandex|sogou|google)/.test(engineId)))
      return {advanced:false,reason:"ENGINE_NOT_SUPPORTED"};
    const path=location.pathname.toLowerCase();
    const resultRoute=(engineCategory==="keyword"||engineCategory==="design")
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
    const cards=pinterest ? "a[href*='/pin/'] img,[data-test-id=pinWrapper]:has(a[href*='/pin/']):has(img)" : (engineCategory==="keyword"||engineCategory==="design")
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
      return /^(?:加载更多|显示更多|更多图片|更多结果|查看更多|查看更多结果|显示更多结果|加载更多结果|更多搜索结果|load more|show more|show more results|more images|показать ещё|показать еще|mehr anzeigen|afficher plus|もっと見る|더 보기|daha fazla göster|mostrar más|mostrar mais)$/i.test(label);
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
 …44737 tokens truncated…it persistProgress();
        },onPage:async info=>{
          await assertEngineCurrent();
          if(uploadSession)await uploadSession.assertPublish();
          parsed+=info.parsed;
          for(const image of info.newImages)if(appendUnmergedResult(collected,image,engine.id,collected.size))added++;
          if(info.updatedImages?.length)applyContinuationProvenance(collected,info.updatedImages,engine.id);
          if(info.intermediate===false){delete statuses[engine.id].completedPageNextUrl;delete statuses[engine.id].completedPageReplayProof;delete statuses[engine.id].completedPageReplayed;}
          const uploadEvidence=uploadSession?.snapshot()||(uploadReplay?resume.evidence:null);
          if(uploadEvidence)statuses[engine.id].uploadResultEvidence=uploadEvidence;
          if(info.replayProof&&(!local||uploadEvidence?.writeAttemptEvidence===true&&uploadEvidence?.resultEvidenceConfirmed===true&&uploadEvidence?.baselineCount===0&&JingSouResultReadiness.uploadResumeIdentity(engine.id,info.pageUrl)))statuses[engine.id].completedPageReplayProof=info.replayProof;
          if(info.replayed)statuses[engine.id].completedPageReplayed=true;
          statuses[engine.id]={...statuses[engine.id],status:"searching",
            page:info.page,maxPages:info.maxPages,batchMode:info.mode,count:added,parsed,...(info.intermediate===false?{completedPage:info.page,completedPageMode:info.mode,completedPageDocument:info.documentId,completedPageTab:tab.id,...(info.pageUrl!==undefined?{completedPageUrl:info.pageUrl}:{})}:{})};
          await persistProgress();
        }
      });
      // The continuation layer may convert a rejected intermediate callback
      // into a partial outcome. The persistence fault still owns the task.
      if(fatalError)throw fatalError;
      await assertEngineCurrent();
      if(resume&&!outcome.pages?.some(p=>p.page===resume.page&&!p.partial))throw Error("RESUME_PAGE_NOT_CONFIRMED");
      statuses[engine.id]={...statuses[engine.id],status:JingSouSearchContinuation.isPartialStop(outcome.stoppedReason)?"partial":"done",
        count:added,page:outcome.visitedPages,paginationStop:outcome.stoppedReason,uploadResultEvidence:uploadSession?.snapshot()||(uploadReplay?resume.evidence:undefined)};
      await recordEngineDiagnostic({taskId,engineId:engine.id,engineName:engine.name,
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
      statuses[engine.id] = { ...statuses[engine.id], status: "failed", error: error.message || "采集失败" };
      await recordEngineDiagnostic({ taskId, engineId: engine.id, engineName: engine.name, stage: "batch-search", status: "failed", durationMs: Date.now() - startedAt, error: error.message });
    } finally {
      // Batch pages stay in the collapsed task group; close the group to clear.
      await releaseCollectorTab(isolated);
       if(!fatalError)await persistProgress();
    }
  };
  // A failed checkpoint must not release the global slot while sibling
  // collectors are still running. Stop dispatching and drain in-flight work.
  await runConcurrent(engines, 3, async engine=>{if(fatalError)return;try{await worker(engine);}catch(error){fatalError ||= error||Error("批量采集执行失败");}});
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

function collectorDelay(engine, directDelay) {
  if (engine.mode !== "assist") return directDelay;
  // These services upload first, then redirect to an asynchronously rendered
  // result page. Do not parse the landing screen as if it were a result set.
  if (isTrustedUploadEngine(engine)) return 14000;
  return 6500;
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
        const host=u.hostname.toLowerCase();
        if (/(^|\.)(?:bing\.com|google\.[a-z.]+|yandex\.[a-z.]+|ya\.ru|sogou\.com|tineye\.com|lenso\.ai|saucenao\.com|ascii2d\.net|iqdb\.org)$/.test(host)) return "";
      }catch{return "";}
      return resolved;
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
      const source=publisherUrl(sourcePage);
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
        sourcePage:source,sourceEngine:engineName,engineId,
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
        sourcePage:chosen.sourcePage||existing.sourcePage||candidate.sourcePage,
        sourcePages:[...new Set([existing.sourcePage,candidate.sourcePage,...(existing.sourcePages||[]),...(candidate.sourcePages||[])].filter(Boolean))],
        sourceText:[...new Set([existing.sourceText,candidate.sourceText].filter(Boolean))].join(" ").slice(0,1200)
      });
    };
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
        const w=img.naturalWidth||img.width||0,h=img.naturalHeight||img.height||0;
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
        const page = pick(meta, ["purl","detail_url","sourceUrl","source"]) ||
          card.closest("a[href]")?.href || card.querySelector("a[href]")?.href || "";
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
          const target = /(^|\.)google\.[a-z.]+$/i.test(link.hostname)
            ? link.searchParams.get("imgrefurl") ||
              (link.pathname === "/url" ? link.searchParams.get("url") || link.searchParams.get("q") : "")
            : link.href;
          if (!target || !/^(?:https?:\/\/|\/\/)/i.test(target)) return "";
          const page = new URL(target, location.href);
          if (page.username || page.password || imageLinks.includes(page.href) ||
              /\.(?:avif|webp|jpe?g|png|gif|bmp|tiff?|svg)$/i.test(page.pathname) ||
              /(^|\.)(?:gstatic\.com|googleusercontent\.com)$/i.test(page.hostname)) return "";
          return publisherUrl(page.href);
        } catch { return ""; }
      };
      for (const img of [...document.querySelectorAll("img")].slice(0, 500)) {
        const preview = engineId.startsWith("google-lens")?googlePreview(img):img.currentSrc||img.src;
        const ownLink = img.closest("a[href]");
        const card = img.closest("[data-docid],[data-ri],[data-result-index],[data-lpage],article");
        const cardLinks = card?.querySelectorAll("img").length === 1 ? card.querySelectorAll("a[href]") : [];
        const links = [ownLink, ...cardLinks].filter(Boolean);
        const distinctLinks = [...new Set(links)];
        const wrapped = distinctLinks.map(link => {
          try { return new URL(link.href, location.href); } catch { return null; }
        }).find(link => link && /(^|\.)google\.[a-z.]+$/i.test(link.hostname) &&
          (link.searchParams.has("imgrefurl") || link.searchParams.has("imgurl")));
        const original = engineId.startsWith("google-lens")?(googleRealImage(wrapped?.searchParams.get("imgurl"))||googleRealImage(img.getAttribute("data-original"))||googleRealImage(bestSrcsetUrl(img))||preview):(bestImageCandidate(img,wrapped?.searchParams.get("imgurl"))||preview);
        if(!preview&&!original)continue;
        const imageLinks = [absolute(preview), absolute(original)];
        const source = [wrapped?.searchParams.get("imgrefurl"), img.getAttribute("data-lpage"),
          card?.getAttribute("data-lpage"), ...distinctLinks.map(link => link.href)]
          .filter(Boolean).map(url => googleLink(url, imageLinks)).find(Boolean);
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

async function extractPageImages(targetTab = null) {
  const tab = targetTab || await getActiveTab();
  const google = googleResultEngine(tab.url);
  const [{ result }] = google ? [{result: await collectImagesFromTab(tab.id, google, {primeScroll: false})}] : await chrome.scripting.executeScript({
    target: { tabId: tab.id, allFrames: false },
    func: () => {
      // This branch has no engine rule in its injected scope.
      if(/^(?:www\.)?tineye\.com$/i.test(location.hostname)){
        const text=(document.body?.innerText||"").slice(0,4500);
        if(/(?:captcha|verify you are human|human verification|security check|checking your browser|确认您是真人|人机验证|验证码)/i.test(text))
          throw new Error("SITE_REQUIRES_VERIFICATION: TinEye 需要人工完成人机验证；插件不会尝试绕过");
      }
     const found = new Map();
      const absoluteUrl = (value) => {
        if (!value) return "";
        try { return new URL(value, location.href).href; } catch { return ""; }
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
      document.querySelectorAll("img").forEach((img) => {
        const candidates = [];
        const push = (url, score, source) => { if (url) candidates.push({ url: absoluteUrl(url), score, source }); };
        push(img.src, 10, "图片地址");
        push(img.currentSrc, 20, "当前最佳图片");
        ["data-src", "data-lazy-src", "data-original", "data-full", "data-full-src", "data-large-file", "data-zoom-image"].forEach((name, index) => push(img.getAttribute(name), 50 + index, name));
        const sets=[img.getAttribute('srcset'),img.getAttribute('data-srcset')];
        for(const node of [...(img.closest('picture')?.querySelectorAll('source[srcset],source[data-srcset]')||[])].slice(0,16))sets.push(node.getAttribute('srcset'),node.getAttribute('data-srcset'));
        for(const set of sets)for(const item of responsiveEntries(set))push(item.url,item.score,'srcset 高清源');
        const visible=absoluteUrl(img.currentSrc||img.src);
        if(pinDetail&&pinAsset(visible))for(const url of pinMeta)if(pinAsset(url)===pinAsset(visible))push(url,200000,'Pin 公开图片元数据');
        const link = img.closest("a[href]")?.href;
        if (link && /\.(?:avif|webp|jpe?g|png|gif|bmp|tiff?)(?:$|[?#])/i.test(link)) push(link, 100000, "图片外层原图链接");
        candidates.sort((a, b) => b.score - a.score);
        const best = candidates.find((item) => item.url&&(!pinDetail||!pinAsset(visible)||pinAsset(item.url)===pinAsset(visible))) || { url: img.currentSrc || img.src, source: "图片地址" };
        const preview = absoluteUrl(img.currentSrc || img.src || best.url);
        add(preview || best.url, img.naturalWidth || img.width, img.naturalHeight || img.height, img.alt || "", best.url, best.source,candidates.map(x=>x.url));
      });
      document.querySelectorAll("body *").forEach((element) => {
        const bg = getComputedStyle(element).backgroundImage;
        for (const match of bg.matchAll(/url\(["']?(.+?)["']?\)/g)) add(match[1], element.clientWidth, element.clientHeight, "背景图片", match[1], "CSS 背景原图");
      });
      return [...found.values()];
    }
  });
  await chrome.storage.local.set({ extractedImages: { pageTitle: tab.title || "网页图片", pageUrl: tab.url, images: result || [], createdAt: Date.now() } });
  await chrome.tabs.create({ url: chrome.runtime.getURL("gallery.html") });
  return { count: result?.length || 0 };
}

function normalizedImageUrl(value) {
  if (!value) return "";
  if (value.startsWith("data:")) return value.slice(0, 96);
  try {
    const url = new URL(value);
    if (url.pathname === "/_next/image" && url.searchParams.get("url"))
      return normalizedImageUrl(new URL(url.searchParams.get("url"),url.href).href);
    // Signed CDN URLs can differ by authorization token and must not be
    // collapsed by removing q, width, or other signature-relevant parameters.
    const signed = [...url.searchParams.keys()].some(k=>
      /(?:signature|sig|token|expires|expire|policy|key-pair-id|x-amz-|x-goog-|auth)/i.test(k));
    url.hash = "";
    for(const key of ["utm_source","utm_medium","utm_campaign","utm_content","utm_term"]) url.searchParams.delete(key);
    if (!signed) {
      for(const key of ["w","h","width","height","size","quality","q","format","fm","fit","crop","auto","dpr"])
        url.searchParams.delete(key);
      url.pathname = url.pathname
        .replace(/(?:-|_)\d{2,5}x\d{2,5}(?=\.[a-z0-9]{2,5}$)/i,"")
        .replace(/^\/(?:75x75_RS|136x136|236x|474x|564x|736x)\//,"/originals/");
    }
    return url.href;
  } catch { return value; }
}

function imageFeatureKey(image) {
  // Do not merge equal filenames from unrelated hosts.
  const source = normalizedImageUrl(image.originalUrl || image.url);
  try {
    const parsed = new URL(source);
    // Signed links cannot be safely coalesced by weak filename heuristics.
    if ([...parsed.searchParams.keys()].some(key=>/(?:signature|sig|token|expires|expire|policy|key-pair-id|x-amz-|x-goog-|auth)/i.test(key))) return "";
    const filename = decodeURIComponent(parsed.pathname.split("/").pop() || "").toLowerCase();
    const base = filename.replace(/(?:-|_)\d{2,5}x\d{2,5}(?=\.)/g, "");
    if (base.length < 10) return "";
    const ratio = image.width && image.height ? Math.round(image.width / image.height * 100) : 0;
    let page = "";
    try { page = image.sourcePage ? new URL(image.sourcePage).hostname : ""; } catch {}
    return [parsed.hostname, base, ratio, page].join("|");
  } catch { return ""; }
}

function imageQualityScore(image) {
  const width = Number(image.width) || 0, height = Number(image.height) || 0;
  const original = String(image.originalUrl || "");
  let score = width * height;
  if (original && original !== image.url) score += 1000000;
  if (/original|full|large|master|raw/i.test(original)) score += 500000;
  if (/thumb|small|resize|thumbnail/i.test(original)) score -= 300000;
  return score;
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
    if(!["http:","https:"].includes(u.protocol))return false;
    const host=u.hostname.toLowerCase();
    // These are search results / proxies, not the original publisher page.
    if (/(^|\.)(?:bing\.com|google\.[a-z.]+|yandex\.[a-z.]+|ya\.ru|sogou\.com|tineye\.com|lenso\.ai)$/.test(host))
      return false;
    return true;
  }catch{return false;}
}

function imageSourcePages(image) {
  const pages=new Set();
  for(const value of [image?.sourcePage,...(image?.sourcePages||[])]) {
    if (!isActualPublisherPage(value)) continue;
    pages.add(new URL(value).href);
  }
  return [...pages];
}

// P1: preserve per-engine result cards. A same URL on two engines remains two
// independent cards with distinct IDs; preview and original URLs are untouched.
function appendUnmergedResult(map,image,engineId,index) {
  if (!image?.url && !image?.originalUrl) return false;
  const id=String(engineId||image.engineId||"unknown")+":"+String(index);
  const key=map.has(id)?id+":"+crypto.randomUUID():id;
  const validPages=imageSourcePages(image);
  map.set(key,{...image,resultId:key,engineId:engineId||image.engineId||"",
    sourcePage:validPages[0]||"",sourcePages:validPages,variants:imageVariants(image)});
  return true;
}

// Metadata-only continuation updates never insert a card or change its ID.
// Scope by engine and exact collector identity; keep all prior audit fields.
function applyContinuationProvenance(map, updates, engineId){
  if(!Array.isArray(updates)||!updates.length)return 0;
  const byIdentity=new Map();
  for(const item of updates){
    const key=JingSouSearchContinuation.identity(item);
    if(key)byIdentity.set(key,item);
  }
  let changed=0;
  for(const [id,current] of map){
    if(current.engineId!==engineId)continue;
    const next=byIdentity.get(JingSouSearchContinuation.identity(current));
    if(!next)continue;
    const merged=JingSouSearchContinuation.joinProvenance(current,next);
    if(merged===current)continue;
    const validPages=imageSourcePages(merged);
    map.set(id,{...merged,sourcePage:validPages[0]||"",sourcePages:validPages});
    changed++;
  }
  return changed;
}

function mergeImageIntoMap(map, image) {
  if (!image?.url && !image?.originalUrl) return false;
  const normalized = normalizedImageUrl(image.originalUrl || image.url);
  if (!normalized) return false;
  const feature = imageFeatureKey(image);
  let existingKey = map.has(normalized) ? normalized : "";
  if (!existingKey && feature) for (const [key, item] of map) {
    if (imageFeatureKey(item) === feature) { existingKey = key; break; }
  }
  const sources = new Set([...(image.sourceEngines || []), image.sourceEngine].filter(Boolean));
  if (!existingKey) {
    const validPages=imageSourcePages(image);
    map.set(normalized, {...image, sourcePage:validPages[0]||"", sourcePages:validPages, sourceEngines:[...sources], variants:imageVariants(image)});
    return true;
  }
  const existing = map.get(existingKey);
  for (const source of existing.sourceEngines || [existing.sourceEngine]) if (source) sources.add(source);
  const better = imageQualityScore(image) > imageQualityScore(existing) ? image : existing;
  const all = imageVariants({...existing,variants:[...imageVariants(existing),...imageVariants(image)]});
  // Candidate original dimensions are unknown unless explicitly confirmed.
  // Do not assign preview width/height to the original file.
  const originalCandidates=[image,existing].filter(item=>item?.originalUrl);
  const verifiedOriginal=originalCandidates
    .filter(item=>item.originalVerified===true && Number(item.originalWidth)>0 && Number(item.originalHeight)>0)
    .sort((a,b)=>(b.originalWidth*b.originalHeight)-(a.originalWidth*a.originalHeight))[0];
  const primaryOriginal=(verifiedOriginal||originalCandidates.sort((a,b)=>imageQualityScore(b)-imageQualityScore(a))[0])?.originalUrl;
  const sourcePages = [...new Set([...imageSourcePages(existing),...imageSourcePages(image)])];
  const sourcePage = sourcePages.includes(better.sourcePage)
    ? better.sourcePage : sourcePages[0] || "";
  map.set(existingKey, {
    ...better,originalUrl:primaryOriginal || better.originalUrl || better.url,
    sourcePage,sourcePages,
    originalWidth:verifiedOriginal?.originalWidth||0, originalHeight:verifiedOriginal?.originalHeight||0,
    originalVerified:Boolean(verifiedOriginal),
    sourceEngines:[...sources],sourceEngine:[...sources].join("、"),variants:all
  });
  return false;
}

// Persistent, privacy-minimized download state. Chrome's download event is the
// authority for completed/interrupted; download() returning an ID is only queued.
let downloadAuditQueue=Promise.resolve();
function updateDownloadAudit(id, patch) {
  if (!Number.isInteger(id) || id < 0) return Promise.resolve();
  downloadAuditQueue=downloadAuditQueue.catch(()=>{}).then(()=>JingSouDownloadLedger.withLock(async()=>{
    const {downloadAudit}=await chrome.storage.local.get("downloadAudit");
    const audit=downloadAudit && typeof downloadAudit==="object" ? downloadAudit : {};
    const key=String(id);
    // Import legacy snapshots before committing the next IDB attempt.
    // The IDB write is authoritative; the storage snapshot is compatibility-only.
    if(typeof JingSouDownloadLedger!=="undefined")await JingSouDownloadLedger.migrate(audit);
    const existing=(typeof JingSouDownloadLedger!=="undefined" ? await JingSouDownloadLedger.get(id) : null)||audit[key];
    if (!existing && patch.status!=="queued") return;
    const known=existing||{};
    const terminal=["completed","interrupted","canceled"].includes(known.status);
    const safePatch=terminal && ["queued","downloading"].includes(patch.status)
      ? {...patch,status:known.status,errorCode:known.errorCode} : patch;
    const next={...known,...safePatch,id,updatedAt:Date.now()};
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
  // Completion events often omit size and MIME. Re-read the browser-owned
  // DownloadsItem before persisting. The record's ID must already belong
  // to JingSou; unrelated browser downloads are never added.
  void (async()=>{
    const evidence={...patch};
    if(patch.status==="completed"||patch.status==="interrupted"){
      try{
        const [item]=await chrome.downloads.search({id:delta.id});
        if(item?.id===delta.id){
          evidence.bytesReceived=Math.max(0,Number(item.bytesReceived)||0);
          evidence.totalBytes=Math.max(0,Number(item.totalBytes)||0);
          evidence.reportedMime=String(item.mime||"").slice(0,100);
        }
      }catch{}
    }
    await updateDownloadAudit(delta.id,evidence);
  })().catch(error=>console.warn("下载审计更新失败",String(error?.message||error)));
});

// Serialize admission per image identity while requests may overlap.
const activeDownloadKeys=new Set();
function downloadIdentity(item) {
  return item?.taskId && item?.resultId ? JSON.stringify([String(item.taskId),String(item.resultId)]) : "";
}
async function downloadIdentityHash(item) {
  const key=downloadIdentity(item);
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
    const records=new Map(Object.entries(downloadAudit||{}));
    if(typeof JingSouDownloadLedger!=="undefined"){
      for(const row of await JingSouDownloadLedger.list())records.set(String(row.id),row);
    }
    const identityHash=await downloadIdentityHash(item);
    const existing=[...records.values()].some(r=>
      (r?.identityHash===identityHash||(!r?.identityHash&&r?.taskId===String(item.taskId)&&r?.resultId===String(item.resultId)))&&
      ["queued","downloading","completed"].includes(r?.status));
    if(existing){activeDownloadKeys.delete(key);return null;}
    return key;
  }catch(error){activeDownloadKeys.delete(key);throw error;}
}
async function downloadImages(entries) {
  const { downloadFormat, downloadConcurrency, downloadFolder, downloadNameTemplate } = await chrome.storage.local.get(["downloadFormat", "downloadConcurrency", "downloadFolder", "downloadNameTemplate"]);
  const items = entries.map((entry) => typeof entry === "string" ? { downloadUrl: entry, url: entry } : entry);
  const format = downloadFormat || "original";
  if (format !== "original") await ensureOffscreenDocument();
  let queued = 0;
  let failed = 0;
  const failureReasons = {};
  const fail = reason => { failed++; failureReasons[reason] = (failureReasons[reason] || 0) + 1; };
  let nextIndex = 0;
  let skippedDuplicates=0;
  const downloadOne = async (item, index) => {
    const lock=await reserveDownloadIdentity(item);
    if(lock===null){skippedDuplicates++;return;}
    try {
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
      const path = url.startsWith("data:") ? "base64-image.png" : new URL(url).pathname;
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
      queued++;
      const originalByteEvidence=JingSouGalleryQuality.validOriginalByteEvidence(item.originalByteEvidence);
      const originalVerified = !converted && url === item.verifiedOriginalUrl &&
        JingSouGalleryQuality.verifiedOriginalMatches(item) && !!originalByteEvidence &&
        item.photoEvidenceSyncStatus==="synced" && typeof item.photoEvidenceId==="string" && !!item.photoEvidenceId;
      await updateDownloadAudit(downloadId,{
        status:"queued",identityHash,resultId:String(item.resultId||"").slice(0,140),
        sourceEngine:String(item.sourceEngine||"").slice(0,100),
        originalLinkStatus:String(item.originalLinkStatus||"unknown").slice(0,40),
        taskId:String(item.taskId||"").slice(0,140),
        requestedQuality:String(item.requestedQuality||"").slice(0,35),
        retryMode:String(item.retryMode||"").slice(0,20),
        previewWidth:Math.max(0,Number(item.width)||0),
        previewHeight:Math.max(0,Number(item.height)||0),
        verifiedOriginalWidth:originalVerified ? Math.max(0,Number(item.originalWidth)||0) : 0,
        verifiedOriginalHeight:originalVerified ? Math.max(0,Number(item.originalHeight)||0) : 0,
        verifiedOriginalSha256:originalVerified ? originalByteEvidence.sha256 : "",
        photoEvidenceId:originalVerified ? String(item.photoEvidenceId||"").slice(0,140) : "",
        quality:originalVerified?"verified-original":url===item.url?"preview-only":"unverified-candidate",
        bytesReceived:0
      }).catch(error=>console.warn("下载审计保存失败",String(error?.message||error)));
      // A fast browser completion may precede the async record creation;
      // query Chrome once and reconcile the actual state immediately.
      try {
        const [download]=await chrome.downloads.search({id:downloadId});
        if(download?.state==="complete"||download?.state==="interrupted") {
          await updateDownloadAudit(downloadId,{
            status:download.state==="complete"?"completed":"interrupted",
            bytesReceived:Math.max(0,Number(download.bytesReceived)||0),
            totalBytes:Math.max(0,Number(download.totalBytes)||0),
            // Browser MIME is a claim from download metadata, not file byte inspection.
            reportedMime:typeof download.mime==="string"?download.mime.slice(0,100):"",
            ...(download.state==="interrupted"
              ? {errorCode:String(download.error||"UNKNOWN").replace(/[^A-Z0-9_]/gi,"").slice(0,80),
                  failureCategory:downloadFailureCategory(download.error)}:{})
          });
        }
      }catch{}
      return;
    } catch (error) { fail(stage); console.warn("图片下载提交失败", downloadFailureCategory(error?.message)); }
    } finally { if(lock)activeDownloadKeys.delete(lock); }
  };
  const concurrency = Math.min(Math.max(1, Number(downloadConcurrency) || (format === "original" ? 8 : 4)), format === "original" ? 16 : 8, Math.max(1, items.length));
  await Promise.all(Array.from({ length: concurrency }, async () => { while (nextIndex < items.length) { const index = nextIndex++; await downloadOne(items[index], index); } }));
  // queued means Chrome accepted a download request, not that bytes were saved.
  return { count:queued, queued, failed, failureReasons, skippedDuplicates };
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

  await chrome.storage.local.set({ extractedImages: { pageTitle: `${pageTitle} · 全部分页`, pageUrl: startUrl, images: [...images.values()], createdAt: Date.now(), pages: visited.size } });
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
 if(chrome.alarms)await hdBackgroundQueue().rearm().catch(error=>console.warn('后台高清续核调度未确认',error));
});
void recoveryStartup.catch(error=>console.warn('批量任务恢复门禁未确认',error));
