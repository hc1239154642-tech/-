const $ = (selector) => document.querySelector(selector);
let customEngines = [];
let customEngineStorageHealthy=true;
let keywordGroups = [];
let keywordBuiltinGroups = {};
let reverseEngineOrder = [];
let reverseBrandOrder=["google","bing","yandex","pinterest"];
let preferredReverseEngines={google:"google-lens",bing:"bing-visual",yandex:"yandex-kz",pinterest:"pinterest-lens"};
let engineHealth={};
function summarizeReverseHealth(logs){
 const rows=globalThis.JingSouEngineHealth?.summarize(Array.isArray(logs)?logs:[])||[];
 return Object.fromEntries(rows.map(row=>[row.engineId,row]));
}
let enabledReverseEngines=[];
let hiddenEngineKeys=[],visibilityBusy=false;
const builtinManageSelected=new Set();let builtinManageBusy=false;
let reverseOrderLayout="double",reverseOrderExpanded=false;
let localRules = [];
let pendingBookmarkEntries = [];

let pendingGroupSettings=null,pendingGroupSettingsMeta=null;
const groupBuiltinIds=()=>builtinManagementCatalog().map(e=>e.id);
function isCustomEngineRecord(value){
 return !!value&&typeof value==="object"&&!Array.isArray(value)&&
   typeof value.id==="string"&&!!value.id.trim()&&typeof value.name==="string"&&typeof value.category==="string";
}
function isValidCustomEngineStorage(value){
 return value===undefined||(Array.isArray(value)&&value.every(isCustomEngineRecord));
}
function customEngineDisplayRows(value){
 if(!Array.isArray(value))return [];
 const migration=globalThis.JingSouResourceCategoryMigration;
 let normalized=value;
 if(typeof migration?.normalizeSettings==="function"){
  try{normalized=migration.normalizeSettings({customEngines:value}).customEngines;}
  catch(error){customEngineStorageHealthy=false;setCustomEngineStorageWarning();return value.filter(row=>row&&typeof row==="object"&&!Array.isArray(row)&&typeof row.id==="string"&&row.id).map(row=>({...row,name:typeof row.name==="string"&&row.name?row.name:row.id,category:["reverse","keyword"].includes(row.category)?row.category:"未分类"}));}
 }
 return normalized.filter(row=>row&&typeof row==="object"&&!Array.isArray(row)&&typeof row.id==="string"&&row.id)
  .map(row=>({...row,name:typeof row.name==="string"&&row.name?row.name:row.id,
   category:typeof migration?.canonicalCategory==="function"?migration.canonicalCategory(row.category):row.category}));
}
function setCustomEngineStorageWarning(){
 const warning="检测到自定义网站存储格式异常。原始数据未覆盖；已显示可识别网站并暂停网站/分组写入。可先导出原始存储备份，或恢复最近一次导入前配置。";
 const a=$("#customKeywordStatus"),b=$("#groupSettingsStatus");
 if(!customEngineStorageHealthy){if(a)a.textContent=warning;if(b)b.textContent=warning;}
 else{
  if(a?.textContent.startsWith("检测到自定义网站存储格式异常"))a.textContent="";
  if(b?.textContent.startsWith("检测到自定义网站存储格式异常"))b.textContent="";
 }
}
function customEngineStorageError(){
 customEngineStorageHealthy=false;setCustomEngineStorageWarning();
 return Error("CUSTOM_ENGINE_STORAGE_INVALID：原有自定义网站数据格式异常，已阻止覆盖；请先导出原始备份或恢复最近一次导入前配置。");
}
function groupStatus(message){$("#groupSettingsStatus").textContent=message;}
// A started download is NOT a verified backup. For imports, wait until the
// browser reports actual completion (or fail closed without changing storage).
async function waitForGroupBackupCompletion(downloadId,timeoutMs=120000){
 return new Promise((resolve,reject)=>{
  let settled=false;
  const done=(error)=>{
   if(settled)return;
   settled=true;clearTimeout(timer);
   chrome.downloads.onChanged.removeListener(listener);
   if(error)reject(error);else resolve(downloadId);
  };
  const listener=(change)=>{
   if(change.id!==downloadId||!change.state)return;
   if(change.state.current==="complete")done();
   else if(change.state.current==="interrupted")done(Error("备份下载被中断，导入已取消"));
  };
  const timer=setTimeout(()=>done(Error("备份文件保存超时，导入已取消")),timeoutMs);
  chrome.downloads.onChanged.addListener(listener);
  void chrome.downloads.search({id:downloadId}).then(items=>{
   if(!items?.length)return done(Error("无法读取备份下载状态"));
   if(items[0].state==="complete")done();
   else if(items[0].state==="interrupted")done(Error("备份下载失败，导入已取消"));
  }).catch(error=>done(error));
 });
}
async function exportGroupConfiguration(snapshot=null,filename=null,requireComplete=false){
 const stored=snapshot||await chrome.storage.local.get(["keywordGroups","keywordBuiltinGroups","customEngines","enabled","reverseEngineOrder","reverseBrandOrder","preferredReverseEngines","hiddenEngineKeys"]);
 if(!isValidCustomEngineStorage(stored.customEngines))throw customEngineStorageError();
 const report=JingSouGroupTransfer.exportSettings(stored,groupBuiltinIds());
 const filenameSafe=filename||JingSouExportNames.filename("完整网站配置",chrome.runtime.getManifest().version);
 const bytes=new TextEncoder().encode(JSON.stringify(report,null,2));let binary="";for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384));const url="data:application/json;charset=utf-8;base64,"+btoa(binary);
 const determine=(item,suggest)=>{if(item.byExtensionId===chrome.runtime.id&&item.url===url)suggest({filename:filenameSafe,conflictAction:"uniquify"});else suggest();};
 chrome.downloads.onDeterminingFilename?.addListener(determine);
 try{
  const downloadId=await chrome.downloads.download({url,filename:filenameSafe,saveAs:true,conflictAction:"uniquify"});
  if(typeof downloadId!=="number")throw Error("下载未创建");
  if(requireComplete)await waitForGroupBackupCompletion(downloadId);
  return downloadId;
 }finally{setTimeout(()=>chrome.downloads.onDeterminingFilename?.removeListener(determine),30000);}
}
async function exportRawGroupStorageSnapshot(){
 const keys=["keywordGroups","keywordBuiltinGroups","customEngines","enabled","reverseEngineOrder","reverseBrandOrder","preferredReverseEngines","hiddenEngineKeys","lastGroupImportSnapshot"];
 const data=await chrome.storage.local.get(keys);
 const report={schema:"jingsou-raw-site-storage-snapshot-v1",createdAt:new Date().toISOString(),data};
 if(JingSouGroupTransfer.backupByteLength(report)>JingSouGroupTransfer.MAX_FILE_BYTES)throw Error("RAW_BACKUP_FILE_LIMIT");
 const bytes=new TextEncoder().encode(JSON.stringify(report,null,2));let binary="";
 for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384));
 const url="data:application/json;charset=utf-8;base64,"+btoa(binary);
 const filename=JingSouExportNames.filename("原始网站存储备份",chrome.runtime.getManifest().version);
 const determine=(item,suggest)=>{if(item.byExtensionId===chrome.runtime.id&&item.url===url)suggest({filename:filename,conflictAction:"uniquify"});else suggest();};
 chrome.downloads.onDeterminingFilename?.addListener(determine);
 try{
  const id=await chrome.downloads.download({url,filename,saveAs:true,conflictAction:"uniquify"});
  if(typeof id!=="number")throw Error("原始存储备份下载未创建");
  await waitForGroupBackupCompletion(id);
  return filename;
 }finally{setTimeout(()=>chrome.downloads.onDeterminingFilename?.removeListener(determine),30000);}
}
async function restoreLastGroupImportSnapshot(){
 const keys=["keywordGroups","keywordBuiltinGroups","customEngines","enabled","reverseEngineOrder","reverseBrandOrder","preferredReverseEngines","hiddenEngineKeys"];
 const stored=await chrome.storage.local.get([...keys,"lastGroupImportSnapshot"]);
 const snapshot=stored.lastGroupImportSnapshot;
 if(!snapshot||!Number.isSafeInteger(snapshot.at)||!snapshot.data||typeof snapshot.data!=="object"||Array.isArray(snapshot.data))
  throw Error("LAST_GROUP_IMPORT_SNAPSHOT_UNAVAILABLE");
 const current={};for(const key of keys)if(Object.prototype.hasOwnProperty.call(stored,key))current[key]=stored[key];
 const defaults={keywordGroups:[],keywordBuiltinGroups:{},customEngines:[],
  enabled:{keyword:[],reverse:[]},reverseEngineOrder:[],reverseBrandOrder:["google","bing","yandex","pinterest"],preferredReverseEngines:{google:"google-lens",bing:"bing-visual",yandex:"yandex-kz",pinterest:"pinterest-lens"},hiddenEngineKeys:[]};
 const data={...defaults,...snapshot.data};
 // preferredReverseEngines is a compatibility mirror; historical snapshots may contain stale values.
 // Validate the authoritative configuration first, then derive the mirror from restored canonical order.
 delete data.preferredReverseEngines;
 const normalized=JingSouGroupTransfer.normalize({schema:JingSouGroupTransfer.SCHEMA,data},groupBuiltinIds());
 const next=Object.fromEntries(keys.filter(key=>Object.prototype.hasOwnProperty.call(normalized,key)).map(key=>[key,normalized[key]]));
 next.preferredReverseEngines=preferredReverseEnginesFor(next.reverseEngineOrder||[],next.reverseBrandOrder||["google","bing","yandex","pinterest"],[...ENGINE_CATALOG,...(next.customEngines||[])].filter(e=>e.category==="reverse"));
 await navigator.locks.request("jingsou-custom-engines",()=>JingSouGroupTransfer.commitLocalImport(chrome.storage.local,current,next,()=>true));
 return {next,backupAt:snapshot.at};
}
async function refreshGroupSettingsRecoveryControls(){
 const stored=await chrome.storage.local.get(["lastGroupImportSnapshot","customEngines"]);
 const snapshot=stored.lastGroupImportSnapshot;
 const validBackup=!!snapshot&&Number.isSafeInteger(snapshot.at)&&!!snapshot.data&&typeof snapshot.data==="object"&&!Array.isArray(snapshot.data);
 const restore=$("#restoreLastGroupImport");if(restore){restore.hidden=!validBackup;if(validBackup)restore.title="上次导入前快照："+new Date(snapshot.at).toLocaleString();}
 const raw=$("#exportRawGroupSettings");if(raw)raw.hidden=false;
}

function bindGroupSettingsTransfer(){
 $("#exportGroupSettings").addEventListener("click",async()=>{
  try{const filename=JingSouExportNames.filename("完整网站配置",chrome.runtime.getManifest().version);await exportGroupConfiguration(null,filename);groupStatus("网站配置已请求保存："+filename+"；不含学习上传证据或修订历史，迁移后须重新核验。请确认下载完成。");}
  catch(error){groupStatus("导出失败："+String(error.message||error));}
 });
 $("#exportRawGroupSettings")?.addEventListener("click",async()=>{
  try{const filename=await exportRawGroupStorageSnapshot();groupStatus("原始网站存储备份已下载："+filename+"；未修改任何现有数据。");}
  catch(error){groupStatus("原始备份失败："+String(error.message||error));}
 });
 $("#importRawGroupSettings")?.addEventListener("click",()=>$("#rawGroupSettingsFile")?.click());
 $("#rawGroupSettingsFile")?.addEventListener("change",async(event)=>{
  const file=event.target.files?.[0];event.target.value="";
  if(!file)return;
  pendingGroupSettings=null;pendingGroupSettingsMeta=null;$("#groupImportReview").hidden=true;
  if(!file.size||file.size>JingSouGroupTransfer.MAX_FILE_BYTES){groupStatus("原始备份必须为非空且小于 1MiB 的 JSON 文件");return;}
  try{
   const report=JSON.parse(await file.text());
   const incoming=JingSouGroupTransfer.normalizeRawStorageSnapshot(report,groupBuiltinIds());
   pendingGroupSettings=incoming;
   pendingGroupSettingsMeta={kind:"raw",createdAt:incoming.rawCreatedAt,skippedLearningEngines:incoming.skippedLearningEngines};
   $("#groupImportPreview").textContent="原始备份时间："+incoming.rawCreatedAt+"；包含 "+incoming.keywordGroups.length+
    " 个分组、"+Object.keys(incoming.keywordBuiltinGroups).length+" 个内置网站归属、"+incoming.customEngines.length+
    " 个可恢复自定义网站；其中 "+incoming.skippedLearningEngines+" 个含本地学习上传证据/复杂上传流程的网站将跳过，不覆盖当前学习证据。可选择合并或替换；提交前当前配置会先保存为回退快照。";
   $("#groupImportReview").hidden=false;
   groupStatus("原始备份已通过结构与网站字段校验，尚未修改任何设置。");
  }catch(error){groupStatus("原始备份无效："+String(error.message||error));}
 });
 $("#restoreLastGroupImport")?.addEventListener("click",async()=>{
  if(!confirm("将恢复最近一次导入前的网站、分组及勾选配置，并把当前状态另存为新的回退快照。确认继续？"))return;
  const button=$("#restoreLastGroupImport");if(button)button.disabled=true;
  try{
   const {next,backupAt}=await restoreLastGroupImportSnapshot();
   customEngines=customEngineDisplayRows(next.customEngines);customEngineStorageHealthy=true;
   keywordGroups=next.keywordGroups;keywordBuiltinGroups=next.keywordBuiltinGroups;
   reverseEngineOrder=next.reverseEngineOrder||[];
  reverseBrandOrder=next.reverseBrandOrder||["google","bing","yandex","pinterest"];
  preferredReverseEngines=preferredReverseEnginesFor(reverseEngineOrder,reverseBrandOrder,reverseCatalog());
  hiddenEngineKeys=jingsouNormalizeHiddenKeys(next.hiddenEngineKeys);
   render();setCustomEngineStorageWarning();
   groupStatus("已恢复导入前配置（"+new Date(backupAt).toLocaleString()+"）。恢复前状态已另存为新的回退快照。");
  }catch(error){groupStatus("恢复失败："+String(error.message||error));}
  finally{if(button)button.disabled=false;await refreshGroupSettingsRecoveryControls();}
 });
 void refreshGroupSettingsRecoveryControls();
 $("#importGroupSettings").addEventListener("click",()=>$("#groupSettingsFile").click());
 $("#groupSettingsFile").addEventListener("change",async(event)=>{
  const file=event.target.files?.[0];event.target.value="";
  if(!file)return;
  pendingGroupSettings=null;pendingGroupSettingsMeta=null;$("#groupImportReview").hidden=true;
  if(file.size>JingSouGroupTransfer.MAX_FILE_BYTES||!file.size){
   groupStatus("配置文件必须为非空且小于 1MiB 的 JSON 文件");return;
  }
  try{
   const parsed=JSON.parse(await file.text());
   pendingGroupSettings=JingSouGroupTransfer.normalize(parsed,groupBuiltinIds());
   pendingGroupSettingsMeta={kind:"portable"};
   $("#groupImportPreview").textContent="待导入："+pendingGroupSettings.keywordGroups.length+
     " 个分组、"+Object.keys(pendingGroupSettings.keywordBuiltinGroups).length+
     " 个内置网站归属、"+pendingGroupSettings.customEngines.length+
     " 个自定义搜索网站（含以图搜图 "+pendingGroupSettings.customEngines.filter(e=>e.category==="reverse").length+
     " 个）、以图搜图排序 "+(pendingGroupSettings.includesReverse?"包含":"旧版备份不包含")+"；隐藏状态："+(Array.isArray(pendingGroupSettings.hiddenEngineKeys)?pendingGroupSettings.hiddenEngineKeys.length+" 项（合并取并集，替换按备份）":"旧备份未包含，保留当前设置")+"；可选择合并或替换。本地学习上传证据不会随配置迁移，也不会被导入覆盖；更换入口或删除原规则请到学习台。";
   $("#groupImportReview").hidden=false;
   groupStatus("文件已校验，尚未修改任何设置。");
  }catch(error){groupStatus("配置无效："+String(error.message||error));}
 });
 $("#cancelGroupSettings").addEventListener("click",()=>{
  pendingGroupSettings=null;pendingGroupSettingsMeta=null;$("#groupImportReview").hidden=true;groupStatus("已取消导入。");
 });
 for(const [button,replace] of [["mergeGroupSettings",false],["replaceGroupSettings",true]]){
  $("#"+button).addEventListener("click",async()=>{
   if(!pendingGroupSettings)return;
   const approvedImport=pendingGroupSettings;
   const meta=pendingGroupSettingsMeta||{kind:"portable"};
   const confirmation=meta.kind==="raw"?
    (replace?"将按原始备份替换网站、分组及可恢复的勾选配置；本地学习证据不会被导入，当前状态会先保存为回退快照。确认继续？":"将合并原始备份中的网站与分组，保留当前未冲突配置及本地学习证据；当前状态会先保存为回退快照。确认继续？"):
    (replace?(pendingGroupSettings.includesReverse?"将替换现有网站、分组及勾选排序，确认继续？":"将替换关键词配置，保留现有反向搜图配置；确认继续？"):
     "将合并分组配置；相同自定义网站 ID 将用导入版本更新，确认继续？");
   if(!confirm(confirmation))return;
   $("#mergeGroupSettings").disabled=true;$("#replaceGroupSettings").disabled=true;
   try{
    const keys=["keywordGroups","keywordBuiltinGroups","customEngines","enabled","reverseEngineOrder","reverseBrandOrder","preferredReverseEngines","hiddenEngineKeys"];
    await navigator.locks.request("jingsou-custom-engines",async()=>{
     const current=await chrome.storage.local.get(keys);
     if(pendingGroupSettings!==approvedImport)throw Error("待导入文件已变化或取消，请重新确认");
     const mergeCurrent=meta.kind==="raw"?{
      keywordGroups:Array.isArray(current.keywordGroups)?current.keywordGroups.filter(x=>typeof x==="string"&&x.trim()&&x.length<=300&&!x.split("").some(c=>c.charCodeAt(0)<32||c.charCodeAt(0)===127)&&x!=="未分组"):[],
      keywordBuiltinGroups:current.keywordBuiltinGroups&&typeof current.keywordBuiltinGroups==="object"&&!Array.isArray(current.keywordBuiltinGroups)?current.keywordBuiltinGroups:{},
      customEngines:isValidCustomEngineStorage(current.customEngines)?current.customEngines:[],
      enabled:JingSouResourceCategoryMigration.normalizeSettings({enabled:{
       keyword:Array.isArray(current.enabled?.keyword)?current.enabled.keyword.filter(x=>typeof x==="string"):[],
       design:Array.isArray(current.enabled?.design)?current.enabled.design.filter(x=>typeof x==="string"):[],
       reverse:Array.isArray(current.enabled?.reverse)?current.enabled.reverse.filter(x=>typeof x==="string"):[]
      }}).enabled,
      reverseEngineOrder:Array.isArray(current.reverseEngineOrder)?current.reverseEngineOrder.filter(x=>typeof x==="string"):[],
      reverseBrandOrder:Array.isArray(current.reverseBrandOrder)?current.reverseBrandOrder:["google","bing","yandex","pinterest"],
      preferredReverseEngines:current.preferredReverseEngines&&typeof current.preferredReverseEngines==="object"?current.preferredReverseEngines:{google:"google-lens",bing:"bing-visual",yandex:"yandex-kz",pinterest:"pinterest-lens"},
      hiddenEngineKeys:Array.isArray(current.hiddenEngineKeys)?current.hiddenEngineKeys.filter(x=>typeof x==="string"):[]
     }:current;
     const next=JingSouGroupTransfer.mergeSettings(mergeCurrent,approvedImport,{replace,reverseBuiltinIds:ENGINE_CATALOG.filter(e=>e.category==="reverse").map(e=>e.id),preserveBuiltinIds:builtinManagementCatalog().filter(e=>e.registryStatus==="pending-review").map(e=>e.id)});
     if(next.reverseEngineOrder)next.preferredReverseEngines=preferredReverseEnginesFor(next.reverseEngineOrder,next.reverseBrandOrder||["google","bing","yandex","pinterest"],[...ENGINE_CATALOG,...(next.customEngines||[])].filter(e=>e.category==="reverse"));
     await JingSouGroupTransfer.commitLocalImport(chrome.storage.local,current,next,()=>pendingGroupSettings===approvedImport);
     customEngines=next.customEngines;keywordGroups=next.keywordGroups;
     keywordBuiltinGroups=next.keywordBuiltinGroups;
     if(approvedImport.includesReverse){
      reverseEngineOrder=next.reverseEngineOrder||[];
      reverseBrandOrder=next.reverseBrandOrder||["google","bing","yandex","pinterest"];
      preferredReverseEngines=preferredReverseEnginesFor(reverseEngineOrder,reverseBrandOrder,reverseCatalog());
     }
     hiddenEngineKeys=jingsouNormalizeHiddenKeys(next.hiddenEngineKeys??hiddenEngineKeys);
    });
    if(pendingGroupSettings===approvedImport){pendingGroupSettings=null;pendingGroupSettingsMeta=null;$("#groupImportReview").hidden=true;}render();
    if(meta.kind==="raw")customEngineStorageHealthy=true;
    groupStatus(meta.kind==="raw"?"原始备份配置已"+(replace?"替换":"合并")+"恢复；当前恢复前状态已保存为本地回退快照。"+(meta.skippedLearningEngines?"另跳过 "+meta.skippedLearningEngines+" 个学习证据网站，未覆盖本地学习规则。":""):"导入已保存。最近一次配置已在本地静默保留；无需下载备份。");
   }catch(error){groupStatus("未完成导入："+String(error.message||error));}
   finally{$("#mergeGroupSettings").disabled=false;$("#replaceGroupSettings").disabled=false;}
  });
 }
}


