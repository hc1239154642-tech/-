const $ = (selector) => document.querySelector(selector);
let tasks = [],refreshGeneration=0;
init();

async function init() {
  $("#cleanTasks").addEventListener("click", cleanOldTasks);
  $("#refreshRecovery").addEventListener("click", refreshRecovery);
  $("#refreshTasks").addEventListener("click", refreshTasks);
  chrome.storage.onChanged.addListener((changes,area)=>{
    if(area==="local"&&changes.batchTaskSignal)void refreshTasks();
  });
  $("#taskSearch").addEventListener("input", renderTasks);
  $("#taskStatus").addEventListener("change", renderTasks);
  $("#taskSort").addEventListener("change", renderTasks);
  const outcomes=await Promise.allSettled([refresh(),refreshRecovery()]);
  if(outcomes[0].status==='rejected'){
    $("#summary").textContent="批量任务库不可读取；其他恢复记录仍可单独查看。";
    $("#cleanTasks").disabled=true;
  }
}

async function refreshTasks(){
  try{await refresh();}
  catch{ $("#storageInfo").textContent="任务刷新失败，请重试。"; }
}

async function refresh() {
  const generation=++refreshGeneration;
  const rows=await JingsouTaskDB.list();
  const estimate=await navigator.storage?.estimate?.().catch(()=>null)||{};
  if(generation!==refreshGeneration)return;
  tasks=rows.sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
  const bytes=tasks.reduce((sum,task)=>sum+new Blob([JSON.stringify(task)]).size,0);
  $("#storageInfo").textContent=`镜搜任务 ${formatBytes(bytes)} · 浏览器已用 ${formatBytes(estimate.usage||0)} / ${formatBytes(estimate.quota||0)}`;
  const counts={
    total:tasks.length,
    running:tasks.filter(task=>task.status==="running").length,
    done:tasks.filter(task=>task.status==="done").length,
    attention:tasks.filter(task=>["paused","failed"].includes(task.status)||(Array.isArray(task.results)&&task.results.some(hasTaskIssue))).length
  };
  const summary=$("#summary");summary.replaceChildren();
  for(const [label,value,kind] of [
    ["全部任务",counts.total,"total"],["运行中",counts.running,"running"],
    ["已完成",counts.done,"done"],["需处理",counts.attention,"attention"]
  ]){
    const card=document.createElement("div");card.className="summary-card "+kind;
    const number=document.createElement("strong");number.textContent=String(value);
    const caption=document.createElement("span");caption.textContent=label;
    card.append(number,caption);summary.append(card);
  }
  renderTasks();
}

function renderTasks(){
  const q=String($("#taskSearch").value||"").trim().toLocaleLowerCase();
  const status=$("#taskStatus").value||"",sort=$("#taskSort").value||"updated";
  const rows=tasks.filter(task=>{
    if(status&&task.status!==status)return false;
    return !q||[task.title,task.taskId,task.status].join(" ").toLocaleLowerCase().includes(q);
  });
  rows.sort((a,b)=>{
    if(sort==="created")return (b.createdAt||0)-(a.createdAt||0);
    if(sort==="results")return resultCount(b)-resultCount(a);
    return (b.updatedAt||0)-(a.updatedAt||0);
  });
  $("#taskVisibleCount").textContent=`显示 ${rows.length} / ${tasks.length} 个任务`;
  $("#taskGrid").replaceChildren(...(rows.length?rows.map(renderTask):[emptyState(tasks.length?"没有符合条件的任务":"暂无批量任务")]));
}

function hasTaskIssue(item){return item.status==="failed"||Object.values(item.engineStatuses||{}).some(engine=>["failed","partial"].includes(engine?.status));}
function resultCount(task){return (Array.isArray(task.results)?task.results:[]).reduce((sum,item)=>sum+(Array.isArray(item.images)?item.images.length:0),0);}
function renderTask(task){
  const card=document.createElement("article");card.className="task-card";
  const heading=document.createElement("div");heading.className="task-heading";
  const title=document.createElement("h2");title.textContent=task.title||"批量搜图任务";
  const status=document.createElement("span");status.className=`status ${task.status||"unknown"}`;status.textContent=statusText(task.status);
  heading.append(title,status);
  const results=Array.isArray(task.results)?task.results:[];
  const total=Math.max(0,Number(task.total)||results.length);
  const completed=results.filter(item=>item.status==="done").length;
  const failed=results.filter(item=>item.status==="failed").length;
  const affected=results.filter(hasTaskIssue).length;
  const processed=Math.min(total,completed+failed);
  const reasons=new Map();
  for(const item of results){
    if(item.status==="failed"&&item.error)reasons.set(item.error,(reasons.get(item.error)||0)+1);
    for(const [engineId,engine] of Object.entries(item.engineStatuses||{})){
      if(!["failed","partial"].includes(engine?.status))continue;
      const reason=`${engine.name||engineId} · ${engine.error||engine.diagnosis||engine.paginationStop||"采集未完成"}`;
      reasons.set(reason,(reasons.get(reason)||0)+1);
    }
  }
  const percent=total?Math.max(0,Math.min(100,Math.round(processed/total*100))):0;
  const count=resultCount(task);
  const meta=document.createElement("div");meta.className="meta";
  meta.append(text(`进度 ${processed}/${total} 张`),text(`结果 ${count} 张`),text(`需核对 ${affected} 项`),text(new Date(task.updatedAt||task.createdAt||Date.now()).toLocaleString()));
  const progress=document.createElement("div");progress.className="task-progress";progress.setAttribute("role","progressbar");progress.setAttribute("aria-valuemin","0");progress.setAttribute("aria-valuemax","100");progress.setAttribute("aria-valuenow",String(percent));
  const bar=document.createElement("span");bar.style.width=percent+"%";progress.append(bar);
  const previews=document.createElement("div");previews.className="previews";
  for(const item of results.slice(0,5)){
    if(!item.sourceImage)continue;
    const img=document.createElement("img");img.src=item.sourceImage;img.loading="lazy";img.alt="批量任务参考图";previews.append(img);
  }
  if(!previews.childElementCount)previews.hidden=true;
  const actions=document.createElement("div");actions.className="actions";
  const open=document.createElement("button");open.className="primary";open.textContent="打开任务";open.addEventListener("click",()=>chrome.tabs.create({url:`${chrome.runtime.getURL("batch.html")}?task=${encodeURIComponent(task.taskId)}`}));
  const remove=document.createElement("button");remove.textContent="删除";remove.disabled=["running","paused"].includes(task.status);remove.title=remove.disabled?"请先取消任务再删除":"删除任务及本地缓存";
  remove.addEventListener("click",async()=>{if(!confirm("删除该任务及本地图片缓存？"))return;await removeTasks([task]);});
  card.append(heading,meta,progress);
  if(task.pauseReason||reasons.size){
    const details=document.createElement("details");details.className="task-issues";
    const summary=document.createElement("summary");summary.textContent=task.pauseReason||`${reasons.size} 类采集问题`;
    details.append(summary);
    for(const [reason,count] of reasons){
      const line=document.createElement("p");line.textContent=`${reason}（${count} 次）`;details.append(line);
    }
    card.append(details);
  }
  actions.append(open,remove);card.append(previews,actions);return card;
}

async function cleanOldTasks(){
  const cutoff=Date.now()-Number($("#cleanAge").value)*86400000;
  const removable=tasks.filter(task=>["done","cancelled","failed"].includes(task.status)&&(task.updatedAt||task.createdAt)<cutoff);
  if(!removable.length)return;
  if(confirm(`删除 ${removable.length} 个旧任务及本地图片缓存？`))await removeTasks(removable);
}

async function removeTasks(rows){
  let failures=0;
  for(const task of rows){
    try{
      const result=await chrome.runtime.sendMessage({type:"clearBatch",taskId:task.taskId,createdAt:task.createdAt});
      if(!result?.ok)failures++;
    }catch{failures++;}
  }
  await refreshTasks();
  if(failures)$("#taskActionStatus").textContent=`${failures} 个任务未确认删除。`;
  else $("#taskActionStatus").textContent=`已删除 ${rows.length} 个任务。`;
}