init();
async function renderGlobalSearchEnginePriorities(){
 const host=$("#globalSearchEnginePriorities");if(!host)return;
 const saved=await chrome.storage.local.get("searchEnginePriorities");
 const priorities=saved.searchEnginePriorities&&typeof saved.searchEnginePriorities==="object"?saved.searchEnginePriorities:{};
 const engines=[...(Array.isArray(ENGINE_CATALOG)?ENGINE_CATALOG:[]),...(Array.isArray(customEngines)?customEngines:[])];
 const seen=new Set();host.replaceChildren();
 for(const engine of engines){
  if(!engine?.id||seen.has(engine.id))continue;seen.add(engine.id);
  const row=document.createElement("div");row.className="global-manager-priority-row";row.dataset.search=(String(engine.name||"")+" "+engine.id).toLowerCase();
  const info=document.createElement("div");info.className="global-manager-priority-info";
  const name=document.createElement("b");name.textContent=engine.name||engine.id;
  const id=document.createElement("small");id.textContent=engine.id;info.append(name,id);
  const input=document.createElement("input");input.type="number";input.min="-100";input.max="100";input.step="1";input.value=String(Number(priorities[engine.id])||0);input.setAttribute("aria-label",(engine.name||engine.id)+" 搜索优先级");
  const button=document.createElement("button");button.type="button";button.textContent="应用";
  button.addEventListener("click",async()=>{
   button.disabled=true;
   try{
    const result=await chrome.runtime.sendMessage({type:"controlGlobalSearchManager",action:"enginePriority",engineId:engine.id,priority:Number(input.value)});
    if(!result?.ok)throw Error(result?.error||"优先级保存失败");
    button.textContent="已应用";setTimeout(()=>{button.textContent="应用";button.disabled=false;},900);
   }catch(error){button.textContent="失败";button.title=String(error?.message||error);button.disabled=false;}
  });
  row.append(info,input,button);host.append(row);
 }
 const filter=$("#globalSearchEnginePriorityFilter");
 if(filter)filter.oninput=()=>{const value=filter.value.trim().toLowerCase();for(const row of host.children)row.hidden=!!value&&!row.dataset.search.includes(value);};
}
async function refreshGlobalSearchManagerUI(){
 const summary=$("#globalSearchManagerSummary"),host=$("#globalSearchManagerTasks");if(!summary||!host)return;
 try{
  const response=await chrome.runtime.sendMessage({type:"getGlobalSearchManagerSnapshot"});
  if(!response?.ok)throw Error(response?.error||"无法读取全局任务状态");
  const snap=response.snapshot||{},tasks=Array.isArray(snap.tasks)?snap.tasks:[],pending=Array.isArray(snap.pendingJobs)?snap.pendingJobs:[],active=Array.isArray(snap.activeJobs)?snap.activeJobs:[];
  summary.textContent="全局槽位 "+(snap.active||0)+"/"+(snap.maximum||0)+" · 等待 "+(snap.pending||0)+" · 关键词 "+(snap.activeByKind?.keyword||0)+"/"+(snap.kindLimits?.keyword||0)+" · 上传 "+(snap.activeByKind?.upload||0)+"/"+(snap.kindLimits?.upload||0)+" · 历史峰值 "+(snap.maxObservedConcurrency||0);
  const resource=$("#globalSearchManagerResourceSummary"),telemetry=snap.telemetry||{},signals=snap.resourceSignals||{};
  if(resource){
   const avgQueue=telemetry.started?Math.round((telemetry.queueWaitMsTotal||0)/telemetry.started):0,avgRun=telemetry.started?Math.round((telemetry.runMsTotal||0)/telemetry.started):0;
   const heap=signals.heapRatio===null||signals.heapRatio===undefined?"JS 堆内存不可用":"JS 堆 "+Math.round(signals.heapRatio*100)+"%";
   resource.textContent="排队均值 "+avgQueue+" ms · 执行均值 "+avgRun+" ms · 429 "+(telemetry.rateLimited||0)+" · 超时 "+(telemetry.timeouts||0)+" · 降载信号 "+(telemetry.resourcePressureEvents||0)+" · "+heap+" · 长任务 "+(signals.recentLongTaskCount||0)+"（CPU 利用率不可可靠读取）";
  }
  host.replaceChildren();
  const visible=tasks.slice(-16).reverse();
  if(!visible.length){const empty=document.createElement("p");empty.className="help";empty.textContent="当前没有搜索任务。";host.append(empty);}
  for(const task of visible){
   const row=document.createElement("div");row.className="global-manager-task";
   const info=document.createElement("div");info.className="global-manager-task-info";
   const title=document.createElement("b");title.textContent=task.taskId;
   const status=document.createElement("small");status.textContent=(task.cancelled?"取消中":task.finished?"已完成":task.paused?"已暂停":"运行中")+" · 活动 "+task.active+" · 等待 "+task.pending+" · 已完成 "+(task.completed||0)+"/"+task.total;
   info.append(title,status);
   const actions=document.createElement("div");actions.className="global-manager-task-actions";
   const sendControl=async(action,extra={})=>{
    const result=await chrome.runtime.sendMessage({type:"controlGlobalSearchManager",action,taskId:task.taskId,generation:task.generation,...extra});
    if(!result?.ok)throw Error(result?.error||"任务控制失败");
    await refreshGlobalSearchManagerUI();
   };
   const pause=document.createElement("button");pause.type="button";pause.textContent=task.paused?"继续":"暂停后续";pause.disabled=task.finished||task.cancelled;
   pause.addEventListener("click",()=>void sendControl(task.paused?"resume":"pause").catch(error=>{summary.textContent=String(error?.message||error);}));
   const cancel=document.createElement("button");cancel.type="button";cancel.textContent="取消任务";cancel.disabled=task.finished||task.cancelled;
   cancel.addEventListener("click",()=>void sendControl("cancel").catch(error=>{summary.textContent=String(error?.message||error);}));
   actions.append(pause,cancel);row.append(info,actions);host.append(row);
   const jobs=[...active.filter(x=>x.taskId===task.taskId),...pending.filter(x=>x.taskId===task.taskId)];
   for(const job of jobs){
    const item=document.createElement("div");item.className="global-manager-job";
    const label=document.createElement("span");label.textContent=(job.engineName||job.engineId)+" · "+(job.kind==="upload"?"图片上传":"关键词")+" · "+(active.includes(job)?"运行中":"等待中")+" · 优先级 "+job.priority;
    item.append(label);
    if(!active.includes(job)){
     const input=document.createElement("input");input.type="number";input.min="-100";input.max="100";input.step="1";input.value=String(job.priority);
     const priorityButton=document.createElement("button");priorityButton.type="button";priorityButton.textContent="优先级";
     priorityButton.addEventListener("click",()=>void sendControl("priority",{engineId:job.engineId,priority:Number(input.value)}).catch(error=>{summary.textContent=String(error?.message||error);}));
     const pauseEngine=document.createElement("button");pauseEngine.type="button";pauseEngine.textContent=job.paused?"继续引擎":"暂停引擎";
     pauseEngine.addEventListener("click",()=>void sendControl(job.paused?"resumeEngine":"pauseEngine",{engineId:job.engineId}).catch(error=>{summary.textContent=String(error?.message||error);}));
     const cancelEngine=document.createElement("button");cancelEngine.type="button";cancelEngine.textContent="取消引擎";
     cancelEngine.addEventListener("click",()=>void sendControl("cancelEngine",{engineId:job.engineId}).catch(error=>{summary.textContent=String(error?.message||error);}));
     item.append(input,priorityButton,pauseEngine,cancelEngine);
    }else{
     const cancelEngine=document.createElement("button");cancelEngine.type="button";cancelEngine.textContent="取消引擎";
     cancelEngine.addEventListener("click",()=>void sendControl("cancelEngine",{engineId:job.engineId}).catch(error=>{summary.textContent=String(error?.message||error);}));
     const pauseInfo=document.createElement("small");pauseInfo.textContent="活动引擎暂停需安全检查点适配；当前可取消，不能强制暂停。";
     item.append(pauseInfo,cancelEngine);
    }
    host.append(item);
   }
  }
 }catch(error){summary.textContent=String(error?.message||error);}
}
function bindGlobalSearchManagerUI(){
 $("#refreshGlobalSearchManager")?.addEventListener("click",()=>void refreshGlobalSearchManagerUI());
 void refreshGlobalSearchManagerUI();
 if(!window.__jingsouGlobalManagerRefresh)window.__jingsouGlobalManagerRefresh=setInterval(()=>void refreshGlobalSearchManagerUI(),3000);
 void renderGlobalSearchEnginePriorities();
}

async function init() {
  const data = await chrome.storage.local.get(["openInBackground", "searchMaxConcurrency", "keywordMaxConcurrency", "uploadMaxConcurrency", "trustedVisualUpload", "customEngines", "keywordGroups", "keywordBuiltinGroups", "reverseEngineOrder", "reverseBrandOrder", "preferredReverseEngines", "diagnosticLogs", "enabled", "hiddenEngineKeys", "reverseOrderLayout", "shortcutEnabled", "lazyPreview", "gatherDelay", "maxGatherPages", "downloadFormat", "downloadConcurrency", "downloadFolder", "downloadNameTemplate", "localRules", "cloudRulesUrl", "fluxDownPort"]);
  $("#openInBackground").checked = data.openInBackground !== false;
  const searchConcurrencyField=$("#searchMaxConcurrency");
  if(searchConcurrencyField)searchConcurrencyField.value=Math.min(6,Math.max(1,Math.floor(Number(data.searchMaxConcurrency)||4)));
  const keywordConcurrencyField=$("#keywordMaxConcurrency");
  if(keywordConcurrencyField)keywordConcurrencyField.value=Math.min(6,Math.max(1,Math.floor(Number(data.keywordMaxConcurrency)||3)));
  const uploadConcurrencyField=$("#uploadMaxConcurrency");
  if(uploadConcurrencyField)uploadConcurrencyField.value=Math.min(6,Math.max(1,Math.floor(Number(data.uploadMaxConcurrency)||1)));
  // New installs default to compatibility upload; an explicit false is respected.
  await refreshF4Settings();
  chrome.storage.onChanged.addListener((changes, area) => {
    if(area==="local"&&changes.hiddenEngineKeys){hiddenEngineKeys=jingsouNormalizeHiddenKeys(changes.hiddenEngineKeys.newValue);renderReverseOrder();renderSitePalette();renderBuiltinManager();}
    if (area === "local" && changes.keywordGroups) {
      keywordGroups = Array.isArray(changes.keywordGroups.newValue)?changes.keywordGroups.newValue:[];
      render();
    }
    if (area === "local" && changes.keywordBuiltinGroups) {
      keywordBuiltinGroups=changes.keywordBuiltinGroups.newValue&&
        typeof changes.keywordBuiltinGroups.newValue==="object"?
        changes.keywordBuiltinGroups.newValue:{};
      render();
    }
    if (area === "local" && changes.customEngines) {
      const raw=changes.customEngines.newValue;
      customEngineStorageHealthy=isValidCustomEngineStorage(raw);
      customEngines=customEngineDisplayRows(raw);
      render();setCustomEngineStorageWarning();void renderGlobalSearchEnginePriorities();
    }
    if(area==="local"&&changes.searchEnginePriorities)void renderGlobalSearchEnginePriorities();
    if(area==="local"&&changes.reverseOrderLayout){
      const nextLayout=JingSouReverseOrder.normalizeLayout(changes.reverseOrderLayout.newValue);
      if(nextLayout!==reverseOrderLayout&&reverseSortDrag)clearReverseSortDrag();
      reverseOrderLayout=nextLayout;applyReverseOrderLayout();
    }
    if(area==="local"&&(changes.reverseEngineOrder||changes.reverseBrandOrder||changes.preferredReverseEngines)){
      if(changes.reverseEngineOrder)reverseEngineOrder=Array.isArray(changes.reverseEngineOrder.newValue)?changes.reverseEngineOrder.newValue:[];
      if(changes.reverseBrandOrder)reverseBrandOrder=JingSouReverseBrand.normalize(changes.reverseBrandOrder.newValue);
      const derived=preferredReverseEnginesFor(effectiveReverseOrder(),reverseBrandOrder,reverseCatalog());
      preferredReverseEngines=derived;
      if(!samePreferredReverseEngines(changes.preferredReverseEngines?.newValue,derived))
       void chrome.storage.local.set({preferredReverseEngines:derived}).catch(()=>{});
      renderReverseOrder();renderReverseBrandManager();
    }
    if(area==="local"&&changes.diagnosticLogs){engineHealth=summarizeReverseHealth(changes.diagnosticLogs.newValue);renderReverseBrandManager();}
    if(area==="local"&&changes.enabled){enabledReverseEngines=Array.isArray(changes.enabled.newValue?.reverse)?changes.enabled.newValue.reverse:[];renderReverseOrder();}
    if (area === "local" && changes.shortcutEnabled) {
      void refreshF4Settings();
    }
  });
  $("#lazyPreview").checked = data.lazyPreview !== false;
  $("#gatherDelay").value = data.gatherDelay ?? 500;
  $("#maxGatherPages").value = data.maxGatherPages ?? 30;
  $("#downloadFormat").value = data.downloadFormat || "original";
  $("#downloadConcurrency").value = Math.min(16, Math.max(1, Number(data.downloadConcurrency) || 8));
  $("#downloadFolder").value = data.downloadFolder || "镜搜图片";
  $("#downloadNameTemplate").value = data.downloadNameTemplate || "{index}-{engine}-{name}";
  $("#cloudRulesUrl").value = data.cloudRulesUrl || "";
  $("#fluxDownPort").value = data.fluxDownPort || 17800;
  customEngineStorageHealthy=isValidCustomEngineStorage(data.customEngines);
  customEngines=customEngineDisplayRows(data.customEngines);
  keywordGroups = Array.isArray(data.keywordGroups)?data.keywordGroups:[];
  keywordBuiltinGroups=data.keywordBuiltinGroups&&typeof data.keywordBuiltinGroups==="object"?
    data.keywordBuiltinGroups:{};
  reverseEngineOrder=Array.isArray(data.reverseEngineOrder)?data.reverseEngineOrder:[];
  reverseBrandOrder=JingSouReverseBrand.normalize(data.reverseBrandOrder);
  preferredReverseEngines=preferredReverseEnginesFor(reverseEngineOrder,reverseBrandOrder,reverseCatalog());
  if(!samePreferredReverseEngines(data.preferredReverseEngines,preferredReverseEngines))
   void chrome.storage.local.set({preferredReverseEngines}).catch(()=>{});
  engineHealth=summarizeReverseHealth(data.diagnosticLogs);
  enabledReverseEngines=Array.isArray(data.enabled?.reverse)?data.enabled.reverse:[];
  hiddenEngineKeys=jingsouNormalizeHiddenKeys(data.hiddenEngineKeys);
  reverseOrderLayout=JingSouReverseOrder.normalizeLayout(data.reverseOrderLayout);
  localRules = data.localRules || [];
  render(); renderRules(); bindSettings(); bindGroupSettingsTransfer();setCustomEngineStorageWarning();
  if (await chrome.permissions.contains({permissions: ["management"]}).catch(() => false)) {
    void refreshDownloadManagers();
  }
}