function emptyState(message="暂无批量任务"){const node=document.createElement("div");node.className="empty";node.textContent=message;return node;}
function text(value){const node=document.createElement("span");node.textContent=value;return node;}
function statusText(value){return ({queued:"排队中",running:"运行中",paused:"已暂停",done:"已完成",cancelled:"已取消",failed:"失败"})[value]||"状态未知";}
function formatBytes(value){if(!value)return "0 B";const units=["B","KB","MB","GB"],index=Math.min(Math.floor(Math.log(value)/Math.log(1024)),units.length-1);return `${(value/1024**index).toFixed(index?1:0)} ${units[index]}`;}

const GALLERY_RECOVERY_PHASE_LABELS=Object.freeze({
 "collector-create-pending":"采集页创建前","upload-handoff-pending":"上传交接前","upload-handoff-returned":"上传交接返回后",
 "result-readiness-pending":"结果就绪检查中","result-readiness-confirmed":"结果页已确认","page-collecting":"分页采集中",
 "page-committed":"当前页已暂存","navigation-pending":"下一页导航前"
});
const GALLERY_ENGINE_RUN_STATE_LABELS=Object.freeze({
 queued:"等待调度",preparing:"准备中",uploading:"上传中","handoff-uncertain":"上传回执待核验",
 "waiting-result":"等待结果页","result-timeout":"结果页超时",collecting:"采集中",partial:"部分完成",
 succeeded:"已完成",paused:"已暂停",recovering:"恢复校验中",interrupted:"已中断",failed:"失败",cancelled:"已取消"
});
function galleryEngineRunIdentityMatches(manager,runtime,snapshot,engineId,managerIdentityValid){
 return Boolean(managerIdentityValid&&manager?.runtimeVersion===2&&runtime?.version===2&&
  runtime.taskId===snapshot.taskId&&runtime.taskCreatedAt===snapshot.createdAt&&runtime.engineId===engineId&&
  runtime.itemIndex===(manager.itemIndex??null)&&runtime.engineRunId===manager.engineRunId&&
  runtime.attemptId===manager.attemptId&&runtime.managerTaskId===manager.managerTaskId&&
  runtime.managerGeneration===manager.managerGeneration&&runtime.region===(manager.region??null));
}
function galleryRecoveryDetail(snapshot){
 const statuses=snapshot?.engineStatuses&&typeof snapshot.engineStatuses==="object"?snapshot.engineStatuses:{};
 const rows=[],attentionStates=new Set(["handoff-uncertain","result-timeout","partial","paused","recovering","interrupted","failed"]);
 let runtimeIdentityMismatchFound=false,runtimeAttentionFound=false,managerAttentionFound=false;
 const managerLabels={admitting:"管理器准入中",queued:"管理器排队中",running:"管理器执行中",interrupted:"管理器重启中断",failed:"管理器执行失败",cancelled:"管理器已取消",done:"管理器已完成"};
 for(const [engineId,status] of Object.entries(statuses)){
  if(!status||typeof status!=="object")continue;
  const checkpoint=status.recoveryCheckpoint,manager=status.managerJob,runtime=manager?.runtime;
  const retryManagerIdentity=manager?.version===1&&manager.galleryTaskId===snapshot.taskId&&manager.galleryGeneration===snapshot.createdAt&&
   manager.engineId===engineId&&typeof manager.managerTaskId==="string"&&/^gallery-retry-[a-z0-9:_-]{8,180}$/i.test(manager.managerTaskId)&&
   manager.managerGeneration===snapshot.createdAt;
  const liveManagerIdentity=manager?.version===1&&manager.galleryTaskId===snapshot.taskId&&manager.galleryGeneration===snapshot.createdAt&&
   manager.engineId===engineId&&manager.managerTaskId===snapshot.taskId&&manager.managerGeneration===snapshot.createdAt;
  const customManagerIdentity=manager?.version===1&&manager.galleryTaskId===snapshot.taskId&&manager.galleryGeneration===snapshot.createdAt&&
   manager.engineId===engineId&&typeof manager.managerTaskId==="string"&&/^custom-search:[a-z0-9:_-]{8,180}$/i.test(manager.managerTaskId)&&
   manager.managerGeneration===snapshot.createdAt;
  const batchManagerIdentity=manager?.version===1&&manager.batchTaskId===snapshot.taskId&&manager.batchGeneration===snapshot.createdAt&&
   manager.engineId===engineId&&typeof manager.managerTaskId==="string"&&/^batch-engine:[a-z0-9:_-]{8,180}$/i.test(manager.managerTaskId)&&
   Number.isSafeInteger(manager.managerGeneration)&&manager.managerGeneration>=0;
  const managerIdentityValid=retryManagerIdentity||liveManagerIdentity||customManagerIdentity||batchManagerIdentity;
  const managerValid=managerIdentityValid&&Object.hasOwn(managerLabels,manager.state);
  const runtimeValid=galleryEngineRunIdentityMatches(manager,runtime,snapshot,engineId,managerIdentityValid)&&
   Object.hasOwn(GALLERY_ENGINE_RUN_STATE_LABELS,runtime.state)&&Array.isArray(runtime.evidenceRefs)&&runtime.evidenceRefs.length<=128;
  const managerNeedsAttention=managerValid&&manager.state!=="done";
  if(managerNeedsAttention)managerAttentionFound=true;
  const runtimeIdentityMismatch=Boolean(manager?.runtimeVersion===2&&!runtimeValid);
  if(runtimeIdentityMismatch)runtimeIdentityMismatchFound=true;
  const runtimeNeedsAttention=runtimeValid&&(attentionStates.has(runtime.state)||
   managerValid&&manager.state==="done"&&!['succeeded','cancelled'].includes(runtime.state));
  if(runtimeNeedsAttention)runtimeAttentionFound=true;
  const valid=checkpoint&&checkpoint.taskId===snapshot.taskId&&checkpoint.taskCreatedAt===snapshot.createdAt&&
   checkpoint.engineId===engineId&&checkpoint.requiresUserAction===true&&checkpoint.replaySafe===false&&
   Object.hasOwn(GALLERY_RECOVERY_PHASE_LABELS,checkpoint.phase);
  const interrupted=["interrupted","failed","partial","searching","pending","continuing"].includes(status.status)||
   Boolean(checkpoint&&checkpoint.requiresUserAction===true)||managerNeedsAttention||
   runtimeIdentityMismatch||runtimeNeedsAttention;
  if(!interrupted&&!runtimeValid)continue;
  const phase=runtimeIdentityMismatch?"身份不匹配 · 证据待核对":valid?GALLERY_RECOVERY_PHASE_LABELS[checkpoint.phase]:
   runtimeValid?GALLERY_ENGINE_RUN_STATE_LABELS[runtime.state]:managerValid?managerLabels[manager.state]:"阶段未知";
  const page=valid&&Number.isSafeInteger(checkpoint.page)&&checkpoint.page>0&&checkpoint.page<=5?" · 第"+checkpoint.page+"页":"";
  const evidenceRows=runtimeValid?runtime.evidenceRefs.filter(row=>row&&["source-input","committed-image-set","staged-image-set","upload-receipt","download-verification","original-file"].includes(row.kind)&&typeof row.sha256==="string"&&/^[a-f0-9]{64}$/i.test(row.sha256)):[];
  const evidenceCount=evidenceRows.length;
  const evidenceDetails=evidenceRows.slice(0,2).map(row=>row.kind+":"+row.sha256.slice(0,8)).join(", ");
  const evidence=evidenceCount?" · 证据链 "+evidenceCount+" 项 ["+evidenceDetails+(evidenceCount>2?", +"+(evidenceCount-2):"")+"]":"";
  const pageBound=runtimeValid&&Number.isInteger(runtime.tabId)&&typeof runtime.documentId==="string"&&runtime.documentId?" · 页面身份已绑定":"";
  const label=/^[a-z0-9][a-z0-9:_-]{0,79}$/i.test(engineId)?engineId:"自定义引擎";
  rows.push(label+"："+phase+page+evidence+pageBound);
 }
 const interrupted=snapshot?.running===true||snapshot?.initialSearchRunning===true||
  runtimeIdentityMismatchFound||runtimeAttentionFound||managerAttentionFound||Object.values(statuses).some(status=>["interrupted","failed","partial","searching","pending","continuing"].includes(status?.status)||
   Boolean(status?.recoveryCheckpoint?.requiresUserAction===true));
 if(!interrupted){
  if(!rows.length)return "已保存结果 · 可打开查看";
  const shown=rows.slice(0,3),extra=rows.length-shown.length;
  return "已保存结果 · "+shown.join("；")+(extra>0?"；另有 "+extra+" 个引擎":"")+" · 可打开查看";
 }
 if(!rows.length)return "任务状态待核对 · 不会自动重放";
 const shown=rows.slice(0,3),extra=rows.length-shown.length;
 return "需人工核对 "+rows.length+" 个引擎 · "+shown.join("；")+(extra>0?"；另有 "+extra+" 个引擎":"")+" · 不会自动重传或续页";
}