function bindSettings() {
  bindGlobalSearchManagerUI();
  bindBuiltinManager();
  $("#sitePaletteSearch").addEventListener("input",renderSitePalette);
  $("#clearSitePaletteSearch")?.addEventListener("click",()=>{
    $("#sitePaletteSearch").value="";
    $("#sitePaletteCategory").value="all";
    renderSitePalette();
    $("#sitePaletteStatus").textContent="筛选已清空，已恢复全部可选网站";
  });
  $("#sitePaletteCategory").addEventListener("change",renderSitePalette);
  $("#resetReverseOrder").addEventListener("click",async()=>{
    if(reverseSortBusy)return;
    reverseSortBusy=true;updateReverseSortSelection();
    try{
      const base=JingSouReverseOrder.normalize([],reverseCatalog());
      const grouped=JingSouReverseBrand.flatten(reverseCatalog(),base,reverseBrandOrder);
      await saveReverseOrder(grouped,"已恢复各品牌内部默认地区顺序，并保留品牌顺序");
    }
    finally{reverseSortBusy=false;updateReverseSortSelection();}
  });
  ["openInBackground", "lazyPreview"].forEach((id) => $("#" + id).addEventListener("change", (event) => saveSetting(id, event.target.checked)));
  const optionalSetting=(id,handler)=>{const field=$("#"+id);if(field)field.addEventListener("change",event=>handler(event.target));};
  optionalSetting("searchMaxConcurrency",field=>saveSetting("searchMaxConcurrency",Math.min(6,Math.max(1,Math.floor(Number(field.value)||4)))));
  optionalSetting("keywordMaxConcurrency",field=>saveSetting("keywordMaxConcurrency",Math.min(6,Math.max(1,Math.floor(Number(field.value)||3)))));
  optionalSetting("uploadMaxConcurrency",field=>saveSetting("uploadMaxConcurrency",Math.min(6,Math.max(1,Math.floor(Number(field.value)||1)))));
  $("#shortcutEnabled").addEventListener("change", configureF4Shortcut);
  $("#authorizeF4").addEventListener("click", authorizeF4Permission);
  ["gatherDelay", "maxGatherPages"].forEach((id) => $("#" + id).addEventListener("change", (event) => saveSetting(id, Number(event.target.value))));
  $("#downloadFormat").addEventListener("change", (event) => saveSetting("downloadFormat", event.target.value));
  $("#downloadConcurrency").addEventListener("change", (event) => saveSetting("downloadConcurrency", Math.min(16, Math.max(1, Number(event.target.value) || 8))));
  $("#downloadFolder").addEventListener("change", (event) => saveSetting("downloadFolder", event.target.value.trim() || "镜搜图片"));
  $("#downloadNameTemplate").addEventListener("change", (event) => saveSetting("downloadNameTemplate", event.target.value.trim() || "{index}-{engine}-{name}"));
}

const supportedDownloadManagers = [
  ["cpcifbdmkopohnnofedkjghjiclmhdah", "NeatDownloadManager"],
  ["meleenglfggcmcajknpeeeiobnpfmahc", "FluxDown"],
  ["ngpampappnmepgilojfohadhhmbhlaek", "IDM"]
];

async function refreshDownloadManagers() {
  const found = await Promise.all(supportedDownloadManagers.map(async ([id, name]) => {
    const item = await chrome.management.get(id).catch(() => null);
    return item ? name + (item.enabled ? "（已启用）" : "（已停用）") : "";
  }));
  $("#downloadManagerStatus").textContent = ["浏览器下载（可用）", ...found.filter(Boolean)].join(" · ") +
    "。接管由各扩展及其桌面程序决定。";
}

$("#detectDownloadManagers").addEventListener("click", async () => {
  try {
    await refreshDownloadManagers();
  } catch (error) {
    $("#downloadManagerStatus").textContent = "无法检测下载扩展：" + error.message;
  }
});

$("#fluxDownForm").addEventListener("submit", async event => {
  event.preventDefault();
  const status = $("#fluxDownStatus");
  const token = $("#fluxDownToken").value.trim().replace(/^api\s*[:：]\s*/i,"");
  if (!token) return;
  try {
    if (!await chrome.permissions.request({origins:["http://127.0.0.1/*"]})) {
      status.textContent = "未授权访问本机 FluxDown";
      return;
    }
    await chrome.storage.local.set({fluxDownToken:token,fluxDownPort:Number($("#fluxDownPort").value)});
    $("#fluxDownToken").value = "";
    status.textContent = "正在测试本机管理 API…";
    const response = await chrome.runtime.sendMessage({type:"testFluxDownConnection"});
    status.textContent = response?.ok ? "FluxDown 连接验证通过，可以批量下载。" : response?.error || "无法验证 FluxDown 连接";
  } catch {
    status.textContent = "保存连接失败";
  }
});

async function refreshF4Settings(){
  const saved=await chrome.storage.local.get(["shortcutEnabled","shortcutEnabledUserSet"]);
  const desired=saved.shortcutEnabledUserSet===true?saved.shortcutEnabled===true:true;
  const active=await JingSouF4.enabled().catch(()=>false);
  $("#shortcutEnabled").checked=desired;
  $("#authorizeF4").hidden=!desired||active;
  $("#f4PermissionStatus").textContent=active?
    "F4 已启用：浏览器权限与监听器均已验证":desired?
    "F4 默认启用；若浏览器未授予所有网站访问权，请在扩展权限中允许访问所有网站":
    "F4 已关闭";
}
async function authorizeF4Permission(){
  const button=$("#authorizeF4");button.disabled=true;
  try{
    await JingSouF4.setEnabled(true);
  }catch(error){
    showStatus("F4 授权未完成："+String(error.message||error));
  }finally{
    button.disabled=false;await refreshF4Settings();
  }
}

async function configureF4Shortcut(event) {
  const field = event.target;
  field.disabled = true;
  try {
    await JingSouF4.setEnabled(field.checked);
  } catch (error) {
    showStatus(`快捷键设置失败：${error.message}`);
  } finally {
    await refreshF4Settings();
    field.disabled = false;
  }
}
async function setSearchClipboardPreference(enabled){
 const out=$("#searchClipboardStatus"),on=$("#enableSearchClipboard"),off=$("#disableSearchClipboard");
 if(!out||!on||!off||on.disabled||off.disabled)return;
 on.disabled=off.disabled=true;
 try{
  if(enabled){
   if(!confirm('允许当前选中的内置识图网站读取剪贴板（包含文字等内容），并随选择变化同步？可随时撤销；不会授权其他网站。'))return;
   if(!await chrome.permissions.request({permissions:['contentSettings']}))throw Error('浏览器未授权；仍使用直接文件上传');
  }
  const result=await chrome.runtime.sendMessage({type:'setSearchClipboardOptIn',enabled});
  if(!result?.ok)throw Error(result?.error||'设置未确认');
  out.textContent=enabled?(result.available?'已设置 '+result.applied+' 个入口域名；原已允许 '+result.already+'，保留阻止 '+result.blocked+'。':'浏览器权限未确认。'):result.cleared?'已撤销镜搜设置的剪贴板规则；原浏览器规则保留。':'自动授权偏好已关闭；浏览器权限缺失，无法回读网站规则，请在浏览器网站设置核对。';
 }catch(e){out.textContent='设置未确认：'+String(e.message||e);}
 finally{on.disabled=off.disabled=false;}
}
$("#enableSearchClipboard")?.addEventListener('click',()=>setSearchClipboardPreference(true));
$("#disableSearchClipboard")?.addEventListener('click',()=>setSearchClipboardPreference(false));
async function refreshSearchClipboardPreferenceStatus(){
 const out=$("#searchClipboardStatus"),on=$("#enableSearchClipboard");
 if(!out||!on||on.disabled)return;
 try{
  const saved=await chrome.storage.local.get('searchClipboardOptIn'),allowed=await chrome.permissions.contains({permissions:['contentSettings']});
  if(on.disabled)return;
  out.textContent=saved.searchClipboardOptIn===true&&allowed?'自动授权偏好已开启；具体网站授权以浏览器实际规则为准。':'自动授权未开启；仍优先使用直接文件上传。';
 }catch{if(!on.disabled)out.textContent='权限状态未确认；仍可尝试直接文件上传。';}
}
if($("#searchClipboardStatus")){
 void refreshSearchClipboardPreferenceStatus();
 chrome.permissions?.onRemoved?.addListener(change=>{if(change?.permissions?.includes('contentSettings'))void refreshSearchClipboardPreferenceStatus();});
}
async function saveSetting(key, value) { await chrome.storage.local.set({ [key]: value }); showStatus("设置已保存"); }

function keywordTemplateKey(template) {
  if (!template?.includes("{query}")) throw Error("网址模板必须包含 {query}");
  let url;
  try { url = new URL(template.trim()); }
  catch { throw Error("网址模板必须是有效的 HTTPS 地址"); }
  if (url.protocol !== "https:" || url.username || url.password)
    throw Error("网址模板必须是有效的 HTTPS 地址");
  return url.href;
}

async function updateCustomEngines(update) {
  const stored=await chrome.storage.local.get("customEngines");
  if(!isValidCustomEngineStorage(stored.customEngines))throw customEngineStorageError();
  customEngines=await jingsouMutateCustomEngines(chrome.storage.local,navigator.locks,update);
  customEngineStorageHealthy=true;setCustomEngineStorageWarning();render();
}

async function addKeywordSites(entries, category) {
  const summary = {added: 0, skipped: []};
  await updateCustomEngines(saved => {
    const known = new Map();
    for (const engine of [...ENGINE_CATALOG, ...saved]) {
      if (engine.category === "reverse" || !engine.template) continue;
      try { known.set(keywordTemplateKey(engine.template), engine.name); }
      catch { /* A legacy invalid template should not block adding valid sites. */ }
    }
    const added = [];
    for (const {name, template: rawTemplate, line, groupPath, source, scope, scopeBlocked, method, originSource, pseLabels, pseScore, pseMode, scopeApproximate, includeSubdomains} of entries) {
      try {
        const template = JingSouBookmarks.executableSearchTemplate({source,template:rawTemplate,scope,scopeBlocked,method});
        const key = keywordTemplateKey(template);
        if(source==='google-site-fallback'&&template!==JingSouBookmarks.googleSiteTemplate(scope))throw Error('定向搜索范围已变化');
        if(source==='google-pse-filter')throw Error('先生成定向范围候选');
        if(source==='learned-form-get')JingSouBookmarks.formEntry(template,new URL(template).origin);
        if (saved.length + added.length >= 300) throw Error("自定义引擎达到300个备份兼容上限");
        if (known.has(key)) throw Error("网址已存在（" + known.get(key) + "）");
        const siteName = String(name || new URL(key).hostname).replace(/[\x00-\x1f\x7f]/g," ").trim().slice(0,120)||new URL(key).hostname;
        added.push({id: `custom-${crypto.randomUUID()}`, name: siteName, category, mode: "keyword", color: "#64748b", template, ...(groupPath ? {groupPath: String(groupPath).replace(/[\x00-\x1f\x7f]/g," ").trim().slice(0,300)} : {}), ...(source==='google-site-fallback'?{discovery:{source,scope:String(scope||'').slice(0,512),...(originSource?{originSource}:{}),...(Array.isArray(pseLabels)?{pseLabels:pseLabels.slice(0,12)}:{}),...(Number.isFinite(pseScore)?{pseScore}:{}),...(pseMode?{pseMode}:{}),...(scopeApproximate?{scopeApproximate:true}:{}),...(includeSubdomains?{includeSubdomains:true}:{})}}:['contextsearch-get','opensearch-get','learned-form-get'].includes(source)?{discovery:{source}}:{})});
        known.set(key, siteName);
      } catch (error) {
        summary.skipped.push((line ? `第 ${line} 行 ` : "") + error.message);
      }
    }
    summary.added = added.length;
    return added.length ? [...saved, ...added] : saved;
  });
  return summary;
}

async function submitKeywordSites(form, entries) {
  const button = form.querySelector("button");
  const status = $("#customKeywordStatus");
  button.disabled = true;
  try {
    const {added, skipped} = await addKeywordSites(entries, "keyword");
    status.textContent = [added ? `已添加 ${added} 个网站` : "", ...skipped].filter(Boolean).join("\n");
    if (!skipped.length) form.reset();
  } catch (error) {
    status.textContent = error.message || "无法保存网站";
  } finally {
    button.disabled = false;
  }
}

// Candidate-only inference. A browser tab is evidence of the observed URL,
// not of an upload workflow. No saved engine until the user explicitly confirms.
const templateCandidates={keyword:[],reverse:[]};
async function websiteTabs(single=false){
 const tabs=await chrome.tabs.query({currentWindow:true});
 const pages=tabs.filter(tab=>!tab.pendingUrl&&(!tab.status||tab.status==='complete')&&JingSouSiteTemplates.safeUrl(tab.url));
 if(!pages.length)throw Error("请先打开 HTTPS 搜索网站并实际执行一次搜索");
 // Settings is typically the active tab: select the most recently visited
 // real website instead of treating chrome-extension://options as a website.
 pages.sort((a,b)=>(b.lastAccessed||0)-(a.lastAccessed||0));
 return single?pages.slice(0,1):pages.slice(0,30);
}
function drawTemplateCandidates(kind){
 const rows=templateCandidates[kind],prefix=kind==="keyword"?"keyword":"reverse";
 const host=$("#"+prefix+"TemplateCandidates");host.replaceChildren();
 for(const [index,candidate] of rows.entries()){
  const line=document.createElement("div");line.className="template-candidate";
  const check=document.createElement("input");check.type="checkbox";check.className="template-candidate-pick";
  check.dataset.index=String(index);
  check.checked=candidate.status==="ready";
  check.disabled=candidate.status!=="ready";
  const text=document.createElement("div");text.className="template-candidate-details";
  const name=document.createElement("input");name.type="text";name.maxLength=100;
  name.value=candidate.name||"未命名网站";name.setAttribute("aria-label","候选网站名称");
  name.addEventListener("input",()=>candidate.name=name.value.trim());
  const path=document.createElement("code");path.textContent=candidate.template||candidate.home||candidate.source||"";
  const message=document.createElement("small");
  message.textContent=candidate.status==="ready"?
    "已识别实际 "+(kind==="keyword"?"关键词":"图片网址")+"参数："+candidate.observedKey+"，请复核后勾选保存":
    candidate.reason;
  text.append(name,path,message);
  if(kind==="reverse"&&candidate.status!=="ready"){
    const manual=document.createElement("button");manual.type="button";manual.textContent="填入上传网站表单";
    manual.addEventListener("click",()=>{
      $("#reverseName").value=candidate.name||"";
      $("#reverseMode").value="assist";
      $("#reverseAddress").value=candidate.home||"";
      updateReverseFields();
      showStatus("已填入候选上传页。请手动核对站点上传入口、选择器和权限后再保存");
    });text.append(manual);
  }
  line.append(check,text);host.append(line);
 }
 const valid=rows.filter(c=>c.status==="ready").length;
 $("#save"+(kind==="keyword"?"Keyword":"Reverse")+"Candidates").disabled=!valid;
 $("#"+prefix+"TemplateStatus").textContent=
  "识别 "+rows.length+" 个网站；可核对模板 "+valid+" 个，待人工确认 "+(rows.length-valid)+" 个。没有自动保存。";
}
async function inferOpenedWebsites(kind,single){
 const prefix=kind==="keyword"?"keyword":"reverse";
 const button=$("#infer"+(kind==="keyword"?"Keyword":"Reverse")+(single?"Current":"Tabs"));
 button.disabled=true;
 try{
  const tabs=await websiteTabs(single);
  templateCandidates[kind]=JingSouSiteTemplates.collect(tabs,kind,30);
  drawTemplateCandidates(kind);
 }catch(error){
  $("#"+prefix+"TemplateStatus").textContent=String(error.message||error);
 }finally{button.disabled=false;}
}
async function saveInferredSites(kind){
 const key=kind==="keyword"?"Keyword":"Reverse";
 const selected=[...document.querySelectorAll("#"+(kind==="keyword"?"keyword":"reverse")+"TemplateCandidates .template-candidate-pick:checked")];
 const entries=selected.map(input=>templateCandidates[kind][Number(input.dataset.index)]).filter(Boolean);
 if(!entries.length)return showStatus("请先勾选有效的搜索网址模板");
 const button=$("#save"+key+"Candidates");button.disabled=true;
 try{
  if(kind==="keyword"){
    const result=await addKeywordSites(entries.map(x=>({name:x.name,template:x.template})), "keyword");
    $("#keywordTemplateStatus").textContent="已保存 "+result.added+" 个关键词网站；跳过 "+result.skipped.length+" 个。"+result.skipped.slice(0,3).join("；");
  }else{
    const valid=entries.filter(x=>x.status==="ready"&&x.mode==="url"&&x.template?.includes("{imageUrl}"));
    const origins=[...new Set(valid.map(x=>new URL(x.template).origin+"/*"))];
    if(!valid.length)throw Error("没有可保存的图片 URL 模板");
    // Permission request must occur directly in this user click handler.
    if(origins.length&&!await chrome.permissions.request({origins}))
      throw Error("未授予所选图片搜索网站权限，未保存任何模板");
    let added=0,skipped=0;
    await updateCustomEngines(saved=>{
      const known=new Set([...ENGINE_CATALOG,...saved].filter(x=>x.category==="reverse").map(x=>x.template||x.home));
      const append=[];
      for(const entry of valid){
        try{
          const definition=customReverseDefinition("url",entry.template,"","");
          const identifier=definition.template||definition.home;
          if(known.has(identifier)){skipped++;continue;}
          known.add(identifier);
          append.push({id:"custom-"+crypto.randomUUID(),name:String(entry.name||new URL(entry.template).hostname).slice(0,100),
            category:"reverse",...definition});
        }catch{skipped++;}
      }
      added=append.length;
      return append.length?[...saved,...append]:saved;
    });
    $("#reverseTemplateStatus").textContent="已保存 "+added+" 个图片网址搜索网站，跳过 "+skipped+" 个；上传型候选均未自动保存";
  }
 }catch(error){$("#"+(kind==="keyword"?"keyword":"reverse")+"TemplateStatus").textContent=String(error.message||error);}
 finally{button.disabled=false;}
}
for(const kind of ["keyword","reverse"]){
 const prefix=kind==="keyword"?"Keyword":"Reverse";
 $("#infer"+prefix+"Current").addEventListener("click",()=>inferOpenedWebsites(kind,true));
 $("#infer"+prefix+"Tabs").addEventListener("click",()=>inferOpenedWebsites(kind,false));
 $("#save"+prefix+"Candidates").addEventListener("click",()=>saveInferredSites(kind));
}

$("#customForm").addEventListener("submit", event => {
  event.preventDefault();
  void submitKeywordSites(event.currentTarget, [{
    name: $("#customName").value.trim(), template: $("#customTemplate").value.trim()
  }]);
});

$("#customBatchForm").addEventListener("submit", event => {
  event.preventDefault();
  const entries = $("#customBatchTemplates").value.split(/\r?\n/).flatMap((raw, index) => {
    if (!raw.trim()) return [];
    const separator = raw.indexOf("\t");
    const name = separator < 0 ? "" : raw.slice(0, separator).trim();
    const template = (separator < 0 ? raw : raw.slice(separator + 1)).trim();
    return [{name, template, line: index + 1}];
  });
  if (!entries.length) {
    $("#customKeywordStatus").textContent = "请至少填写一个网址模板";
    return;
  }
  void submitKeywordSites(event.currentTarget, entries);
});

function renderBookmarkPreview(){
  const host=$("#bookmarkPreview");host.replaceChildren();
  const entries=pendingBookmarkEntries;
  const status=$("#bookmarkStatus");
  const inferred=entries.filter(x=>x.template).length;
  for(const entry of entries)if(entry.selected===undefined)entry.selected=Boolean(entry.template);
  status.textContent=entries.length ? `已读取 ${entries.length} 条外部网站/搜索入口候选，其中 ${inferred} 条带有效搜索模板；普通首页可在资源工作台作为网站资源导入。请检查来源、搜索范围与模板后再保存。已识别的普通书签模板默认勾选；第三方配置与 Google 定向候选默认不勾选。` : "未读取到可导入的网站。";
  const groups=new Map();
  for(const entry of entries){
    const name=entry.groupPath||"未分组";
    if(!groups.has(name))groups.set(name,[]);
    groups.get(name).push(entry);
  }
  for(const [name,sites] of groups){
    const details=document.createElement("details");details.open=groups.size<=5;
    details.className="bookmark-folder";
    const heading=document.createElement("summary");heading.textContent=name+"（"+sites.length+"）";
    details.append(heading);
    const choose=document.createElement("input");choose.type="checkbox";const syncGroup=()=>{const eligible=sites.filter(x=>x.template&&!x.scopeBlocked);choose.checked=eligible.length>0&&eligible.every(x=>x.selected);choose.indeterminate=!choose.checked&&eligible.some(x=>x.selected);choose.disabled=!eligible.length;};syncGroup();choose.setAttribute("aria-label","选择此分组中的搜索候选");choose.onchange=()=>{for(const entry of sites)entry.selected=choose.checked&&Boolean(entry.template)&&!entry.scopeBlocked;for(const [i,check] of Array.from(details.querySelectorAll(".bookmark-row input[type=checkbox]")).entries())check.checked=sites[i].selected;syncGroup();};heading.prepend(choose);
    let shown=0;const more=document.createElement('button');more.type='button';
    function showMore(){
    const end=Math.min(shown+100,sites.length);
    for(const entry of sites.slice(shown,end)){
      const row=document.createElement("div");row.className="bookmark-row";
      const check=document.createElement("input");check.type="checkbox";check.checked=Boolean(entry.selected);
      const pseDetail=entry.source==="google-pse-filter"?" · FILTER 权重 "+(Number.isFinite(entry.pseScore)?entry.pseScore:"未知")+" · 标签 "+(Array.isArray(entry.pseLabels)?entry.pseLabels.join("、"):"未提供"):"";
      const label=document.createElement("label");label.textContent=entry.name+" · "+entry.url+(entry.source==="google-site-fallback"?" · Google 定向候选":entry.source==="contextsearch-get"?" · ContextSearch GET 候选":entry.source==="contextsearch-post-preview"?" · POST 仅预览（"+entry.parameterNames.join(", ")+"）":entry.source==="opensearch-get"?" · OpenSearch GET 候选":entry.source==="learned-form-get"?" · 网页学习器 GET 候选":entry.source==="google-pse-filter"?" · Google PSE FILTER 候选"+pseDetail+(entry.scopeBlocked?" · 排除或未知范围规则，仅预览":entry.scopeApproximate?" · 子域范围近似":""):"");
      const template=document.createElement("input");template.type="text";template.value=entry.template||"";if(entry.scopeBlocked||entry.source==="google-pse-filter") {template.disabled=true;check.disabled=true;entry.selected=false;}else if(["google-site-fallback","learned-form-get"].includes(entry.source))template.disabled=true;
      template.placeholder="需填写 HTTPS 搜索网址，含 {query}";
      template.setAttribute("aria-label",entry.name+" 的搜索网址模板");
      check.addEventListener("change",()=>{entry.selected=check.checked;syncGroup();});
      template.addEventListener("input",()=>{entry.template=template.value.trim();try{entry.template=JingSouBookmarks.normalizeSearchTemplate(entry.template);keywordTemplateKey(entry.template);entry.selected=true;check.checked=true;}catch{entry.selected=false;check.checked=false;}syncGroup();});
      row.append(check,label,template);details.insertBefore(row,more);
    }
    shown=end;more.hidden=shown===sites.length;more.textContent=`继续显示（${shown}/${sites.length}）`;
    }
    more.addEventListener('click',showMore);details.append(more);details.addEventListener('toggle',()=>{if(details.open&&!shown)showMore();});if(details.open)showMore();
    host.append(details);
  }
  $("#saveBookmarkSites").disabled=!entries.length;
}
let bookmarkReadEpoch=0;
async function previewExternalBookmarks(read,label){
 const epoch=++bookmarkReadEpoch;pendingBookmarkEntries=[];$("#saveBookmarkSites").disabled=true;$("#bookmarkPreview").replaceChildren();$("#bookmarkStatus").textContent="正在读取 "+label+"…";
 try{const result=await read();if(epoch!==bookmarkReadEpoch)return;pendingBookmarkEntries=result.entries;renderBookmarkPreview();const pseStats=Number.isInteger(result.boosted)||Number.isInteger(result.demoted)||Number.isInteger(result.excluded)?" PSE 统计：FILTER "+result.entries.filter(x=>x.source==="google-pse-filter").length+" · BOOST "+(result.boosted||0)+" · DEMOTE "+(result.demoted||0)+" · ELIMINATE "+(result.excluded||0)+" · 未解析 "+(result.unresolved||0)+"。权重为源文件注释值，不等于 Google 实际排名。":"";$("#bookmarkStatus").textContent=label+"："+result.entries.length+" 条候选；跳过 "+(result.skipped||0)+" 条。请检查模板并勾选。"+pseStats+(result.note?" "+result.note:"");}catch(error){if(epoch===bookmarkReadEpoch)$("#bookmarkStatus").textContent="未导入："+error.message;}
}
$("#bookmarkBrowser")?.addEventListener("click",()=>previewExternalBookmarks(async()=>{if(!await chrome.permissions.request({permissions:['bookmarks']}))throw Error('未授权读取浏览器书签');return {entries:JingSouBookmarks.flattenTree(JingSouBookmarks.browserTree(await chrome.bookmarks.getTree()))};},'浏览器书签'));
$("#bookmarkContextJson")?.addEventListener("change",event=>{const f=event.target.files?.[0];event.target.value='';if(!f)return;return previewExternalBookmarks(async()=>{if(f.size>JingSouBookmarks.MAX_BYTES)throw Error('文件超过64 MiB');return JingSouBookmarks.contextSearchEntries(JSON.parse(await f.text()));},'ContextSearch 配置');});
$("#bookmarkOpenSearchXml")?.addEventListener("change",event=>{const f=event.target.files?.[0];event.target.value='';if(!f)return;return previewExternalBookmarks(async()=>{if(f.size>1024*1024)throw Error('OpenSearch XML 超过1 MiB');return JingSouBookmarks.openSearchEntries(await JingSouBookmarks.readFile(f));},'OpenSearch XML');});
$("#bookmarkPseXml")?.addEventListener("change",event=>{const files=Array.from(event.target.files||[]);event.target.value='';if(!files.length)return;return previewExternalBookmarks(async()=>{const parsed=[];for(const f of files){if(f.size>JingSouBookmarks.MAX_BYTES)throw Error('单个 PSE XML 文件超过64 MiB');parsed.push({name:f.name,text:await JingSouBookmarks.readFile(f)});}return JingSouBookmarks.googlePseEntries(parsed);},'Google PSE XML（annotations/context）');});
$("#bookmarkScopedGoogle")?.addEventListener("click",()=>{const seen=new Set(pendingBookmarkEntries.map(e=>e.template).filter(Boolean)),candidates=[];let truncated=false;for(const e of pendingBookmarkEntries){if(e.template||e.scopeBlocked||e.source==='google-pse-boost')continue;const scopes=e.source==='google-pse-filter'?[{scope:e.scope,template:JingSouBookmarks.googleSiteTemplate(e.scope)}]:JingSouBookmarks.scopedGoogleCandidates(e.url);for(const c of scopes){if(!c.template||seen.has(c.template))continue;seen.add(c.template);candidates.push({...e,name:(e.source==='google-pse-filter'?'Google PSE · ':'Google 定向 · ')+c.scope,template:c.template,groupPath:[e.groupPath,'Google 定向候选'].filter(Boolean).join(' / '),selected:false,source:'google-site-fallback',originSource:e.source||'bookmark',scope:c.scope});if(candidates.length>=5000){truncated=true;break;}}if(truncated)break;}pendingBookmarkEntries.push(...candidates);renderBookmarkPreview();$("#bookmarkStatus").textContent='生成 '+candidates.length+' 条 Google 定向图片候选（书签支持域名/子路径；PSE FILTER 仅转换无排除或未知标签的近似范围，默认不勾选）'+(truncated?'；达到5000条候选上限，剩余未生成':'')+'；依赖 Google 索引，不代表站点原生能力。';});
async function generateCurrentTabGoogleCandidates(single){
 const epoch=++bookmarkReadEpoch,label=single?'最近访问的网站':'已打开网站';
 $('#bookmarkStatus').textContent='正在读取 '+label+' 的标签页 URL/标题（不读取网页内容）…';
 try{
  const tabs=await websiteTabs(single);
  const result=JingSouBookmarks.collectGoogleSiteScopes(tabs,{maxTabs:single?1:30,maxCandidates:500});
  if(epoch!==bookmarkReadEpoch)return;
  if(!result.entries.length)throw Error('没有发现可用的普通 HTTPS 网站标签页；内部页面、文件页和不安全网址不会生成候选');
  const known=new Set(pendingBookmarkEntries.map(e=>e.template).filter(Boolean));
  const fresh=result.entries.filter(entry=>!known.has(entry.template));
  pendingBookmarkEntries.push(...fresh);
  renderBookmarkPreview();
  $('#bookmarkStatus').textContent='读取 '+result.processedTabs+' 个标签页，新增 '+fresh.length+' 条 Google 定向候选，重复 '+(result.entries.length-fresh.length)+' 条，跳过 '+result.skipped+' 个不支持的网址。'+(result.truncated?'已达到候选上限，剩余未生成。':'')+' '+result.note;
 }catch(error){if(epoch===bookmarkReadEpoch)$('#bookmarkStatus').textContent='当前网站候选生成失败：'+String(error.message||error);}
}
$("#bookmarkCurrentSiteGoogle")?.addEventListener('click',()=>generateCurrentTabGoogleCandidates(true));
$("#bookmarkCurrentTabsGoogle")?.addEventListener('click',()=>generateCurrentTabGoogleCandidates(false));
$("#bookmarkFile").addEventListener("change",async event=>{
  const file=event.target.files?.[0];event.target.value="";
  if(!file)return;
  const epoch=++bookmarkReadEpoch;pendingBookmarkEntries=[];
  $("#saveBookmarkSites").disabled=true;$("#bookmarkPreview").replaceChildren();
  $("#bookmarkStatus").textContent="正在读取书签…";
  try{
    const html=await JingSouBookmarks.readFile(file);
    if(epoch!==bookmarkReadEpoch)return;
    pendingBookmarkEntries=JingSouBookmarks.parse(html);
    renderBookmarkPreview();
  }catch(error){
    if(epoch!==bookmarkReadEpoch)return;
    $("#bookmarkPreview").replaceChildren();
    $("#bookmarkStatus").textContent="解析失败（"+String(file.name||"HTML")+"）："+String(error.message||error);
    $("#saveBookmarkSites").disabled=true;
  }
});
$("#saveBookmarkSites").addEventListener("click",async event=>{
  const button=event.currentTarget;
  button.disabled=true;
  try{
    const entries=pendingBookmarkEntries.filter(e=>e.selected);
    if(!entries.length){$("#bookmarkStatus").textContent="没有选中网站";return;}
    const valid=[],errors=[];
    for(const entry of entries){
      try{
        const template=JingSouBookmarks.executableSearchTemplate(entry);keywordTemplateKey(template);
        valid.push({name:entry.name,template,groupPath:entry.groupPath,source:entry.source,scope:entry.scope,originSource:entry.originSource,pseLabels:entry.pseLabels,pseScore:entry.pseScore,pseMode:entry.pseMode,scopeApproximate:entry.scopeApproximate,includeSubdomains:entry.includeSubdomains});
      }catch(error){errors.push(entry.name+"："+error.message);}
    }
    if(!valid.length){$("#bookmarkStatus").textContent="没有有效搜索模板。普通书签请在主面板 → 全球视觉资源工作台 → 资源库追加导入。"+errors.slice(0,3).join("；");return;}
    const result=await addKeywordSites(valid,"keyword");
    $("#bookmarkStatus").textContent=`已保存 ${result.added} 个，去重/跳过 ${result.skipped.length} 个，模板无效 ${errors.length} 个。`+
      (errors.length?" "+errors.slice(0,3).join("；"):"");
  }catch(error){$("#bookmarkStatus").textContent="保存失败："+String(error.message||error);}
  finally{button.disabled=false;}
});

// Consume an explicitly addressed, expiring session candidate into the existing
// import preview. Only the ordinary save button writes the shared registry.
async function receiveFormHandoff(formHandoffToken){return previewExternalBookmarks(async()=>{
 const B=JingSouBookmarks,key=B.FORM_HANDOFF_KEY;if(!chrome.storage.session||!navigator.locks?.request)throw Error('临时交接不可用');
 return navigator.locks.request(key,async()=>{const raw=(await chrome.storage.session.get(key))[key],entry=B.formHandoff(raw,formHandoffToken);await chrome.storage.session.remove(key);if((await chrome.storage.session.get(key))[key]!==undefined)throw Error('临时交接清除未确认');return {entries:[entry]};});
},'网页学习器候选');}
const formHandoffToken=new URLSearchParams(location.search).get('formHandoff');
if(formHandoffToken)void receiveFormHandoff(formHandoffToken);
$("#reverseMode").addEventListener("change", updateReverseFields);
function updateReverseFields() {
  const upload = $("#reverseMode").value === "assist";
  $("#reverseExampleField").hidden = upload;
  $("#reverseSelectorField").hidden = !upload;
  $("#reverseAddress").placeholder = upload ? "https://example.com/upload" : "https://example.com/search?image={imageUrl}";
}
$("#customReverseForm").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector("button");
  button.disabled = true;
  try {
    const name = $("#reverseName").value.trim();
    if (!name) throw Error("请输入网站名称");
    const mode = $("#reverseMode").value;
    const selector = $("#reverseSelector").value.trim();
    if (mode === "assist" && selector) document.querySelector(selector);
    const definition = customReverseDefinition(mode, $("#reverseAddress").value.trim(), $("#reverseExample").value.trim(), selector);
    const origin = new URL(definition.home || definition.template).origin;
    if (!await chrome.permissions.request({ origins: [origin + "/*"] })) throw Error("未授权访问该搜图网站");
    const engine = { id: `custom-${crypto.randomUUID()}`, name, category: "reverse", ...definition };
    await updateCustomEngines(saved => [...saved, engine]);
    form.reset();
    updateReverseFields();
    render();
    showStatus("以图搜图网站已添加，请在搜图面板勾选后使用");
  } catch (error) {
    showStatus(error.message || "无法添加搜图网站");
  } finally {
    button.disabled = false;
  }
});

$("#ruleForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  localRules.push(normalizeRule({ name: $("#ruleName").value.trim(), match: $("#ruleMatch").value.trim(), imageSelector: $("#ruleImageSelector").value.trim(), imageAttribute: $("#ruleImageAttribute").value.trim() || "src", nextSelector: $("#ruleNextSelector").value.trim() }));
  await saveRules(); event.target.reset(); showStatus("本地规则已保存");
});

$("#makeRuleTemplate").addEventListener("click", async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url?.startsWith("http")) return showStatus("请先打开需要适配的网站");
  const url = new URL(tab.url); $("#ruleName").value = tab.title || url.hostname; $("#ruleMatch").value = url.hostname; $("#ruleImageSelector").value = ".gallery img"; $("#ruleImageAttribute").value = "data-original"; $("#ruleNextSelector").value = "a.next"; showStatus("模板已生成，请按网站 DOM 修改选择器后保存");
});

$("#importRules").addEventListener("click", () => $("#ruleFile").click());
$("#ruleFile").addEventListener("change", async (event) => {
  try {
    const raw = JSON.parse(await event.target.files[0].text());
    const items = Array.isArray(raw) ? raw : raw.rules || raw.data || [raw];
    const imported = items.map(normalizeRule).filter((rule) => rule.match && rule.imageSelector);
    localRules.push(...imported); await saveRules(); showStatus(`已导入 ${imported.length} 条规则`);
  } catch (error) { showStatus(`导入失败：${error.message}`); }
  event.target.value = "";
});

$("#exportRules").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify({ format: "jingsou-rules-v1", rules: localRules }, null, 2)], { type: "application/json" });
  const link = document.createElement("a"); link.href = URL.createObjectURL(blob); link.download = JingSouExportNames.filename("网站规则",chrome.runtime.getManifest().version); link.click(); URL.revokeObjectURL(link.href);
});