async function refreshDownloadDiskEvidence(snapshot,options={}){
 if(!snapshot||!Array.isArray(snapshot.rows))return snapshot;
 const reader=globalThis.JingSouDownloadDiskEvidence,ledger=options.ledger||globalThis.JingSouDownloadLedger;
 if(!reader||typeof reader.refresh!=="function"||typeof reader.sameAttempt!=="function"||typeof ledger?.snapshot!=="function")
  throw Error("DOWNLOAD_DISK_EVIDENCE_UNAVAILABLE");
 const checked=await reader.refresh(snapshot.rows,options),latest=await ledger.snapshot();
 if(!Array.isArray(latest?.rows))throw Error("DOWNLOAD_LEDGER_SNAPSHOT_UNAVAILABLE");
 const checkedById=new Map(checked.map(row=>[row.id,row]));
 const rows=latest.rows.map(current=>{
  const observed=checkedById.get(current.id),fresh=observed?.diskEvidenceFresh===true&&reader.sameAttempt(observed,current);
  const next={...current,fileExists:fresh?current.fileExists:null,diskEvidenceFresh:fresh};
  delete next.diskProbeId;
  if(!fresh)delete next.diskCheckedAt;
  return next;
 });
 return {...latest,rows};
}

function galleryDownloadChain(snapshot,ledger,photoEvidence=[],sourceEvidenceAvailable=true){
 if(!snapshot||typeof snapshot.taskId!=="string"||!snapshot.taskId||!Number.isSafeInteger(snapshot.createdAt)||snapshot.createdAt<1||
    !Array.isArray(snapshot.images)||!Array.isArray(ledger?.rows)||!Array.isArray(ledger?.checks)||!globalThis.JingSouQualityCore)return null;
 const rows=ledger.rows.filter(row=>row&&row.taskId===snapshot.taskId&&row.taskCreatedAt===snapshot.createdAt);
 const ids=new Set(rows.map(row=>row.id));
 const checks=Object.fromEntries(ledger.checks.filter(row=>ids.has(row.downloadId)).map(row=>[String(row.downloadId),row]));
 const audit=Object.fromEntries(rows.map(row=>[String(row.id),row]));
 const groups=JingSouQualityCore.summarize(audit,checks);
 const evidenceById=new Map((Array.isArray(photoEvidence)?photoEvidence:[]).filter(row=>row&&typeof row.evidenceId==="string").map(row=>[row.evidenceId,row]));
 const evidenceMatches=row=>{
  if(typeof row?.photoEvidenceId!=="string"||!row.photoEvidenceId||!globalThis.JingSouGalleryQuality?.photoEvidenceMatchesImage)return false;
  const image=snapshot.images.find(item=>item&&String(item.resultId||"").slice(0,140)===String(row.resultId||"")&&String(item.engineId||"").slice(0,100)===String(row.sourceEngine||""));
  const record=evidenceById.get(row.photoEvidenceId);
  if(!image||!record||row.quality!=="verified-original"||
     row.verifiedOriginalSha256!==record.sha256||
     Number(row.verifiedOriginalByteLength)!==record.byteLength||
     Number(row.verifiedOriginalWidth)!==record.width||
     Number(row.verifiedOriginalHeight)!==record.height)return false;
  return globalThis.JingSouGalleryQuality.photoEvidenceMatchesImage(image,record,{taskId:snapshot.taskId,createdAt:snapshot.createdAt});
 };
 const completed=rows.filter(row=>row.status==="completed");
 return {
  attempts:rows.length,completed:completed.length,
  diskConfirmed:completed.filter(row=>row.diskEvidenceFresh===true&&row.fileExists===true).length,
  diskMissing:completed.filter(row=>row.diskEvidenceFresh===true&&row.fileExists===false).length,
  diskUnknown:completed.filter(row=>row.diskEvidenceFresh!==true||row.fileExists!==true&&row.fileExists!==false).length,
  verified:groups.filter(group=>group.verified).length,
  sourceEvidenceBound:rows.filter(evidenceMatches).length,
  sourceEvidenceMissing:rows.filter(row=>row.quality==="verified-original"&&!evidenceMatches(row)).length,
  sourceEvidenceUnverified:new Set(rows.filter(row=>row.photoEvidenceId&&!evidenceMatches(row)).map(row=>row.photoEvidenceId)).size,
  sourceEvidenceAvailable:sourceEvidenceAvailable===true
 };
}
function galleryDownloadChainLabel(chain){
 if(!chain)return "下载账本未读取";
 if(!chain.attempts)return "下载链暂无记录";
 return "下载 "+chain.attempts+" 项 · 传输完成 "+chain.completed+
  " · 本次回读存在 "+chain.diskConfirmed+" · 已核验 "+chain.verified+
  " · 本次回读缺失 "+chain.diskMissing+" · 未能回读 "+chain.diskUnknown+
  (chain.sourceEvidenceAvailable?" · 来源回执匹配 "+chain.sourceEvidenceBound+" · 回执失配 "+chain.sourceEvidenceUnverified:" · 来源回执未读取")+
  " · 原图认证缺凭据 "+chain.sourceEvidenceMissing;
}