$("#syncCloudRules").addEventListener("click", async () => {
  try {
    const url = $("#cloudRulesUrl").value.trim();
    if (!url.startsWith("https://")) throw new Error("规则订阅必须使用 HTTPS");
    const origin = `${new URL(url).origin}/*`;
    if (!await chrome.permissions.request({ origins: [origin] })) throw new Error("未授予订阅地址权限");
    const raw = await (await fetch(url, { cache: "no-store" })).json();
    const items = Array.isArray(raw) ? raw : raw.rules || raw.data || [];
    const cloudRules = items.map(normalizeRule).filter((rule) => rule.match && rule.imageSelector);
    await chrome.storage.local.set({ cloudRulesUrl: url, cloudRules, cloudRulesUpdatedAt: Date.now() }); showStatus(`云端规则已同步：${cloudRules.length} 条`);
  } catch (error) { showStatus(`同步失败：${error.message}`); }
});

function normalizeRule(rule) {
  return { id: rule.id || `rule-${crypto.randomUUID()}`, name: rule.name || rule.title || rule.site || "未命名规则", match: rule.match || rule.domain || rule.host || rule.url || "", imageSelector: rule.imageSelector || rule.imgSelector || rule.selector || rule.image || "", imageAttribute: rule.imageAttribute || rule.attribute || rule.attr || rule.srcAttr || "src", nextSelector: rule.nextSelector || rule.next || rule.paginationSelector || rule.pageSelector || "", pageLimit: Number(rule.pageLimit || rule.maxPage || 0) || undefined };
}
async function saveRules() { await chrome.storage.local.set({ localRules }); renderRules(); }

function groupPathName(value){
 const path=String(value||"").trim().split("/").map(x=>x.trim()).filter(Boolean).join(" / ");
 if(!path||path.length>300||path==="未分组")throw Error("请输入有效分组名（不超过300字），不能使用系统保留名称「未分组」");
 return path;
}
async function mutateKeywordGroups(mutator){
 // Same lock as updateCustomEngines: built-in assignments and custom records
 // commit atomically; modifying a group NEVER overwrites the built-in catalog.
 await navigator.locks.request("jingsou-custom-engines",async()=>{
  const data=await chrome.storage.local.get(["customEngines","keywordGroups","keywordBuiltinGroups"]);
  if(!isValidCustomEngineStorage(data.customEngines))throw customEngineStorageError();
  const before={
    engines:Array.isArray(data.customEngines)?data.customEngines:[],
    groups:Array.isArray(data.keywordGroups)?data.keywordGroups:[],
    builtinGroups:data.keywordBuiltinGroups&&typeof data.keywordBuiltinGroups==="object"?
      data.keywordBuiltinGroups:{}
  };
  const next=mutator(before);
  const update={
    customEngines:next.engines??before.engines,
    keywordGroups:next.groups??before.groups,
    keywordBuiltinGroups:next.builtinGroups??before.builtinGroups
  };
  await chrome.storage.local.set(update);
  customEngines=update.customEngines;keywordGroups=update.keywordGroups;
  keywordBuiltinGroups=update.keywordBuiltinGroups;
 });
 render();
}
const expandedManagedGroups=new Set();
let lastManagedGroup="";
function focusManagedGroup(path){
  lastManagedGroup=path;
  expandedManagedGroups.add(path);
  const folder=[...document.querySelectorAll("#customList .bookmark-folder")]
    .find(node=>node.dataset.groupPath===path);
  if(!folder)return;
  folder.open=true;
  folder.classList.add("new-group-highlight");
  folder.scrollIntoView({block:"center",behavior:"smooth"});
  folder.querySelector("summary")?.focus({preventScroll:true});
  setTimeout(()=>folder.classList.remove("new-group-highlight"),2500);
}
async function createKeywordGroup(name){
 const path=groupPathName(name);
 await mutateKeywordGroups(({engines,groups,builtinGroups})=>{
  if(groups.includes(path)||engines.some(x=>x.groupPath===path)||Object.values(builtinGroups).includes(path))throw Error("该分组已经存在");
  return {engines,groups:[...groups,path]};
 });
}
async function renameKeywordGroup(from,newName){
 const path=groupPathName(newName);
 if(path===from)return;
 await mutateKeywordGroups(({engines,groups,builtinGroups})=>{
  if(groups.includes(path)||engines.some(x=>x.groupPath===path)||Object.values(builtinGroups).includes(path))
    throw Error("目标分组已存在");
  return {groups:[...new Set(groups.map(x=>x===from?path:x))],
    engines:engines.map(x=>(x.groupPath||"未分组")===from?{...x,groupPath:path}:x),
    builtinGroups:Object.fromEntries(Object.entries(builtinGroups).map(([id,group])=>
      [id,group===from?path:group]))};
 });
}
async function removeKeywordGroup(path){
 await mutateKeywordGroups(({engines,groups,builtinGroups})=>({
   groups:groups.filter(x=>x!==path),
   // Delete group only; preserve custom and built-in sites.
   engines:engines.map(x=>(x.groupPath||"未分组")===path?
     {...x,groupPath:""}:x),
   builtinGroups:Object.fromEntries(Object.entries(builtinGroups)
     .filter(([,group])=>group!==path))
 }));
}
function isKeywordBuiltinId(id){
 return builtinManagementCatalog().some(engine=>engine.id===id&&["reverse","keyword"].includes(JingSouResourceCategoryMigration.canonicalCategory(engine.category)));
}
function keywordGroupCatalog(){
 return [...ENGINE_CATALOG,...customEngines,
  ...builtinManagementCatalog().filter(engine=>engine.registryStatus==="pending-review")];
}
function availableKeywordGroups(){
 return JingSouKeywordGroupOrder.normalize(keywordGroups,keywordGroupCatalog(),keywordBuiltinGroups);
}
async function moveKeywordEngine(engineId,path){
 await mutateKeywordGroups(({engines,groups,builtinGroups})=>{
  if(!engines.some(x=>x.id===engineId))throw Error("找不到可移动的自定义网站");
  if(path!=="未分组"&&!groups.includes(path)&&
     !engines.some(x=>x.groupPath===path)&&!Object.values(builtinGroups).includes(path))
    throw Error("目标分组不存在");
  return {groups,engines:engines.map(x=>x.id===engineId?
    {...x,groupPath:path==="未分组"?"":path}:x)};
 });
}
async function moveBuiltinKeywordEngine(engineId,path){
 if(!isKeywordBuiltinId(engineId))throw Error("内置网站不存在");
 await mutateKeywordGroups(({engines,groups,builtinGroups})=>{
  if(path!=="未分组"&&!groups.includes(path)&&
     !engines.some(x=>x.groupPath===path)&&!Object.values(builtinGroups).includes(path))
    throw Error("目标分组不存在");
  const changed={...builtinGroups};
  const selected=builtinManagementCatalog().find(x=>x.id===engineId);
  // Preserve existing same-site grouping for formal peers; pending records are
  // individually assignable metadata, never executable engine definitions.
  const key=selected.registryStatus==="pending-review"?null:jingsouManagedSiteKey({...selected,_builtin:true});
  const ids=key?ENGINE_CATALOG.filter(x=>jingsouManagedSiteKey({...x,_builtin:true})===key).map(x=>x.id):[engineId];
  for(const id of ids){if(path==="未分组")delete changed[id];else changed[id]=path;}
  return {engines,groups,builtinGroups:changed};
 });
}
function moveAnyKeywordSite(engineId,path){
 return isKeywordBuiltinId(engineId)?
   moveBuiltinKeywordEngine(engineId,path):moveKeywordEngine(engineId,path);
}
$("#addKeywordGroup").addEventListener("click",async()=>{
 const name=prompt("新建搜索网站分组（可以用 / 表示层级）","");
 if(name===null)return;
 try{
  const path=groupPathName(name);
  await createKeywordGroup(path);
  focusManagedGroup(path);
  $("#groupSettingsStatus").textContent="已创建「"+path+"」分组管理栏；把候选网站图标拖到该分组条，或选择分组点击“加入”。";
}
 catch(error){showStatus(error.message);}
});
// Local icons only: avoid remote favicon requests or invalid chrome://favicon2.

function makeSiteIcon(engine){
 const wrap=document.createElement("span");wrap.className="candidate-site-icon";
 const fallback=()=>{
  const mark=document.createElement("span");mark.className="site-icon-fallback";
  mark.style.background=/^#[0-9a-f]{6}$/i.test(engine.color||"")?engine.color:"#64748b";
  mark.textContent=String(engine.name||"?").slice(0,1);wrap.replaceChildren(mark);
 };
 const path=jingsouEngineIcon(engine);
 if(path){
  const img=document.createElement("img");
  img.src=chrome.runtime.getURL(path);img.alt="";img.loading="lazy";
  img.addEventListener("error",fallback,{once:true});wrap.append(img);
 }else fallback();
 return wrap;
}
function managedSiteCards(sites) {
 const groups=new Map(),cards=[];
 for(const engine of sites){
  // Review-only candidates stay distinct and never inherit an executable site definition.
  if(engine.registryStatus==="pending-review"){cards.push({...engine,_members:[engine],_pendingReview:true});continue;}
  const key=jingsouManagedSiteKey(engine);
  if(!key){cards.push({...engine,_members:[engine]});continue;}
  if(!groups.has(key)){const members=[];groups.set(key,members);cards.push(members);}
  groups.get(key).push(engine);
 }
 return cards.map(entry=>{
  if(!Array.isArray(entry))return entry;
  const preferred=entry.find(x=>x.category!=="reverse")||entry[0];
  const assigned=[...new Set(entry.map(x=>x.groupPath).filter(Boolean))];
  const groupPath=preferred.groupPath||assigned[0]||"";
  return {...preferred,groupPath,_members:entry,_groupConflict:assigned.length>1,
    _partialGroup:!!groupPath&&entry.some(x=>!x.groupPath)};
 });
}
function managedSiteModeLabel(engine) {
 const categories=new Set((engine._members||[engine]).map(x=>JingSouResourceCategoryMigration.canonicalCategory(x.category)));
 return [["keyword","关键词搜索"],["reverse","以图搜图"]].filter(([k])=>categories.has(k)).map(([,v])=>v).join(" / ");
}
function managedSiteGroupNote(engine){
 return engine._groupConflict?" · 旧分组冲突，移动可同步":engine._partialGroup?" · 部分入口未分组，移动可同步":"";
}
function siteCandidateList({includePending=false}={}){
 const sites=[
  ...ENGINE_CATALOG.map(x=>({...x,_builtin:true,groupPath:keywordBuiltinGroups[x.id]||""})),
  ...customEngines
 ];
 if(includePending)sites.push(...builtinManagementCatalog()
  .filter(x=>x.registryStatus==="pending-review")
  .map(x=>({...x,_builtin:true,_pendingReview:true,groupPath:keywordBuiltinGroups[x.id]||""})));
 return managedSiteCards(sites);
}
function renderSitePalette(){
 const host=$("#sitePalette");if(!host)return;
 const all=siteCandidateList().filter(e=>(e._members||[e]).some(x=>!jingsouEngineDeleted(x,hiddenEngineKeys)));
 const text=$("#sitePaletteSearch").value.trim().toLocaleLowerCase();
 const category=$("#sitePaletteCategory").value;
 const filtered=all.filter(engine=>
   (category==="all"||(engine._members||[engine]).some(x=>JingSouResourceCategoryMigration.canonicalCategory(x.category)===category))&&
   (!text||(engine._members||[engine]).some(x=>x.name.toLocaleLowerCase().includes(text)))
 );
 $("#sitePaletteCount").textContent="（"+filtered.length+"/"+all.length+"）";
 const groups=["未分组",...availableKeywordGroups()];
 host.replaceChildren(...filtered.map(engine=>{
  const item=document.createElement("div");item.className="site-candidate";
  item.setAttribute("role","listitem");item.draggable=true;item.dataset.engineId=engine.id;
  item.title="拖动到下面分组："+engine.name;
  const icon=makeSiteIcon(engine);
  const info=document.createElement("div");info.className="site-candidate-info";
  const title=document.createElement("b");title.textContent=engine.name;
  const desc=document.createElement("small");
  desc.textContent=(engine._builtin?"内置":"自定义")+" · "+
    managedSiteModeLabel(engine)+" · "+(engine.groupPath||"未分组")+managedSiteGroupNote(engine);
  info.append(title,desc);
  const controls=document.createElement("div");controls.className="site-candidate-control";
  const select=document.createElement("select");select.setAttribute("aria-label","为"+engine.name+"选择分组");
  select.replaceChildren(...groups.map(path=>new Option(path,path)));
  select.value=groups.includes(engine.groupPath)?engine.groupPath:"未分组";
  const add=document.createElement("button");add.type="button";add.textContent="加入";
  add.title="将网站放入所选分组";
  add.addEventListener("click",async()=>{
   add.disabled=true;
   try{
    await moveAnyKeywordSite(engine.id,select.value);
    $("#sitePaletteStatus").textContent=engine.name+" 已移至「"+select.value+"」";
   }catch(error){$("#sitePaletteStatus").textContent=String(error?.message||error);}
   finally{add.disabled=false;}
  });
  controls.append(visibilityButton((engine._members||[engine]).find(x=>!jingsouEngineDeleted(x,hiddenEngineKeys))||engine),select,add);
  item.addEventListener("dragstart",event=>{
   event.dataTransfer.setData("application/x-jingsou-keyword-site",engine.id);
   event.dataTransfer.effectAllowed="move";item.classList.add("dragging");
  });
  item.addEventListener("dragend",()=>item.classList.remove("dragging"));
  item.append(icon,info,controls);return item;
 }));
 if(!filtered.length){
  const empty=document.createElement("p");empty.className="help";
  empty.textContent="没有匹配的网站，请更改分类或搜索词";host.append(empty);
 }
}
async function saveVisibility(ids,action){
 if(visibilityBusy||reverseSortBusy)return;
 visibilityBusy=true;updateReverseSortSelection();
 try{
  await navigator.locks.request("jingsou-custom-engines",async()=>{
   const stored=await chrome.storage.local.get(["hiddenEngineKeys","customEngines"]);
   const catalog=[...ENGINE_CATALOG,...(stored.customEngines||[])];
   const known=new Set(catalog.map(e=>e.id));
   if(ids.some(id=>!known.has(id)))throw Error("网站列表已变化，请重新操作");
   const scope=catalog.filter(e=>e.category==="reverse").map(e=>e.id);
   const next=jingsouChangeVisibility(stored.hiddenEngineKeys,ids,action,scope);
   if(next.length>1000)throw Error("隐藏记录达到上限，请先恢复不需要的隐藏记录");
   await chrome.storage.local.set({hiddenEngineKeys:next});hiddenEngineKeys=next;
  });
  const message="已保存显示状态；已删除入口不受影响（不改变原有勾选）";$("#reverseOrderStatus").textContent=message;$("#sitePaletteStatus").textContent=message;
 }catch(error){const message="显示设置保存失败："+String(error.message||error);$("#reverseOrderStatus").textContent=message;$("#sitePaletteStatus").textContent=message;}
 finally{visibilityBusy=false;renderReverseOrder();renderSitePalette();}
}
function visibilityButton(engine){
 const button=document.createElement("button"),hidden=jingsouEngineHidden(engine,hiddenEngineKeys),deleted=jingsouEngineDeleted(engine,hiddenEngineKeys);
 button.type="button";button.className="engine-visibility-toggle";button.dataset.sortAction="visibility";
 button.textContent=deleted?"已删除":hidden?"显示":"隐藏";button.dataset.hidden=String(hidden);
 button.setAttribute("aria-label",(hidden?"恢复显示 ":"隐藏 ")+engine.name);
 button.setAttribute("aria-pressed",String(hidden));button.title=deleted?"请在内置搜索引擎管理中恢复":hidden?"已隐藏，点击恢复":"已显示，点击隐藏（联动对应关键词网站）";
 button.disabled=visibilityBusy||deleted;
 button.addEventListener("click",event=>{event.stopPropagation();void saveVisibility([engine.id],hidden?"show":"hide");});
 return button;
}
function builtinManagementCatalog(){
 return globalThis.JingSouEngineRegistry?.managementCatalog||ENGINE_CATALOG;
}
function builtinManageRows(){
 const catalog=builtinManagementCatalog();
 const query=($("#builtinManageSearch")?.value||"").trim().toLowerCase();
 const category=$("#builtinManageCategory")?.value||"all",filter=$("#builtinManageFilter")?.value||"active";
 return catalog.filter(e=>{
  const removed=jingsouEngineDeleted(e,hiddenEngineKeys),pending=e.registryStatus==="pending-review",regionTrial=e.regionCandidate===true;
  const stateMatch=filter==="all"||(filter==="deleted"&&removed)||(filter==="pending"&&!removed&&pending)||(filter==="region"&&!removed&&!pending&&regionTrial)||(filter==="formal"&&!removed&&!pending)||(filter==="active"&&!removed);
  const haystack=[e.name,e.id,e.region,e.kind,e.candidateKind,e.registryStatus,e.evidence,e.note,e.home,e.source,keywordBuiltinGroups[e.id]||"未分组"].filter(Boolean).join(" ").toLowerCase();
  return stateMatch&&(category==="all"||JingSouResourceCategoryMigration.canonicalCategory(e.category)===category)&&(!query||haystack.includes(query));
 });
}
async function openManagedEngineUrl(value,label){
 try{
  const url=new URL(value);
  if(url.protocol!=="https:"||url.username||url.password||url.port)throw Error("仅允许打开已登记的 HTTPS 地址");
  await chrome.tabs.create({url:url.href});
 }catch(error){
  $("#builtinManageStatus").textContent=(label||"打开来源")+"失败："+String(error?.message||error);
 }
}
async function openManagedManualHandoff(engine){
 try{
  const result=await chrome.runtime.sendMessage({type:"openManualVisualHandoff",candidateId:engine.id});
  const receipt=JingSouManualHandoff.readReceipt(result,engine.id);
  const limits=JingSouManualHandoff.formatLimits(receipt.limits);
  $("#builtinManageStatus").textContent="已打开 "+receipt.engineName+" 官方页面。"+receipt.instruction+" "+limits+" "+(result.auditSaved?"交接历史已记录。":"交接历史未能写入。")+(result.learningOpened?"学习器已在后台打开，正在核对官网标签并绑定；请切换到学习器查看绑定结果。":"学习器自动交接未完成，可在资源工作台手动绑定该网站。")+"镜搜不会自动上传、提交或采集。";
 }catch(error){$("#builtinManageStatus").textContent="人工交接失败："+String(error?.message||error);}
}
function renderBuiltinApiResearch(host){
 const registry=globalThis.JingSouEngineRegistry,review=globalThis.V4ApiReview;
 if(!Array.isArray(registry?.excludedResearch)||typeof review?.kindForId!=="function")return;
 const candidates=registry.excludedResearch.filter(row=>row.kind==="api"&&row.registryStatus==="research-only"&&row.executable===false&&review.kindForId(row.id));
 if(!candidates.length)return;
 let section=host.parentElement.querySelector("#builtinApiResearch");
 if(!section){
  section=document.createElement("details");section.id="builtinApiResearch";host.after(section);
 }
 const heading=document.createElement("summary");heading.textContent="授权 API 独立审查（不计入搜索引擎目录）";
 const note=document.createElement("p");note.className="help";note.textContent="仅审查证据；不启用搜索、不自动上传，不改变正式引擎权限。";
 const links=candidates.map(row=>{
  const item=document.createElement("p"),link=document.createElement("a");
  link.textContent=row.name+" · 官方 API 接入审查";link.dataset.apiResearchId=row.id;
  link.href=chrome.runtime.getURL("visual-v4/live.html")+"?embed=api&kind="+encodeURIComponent(review.kindForId(row.id))+"#apiReviewSection";
  link.target="_blank";link.rel="noopener noreferrer";item.append(link);return item;
 });
 section.replaceChildren(heading,note,...links);
}
function renderBuiltinManager(){
 const host=$("#builtinManageList");if(!host)return;
 const catalog=builtinManagementCatalog(),summary=globalThis.JingSouEngineRegistry?.summary||{total:ENGINE_CATALOG.length,formal:ENGINE_CATALOG.length,pending:0};
 const rows=builtinManageRows(),deleted=catalog.filter(e=>jingsouEngineDeleted(e,hiddenEngineKeys));
 const regionTrials=catalog.filter(e=>e.registryStatus!=="pending-review"&&e.regionCandidate===true).length;
 const valid=new Set(rows.map(e=>e.id));for(const id of builtinManageSelected)if(!valid.has(id))builtinManageSelected.delete(id);
 $("#builtinManageCount").textContent="（"+summary.total+" 项："+summary.formal+" 正式目录（含 "+regionTrials+" 条地区试验） / "+summary.pending+" 待核验 / "+deleted.length+" 已删除）";
 host.replaceChildren(...rows.map(e=>{
  const row=document.createElement("div");row.className="reverse-order-item";row.dataset.engineId=e.id;row.dataset.category=e.category||"unknown";row.dataset.registryStatus=e.registryStatus||"formal";row.dataset.regionCandidate=e.regionCandidate===true?"true":"false";
  const check=document.createElement("input");check.type="checkbox";check.checked=builtinManageSelected.has(e.id);check.disabled=builtinManageBusy;check.setAttribute("aria-label","选择 "+e.name);
  check.onchange=()=>{if(check.checked)builtinManageSelected.add(e.id);else builtinManageSelected.delete(e.id);updateBuiltinManagerButtons();};
  const icon=makeSiteIcon(e);
  const info=document.createElement("span");info.className="builtin-manage-info";
  const name=document.createElement("span");name.textContent=e.name+" · "+e.id;name.className="builtin-manage-name";name.title=name.textContent;info.append(name);
  const removed=jingsouEngineDeleted(e,hiddenEngineKeys),pending=e.registryStatus==="pending-review",regionTrial=e.regionCandidate===true;
  const categoryLabels={reverse:"以图搜图",keyword:"关键词 / 商品搜索"};
  const scope=document.createElement("small");scope.className="builtin-manage-category";
  const category=JingSouResourceCategoryMigration.canonicalCategory(e.category);
  scope.textContent=[categoryLabels[category]||"未分类",e.region||"",keywordBuiltinGroups[e.id]||"未分组"].filter(Boolean).join(" · ");info.append(scope);
  if(pending){
   const detail=document.createElement("small");detail.className="builtin-manage-evidence";
   const labels={"provider-doc":"官方文档","mobile-doc":"移动端文档","community-list":"第三方目录线索"};
   detail.textContent=[labels[e.evidence]||e.evidence||"",e.note||""].filter(Boolean).join(" · ")||"尚无充分核验证据";
   info.append(detail);
  }
  const status=document.createElement("span");status.className="builtin-manage-status";status.textContent=removed?"已删除":pending?"待核验":jingsouEngineHidden(e,hiddenEngineKeys)?(regionTrial?"已隐藏 · 地区试验":"已隐藏"):regionTrial?"地区试验 · 未实测":"正式";
  if(regionTrial)status.title="已登记在正式目录，但属于地区参数试验入口；当前逐站上传与结果采集验收尚未完成，不代表已实测可用。";
  const actions=document.createElement("span");actions.className="builtin-manage-actions";
  const groupSelect=document.createElement("select");groupSelect.setAttribute("aria-label","为 "+e.id+" 选择分组");
  const paths=["未分组",...availableKeywordGroups()];
  groupSelect.replaceChildren(...paths.map(path=>new Option(path,path)));
  groupSelect.value=keywordBuiltinGroups[e.id]||"未分组";groupSelect.disabled=removed||builtinManageBusy;
  const groupMove=document.createElement("button");groupMove.type="button";groupMove.textContent="移动分组";groupMove.disabled=removed||builtinManageBusy;
  groupMove.title=pending?"仅更改候选分组，不启用搜索":"同网站同地区的正式入口同步分组";
  groupMove.onclick=async()=>{if(groupMove.disabled||builtinManageBusy)return;builtinManageBusy=true;groupMove.disabled=true;groupSelect.disabled=true;
   try{await moveBuiltinKeywordEngine(e.id,groupSelect.value);$("#builtinManageStatus").textContent=e.name+" 分组已保存；不改变搜索启用状态。";}
   catch(error){$("#builtinManageStatus").textContent="分组未保存："+String(error?.message||error);}
   finally{builtinManageBusy=false;renderBuiltinManager();}};
  actions.append(groupSelect,groupMove);
  if(pending&&e.home){
   const home=document.createElement("button");home.type="button";home.className="builtin-manage-open";home.textContent="官网";home.disabled=builtinManageBusy;home.setAttribute("aria-label","打开 "+e.name+" 官网");home.onclick=()=>void openManagedEngineUrl(e.home,"打开官网");actions.append(home);
  }
  if(pending&&e.source){
   const source=document.createElement("button");source.type="button";source.className="builtin-manage-open";source.textContent="证据";source.disabled=builtinManageBusy;source.setAttribute("aria-label","打开 "+e.name+" 来源证据");source.onclick=()=>void openManagedEngineUrl(e.source,"打开证据");actions.append(source);
  }
  if(pending&&e.mode==="manual"){
   const handoff=document.createElement("button");handoff.type="button";handoff.className="builtin-manage-open";handoff.textContent="人工交接";handoff.disabled=builtinManageBusy;handoff.setAttribute("aria-label",e.name+" 人工交接");handoff.onclick=()=>void openManagedManualHandoff(e);actions.append(handoff);
  }
  const action=document.createElement("button");action.type="button";action.textContent=removed?"恢复":"删除";action.disabled=builtinManageBusy;action.onclick=()=>void changeBuiltinDeletion([e.id],removed?"restore":"delete");actions.append(action);
  row.append(check,icon,info,status,actions);return row;
 }));renderBuiltinApiResearch(host);updateBuiltinManagerButtons();
}
function updateBuiltinManagerButtons(){
 if(!$("#builtinManageList"))return;
 const catalog=builtinManagementCatalog(),selected=[...builtinManageSelected];
 $("#builtinManageDelete").disabled=builtinManageBusy||!selected.some(id=>!jingsouEngineDeleted(id,hiddenEngineKeys));
 $("#builtinManageRestore").disabled=builtinManageBusy||!selected.some(id=>jingsouEngineDeleted(id,hiddenEngineKeys));
 $("#builtinManageRestoreAll").disabled=builtinManageBusy||!catalog.some(e=>jingsouEngineDeleted(e,hiddenEngineKeys));
 for(const id of ["builtinManageAll","builtinManageInvert","builtinManageClear"])$("#"+id).disabled=builtinManageBusy;
}
async function changeBuiltinDeletion(ids,action){
 if(builtinManageBusy||!ids.length)return;
 if(!confirm((action==="delete"?"删除":"恢复")+"所选 "+ids.length+" 个统一管理记录？保留原分组、勾选、顺序和历史。候选删除仅从管理列表移除，不改变正式执行状态。"))return;
 builtinManageBusy=true;renderBuiltinManager();
 try{
  await navigator.locks.request("jingsou-custom-engines",async()=>{
   const data=await chrome.storage.local.get("hiddenEngineKeys");
   const next=jingsouChangeBuiltinDeletion(data.hiddenEngineKeys,ids,action);
   if(next.length>1000)throw Error("管理记录达到上限");
   await chrome.storage.local.set({hiddenEngineKeys:next});hiddenEngineKeys=next;
  });builtinManageSelected.clear();$("#builtinManageStatus").textContent="已"+(action==="delete"?"删除":"恢复")+" "+ids.length+" 条记录；不修改历史结果或候选核验状态。";
 }catch(error){$("#builtinManageStatus").textContent="保存失败："+String(error?.message||error);}
 finally{builtinManageBusy=false;renderBuiltinManager();renderReverseOrder();renderSitePalette();}
}
function bindBuiltinManager(){
 if(!$("#builtinManageList"))return;
 const refresh=()=>{builtinManageSelected.clear();renderBuiltinManager();};
 $("#builtinManageSearch").oninput=refresh;
 for(const id of ["builtinManageCategory","builtinManageFilter"]){$("#"+id).oninput=refresh;$("#"+id).onchange=refresh;}
 $("#builtinManageAll").onclick=()=>{for(const e of builtinManageRows())builtinManageSelected.add(e.id);renderBuiltinManager();};
 $("#builtinManageInvert").onclick=()=>{for(const e of builtinManageRows())if(builtinManageSelected.has(e.id))builtinManageSelected.delete(e.id);else builtinManageSelected.add(e.id);renderBuiltinManager();};
 $("#builtinManageClear").onclick=()=>{builtinManageSelected.clear();renderBuiltinManager();};
 $("#builtinManageDelete").onclick=()=>void changeBuiltinDeletion([...builtinManageSelected].filter(id=>!jingsouEngineDeleted(id,hiddenEngineKeys)),"delete");
 $("#builtinManageRestore").onclick=()=>void changeBuiltinDeletion([...builtinManageSelected].filter(id=>jingsouEngineDeleted(id,hiddenEngineKeys)),"restore");
 $("#builtinManageRestoreAll").onclick=()=>void changeBuiltinDeletion(builtinManagementCatalog().filter(e=>jingsouEngineDeleted(e,hiddenEngineKeys)).map(e=>e.id),"restore");
}
function renderReverseBrandManager(){
 const host=$("#reverseBrandOrderList");if(!host||!globalThis.JingSouReverseBrand)return;
 const model=JingSouReverseBrand,brands=model.normalize(reverseBrandOrder);
 const catalog=reverseCatalog(),order=effectiveReverseOrder();
 preferredReverseEngines=preferredReverseEnginesFor(order,brands,catalog);
 const recommendations=model.summarize(engineHealth,catalog,5);
 const labels=Object.fromEntries(model.BRANDS.map(x=>[x.id,x.name]));
 let draggingBrand=null;
 host.replaceChildren(...brands.map((brand,index)=>{
  const meta=model.BRANDS.find(x=>x.id===brand),row=document.createElement("div");
  row.className="reverse-brand-row";row.dataset.brand=brand;
  row.addEventListener("dragover",event=>{
   const source=draggingBrand;
   if(!source||source===brand||!brands.includes(source))return;
   event.preventDefault();if(event.dataTransfer)event.dataTransfer.dropEffect="move";row.classList.add("is-brand-drop-target");
  });
  row.addEventListener("dragleave",event=>{if(!row.contains(event.relatedTarget))row.classList.remove("is-brand-drop-target");});
  row.addEventListener("drop",event=>{
   const source=draggingBrand;
   if(!source||source===brand||!brands.includes(source))return;
   event.preventDefault();row.classList.remove("is-brand-drop-target");
   void saveReverseBrandOrder(model.moveBrandTo(reverseBrandOrder,source,brand));
  });
  const info=document.createElement("div");info.className="reverse-brand-info";info.draggable=true;
  info.title="拖动以调整品牌顺序；地区顺序独立管理";
  info.addEventListener("dragstart",event=>{
   if(!event.dataTransfer)return;
   event.dataTransfer.effectAllowed="move";event.dataTransfer.setData("text/plain",brand);draggingBrand=brand;
   row.classList.add("is-brand-dragging");
  });
  info.addEventListener("dragend",()=>{
   row.classList.remove("is-brand-dragging");draggingBrand=null;
   host.querySelectorAll(".is-brand-drop-target").forEach(item=>item.classList.remove("is-brand-drop-target"));
  });
  const name=document.createElement("strong");name.textContent=String(index+1)+". "+meta.name;
  const detail=document.createElement("small");detail.textContent="品牌顺序 · 地区顺序独立管理";
  info.append(name,detail);
  const engines=order.map(id=>catalog.find(e=>e.id===id)).filter(e=>e&&model.brandOf(e)===brand&&!e.legacyAliasOf);
  const select=document.createElement("select");select.setAttribute("aria-label",meta.name+"常用地区引擎");
  for(const engine of engines){const option=document.createElement("option");option.value=engine.id;option.textContent=engine.name+(engine.regionCandidate?"（待核验）":"");option.disabled=engine.regionCandidate===true;select.append(option);}
  const preferred=preferredReverseEngines[brand]||meta.primary;
  select.value=preferred;
  select.addEventListener("change",()=>void savePreferredReverseEngine(brand,select.value));
  const metric=document.createElement("small");metric.className="reverse-brand-metric";
  const stats=engineHealth[preferred]||{},attempts=Number(stats.attempts)||0,successes=Number(stats.counts?.success??stats.successes)||0,samples=Number(stats.firstSamples??stats.firstResultSamples)||0;
  const avgPageLoad=stats.avgPageLoadMs??null;
  const avg=stats.avgFirstResultMs??(samples?Math.round((Number(stats.totalFirstResultMs)||0)/samples):null);
  const avgDuration=stats.avgDurationMs??(attempts?Math.round((Number(stats.totalDurationMs)||0)/attempts):null);
  const avgResults=stats.avgResults??(attempts?((Number(stats.totalResults)||0)/attempts).toFixed(1):null);
  metric.textContent=(enabledReverseEngines.includes(preferred)?"已启用":"当前未启用")+" · 近14天 · "+(attempts?("有效尝试 "+attempts+" · 成功率 "+Math.round(successes/attempts*100)+"% · 页面响应 "+(avgPageLoad?avgPageLoad+" ms":"样本不足")+" · 首图 "+(avg?avg+" ms":"样本不足")+" · 完成 "+(avgDuration?avgDuration+" ms":"—")+" · 平均结果 "+(avgResults??"—")):"尚无性能样本");
  const rec=recommendations[brand];
  const recLabel=document.createElement("small");recLabel.className="reverse-brand-recommendation";
  recLabel.textContent=rec?.engineId?("性能推荐："+(engines.find(e=>e.id===rec.engineId)?.name||rec.engineId)+" · 首图 "+rec.avgFirstResultMs+" ms · 成功率 "+Math.round(rec.successRate*100)+"% · 平均结果 "+rec.avgResults):"性能推荐：暂无满足条件的地区（至少 5 次有效首图样本且成功率不低于 60%）";
  const actions=document.createElement("div");actions.className="reverse-brand-actions";
  const up=document.createElement("button");up.type="button";up.textContent="↑";up.disabled=index===0;
  up.setAttribute("aria-label","上移"+meta.name);up.addEventListener("click",()=>void saveReverseBrandOrder(model.moveBrand(reverseBrandOrder,brand,-1)));
  const down=document.createElement("button");down.type="button";down.textContent="↓";down.disabled=index===brands.length-1;
  down.setAttribute("aria-label","下移"+meta.name);down.addEventListener("click",()=>void saveReverseBrandOrder(model.moveBrand(reverseBrandOrder,brand,1)));
  actions.append(up,down);
  if(rec?.engineId&&rec.engineId!==preferred){const use=document.createElement("button");use.type="button";use.textContent="采用推荐";use.addEventListener("click",()=>void savePreferredReverseEngine(brand,rec.engineId));actions.append(use);}
  const regionDetails=document.createElement("details");regionDetails.className="reverse-brand-regions";
  const regionSummary=document.createElement("summary");regionSummary.textContent="地区入口启停（"+engines.length+"）";
  const regionList=document.createElement("div");regionList.className="reverse-brand-region-list";
  for(const engine of engines){
   const label=document.createElement("label");label.className="reverse-brand-region";
   const checkbox=document.createElement("input");checkbox.type="checkbox";checkbox.checked=enabledReverseEngines.includes(engine.id);checkbox.disabled=engine.regionCandidate===true;
   checkbox.setAttribute("aria-label",(engine.name||engine.id)+(engine.regionCandidate?"待核验":"启用"));
   checkbox.addEventListener("change",()=>void saveReverseEngineEnabled(engine.id,checkbox.checked));
   const textNode=document.createElement("span");textNode.textContent=engine.name+(engine.regionCandidate?" · 待核验":"");
   label.append(checkbox,textNode);regionList.append(label);
  }
  const bulk=document.createElement("div");bulk.className="reverse-brand-bulk";
  const enableAll=document.createElement("button");enableAll.type="button";enableAll.textContent="启用可用地区";enableAll.addEventListener("click",()=>void saveReverseBrandEnabled(brand,true));
  const disableAll=document.createElement("button");disableAll.type="button";disableAll.textContent="停用该品牌地区";disableAll.addEventListener("click",()=>void saveReverseBrandEnabled(brand,false));
  bulk.append(enableAll,disableAll);regionDetails.append(regionSummary,regionList,bulk);
  row.append(info,select,actions,metric,recLabel,regionDetails);return row;
 }));
}
async function saveBrandState(nextBrands,nextPreferred,preferredOrder=null,preferredEngineId=null){
 const engines=reverseCatalog(),expected=JingSouReverseOrder.normalize(reverseEngineOrder,engines);
 let normalized,brands=JingSouReverseBrand.normalize(nextBrands),preferred;
 try{
  await navigator.locks.request("jingsou-custom-engines",async()=>{
   const saved=await chrome.storage.local.get(["reverseEngineOrder","reverseBrandOrder","customEngines","enabled"]);
   const canonicalSettings=JingSouResourceCategoryMigration.normalizeSettings({
    customEngines:Array.isArray(saved.customEngines)?saved.customEngines:[],
    enabled:saved.enabled&&typeof saved.enabled==="object"?saved.enabled:{}
   });
   const canonicalCustomEngines=canonicalSettings.customEngines||[];
   const live=[...ENGINE_CATALOG,...canonicalCustomEngines].filter(e=>JingSouResourceCategoryMigration.canonicalCategory(e.category)==="reverse");
   const actual=JingSouReverseOrder.normalize(saved.reverseEngineOrder,live);
   const savedBrands=JingSouReverseBrand.normalize(saved.reverseBrandOrder);
   if(JSON.stringify(savedBrands)!==JSON.stringify(reverseBrandOrder))throw Error("品牌顺序已变化，请重新操作");
   if(!JingSouReverseOrder.same(expected,actual))throw Error("引擎列表或地区顺序已变化，请重新操作");
   normalized=preferredOrder?JingSouReverseOrder.normalize(preferredOrder,live):JingSouReverseBrand.flatten(live,actual,brands);
   preferred=preferredReverseEnginesFor(normalized,brands,live);
   const migratedEnabled=canonicalSettings.enabled||{};
   const nextEnabled={...migratedEnabled};
   nextEnabled.reverse=Array.isArray(nextEnabled.reverse)?[...nextEnabled.reverse]:[];
   if(preferredEngineId&&!nextEnabled.reverse.includes(preferredEngineId))nextEnabled.reverse.push(preferredEngineId);
   await chrome.storage.local.set({reverseBrandOrder:brands,preferredReverseEngines:preferred,reverseEngineOrder:normalized,...(preferredOrder?{enabled:nextEnabled}:{})});
   const readback=await chrome.storage.local.get(["reverseEngineOrder","reverseBrandOrder","preferredReverseEngines"]);
   const confirmed=JingSouReverseOrder.normalize(readback.reverseEngineOrder,live);
   const confirmedBrands=JingSouReverseBrand.normalize(readback.reverseBrandOrder);
   const confirmedPreferred=preferredReverseEnginesFor(confirmed,confirmedBrands,live);
   if(!JingSouReverseOrder.same(normalized,confirmed)||JSON.stringify(confirmedBrands)!==JSON.stringify(brands)||!samePreferredReverseEngines(readback.preferredReverseEngines,confirmedPreferred))
    throw Error("品牌顺序/首选引擎保存回读不一致，未应用新顺序");
  });
 }catch(error){$("#reverseBrandStatus").textContent="保存失败："+String(error.message||error);return;}
 reverseBrandOrder=brands;preferredReverseEngines=preferred;reverseEngineOrder=normalized;
 if(preferredOrder){const saved=await chrome.storage.local.get("enabled");enabledReverseEngines=Array.isArray(saved.enabled?.reverse)?saved.enabled.reverse:[];}
 reverseSortSelected.clear();renderReverseOrder();renderReverseBrandManager();
 $("#reverseBrandStatus").textContent="品牌顺序与首选引擎已保存；品牌内排序首位即首选引擎";
}
function saveReverseBrandOrder(next){return saveBrandState(next,null);}
function savePreferredReverseEngine(brand,engineId){
 const engine=reverseCatalog().find(e=>e.id===engineId);
 if(!engine||engine.regionCandidate===true||engine.legacyAliasOf||JingSouReverseBrand.brandOf(engine)!==brand){$("#reverseBrandStatus").textContent="该地区入口尚待核验，不能设为常用引擎";return;}
 const next=JingSouReverseBrand.movePreferred(effectiveReverseOrder(),reverseCatalog(),brand,engineId);
 return saveBrandState(reverseBrandOrder,preferredReverseEngines,next,engineId);
}
async function saveReverseEngineEnabled(engineId,enabled){
 const engine=reverseCatalog().find(e=>e.id===engineId);
 if(!engine||engine.regionCandidate===true||engine.legacyAliasOf){renderReverseBrandManager();return;}
 try{
  await navigator.locks.request("jingsou-custom-engines",async()=>{
   const saved=await chrome.storage.local.get("enabled"),current=saved.enabled&&typeof saved.enabled==="object"?saved.enabled:{};
   const list=Array.isArray(current.reverse)?current.reverse:[];
   const next=[...list];
   if(enabled&&!next.includes(engineId))next.push(engineId);
   if(!enabled){const i=next.indexOf(engineId);if(i>=0)next.splice(i,1);}
   await chrome.storage.local.set({enabled:{...current,reverse:next}});
  });
  const saved=await chrome.storage.local.get("enabled");enabledReverseEngines=Array.isArray(saved.enabled?.reverse)?saved.enabled.reverse:[];
  renderReverseBrandManager();
 }catch(error){$("#reverseBrandStatus").textContent="地区启停保存失败："+String(error.message||error);renderReverseBrandManager();}
}
async function saveReverseBrandEnabled(brand,enabled){
 const engines=reverseCatalog().filter(e=>JingSouReverseBrand.brandOf(e)===brand&&e.regionCandidate!==true&&!e.legacyAliasOf);
 try{
  await navigator.locks.request("jingsou-custom-engines",async()=>{
   const saved=await chrome.storage.local.get("enabled"),current=saved.enabled&&typeof saved.enabled==="object"?saved.enabled:{};
   const next=[...(Array.isArray(current.reverse)?current.reverse:[])];
   for(const engine of engines){
    const at=next.indexOf(engine.id);
    if(enabled&&at<0)next.push(engine.id);
    if(!enabled&&at>=0)next.splice(at,1);
   }
   await chrome.storage.local.set({enabled:{...current,reverse:next}});
  });
  const saved=await chrome.storage.local.get("enabled");enabledReverseEngines=Array.isArray(saved.enabled?.reverse)?saved.enabled.reverse:[];
  renderReverseBrandManager();
 }catch(error){$("#reverseBrandStatus").textContent="品牌批量启停失败："+String(error.message||error);}
}
function effectiveReverseOrder(){return JingSouReverseBrand.flatten(reverseCatalog(),reverseEngineOrder,reverseBrandOrder);}
function preferredReverseEnginesFor(order,brands,catalog){
 const engines=Array.isArray(catalog)?catalog:reverseCatalog();
 const byId=new Map(engines.map(engine=>[engine.id,engine]));
 const ordered=JingSouReverseBrand.flatten(engines,order,brands);
 const preferred={};
 for(const meta of JingSouReverseBrand.BRANDS){
  const first=ordered.find(id=>{
   const engine=byId.get(id);
   return engine&&JingSouReverseBrand.brandOf(engine)===meta.id&&engine.regionCandidate!==true&&!engine.legacyAliasOf;
  });
  preferred[meta.id]=first||meta.primary;
 }
 return preferred;
}
function samePreferredReverseEngines(a,b){
 return !!a&&!!b&&JingSouReverseBrand.BRANDS.every(meta=>a[meta.id]===b[meta.id]);
}
function filteredReverseEngines(){
 const filter=$("#reverseVisibilityFilter")?.value||"all",query=($("#reverseVisibilitySearch")?.value||"").trim().toLowerCase();
 return JingSouReverseOrder.arrange(reverseCatalog(),effectiveReverseOrder()).filter(e=>
  (filter==="all"||jingsouEngineHidden(e,hiddenEngineKeys)===(filter==="hidden"))&&(!query||(e.name+" "+e.id).toLowerCase().includes(query)));
}
function bindVisibilityControls(){
 const filter=$("#reverseVisibilityFilter"),search=$("#reverseVisibilitySearch");
 if(!filter||!search)return;
 filter.onchange=()=>{reverseSortAnchor=null;renderReverseOrder();};
 search.oninput=()=>{reverseSortAnchor=null;renderReverseOrder();};
 for(const [id,action] of [["hideSelectedEngines","hide"],["showSelectedEngines","show"],["onlySelectedEngines","only"],["showAllManagedEngines","all-show"]]){
  $("#"+id).onclick=()=>{const ids=action==="all-show"?[]:[...reverseSortSelected];if(action!=="all-show"&&!ids.length)return;void saveVisibility(ids,action);};
 }
}
function reverseCatalog(){
 return [...ENGINE_CATALOG,...customEngines].filter(engine=>engine.category==="reverse");
}
async function saveReverseOrder(next,message){
 const engines=reverseCatalog();
 const expected=JingSouReverseOrder.normalize(reverseEngineOrder,engines);
 let normalized,preferred;
 try{
  // Share the import/custom-engine lock and compare against the actual saved order.
  await navigator.locks.request("jingsou-custom-engines",async()=>{
   const saved=await chrome.storage.local.get(["reverseEngineOrder","reverseBrandOrder","customEngines"]);
   const live=[...ENGINE_CATALOG,...(saved.customEngines||[])].filter(e=>e.category==="reverse");
   const actual=JingSouReverseOrder.normalize(saved.reverseEngineOrder,live);
   const brands=JingSouReverseBrand.normalize(saved.reverseBrandOrder);
   if(JSON.stringify(brands)!==JSON.stringify(reverseBrandOrder))
    throw Error("品牌顺序已变化，请重新操作");
   if(!JingSouReverseOrder.same(expected,actual))throw Error("排序或网站列表已变化，请重新操作");
   normalized=JingSouReverseOrder.normalize(next,live);
   preferred=preferredReverseEnginesFor(normalized,brands,live);
   await chrome.storage.local.set({reverseEngineOrder:normalized,preferredReverseEngines:preferred});
   const readback=await chrome.storage.local.get(["reverseEngineOrder","reverseBrandOrder","preferredReverseEngines"]);
   const confirmed=JingSouReverseOrder.normalize(readback.reverseEngineOrder,live);
   const confirmedPreferred=preferredReverseEnginesFor(confirmed,JingSouReverseBrand.normalize(readback.reverseBrandOrder),live);
   if(!JingSouReverseOrder.same(normalized,confirmed)||!samePreferredReverseEngines(readback.preferredReverseEngines,confirmedPreferred))
    throw Error("排序/首选引擎保存回读不一致，未应用新顺序");
  });
 }catch(error){$("#reverseOrderStatus").textContent=String(error.message||error);return;}
 reverseEngineOrder=normalized;preferredReverseEngines=preferred;
 renderReverseOrder();renderReverseBrandManager();
 $("#reverseOrderStatus").textContent=message||"已保存排序；各品牌首选引擎已同步为品牌内排序首位";
}
// Selection belongs to this ordering UI, never to search enabled settings.
const reverseSortSelected=new Set();
let reverseSortAnchor=null,reverseSortDrag=null,reverseSortBusy=false;
const REVERSE_SORT_MIME="application/x-jingsou-reverse-order";
function reverseSortIds(){return JingSouReverseOrder.normalize(effectiveReverseOrder(),reverseCatalog());}
function updateReverseSortSelection(){
 const host=$("#reverseOrderList");if(!host)return;
 const all=reverseSortIds(),known=new Set(reverseCatalog().map(e=>e.id));
 // Filtering changes visibility only. Keep selected IDs until the engine is actually removed.
 for(const id of reverseSortSelected)if(!known.has(id))reverseSortSelected.delete(id);
 if(!known.has(reverseSortAnchor))reverseSortAnchor=null;
 for(const row of host.querySelectorAll(".reverse-order-item")){
  const chosen=reverseSortSelected.has(row.dataset.engineId);
  row.classList.toggle("is-selected",chosen);
  const checkbox=row.querySelector(".reverse-order-check");
  checkbox.checked=chosen;checkbox.disabled=reverseSortBusy;
  row.draggable=!reverseSortBusy;
  row.querySelector(".engine-visibility-toggle").disabled=visibilityBusy||reverseSortBusy||jingsouEngineDeleted(row.dataset.engineId,hiddenEngineKeys);
  const index=all.indexOf(row.dataset.engineId);
  row.querySelector('[data-sort-action="single-up"]').disabled=reverseSortBusy||index<=0||JingSouReverseBrand.brandOf(all[index-1])!==JingSouReverseBrand.brandOf(row.dataset.engineId);
  row.querySelector('[data-sort-action="single-down"]').disabled=reverseSortBusy||index<0||index===all.length-1||JingSouReverseBrand.brandOf(all[index+1])!==JingSouReverseBrand.brandOf(row.dataset.engineId);
 }
 $("#reverseSortCount").textContent="已选 "+reverseSortSelected.size+" / "+all.length+" 项";
 const hiddenCount=reverseCatalog().filter(e=>jingsouEngineHidden(e,hiddenEngineKeys)).length;
 $("#reverseVisibilityCount").textContent="显示 "+(all.length-hiddenCount)+" · 隐藏 "+hiddenCount+" · 筛选 "+known.size;
 for(const id of ["hideSelectedEngines","showSelectedEngines","onlySelectedEngines"])$("#"+id).disabled=visibilityBusy||reverseSortBusy||!reverseSortSelected.size;
 $("#showAllManagedEngines").disabled=visibilityBusy||reverseSortBusy||!hiddenEngineKeys.length;
 const visibleSelectedCount=[...filteredReverseEngines()].filter(e=>reverseSortSelected.has(e.id)).length;
 for(const button of $("#reverseSortToolbar").querySelectorAll("button")){
  const action=button.dataset.sortAction;
  button.disabled=reverseSortBusy||!all.length||
   ((action==="clear"&&!visibleSelectedCount)||(["top","bottom","up","down"].includes(action)&&!reverseSortSelected.size));
 }
 $("#resetReverseOrder").disabled=reverseSortBusy;
 $("#reverseOrderLayout").disabled=reverseSortBusy||!!reverseSortDrag;
 $("#reverseOrderExpand").disabled=reverseSortBusy||!!reverseSortDrag;
}
function chooseReverseSort(id,extend){
 if(reverseSortBusy)return;
 if(extend&&reverseSortAnchor){
  const visible=new Set(filteredReverseEngines().map(e=>e.id));
  for(const item of JingSouReverseOrder.selectedRange(reverseSortIds(),reverseCatalog(),reverseSortAnchor,id))if(visible.has(item))reverseSortSelected.add(item);
 }else{
  if(reverseSortSelected.has(id))reverseSortSelected.delete(id);else reverseSortSelected.add(id);
  reverseSortAnchor=id;
 }
 updateReverseSortSelection();
}
async function applyReverseSort(next){
 if(reverseSortBusy)return;
 if(JingSouReverseOrder.same(reverseSortIds(),next))return;
 const active=document.activeElement,host=$("#reverseOrderList");
 const focused=host.contains(active)?active.closest(".reverse-order-item"):null;
 const focusId=focused?.dataset.engineId,focusAction=active?.dataset.sortAction;
 reverseSortBusy=true;updateReverseSortSelection();
 try{await saveReverseOrder(next);}finally{
  reverseSortBusy=false;updateReverseSortSelection();
  if(focusId){
   const row=[...host.children].find(x=>x.dataset.engineId===focusId);
   const target=row&&[...row.querySelectorAll("[data-sort-action]")].find(x=>x.dataset.sortAction===focusAction);
   (target&&!target.disabled?target:row?.querySelector(".reverse-order-check"))?.focus({preventScroll:true});
  }
 }
}
function reverseSortAction(action){
 if(reverseSortBusy)return;
 const visibleIds=filteredReverseEngines().map(e=>e.id);
 if(action==="all"||action==="invert"||action==="clear"){
  // Bulk selection commands operate on the visible slice only. Selections
  // outside the current filter remain intact until explicitly cleared there.
  for(const id of visibleIds){
   if(action==="all")reverseSortSelected.add(id);
   else if(action==="invert"){
    if(reverseSortSelected.has(id))reverseSortSelected.delete(id);
    else reverseSortSelected.add(id);
   }else reverseSortSelected.delete(id);
  }
  reverseSortAnchor=null;
  updateReverseSortSelection();return;
 }
 if(!reverseSortSelected.size)return;
 if(action==="top"||action==="bottom")void applyReverseSort(JingSouReverseBrand.moveSelectedWithinBrands(effectiveReverseOrder(),reverseCatalog(),reverseSortSelected,action));
 if(action==="up"||action==="down")void applyReverseSort(JingSouReverseBrand.shiftSelectedWithinBrands(effectiveReverseOrder(),reverseCatalog(),reverseSortSelected,action==="up"?-1:1));
}
function clearReverseSortDrag(){
 reverseSortDrag=null;
 const host=$("#reverseOrderList");if(!host)return;
 for(const row of host.querySelectorAll(".dragging,.drop-before,.drop-after,.drop-horizontal"))row.classList.remove("dragging","drop-before","drop-after","drop-horizontal");
 $("#reverseOrderLayout").disabled=reverseSortBusy;
 $("#reverseOrderExpand").disabled=reverseSortBusy;
}
function reverseOrderActualColumns(host){
 const tracks=getComputedStyle(host).gridTemplateColumns.trim().split(/\s+/).filter(x=>x&&x!=="none");
 return Math.max(1,tracks.filter(x=>parseFloat(x)>0).length);
}
function applyReverseOrderLayout(){
 const host=$("#reverseOrderList"),pick=$("#reverseOrderLayout"),expand=$("#reverseOrderExpand");
 if(!host||!pick||!expand)return;
 host.dataset.layout=reverseOrderLayout;
 host.classList.toggle("is-expanded",reverseOrderExpanded);
 pick.value=reverseOrderLayout;
 expand.textContent=reverseOrderExpanded?"收起列表":"扩大列表";
 expand.setAttribute("aria-pressed",String(reverseOrderExpanded));
}
function reverseSortDropSide(host,row,event){
 return JingSouReverseOrder.dropSide(row.getBoundingClientRect(),event.clientX,event.clientY,reverseOrderActualColumns(host));
}
function bindReverseOrderLayout(){
 const pick=$("#reverseOrderLayout"),expand=$("#reverseOrderExpand");
 pick.onchange=async()=>{
  const previous=reverseOrderLayout;
  const next=JingSouReverseOrder.normalizeLayout(pick.value);
  if(reverseSortBusy||reverseSortDrag){pick.value=previous;return;}
  reverseOrderLayout=next;applyReverseOrderLayout();
  try{await chrome.storage.local.set({reverseOrderLayout:next});}
  catch(error){if(reverseOrderLayout===next){reverseOrderLayout=previous;applyReverseOrderLayout();}$("#reverseOrderStatus").textContent="显示模式保存失败："+String(error.message||error);}
 };
 expand.onclick=()=>{if(!reverseSortBusy&&!reverseSortDrag){reverseOrderExpanded=!reverseOrderExpanded;applyReverseOrderLayout();}};
 applyReverseOrderLayout();
}
function renderReverseOrder(){
 renderReverseBrandManager();
 const host=$("#reverseOrderList");if(!host)return;
 clearReverseSortDrag();
 const scroll=host.scrollTop;
 const active=document.activeElement;
 const focusRow=host.contains(active)?active.closest(".reverse-order-item"):null;
 const focusId=focusRow?.dataset.engineId,focusAction=active?.dataset.sortAction;
 const engines=filteredReverseEngines();
 bindVisibilityControls();
 const toolbar=$("#reverseSortToolbar");
 bindReverseOrderLayout();
 for(const button of toolbar.querySelectorAll("button"))button.onclick=()=>reverseSortAction(button.dataset.sortAction);
 const manager=host.closest(".reverse-order-manager");
 // Native dragover events scroll the bounded list, not the entire settings page.
 host.ondragover=event=>{
  if(!reverseSortDrag||!Array.from(event.dataTransfer?.types||[]).includes(REVERSE_SORT_MIME))return;
  const box=host.getBoundingClientRect(),edge=Math.min(56,box.height/4);
  if(edge<=0)return;
  const delta=event.clientY<box.top+edge?-Math.ceil(24*(box.top+edge-event.clientY)/edge):
   event.clientY>box.bottom-edge?Math.ceil(24*(event.clientY-box.bottom+edge)/edge):0;
  if(delta)host.scrollTop+=Math.max(-24,Math.min(24,delta));
 };
 manager.onkeydown=event=>{
  if(event.target.matches("input:not([type=checkbox]),textarea,select,[contenteditable=true]"))return;
  let action="";
  if((event.ctrlKey||event.metaKey)&&!event.altKey&&event.key.toLowerCase()==="a")action="all";
  else if(event.key==="Escape")action="clear";
  else if(event.altKey&&!event.ctrlKey&&!event.metaKey)action=({ArrowUp:"up",ArrowDown:"down",Home:"top",End:"bottom"})[event.key]||"";
  if(action){event.preventDefault();reverseSortAction(action);}
 };
 host.replaceChildren(...engines.map((engine,i)=>{
   const row=document.createElement("div");row.className="reverse-order-item";
   row.dataset.engineId=engine.id;row.draggable=true;row.classList.toggle("is-hidden-engine",jingsouEngineHidden(engine,hiddenEngineKeys));
   row.title="单击勾选 · Shift 连选 · 拖动选中项批量排序";
   const grip=document.createElement("span");grip.className="reverse-order-grip";grip.textContent="⠿";grip.setAttribute("aria-hidden","true");
   const check=document.createElement("input");check.type="checkbox";check.className="reverse-order-check";check.dataset.sortAction="check";
   check.setAttribute("aria-label","选择排序 "+engine.name);
   check.addEventListener("click",event=>{event.stopPropagation();chooseReverseSort(engine.id,event.shiftKey);});
   const number=document.createElement("span");number.className="reverse-order-index";number.textContent=String(reverseSortIds().indexOf(engine.id)+1).padStart(2,"0");
   const label=document.createElement("span");label.className="reverse-order-name";label.textContent=engine.name;label.title=engine.name;
   const source=document.createElement("small");source.textContent=(JingSouReverseBrand.brandOf(engine.id)||"其他")+" · "+(engine.id.startsWith("custom-")?"自定义":"内置");
   const up=document.createElement("button");up.type="button";up.textContent="↑";up.dataset.sortAction="single-up";
   up.setAttribute("aria-label","上移 "+engine.name);up.disabled=i===0||reverseSortBusy||JingSouReverseBrand.brandOf(engines[i-1])!==JingSouReverseBrand.brandOf(engine);
   up.addEventListener("click",()=>void applyReverseSort(JingSouReverseOrder.shift(effectiveReverseOrder(),reverseCatalog(),engine.id,-1)));
   const down=document.createElement("button");down.type="button";down.textContent="↓";down.dataset.sortAction="single-down";
   down.setAttribute("aria-label","下移 "+engine.name);down.disabled=i===engines.length-1||reverseSortBusy||JingSouReverseBrand.brandOf(engines[i+1])!==JingSouReverseBrand.brandOf(engine);
   down.addEventListener("click",()=>void applyReverseSort(JingSouReverseOrder.shift(effectiveReverseOrder(),reverseCatalog(),engine.id,1)));
   row.addEventListener("click",event=>{
    if(event.target.closest("button,input"))return;
    chooseReverseSort(engine.id,event.shiftKey);
   });
   row.addEventListener("dragstart",event=>{
    if(reverseSortBusy||event.target.closest("button,input")){event.preventDefault();return;}
    if(!reverseSortSelected.has(engine.id)){
     reverseSortSelected.clear();reverseSortSelected.add(engine.id);reverseSortAnchor=engine.id;
    }
    const dragBrand=JingSouReverseBrand.brandOf(engine.id);
    const dragIds=[...reverseSortSelected].filter(id=>JingSouReverseBrand.brandOf(id)===dragBrand);
    reverseSortDrag={source:engine.id,order:reverseSortIds(),ids:dragIds,selectedCount:reverseSortSelected.size};
    event.dataTransfer.setData(REVERSE_SORT_MIME,engine.id);
    event.dataTransfer.effectAllowed="move";updateReverseSortSelection();
    for(const el of host.querySelectorAll(".is-selected"))el.classList.add("dragging");
   });
   row.addEventListener("dragend",clearReverseSortDrag);
   row.addEventListener("dragover",event=>{
    if(!reverseSortDrag||reverseSortDrag.ids.includes(engine.id)||JingSouReverseBrand.brandOf(reverseSortDrag.source)!==JingSouReverseBrand.brandOf(engine.id)||!Array.from(event.dataTransfer?.types||[]).includes(REVERSE_SORT_MIME))return;
    event.preventDefault();event.dataTransfer.dropEffect="move";
    const after=reverseSortDropSide(host,row,event)==="after";
    row.classList.toggle("drop-horizontal",reverseOrderActualColumns(host)>1);
    row.classList.toggle("drop-before",!after);row.classList.toggle("drop-after",after);
   });
   row.addEventListener("dragleave",event=>{if(!row.contains(event.relatedTarget))row.classList.remove("drop-before","drop-after","drop-horizontal");});
   row.addEventListener("drop",async event=>{
    event.preventDefault();
    const drag=reverseSortDrag,moved=event.dataTransfer.getData(REVERSE_SORT_MIME);
    const side=reverseSortDropSide(host,row,event);
    const sameBrand=drag&&JingSouReverseBrand.brandOf(drag.source)===JingSouReverseBrand.brandOf(engine.id);
    clearReverseSortDrag();
    if(!drag||drag.source!==moved||drag.ids.includes(engine.id)||!JingSouReverseOrder.same(drag.order,reverseSortIds()))return;
    if(!sameBrand){$("#reverseOrderStatus").textContent="不能跨品牌直接拖动引擎；请在品牌管理区调整品牌顺序。";return;}
    const next=drag.ids.length===1&&side==="before"?
      JingSouReverseOrder.move(reverseEngineOrder,reverseCatalog(),moved,engine.id):
      JingSouReverseOrder.moveSelected(reverseEngineOrder,reverseCatalog(),drag.ids,engine.id,side);
    await applyReverseSort(next);
    if(drag.selectedCount>drag.ids.length)$("#reverseOrderStatus").textContent="已移动同品牌所选 "+drag.ids.length+" 项；其他品牌所选项保持选中，未被移动。";
   });
   row.append(grip,check,number,label,source,visibilityButton(engine),up,down);return row;
 }));
 updateReverseSortSelection();
 host.scrollTop=scroll;
 if(focusId){
  const row=[...host.children].find(x=>x.dataset.engineId===focusId);
  const target=row&&[...row.querySelectorAll("[data-sort-action]")].find(x=>x.dataset.sortAction===focusAction);
  if(target&&!target.disabled)target.focus({preventScroll:true});
  else if(row)row.querySelector(".reverse-order-check")?.focus({preventScroll:true});
 }
}
function renderBuiltinReverseCatalog(){
 const count=$("#builtinReverseCount"),host=$("#builtinReverseList");
 if(!count||!host)return;
 const reverseBuiltin=ENGINE_CATALOG.filter(engine=>engine.category==="reverse");
 count.textContent="（"+reverseBuiltin.length+"）";
 host.replaceChildren(...reverseBuiltin.map(engine=>{
  const item=document.createElement("div");item.className="custom-item builtin-reverse-item";
  const info=document.createElement("span");
  const heading=document.createElement("b");heading.textContent=engine.name;
  const mode=document.createElement("small");
  mode.textContent="方式："+(engine.mode==="assist"?"上传图片（辅助）":engine.mode==="url"?"图片网址":"站点适配")+
   " · 内置编号："+engine.id;
  const address=document.createElement("small");address.className="builtin-reverse-address";
  const url=String(engine.home||engine.template||"");
  address.textContent="网站："+(url||"未设置公开地址");
  info.append(heading,mode,address);item.append(info);return item;
 }));
}
function render() {
  // Keep the read-only catalog independent of the optional editable managers.
  renderBuiltinReverseCatalog();
  renderBuiltinManager();
  const managerAnchor=$("#builtinEngineManager");
  if(location.hash==="#builtinEngineManager"&&managerAnchor&&!managerAnchor.open){managerAnchor.open=true;managerAnchor.scrollIntoView({block:"start"});}
  renderReverseOrder();
  renderSitePalette();
  const pendingGroupCount=builtinManagementCatalog().filter(engine=>engine.registryStatus==="pending-review").length;
  $("#customKeywordCount").textContent = `（${availableKeywordGroups().length} 个自定义分组 · ${siteCandidateList().length} 张正式/自定义网站卡片 · ${pendingGroupCount} 条待核验候选已纳入分组管理栏；候选不参与搜索执行）`;
  for (const [list, sites] of [["#customList", siteCandidateList({includePending:true})],
    ["#customReverseList", customEngines.filter(engine => engine.category === "reverse")]]) {
    const host=$(list);host.replaceChildren();
    const groups=new Map();
    if(list==="#customList"){
      for(const name of JingSouKeywordGroupOrder.normalize(keywordGroups,keywordGroupCatalog(),keywordBuiltinGroups))groups.set(name,[]);
    }
    for(const engine of sites){
      const path=list==="#customList"?(engine.groupPath||"未分组"):"以图搜图网站";
      if(!groups.has(path))groups.set(path,[]);
      groups.get(path).push(engine);
    }
    if(list==="#customList"&&!groups.has("未分组"))groups.set("未分组",[]);
    for(const [path,items] of groups){
      const folder=document.createElement("details");folder.className="bookmark-folder";
      folder.open=expandedManagedGroups.has(path)||
        (path!=="未分组"&&groups.size<=5);folder.dataset.groupPath=path;
      if(list==="#customList"){
        const summaryLabel=path;
        const groupSummaryId="jingsou-managed-group-"+groups.size+"-"+[...groups.keys()].indexOf(path);
        folder.dataset.dropTarget="true";
        folder.addEventListener("toggle",()=>{
          if(folder.open)expandedManagedGroups.add(summaryLabel);
          else expandedManagedGroups.delete(summaryLabel);
        });
      }
      const heading=document.createElement("summary");
      heading.tabIndex=0;
      const groupCategories=[...new Set(items.map(item=>JingSouKeywordGroupOrder.categoryOf(item)).filter(Boolean))];
      const categoryLabels={reverse:"以图搜图",keyword:"关键词搜索"};
      const categoryPrefix=groupCategories.length?groupCategories.map(category=>categoryLabels[category]).join(" + "):"搜索网站";
      heading.textContent=categoryPrefix+" · "+path+"（"+items.length+"）";
      heading.title="分组管理栏 · 可将搜索引擎图标拖放到这里";
      folder.append(heading);
      if(list==="#customList"){
        folder.addEventListener("dragenter",event=>{
          if(!event.dataTransfer||!Array.from(event.dataTransfer.types||[])
             .includes("application/x-jingsou-keyword-site"))return;
          event.preventDefault();folder.classList.add("drop-target");
        });
        folder.addEventListener("dragover",event=>{
          if(!event.dataTransfer||!Array.from(event.dataTransfer.types||[])
             .includes("application/x-jingsou-keyword-site"))return;
          event.preventDefault();event.dataTransfer.dropEffect="move";
          folder.classList.add("drop-target");
        });
        folder.addEventListener("dragleave",event=>{
          if(!folder.contains(event.relatedTarget))folder.classList.remove("drop-target");
        });
        folder.addEventListener("drop",async event=>{
          folder.classList.remove("drop-target");
          const id=event.dataTransfer?.getData("application/x-jingsou-keyword-site");
          if(!id)return;
          event.preventDefault();event.stopPropagation();
          try{expandedManagedGroups.add(path);await moveAnyKeywordSite(id,path);focusManagedGroup(path);$("#groupSettingsStatus").textContent="网站已移动到「"+path+"」";}
          catch(error){showStatus(error.message);}
        });
        const actions=document.createElement("div");actions.className="bookmark-group-actions";
        if(path!=="未分组"){
          const rename=document.createElement("button");rename.type="button";rename.textContent="重命名";
          rename.addEventListener("click",async()=>{
            const next=prompt("修改分组名称",path);
            if(next===null)return;
            try{await renameKeywordGroup(path,next);expandedManagedGroups.delete(path);focusManagedGroup(groupPathName(next));}
            catch(error){showStatus(error.message);}
          });
          const remove=document.createElement("button");remove.type="button";remove.textContent="删除分组";
          remove.title="只删除分组，不删除其中网站；网站移入未分组";
          remove.addEventListener("click",async()=>{
            if(!confirm("删除分组「"+path+"」？其中的 "+items.length+" 个网站将移到「未分组」，不会删除网站。"))return;
            try{await removeKeywordGroup(path);expandedManagedGroups.delete(path);}
            catch(error){showStatus(error.message);}
          });
          actions.append(rename,remove);
        }
        const hint=document.createElement("small");hint.textContent="可从上方候选网站图标库拖入，也可移动组内网站";
        actions.append(hint);folder.append(actions);
      }
      if(!items.length){
        const hint=document.createElement("p");hint.className="help empty-folder";
        hint.classList.add("group-drop-zone");
        hint.textContent="拖入搜索引擎到此分组 · 或在候选网站图标旁选择本组点击加入";folder.append(hint);
      }
      const siteTiles=document.createElement("div");
      siteTiles.className="group-site-tiles";
      const renderSiteTile=engine=>{
        const row=engine._builtin?
          document.createElement("div"):
          makeItem(engine.name,engine.template||engine.home,()=>
            updateCustomEngines(saved=>saved.filter(value=>value.id!==engine.id)).catch(error=>showStatus(error.message)));
        if(engine._builtin){
          row.className="custom-item built-in-site";
          const info=document.createElement("span");
          const title=document.createElement("b");title.textContent=engine.name;
          const note=document.createElement("small");note.textContent=(engine._pendingReview?"待核验候选（仅分组管理） · ":"内置网站 · ")+
            managedSiteModeLabel(engine)+managedSiteGroupNote(engine)+((engine._members||[engine]).some(x=>jingsouEngineDeleted(x,hiddenEngineKeys))?" · 含已删除入口（可恢复）":"");
          info.append(title,note);row.append(info);
        }
        if(list==="#customList"){
          row.prepend(makeSiteIcon(engine));
          row.draggable=true;row.dataset.engineId=engine.id;
          row.title="拖动到其他网站分组";
          row.addEventListener("dragstart",event=>{
            event.dataTransfer.setData("application/x-jingsou-keyword-site",engine.id);
            event.dataTransfer.effectAllowed="move";
            row.classList.add("dragging");
          });
          row.addEventListener("dragend",()=>row.classList.remove("dragging"));
          const move=document.createElement("button");move.type="button";move.textContent="移动分组";
          move.addEventListener("click",async()=>{
            const next=prompt("把网站移动到哪个已存在分组？",engine.groupPath||"未分组");
            if(next===null)return;
            const target=next.trim()?groupPathName(next):"未分组";
            try{await moveAnyKeywordSite(engine.id,target);}
            catch(error){showStatus(error.message);}
          });
          row.append(move);
        }
        return row;
      };
      const formalItems=items.filter(engine=>engine.registryStatus!=="pending-review");
      const pendingItems=items.filter(engine=>engine.registryStatus==="pending-review");
      siteTiles.append(...formalItems.map(renderSiteTile));
      if(pendingItems.length){
        const separator=document.createElement("div");
        separator.className="group-candidate-separator";
        separator.setAttribute("role","separator");
        separator.textContent=formalItems.length?"| 待测试候选 |":"待测试候选";
        siteTiles.append(separator,...pendingItems.map(renderSiteTile));
      }
      folder.append(siteTiles);
      host.append(folder);
    }
  }
  // Built-in sites are always available; a missing custom site never means
  // the whole candidate library is empty.
  $("#customKeywordCount").title="网站卡片按独立网站及地区合并；待核验候选在统一搜索引擎管理中分组、查看、删除及恢复，不参与正式搜索";
  const builtins = $("#builtinKeywordList");
  if (!builtins.childElementCount) {
    builtins.replaceChildren(...ENGINE_CATALOG.filter(engine => engine.category !== "reverse" && engine.template).map(engine => {
      const item = document.createElement("li");
      item.textContent = `${engine.name} · ${engine.template}`;
      return item;
    }));
  }
}
function renderRules() {
  $("#ruleList").replaceChildren(...localRules.map((rule) => { const item = makeItem(rule.name, `${rule.match} · ${rule.imageSelector} · ${rule.nextSelector || "自动分页"}`, async () => { localRules = localRules.filter((value) => value.id !== rule.id); await saveRules(); }); item.className = "rule-item"; return item; }));
}
function makeItem(name, description, onRemove) { const item = document.createElement("div"); item.className = "custom-item"; const text = document.createElement("span"); const title = document.createElement("b"); title.textContent = name; const detail = document.createElement("small"); detail.textContent = description; text.append(title, detail); const remove = document.createElement("button"); remove.textContent = "删除"; remove.addEventListener("click", onRemove); item.append(text, remove); return item; }
function showStatus(message) { $("#status").textContent = message; setTimeout(() => $("#status").textContent = "", 3500); }