async function refreshRecovery(){
  const grid=$("#recoveryGrid"),status=$("#recoveryStatus");
  if($("#refreshRecovery").disabled)return;
  $("#refreshRecovery").disabled=true;grid.replaceChildren();let failures=0,count=0,downloadLedger=null;
  try{downloadLedger=await JingSouDownloadLedger.snapshot();}catch{failures++;}
  try{downloadLedger=await refreshDownloadDiskEvidence(downloadLedger);}catch{
   failures++;
   if(Array.isArray(downloadLedger?.rows))downloadLedger={...downloadLedger,rows:downloadLedger.rows.map(row=>({...row,fileExists:null,diskEvidenceFresh:false}))};
  }
  function add(title,detail,path){
    const card=document.createElement("article");card.className="task-card recovery-card";
    const h=document.createElement("h2");h.textContent=title;
    const p=document.createElement("p");p.textContent=detail;
    const open=document.createElement("button");open.type="button";open.textContent="打开原工作台";open.onclick=()=>chrome.tabs.create({url:chrome.runtime.getURL(path)});
    card.append(h,p,open);grid.append(card);count++;return card;
  }
  try{
    const all=await chrome.storage.local.get(null);
    for(const [key,v] of Object.entries(all)){
      if(!key.startsWith("galleryTask:"))continue;
      if(typeof v?.taskId!=="string"||!/^[-a-zA-Z0-9_:]{3,180}$/.test(v.taskId)||key!=="galleryTask:"+v.taskId||!Array.isArray(v.images)){failures++;continue;}
      let sourceEvidence=[],sourceGallerySnapshot=null,sourceEvidenceAvailable=false;
      try{
        const evidenceSnapshot=await globalThis.JingSouGalleryQuality?.readGalleryDownloadEvidence?.(
          chrome.storage.local,navigator.locks,{taskId:v.taskId,createdAt:v.createdAt,current:()=>true}
        );
        if(evidenceSnapshot){sourceEvidence=evidenceSnapshot.photoEvidence||[];sourceGallerySnapshot=evidenceSnapshot.snapshot;sourceEvidenceAvailable=true;}
      }catch{failures++;}
      const chain=galleryDownloadChain(sourceGallerySnapshot||v,downloadLedger,sourceEvidence,sourceEvidenceAvailable);
      const card=add("具名图库",v.images.length+" 张 · "+galleryRecoveryDetail(v)+" · "+galleryDownloadChainLabel(chain),"gallery.html?task="+encodeURIComponent(v.taskId));
      for(const [engineId,engineStatus] of Object.entries(v.engineStatuses||{})){
        const checkpoint=engineStatus?.recoveryCheckpoint;
        if(!["interrupted","failed","partial"].includes(engineStatus?.status)||checkpoint?.recoveryProofEligible!==true||
           checkpoint.phase!=="page-committed"||checkpoint.cursor?.collectionComplete!==true||
           checkpoint.recoveryState==="committed")continue;
        const resume=document.createElement("button");resume.type="button";
        resume.textContent="只读提交已验证结果 · "+engineId;
        resume.title="只使用已持久化的结果记录；不重传、不导航、不重新采集";
        resume.onclick=async()=>{
          resume.disabled=true;
          status.textContent="正在核对原标签页、Document、上传回执和暂存图片摘要…";
          let messageText="";
          try{
            const result=await chrome.runtime.sendMessage({type:"resumeRetryCheckpoint",taskId:v.taskId,createdAt:v.createdAt,engineId});
            if(!result?.ok)throw Error(result?.error||"只读恢复未通过核验");
            messageText="已提交 "+result.count+" 张已验证结果；未重传、未导航。";
          }catch(error){messageText="恢复已拒绝："+String(error?.message||error);}
          await refreshRecovery();status.textContent=messageText;
        };
        card.append(resume);
      }
    }
  }catch{failures++;}
  try{
    const key="resourceHubAlphaV1Pending",raw=(await chrome.storage.local.get(key))[key],row=JingSouPersistentTaskQueue.resourceInput(raw);
    if(row)add("资源采集检查点",row.progress.completed+"/"+row.progress.total+" 站 · 人工继续","resource/hub.html");
    else if(raw!=null)failures++;
  }catch{failures++;}
  try{
    const key="jingsouV4ReviewGroupsN1",raw=(await chrome.storage.local.get(key))[key];
    if(raw!=null){if(!Array.isArray(raw.groups))throw Error("invalid review groups");for(const g of raw.groups){const row=JingSouPersistentTaskQueue.reviewInput(g);if(row)add("视觉审查组",row.progress.total+" 条 · 独立未核验记录","visual-v4/index.html?group="+encodeURIComponent(row.ownerId));else failures++;}}
  }catch{failures++;}
  try{
    const C=ResourceCollector,rows=C.pausedDraftList((await chrome.storage.local.get(C.LEARN_PAUSED_KEY))[C.LEARN_PAUSED_KEY]);
    for(const row of rows)add("学习器暂停草稿",row.origin+" · "+new Date(row.at).toLocaleString()+" · 手动打开原网址并重新绑定","resource/learner.html");
  }catch{failures++;}
  try{
    const C=ResourceCollector,rows=C.uploadIntentList((await chrome.storage.local.get(C.LEARN_UPLOAD_KEY))[C.LEARN_UPLOAD_KEY]);
    for(const row of rows)add("学习器上传待核对",row.origin+" · "+new Date(row.at).toLocaleString()+" · 原工作台人工核对，不自动重传","resource/learner.html");
  }catch{failures++;}
  try{
    const row=await ResourceAdaptive.readWorkflowTrialCheckpoint(chrome.storage.local);
    if(row&&["running","failed"].includes(row.state))add("行为链试运行待核对",row.site+" · "+row.completed+"/"+row.total+" 页 · 未确认；原工作台只读复核或人工核对，不自动重放","resource/hub.html");
  }catch{failures++;}
  try{
    const key=ResourceHistoryOutbox.SLOT,raw=(await chrome.storage.local.get(key))[key];
    if(raw!=null)add("历史归档待核对","存在补偿记录 · 未核验；请在资源工作台检查提交证据","resource/hub.html");
  }catch{failures++;}
  let index="";
  try{
    const rows=(await JingSouPersistentTaskQueue.list(chrome.storage.local)).entries;
    index="；任务索引 "+rows.length+" 条（"+rows.filter(x=>x.status==="running").length+" 标记运行中，"+rows.filter(x=>x.requiresUserAction).length+" 需人工操作；仅索引，非运行证明）";
  }catch{failures++;}
  status.textContent=count+" 个可定位记录"+index+(failures?"；"+failures+" 类记录未确认或损坏，未覆盖原数据":"")+"。仅导航，不自动执行或上传。";
  $("#refreshRecovery").disabled=false;
}
