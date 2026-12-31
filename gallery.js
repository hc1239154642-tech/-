function galleryGenerationValue(value){
  if(typeof value==="number"&&Number.isSafeInteger(value)&&value>=0)return value;
  if(typeof value==="string"&&Number.isSafeInteger(Number(value))&&Number(value)>=0&&String(Number(value))===value)return Number(value);
  return null;
}
function captureGalleryGeneration(){
 const createdAt=galleryGenerationValue(state.taskCreatedAt);
 return typeof state.taskId==="string"&&state.taskId&&createdAt!==null&&createdAt>0
  ?{taskId:state.taskId,createdAt}:null;
}
function galleryGenerationIsCurrent(generation){
 return !!generation&&generation.taskId===state.taskId&&
  galleryGenerationValue(state.taskCreatedAt)===generation.createdAt;
}
const state = { images: [], visible: [], sameSourceView:false, selected: new Set(), lazyPreview: true, viewerIndex: 0, viewerItems: [], quickFilter: "all", activeEngineId: "", engineCategory: "reverse", sourceImage: "", searchValue: "", engineStatuses: {}, running: false, taskId: "", filterDiagnostics:null, filterExclusions:[] };
const galleryRetryQueue=JingSouGalleryRetryQueue.create({
 onChange:event=>{
  if(state.taskId!==event.taskId||(Number(state.taskCreatedAt)||0)!==event.generation)return;
  const status=$("#galleryRetryQueueStatus");
  const snapshot=galleryRetryQueue.snapshot(event.taskId,event.generation),remaining=snapshot.pending.length;
  syncGalleryCommandButtons(snapshot);
  if(event.phase==="started"){
    status.textContent="正在执行 "+event.engineName+"；等待队列 "+remaining+" 个引擎。";
    $("#summary").textContent=status.textContent;
  }else if(event.phase==="succeeded"){
    status.textContent=event.engineName+" 已完成，采集 "+(event.result?.result?.count??event.result?.count??0)+" 张；剩余 "+remaining+" 个。";
    $("#summary").textContent=status.textContent;
  }else if(event.phase==="failed"){
    status.textContent=event.engineName+" 失败："+event.error+"；继续后续 "+remaining+" 个引擎。";
    $("#summary").textContent=status.textContent;
  }else if(event.phase==="skipped"){
    status.textContent=event.engineName+" 已跳过：原图库、参考图或任务代次已变化。";
    $("#summary").textContent=status.textContent;
  }else if(event.phase==="queued"){
    status.textContent=event.engineName+" 已进入图库重搜队列（第 "+event.position+" 位）；按顺序提交全局调度。";
    $("#summary").textContent=status.textContent;
  }else if(event.phase==="submitted"){
    status.textContent="已向全局任务管理器提交 "+remaining+" 个引擎任务；同一图库保持 FIFO 串行，跨图库共享并发槽位。";
    $("#summary").textContent=status.textContent;
  }else if(event.phase==="paused")status.textContent="当前引擎完成后暂停；队列剩余 "+remaining+" 个。";
  else if(event.phase==="resumed")status.textContent="队列已恢复；剩余 "+remaining+" 个。";
  else if(event.phase==="cancelled")status.textContent=event.active?"已提交引擎已取消或停止；已保留已完成结果。":"已取消尚未提交项："+event.engineName+"。";
  else if(event.phase==="cancelling")status.textContent="正在取消整个重搜任务：已移除本地待提交项 "+(event.pendingCancelled||0)+" 个，正在取消已提交项 "+(event.submittedCancelled||0)+" 个；已完成结果保留。";
  else if(event.phase==="idle"){status.textContent="重搜队列已完成。";void chrome.runtime.sendMessage({type:"closeGalleryRetryGroup",taskId:event.taskId,createdAt:event.generation}).catch(()=>{});}
 }
});
let engineClickTimer = null;
let budgetPage=0;
let budgetEnabled=false;
let virtualEnabled=false,virtualFrame=0,virtualStamp="",masonryPlan=null;
let localHdBusy=false;
let localHdCache=null;
const visualRecords=new Map();
let visualReferenceIdentity="";
const pixelRecords=new Map();
let pixelEpoch=0,pixelBusy=false;
let visualAnalysisInProgress=false;
let galleryKeywordOmitReference=false;
let galleryKeywordCurrentTask="";
let selectionAnchorId=null;
let previousGalleryScroll=0,previousBudgetPage=0;
let visualFirstPending=null;
let visualFirstRecorded=null;
const $ = (selector) => document.querySelector(selector);
function syncGalleryCommandButtons(snapshot){
 const remaining=Array.isArray(snapshot?.pending)?snapshot.pending.length:0;
 const paused=snapshot?.paused===true,cancelling=snapshot?.cancelling===true;
 const states={pause:remaining>0&&!paused&&!cancelling,resume:remaining>0&&paused&&!cancelling,cancel:remaining>0&&!cancelling};
 for(const [id,key] of [["pauseGalleryRetryQueue","pause"],["resumeGalleryRetryQueue","resume"],["cancelGalleryRetryQueue","cancel"]]){
  const button=$("#"+id);if(!button)continue;
  button.disabled=!states[key];button.classList.toggle("is-command-enabled",states[key]);button.classList.toggle("is-command-disabled",!states[key]);
  button.setAttribute("aria-disabled",String(!states[key]));
 }

}
// RC5.2: coalesce fast task snapshot bursts into one frame; do not defer
// explicit user actions, the initial render, or the first-source preview.
let progressiveRenderFrame=0,galleryStorageEpoch=0;
let pageCollectionResumePayload=null;
function syncPageCollectionResume(payload){
 pageCollectionResumePayload=payload&&payload.collectionReceipt?.resumeAvailable===true?payload:null;
 const button=$("#resumePageCollection");if(!button)return;
 const receipt=pageCollectionResumePayload?.collectionReceipt;
 button.hidden=!receipt;button.disabled=false;
 button.textContent=receipt?("从第 "+Math.min(30,(receipt.pageCount||0)+1)+" 页继续采集（已保留 "+(receipt.imageCount||0)+" 张）"):"从中断位置继续采集";
}
function scheduleProgressiveRender(){
 if(progressiveRenderFrame)return;
 progressiveRenderFrame=requestAnimationFrame(()=>{
   progressiveRenderFrame=0;render();
 });
}
function previewFetchPolicy(index,lazyPreview){
 const position=Math.max(0,Math.floor(Number(index)||0));
 return {loading:lazyPreview!==false&&position>=8?"lazy":"eager",
   fetchPriority:position<2?"high":position>=18?"low":"auto",
   decoding:"async"};
}
init();

// Scope is captured before the first await and independent of filters/paging.
function galleryActionImages(scope){
 const all=state.images||[];
 return scope==="all"?all.slice():all.filter(x=>state.selected.has(resultSelectionId(x)));
}
function bindGalleryScope(id,handler,statusId="summary"){
 const button=$("#"+id);
 const invoke=scope=>{if(button.disabled)return;const images=galleryActionImages(scope);if(!images.length){$("#"+statusId).textContent=scope==="selected"?"请先选中需要处理的图片（右击处理当前图集全部图片）":"当前图集没有图片";return;}void handler(scope,images);};
 button.addEventListener("click",()=>invoke("selected"));
 button.addEventListener("contextmenu",event=>{event.preventDefault();if(!button.disabled)invoke("all");});
}
async function init() {
  const taskId = new URLSearchParams(location.search).get("task");
  const key = taskId ? "galleryTask:" + taskId : "extractedImages";
  const data = await chrome.storage.local.get([key, "extractedImages", "lazyPreview", "downloadFormat", "jingsouLearnedPublicSizeRulesV1"]);
  globalThis.JingSouHDRules?.setLearnedSizeRules?.(data.jingsouLearnedPublicSizeRulesV1);
  const extractedImages = data[key] || (data.extractedImages?.taskId === taskId ? data.extractedImages : null);
  const {lazyPreview, downloadFormat} = data;
  if (!extractedImages) return $("#summary").textContent = "没有可显示的图片，请从插件重新提取。";
  syncPageCollectionResume(extractedImages);
  state.images = extractedImages.images || [];
  state.sourceImage = extractedImages.sourceImage || "";
  state.rotationOriginal=extractedImages.rotationOriginal||"";state.initialRotation=extractedImages.rotationInfo||null;state.engineSourceOverrides=extractedImages.engineSourceOverrides||{};
  if(state.initialRotation)$("#galleryAngle").value=state.initialRotation.rotationAngle;
  visualReferenceIdentity=state.sourceImage;
  state.searchValue = extractedImages.searchValue || "";
  state.textConstraints = extractedImages.textConstraints || null;
  // Search terms belong in the live search editor, NOT the publisher-text
  // filter. Auto-filling the filter can hide valid results and falsely show 0.
  // Existing text filtering remains opt-in via the separate toolbar.
  state.engineStatuses = reconcileEngineStatuses(state.images,extractedImages.engineStatuses || {});
  state.engineCategory = normalizeGalleryTaskCategory(extractedImages.engineCategory) || normalizeGalleryTaskCategory(inferEngineCategory(state.engineStatuses)) || "reverse";
  state.running = extractedImages.running === true;
  state.taskId = extractedImages.taskId || "";
  state.taskCreatedAt=galleryGenerationValue(extractedImages.createdAt);
  $("#cancelInitialSearch").addEventListener("click",()=>{
    const button=$("#cancelInitialSearch"),taskId=state.taskId,createdAt=Number(state.taskCreatedAt)||0;
    if(!taskId||!Number.isSafeInteger(createdAt)||createdAt<1)return;
    button.disabled=true;
    void chrome.runtime.sendMessage({type:"cancelInitialSearch",taskId,createdAt}).then(response=>{
      if(response?.ok!==true){button.disabled=false;$("#summary").textContent="取消请求未确认："+(response?.error||"未知错误");return;}
      $("#summary").textContent="已请求取消本次搜索；待执行引擎已停止派发，当前引擎将在安全检查点停止，已完成结果保留。";
    }).catch(error=>{button.disabled=false;$("#summary").textContent="取消请求发送失败："+String(error?.message||error);});
  });
  setupGalleryKeywordBar(state.taskId,state.searchValue,state.engineCategory,state.taskCreatedAt);
  $("#galleryLiveRemoveImage").addEventListener("click",()=>{
    galleryKeywordOmitReference=true;
    $("#galleryLiveRemoveImage").disabled=true;
    $("#galleryLiveKeywordStatus").textContent=
      "本次新搜索已取消附带参考图。原图库图片、历史与当前视觉评分均不删除。";
  });
  $("#galleryLiveSubmit").addEventListener("click",()=>void submitGalleryLiveKeyword());
  $("#pauseGalleryRetryQueue").addEventListener("click",()=>{const taskId=state.taskId,createdAt=Number(state.taskCreatedAt)||0;galleryRetryQueue.pause(taskId,createdAt);void chrome.runtime.sendMessage({type:"pauseGalleryRetryGroup",taskId,createdAt}).catch(()=>{});});
  $("#resumeGalleryRetryQueue").addEventListener("click",()=>{const taskId=state.taskId,createdAt=Number(state.taskCreatedAt)||0;galleryRetryQueue.resume(taskId,createdAt);void chrome.runtime.sendMessage({type:"resumeGalleryRetryGroup",taskId,createdAt}).catch(()=>{});});
  $("#cancelGalleryRetryQueue").addEventListener("click",()=>{
    const result=galleryRetryQueue.cancel(state.taskId,Number(state.taskCreatedAt)||0);
    $("#galleryRetryQueueStatus").textContent=result.accepted?"已请求取消整个重搜任务：取消信号发送至 "+(result.engineIds?.length||0)+" 个已提交引擎；已完成结果保留。":"当前没有可取消的重搜任务。";
    if(result.accepted&&result.engineIds?.length)void Promise.all(result.engineIds.map(engineId=>chrome.runtime.sendMessage({
      type:"cancelGalleryEngineRetry",taskId:state.taskId,createdAt:Number(state.taskCreatedAt)||0,engineId
    }))).then(responses=>{
      const failed=responses.filter(response=>response?.ok!==true);
      if(failed.length)$("#galleryRetryQueueStatus").textContent="部分引擎取消信号未确认（"+failed.length+" 个）；已完成结果保留。";
    }).catch(error=>{$("#galleryRetryQueueStatus").textContent="取消信号发送失败："+String(error?.message||error);});
  });
  $("#galleryLiveKeyword").addEventListener("keydown",event=>{
    if(event.key==="Enter"){event.preventDefault();void submitGalleryLiveKeyword();}
  });
  state.lazyPreview = lazyPreview !== false;
  $("#previewVersion").textContent = "实时预览";
  $("#exportCurrentBugChain").addEventListener("click",exportCurrentBugChain);
  $("#pageInfo").textContent = extractedImages.pageTitle || extractedImages.pageUrl;
  await refreshDownloadAudit();
  $("#verifySavedFile").addEventListener("change", verifySelectedSavedImage);
  renderSourceConsole();
  $("#quickFilters").addEventListener("click", (event) => { const button = event.target.closest("[data-filter]"); if (button) applyGalleryQuickFilter(button.dataset.filter); });
  $("#openFilter").addEventListener("click", () => toggleFilter(true));

  $("#closeFilter").addEventListener("click", () => toggleFilter(false));
  $("#filterBackdrop").addEventListener("click", () => toggleFilter(false));
  $("#applyFilter").addEventListener("click", () => { render(); toggleFilter(false); });
  $("#resetFilter").addEventListener("click", resetFilters);
  $("#resultSort").addEventListener("change", render);
  $("#pixelView").addEventListener("change",event=>{state.pixelView=event.target.checked;if(state.pixelView){state.sameSourceView=false;$("#sameSourceView").checked=false;}render();});
  bindGalleryScope("checkPixelDuplicates",(_,images)=>checkPixelDuplicates(images),"pixelStatus");
  bindGalleryScope("resetPixelEvidence",(scope,images)=>{invalidatePixelEvidence(scope==="all"?null:images);render();},"pixelStatus");
  $("#refreshSearchFeedback").addEventListener("click",refreshSearchFeedback);
  $("#applySearchFeedback").addEventListener("click",applySearchFeedback);
  $("#galleryLiveKeyword").addEventListener("input",refreshSearchFeedback);
  $("#engineStripMode").addEventListener("change",()=>void renderSourceConsole());
  $("#selectAllEngineGroups").addEventListener("click",()=>changeEngineGroupSelection("all"));
  $("#invertEngineGroups").addEventListener("click",()=>changeEngineGroupSelection("invert"));
  $("#clearEngineGroups").addEventListener("click",()=>changeEngineGroupSelection("clear"));
  $("#batchSearchEngineGroups").addEventListener("click",()=>void openSelectedEngineGroups());
  $("#engineStripCategory")?.addEventListener("change",()=>void renderSourceConsole());
  $("#engineStripSearch").addEventListener("input",()=>void renderSourceConsole());
  $("#sameSourceView").addEventListener("change",event=>{
    if(event.target.checked){state.pixelView=false;$("#pixelView").checked=false;}
    state.sameSourceView=event.target.checked;
    render();
  });
  $("#resolutionPreset").addEventListener("change", (event) => { $("#minMegapixels").value = event.target.value; render(); });
  $("#selectVisible").addEventListener("click", selectVisible);
  $("#invertVisible").addEventListener("click", invertVisible);
  $("#showSelectedOnly").addEventListener("click",()=>{if(!state.selectedOnly&&!state.selected.size)return; if(!state.selectedOnly){previousGalleryScroll=window.scrollY;previousBudgetPage=budgetPage;}state.selectedOnly=!state.selectedOnly;budgetPage=state.selectedOnly?0:previousBudgetPage;virtualStamp="";masonryPlan=null;render();window.scrollTo(0,state.selectedOnly?0:previousGalleryScroll);});
  $("#clearSelection").addEventListener("click", () => { state.selected.clear(); selectionAnchorId=null; render(); });
  $("#showAllEngines").addEventListener("click", () => { state.activeEngineId = ""; updateEngineFilter(); render(); });
  $("#layout").addEventListener("change", ()=>{syncGalleryLoading();applyLayout();render();});
  $("#galleryLoadingMode").addEventListener("change",()=>{syncGalleryLoading();budgetPage=0;virtualStamp="";masonryPlan=null;render();});
  syncGalleryLoading();
  $("#thumbSize").addEventListener("change", applyLayout);
  $("#downloadFormat").value = downloadFormat || "original";
  $("#downloadFormat").addEventListener("change", (event) => chrome.storage.local.set({ downloadFormat: event.target.value }));
  $("#searchSelected").addEventListener("click", searchSelected);
  bindGalleryScope("localHdRules",(_,images)=>showLocalHdBatch(images));
  $("#budgetMode").addEventListener("change",event=>{budgetEnabled=event.target.checked;if(budgetEnabled){virtualEnabled=false;$("#virtualMode").checked=false;$("#masonryVirtualMode").checked=false;}budgetPage=0;selectionAnchorId=null;render();});
  $("#virtualMode").addEventListener("change",event=>{virtualEnabled=event.target.checked;if(virtualEnabled){budgetEnabled=false;$("#budgetMode").checked=false;$("#masonryVirtualMode").checked=false;}budgetPage=0;selectionAnchorId=null;virtualStamp="";render();});
  $("#masonryVirtualMode").addEventListener("change",event=>{virtualEnabled=event.target.checked;$("#virtualMode").checked=false;if(virtualEnabled){budgetEnabled=false;$("#budgetMode").checked=false;}budgetPage=0;selectionAnchorId=null;virtualStamp="";masonryPlan=null;render();});
  const scheduleWindow=()=>{if(!virtualEnabled||virtualFrame)return;virtualFrame=requestAnimationFrame(()=>{virtualFrame=0;if(virtualEnabled)renderVirtualWindow(false);});};window.addEventListener("scroll",scheduleWindow,{passive:true});window.addEventListener("resize",scheduleWindow);
  for(const [id,step] of [["#budgetPrev",-1],["#budgetNext",1]])$(id).addEventListener("click",()=>{budgetPage+=step;selectionAnchorId=null;render();$("#grid").scrollIntoView({block:"start"});});

  $("#continueEngineResults").addEventListener("click",()=>void continueSelectedEngine());
  $("#continueEngineResults").addEventListener("contextmenu",event=>{event.preventDefault();void continueTaskEngines();});
  $("#sendToKeyword").addEventListener("click", sendToKeywordSearch);
  bindGalleryScope("calculateVisual",(_,images)=>calculateVisualSimilarity(images),"visualScoreStatus");
  bindGalleryScope("verifyHighResolution",(scope,images)=>verifyHighResolutionSelection(images,scope),"highResolutionStatus");
  $("#migrateSavedPhotoEvidence")?.addEventListener("click",async()=>{
    const button=$("#migrateSavedPhotoEvidence"),status=$("#highResolutionStatus"),taskId=state.taskId,createdAt=state.taskCreatedAt;
    if(button.disabled||state.running||!taskId)return;
    const current=()=>state.taskId===taskId&&state.taskCreatedAt===createdAt&&!state.running;
    button.disabled=true;
    try{
      const preview=await JingSouGalleryQuality.migrateSavedPhotoEvidence(chrome.storage.local,navigator.locks,{taskId,createdAt,current,prepare:true}),label=r=>`匹配 ${r.matched} 项，待修复 ${r.changed} 张、旧回执 ${r.upgraded} 条，未匹配 ${r.unresolved} 项、冲突 ${r.conflicts} 项`;
      if(!current())return;
      status.textContent=label(preview)+(preview.conflicts||preview.unresolved?'；存在冲突或未匹配记录，本次不写入':'');
      if(preview.commit&&confirm(label(preview)+'。仅补齐身份，不删除旧证据，不联网，继续？')){const result=await preview.commit();if(current())status.textContent='历史证据：'+label(result)+(result.applied?'；已回读确认':'；无需写入');}
    }catch(error){if(current())status.textContent='历史证据迁移未确认：'+error.message;}finally{button.disabled=false;}
  });
  let keywordFilterTimer=null;
  $("#keywordFilter").addEventListener("input",()=>{
    clearTimeout(keywordFilterTimer);
    keywordFilterTimer=setTimeout(()=>{render();refreshGalleryTextFilterState();},220);
  });
  $("#keywordAllTerms").addEventListener("change",()=>{render();refreshGalleryTextFilterState();});
  $("#visualRanking").addEventListener("change",()=>{render();refreshGalleryTextFilterState();});
  const popover=$("#galleryTextPopover"),trigger=$("#toggleGalleryText");
  const setOpen=open=>{
    popover.hidden=!open;
    trigger.setAttribute("aria-expanded",String(open));
    if(open)$("#keywordFilter").focus();
    else if(popover.contains(document.activeElement))trigger.focus();
  };
  trigger.addEventListener("click",()=>setOpen(popover.hidden));
  $("#closeGalleryText").addEventListener("click",()=>setOpen(false));
  $("#applyGalleryText").addEventListener("click",()=>{render();refreshGalleryTextFilterState();setOpen(false);});
  $("#clearGalleryText").addEventListener("click",()=>{
    $("#keywordFilter").value="";
    $("#keywordAllTerms").checked=true;
    $("#visualRanking").checked=false;
    $("#visualWeight").value="65";
    $("#visualWeightValue").textContent="65%";
    render();refreshGalleryTextFilterState();
  });
  document.addEventListener("pointerdown",event=>{
    if(!popover.hidden&&!$("#galleryTextToolbar").contains(event.target))setOpen(false);
  });
  document.addEventListener("keydown",event=>{
    if(event.key==="Escape"&&!popover.hidden){event.preventDefault();setOpen(false);}
  });
  refreshGalleryTextFilterState();
  $("#visualWeight").addEventListener("input",()=>{$("#visualWeightValue").textContent=$("#visualWeight").value+"%";render();});
  bindGalleryScope("indexPublisherPages",(_,images)=>indexPublisherPages(null,images),"publisherIndexStatus");
  $("#openGalleryEvidenceMaintenance").addEventListener("click",()=>{const panel=$("#galleryEvidenceMaintenance");panel.open=!panel.open;$("#openGalleryEvidenceMaintenance").setAttribute("aria-expanded",String(panel.open));if(panel.open)panel.querySelector("summary").focus();});
  $("#verifySavedFileAction").addEventListener("click",()=>{const details=$("#downloadDetails");if(details)details.open=true;$("#verifySavedFile").click();});
  const downloadDetails = $("#downloadDetails");
  downloadDetails.addEventListener("pointerenter", event => {
    if (event.pointerType === "mouse") downloadDetails.open = true;
  });
  downloadDetails.addEventListener("pointerleave", () => {
    if (!downloadDetails.matches(":focus-within")) downloadDetails.open = false;
  });
  downloadDetails.addEventListener("focusout", event => {
    if (!downloadDetails.contains(event.relatedTarget) && !downloadDetails.matches(":hover")) downloadDetails.open = false;
  });
  document.addEventListener("pointerdown", event => {
    if (!downloadDetails.contains(event.target)) downloadDetails.open = false;
  });
  $("#download").addEventListener("click", downloadSelected);
  $("#slideshow").addEventListener("click", startSlideshow);
  $("#closeViewer").addEventListener("click", stopSlideshow);
  document.addEventListener("wheel", handleViewerWheel, { passive: false, capture: true });
  document.addEventListener("keydown", event => {
    if ($("#viewer").hidden || !["ArrowUp", "ArrowDown"].includes(event.key)) return;
    event.preventDefault();
    moveViewer(event.key === "ArrowDown" ? 1 : -1);
  });
  $("#galleryLeft").onclick=()=>rotateGallery((state.rotationDraft?.angle??state.initialRotation?.rotationAngle??0)-90);
  $("#galleryRight").onclick=()=>rotateGallery((state.rotationDraft?.angle??state.initialRotation?.rotationAngle??0)+90);
  $("#galleryAngle").addEventListener("keydown",event=>{if(event.key==="Enter"){event.preventDefault();event.stopPropagation();rotateGallery(event.currentTarget.value);}});
  $("#galleryReset").onclick=()=>rotateGallery(0);
  $("#newSearch").addEventListener("click", async () => { try { await chrome.action.openPopup(); } catch { alert("请点击浏览器工具栏中的镜搜图标，选择新的图片。"); } });
  const resumeButton=$("#resumePageCollection");
  resumeButton.addEventListener("click",async()=>{
    const payload=pageCollectionResumePayload,receipt=payload?.collectionReceipt;
    if(!payload||receipt?.resumeAvailable!==true||resumeButton.disabled)return;
    resumeButton.disabled=true;
    try{
      const origin=new URL(receipt.sourceUrl).origin;
      const granted=await chrome.permissions.request({origins:[origin+"/*"]});
      if(!granted)throw Error("未获网页读取权限，未继续采集");
      const response=await chrome.runtime.sendMessage({type:"resumePageImageCollection",extractionId:payload.extractionId,resumeToken:receipt.resumeToken});
      if(!response?.ok)throw Error(response?.error||"分页续采未确认");
      $("#summary").textContent="续采完成：合并后共 "+response.count+" 张图片";
    }catch(error){$("#summary").textContent=String(error?.message||"分页续采失败");}
    finally{resumeButton.disabled=false;}
  });
  bindBoxSelection();
  chrome.storage.onChanged.addListener(handleStorageUpdate);
  render();
  // Cover writes that occurred while initialization awaited settings/audit.
  // Do not overwrite a newer change event with a delayed readback.
  const syncEpoch=galleryStorageEpoch;
  const fresh=await chrome.storage.local.get(key);
  if(syncEpoch===galleryStorageEpoch&&fresh[key])handleStorageUpdate({[key]:{newValue:fresh[key]}},"local");
}

async function refreshDownloadAudit() {
  const {downloadAudit}=await chrome.storage.local.get("downloadAudit");
  showDownloadAudit(downloadAudit);
}
function sniffImageFormat(bytes) {
  const a=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);
  if(a.length>=8 && a[0]===137 && a[1]===80 && a[2]===78 && a[3]===71 &&
    a[4]===13 && a[5]===10 && a[6]===26 && a[7]===10)return "PNG";
  if(a.length>=3 && a[0]===255 && a[1]===216 && a[2]===255)return "JPEG";
  const ascii=(start,len)=>Array.from(a.slice(start,start+len),n=>String.fromCharCode(n)).join("");
  if(a.length>=6 && ["GIF87a","GIF89a"].includes(ascii(0,6)))return "GIF";
  if(a.length>=12 && ascii(0,4)==="RIFF"&&ascii(8,4)==="WEBP")return "WebP";
  if(a.length>=12 && ascii(4,4)==="ftyp" && /^(avif|avis)$/.test(ascii(8,4)))return "AVIF";
  if(a.length>=2 && a[0]===66 && a[1]===77)return "BMP";
  return "";
}
async function verifySelectedSavedImage(event) {
  const file=event.target.files?.[0];
  if(!file)return;
  const output=$("#verifiedFileResult");
  output.textContent="正在从本地文件读取图像信息…";
  let bitmap;
  try {
    const bytes=new Uint8Array(await file.slice(0,32).arrayBuffer());
    const format=sniffImageFormat(bytes);
    if(!format)throw new Error("文件头不属于受支持的图片格式");
    bitmap=await createImageBitmap(file);
    if(!bitmap.width||!bitmap.height)throw new Error("本地图片无法解码");
    const mb=(file.size/1048576).toFixed(2);
    const sha256=file.size<=64*1024*1024&&globalThis.JingSouQualityCore
      ? await JingSouQualityCore.sha256Bytes(await file.arrayBuffer()) : "";
    output.textContent="本地文件已核验：" + format + " · " +
      bitmap.width + " × " + bitmap.height + " px · " + mb +
      " MB · SHA-256 " + (sha256||"未计算（文件超过64MB或加密接口不可用）") +
      "。此为所选磁盘文件的实际字节与解码尺寸，不等于搜索页面标称尺寸。";
  }catch(error){
    output.textContent="本地文件核验失败："+String(error?.message||"图片无法解码");
  }finally{
    bitmap?.close?.();
    event.target.value="";
  }
}

function summarizeDownloadAudit(data) {
  const values=Object.values(data && typeof data==="object"?data:{});
  const counts={queued:0,downloading:0,completed:0,interrupted:0};
  for(const item of values) {
    if(Object.hasOwn(counts,item?.status)) counts[item.status]++;
  }
  return counts;
}
function showDownloadAudit(data) {
  const target=$("#downloadAudit");
  if(!target)return;
  const all=Object.values(data && typeof data==="object"?data:{});
  const records=state.taskId ? all.filter(item=>!item.taskId||item.taskId===state.taskId) : all;
  const stats=summarizeDownloadAudit(Object.fromEntries(records.map((item,index)=>[index,item])));
  const count=Object.values(stats).reduce((a,b)=>a+b,0);
  target.textContent=count ? "下载记录（最近 "+count+" 项） · 已完成 "+stats.completed+
    " · 下载中 "+(stats.queued+stats.downloading)+" · 中断 "+stats.interrupted+
    "。尺寸为下载前已核验像素，已下载文件的实际像素暂无法直接回读。"
    : "尚无镜搜下载任务";
  renderRecoveryActions(all);
}
function recoveryOptionsFor(record, currentTaskId, images) {
  if(record?.status!=="interrupted" || !record.resultId || !record.taskId ||
     record.taskId!==currentTaskId) return null;
  const image=images.find(item=>resultSelectionId(item)===record.resultId);
  if(!image)return null;
  const original=image.originalCandidateUrl||image.originalUrl||"";
  const preview=image.url||"";
  const usable=value=>isImageHttpUrl(value)||/^data:image\//i.test(value);
  return {image,
    original:usable(original)?original:"",
    preview:usable(preview)?preview:"",
    failureCategory:record.failureCategory||"DOWNLOAD_INTERRUPTED"};
}
function describeRecoveryFailure(category) {
  return ({
    ACCESS_DENIED:"访问被拒绝，可能是 401/403 或防盗链",
    REMOTE_UNAVAILABLE:"远程原图地址不可用或资源已下线",
    NETWORK_ERROR:"网络连接中断或请求超时",
    LOCAL_FILE_ERROR:"本地保存文件失败",
    CANCELED:"下载已取消",
    DOWNLOAD_INTERRUPTED:"下载中断，原因未明确"
  })[category]||"下载中断";
}
async function rereadGalleryDownloadImages(images){
  const Q=JingSouGalleryQuality,taskId=state.taskId,createdAt=galleryGenerationValue(state.taskCreatedAt);
  const current=()=>createdAt!==null&&state.taskId===taskId&&galleryGenerationValue(state.taskCreatedAt)===createdAt;
  const evidence=await Q.readGalleryDownloadEvidence(chrome.storage.local,navigator.locks,{taskId,createdAt,current});
  if(!evidence||!current())return null;
  const receipts=new Map(evidence.photoEvidence.map(row=>[row.evidenceId,row]));
  const rows=[];
  for(const image of images){
    const fresh=Q.currentComparisonCard(evidence.snapshot.images,String(resultSelectionId(image)),Q.comparisonCardIdentity(image));
    if(!fresh||fresh.url!==image.url||getImageSourcePage(fresh)!==getImageSourcePage(image)||
       (fresh.originalCandidateUrl||fresh.originalUrl||"")!==(image.originalCandidateUrl||image.originalUrl||""))return null;
    if(fresh.photoEvidenceSyncStatus==="synced"&&!Q.photoEvidenceMatchesImage(fresh,receipts.get(fresh.photoEvidenceId),{taskId,createdAt}))
      rows.push({...fresh,photoEvidenceSyncStatus:"not-synced",photoEvidenceId:""});
    else rows.push(fresh);
  }
  return current()?rows:null;
}
function renderRecoveryActions(records) {
  const panel=$("#downloadRecovery");
  if(!panel)return;
  panel.replaceChildren();
  // One visible entry per result ID; historical attempts stay in downloadAudit.
  const latest=new Map();
  for(const record of records) {
    if(record?.taskId!==state.taskId||!record.resultId)continue;
    const prior=latest.get(record.resultId);
    if(!prior||Number(record.updatedAt||0)>Number(prior.updatedAt||0)||
       (record.updatedAt===prior.updatedAt&&Number(record.id)>Number(prior.id)))latest.set(record.resultId,record);
  }
  const relevant=[...latest.values()]
    .filter(item=>recoveryOptionsFor(item,state.taskId,state.images))
    .sort((a,b)=>Number(b.updatedAt||0)-Number(a.updatedAt||0));
  if(!relevant.length){panel.hidden=true;return;}
  panel.hidden=false;
  panel.append(Object.assign(document.createElement("strong"),{
    textContent:"失败任务 · 同图合并显示 · 原图重试不自动降低画质"
  }));
  const selected=new Map();
  const toolbar=document.createElement("div");toolbar.className="recovery-item";
  const retrySelected=document.createElement("button");
  retrySelected.type="button";retrySelected.textContent="仅重试勾选原图";
  retrySelected.disabled=true;
  retrySelected.addEventListener("click",async()=>{
    const list=[...selected.values()];
    if(!list.length)return;
    if(!confirm("确认重新提交 "+list.length+" 项原图下载？不会自动降级为预览图。"))return;
    retrySelected.disabled=true;
    try{
      const generation=captureGalleryGeneration();
      if(!generation)throw Error("图库任务代次无效，请刷新后重试");
      const fresh=await rereadGalleryDownloadImages(list.map(o=>o.image));
      if(!fresh||fresh.length!==list.length||!galleryGenerationIsCurrent(generation))throw Error("图库来源或任务代次已变化，请刷新后重试");
      const images=list.map((o,index)=>{
        const image=fresh[index],original=image.originalCandidateUrl||image.originalUrl||"";
        if(original!==o.original)throw Error("原图候选已变化，请刷新后重试");
        return {...image,downloadUrl:original,taskId:generation.taskId,taskCreatedAt:generation.createdAt,requestedQuality:"original-retry",retryMode:"original"};
      });
      if(!galleryGenerationIsCurrent(generation))throw Error("图库任务代次已变化，请刷新后重试");
      const response=await chrome.runtime.sendMessage({type:"downloadImages",images});
      $("#summary").textContent=response?.ok
        ? "原图重试已提交 "+(response.queued||0)+" 项；跳过正在下载 "+(response.skippedDuplicates||0)+" 项"
        : response?.error||"批量重试提交失败";
    }catch(error){$("#summary").textContent=String(error?.message||"重试失败");}
    finally{retrySelected.disabled=false;selected.clear();refreshDownloadAudit();}
  });
  toolbar.append(retrySelected);panel.append(toolbar);
  for(const record of relevant.slice(0,200)){
    const options=recoveryOptionsFor(record,state.taskId,state.images);
    const line=document.createElement("div");line.className="recovery-item";
    if(options.original){
      const check=document.createElement("input");check.type="checkbox";
      check.setAttribute("aria-label","选择重试原图 "+record.resultId);
      check.addEventListener("change",()=>{
        if(check.checked)selected.set(record.resultId,options);else selected.delete(record.resultId);
        retrySelected.disabled=selected.size===0;
      });
      line.append(check);
    }
    const info=document.createElement("span");
    info.textContent="图片 "+record.resultId+" · "+describeRecoveryFailure(options.failureCategory);
    line.append(info);
    if(options.original){
      const retry=document.createElement("button");retry.type="button";
      retry.textContent="重试原图";
      retry.addEventListener("click",()=>retryFailedImage(options.image,options.original,"original",retry));
      line.append(retry);
    }
    if(options.preview&&options.preview!==options.original){
      const fallback=document.createElement("button");fallback.type="button";
      fallback.textContent="改用预览图（可能降低画质）";
      fallback.addEventListener("click",()=>retryFailedImage(options.image,options.preview,"preview",fallback));
      line.append(fallback);
    }
    panel.append(line);
  }
  if(relevant.length>200)panel.append(Object.assign(document.createElement("span"),{
    textContent:"当前显示最近 200 项失败任务，请按搜索任务分批处理。"
  }));
}
async function retryFailedImage(image,url,mode,button) {
  if(mode==="preview" && !confirm("预览图可能低于原图清晰度，确定单独下载预览图吗？"))return;
  button.disabled=true;
  try {
    const generation=captureGalleryGeneration();
    if(!generation)throw Error("图库任务代次无效，请刷新后重试");
    const [fresh]=await rereadGalleryDownloadImages([image])||[];
    if(!fresh||!galleryGenerationIsCurrent(generation))throw Error("图库来源或任务代次已变化，请刷新后重试");
    const expectedUrl=mode==="preview"?fresh.url:(fresh.originalCandidateUrl||fresh.originalUrl||"");
    if(expectedUrl!==url)throw Error("重试图片地址已变化，请刷新后重试");
    if(!galleryGenerationIsCurrent(generation))throw Error("图库任务代次已变化，请刷新后重试");
    const response=await chrome.runtime.sendMessage({type:"downloadImages",images:[{
      ...fresh,downloadUrl:url,taskId:generation.taskId,taskCreatedAt:generation.createdAt,
      requestedQuality:mode==="preview"?"explicit-preview-fallback":"original-retry",
      retryMode:mode
    }]});
    $("#summary").textContent=response?.ok && response.queued
      ? "已提交"+(mode==="preview"?"预览图":"原图")+"重试；旧失败记录保留供对照"
      : response?.error||"重新下载失败";
  }catch(error) {
    $("#summary").textContent=String(error?.message||"重试失败");
  }finally{button.disabled=false;}
}

function handleStorageUpdate(changes, areaName) {
  if(areaName==="local"&&changes.jingsouLearnedPublicSizeRulesV1){globalThis.JingSouHDRules?.setLearnedSizeRules?.(changes.jingsouLearnedPublicSizeRulesV1.newValue);document.querySelector("#localHdDialog")?.remove();document.querySelector("#localHdBatchDialog")?.remove();}
  if (areaName !== "local") return;
  if(changes.reverseEngineOrder||changes.reverseBrandOrder||changes.customEngines||changes.enabled||changes.hiddenEngineKeys||changes.keywordGroups||changes.keywordBuiltinGroups){
    void renderSourceConsole();
  }
  if (changes.downloadAudit) {
    showDownloadAudit(changes.downloadAudit.newValue);
  }
  const requestedTask = new URLSearchParams(location.search).get("task");
  const next = (requestedTask && changes["galleryTask:" + requestedTask]?.newValue) || changes.extractedImages?.newValue;
  if (!next || (requestedTask && next.taskId !== requestedTask)) return;
  galleryStorageEpoch++;
  syncPageCollectionResume(next);
  invalidatePixelEvidence(null,{images:next.images||[],taskId:next.taskId||"",createdAt:galleryGenerationValue(next.createdAt)});
  const prevEngineSignature=sourceConsoleSignature(state);
  const nextGeneration=galleryGenerationValue(next.createdAt);
  const generationChanged=(next.taskId||"")!==state.taskId||nextGeneration!==galleryGenerationValue(state.taskCreatedAt);
  if(generationChanged){
    state.selected.clear();state.selectedOnly=false;selectionAnchorId=null;state.activeEngineId="";
    budgetPage=0;previousBudgetPage=0;previousGalleryScroll=0;virtualStamp="";masonryPlan=null;
    state.rotationDraft=null;$("#galleryAngle").value=next.rotationInfo?.rotationAngle||0;
  }else if(state.selected.size||selectionAnchorId){
    // Selection belongs to a unique card, not merely its reusable result ID.
    // Ignore presentation/verification enrichment, but never transfer a
    // selection to another preview, engine, source or candidate URL.
    const tracked=new Set(state.selected);
    if(selectionAnchorId)tracked.add(selectionAnchorId);
    const signature=image=>JSON.stringify([image.resultId||"",image.engineId||"",image.url||"",image.sourcePage||"",
      image.sourcePages||[],image.originalUrl||"",image.originalCandidateUrl||"",image.originalCandidateUrls||[],
      (Array.isArray(image.variants)?image.variants:[]).map(v=>typeof v==="string"?v:v?.url||"")]);
    const index=rows=>{const found=new Map();for(const image of rows){const id=resultSelectionId(image);if(tracked.has(id))found.set(id,found.has(id)?null:signature(image));}return found;};
    const before=index(state.images),after=index(next.images||[]);
    const unchanged=id=>typeof before.get(id)==="string"&&before.get(id)===after.get(id);
    for(const id of state.selected)if(!unchanged(id))state.selected.delete(id);
    if(selectionAnchorId&&!unchanged(selectionAnchorId))selectionAnchorId=null;
  }
  state.images = next.images || [];
  // Retain visual evidence only for the same task, selection key and exact URL.
  const currentVisualKeys=new Map();for(const image of state.images){const key=resultSelectionId(image);if(key)currentVisualKeys.set(key,currentVisualKeys.has(key)?null:String(image.url||image.originalUrl||""));}
  if(generationChanged)visualRecords.clear();
  for(const [key,record] of visualRecords)if(record.taskId!==(next.taskId||state.taskId)||record.url!==currentVisualKeys.get(key))visualRecords.delete(key);
  if(Object.prototype.hasOwnProperty.call(next,"sourceImage"))state.sourceImage=String(next.sourceImage||"");
  else if(generationChanged)state.sourceImage="";
  if(state.sourceImage!==visualReferenceIdentity){visualRecords.clear();visualReferenceIdentity=state.sourceImage;$("#visualScoreStatus").textContent="参考图已变化，需要重新进行视觉评分";}
  state.rotationOriginal=next.rotationOriginal||"";state.initialRotation=next.rotationInfo||null;state.engineSourceOverrides=next.engineSourceOverrides||{};
  if(Object.prototype.hasOwnProperty.call(next,"searchValue"))state.searchValue=String(next.searchValue??"");
  else if(generationChanged)state.searchValue="";
  if(Object.prototype.hasOwnProperty.call(next,"textConstraints"))state.textConstraints=next.textConstraints;
  else if(generationChanged)state.textConstraints=null;
  state.engineStatuses = reconcileEngineStatuses(state.images,next.engineStatuses || {});
  state.engineCategory = normalizeGalleryTaskCategory(next.engineCategory) || normalizeGalleryTaskCategory(state.engineCategory) || normalizeGalleryTaskCategory(inferEngineCategory(state.engineStatuses)) || "reverse";
  state.running = next.running === true;
  state.taskId = next.taskId || "";
  state.taskCreatedAt=nextGeneration;
  setupGalleryKeywordBar(state.taskId,state.searchValue,state.engineCategory,state.taskCreatedAt);
  globalThis.JingSouGalleryKeywordSecond?.invalidate?.();
  if(prevEngineSignature!==sourceConsoleSignature(state))void renderSourceConsole();
  if(state.engineCategory==="keyword")refreshSearchFeedback(true);
  renderReferencePreview();
  $("#pageInfo").textContent = next.pageTitle || next.pageUrl || "实时搜索结果";
  const pages=Object.values(state.engineStatuses).filter(x=>x.page).map(x=>x.name+" "+x.page+(x.maxPages?"/"+x.maxPages:"")+(x.batchMode==="load-more"||x.batchMode==="infinite-scroll"?" 批次":" 页"));
  $("#refreshState").textContent = pages.length ? "自动续采："+pages.join(" · ").slice(0,145) : `已更新 ${new Date(next.updatedAt || Date.now()).toLocaleTimeString()}`;
  applyEngineStatuses();
  scheduleProgressiveRender();
}

// A text-only task has no reference image. Never substitute a result card.
async function rotateGallery(angle){
  if(state.rotationBusy||!state.sourceImage||state.engineCategory!=="reverse")return;
  const task=state.taskId,generation=Number(state.taskCreatedAt)||0,source=state.sourceImage;state.rotationBusy=true;
  const current=()=>state.taskId===task&&(Number(state.taskCreatedAt)||0)===generation&&state.sourceImage===source;
  try{const original=state.rotationDraft?.source===source?state.rotationDraft.original:state.rotationOriginal||await readGalleryImage(source);
    const result=await JingSouImageRotation.rotate(original,angle);
    if(!current())return;
    state.rotationDraft={...result,source,original,task,generation};$("#galleryAngle").value=result.angle;
    renderReferencePreview();$("#summary").textContent=`旋转 ${result.angle}° · 右键单站重搜使用此图；未重搜的引擎与视觉评分仍使用原任务参考图`;
  }catch(e){if(current())$("#summary").textContent=e.message;}finally{state.rotationBusy=false;}
}
function renderReferencePreview(){
  const preview=$("#sourcePreview"),status=$("#sourcePreviewStatus");
  const source=String(state.sourceImage||"");
  const textOnly=normalizeGalleryTaskCategory(state.engineCategory)==="keyword";
  if(state.rotationDraft&&(state.rotationDraft.source!==source||state.rotationDraft.task!==state.taskId||state.rotationDraft.generation!==(Number(state.taskCreatedAt)||0))){state.rotationDraft=null;$("#galleryAngle").value=0;}
  $("#galleryRotation").hidden=textOnly||!source;
  const display=state.rotationDraft?.dataUrl||source||(!textOnly?(state.images[0]?.originalUrl||state.images[0]?.url||""):"");
  if(!display){
    preview.removeAttribute("src");preview.hidden=true;
    status.textContent=textOnly?"纯关键词搜索 · 无参考图片":"当前无参考图片";
    status.hidden=false;
    return;
  }
  if(preview.getAttribute("src")===display)return;
  preview.hidden=true;status.hidden=false;status.textContent="正在读取参考图片…";
  preview.onload=()=>{
    if(preview.getAttribute("src")!==display)return;
    preview.hidden=false;status.hidden=true;
  };
  preview.onerror=()=>{
    if(preview.getAttribute("src")!==display)return;
    preview.hidden=true;status.hidden=false;
    status.textContent="参考图片读取失败；原搜索记录保留，请重新选择参考图。";
  };
  preview.src=display;
  if(preview.complete&&preview.naturalWidth>0)preview.onload();
}
// R3.8: identity comes from the configured engine ID, not detected page language.
function galleryRegionIdentity(engine){
  const id=String(engine?.id||"");
  let region="",m;
  if((m=/^google-(?:lens(?:-([a-z]{2}))?|(?:([a-z]{2})-)?images)$/.exec(id)))region=m[1]||m[2]||"int";
  else if((m=/^bing-(?:visual|images)(?:-([a-z]{2}))?$/.exec(id)))region=m[1]||"int";
  else if((m=/^yandex(?:-([a-z]{2}))?(?:-images)?$/.exec(id)))region=m[1]||"int";
  else if((m=/^pinterest-lens(?:-([a-z]{2}))?$/.exec(id)))region=m[1]||"in";
  if(region==="uk"&&!id.startsWith("pinterest"))region="gb";
  let host="",localHost="";
  try{host=new URL(engine.home||engine.template).hostname;}catch{}
  const googleLocalHosts={"google-lens":"www.google.com","google-lens-hk":"www.google.com.hk","google-lens-jp":"www.google.co.jp","google-lens-uk":"www.google.co.uk","google-lens-de":"www.google.de","google-lens-fr":"www.google.fr","google-lens-ca":"www.google.ca","google-lens-au":"www.google.com.au"};
  if(Object.hasOwn(googleLocalHosts,id))localHost=googleLocalHosts[id];
  else if(id==="yandex-kz"||id==="yandex-kz-reverse-images")localHost="yandex.kz";
  return {region:region.toUpperCase(),host,localHost};
}

let sourceConsoleEpoch=0;
const sourceConsoleOpen=new Map();
const sourceConsoleSelectedGroups=new Set();
let sourceConsoleGroupRows=new Map();
let sourceConsoleSelectionContext="";
let sourceConsoleGroupsReady=false;
function engineGroupSelectionContext(categoryMode){
 return JSON.stringify([String(state.taskId||""),Number(state.taskCreatedAt)||0,String(state.engineCategory||""),String(categoryMode||"task")]);
}
function clearEngineGroupSelection(context){
 sourceConsoleSelectedGroups.clear();
 sourceConsoleSelectionContext=context;
 for(const checkbox of document.querySelectorAll("#engineStrip [data-engine-group-select]")){
  checkbox.setAttribute("aria-checked","false");
  checkbox.textContent="";
 }
 updateEngineGroupBatchControls();
}
function updateEngineGroupBatchControls(){
 const toolbar=$("#engineGroupBatchControls");if(!toolbar)return;
 const mode=$("#engineStripMode")?.value||"";
 const grouped=mode==="all"||mode==="task"||mode==="unified";
 const entries=[...sourceConsoleGroupRows.entries()];
 const selected=entries.filter(([key])=>sourceConsoleSelectedGroups.has(key));
 const count=selected.reduce((total,[,items])=>total+items.length,0);
 for(const id of ["#selectAllEngineGroups","#invertEngineGroups","#clearEngineGroups","#batchSearchEngineGroups"]){
  const control=$(id);if(control)control.disabled=!sourceConsoleGroupsReady||!entries.length;
 }
 for(const checkbox of document.querySelectorAll("#engineStrip [data-engine-group-select]"))checkbox.disabled=!sourceConsoleGroupsReady;
 toolbar.hidden=!grouped||!entries.length;
 $("#batchSearchEngineGroups").disabled=!sourceConsoleGroupsReady||!selected.length;
 $("#engineGroupBatchStatus").textContent=`已选 ${selected.length}/${entries.length} 个分组 · ${count} 个搜索引擎`;
}
function changeEngineGroupSelection(action){
 if(!sourceConsoleGroupsReady)return;
 const keys=[...sourceConsoleGroupRows.keys()];
 if(action==="all")for(const key of keys)sourceConsoleSelectedGroups.add(key);
 else if(action==="clear")for(const key of keys)sourceConsoleSelectedGroups.delete(key);
 else if(action==="invert")for(const key of keys){if(sourceConsoleSelectedGroups.has(key))sourceConsoleSelectedGroups.delete(key);else sourceConsoleSelectedGroups.add(key);}
 for(const checkbox of document.querySelectorAll("#engineStrip [data-engine-group-select]")){const checked=sourceConsoleSelectedGroups.has(checkbox.dataset.engineGroupSelect);checkbox.setAttribute("aria-checked",String(checked));checkbox.textContent=checked?"✓":"";}
 updateEngineGroupBatchControls();
}
async function openSelectedEngineGroups(){
 if(!sourceConsoleGroupsReady)return false;
 const currentContext=engineGroupSelectionContext($("#engineStripCategory")?.value||"task");
 if(currentContext!==sourceConsoleSelectionContext){
  sourceConsoleGroupRows=new Map();
  clearEngineGroupSelection(currentContext);
  $("#summary").textContent="当前任务或搜索类别已变化，旧分组选项已清除，请重新选择";
  void renderSourceConsole();
  return false;
 }
 const selected=[...sourceConsoleGroupRows.entries()].filter(([key])=>sourceConsoleSelectedGroups.has(key));
 const names=selected.map(([,items])=>items[0]?.brand||"").filter(Boolean);
 const engines=[...new Map(selected.flatMap(([,items])=>items).map(engine=>[engine.id,engine])).values()];
 if(!engines.length){$("#summary").textContent="请先选择一个或多个搜索网站分组";return false;}
 return openEngineGroup("批量分组搜索"+(names.length?" · "+[...new Set(names)].join("、"):""),engines);
}
function sourceConsoleSignature(s){return JSON.stringify([s.taskId,s.taskCreatedAt??null,s.engineCategory,savedGallerySources(s,[]).map(x=>[x.id,x.name]).sort((a,b)=>a[0].localeCompare(b[0]))]);}
// Saved bookmark and retired sources are not members of the executable registry.
// Show only existing task identities; a local filter must never admit them to search.
function savedGallerySources(s,catalog){
 const known=new Set((Array.isArray(catalog)?catalog:[]).map(e=>e.id)),rows=new Map();
 const add=(id,name)=>{if(typeof id!=="string"||!id||id.length>512||known.has(id)||/[\x00-\x1f\x7f]/.test(id))return;const old=rows.get(id),label=typeof name==='string'&&name.trim()?name.trim().slice(0,180):'';if(!old||old.name===id&&label)rows.set(id,{id,name:label||id});};
 for(const [id,status] of Object.entries(s.engineStatuses||{}))add(id,status?.name);
 for(const image of s.images||[])add(image?.engineId,image?.engineName||image?.sourceEngineNames?.[0]);
 return [...rows.values()];
}
function gallerySourceMatches(image,s){
 if(!s.activeEngineId)return true;
 if(image.engineId)return image.engineId===s.activeEngineId;
 const active=(s.engineCatalog||ENGINE_CATALOG).find(e=>e.id===s.activeEngineId);
 return !!active&&((image.sourceEngines||[]).includes(active.name)||image.sourceEngine===active.name);
}
function bindEngineTileGestures(button,engine){
 const canCollect=()=>engine.registryClass!=="candidate"&&engine.registryStatus!=="pending-review"&&!isCustomReverseEngine(engine);
 const schedule=action=>{
   const taskId=state.taskId,createdAt=state.taskCreatedAt;
   engineClickTimer=setTimeout(()=>{engineClickTimer=null;if(button.isConnected&&state.taskId===taskId&&state.taskCreatedAt===createdAt)void action(engine);},240);
 };
 button.addEventListener("click",event=>{
   clearTimeout(engineClickTimer);
   // A combined modifier is intentionally inert; do not guess which action
   // the user intended when Shift and Ctrl are held together.
   if(event.shiftKey&&event.ctrlKey){event.preventDefault();return;}
   if(event.shiftKey){event.preventDefault();if(canCollect()&&(event.detail||1)===1)void collectExistingEngineFromGallery(engine,true);return;}
   const count=event.detail||1;
   if(count===1)schedule(filterEngine);
 });
 button.addEventListener("dblclick",event=>{
   event.preventDefault();clearTimeout(engineClickTimer);
   if(!event.shiftKey&&!event.ctrlKey&&(event.detail||2)===2&&button.isConnected)void openEnginePage(engine);
 });
 button.addEventListener("contextmenu",event=>{
   clearTimeout(engineClickTimer);
   // Shift+right remains the browser's native context menu; the extension
   // does not bind that gesture to any action.
   if(event.shiftKey)return;
   // Suppress the native menu only for the two explicit extension actions.
   event.preventDefault();
   if(event.ctrlKey){if(canCollect())void collectExistingEngineFromGallery(engine,false);return;}
   void retryEngine(engine);
 });
}

async function openEngineGroup(name,items){
 const taskId=state.taskId,createdAt=Number(state.taskCreatedAt)||0;
 const sourceImage=state.sourceImage,searchValue=state.searchValue,selected=JSON.stringify([...state.selected]),running=state.running;
 const current=()=>!!taskId&&Number.isSafeInteger(createdAt)&&createdAt>0&&state.taskId===taskId&&(Number(state.taskCreatedAt)||0)===createdAt&&
  sourceImage===state.sourceImage&&searchValue===state.searchValue&&selected===JSON.stringify([...state.selected])&&running===state.running;
 if(!current()){$("#summary").textContent="当前图库没有有效任务，无法把搜索页加入原分组";return false;}
 const engines=(Array.isArray(items)?items:[]).filter(engine=>engine&&typeof engine.id==="string"&&
  engine.registryClass!=="candidate"&&engine.registryStatus!=="pending-review"&&
  ["reverse","keyword"].includes(normalizeGalleryTaskCategory(engine.category)))
  .map(engine=>({...engine,category:normalizeGalleryTaskCategory(engine.category)}));
 if(!engines.length){$("#summary").textContent="当前分组没有可打开的搜索引擎";return false;}
 const buckets=new Map();let accepted=0,failed=0;
 for(const engine of engines){
  if(!current())return false;
  if(!isCustomReverseEngine(engine)&&["reverse","keyword"].includes(engine.category)){
   try{
    const focus=await chrome.runtime.sendMessage({type:"focusGalleryEnginePage",taskId,createdAt,engineId:engine.id});
    if(!current())return false;
    if(focus?.ok&&(focus.focused||focus.busy)){accepted++;continue;}
    if(!focus?.ok){failed++;continue;}
   }catch{failed++;continue;}
  }
  const key=[isCustomReverseEngine(engine)?"custom":"builtin",engine.category,engine.mode||"default"].join(":");
  if(!buckets.has(key))buckets.set(key,[]);
  buckets.get(key).push(engine);
 }
 if(state.running&&buckets.size){
  failed+=[...buckets.values()].reduce((n,rows)=>n+rows.length,0);
  $("#summary").textContent="当前任务仍在执行：已聚焦 "+accepted+" 个已有搜索页；其余 "+failed+" 个入口待任务完成后打开，避免产生未登记标签页";
  return false;
 }
 const labels={reverse:"以图搜图",keyword:"关键词"};
 for(const rows of buckets.values()){
  if(!current())return false;
  const engine=rows[0];let value="";
  try{value=await galleryEngineValue(engine);}catch{value="";}
  if(!current())return false;
  if(!value){failed+=rows.length;continue;}
  try{
   let response,opened=0;
   if(isCustomReverseEngine(engine)){
    response=await chrome.runtime.sendMessage({type:"openCustomReverseSearches",engineIds:rows.map(row=>row.id),
     value,taskId,createdAt,groupTitle:"镜搜 · "+String(name||"搜索引擎")+" · "+(labels[engine.category]||engine.category)});
    if(response?.ok===true&&Array.isArray(response.results))
     opened=response.results.filter(row=>!["failed","cancelled"].includes(row.status)).length;
   }else{
    const prepared=rows.map(row=>asGalleryUploadEngine(row,value));
    response=await chrome.runtime.sendMessage({type:"openSearches",engines:prepared,value,taskId,
     groupTitle:String(name||"搜索引擎")+" · "+(labels[engine.category]||engine.category),background:false});
    if(response?.ok===true)opened=Math.max(0,Math.min(rows.length,Number(response.count)||0));
   }
   if(!current())return false;
   accepted+=opened;failed+=rows.length-opened;
  }catch{failed+=rows.length;}
 }
 if(!current())return false;
 $("#summary").textContent="分组“"+String(name||"")+"”：已打开或聚焦 "+accepted+"/"+engines.length+
  " 个搜索页"+(failed?"；未完成 "+failed+" 个，其他引擎独立继续":"")+"；同类别、同交接模式批量建页并保留各自引擎身份";
 return failed===0;
}
function textTaskCategory(mode,taskCategory){
 if(mode==="reverse")return "reverse";
 if(mode==="keyword"||mode==="text"||mode==="design")return "keyword";
 return normalizeGalleryTaskCategory(taskCategory)||"reverse";
}
function renderPendingGalleryCandidateReview(category,query,settings,catalog){
 const panel=$("#galleryPendingCandidateReview");
 const summary=$("#galleryPendingCandidateSummary");
 const groupHost=$("#galleryPendingCandidateGroups");
 const status=$("#galleryPendingCandidateStatus");
 if(!panel||!summary||!groupHost)return;
 const registry=globalThis.JingSouEngineRegistry;
 const assignments=settings.keywordBuiltinGroups&&typeof settings.keywordBuiltinGroups==="object"?settings.keywordBuiltinGroups:{};
 const validCategory=category==="reverse"||category==="keyword";
 const candidates=validCategory&&Array.isArray(registry?.pendingCandidates)
  ?registry.pendingCandidates.filter(row=>
    row?.category===category&&row.registryStatus==="pending-review"&&
    row.enabled===false&&row.executable===false&&
    !(typeof registry.isDeleted==="function"&&registry.isDeleted(row.id,state.hiddenEngineKeys)))
  :[];
 const groupFor=row=>{
  const assigned=typeof row.groupPath==="string"&&row.groupPath.trim()?row.groupPath:assignments[row.id];
  return typeof assigned==="string"&&assigned.trim()&&assigned!=="未分组"?assigned:"待分组候选";
 };
 const visible=candidates.filter(row=>{
  const group=groupFor(row);
  return !query||[row.name,row.id,row.region,group].some(value=>String(value||"").toLocaleLowerCase().includes(query));
 });
 panel.hidden=visible.length===0;
 groupHost.replaceChildren();
 if(!visible.length)return;
 summary.textContent="| 待审核候选 · "+(category==="reverse"?"以图搜图":"关键词")+" "+visible.length+" 项";
 const order=globalThis.JingSouKeywordGroupOrder?.normalize?.(
  Array.isArray(settings.keywordGroups)?settings.keywordGroups:[],
  [...catalog,...candidates],
  assignments
 )||[];
 const grouped=new Map(order.map(name=>[name,[]]));
 for(const row of visible){
  const name=groupFor(row);
  if(!grouped.has(name))grouped.set(name,[]);
  grouped.get(name).push(row);
 }
 for(const [name,rows] of grouped){
  if(!rows.length)continue;
  const details=document.createElement("details");
  details.className="gallery-pending-candidate-group";
  const heading=document.createElement("summary");
  heading.textContent=name+"（"+rows.length+"）";
  const list=document.createElement("div");
  list.className="gallery-pending-candidate-list";
  for(const row of rows){
   const item=document.createElement("div");
   item.className="gallery-pending-candidate";
   const info=document.createElement("span");
   info.className="gallery-pending-candidate-info";
   const title=document.createElement("strong");
   title.textContent=String(row.name||row.id);
   const meta=document.createElement("small");
   meta.textContent=[row.region,row.mode==="manual"?"人工交接候选":row.mode==="research"?"研究候选":"待核验","未启用","不进入正式任务"].filter(Boolean).join(" · ");
   info.append(title,meta);
   if(row.note)info.title=String(row.note);
   const open=document.createElement("button");
   open.type="button";
   open.className="gallery-pending-candidate-open";
   open.textContent="打开官网人工核验";
   let safeHref="";
   try{
    const url=new URL(row.home||"");
    if(url.protocol==="https:"&&!url.username&&!url.password&&!url.port&&url.hostname)safeHref=url.href;
   }catch{}
   open.disabled=!safeHref;
   open.addEventListener("click",()=>{
    const live=registry.pendingCandidates.find(candidate=>candidate.id===row.id);
    if(!live||live.registryStatus!=="pending-review"||live.enabled!==false||live.executable!==false)return;
    try{
     const url=new URL(live.home||"");
     if(url.protocol!=="https:"||url.username||url.password||url.port||!url.hostname)throw Error("候选官网地址未通过 HTTPS 校验");
     void chrome.tabs.create({url:url.href,active:true}).then(()=>{
      if(status)status.textContent="已打开「"+String(live.name||live.id)+"」官网人工核验页；未启动自动搜索或上传，也未改变任务、分组和启用状态。";
     }).catch(error=>{if(status)status.textContent="打开候选官网失败："+String(error?.message||error);});
    }catch(error){if(status)status.textContent=String(error?.message||error);}
   });
   item.append(info,open);
   list.append(item);
  }
  details.append(heading,list);
  groupHost.append(details);
 }
 if(status)status.textContent="候选仅作独立人工核验入口；不进入正式引擎目录、批量派发、重试、续采或成功统计。";
}
async function renderSourceConsole() {
  const epoch=++sourceConsoleEpoch;
  sourceConsoleGroupsReady=false;
  updateEngineGroupBatchControls();
  const pendingHost=$("#engineStrip");
  if(pendingHost){pendingHost.inert=true;pendingHost.setAttribute("aria-busy","true");}
  const selectionContext=engineGroupSelectionContext($("#engineStripCategory")?.value||"task");
  if(selectionContext!==sourceConsoleSelectionContext)clearEngineGroupSelection(selectionContext);
  renderReferencePreview();
  const settings = await chrome.storage.local.get(["enabled", "customEngines", "reverseEngineOrder", "reverseBrandOrder", "hiddenEngineKeys","keywordGroups","keywordBuiltinGroups"]);
  if(epoch!==sourceConsoleEpoch)return;
  const catalog=JingSouKeywordEngineSelection.prepareCatalog(
    ENGINE_CATALOG,
    settings.customEngines,
    ["reverse","keyword"]
  ).filter(engine=>engine.registryClass!=="candidate"&&engine.registryStatus!=="pending-review");
  const reverseEngines=JingSouReverseBrand.flatten(
    catalog.filter(engine=>engine.category==="reverse"),
    settings.reverseEngineOrder,
    settings.reverseBrandOrder
  );
  const keywordEngines=JingSouReverseBrand.arrangeKeywordEngines(
    catalog.filter(engine=>engine.category==="keyword"),
    settings.reverseBrandOrder,
    settings.reverseEngineOrder
  );
  state.engineCatalog=[
    ...reverseEngines.map(id=>catalog.find(engine=>engine.id===id)).filter(Boolean),
    ...keywordEngines
  ];
  const categoryMode=$("#engineStripCategory")?.value||"task";
  const category=textTaskCategory(categoryMode,state.engineCategory);
  const keywordTask=category==="keyword";
  const reverseTask=category==="reverse";
  const legacyKeywordEnabled=Array.isArray(settings.enabled?.keyword)?settings.enabled.keyword:
    (Array.isArray(settings.enabled?.design)?settings.enabled.design:
     (Array.isArray(DEFAULT_ENABLED.keyword)?DEFAULT_ENABLED.keyword:(DEFAULT_ENABLED.design||[])));
  const enabled = keywordTask?legacyKeywordEnabled:
    settings.enabled?.[category==="task"?normalizeGalleryTaskCategory(state.engineCategory):category]||DEFAULT_ENABLED[category==="task"?normalizeGalleryTaskCategory(state.engineCategory):category]||[];
  const taskModeOption=$("#engineStripMode")?.querySelector('option[value="task"]');
  if(taskModeOption)taskModeOption.textContent=categoryMode==="task"?"当前任务 · 分组":"已启用 · 分组";
  state.hiddenEngineKeys=jingsouNormalizeHiddenKeys(settings.hiddenEngineKeys);
  const resetHiddenFilter=!!state.activeEngineId&&jingsouEngineHidden(state.activeEngineId,state.hiddenEngineKeys);
  if(resetHiddenFilter)state.activeEngineId="";
  state.enabledReverse = [...(settings.enabled?.reverse || DEFAULT_ENABLED.reverse)].filter(id=>!jingsouEngineHidden(id,state.hiddenEngineKeys));
  $("#showAllEngines").hidden = !state.activeEngineId;
  const host=$("#engineStrip"),mode=$("#engineStripMode").value;
  sourceConsoleGroupRows=new Map();
  const query=String($("#engineStripSearch")?.value||"").trim().toLocaleLowerCase();
  const expandedKey=key=>mode+":"+key;
  const isOpen=(key,fallback)=>query?true:(sourceConsoleOpen.get(expandedKey(key))??fallback);
  function remember(key,value){if(!query)sourceConsoleOpen.set(expandedKey(key),value);}

  const currentIds=new Set([...Object.keys(state.engineStatuses||{}),...state.images.map(i=>i.engineId).filter(Boolean),state.activeEngineId].filter(Boolean));
  const rows=jingsouVisibleEngines(state.engineCatalog,state.hiddenEngineKeys).filter(engine=>
    (keywordTask?engine.category==="keyword":reverseTask?engine.category==="reverse":category==="task"?engine.category===normalizeGalleryTaskCategory(state.engineCategory):engine.category===category)&&
    (mode!=='task'||(categoryMode==="task"?(currentIds.size?currentIds.has(engine.id):enabled.includes(engine.id)):enabled.includes(engine.id))));
  const matches=(e,group='')=>!query||[e.name,e.id,jingsouEngineBrand(e),galleryRegionIdentity(e).region,group].some(v=>String(v||'').toLocaleLowerCase().includes(query));
  function makeTile(engine){
    const button = document.createElement("button"); button.className = `engine-tile${enabled.includes(engine.id) ? " active" : ""}`; button.title = isCustomReverseEngine(engine) ? `${engine.name} · 单击筛选 · 双击打开 · 右击重新搜索` : engine.category==="reverse"||engine.category==="keyword" ? `${engine.name} · 单击筛选 · 双击打开 · 右击重新搜索 · Ctrl+右击采集当前页 · Shift+左击续采已打开的结果页 · Shift+右击保留浏览器菜单` : `${engine.name} · 单击筛选 · 双击打开 · 右击重新搜索`; button.type = "button";
    const icon = jingsouEngineIcon(engine);
    if (icon) { const image = document.createElement("img"); image.src = icon; image.alt = engine.name; button.append(image); }
    else { const fallback = document.createElement("span"); fallback.textContent = engine.name.slice(0, 1); button.append(fallback); }
    button.dataset.engineId = engine.id;
    const identity=galleryRegionIdentity(engine);
    if(identity.region)button.dataset.region=identity.region;
    button.setAttribute("aria-label",`${engine.name}${identity.region?`（${identity.region}）`:""}`);
    button.dataset.baseTitle=[engine.name,identity.region?"地区配置："+identity.region:"",identity.host?"配置域名："+identity.host:"",identity.localHost&&identity.localHost!==identity.host?"本地上传入口："+identity.localHost:"",button.title.slice(engine.name.length).replace(/^ · /,"")].filter(Boolean).join(" | ");
    button.title=button.dataset.baseTitle;
    button.classList.toggle("selected-engine", state.activeEngineId === engine.id);
    button.setAttribute("aria-pressed",String(state.activeEngineId === engine.id));
    bindEngineTileGestures(button,engine);
    return button;
  }
  function grid(items){const el=document.createElement('div');el.className='engine-folder-grid';el.append(...items.map(makeTile));return el;}
  let brandPanelSerial=0;
  function brands(items,key){
    const grouped=new Map();for(const e of items){const name=jingsouEngineBrand(e);if(!grouped.has(name))grouped.set(name,[]);grouped.get(name).push(e);}
    const box=document.createElement('div');box.className='engine-brand-grid';
    let rowCards=[],rowPanels=[];
    for(const [name,es] of grouped){
      const brandKey=JSON.stringify([key,name]),button=document.createElement('button');button.type='button';button.className='engine-brand-card';button.dataset.brandKey=brandKey;
      const icon=jingsouEngineIcon(es[0]);if(icon){const image=document.createElement('img');image.src=icon;image.alt='';button.append(image);}else{const fallback=document.createElement('span');fallback.className='engine-brand-fallback';fallback.textContent=name.slice(0,1);button.append(fallback);}
      const label=document.createElement('span');label.className='engine-brand-name';label.textContent=name;
      const count=document.createElement('span');count.className='engine-brand-count';count.textContent=es.length+' 个入口';
      const status=document.createElement('span');status.className='engine-brand-status';status.setAttribute('aria-hidden','true');button.append(label,count,status);
      const panel=document.createElement('div');panel.className='engine-brand-panel';panel.dataset.brandPanel=brandKey;
      panel.id='engineBrandPanel-'+epoch+'-'+(++brandPanelSerial);
      // The expanded region list spans the card grid.
      const setOpen=open=>{panel.hidden=!open;button.setAttribute('aria-expanded',String(open));};
      panel.append(grid(es));button.setAttribute('aria-controls',panel.id);setOpen(isOpen(brandKey,false));
      button.addEventListener('click',()=>{const open=panel.hidden;setOpen(open);remember(brandKey,open);});
      rowCards.push(button);rowPanels.push(panel);
      if(rowCards.length===3){box.append(...rowCards,...rowPanels);rowCards=[];rowPanels=[];}
    }
    box.append(...rowCards,...rowPanels);
    return box;
  }
  function unifiedBrands(items){
    const grouped=new Map();
    // Preserve the already-computed brand order and each brand's configured
    // regional engine order; do not sort or rebuild the catalog here.
    for(const engine of items){
      const name=jingsouEngineBrand(engine);
      if(!grouped.has(name))grouped.set(name,[]);
      grouped.get(name).push(engine);
    }
    const bar=document.createElement("div");
    bar.className="engine-unified-bar";
    bar.setAttribute("role","group");
    bar.setAttribute("aria-label","按品牌排列的地区搜索引擎");
    for(const [name,engines] of grouped){
      const section=document.createElement("section");
      section.className="engine-unified-brand";
      section.dataset.brandName=name;
      const heading=document.createElement("div");
      heading.className="engine-unified-brand-heading";
      const icon=jingsouEngineIcon(engines[0]);
      if(icon){
        const image=document.createElement("img");
        image.className="engine-unified-brand-icon";
        image.src=icon;image.alt="";
        heading.append(image);
      }else{
        const fallback=document.createElement("span");
        fallback.className="engine-unified-brand-fallback";
        fallback.textContent=name.slice(0,1);
        heading.append(fallback);
      }
      const label=document.createElement("span");
      label.className="engine-unified-brand-label";
      label.textContent=name;
      heading.append(label);
      const list=document.createElement("div");
      list.className="engine-unified-engine-list";
      for(const engine of engines){
        const tile=makeTile(engine);
        tile.classList.add("engine-unified-tile");
        const identity=galleryRegionIdentity(engine);
        const region=document.createElement("span");
        region.className="engine-unified-region";
        region.textContent=identity.region||"默认";
        tile.append(region);
        list.append(tile);
      }
      section.append(heading,list);
      bar.append(section);
    }
    return bar;
  }

  function folder(name,key,items,open,showEngines=true){
    const row=document.createElement("div");row.className="engine-folder-row";
    const el=document.createElement('details');el.dataset.folder=key;el.className='engine-folder';el.open=isOpen(key,open);
    const title=document.createElement('summary');const label=document.createElement('span');label.className='engine-group-name';label.textContent=name;const count=document.createElement('span');count.className='engine-group-count';count.textContent=items.length+' 项';title.append(label,count);
    const select=document.createElement("button");select.type="button";select.className="engine-group-select";select.dataset.engineGroupSelect=JSON.stringify([category,name]);select.setAttribute("role","checkbox");select.setAttribute("aria-label","选择分组 "+name);select.setAttribute("aria-checked",String(sourceConsoleSelectedGroups.has(select.dataset.engineGroupSelect)));select.textContent=sourceConsoleSelectedGroups.has(select.dataset.engineGroupSelect)?"✓":"";select.addEventListener("click",event=>{event.preventDefault();event.stopPropagation();if(!sourceConsoleGroupsReady)return;const checked=!sourceConsoleSelectedGroups.has(select.dataset.engineGroupSelect);if(checked)sourceConsoleSelectedGroups.add(select.dataset.engineGroupSelect);else sourceConsoleSelectedGroups.delete(select.dataset.engineGroupSelect);select.setAttribute("aria-checked",String(checked));select.textContent=checked?"✓":"";updateEngineGroupBatchControls();});sourceConsoleGroupRows.set(select.dataset.engineGroupSelect,items);
    const actions=document.createElement('div');actions.className='engine-folder-actions';
    const openButton=document.createElement('button');openButton.type='button';openButton.className='engine-folder-open';openButton.textContent='打开本组搜索页（'+items.length+'）';
    openButton.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();if(!sourceConsoleGroupsReady||engineGroupSelectionContext($("#engineStripCategory")?.value||"task")!==selectionContext){void renderSourceConsole();return;}void openEngineGroup(name,items);});
    actions.append(openButton);
    const content=showEngines?brands(items,key):document.createElement('p');
    if(!showEngines){content.className='engine-folder-note';content.textContent='本组地区入口已集中显示在上方品牌栏';}
    el.append(title,actions,content);row.append(select,el);
    title.addEventListener('click',()=>remember(key,!el.open));return row;
  }

  if(mode==='unified'){
    const visibleRows=rows.filter(e=>matches(e));
    // Keep existing site-group selection and batch dispatch visible below the
    // brand rail. Group contents stay collapsed to avoid duplicate visible tiles.
    const groups=new Map(JingSouKeywordGroupOrder.normalize(settings.keywordGroups,catalog,settings.keywordBuiltinGroups).map(name=>[name,[]]));
    for(const engine of visibleRows){
      const name=jingsouManagedSiteGroup(engine,settings.keywordBuiltinGroups,ENGINE_CATALOG)||'未分组';
      if(!groups.has(name))groups.set(name,[]);
      groups.get(name).push(engine);
    }
    const groupPanel=document.createElement("section");
    groupPanel.className="engine-unified-groups";
    const groupHeading=document.createElement("p");
    groupHeading.className="engine-unified-groups-heading";
    groupHeading.textContent="网站分组 · 可勾选批量搜索";
    groupPanel.append(groupHeading,...[...groups].filter(([,items])=>items.length)
      .map(([name,items],i)=>folder(name,'group:'+name,items,i===0,false)));
    host.replaceChildren(unifiedBrands(visibleRows),groupPanel);
  }else if(mode==='flat')host.replaceChildren(grid(rows.filter(e=>matches(e))));else if(mode==='brand')host.replaceChildren(brands(rows.filter(e=>matches(e)),'brand'));else{
    const groups=new Map(JingSouKeywordGroupOrder.normalize(settings.keywordGroups,catalog,settings.keywordBuiltinGroups).map(name=>[name,[]]));for(const e of rows){const name=jingsouManagedSiteGroup(e,settings.keywordBuiltinGroups,ENGINE_CATALOG)||'未分组';if(!groups.has(name))groups.set(name,[]);if(matches(e,name))groups.get(name).push(e);}
    host.replaceChildren(...[...groups].filter(([,es])=>es.length).map(([name,es],i)=>folder(name,'group:'+name,es,i<2||es.some(e=>e.id===state.activeEngineId))));
  }
  const saved=savedGallerySources(state,state.engineCatalog).filter(e=>!query||[e.name,e.id].some(v=>v.toLocaleLowerCase().includes(query)));
  if(saved.length){
    const panel=document.createElement('section');panel.className='engine-folder saved-source-panel';
    const heading=document.createElement('p');heading.className='engine-group-name';heading.textContent='已保存来源 · 仅筛选';panel.append(heading);
    const owner=state.taskId,generation=state.taskCreatedAt;
    for(const source of saved){
      const button=document.createElement('button');button.type='button';button.className='engine-tile active saved-source-tile';button.dataset.engineId=source.id;button.dataset.baseTitle=source.name+' | 仅筛选已保存结果；请在资源工作台重搜或补采';button.title=button.dataset.baseTitle;button.textContent=source.name;
      button.classList.toggle('selected-engine',state.activeEngineId===source.id);button.setAttribute('aria-pressed',String(state.activeEngineId===source.id));
      button.addEventListener('click',event=>{if(event.detail>1||!button.isConnected||state.taskId!==owner||state.taskCreatedAt!==generation)return;filterEngine(source);});
      button.addEventListener('contextmenu',event=>event.preventDefault());panel.append(button);
    }
    host.append(panel);
  }
  if(!host.querySelector('[data-engine-id]')){const empty=document.createElement('p');empty.className='engine-empty';empty.textContent='没有匹配的搜索引擎';host.replaceChildren(empty);}
  renderPendingGalleryCandidateReview(category,query,settings,catalog);
  if(host){host.inert=false;host.removeAttribute("aria-busy");}
  sourceConsoleGroupsReady=true;
  updateEngineGroupBatchControls();
  applyEngineStatuses();
  if(resetHiddenFilter)render();
}

// Explicit opt-in: index a small number of publisher pages after host permission.
// Never request cookies, follow redirects, bypass login, or visit unlisted links.
async function indexPublisherPages(onlyUrls=null,scopeImages=null){
  const button=$("#indexPublisherPages"),status=$("#publisherIndexStatus");
  const taskId=state.taskId,createdAt=Number(state.taskCreatedAt)||0;
  if(button.disabled)return;
  const scopeKeys=scopeImages?new Map(scopeImages.map(x=>[resultSelectionId(x),String(x.url||"")])):null;
  const sourceImages=scopeImages||state.images;
  const sources=Array.isArray(onlyUrls)?onlyUrls:sourceImages.map(getImageSourcePage);
  const eligible=[...new Set(sources.filter(Boolean))].filter(raw=>Boolean(JingSouGalleryQuality.publicHttpsUrl(raw)));
  const unindexed=new Set(sourceImages.filter(x=>!(x.sourcePageIndexedUrls||[]).includes(getImageSourcePage(x))).map(getImageSourcePage));
  const fresh=eligible.filter(url=>unindexed.has(url));
  if(!fresh.length){status.textContent=eligible.length?"当前范围来源网页已索引":"无可索引的 HTTPS 来源网页";return;}
  // Rotate past unsuccessful sources instead of trapping every later batch
  // behind the same first six origins. Counts are session-only, not evidence.
  const generation=JSON.stringify([taskId,createdAt]);
  if(indexPublisherPages.progress?.generation!==generation)indexPublisherPages.progress={generation,attempts:new Map()};
  const progress=indexPublisherPages.progress,ranked=[...fresh].sort((a,b)=>(progress.attempts.get(a)||0)-(progress.attempts.get(b)||0));
  const origins=[],allowed=[];
  for(const url of ranked){const origin=new URL(url).origin+"/*";if(!origins.includes(origin)){if(origins.length>=6)continue;origins.push(origin);}allowed.push(url);if(allowed.length>=12)break;}
  const current=()=>state.taskId===taskId&&(Number(state.taskCreatedAt)||0)===createdAt;
  // Lock before requesting permission: a second click cannot start a second batch.
  button.disabled=true;
  let granted=false;
  try{granted=await chrome.permissions.request({origins});}
  catch(error){if(current())status.textContent="来源网站权限申请失败："+String(error.message||error);button.disabled=false;return;}
  if(!granted||!current()){if(current())status.textContent="未授予网站权限；未读取来源页";button.disabled=false;return;}
  let indexed=0,skipped=0;
  const records=new Map();
  try{
    for(const url of allowed){
      if(!current())return;
      progress.attempts.set(url,(progress.attempts.get(url)||0)+1);
      try{
        const controller=new AbortController();
        const timer=setTimeout(()=>controller.abort(),8000);
        try{
          const response=await fetch(url,{credentials:"omit",redirect:"manual",
            referrerPolicy:"no-referrer",cache:"no-store",signal:controller.signal});
          if(!response.ok||!(response.headers.get("content-type")||"").toLowerCase().includes("text/html"))
            throw Error("NOT_HTML");
          if(Number(response.headers.get("content-length")||0)>512*1024)throw Error("TOO_LARGE");
          const reader=response.body?.getReader();if(!reader)throw Error("NO_BODY");
          const decoder=new TextDecoder();let html="",total=0;
          try{
            for(;;){
              const part=await reader.read();if(part.done)break;
              total+=part.value.byteLength;if(total>512*1024)throw Error("TOO_LARGE");
              html+=decoder.decode(part.value,{stream:true});
            }
            html+=decoder.decode();
          }finally{await reader.cancel().catch(()=>{});}
          const doc=new DOMParser().parseFromString(html,"text/html");
          const title=String(doc.querySelector("title")?.textContent||"").trim().slice(0,200);
          const meta=String(doc.querySelector('meta[name="description"]')?.getAttribute("content")||"").trim();
          doc.querySelectorAll("script,style,noscript,template,nav,footer,header,form").forEach(node=>node.remove());
          const text=(doc.querySelector("main,article")||doc.body)?.textContent||"";
          records.set(url,{title,sourceText:(meta+" "+text).replace(/\s+/g," ").trim().slice(0,1200)});
          indexed++;
        }finally{clearTimeout(timer);}
      }catch{skipped++;}
      if(!current())return;
      status.textContent="已索引 "+indexed+" 页，跳过 "+skipped+" 页（最多 12 个来源）";
    }
    if(records.size){
      if(!current())return;
      const committed=await JingSouGalleryQuality.commitGalleryEvidence(chrome.storage.local,navigator.locks,{taskId,createdAt,current:()=>state.taskId===taskId&&(Number(state.taskCreatedAt)||0)===createdAt,transform:rows=>rows.map(image=>{
        if(scopeKeys&&(!scopeKeys.has(resultSelectionId(image))||scopeKeys.get(resultSelectionId(image))!==String(image.url||"")))return image;
        const pages=[image.sourcePage,...(image.sourcePages||[])];
        const matched=pages.filter(page=>records.has(page));
        if(!matched.length)return image;
        const titles={...(image.sourcePageTitles||{})},texts=[image.sourceText||""];
        for(const page of matched){
          const item=records.get(page);
          if(item.title)titles[page]=item.title;
          if(item.sourceText)texts.push(item.sourceText);
        }
        return {...image,sourcePageTitles:titles,
          sourcePageTitle:titles[image.sourcePage]||image.sourcePageTitle||"",
          sourcePageIndexedUrls:[...new Set([...(image.sourcePageIndexedUrls||[]),...matched])].slice(0,20),
          sourceText:[...new Set(texts.filter(Boolean))].join(" ").slice(0,1800)};
      })});
      if(!committed){if(current())status.textContent+="；任务已变化，未写入";return;}
      if(state.taskId!==taskId||(Number(state.taskCreatedAt)||0)!==createdAt)return;
      const images=committed.images;
      invalidatePixelEvidence(null,{images,taskId,createdAt});clearSearchFeedback();state.images=images;render();
      status.textContent="已索引 "+indexed+" 个来源页，跳过 "+skipped+" 个；范围内尚有 "+Math.max(0,fresh.length-indexed)+" 个待索引（分批处理）。";
    }else if(current())status.textContent="本批未取得来源证据；尚有 "+fresh.length+" 个待索引，再次点击优先处理尚未尝试的来源。";
  }catch(error){if(current())status.textContent="索引中断："+String(error.message||error);}
  finally{button.disabled=false;}
}

// Browser user-click initiation. Probe a bounded set of previews and reference.
// A decoded image must have readable pixels; any failed fetch is UNVERIFIED.
function imageOrigin(url){const u=JingSouGalleryQuality.publicHttpsUrl(url);return u?u.origin+"/*":"";}
function originalCandidateOrigins(images){const origins=new Set();for(const image of images||[]){const selected=JingSouGalleryQuality.chooseOriginalCandidate(image);for(const url of selected.urls||[]){const origin=imageOrigin(url);if(origin)origins.add(origin);}}return [...origins];}
async function requestOriginalCandidateOrigins(images){const origins=originalCandidateOrigins(images);if(origins.length&&!await chrome.permissions.request({origins}))throw Error("未获准读取原图候选站点；照片证据未更新");return origins;}
async function pixelDescriptor(raw,decodeFrame,hd=false){
 const byteLimit=hd?16*1024*1024:6*1024*1024;
 const u=String(raw||"");
 const inline=u.startsWith("data:image/");
 // Bound inline payload strings before fetch materializes a second byte copy.
 // Percent-encoded data URLs can expand to 3x their decoded byte length.
 if(inline&&u.length>byteLimit*3+4096)throw Error("TOO_LARGE");
 if(!inline&&!imageOrigin(u))throw Error("INVALID_IMAGE_URL");
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),7500);
 try{
  const response=await fetch(u,{credentials:"omit",referrerPolicy:"no-referrer",redirect:"manual",
   cache:"no-store",signal:controller.signal});
  if(!response.ok||!(response.headers.get("content-type")||"").toLowerCase().startsWith("image/"))
    throw Error("NOT_IMAGE");
  if(Number(response.headers.get("content-length")||0)>byteLimit)throw Error("TOO_LARGE");
  const reader=response.body?.getReader();if(!reader)throw Error("NO_BODY");
  const chunks=[];let bytes=0;
  try{
    for(;;){
      const {done,value}=await reader.read();if(done)break;
      bytes+=value.byteLength;
      if(bytes>byteLimit)throw Error("TOO_LARGE");
      chunks.push(value);
    }
  }finally{await reader.cancel().catch(()=>{});}
  if(!bytes)throw Error("EMPTY_IMAGE");
  const blob=new Blob(chunks,{type:response.headers.get("content-type")||"image/jpeg"});
  // Every consumer (visual scoring, duplicate evidence and HD comparison) must
  // preflight the encoded raster before the browser allocates a decoded bitmap.
  // SVG and unknown containers are deliberately excluded from pixel analysis.
  const dimensions=JingSouPixelsV3.rasterSize(new Uint8Array(await blob.arrayBuffer()));
  const valid=hd?JingSouHDRules.validDimensions:JingSouPixelsV3.validDimensions;
  if(!dimensions||!valid(...dimensions))throw Error("UNSUPPORTED_OR_OVERSIZE_RASTER");
  const bitmap=await createImageBitmap(blob);
  try{
   if(!valid(bitmap.width,bitmap.height))throw Error("OVERSIZE_DECODED_RASTER");
   if(typeof decodeFrame==="function")return await decodeFrame(bitmap);
   const canvas=document.createElement("canvas");canvas.width=36;canvas.height=32;
   const ctx=canvas.getContext("2d",{willReadFrequently:true});
   if(!ctx)throw Error("CANVAS_UNAVAILABLE");
   // Keep original aspect ratio: stretching a portrait into the landscape
   // sample would fabricate spatial similarity. Letterbox rather than crop.
   const rect=JingSouVisualScore.fitRect(bitmap.width,bitmap.height,canvas.width,canvas.height);
   /* Keep letterbox alpha transparent; V3 records it as coverage evidence. */
   ctx.drawImage(bitmap,rect.x,rect.y,rect.width,rect.height);
   return JingSouVisualScore.features(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height);
  }finally{bitmap.close();}
 }finally{clearTimeout(timer);}
}
function invalidatePixelEvidence(images=null,snapshot=null){
 // Metadata-only writes (source index, original verification and history
 // migration) must not discard independent session preview pixel evidence.
 // A task generation change or a changed/ambiguous preview fails closed.
 if(snapshot&&snapshot.taskId===state.taskId&&Number(snapshot.createdAt)===Number(state.taskCreatedAt||0)){
  const map=rows=>{const out=new Map();for(const row of rows){const id=resultSelectionId(row);if(!id)continue;const sig=JSON.stringify([String(row.url||row.originalUrl||""),row.engineId||"",Number(row.width)||0,Number(row.height)||0,Number(row.bytes)||0]);out.set(id,out.has(id)?null:sig);}return out;};
  const prior=map(state.images||[]),next=map(snapshot.images||[]);
  const stale=id=>!prior.get(id)||prior.get(id)!==next.get(id);
  let removed=0;for(const [id,record] of pixelRecords){if(stale(id)||record.taskId!==snapshot.taskId||record.url!==JSON.parse(next.get(id))[0]){pixelRecords.delete(id);removed++;}}
  if(removed||[...prior.keys()].some(stale)){
   pixelEpoch++;
   $("#pixelStatus").textContent=`预览身份变化，已清除 ${removed} 条失效像素证据；其余 ${pixelRecords.size} 条保留。`;
  }
  return;
 }
 pixelEpoch++;
 if(images){for(const x of images)pixelRecords.delete(resultSelectionId(x));}
 else pixelRecords.clear();
 $("#pixelStatus").textContent=images?`已清除所选 ${images.length} 张图片的像素证据；其余证据保留。`:"当前图集像素核验证据已清除；请重新核验。";
}
async function checkPixelDuplicates(scopeImages=null){
 if(pixelBusy)return;
 const button=$("#checkPixelDuplicates"),status=$("#pixelStatus"),epoch=pixelEpoch,taskId=state.taskId;
 const targets=JingSouPixelsV3.plan(state.images,scopeImages?new Set(scopeImages.map(resultSelectionId)):state.selected,pixelRecords);
 if(!targets.length){status.textContent=pixelRecords.size>=JingSouPixelsV3.MAX_RECORDS?"已达本会话240条像素证据上限；其他图片未核验，可按范围清除后继续。":"当前范围没有新的可核验卡片；可清除证据重新核验。";return;}
 pixelBusy=true;button.disabled=true;
 const current=()=>epoch===pixelEpoch&&taskId===state.taskId;
 const pending=new Map();let success=0,failed=0;
 try{
  const origins=[...new Set(targets.map(x=>imageOrigin(x.url)).filter(Boolean))];
  if(origins.length&&!await chrome.permissions.request({origins}))throw Error("未授权读取图片；未修改原始数据");
  for(const target of targets){
   if(!current())throw Error("图库已更新，旧核验取消");
   let fingerprint="",near=null;
   try{
    if(!origins.includes(imageOrigin(target.url)))throw Error("UNSUPPORTED_URL");
    fingerprint=await pixelDescriptor(target.url,async bitmap=>{
     if(!JingSouPixelsV3.validDimensions(bitmap.width,bitmap.height))throw Error("PIXEL_LIMIT");
     const canvas=document.createElement("canvas");canvas.width=bitmap.width;canvas.height=bitmap.height;
     const ctx=canvas.getContext("2d",{willReadFrequently:true});if(!ctx)throw Error("CANVAS_UNAVAILABLE");
     ctx.drawImage(bitmap,0,0);const data=ctx.getImageData(0,0,bitmap.width,bitmap.height).data;
     return {fingerprint:await JingSouPixelsV3.fingerprint(bitmap.width,bitmap.height,data,crypto.subtle),near:typeof JingSouNearV3!=="undefined"?JingSouNearV3.describe(bitmap.width,bitmap.height,data):null};
    });
    if(typeof fingerprint==="object"&&fingerprint){near=fingerprint.near;fingerprint=fingerprint.fingerprint;}
   }catch{fingerprint="";near=null;}
   if(!current())throw Error("图库已更新，旧核验取消");
   if(fingerprint)success++;else failed++;
   pending.set(target.key,{url:target.url,taskId,fingerprint,near});
   status.textContent=`本批像素核验：${success} 成功、${failed} 未核验`;
  }
  if(!current())throw Error("图库已更新，旧核验取消");
  for(const [key,record] of pending)pixelRecords.set(key,record);
  status.textContent=`本批 ${success} 成功、${failed} 未核验；操作范围 ${scopeImages?.length??state.images.length} 张，本会话已尝试 ${pixelRecords.size} 张（最多240条，每批12张；再次点击续批）。仅核验解码预览帧，不代表原图一致。`;
  render();
 }catch(error){status.textContent=String(error.message||error);}
 finally{pixelBusy=false;button.disabled=false;}
}

async function calculateVisualSimilarity(scopeImages=null){
 if(visualAnalysisInProgress)return;
 visualAnalysisInProgress=true;
 const status=$("#visualScoreStatus"),button=$("#calculateVisual");
 button.disabled=true;
 const source=String(state.sourceImage||"");
 const taskId=state.taskId,createdAt=Number(state.taskCreatedAt)||0;
 const scope=scopeImages||(state.selected.size?state.images.filter(x=>state.selected.has(resultSelectionId(x))):state.visible.length?state.visible:state.images);
 const generation=JSON.stringify([taskId,createdAt,source]);
 if(calculateVisualSimilarity.progress?.generation!==generation)calculateVisualSimilarity.progress={generation,attempts:new Map()};
 const progress=calculateVisualSimilarity.progress;
 const urlOf=x=>String(x.url||x.originalUrl||"");
 const identity=(key,url)=>{const rows=state.images.filter(x=>resultSelectionId(x)===key);return !!key&&rows.length===1&&urlOf(rows[0])===url;};
 const scopeIdentity=new Map();for(const image of state.images){const key=resultSelectionId(image);if(key)scopeIdentity.set(key,scopeIdentity.has(key)?null:urlOf(image));}
 const pendingTargets=scope.map(image=>({key:resultSelectionId(image),url:urlOf(image)})).filter(({key,url})=>{const r=visualRecords.get(key);return !!key&&scopeIdentity.get(key)===url&&(!r||r.taskId!==taskId||r.createdAt!==createdAt||r.url!==url);});
 const unique=new Map(pendingTargets.map(x=>[x.key,x]));
 const attemptKey=x=>JSON.stringify([x.key,x.url]);
 const ranked=[...unique.values()].sort((a,b)=>(progress.attempts.get(attemptKey(a))||0)-(progress.attempts.get(attemptKey(b))||0));
 const sourceOrigin=imageOrigin(source),origins=sourceOrigin?[sourceOrigin]:[],candidates=[];
 for(const x of ranked){const origin=imageOrigin(x.url);if(!origin&&!x.url.startsWith("data:image/"))continue;if(origin&&!origins.includes(origin)){if(origins.length>=20)continue;origins.push(origin);}candidates.push(x);if(candidates.length>=20)break;}
 const current=()=>state.sourceImage===source&&state.taskId===taskId&&(Number(state.taskCreatedAt)||0)===createdAt;
 let success=0,failed=0;
 const pending=new Map();
 try{
  if(!taskId||!Number.isSafeInteger(createdAt)||createdAt<1)throw Error("当前图库任务缺少有效创建代次；视觉评分未核验");
  if(!source)throw Error("缺少参考图；无法计算视觉相似度");
  if(!candidates.length){status.textContent=scope.length?"当前范围没有新的可读取候选；已有评分保留，重复身份及不支持地址不计为已核验。":"没有候选图片";return;}
  // Request permission directly from user click, BEFORE any awaited processing.
  if(origins.length){
   let granted=false;
   try{granted=await chrome.permissions.request({origins});}catch{}
   if(!current())throw Error("搜索任务/参考图已变化，取消旧评分");
   if(!granted)throw Error("未授权读取图片像素，候选保持视觉未核验");
  }
  const reference=await pixelDescriptor(source);
  if(!current())throw Error("搜索任务/参考图已变化，取消旧评分");
  for(const {key,url} of candidates){
   if(!current())throw Error("搜索任务/参考图已变化，取消旧评分");
   if(!identity(key,url)){failed++;continue;}
   progress.attempts.set(attemptKey({key,url}),(progress.attempts.get(attemptKey({key,url}))||0)+1);
   try{
    const descriptor=await pixelDescriptor(url);
    if(!current())throw Error("搜索任务/参考图已变化，取消旧评分");
    // The gallery may receive replacement cards during asynchronous fetch.
    if(!identity(key,url)){
      failed++;continue;
    }
    pending.set(key,{...JingSouVisualScore.similarity(reference,descriptor),url,taskId,createdAt});success++;
   }catch(error){
    if(!current())throw Error("搜索任务/参考图已变化，取消旧评分");
    failed++;
   }
   status.textContent="本地视觉核验："+success+" 张成功、"+failed+" 张不可读取";
  }
  if(!current())throw Error("搜索任务/参考图已变化，取消旧评分");
  // Publish atomically only after all comparisons refer to one unchanged
  // reference/task, so an old request cannot overwrite scores of new search.
  for(const {key} of candidates)visualRecords.delete(key);
  for(const [key,score] of pending){
   if(identity(key,score.url))visualRecords.set(key,score);
   else {success--;failed++;}
 }
  $("#visualRanking").checked=true;
  status.textContent="已核验 "+success+" 张，未核验 "+failed+
    " 张（每批最多20张）；本范围尚有 "+Math.max(0,unique.size-success)+" 张待核验，再次点击优先处理尚未尝试的图片；采用 V3 dHash、联合 RGB、空间布局、边缘与覆盖率特征，不是语义相似度";
  render();
 }catch(error){
  status.textContent=String(error.message||error);
 }finally{
  button.disabled=false;visualAnalysisInProgress=false;
 }
}

function normalizeGalleryTaskCategory(value){return value==="design"||value==="text"?"keyword":value==="reverse"||value==="keyword"?value:null;}
function inferEngineCategory(statuses) { const id = Object.keys(statuses || {}).find((value) => ENGINE_CATALOG.some((engine) => engine.id === value)); return normalizeGalleryTaskCategory(ENGINE_CATALOG.find((engine) => engine.id === id)?.category) || "reverse"; }

function reconcileEngineStatuses(images,statuses){
  const counts=new Map();
  for(const image of Array.isArray(images)?images:[]){
    if(!image?.engineId)continue;
    counts.set(image.engineId,(counts.get(image.engineId)||0)+1);
  }
  const next=Object.fromEntries([...counts].map(([id,count])=>[id,{status:"saved-results",count}]));
  for(const [id,status] of Object.entries(statuses||{})){
    const actualCount=counts.get(id)||0;
    const reportedCount=Number.isFinite(Number(status?.count))?Number(status.count):actualCount;
    next[id]={...status,count:actualCount,
      ...(reportedCount!==actualCount?{reportedCount}: {reportedCount:undefined})};
  }
  return next;
}

function isTerminalEngineStatus(status){
  return ["done","success","partial","failed","interrupted","site-unreachable","verification-required","no-results","manual","opened","input-set"].includes(status);
}


function uploadEvidenceLabel(status,taskId,engineId){
 const e=status?.uploadResultEvidence;
 if(!e||typeof e!=='object')return '';
 const parts=[];
 if(e.handoffMayHaveOccurred===true)parts.push(e.writeAttemptEvidence===true?'已尝试交接文件':'文件交接未确认');
 if(e.handoffStatus==='input-set'&&e.writeAttemptEvidence===true)parts.push('控件已接收');
 else if(e.handoffStatus==='input-replaced')parts.push('控件被替换');
 else if(['input-empty-unverified','unverified'].includes(e.handoffStatus))parts.push('文件状态待核验');
 if(e.resultRouteObserved===true)parts.push('结果路由已观察');
 if(e.resultEvidenceConfirmed===true&&e.resultRouteObserved===true&&Number.isSafeInteger(e.validUniqueImages)&&e.validUniqueImages>0&&e.validUniqueImages<=100000)parts.push('有效独立结果 '+e.validUniqueImages+' 张');
 const c=e.handoffContract;
 if(c?.schema==='jingsou-upload-handoff-v1'&&c.taskId===taskId&&c.engineId===engineId&&c.mode==='FORMAL_EXECUTOR'&&c.operation==='UPLOAD_LOCAL_IMAGE'&&c.automatedUpload===true&&c.automatedSubmit===false&&c.automatedCollection===false&&c.requiresUserGesture===true&&c.handoffAttempted===e.writeAttemptEvidence&&c.fileInputAccepted===true&&e.handoffStatus==='input-set')parts.push('共享文件回执已关联');
 if(parts.length)parts.push('非服务器接受证明');
 return parts.length?' · '+parts.join(' · '):'';
}

function engineRunEvidenceLabel(status){
 const run=status?.managerJob?.runtime;
 if(!run||run.version!==2)return "";
 const labels={queued:"排队",preparing:"准备中",uploading:"上传中","handoff-uncertain":"交接待核验",
  "waiting-result":"等待结果","result-timeout":"结果超时",collecting:"采集中",partial:"部分完成",
  succeeded:"成功",paused:"已暂停",recovering:"恢复中",interrupted:"已中断",failed:"失败",cancelled:"已取消"};
 const refs=Array.isArray(run.evidenceRefs)?run.evidenceRefs:[];
 const manifest=refs.find(row=>row.kind==="committed-image-set")||refs.find(row=>row.kind==="staged-image-set");
 const attempts=(Array.isArray(status.engineRunHistory)?status.engineRunHistory.length:0)+1;
 return " | 任务运行态："+(labels[run.state]||run.state)+(run.phase?" · 阶段 "+run.phase:"")+
  " · 尝试 "+attempts+" · 证据 "+refs.length+" 项"+
  (manifest?" · "+(manifest.kind==="committed-image-set"?"已提交":"暂存")+"清单 "+manifest.sha256.slice(0,12)+" / "+manifest.count+" 项":"");
}

function engineRuntimeSummaryModel(runs,engineStatuses={}){
 const count=(...states)=>runs.filter(run=>states.includes(run.state)).length;
 const active=count("preparing","uploading","waiting-result","collecting","recovering");
 const failed=count("failed"),partial=count("partial");
 const needsReview=count("handoff-uncertain","result-timeout","paused","interrupted");
 const attempts=runs.reduce((sum,run)=>sum+1+(Array.isArray(engineStatuses[run.engineId]?.engineRunHistory)?engineStatuses[run.engineId].engineRunHistory.length:0),0);
 const evidence=runs.reduce((sum,run)=>sum+(Array.isArray(run.evidenceRefs)?run.evidenceRefs.length:0),0);
 const failureDetails=runs.filter(run=>run.state==="failed").map(run=>{
  const status=engineStatuses[run.engineId]||{};
  const code=[run.errorCode,status.errorCode].find(value=>typeof value==="string"&&/^[A-Z0-9_:-]{1,96}$/.test(value))||"UNCLASSIFIED";
  return run.engineId+"="+code;
 }).join(" · ");
 return {
  text:"多引擎任务："+runs.length+" 个引擎 · 排队 "+count("queued")+" · 执行 "+active+
   " · 成功 "+count("succeeded")+" · 失败 "+failed+" · 部分完成 "+partial+
   " · 待核验 "+needsReview+" · 取消 "+count("cancelled")+
   " · 历史尝试 "+attempts+" · 证据 "+evidence+" 项",
  failureDetails
 };
}
function renderEngineRuntimeSummary(){
 const node=$("#galleryEngineRuntimeSummary");if(!node)return;
 const generation=Number(state.taskCreatedAt)||0;
 const runs=Object.entries(state.engineStatuses||{}).map(([engineId,status])=>{
  const run=status?.managerJob?.runtime;
  return run?.version===2&&status?.managerJob?.engineId===engineId&&run.engineId===engineId&&
   run.taskId===state.taskId&&run.taskCreatedAt===generation?run:null;
 }).filter(Boolean);
 if(!runs.length){node.textContent="多引擎运行状态：等待本任务的引擎执行记录";node.title="";return;}
 const summary=engineRuntimeSummaryModel(runs,state.engineStatuses||{});
 node.textContent=summary.text;
 node.title=summary.failureDetails?"失败引擎与错误码："+summary.failureDetails:"";
}

function applyEngineStatuses() {
  document.querySelectorAll(".engine-tile[data-engine-id]").forEach((button) => {
    const status = state.engineStatuses[button.dataset.engineId];
    button.dataset.status = status?.status || "idle";
    button.title=button.dataset.baseTitle||button.title.split(" | 状态：")[0];
    if (status) {
      const firstResult=status.firstResultMs>0?` · 首批 ${(status.firstResultMs/1000).toFixed(1)}s`:"";
      const actualCount=status.count;
      const reportedCount=Number.isFinite(Number(status.reportedCount))?Number(status.reportedCount):actualCount;
      const syncNote=reportedCount!==actualCount?` · 回执 ${reportedCount} 张/图库 ${actualCount} 张（已按图库实数校正）`:` · 图库 ${actualCount} 张`;
      button.title = button.title.split(" | 状态：")[0] + ` | 状态：${statusLabel(status)}${firstResult}${status.page ? ` · 已采第 ${status.page}${status.maxPages ? "/" + status.maxPages : ""} ${status.batchMode==="load-more"||status.batchMode==="infinite-scroll"?"批次":"页"}` : ""}${status.paginationStop==="NO_NEXT_PAGE" ? " · 已到最后一页" : ""}${syncNote}`;
      button.title+=uploadEvidenceLabel(status,state.taskId,button.dataset.engineId);
      button.title+=engineRunEvidenceLabel(status);
    }else button.title+=" | 状态：尚未搜索";
    const angle=state.engineSourceOverrides?.[button.dataset.engineId]?.rotationInfo?.rotationAngle;
    if(Number.isFinite(angle))button.title+=` · 本引擎参考图旋转 ${angle}°`;
    button.setAttribute("aria-label",button.title);
  });
  updateBrandStatuses();
  renderEngineRuntimeSummary();
}

function updateBrandStatuses(){
  document.querySelectorAll('#engineStrip .engine-brand-card').forEach(button=>{
    const panel=document.getElementById(button.getAttribute('aria-controls'));if(!panel)return;
    const ids=[...panel.querySelectorAll('[data-engine-id]')].map(e=>e.dataset.engineId);
    const statuses=ids.map(id=>state.engineStatuses[id]?.status||'idle');
    const runStates=ids.map(id=>state.engineStatuses[id]?.managerJob?.runtime?.state||'');
    const active=ids.includes(state.activeEngineId);button.classList.toggle('selected-brand',active);
    const count=(...types)=>statuses.filter(s=>types.includes(s)).length;
    const runCount=(...types)=>runStates.filter(s=>types.includes(s)).length;
    const labels=[[count('saved-results'),'已存'],[count('searching','continuing','pending'),'进行中'],[count('done','success'),'完成'],[count('no-results'),'无结果'],[count('failed','site-unreachable','verification-required','interrupted','partial'),'需处理'],
     [runCount('queued'),'排队'],[runCount('preparing','uploading','waiting-result','collecting','recovering'),'运行态'],[runCount('handoff-uncertain','result-timeout','paused','interrupted','failed','partial'),'待处理']].filter(([n])=>n).map(([n,t])=>t+' '+n);
    button.querySelector('.engine-brand-status').textContent=labels.join(' · ');
    button.title=button.querySelector('.engine-brand-name').textContent+' · '+ids.length+' 个入口'+(labels.length?' · '+labels.join(' · '):'')+(active?' · 当前筛选':'');
  });
  document.querySelectorAll('#engineStrip details[data-folder]').forEach(folder=>folder.classList.toggle('selected-group',!!folder.querySelector('.selected-brand')));
}

function statusLabel(status) {
  if (status.status === "pending") return "等待搜索";
  if (status.status === "searching") return status.stagedCount>0?`正在搜索 · 本轮已收集 ${status.stagedCount} 张，等待提交`:"正在搜索…";
  if (status.status === "saved-results") return `有 ${status.count} 张已保存结果 · 无搜索回执`;
  if (status.status === "continuing") return `正在续采 · 已保存 ${status.added || 0} 张新图`;
  if (status.status === "done"){
    if(["PAGE_LIMIT","DYNAMIC_NO_NEW_RESULTS","DYNAMIC_NO_CHANGE","SCROLL_AT_END","NO_SCROLL_SURFACE","NO_MORE_RESULTS"].includes(status.paginationStop)) return `本轮已采 ${status.count||0} 张 · 尚未证明网站结果已全部采完；Shift+左击引擎续采`;
    const noMore=["NO_NEXT_PAGE","NO_MORE_RESULTS","DYNAMIC_NO_CHANGE","DYNAMIC_NO_NEW_RESULTS","NO_SCROLL_SURFACE","ENGINE_NOT_SUPPORTED","NOT_SEARCH_RESULT_PAGE"].includes(status.paginationStop);
    if(noMore&&Number(status.page||0)<=1)
      return `仅采集首批 · ${status.count||0} 张（未发现可继续采集的内容：${status.paginationStop}）`;
    return `完成，发现 ${status.count||0} 张，已处理 ${status.page||1} 页/批次`;
  }
  if (status.status === "partial" && status.paginationStop === "DYNAMIC_RESULTS_UNCONFIRMED") return `已保留 ${status.count||0} 张 · 动态加载尚未确认；Shift+左击引擎续采`;
  if (status.status === "partial") return `部分完成，保留 ${status.count || 0} 张（${status.paginationStop||"后续采集失败"}）`;
  if (status.status === "interrupted") return `已中断，已采结果保留；右击引擎重新采集（非断点续页）`;
  if (status.status === "site-unreachable") return "站点不可达：该地区网站连接失败，已停止当前搜索；不属于图片解析失败。";
  if (status.status === "verification-required") return "需要人工验证：请在对应搜索网站完成验证后再采集，插件不绕过网站验证。";
  if (status.status === "failed") return `失败 (${status.diagnosis || status.stage || "未知"})：${status.error || "无法采集"}`;
  if (status.status === "success") return `完成，发现 ${status.count || 0} 张`;
  if (status.status === "no-results") return "已完成，但没有发现新图片";
  if (status.status === "manual" || status.status === "opened" || status.status === "input-set") return "已打开网站，等待人工完成或核验";
  return "点击按需搜索";
}

function updateEngineFilter() {
  $("#showAllEngines").hidden = !state.activeEngineId;
  document.querySelectorAll("#engineStrip [data-engine-id]").forEach(button => {
    const selected=button.dataset.engineId===state.activeEngineId;button.classList.toggle("selected-engine",selected);button.setAttribute("aria-pressed",String(selected));
  });
  updateBrandStatuses();
}

function filterEngine(engine) {
  state.activeEngineId = state.activeEngineId === engine.id ? "" : engine.id;
  updateEngineFilter();
  render();
}

function handleViewerWheel(event) {
  if ($("#viewer").hidden || !event.deltaY) return;
  event.preventDefault();
  event.stopPropagation();
  moveViewer(event.deltaY > 0 ? 1 : -1);
}

async function galleryEngineValue(engine) {
  if (engine.category !== "reverse") return state.engineCategory==="reverse"?"":state.searchValue;
  const source = state.images.find((image) => state.selected.has(resultSelectionId(image))) ||
    (state.sourceImage ? { url: state.sourceImage, originalUrl: state.sourceImage } : state.images[0]);
  const value = $("#preferOriginal").checked ? source?.originalUrl || source?.url : source?.url;
  const needsFile = /^pinterest-lens-(?:us|uk|de|fr|jp)$/.test(engine.id) || ["pinterest-lens","3d66-image","yandex-kz","yandex-kz-reverse-images","znzmo-visual","jjkjnet-visual"].includes(engine.id) || (isCustomReverseEngine(engine) && engine.mode === "assist");
  if (!value || !needsFile) return value;

  return await readGalleryImage(value, engine.name);
}

async function readGalleryImage(value, engineName = "", {requestPermission=true,signal,preferCached=false} = {}) {
  const taskId=state.taskId,createdAt=Number(state.taskCreatedAt)||0;
  const current=()=>state.taskId===taskId&&(Number(state.taskCreatedAt)||0)===createdAt;
  if(signal?.aborted)throw Error("REFERENCE_READ_CANCELLED");
  const inline = value.startsWith("data:image/");
  if (!inline) {
  const url = new URL(value);
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) {
    throw new Error("请选择有效的网络图片或本地图片");
  }
  const granted = await chrome.permissions[requestPermission ? "request" : "contains"]({origins:[url.origin + "/*"]});
  if (!granted) throw new Error("未授权读取图片来源");
  }
  if(signal?.aborted)throw Error("REFERENCE_READ_CANCELLED");
  if(!current())throw Error("SEARCH_TASK_CHANGED");
  $("#summary").textContent = engineName ? "正在读取图片，准备上传到 " + engineName + "…" : "正在读取选中的图片…";
  const response = await chrome.runtime.sendMessage({type:"prepareSelectedImageForUpload",...(inline?{dataUrl:value}:{url:value}),taskId,engineId:"gallery-selected",...(preferCached?{referencePreview:true}:{})});
  if(signal?.aborted)throw Error("REFERENCE_READ_CANCELLED");
  if(!current())throw Error("SEARCH_TASK_CHANGED");
  if (!response?.ok || !response.dataUrl) throw new Error(response?.error || "无法读取搜图所需的图片文件");
  if(response.normalized){
    $("#summary").textContent="已为识图生成较小的 JPEG 上传副本（"+Math.round(response.sourceBytes/1048576*10)/10+
      "→"+Math.round(response.size/1048576*10)/10+" MiB），高清原图及下载地址保持不变";
  }
  return response.dataUrl;
}

async function openEnginePage(engine) {
  const taskId=state.taskId,createdAt=Number(state.taskCreatedAt)||0;
  const current=()=>state.taskId===taskId&&(Number(state.taskCreatedAt)||0)===createdAt;
  const source=state.sourceImage,searchValue=state.searchValue,selected=JSON.stringify([...state.selected]);
  try {
    if(state.taskId&&!isCustomReverseEngine(engine)&&["reverse","keyword"].includes(engine.category)){
      const result=await chrome.runtime.sendMessage({type:"focusGalleryEnginePage",taskId,createdAt,engineId:engine.id});
      if(!current())return false;
      if(!result?.ok)throw Error(result?.error||"无法打开搜索页");
      if(result.focused){$("#summary").textContent="已打开当前群组中的 "+engine.name;return true;}
      if(result.busy){$("#summary").textContent=engine.name+" 正在启动，其他网站可继续搜索";return true;}
      if(!isCustomReverseEngine(engine)&&engine.category===state.engineCategory)return retryEngine(engine);
    }
    const value = await galleryEngineValue(engine);
    if(!current()||source!==state.sourceImage||searchValue!==state.searchValue||selected!==JSON.stringify([...state.selected]))return false;
    if (!value){alert(engine.category==="reverse"?"没有可用于搜索的图片":"没有可用于搜索的关键词");return false;}
    if (isCustomReverseEngine(engine)) {
      const response = await chrome.runtime.sendMessage({
        type:"openCustomReverseSearches",engineIds:[engine.id],value,taskId,createdAt,
        groupTitle:"镜搜 · 自定义搜图"
      });
      if(current())$("#summary").textContent = customReverseSummary(response);
      return response?.ok===true;
    }
    if(engine.category==="reverse"&&engine.category!==state.engineCategory)return retryEngine(engine,{valueOverride:value});
    const uploadEngine = asGalleryUploadEngine(engine, value);
    const response = await chrome.runtime.sendMessage({ type: "openSearches", engines: [uploadEngine], value, taskId, groupTitle: engine.name, background: false });
    if(current())$("#summary").textContent = response.ok ? `已打开 ${engine.name}` : response.error || "打开失败";
    return response?.ok===true;
  } catch (error) {
    if(current())$("#summary").textContent = error.message || "打开失败";
    return false;
  }
}

function asGalleryUploadEngine(engine, value) {
  if(engine.id==="yandex-kz" && engine.category==="reverse" && String(value).startsWith("data:image/"))return {...engine,mode:"assist",home:"https://yandex.kz/?source=tabbar"};
  if (!String(value).startsWith("data:image/") || engine.mode !== "url") return engine;
  let home = engine.home || String(engine.template || "").split("?")[0];
  if (engine.id.startsWith("google-lens")) {
    home = globalThis.JingSouGoogleRegionPolicy?.home(engine) || "";
    if(!home)throw Error("GOOGLE_REGION_HOME_UNRESOLVED");
  }
  else if (engine.id==="yandex-tr") home = "https://www.yandex.com.tr/gorsel/search?rpt=imageview";
  else if (engine.id.startsWith("yandex")) home = engine.home || new URL(engine.template).origin + "/images/";
  else if (engine.id === "bing-visual") home = "https://www.bing.com/images";
  return { ...engine, mode: "assist", home };
}

let continuationPort = null;
let continuationBatch=null;

function requestGalleryContinuation(message) {
  const button = $("#continueEngineResults");
  const port = chrome.runtime.connect({name:"gallery-continuation"});
  continuationPort = port;
  button.textContent = "停止续采";
  return new Promise((resolve,reject) => {
    const heartbeat = setInterval(() => { try { port.postMessage({type:"heartbeat"}); } catch {} }, 20000);
    let finished=false;
    const finish = () => {
      if(finished)return;finished=true;
      clearInterval(heartbeat);
      if (continuationPort === port) continuationPort = null;
      button.disabled = false;
      button.textContent = continuationBatch?"停止续采":"续采结果";
    };
    port.onDisconnect.addListener(() => {
      finish();
      reject(Error(chrome.runtime.lastError?.message || "续采连接已中断，已采集的图片保留在图库"));
    });
    port.onMessage.addListener(response => { resolve(response); finish(); port.disconnect(); });
    port.postMessage({...message,type:"start"});
  });
}

async function continueSelectedEngine(){
  const button = $("#continueEngineResults");
  if(stopGalleryContinuation())return;
  const rawEngine = (state.engineCatalog || ENGINE_CATALOG).find(item => item.id === state.activeEngineId);
  const engine=rawEngine?{...rawEngine,category:normalizeGalleryTaskCategory(rawEngine.category)}:null;
  if (!engine || !["reverse","keyword"].includes(engine.category) || engine.registryClass==="candidate" || engine.registryStatus==="pending-review" || isCustomReverseEngine(engine)) {
    $("#summary").textContent = "请先单击选择一个支持续采的搜索引擎";
    return;
  }
  await collectExistingEngineFromGallery(engine, true);
}

function stopGalleryContinuation(){
 if(!continuationPort&&!continuationBatch)return false;
 if(continuationBatch)continuationBatch.cancelled=true;
 const button=$("#continueEngineResults");button.disabled=true;button.textContent="正在停止…";
 if(continuationPort)try{continuationPort.postMessage({type:"stop"});}catch{}
 return true;
}
function taskContinuationEngines(){
 const ids=new Set([...Object.entries(state.engineStatuses||{}).filter(([id,value])=>value&&!['idle','pending'].includes(value.status)).map(([id])=>id),...state.images.map(x=>x.engineId).filter(Boolean)]);
 const catalog=state.engineCatalog||ENGINE_CATALOG;
 const eligible=e=>["reverse","keyword"].includes(normalizeGalleryTaskCategory(e.category))&&
  e.registryClass!=="candidate"&&e.registryStatus!=="pending-review"&&!isCustomReverseEngine(e);
 return {
  engines:catalog.filter(e=>ids.has(e.id)&&eligible(e)).map(e=>({...e,category:normalizeGalleryTaskCategory(e.category)})),
  skipped:[...ids].filter(id=>!catalog.some(e=>e.id===id&&eligible(e)))
 };
}
async function continueTaskEngines(){
 if(stopGalleryContinuation())return;
 if(!state.taskId||state.running){$("#summary").textContent="请等待当前搜索任务完成，再批量续采";return;}
 const {engines,skipped}=taskContinuationEngines();
 if(!engines.length){$("#summary").textContent="当前任务没有可续采的已搜索引擎";return;}
 const batch={taskId:state.taskId,createdAt:Number(state.taskCreatedAt)||0,cancelled:false};continuationBatch=batch;
 const current=()=>state.taskId===batch.taskId&&(Number(state.taskCreatedAt)||0)===batch.createdAt;
 const button=$("#continueEngineResults");button.textContent="停止续采";let attempted=0,ok=0;
 try{for(const engine of engines){if(batch.cancelled||!current())break;attempted++;if(await collectExistingEngineFromGallery(engine,true,batch))ok++;}}
 finally{continuationBatch=null;button.disabled=false;button.textContent="续采结果";if(current())$("#summary").textContent=`当前任务批量续采：成功 ${ok}/${engines.length}，已尝试 ${attempted}，不支持 ${skipped.length}${batch.cancelled?" · 已停止":""}；原结果保留`;}
}
const engineResultCollecting=new Set();
async function collectExistingEngineFromGallery(engine, continuePages = false,batchToken=null){
  if(!engine||engine.registryClass==="candidate"||engine.registryStatus==="pending-review"||isCustomReverseEngine(engine)){
    $("#summary").textContent="待审核候选或自定义识图不能进入正式结果续采。";return false;
  }
  if(engineResultCollecting.has(engine.id) || (continuePages && (continuationPort||(continuationBatch&&continuationBatch!==batchToken))))return false;
  if(!state.taskId){
    $("#summary").textContent="当前图库没有有效任务，不能导入其它结果页";
    return;
  }
  const taskId = state.taskId,createdAt=Number(state.taskCreatedAt)||0;
  const current=()=>state.taskId===taskId&&(Number(state.taskCreatedAt)||0)===createdAt;
  engineResultCollecting.add(engine.id);
  $("#summary").textContent="正在从已打开的 "+engine.name+" 结果页采集图片，不重新上传…";
  try{
    const request = continuePages ? requestGalleryContinuation : message => chrome.runtime.sendMessage(message);
    let result=await request({
      type:"collectExistingEngineResults",taskId,createdAt,engineId:engine.id,continuePages
    });
    if(continuationBatch?.cancelled||!current())return false;
    if(result?.needsSelection){
      const options=result.candidates.map((entry,index)=>
        (index+1)+". "+entry.title+" · "+entry.label);
      const selected=window.prompt("请选择要归入当前图库的 "+engine.name+" 结果页（即使只有一个也需确认）：\n"+options.join("\n"),"1");
      if(selected===null){
        $("#summary").textContent="已取消选择结果页，原图库不变";
        return;
      }
      const index=Number(selected);
      if(!Number.isInteger(index)||index<1||index>result.candidates.length){
        $("#summary").textContent="选择无效，未改动图库";
        return;
      }
      if(continuationBatch?.cancelled||!current())return false;
      result=await request({
        type:"collectExistingEngineResults",taskId,createdAt,engineId:engine.id,continuePages,
        tabId:result.candidates[index-1].tabId
      });
    }
    if(!current()||continuationBatch?.cancelled)return false;
    $("#summary").textContent=result?.ok
      ? engine.name + (continuePages ? " 已续采 " + result.pages + " 页/批次，" : " ") +
        "读取 " + result.count + " 张，新增 " + result.added + " 张" +
        (result.stopped ? "（已停止，结果已保留）" : result.partial ? "（续采提前停止，已保留结果）" : "")
      : (result?.error||"结果页采集失败");
    if(result?.stopped&&batchToken)batchToken.cancelled=true;
    return result?.ok===true;
  }catch(error){
    if(current())$("#summary").textContent=engine.name+" 结果采集失败："+String(error?.message||error);
  }finally{engineResultCollecting.delete(engine.id);}
}

// Retry uses the original group's input. A selected result is only used by
// the separate explicit "search selected image" action.
async function galleryRetryValue(engine,taskId){
  if(state.taskId!==taskId)throw Error("SEARCH_TASK_CHANGED");
  if(state.engineCategory!=="reverse")return state.searchValue;
  if(state.rotationBusy)throw Error("请等待旋转完成");
  if(state.rotationDraft&&state.rotationDraft.task===taskId&&state.rotationDraft.generation===(Number(state.taskCreatedAt)||0)&&state.rotationDraft.source===state.sourceImage)return await readGalleryImage(state.rotationDraft.dataUrl,engine.name);
  if(state.engineSourceOverrides?.[engine.id]?.dataUrl)return state.engineSourceOverrides[engine.id].dataUrl;
  const source=String(state.sourceImage||""),original=String(state.searchValue||"");
  const needsFile=engine.mode==="assist"||/^pinterest-lens(?:-(?:us|uk|de|fr|jp))?$/.test(engine.id)||
    ["3d66-image","yandex-kz","yandex-kz-reverse-images","znzmo-visual","jjkjnet-visual"].includes(engine.id);
  const value=needsFile&&source.startsWith("data:image/")?source:(original||source);
  if(!value||!needsFile||value.startsWith("data:image/"))return value;
  return await readGalleryImage(value,engine.name);
}
async function retryEngine(engine,options={}) {
  if(!engine||engine.registryClass==="candidate"||engine.registryStatus==="pending-review"){
    $("#summary").textContent="待审核候选不能进入正式重搜任务。";return false;
  }
  engine={...engine,category:normalizeGalleryTaskCategory(engine.category)||engine.category};
  if (isCustomReverseEngine(engine)) return openEnginePage(engine);
  const taskId=state.taskId,createdAt=Number(state.taskCreatedAt)||0;
  const draft=state.rotationDraft,source=state.sourceImage,searchValue=state.searchValue,override=state.engineSourceOverrides?.[engine.id];
  const selectedSnapshot=options.valueOverride!==undefined?JSON.stringify([...state.selected]):null;
  const current=()=>state.taskId===taskId&&(Number(state.taskCreatedAt)||0)===createdAt&&
    draft===state.rotationDraft&&source===state.sourceImage&&searchValue===state.searchValue&&
    override===state.engineSourceOverrides?.[engine.id]&&
    (selectedSnapshot===null||selectedSnapshot===JSON.stringify([...state.selected]));
  if(!taskId){$("#summary").textContent="当前图库没有有效任务，无法重搜。";return;}
  if(!Number.isSafeInteger(createdAt)||createdAt<0){$("#summary").textContent="图库任务代次无效，已拒绝重搜。";return;}
  const rotation=draft&&draft.task===taskId&&draft.generation===createdAt?
    {rotationAngle:draft.angle,originalWidth:draft.originalWidth,originalHeight:draft.originalHeight,
      rotatedWidth:draft.width,rotatedHeight:draft.height}:override?.rotationInfo;
  const queued=galleryRetryQueue.enqueue({
    taskId,generation:createdAt,engineId:engine.id,engineName:engine.name,isCurrent:current,
    run:async({isCancelled=()=>false}={})=>{
      const assertActive=()=>{if(isCancelled())throw Object.assign(Error("重搜任务已取消"),{code:"TASK_CANCELLED"});if(!current())throw Error("原图库或参考图已变化，已跳过此重搜");};
      assertActive();
      const value=options.valueOverride!==undefined?options.valueOverride:await galleryRetryValue(engine,taskId);
      assertActive();
      if(!value)throw Error(state.engineCategory==="reverse"?"原搜索任务没有可用参考图片":"没有可用于重新搜索的关键词");
      const retry=await chrome.runtime.sendMessage({type:"retryLiveEngine",
        engine:asGalleryUploadEngine(engine,value),taskId,createdAt,value,rotation});
      assertActive();
      if(!retry?.ok)throw Object.assign(Error(retry?.error||"重新搜索失败"),{code:retry?.code||""});
      return retry;
    }
  });
  if(queued.duplicate){
    $("#summary").textContent=engine.name+" 已在当前图库重搜队列中，不重复加入。";
  }
  return true;
}


function refreshGalleryTextFilterState(){
  const active=Boolean($("#keywordFilter").value.trim())||$("#visualRanking").checked;
  $("#galleryTextActive").hidden=!active;
  $("#toggleGalleryText").classList.toggle("is-active",active);
}
function toggleFilter(open) { $("#filterDrawer").classList.toggle("open", open); $("#filterDrawer").setAttribute("aria-hidden", String(!open)); $("#filterBackdrop").hidden = !open; }
function resetFilters() { ["minWidth", "maxWidth", "minHeight", "maxHeight", "minMegapixels", "minFileMB", "maxFileMB", "urlFilter", "keywordFilter"].forEach((id) => $("#" + id).value = ""); $("#keywordAllTerms").checked = true; $("#visualRanking").checked=false; $("#visualWeight").value="65"; $("#visualWeightValue").textContent="65%"; refreshGalleryTextFilterState(); $("#minWidth").value = "100"; $("#minHeight").value = "100"; $("#orientation").value = "all"; $("#resolutionPreset").value = "0"; $("#resultSort").value = "default"; render(); }

let dimensionsRenderTimer = null;
function isResultDecoration(image) {
  if (!image || (!image.url && !image.originalUrl)) return true;
  const width = Number(image.width) || 0, height = Number(image.height) || 0;
  const known = width > 0 && height > 0;
  if (known && (width < 100 || height < 100) && !JingSouGalleryQuality.candidates(image).length) return true;
  for (const url of [image.url,image.originalUrl]) {
    if (!url) continue;
    if (/^data:image\/svg/i.test(url)) return true;
    let pathname = "";
    try { pathname = decodeURIComponent(new URL(url).pathname).toLowerCase(); }
    catch { continue; }
    if (/\.(?:ico|svg)$/i.test(pathname)) return true;
    if (/(?:^|[\/_.-])(?:favicon|apple-touch-icon|site-logo|brand-logo|profile-avatar|user-avatar|sprite)(?:[\/_.-]|$)/i.test(pathname)) return true;
    if (/(?:^|[\/_.-])(?:logo|icon|avatar)(?:[\/_.-]|$)/i.test(pathname) &&
      (!known || (width <= 320 && height <= 320))) return true;
  }
  const description = String(image.alt || image.title || "").trim();
  if (/^(?:website logo|site logo|favicon|avatar|icon|网站logo|网站图标|用户头像)$/i.test(description) &&
      (!known || (width <= 320 && height <= 320))) return true;
  return false;
}

function syncGalleryQuickFilterButtons() {
  document.querySelectorAll("#quickFilters [data-filter]").forEach(item=>
    item.classList.toggle("active", !state.selectedOnly && item.dataset.filter===state.quickFilter));
}
function applyGalleryQuickFilter(filter) {
  state.selectedOnly=false;
  state.quickFilter=filter;
  syncGalleryQuickFilterButtons();
  render();
}
const GALLERY_FILTER_REASON_LABELS = Object.freeze({
  "not-selected": "未选中", decoration: "无效/装饰图", engine: "引擎筛选", url: "网址筛选",
  keyword: "来源文字筛选", bytes: "文件大小筛选", "large-quality": "高清核验筛选",
  "unknown-dimensions": "尺寸信息缺失", dimensions: "尺寸/像素范围", orientation: "图片方向",
  "quick-filter": "快速筛选"
});
function galleryFilterReason(image, filters, currentState = state) {
  if (currentState.selectedOnly) return currentState.selected.has(resultSelectionId(image)) ? "" : "not-selected";
  if (isResultDecoration(image)) return "decoration";
  if (!gallerySourceMatches(image, currentState)) return "engine";
  const urls = (String(image.url || "") + " " + String(image.originalUrl || "") + " " + String(image.sourcePage || "")).toLowerCase();
  if (filters.urlFilter && !urls.includes(filters.urlFilter)) return "url";
  if (filters.keyword && !filters.visualRanking &&
      !JingSouPageTextIndex.score(image, filters.keyword, {requireAll: filters.keywordAllTerms}).matched) return "keyword";
  const bytes = JingSouGalleryQuality.effectiveBytes(image);
  if ((filters.minBytes > 0 || filters.maxBytes < Infinity) &&
      (!bytes || bytes < filters.minBytes || bytes > filters.maxBytes)) return "bytes";
  const quality = JingSouGalleryQuality.classify(image);
  const dims = JingSouGalleryQuality.effectiveDimensions(image), width = dims.width, height = dims.height;
  if (currentState.quickFilter === "large" && quality.status !== "verified-large") return "large-quality";
  if (!width || !height) {
    const allowUnknown = filters.minWidth <= 100 && filters.minHeight <= 100 &&
      filters.minPixels === 0 && filters.maxWidth === Infinity && filters.maxHeight === Infinity &&
      filters.orientation === "all" && currentState.quickFilter === "all";
    return allowUnknown ? "" : "unknown-dimensions";
  }
  if (width < filters.minWidth || width > filters.maxWidth || height < filters.minHeight ||
      height > filters.maxHeight || width * height < filters.minPixels) return "dimensions";
  const ratio = width / height;
  const orientationPass = filters.orientation === "all" ||
    (filters.orientation === "landscape" && ratio > 1.1) ||
    (filters.orientation === "portrait" && ratio < 0.9) ||
    (filters.orientation === "square" && ratio >= 0.9 && ratio <= 1.1);
  if (!orientationPass) return "orientation";
  const quickPass = currentState.quickFilter === "all" || currentState.quickFilter === "large" ||
    (currentState.quickFilter === "landscape" && ratio > 1.1) ||
    (currentState.quickFilter === "portrait" && ratio < 0.9) ||
    (currentState.quickFilter === "square" && ratio >= 0.9 && ratio <= 1.1);
  return quickPass ? "" : "quick-filter";
}
function filterGalleryImages(images, filters, currentState = state) {
  const reasons = Object.create(null), exclusions = [], visible = [];
  for (const image of Array.isArray(images) ? images : []) {
    const reason = galleryFilterReason(image, filters, currentState);
    if (!reason) { visible.push(image); continue; }
    reasons[reason] = (reasons[reason] || 0) + 1;
    exclusions.push({resultId:String(resultSelectionId(image) || ""),engineId:String(image?.engineId || ""),reason});
  }
  return {visible,exclusions,diagnostics:{total:Array.isArray(images)?images.length:0,visible:visible.length,excluded:exclusions.length,reasons}};
}
function formatGalleryFilterDiagnostics(currentState, diagnostics) {
  if (!diagnostics || diagnostics.excluded <= 0 || currentState.selectedOnly) return "";
  const reasons = Object.entries(diagnostics.reasons || {})
    .filter(([reason,count]) => count > 0 && reason !== "not-selected")
    .map(([reason,count]) => (GALLERY_FILTER_REASON_LABELS[reason] || reason) + " " + count).join("、");
  const activeId = currentState.activeEngineId;
  const activeEngine = currentState.engineCatalog?.find(engine => engine.id === activeId);
  const activeName = activeId ? (currentState.engineStatuses?.[activeId]?.name || activeEngine?.name || activeId) : "";
  const activeCount = activeId ? (Number(currentState.engineStatuses?.[activeId]?.count) || 0) : 0;
  const prefix = activeId ? "当前按引擎筛选「" + activeName + "」：该引擎图库 " + activeCount + " 张；" : "";
  const restore = activeId ? "其他引擎结果仍保留，可点击「显示全部搜索引擎结果」恢复。" : "原始图片未删除，筛选仅改变当前视图。";
  return prefix + "任务原始 " + diagnostics.total + " 张，筛选后 " + diagnostics.visible +
    " 张，排除 " + diagnostics.excluded + " 张（" + (reasons || "未分类") + "）。" + restore;
}

function syncInitialSearchCancelControl(){
  const button=$("#cancelInitialSearch");if(!button)return;
  const pending=Object.values(state.engineStatuses||{}).some(row=>["pending","searching","continuing"].includes(row?.status));
  const active=state.running===true||pending;
  button.hidden=!active;button.disabled=!active;
}
function render() {
  syncGalleryQuickFilterButtons();
  syncInitialSearchCancelControl();
  hideSourceHoverTip();
  closeAssociatedLinks();
  const minWidth = Number($("#minWidth").value) || 0;
  const maxWidth = Number($("#maxWidth").value) || Infinity;
  const minHeight = Number($("#minHeight").value) || 0;
  const maxHeight = Number($("#maxHeight").value) || Infinity;
  const minPixels = (Number($("#minMegapixels").value) || 0) * 1000000;
  const minBytes = Math.max(0, Number($("#minFileMB").value) || 0) * 1048576;
  const maxBytes = Number($("#maxFileMB").value) > 0 ? Number($("#maxFileMB").value) * 1048576 : Infinity;
  const orientation = $("#orientation").value;
  const urlFilter = $("#urlFilter").value.trim().toLowerCase();
  const keyword = $("#keywordFilter").value.trim().toLowerCase();
  const filters = {
    minWidth, maxWidth, minHeight, maxHeight, minPixels, minBytes, maxBytes, orientation, urlFilter, keyword,
    visualRanking: $("#visualRanking").checked,
    keywordAllTerms: $("#keywordAllTerms").checked
  };
  const filtered = filterGalleryImages(state.images, filters, state);
  state.visible = filtered.visible;
  state.filterExclusions = filtered.exclusions;
  state.filterDiagnostics = filtered.diagnostics;
  if($("#visualRanking").checked && $("#resultSort").value==="default"){
    state.visible=JingSouVisualScore.rank(state.visible,keyword,visualRecords,Number($("#visualWeight").value),
      (image,query)=>JingSouPageTextIndex.score(image,query,{requireAll:$("#keywordAllTerms").checked}),{raw:state.images,taskId:state.taskId,createdAt:Number(state.taskCreatedAt)||0});
  }
  // Only reorder when the user asked for text matching and left the sort at default.
  // Keep the original result list intact; the UI receives ranked card copies.
  if(keyword && !$("#visualRanking").checked && $("#resultSort").value==="default"){
    const original=state.visible;
    state.visible=JingSouPageTextIndex.rank(original,keyword,{requireAll:$("#keywordAllTerms").checked});
  }
  // Non-destructive cross-engine grouping is an opt-in view. It only groups
  // exact URL evidence after safe normalization and never mutates state.images.
  const sort = $("#resultSort").value;
  const fused=!state.selectedOnly&&sort==="evidence"?JingSouFusionV3.view(state.visible,{
    fold:state.sameSourceView&&!state.pixelView,query:keyword,records:visualRecords,taskId:state.taskId,createdAt:state.taskCreatedAt,raw:state.images,
    weight:Number($("#visualWeight").value),scoreText:JingSouPageTextIndex.score,
    quality:JingSouGalleryQuality,requireAll:$("#keywordAllTerms").checked}):null;
  const duplicateView=fused||(!state.selectedOnly&&state.sameSourceView&&!state.pixelView?JingSouCrossEngine.view(state.visible):null);
  if(duplicateView)state.visible=duplicateView.images;
  const groupStatus=$("#sameSourceStatus");
  groupStatus.hidden=!state.sameSourceView&&!fused;
  if(duplicateView)groupStatus.textContent=
    "同源视图：原始匹配 "+duplicateView.raw+" 张 → 显示 "+duplicateView.unique+
    " 张；归并 "+duplicateView.collapsed+" 张。仅按相同图片地址归并，不是视觉相似判断；原始图片、引擎及已选项目都保留。";
  if(fused)groupStatus.textContent="联合证据排序：原始匹配 "+fused.raw+" 张 → 显示 "+fused.unique+" 张；仅严格相同地址归并，证据只属于对应卡片。联合证据优先，缺项不补分。请输入来源文字、主动核验视觉；筛选条件保持有效。";
  if (sort !== "default" && sort !== "evidence") {
    const factor = sort.endsWith("desc") ? -1 : 1;
    const metric = sort.startsWith("bytes")
      ? (image) => JingSouGalleryQuality.effectiveBytes(image)
      : (image) => {
          const d=JingSouGalleryQuality.effectiveDimensions(image);
          return d.width*d.height;
        };
    state.visible = state.visible.map((image,index) => ({image,index}))
      .sort((a,b) => {
        const av = metric(a.image), bv = metric(b.image);
        // Unavailable size/dimensions always sort last, regardless of direction.
        if (!av && bv) return 1;
        if (av && !bv) return -1;
        return (av - bv) * factor || a.index - b.index;
      }).map((entry) => entry.image);
  }
  if(!state.selectedOnly&&state.pixelView){
    const pixels=JingSouPixelsV3.view(state.visible,pixelRecords,state.taskId,state.images);state.visible=pixels.images;
    groupStatus.hidden=false;groupStatus.textContent=`解码预览帧归并：${pixels.raw} 张 → ${pixels.unique} 张；其中 ${pixels.checked} 张有本次像素证据。原图、引擎及选择均保留；取消归并可查看全部。`;
  }
  if(typeof JingSouNearV3!=="undefined"&&$("#nearPreviewView")?.checked){
    const near=JingSouNearV3.annotate(state.visible,pixelRecords,state.taskId,state.images);state.visible=near.images;
    $("#nearPreviewStatus").textContent=`近似候选 ${near.pairs} 对；${near.checked} 张有有效特征。仅提示，不归并。`;
  }else if($("#nearPreviewStatus"))$("#nearPreviewStatus").textContent="";
  const diagnosis = Object.entries(state.engineStatuses)
    .filter(([,value]) => value?.diagnosis && value.diagnosis !== "OK")
    .map(([id,value]) => (value.name || id) + ": " + value.diagnosis);
  const progress = Object.values(state.engineStatuses);
  const finished = progress.filter((item) => isTerminalEngineStatus(item.status)).length;
  const qualityCounts=JingSouGalleryQuality.explain(state.images);
  $("#summary").textContent=state.selectedOnly?
    `查看已选：${state.visible.length} 张（暂不应用图库筛选；点击筛选按钮退出此视图）`:
    state.quickFilter==="large"?
    "高清大图：显示 "+state.visible.length+" 张（已核验原图≥4MP "+qualityCounts["verified-large"]+
    " · 预览≥4MP "+qualityCounts["preview-large"]+
    " · 原图待核验 "+qualityCounts["unverified-candidate"]+
    " · 未达4MP "+qualityCounts["below-threshold"]+"）。待核验不代表达到高清标准。":
    state.running ? `正在搜索 ${finished}/${progress.length} 个网站 · 已实时采集 ${state.images.length} 张` :
    `找到 ${state.visible.length} 张图片 · 共采集 ${state.images.length} 张`;
  const filterDiagnostics = $("#filterDiagnostics");
  if (filterDiagnostics) {
    const diagnosticText = formatGalleryFilterDiagnostics(state, state.filterDiagnostics);
    filterDiagnostics.textContent = diagnosticText;
    filterDiagnostics.hidden = !diagnosticText;
  }
  if (!state.running && state.images.length) $("#refreshState").textContent = "结果已同步";
  // CSS masonry fills columns top-to-bottom; a descending array therefore
  // still looks unsorted across the screen. Switch to row-major grid only
  // while the user explicitly requests numeric ordering.
  $("#grid").classList.toggle("sorted-order",sort!=="default");
  // Avoid rebuilding every thumbnail after each arriving engine batch.
  // Retain decoded image nodes, active checkbox state and DOM order where safe.
  state.visible=state.visible.map(image=>{const record=visualRecords.get(resultSelectionId(image));const value=record?.taskId===state.taskId&&record.url===String(image.url||image.originalUrl||"")?record.visual:null;return {...image,_liveVisual:value};});
  const budget=JingSouRenderBudget.page(state.visible,budgetEnabled,budgetPage);budgetPage=budget.index;
  $("#budgetPrev").hidden=$("#budgetNext").hidden=!budgetEnabled;$("#budgetPrev").disabled=budget.index===0;$("#budgetNext").disabled=budget.index+1>=budget.pages;
  $("#budgetStatus").textContent=budgetEnabled?`第 ${budget.index+1}/${budget.pages} 页 · 当前渲染 ${budget.items.length}/${budget.total} 张 · 全选/反选作用于全部筛选结果，Shift/框选仅本页`:"";
  if(virtualEnabled)renderVirtualWindow(true);else{const grid=$("#grid");if(grid.classList.contains("virtual-window")||grid.classList.contains("virtual-masonry")){grid.classList.remove("virtual-masonry");grid.style.removeProperty("--masonry-height");masonryPlan=null;grid.classList.remove("virtual-window");grid.style.removeProperty("padding-top");grid.style.removeProperty("padding-bottom");grid.style.removeProperty("--virtual-cols");}virtualStamp="";JingSouGridReconcile.render(
    grid,
    budget.items,
    (image,index)=>makeCard(image,budget.start+index,index),
    resultSelectionId,
    state.selected,
    galleryCardRenderContext(index=>budget.start+index)
  );}
  $("#emptyState").hidden = state.visible.length !== 0;
  if (!state.visible.length) {
    $("#emptyState b").textContent = state.running ? "正在获取各搜索网站结果…" : "没有符合条件的图片";
    $("#emptyState span").textContent = state.running ? "结果会在采集完成后自动出现在这里"
      : !state.selectedOnly && state.quickFilter==="large" && state.images.length ?
        "已采集 "+state.images.length+" 张，当前没有符合条件的已核验 4MP 原图。待核验候选不会显示在高清筛选中；点击「全部」查看。"
      : state.images.length && !state.visible.length ? "已采集 " + state.images.length + " 张，当前全部被图库筛选条件排除；可重置筛选器"
      : diagnosis.length ? "采集诊断：" + diagnosis.slice(0,3).join("；") + "。可在插件诊断中心查看详细计数"
      : "没有图片结果，请在诊断中心检查引擎识别与采集阶段";
  }
  // Bind selection operations to the result array actually rendered.
  state.selectionViewImages=state.images;
  const unique=new Set(),ambiguous=new Set();
  for(const image of state.images){const id=resultSelectionId(image);if(!id)continue;if(unique.has(id))ambiguous.add(id);else unique.add(id);}
  for(const id of ambiguous)unique.delete(id);
  state.selectionViewIds=unique;
  updateSelectionBar();
  JingSouEvidencePopover.refresh?.();
}

function galleryCardRenderContext(indexAt){
 return {scope:JSON.stringify([state.taskId,state.taskCreatedAt,state.quickFilter,state.lazyPreview,virtualEnabled]),indexAt};
}

function renderVirtualWindow(force=false){
 const grid=$("#grid");if(!grid||!virtualEnabled)return;
 // Do not recycle cards during an active rubber-band selection.
 if(!force&&$("#selectionBox")?.style.display==="block")return;
 const size=$("#thumbSize").value,compact=$("#layout").value==="compact",minWidth=compact?(size==="small"?150:size==="large"?260:195):size==="small"?150:size==="large"?290:210;
 const imageHeight=compact?(size==="small"?115:size==="large"?190:145):size==="small"?140:size==="large"?250:190;
 const infoHeight=(state.quickFilter==="large"?124:94),rowHeight=imageHeight+infoHeight;
 grid.style.setProperty("--virtual-row-height",rowHeight+"px");grid.style.setProperty("--virtual-image-height",imageHeight+"px");
 if($("#masonryVirtualMode")?.checked&&$("#resultSort").value==="default"){
  const rect=grid.getBoundingClientRect(),width=grid.clientWidth;if(force||!masonryPlan||masonryPlan.width!==width)masonryPlan=JingSouRenderBudget.masonryLayout(state.visible,width,minWidth,infoHeight);
  const plan=masonryPlan,rows=JingSouRenderBudget.masonryWindow(plan,Math.max(0,-rect.top),Math.max(0,window.innerHeight-Math.max(0,rect.top))),stamp='m:'+plan.width+':'+rows.map(x=>x.index).join(',');if(!force&&stamp===virtualStamp)return;
  virtualStamp=stamp;grid.classList.remove("virtual-window");grid.classList.add("virtual-masonry");grid.style.removeProperty("padding-top");grid.style.removeProperty("padding-bottom");grid.style.setProperty("--masonry-height",plan.height+"px");
  JingSouGridReconcile.render(grid,rows.map(x=>state.visible[x.index]),(image,index)=>makeCard(image,rows[index].index,index),resultSelectionId,state.selected,galleryCardRenderContext(index=>rows[index].index));
  for(const [i,r] of rows.entries()){const node=grid.children[i];for(const [k,v] of Object.entries({x:r.x,y:r.y,w:r.width,h:r.height,'image-h':r.imageHeight}))node.style.setProperty('--masonry-'+k,v+'px');}
  $("#budgetStatus").textContent=`变高瀑布流 · 当前渲染 ${rows.length}/${plan.total} 张 · 全选/反选作用于全部筛选结果，Shift/框选仅当前渲染区`;return;
 }
 grid.classList.remove("virtual-masonry");grid.style.removeProperty("--masonry-height");masonryPlan=null;
 const rect=grid.getBoundingClientRect(),slice=JingSouRenderBudget.windowSlice(state.visible,grid.clientWidth,Math.max(0,-rect.top),Math.max(0,window.innerHeight-Math.max(0,rect.top)),minWidth,rowHeight),stamp=[slice.start,slice.end,slice.cols,slice.total].join(":");
 if(!force&&stamp===virtualStamp)return;
 virtualStamp=stamp;grid.classList.add("virtual-window");grid.style.setProperty("--virtual-cols",String(slice.cols));grid.style.paddingTop=slice.top+"px";grid.style.paddingBottom=slice.bottom+"px";
 JingSouGridReconcile.render(grid,slice.items,(image,index)=>makeCard(image,slice.start+index,index),resultSelectionId,state.selected,galleryCardRenderContext(index=>slice.start+index));
 $("#budgetStatus").textContent=`连续滚动 · 当前渲染 ${slice.items.length}/${slice.total} 张 · 全选/反选作用于全部筛选结果，Shift/框选仅当前渲染区`;
}

async function exportCurrentBugChain(){
 const button=$("#exportCurrentBugChain");
 if(button.disabled)return;
 button.disabled=true;
 const summary=$("#summary"),taskId=state.taskId,createdAt=state.taskCreatedAt;
 const current=()=>state.taskId===taskId&&state.taskCreatedAt===createdAt;
 if(!taskId){button.disabled=false;return;}
 try{
   const stored=await chrome.storage.local.get([
     "diagnosticTraceEvents","diagnosticLogs","engineHealth"
   ]);
   // The current task filter prevents mixing unrelated searches. Use only
   // numerical and enumerated telemetry; NEVER serialize state.images,
   // state.sourceImage, searchValue, site URLs or raw console errors.
   if(!current())return;
   const report=JingSouBugChain.buildReport({
     taskId,events:stored.diagnosticTraceEvents||[],
     logs:stored.diagnosticLogs||[],health:stored.engineHealth||{},
     version:chrome.runtime.getManifest().version
   });
   if(!report.chains.length){
     summary.textContent="本任务还没有诊断链；完成一次搜索后再导出";
     return;
   }
   if(!current())return;
   const saved=await JingSouBugChain.saveReport(report);
   if(!current())return;
   summary.textContent=saved.matched
     ?"Bug 链已保存并核对文件名："+saved.actual+" · "+report.summary.engineChains+" 条引擎链 · "+report.summary.failures+" 条含故障"
     :"Bug 链已保存，但实际文件名不符合约定："+saved.actual+"；应为 "+saved.expected+"。请检查浏览器或下载管理扩展。";
 }catch(error){
   if(current())summary.textContent="Bug 链保存或文件名核验未完成；请检查浏览器下载记录，不要盲目重复导出。";
 }finally{button.disabled=false;}
}
function resultSelectionId(image) { return image?.resultId || image?.url || ""; }
function selectImageByClick(image,event,taskId=state.taskId,createdAt=state.taskCreatedAt){
  const id=resultSelectionId(image);
  if(state.selectionViewImages!==state.images||taskId!==state.taskId||createdAt!==state.taskCreatedAt||!state.selectionViewIds?.has(id)){
    event?.preventDefault?.();return;
  }
  const visibleIds=JingSouGallerySelection.visualOrder(
    [...document.querySelectorAll("#grid .item")].map(card=>{
      const rect=card.getBoundingClientRect();
      return {id:card.querySelector('input[type="checkbox"]')?.dataset.url,
        top:rect.top,left:rect.left};
    })
  ).filter(id=>state.selectionViewIds.has(id));
  const changed=JingSouGallerySelection.apply(state.selected,visibleIds,selectionAnchorId,id,Boolean(event?.shiftKey));
  state.selected=changed.selected;
  selectionAnchorId=changed.anchorId;
  // All image cards are updated in place. Do not rebuild hundreds of previews
  // on each Shift click; the source list, image geometry and scroll remain stable.
  document.querySelectorAll("#grid .item").forEach(card=>{
    const checkbox=card.querySelector('input[type="checkbox"]');
    if(!checkbox)return;
    const checked=state.selected.has(checkbox.dataset.url);
    checkbox.checked=checked;
    card.classList.toggle("selected",checked);
  });
  updateSelectionBar();
  if(changed.range)$("#selectionHint").textContent=
    "Shift 已按可见行从左到右选择 "+changed.count+" 张（含首尾）· 共选择 "+state.selected.size+" 张";
}

function reportFirstVisibleImageReady(image,img){
 const taskId=state.taskId,createdAt=Number(state.taskCreatedAt)||0,scope=JSON.stringify([taskId,createdAt]);
 const current=()=>state.taskId===taskId&&(Number(state.taskCreatedAt)||0)===createdAt;
 if(visualFirstPending===scope||visualFirstRecorded===scope||!taskId||!createdAt||
    document.visibilityState!=="visible")return;
 const bounds=img.getBoundingClientRect();
 if(!bounds.width||!bounds.height||bounds.bottom<=0||
    bounds.top>=window.innerHeight||bounds.right<=0||bounds.left>=window.innerWidth)return;
 visualFirstPending=scope;
 requestAnimationFrame(()=>requestAnimationFrame(async()=>{
   if(visualFirstPending===scope)visualFirstPending=null;
   if(!current()||visualFirstRecorded===scope||document.visibilityState!=="visible"||!img.isConnected||
      !img.naturalWidth||!img.naturalHeight)return;
   visualFirstRecorded=scope;
   try{
     const result=await chrome.runtime.sendMessage({
       type:"galleryFirstVisibleReady",taskId,createdAt,
       engineId:String(image.engineId||"unknown")
     });
     if(current()&&result?.ok&&!result.duplicate&&Number(result.firstVisibleReadyMs)>0){
       const note=$("#visualReadyStatus");
       note.hidden=false;
       note.textContent="首张可见图加载就绪约 "+
         result.firstVisibleReadyMs+"ms（从搜索任务创建起；非严格绘制耗时）";
     }
   }catch{
     // Network/worker error is observable in the diagnostic chain, but must
     // never prevent image rendering or make the photo appear invalid.
   }
 }));
}

function galleryCardImageSources(image,quickFilter=state.quickFilter){
  const preview=String(image?.url||image?.originalUrl||"").trim();
  const original=quickFilter==="large"&&JingSouGalleryQuality.verifiedOriginalMatches(image)
    ?String(image?.verifiedOriginalUrl||"").trim():"";
  return [...new Set([original,preview].filter(Boolean))];
}

function makeCard(image, index, fetchIndex=index) {
  const cardTaskId=state.taskId,cardCreatedAt=state.taskCreatedAt;
  const card = document.createElement("div");
  card.className = "item";
  const check = document.createElement("input");
  check.type = "checkbox"; check.dataset.url = resultSelectionId(image); check.dataset.originalUrl = image.originalUrl || image.url; check.checked = state.selected.has(resultSelectionId(image));
  card.classList.toggle("selected", check.checked);
  check.addEventListener("click", (event) => {
    event.stopPropagation();
    selectImageByClick(image,event,cardTaskId,cardCreatedAt);
  });
  const img = document.createElement("img");
  // The verified-only HD view displays the verified original first; ordinary
  // views retain the lightweight provider preview. If the original is offline,
  // fall back to that preview without changing its verification evidence.
  const imageSources=galleryCardImageSources(image);
  let imageSourceIndex=0;
  const fetchPolicy=previewFetchPolicy(fetchIndex,state.lazyPreview);
  img.loading=virtualEnabled?"eager":fetchPolicy.loading;img.fetchPriority=fetchPolicy.fetchPriority;
  img.decoding=fetchPolicy.decoding;
  img.referrerPolicy = "no-referrer";
  img.addEventListener("error", () => {
    if(imageSourceIndex+1<imageSources.length){img.src=imageSources[++imageSourceIndex];return;}
    card.classList.add("broken");img.alt="图片加载失败，双击重试";
  });
  img.addEventListener("dblclick",event=>{
    if(!card.classList.contains("broken"))return;
    event.preventDefault();event.stopPropagation();card.classList.remove("broken");
    imageSourceIndex=0;if(imageSources[0])img.src=imageSources[0];
  });
  img.addEventListener("load", () => {
    if(state.taskId!==cardTaskId||state.taskCreatedAt!==cardCreatedAt||!img.isConnected)return;
    card.classList.remove("broken");
    reportFirstVisibleImageReady(image,img);
    const width=img.naturalWidth,height=img.naturalHeight;
    if(!width||!height)return;
    // A verified original is a different resource from the provider preview.
    // Keep its measured pixels in originalWidth/originalHeight; width/height
    // remain the preview dimensions used by preview classification.
    const loadedSource=String(imageSources[imageSourceIndex]||"").trim();
    const previewSource=String(image?.url||image?.originalUrl||"").trim();
    const loadedVerifiedOriginal=loadedSource===String(image?.verifiedOriginalUrl||"").trim()
      &&loadedSource!==previewSource&&JingSouGalleryQuality.verifiedOriginalMatches(image);
    if(loadedVerifiedOriginal){
      const dims=JingSouGalleryQuality.effectiveDimensions(image);
      size.textContent=String(dims.width)+" × "+String(dims.height)+" · 原图";
      badge.textContent=resolutionLevel(image);
      return;
    }
    const fellBackToPreview=imageSourceIndex>0&&loadedSource===previewSource;
    if(fellBackToPreview)size.textContent=`${width} × ${height} · 预览（原图加载失败）`;
    if (Number(image.width)!==width || Number(image.height)!==height) {
      image.width=width;image.height=height;
      // Visual ranking / same-source mode may use card copies. Write back the
      // measured PREVIEW pixels to the owning record to avoid endless
      // render→new clone→image.onload loops when dimensions were unknown.
      const raw=state.images.find(item=>resultSelectionId(item)===resultSelectionId(image)
        &&String(item.url||item.originalUrl||"")===String(image.url||image.originalUrl||""));
      if(raw){raw.width=width;raw.height=height;}
      const dims=JingSouGalleryQuality.effectiveDimensions(raw||image);
      if(!fellBackToPreview)size.textContent=`${dims.width} × ${dims.height}`+(dims.source==="verified-original"?" · 原图":" · 预览");
      badge.textContent=resolutionLevel(image);
      clearTimeout(dimensionsRenderTimer);
      dimensionsRenderTimer=setTimeout(render,120);
    }
  });
  if(imageSources[0])img.src=imageSources[0];
  img.addEventListener("click", event => {
    if(event.shiftKey)event.preventDefault();
    selectImageByClick(image,event,cardTaskId,cardCreatedAt);
  });
  const info = document.createElement("div"); info.className = "item-info";
  if(image.candidateKind==="detail-page-image"){
    const candidate=document.createElement("span");
    candidate.className="metadata-candidate-badge";
    candidate.textContent="详情页图片候选 · 低置信度";
    candidate.title="从父缩略图的同源详情页采集；尚未验证与父图的原图关系，不代表原图已核验";
    info.append(candidate);
  }
  if(image.candidateKind!=="detail-page-image"&&Array.isArray(image.detailPageCandidates)&&image.detailPageCandidates.length){
    const detailGroup=document.createElement("details");
    detailGroup.className="detail-page-candidate-group";
    const detailSummary=document.createElement("summary");
    detailSummary.textContent="详情页候选（"+image.detailPageCandidates.length+"）";
    detailGroup.append(detailSummary);
    const selectedDetail=new Set(JingSouGalleryQuality.selectedDetailPageCandidateUrls(image));
    for(const candidate of image.detailPageCandidates.slice(0,12)){
      const url=String(candidate?.url||"");
      const line=document.createElement("div");
      line.className="detail-page-candidate-row";
      const label=document.createElement("span");
      let host="详情页";
      try{host=new URL(candidate?.detailPageUrl).hostname;}catch{}
      label.textContent=(Number(candidate?.width)||0)+" × "+(Number(candidate?.height)||0)+" · "+host+" · 低置信度";
      const add=document.createElement("button");
      add.type="button";
      let eligible=false;
      try{JingSouGalleryQuality.selectDetailPageCandidate(image,url);eligible=true;}catch{}
      add.textContent=selectedDetail.has(url)?"已加入核验候选":"加入原图核验候选";
      add.disabled=selectedDetail.has(url)||!eligible;
      add.addEventListener("click",async event=>{
        event.preventDefault();event.stopPropagation();
        if(add.disabled)return;
        const context=captureCardAction(image,cardTaskId,cardCreatedAt);
        if(!context.current())return;
        add.disabled=true;
        try{
          const fresh=await context.reread();
          if(!fresh)throw Error("图库卡片已变化");
          JingSouGalleryQuality.selectDetailPageCandidate(fresh,url);
          const selectionId=resultSelectionId(fresh),preview=String(fresh.url||""),engineId=fresh.engineId;
          const committed=await JingSouGalleryQuality.commitGalleryEvidence(chrome.storage.local,navigator.locks,{
            taskId:context.taskId,createdAt:context.createdAt,current:context.current,
            acceptSnapshot:latest=>!!context.resolve(latest.images),
            transform:rows=>rows.map(current=>{
              if(resultSelectionId(current)!==selectionId||current.url!==preview||current.engineId!==engineId)return current;
              return JingSouGalleryQuality.selectDetailPageCandidate(current,url);
            })
          });
          if(!committed||!context.taskCurrent())throw Error("图库任务已变化，候选未写入");
          invalidatePixelEvidence(null,{images:committed.images,taskId:context.taskId,createdAt:context.createdAt});
          state.images=committed.images;
          render();
          $("#summary").textContent="详情页候选已加入原图核验候选；尚未验证实际字节、SHA-256 或原图像素。请再点击“核验”。";
        }catch(error){
          if(context.current())$("#summary").textContent="详情页候选未加入："+String(error?.message||error);
        }finally{add.disabled=false;}
      });
      line.append(label,add);
      detailGroup.append(line);
    }
    info.append(detailGroup);
  }
  if(image.candidateKind==="publisher-metadata"||image.publisherMetadataCandidate===true){
    const candidate=document.createElement("span");
    candidate.className="metadata-candidate-badge";
    candidate.textContent="网页元数据候选 · 低置信度";
    candidate.title="仅来源页元数据提示；未验证原图身份、尺寸或像素，不自动作为原图候选";
    info.append(candidate);
  }
  const name = document.createElement("b"); name.textContent = image.sourceEngine || image.alt || `图片 ${index + 1}`; name.title = name.textContent;
  const size = document.createElement("span");
  const displayDims=JingSouGalleryQuality.effectiveDimensions(image);
  size.textContent=displayDims.width&&displayDims.height ?
    `${displayDims.width} × ${displayDims.height}`+(displayDims.source==="verified-original"?" · 原图":" · 预览") : "尺寸未知";
  if(!state.selectedOnly&&state.quickFilter==="large"){
    const quality=JingSouGalleryQuality.classify(image);
    const evidence=document.createElement("span");evidence.className="quality-evidence";
    evidence.textContent=quality.status==="verified-large"?"≥4MP · 原图已核验":
      quality.status==="preview-large"?"≥4MP · 预览尺寸":
      quality.status==="unverified-candidate"?"高清待核验 · 不能当作达标":"未达高清";
    info.append(evidence);
  }
  const badge = document.createElement("span"); badge.className = "size-badge"; badge.textContent = resolutionLevel(image);
  const originalSize = document.createElement("span");
  originalSize.className = "original-size-status";
  originalSize.textContent = JingSouGalleryQuality.verifiedOriginalMatches(image) &&
    image.originalWidth && image.originalHeight
    ? "原图已核验：" + image.originalWidth + " × " + image.originalHeight
    : "原图像素未核验（当前为预览尺寸）";
  const verifyButton = document.createElement("button");
  verifyButton.type = "button";
  verifyButton.className = "verify-original-button";
  verifyButton.textContent = "核验";
  verifyButton.setAttribute("aria-label", "核验原图像素");
  verifyButton.title = originalSize.textContent;
  originalSize.hidden = true;
  originalSize.setAttribute("role", "status");
  verifyButton.addEventListener("click", async event=>{
    event.preventDefault();event.stopPropagation();
    if(verifyButton.disabled||highResolutionVerificationRunning||
       highResolutionCardVerificationRunning)return;
    const context=captureCardAction(image,cardTaskId,cardCreatedAt);
    if(!context.current())return;
    const singleProgress=(phase,completed=0,checked=null,message="")=>
      context.taskCurrent()&&JingSouHDProgress.update($("#highResolutionProgress"),{
        phase,total:1,completed,
        large:checked?.status==="verified-large"?1:0,
        below:checked?.status==="verified-below-threshold"?1:0,
        noOriginal:checked?.status==="no-original"?1:0,
        failed:checked?.status==="unverified"?1:0,
        attempted:checked?.attempted||0,
        recovered:checked?.attempted>1&&String(checked?.status||"").startsWith("verified-")?1:0,
        message
      });
    const {taskId,createdAt}=context,preview=image.url||"",
      selectionId=resultSelectionId(image),
      auditIdentity=JingSouGalleryQuality.originalAuditIdentity(image);
    const auditCurrent=context.current;
    originalSize.hidden=false;
    verifyButton.disabled=true;
    highResolutionCardVerificationRunning=true;
    singleProgress("running",0,null,"单张核验：最多3个原图候选");
    originalSize.textContent="正在依次核验原图候选（最多3个）…";
    try{
      // Request only the explicitly clicked card's origins in the original
      // user gesture. Do not read any image until durable identity is rechecked.
      await requestOriginalCandidateOrigins([image]);
      const fresh=await context.reread();
      if(!fresh){originalSize.textContent="图片已变化，未开始核验";singleProgress("cancelled",0,null,"图片已变化");return;}
      const checked=await JingSouGalleryQuality.verifyCandidates(fresh,
        async url=>{if(!await context.reread())throw Error("图片已变化");return measureOriginalImage(url,8000);},
        {maxCandidates:3,isCancelled:()=>!auditCurrent()});
      const photoEvidenceRecords=["verified-large","verified-below-threshold"].includes(checked.status)?[JingSouGalleryQuality.photoEvidenceRecord(fresh,checked,{taskId,createdAt})]:[];
      if(checked.status==="cancelled"||!auditCurrent()){
        originalSize.textContent="任务已切换，本次原图核验结果未写入";
        singleProgress("cancelled",0,checked,"任务已切换");
        return;
      }
      if(!await context.reread()){
        originalSize.textContent="原图候选已变化，请重新核验";
        singleProgress("cancelled",0,checked,"原图候选已变化");
        return;
      }
      // Commit only to the image with the same identity, preview and current
      // preferred URL. Re-read the latest snapshot before writing.
      let matched=0;
      const committed=await JingSouGalleryQuality.commitGalleryEvidence(chrome.storage.local,navigator.locks,{taskId,createdAt,current:auditCurrent,acceptSnapshot:latest=>!!context.resolve(latest.images),transform:rows=>rows.map(current=>{
        if(resultSelectionId(current)!==selectionId||String(current.url||"")!==preview)return current;
        const patch=JingSouGalleryQuality.guardedVerificationPatch(current,auditIdentity,checked,{taskId,createdAt});
        if(!Object.keys(patch).length)return current;
        matched++;
        return {...current,...patch};
      }),photoEvidenceRecords});
      if(!committed||!matched){originalSize.textContent="图库或图片已更新，本次结果未确认";singleProgress("cancelled",0,checked,"图片已更新");return;}
      if(state.taskId!==taskId||(Number(state.taskCreatedAt)||0)!==createdAt){singleProgress("cancelled",0,checked,"任务已切换");return;}
      const images=committed.images;
      invalidatePixelEvidence(null,{images,taskId,createdAt});clearSearchFeedback();state.images=images;
      render();
      const label=checked.status==="verified-large"?"原图实际像素达4MP":
        checked.status==="verified-below-threshold"?"已读取原图但未达4MP":
        checked.status==="no-original"?"无可核验原图":"所有候选均未读取到有效像素";
      const savedImage=images.find(row=>resultSelectionId(row)===selectionId);
      const syncLabel=savedImage?.photoEvidenceSyncStatus==="synced"?" · 照片证据已同步":" · 照片证据同步未确认";
      $("#summary").textContent=label+syncLabel+" · 尝试 "+checked.attempted+
        " 个候选 · 失败 "+checked.failed+" 个；未核验不代表低清晰度";
      singleProgress("done",1,checked,"单张核验完成");
    }catch(error){
      originalSize.textContent="原图核验异常："+String(error?.message||error).slice(0,100);
      singleProgress("error",0,null,"核验异常；未读取到有效像素");
    }finally{
      verifyButton.disabled=false;
      highResolutionCardVerificationRunning=false;
    }
  });

  if(Number(image._sameSourceCount)>1){
    const hint=document.createElement("span");
    hint.className="same-source-badge";
    const engines=Number(image._sameSourceEngines)||1;
    hint.textContent=(image._pixelFold?"预览帧相同 ":"同源 ")+image._sameSourceCount+" 张 · "+engines+" 引擎";
    hint.title=image._pixelFold?"解码预览帧像素相同，不证明原图一致。取消归并查看各引擎独立卡片。":"仅依据可对应的相同 URL 归并；不是像素相似度判断。切换为全部结果可查看每个搜索引擎的独立卡片。";
    info.append(hint);
  }
  if(image._nearPreview){const hint=document.createElement("span");hint.className="same-source-badge";hint.textContent="近似预览候选 "+image._nearPreview.count+" 张";hint.title="粗粒度颜色与边缘相近，需人工比较；不证明相同原图";info.append(hint);}
  if(image._fusionEvidence){const hint=document.createElement("span");hint.className="same-source-badge";hint.textContent=JingSouFusionV3.label(image._fusionEvidence);info.append(hint);}
  const fileInfo = document.createElement("span");
  const knownBytes = JingSouGalleryQuality.effectiveBytes(image);
  fileInfo.textContent = knownBytes > 0 ? `大小：${(knownBytes / 1048576).toFixed(2)} MB` : "大小：未知";
  fileInfo.title = "文件" + fileInfo.textContent;
  const dimensions = document.createElement("div");
  dimensions.className = "item-info-row";
  dimensions.append(name, size, badge);
  const fileDetails = document.createElement("div");
  fileDetails.className = "item-info-row";
  fileDetails.append(fileInfo);
  const associated = createAssociatedInfo(image,cardTaskId,cardCreatedAt);
  if (associated) fileDetails.append(associated);
  fileDetails.append(createCardSourceStatus(image,cardTaskId,cardCreatedAt));
  fileDetails.append(verifyButton);
  info.append(dimensions, fileDetails, originalSize);
  const learnerReceipts=JingSouGalleryQuality.learnerComparisonRecords(image);if(learnerReceipts.length){const hint=document.createElement("span");hint.className="same-source-badge";hint.textContent="学习器历史比较 "+learnerReceipts.length+" 条";hint.title="历史候选比较，不代表当前原图认证";info.append(hint);}
  {
    const sourceUrl=getImageSourcePage(image);
    const visualRecord=visualRecords.get(resultSelectionId(image));
    const activeVisual=state.images.filter(row=>resultSelectionId(row)===resultSelectionId(image)).length===1&&JingSouVisualScore.recordMatches(visualRecord,image,{taskId:state.taskId,createdAt:Number(state.taskCreatedAt)||0})?visualRecord.visual:null;
    const evidence=JingSouEvidenceStatus.status({...image,visualSimilarity:activeVisual},sourceUrl);
    const quality=JingSouGalleryQuality.classify(image);
    const dims=JingSouGalleryQuality.effectiveDimensions(image);
    const verification=String(image.originalVerificationStatus||"");
    // Original pixels and semantic similarity are independent evidence types.
    evidence.originalQuality=JingSouGalleryQuality.verifiedOriginalMatches(image)
      ?("原图已核验 "+dims.width+" × "+dims.height+
        (quality.status==="verified-large"?" · 达到4MP":" · 未达4MP")+
        (image.photoEvidenceSyncStatus==="synced"?" · 照片证据已同步":" · 照片证据同步待确认"))
      :verification==="no-original"?"无独立可核验原图"
      :verification==="unverified"?"原图核验失败或受限，不能判定低清"
      :"原图像素未核验";

    const trigger=document.createElement("button");
    const evidenceCurrent=()=>trigger.isConnected&&state.taskId===cardTaskId&&state.taskCreatedAt===cardCreatedAt;
    trigger.type="button";trigger.className="evidence-popover-trigger";trigger.dataset.evidenceId=resultSelectionId(image);trigger.dataset.evidenceTask=cardTaskId;trigger.dataset.evidenceGeneration=String(cardCreatedAt);trigger.jingsouEvidence=evidence;trigger.jingsouInspect=sourceUrl?()=>{if(evidenceCurrent())return indexPublisherPages([sourceUrl],[image]);}:null;
    trigger.textContent="证据检验 · "+(evidence.combined==="证据不足"?"证据不足":"已评分")+" ▾";
    trigger.title="查看视觉、文字、综合和来源证据（2×2）";
    trigger.setAttribute("aria-haspopup","dialog");
    trigger.setAttribute("aria-expanded","false");
    trigger.setAttribute("aria-controls","jingsouEvidencePopover");
    trigger.addEventListener("click",event=>{
      event.preventDefault();event.stopPropagation();
      if(evidenceCurrent())JingSouEvidencePopover.show(trigger,trigger.jingsouEvidence,trigger.jingsouInspect);
    });
    info.append(trigger);
  }
  const topLeft = createCornerActions("corner-tl");
  const topLeftSource=getImageSourcePage(image);
  if(topLeftSource){
    const sourceLink=createSourceLink(image,topLeftSource,"来源网址");
    bindCardNavigation(sourceLink,image,cardTaskId,cardCreatedAt,"source",topLeftSource);
    topLeft.append(sourceLink);
  }else topLeft.append(createUnavailableSourceBadge(image,"来源网址"));
  const topRight = createCornerActions("corner-tr");
  const detailPageCandidate=image.candidateKind==="detail-page-image";
  const originalLink = makeLink(image.originalUrl || image.url, detailPageCandidate?"详情页候选":"原图");
  bindCardNavigation(originalLink,image,cardTaskId,cardCreatedAt,"original",image.originalUrl||image.url);
  if(!isImageHttpUrl(image.originalUrl||image.url)){originalLink.removeAttribute("href");originalLink.setAttribute("aria-disabled","true");}
  originalLink.title = detailPageCandidate
    ? "详情页图片候选；与父图原图关系未验证"
    : image.originalLinkStatus === "candidate"
      ? "原图候选链接，清晰度待核验"
      : image.originalLinkStatus === "preview-only" ? "当前链接为预览图" : "图片链接，原图清晰度待核验";
  topRight.append(originalLink);

  const bottomLeft = createCornerActions("corner-bl");
  bottomLeft.append(createImageAction("找大图", "使用本地规则查找当前图片的大图候选", () => openCardHd(image,cardTaskId,cardCreatedAt)));
  const bottomRight = createCornerActions("corner-br");
  bottomRight.append(createImageAction("下载", "直接下载当前图片", () => downloadSingleImage(image,cardTaskId,cardCreatedAt)));
  const surface = document.createElement("div");
  surface.className = "image-surface";
  surface.append(img, topLeft, topRight, bottomLeft, bottomRight);
  card.append(check, surface, info); return card;
}

// User-triggered evidence pass: never label a preview-only URL as verified original.
// A completed run records the exact observed pixel dimensions and failure reason.
let highResolutionVerificationRunning=false,hdStopRequested=false;
let highResolutionCardVerificationRunning=false;
const photoVerifyWorkerId='gallery-tab:'+crypto.randomUUID();
async function photoBatchQueueUpsert(taskId,createdAt,batchId,status,completed,total,checkpoint,lastError=''){
 const Q=globalThis.JingSouPersistentTaskQueue;if(!Q||!navigator.locks?.request)throw Error('PHOTO_BATCH_QUEUE_UNAVAILABLE');
 const input={id:batchId,kind:'batch',ownerId:taskId,status,createdAt,updatedAt:Date.now(),progress:{completed,total},checkpoint,requiresUserAction:status==='paused'||status==='interrupted',lastError};
 // Keep presenting this tab's lease identity when leaving running; the queue clears the stored lease for terminal/checkpoint states.
 return Q.upsert(chrome.storage.local,navigator.locks,input,photoVerifyWorkerId);
}
async function startPhotoBatchQueue(taskId,createdAt,total){
 const Q=globalThis.JingSouPersistentTaskQueue;if(!Q)throw Error('PHOTO_BATCH_QUEUE_UNAVAILABLE');
 await Q.recoverOwner(chrome.storage.local,navigator.locks,taskId,photoVerifyWorkerId,{kind:'batch',idPrefix:'batch:photo-verify:'});
 const batchId='batch:photo-verify:'+taskId+':'+Date.now().toString(36);
 await photoBatchQueueUpsert(taskId,createdAt,batchId,'running',0,total,0,'');
 return batchId;
}
async function verifyHighResolutionSelection(scopeImages=null,scope="selected"){
 const taskId=state.taskId;if(!taskId)return;
 if(!navigator.locks?.request){$('#highResolutionStatus').textContent='当前浏览器不支持安全批量互斥，已停止核验';return;}
 try{
  return await navigator.locks.request('jingsou:photo-verification:'+taskId,{ifAvailable:true},async lock=>{
   if(!lock){$('#highResolutionStatus').textContent='该图库已有批量核验正在运行，请勿重复启动';return;}
   return verifyHighResolutionSelectionLocked(scopeImages,scope);
  });
 }catch(error){$('#highResolutionStatus').textContent='批量核验未启动：'+String(error?.message||error).slice(0,160);}
}
async function verifyHighResolutionSelectionLocked(scopeImages=null,scope="selected"){
 const button=$("#verifyHighResolution"),status=$("#highResolutionStatus");
 if(highResolutionVerificationRunning||highResolutionCardVerificationRunning||state.running||localHdBusy){
   status.textContent="正在核验另一张图片，请等待当前核验结束";
   return;
 }
 const visible=scopeImages||state.visible;
 // Respect an explicit selection; otherwise audit the next untested batch.
 // Verification outcomes already saved to the active task are not refetched.
 const batch=JingSouGalleryQuality.selectAuditBatch(
   visible,scopeImages?(scope==="all"?new Set():new Set(visible.map(resultSelectionId))):state.selected,resultSelectionId,{all:true});
 const targets=batch.targets;
 const batchNotice=" · 自动连续分批，每批30张";
 const progress=$("#highResolutionProgress");
 const counts={total:targets.length,completed:0,large:0,below:0,noOriginal:0,
   failed:0,attempted:0,recovered:0,evidenceSynced:0};
 const show=(phase,message="")=>JingSouHDProgress.update(progress,{...counts,phase,message});
 if(!targets.length){
   status.textContent="没有可核验的图库图片";
   show("empty","请先加载或筛选图片");
   return;
 }
 const taskId=state.taskId,createdAt=Number(state.taskCreatedAt)||0;
 const auditCurrent=()=>state.taskId===taskId&&(Number(state.taskCreatedAt)||0)===createdAt;
 const snapshots=targets.map(image=>({
   id:resultSelectionId(image),preview:image.url||"",
   auditIdentity:JingSouGalleryQuality.originalAuditIdentity(image),
   image:{...image,originalCandidateUrls:[...(image.originalCandidateUrls||[])],
     variants:[...(image.variants||[])]}
 }));
 highResolutionVerificationRunning=true;hdStopRequested=false;
 let batchQueueId='';
 const stopButton=$("#stopHighResolution");stopButton.hidden=false;stopButton.disabled=false;stopButton.onclick=()=>{hdStopRequested=true;stopButton.disabled=true;status.textContent="正在完成当前批次并保存，随后停止";};
 button.disabled=true;
 button.textContent="核验中…";
 show("running","最多3张图片并发，每张依次尝试最多3个原图候选");
 status.textContent="正在核验 0/"+snapshots.length+" 张"+batchNotice+"；仅实测像素可证明原图≥4MP";
 let cancelled=false;
 let totalApplied=0;
 try{
  batchQueueId=await startPhotoBatchQueue(taskId,createdAt,snapshots.length);
  await requestOriginalCandidateOrigins(snapshots.map(shot=>shot.image));
  for(let offset=0;offset<snapshots.length;offset+=30){
   if(hdStopRequested||state.running){if(batchQueueId)await photoBatchQueueUpsert(taskId,createdAt,batchQueueId,'paused',counts.completed,counts.total,counts.completed,'USER_STOPPED');show("cancelled","已保留前面批次；再次执行可继续未核验项");status.textContent="已停止："+counts.completed+"/"+counts.total+"；已写入 "+totalApplied+" 张";return;}
   const batchShots=snapshots.slice(offset,offset+30),results=new Map();
   await JingSouGalleryQuality.mapLimit(batchShots,3,async shot=>{
     if(!auditCurrent()){cancelled=true;return;}
     let checked;
     try{
       checked=await JingSouGalleryQuality.verifyCandidates(
         shot.image,url=>measureOriginalImage(url,8000),
         {maxCandidates:3,isCancelled:()=>!auditCurrent()}
       );
     }catch(error){
       checked={status:"unverified",attempted:0,failed:1,
         reason:"该图片核验异常；未能读取原图像素"};
     }
     if(checked.status==="cancelled"||!auditCurrent()){cancelled=true;return;}
     counts.attempted+=Number(checked.attempted)||0;
     results.set(shot.id,checked);
     if(checked.status==="verified-large")counts.large++;
     else if(checked.status==="verified-below-threshold")counts.below++;
     else if(checked.status==="no-original")counts.noOriginal++;
     else counts.failed++;
     if(checked.attempted>1&&checked.status.startsWith("verified-"))counts.recovered++;
     counts.completed++;
     const shown=show("running");
     status.textContent="高清核验 "+counts.completed+"/"+counts.total+
       " · "+shown.percent+"% · ≥4MP "+counts.large+
       " · 未达4MP "+counts.below+" · 无法核验 "+counts.failed;
   });
   if(cancelled||!auditCurrent()){
     if(batchQueueId)await photoBatchQueueUpsert(taskId,createdAt,batchQueueId,'interrupted',counts.completed,counts.total,counts.completed,'TASK_CHANGED');
     show("cancelled","任务切换；停止写入旧任务");
     status.textContent="任务已切换，核验中止；已提交的前序批次保留";
     return;
   }
   const expected=new Map(batchShots.map(x=>[x.id,x]));
   const photoEvidenceRecords=batchShots.flatMap(shot=>{const checked=results.get(shot.id);return checked&&["verified-large","verified-below-threshold"].includes(checked.status)?[JingSouGalleryQuality.photoEvidenceRecord(shot.image,checked,{taskId,createdAt})]:[];});
   let applied=0;
   const update=image=>{
     const id=resultSelectionId(image),shot=expected.get(id),checked=results.get(id);
     if(!shot||!checked||String(image.url||"")!==shot.preview)return image;
     const patch=JingSouGalleryQuality.guardedVerificationPatch(image,shot.auditIdentity,checked,{taskId,createdAt});
     if(!Object.keys(patch).length)return image;
     applied++;
     return {...image,...patch};
   };
   const committed=await JingSouGalleryQuality.commitGalleryEvidence(chrome.storage.local,navigator.locks,{taskId,createdAt,current:()=>state.taskId===taskId&&(Number(state.taskCreatedAt)||0)===createdAt,transform:rows=>rows.map(update),photoEvidenceRecords});
   if(!committed||state.taskId!==taskId||(Number(state.taskCreatedAt)||0)!==createdAt){if(batchQueueId)await photoBatchQueueUpsert(taskId,createdAt,batchQueueId,"interrupted",counts.completed,counts.total,counts.completed,"TASK_CHANGED");show("cancelled","任务切换；本批未确认");return;}
   const images=committed.images;
   await photoBatchQueueUpsert(taskId,createdAt,batchQueueId,'running',counts.completed,counts.total,counts.completed,'');
   counts.evidenceSynced+=images.filter(image=>expected.has(resultSelectionId(image))&&results.get(resultSelectionId(image))&&["verified-large","verified-below-threshold"].includes(results.get(resultSelectionId(image)).status)&&image.photoEvidenceSyncStatus==="synced").length;
   totalApplied+=applied;state.images=images;render();
  }
   await photoBatchQueueUpsert(taskId,createdAt,batchQueueId,'done',counts.completed,counts.total,counts.completed,'');
   show(totalApplied===counts.completed?"done":"error","写入 "+totalApplied+"/"+counts.completed+" 张；未能读取的图片不等于低分辨率");
   status.textContent="核验完成 "+counts.completed+"/"+counts.total+" · 已写入 "+totalApplied+" 张"+"：原图≥4MP "+counts.large+" · 未达4MP "+counts.below+
     " · 无独立原图 "+counts.noOriginal+" · 无法核验 "+counts.failed+
     " · 照片证据同步 "+counts.evidenceSynced+" 张 · 尝试候选 "+counts.attempted+" · 回退成功 "+counts.recovered;
 }catch(error){
   if(batchQueueId)await photoBatchQueueUpsert(taskId,createdAt,batchQueueId,'failed',counts.completed,counts.total,counts.completed,'PHOTO_VERIFY_FAILED').catch(()=>{});
   show("error","核验未全部完成，请查看诊断日志");
   status.textContent="高清核验异常，中断于 "+counts.completed+"/"+counts.total+
     " 张；未完成部分不计成功";
 }finally{
   highResolutionVerificationRunning=false;hdStopRequested=false;stopButton.hidden=true;
   button.disabled=false;
   button.textContent="核验原图尺寸";
 }
}

async function measureOriginalImage(url,timeoutMs=8000){
 const candidate=JingSouGalleryQuality.publicHttpsUrl(url);if(!candidate)throw Error("INVALID_ORIGINAL_URL");
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
 try{
  const response=await fetch(candidate.href,{credentials:"omit",referrerPolicy:"no-referrer",redirect:"follow",cache:"no-store",signal:controller.signal});
  // Distinguish transport/opaque failures from explicit HTTP errors.
  // A successful partial response (206) is not a complete original asset.
  if(response.type==="opaque"||response.status===0)throw Error("ORIGINAL_RESPONSE_NOT_COMPLETE");
  if(!response.ok)throw Error("HTTP_"+response.status);
  if(response.status!==200)throw Error("ORIGINAL_RESPONSE_NOT_COMPLETE");
  const final=JingSouGalleryQuality.publicHttpsUrl(response.url||candidate.href);if(!final)throw Error("UNSAFE_ORIGINAL_REDIRECT");
  const finalOrigin=imageOrigin(final.href);if(!finalOrigin||!await chrome.permissions.contains({origins:[finalOrigin]}))throw Error("REDIRECT_ORIGIN_PERMISSION_MISSING");
  const mimeType=String(response.headers.get("content-type")||"").split(";")[0].trim().toLowerCase();
  if(!/^image\/(?:jpeg|png|webp|gif|bmp|avif|tiff?)$/.test(mimeType))throw Error("NOT_RASTER_IMAGE");
  if(Number(response.headers.get("content-length")||0)>16*1024*1024)throw Error("TOO_LARGE");
  const chunks=[];let total=0;
  if(response.body?.getReader){const reader=response.body.getReader();try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>16*1024*1024)throw Error("TOO_LARGE");chunks.push(value);}}finally{await reader.cancel().catch(()=>{});}}
  else{const buffer=await response.arrayBuffer();total=buffer.byteLength;if(total>16*1024*1024)throw Error("TOO_LARGE");if(total)chunks.push(new Uint8Array(buffer));}
  if(!total)throw Error("EMPTY_IMAGE");const bytes=new Uint8Array(total);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
  const dimensions=JingSouPixelsV3.rasterSize(bytes);if(!dimensions||!JingSouHDRules.validDimensions(...dimensions))throw Error("UNSUPPORTED_OR_OVERSIZE_RASTER");const detectedMime=JingSouPixelsV3.rasterMime(bytes),declaredMime=mimeType==="image/tif"?"image/tiff":mimeType;if(!detectedMime||detectedMime!==declaredMime)throw Error("ORIGINAL_MIME_SIGNATURE_MISMATCH");
  const bitmap=await createImageBitmap(new Blob([bytes],{type:mimeType}));try{if(bitmap.width!==dimensions[0]||bitmap.height!==dimensions[1]||!JingSouHDRules.validDimensions(bitmap.width,bitmap.height))throw Error("DECODED_DIMENSIONS_MISMATCH");}finally{bitmap.close();}
  const digest=await crypto.subtle.digest("SHA-256",bytes),sha256=[...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,"0")).join("");
  return {width:dimensions[0],height:dimensions[1],byteEvidence:{sha256,byteLength:total,mimeType,finalUrl:final.href,method:"fetched-bytes-sha256-v1"}};
 }finally{clearTimeout(timer);}
}

function getImageSourcePage(image) {
  const choices=[image?.sourcePage,...(image?.sourcePages||[])];
  const sensitive=/^(?:token|access[_-]?token|auth(?:orization)?|auth[_-]?token|session(?:[_-]?id)?|sid|signature|sig|key|api[_-]?key|jwt|auth[_-]?key|hdnts|hdnea|awsaccesskeyid|googleaccessid|key-pair-id|policy|expires|x-amz-.+|x-goog-.+|__gda__|cf_clearance|__cf_bm)$/i;
  for(const value of choices){
    if(!isImageHttpUrl(value))continue;
    try{
      const url=new URL(value);
      if(url.username||url.password)continue;
      const host=url.hostname.toLowerCase().replace(/\.+$/,"");
      if(/(^|\.)(?:bing\.com|google\.[a-z.]+|yandex\.[a-z.]+|ya\.ru|sogou\.com|tineye\.com|lenso\.ai|saucenao\.com|ascii2d\.net|iqdb\.org|(?:www\.)?baidu\.com(?:\.cn)?|image\.baidu\.com|graph\.baidu\.com|so\.com|(?:[a-z0-9-]+\.)*search\.yahoo\.com|startpage\.com|dogpile\.com|qwant\.com|oscobo\.com|gibiru\.com|swisscows\.com|leptons\.xyz|paulgo\.io|search\.naver\.com|duckduckgo\.com)$/.test(host))continue;
      for(const key of [...url.searchParams.keys()])if(sensitive.test(key))url.searchParams.delete(key);
      url.hash="";return url.href;
    }catch{}
  }
  return "";
}

// Floating preview lives under body so card overflow:hidden cannot cut it off.
// Hover/focus only displays metadata; navigation occurs solely on link click.
let sourceHoverTip=null;
function getSourceHoverTitle(image,url){
  const title=String(image?.title||image?.alt||"").trim();
  if(title)return title.slice(0,240);
  try{return new URL(url).hostname;}catch{return "来源网页";}
}
function ensureSourceHoverTip(){
  if(sourceHoverTip?.isConnected)return sourceHoverTip;
  const tip=document.createElement("div");
  tip.className="source-hover-tooltip";
  tip.setAttribute("role","tooltip");
  const heading=document.createElement("strong");heading.className="source-hover-title";
  const address=document.createElement("span");address.className="source-hover-url";
  tip.append(heading,address);
  document.body.append(tip);
  sourceHoverTip=tip;
  return tip;
}
function positionSourceHoverTip(event,anchor){
  const tip=ensureSourceHoverTip();
  const rect=anchor.getBoundingClientRect();
  const clientX=Number(event?.clientX);
  const left=Number.isFinite(clientX)&&clientX>0?clientX:rect.left+rect.width/2;
  const width=tip.offsetWidth||320,height=tip.offsetHeight||85;
  tip.style.left=Math.max(8,Math.min(left+12,window.innerWidth-width-8))+"px";
  tip.style.top=Math.max(8,rect.top-height-12)+"px";
}
function hideSourceHoverTip(){
  if(sourceHoverTip)sourceHoverTip.hidden=true;
}
function createSourceLink(image,sourceUrl,label="来源"){
  const link=makeLink(sourceUrl,label);
  link.classList.add("image-source-link");
  const title=getSourceHoverTitle(image,sourceUrl);
  link.setAttribute("aria-label","来源："+title+"；点击打开 "+sourceUrl);
  // Native title is a fallback on browsers without hover-capable pointers.
  link.title="标题："+title+"\n网址："+sourceUrl+"\n点击打开来源网站";
  bindSourceHover(link, "标题："+title, "网址："+sourceUrl);
  link.addEventListener("click",hideSourceHoverTip);
  return link;
}

function bindSourceHover(anchor, title, address){
  const show = event => {
    const tip = ensureSourceHoverTip();
    tip.querySelector(".source-hover-title").textContent = title;
    tip.querySelector(".source-hover-url").textContent = address;
    tip.hidden = false;
    positionSourceHoverTip(event, anchor);
  };
  anchor.addEventListener("mouseenter", show);
  anchor.addEventListener("focus", show);
  anchor.addEventListener("mouseleave", hideSourceHoverTip);
  anchor.addEventListener("blur", hideSourceHoverTip);
}

let associatedPanel;
let associatedTrigger;
let associatedCloseTimer;

function closeAssociatedLinks(){
  clearTimeout(associatedCloseTimer);
  if (!associatedTrigger) return;
  associatedTrigger.setAttribute("aria-expanded", "false");
  associatedPanel.hidden = true;
  associatedTrigger = null;
}

function openAssociatedLinks(trigger, sources, cardContext=null){
  clearTimeout(associatedCloseTimer);
  if (!associatedPanel) {
    associatedPanel = document.createElement("div");
    associatedPanel.id = "associated-links-panel";
    associatedPanel.className = "associated-links-panel";
    associatedPanel.setAttribute("role", "region");
    associatedPanel.setAttribute("aria-label", "关联网址");
    associatedPanel.addEventListener("mouseenter", () => clearTimeout(associatedCloseTimer));
    associatedPanel.addEventListener("mouseleave", queueAssociatedClose);
    associatedPanel.addEventListener("focusin", () => clearTimeout(associatedCloseTimer));
    associatedPanel.addEventListener("focusout", queueAssociatedClose);
    document.addEventListener("pointerdown", event => {
      if (associatedTrigger && !associatedPanel.contains(event.target) && !associatedTrigger.contains(event.target))
        closeAssociatedLinks();
    });
    document.addEventListener("keydown", event => {
      if (event.key !== "Escape" || !associatedTrigger) return;
      const trigger = associatedTrigger;
      if (associatedPanel.contains(document.activeElement)) trigger.focus();
      closeAssociatedLinks();
    });
    window.addEventListener("resize", closeAssociatedLinks);
    window.addEventListener("scroll", event => {
      if (!associatedPanel.contains(event.target)) closeAssociatedLinks();
    }, true);
    document.body.append(associatedPanel);
  }
  if (associatedTrigger === trigger) return;
  closeAssociatedLinks();
  hideSourceHoverTip();
  associatedPanel.replaceChildren(...sources.map(({url,title}) => {
    const link = makeLink(url, "");
    if(cardContext)bindCardNavigation(link,cardContext.image,cardContext.taskId,cardContext.createdAt,"associated",url);
    const heading = document.createElement("strong");
    heading.textContent = title;
    const address = document.createElement("span");
    address.textContent = url;
    link.append(heading, address);
    return link;
  }));
  associatedTrigger = trigger;
  trigger.setAttribute("aria-expanded", "true");
  associatedPanel.hidden = false;
  const rect = trigger.getBoundingClientRect();
  const {offsetWidth: width, offsetHeight: height} = associatedPanel;
  associatedPanel.style.left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)) + "px";
  associatedPanel.style.top = Math.max(8, rect.bottom + height <= window.innerHeight - 8 ? rect.bottom : rect.top - height) + "px";
}

function queueAssociatedClose(){
  clearTimeout(associatedCloseTimer);
  associatedCloseTimer = setTimeout(() => {
    if (associatedTrigger && !associatedTrigger.matches(":hover") &&
        !associatedPanel.matches(":hover, :focus-within")) closeAssociatedLinks();
  }, 180);
}

function createAssociatedInfo(image,taskId=state.taskId,createdAt=state.taskCreatedAt){
  const imageUrls = new Set([image.url, image.originalUrl, image.originalCandidateUrl,
    ...(image.variants || []).map(variant => variant.url)].filter(Boolean));
  const urls = [...new Set([image.sourcePage, ...(image.sourcePages || [])].filter(url =>
    url && !imageUrls.has(url) && getImageSourcePage({sourcePage:url}) &&
    !/\.(?:avif|webp|jpe?g|png|gif|bmp|tiff?|svg)$/i.test(new URL(url).pathname)))];
  if (!urls.length) return null;
  const sources = urls.map(url => ({
    url,
    title: image.sourcePageTitles?.[url] || getSourceHoverTitle(
      url === image.sourcePage ? {title:image.sourcePageTitle || image.title, alt:image.alt} : null,
      url
    )
  }));

  const label = document.createElement("button");
  label.type = "button";
  label.className = "associated-info";
  label.textContent = `已关联 ${urls.length}`;
  label.setAttribute("aria-expanded", "false");
  const show = () => {
    if(!captureCardAction(image,taskId,createdAt).current()){closeAssociatedLinks();return;}
    openAssociatedLinks(label,sources,{image,taskId,createdAt});
  };
  label.addEventListener("mouseenter", show);
  label.addEventListener("mouseleave", queueAssociatedClose);
  label.addEventListener("blur", queueAssociatedClose);
  label.addEventListener("click", event => {
    show();
    if (event.detail === 0 && associatedTrigger===label) associatedPanel?.querySelector("a")?.focus();
  });
  return label;
}

function createUnavailableSourceBadge(image,label="") {
  const element = document.createElement("span");
  element.className = "image-action-unavailable";
  const google = /^google-(?:[a-z]{2}-)?images$/.test(String(image?.engineId||"")) ||
    /^google-lens(?:-|$)/.test(String(image?.engineId||""));
  element.textContent = label || (google ? "Google 来源缺失" : "来源待获取");
  element.title = google
    ? "Google 图片结果未提供可验证的来源网页 URL；不会用 Google 搜索页或图片 CDN 地址冒充来源。"
    : "该结果尚未提供可验证的来源网页地址，不能用搜索页伪装来源";
  element.setAttribute("aria-label", element.title);
  return element;
}

// Keep publisher provenance visible in card metadata on touch and desktop.
// Source status must not depend on hover or image-action overlay visibility.
function createCardSourceStatus(image,taskId,createdAt) {
  const sourcePage=getImageSourcePage(image);
  if(!sourcePage)return createUnavailableSourceBadge(image);
  const link=createSourceLink(image,sourcePage);
  bindCardNavigation(link,image,taskId,createdAt,"source",sourcePage);
  return link;
}

function createCornerActions(position) {
  const container = document.createElement("div");
  container.className = "item-actions " + position;
  return container;
}

function createImageAction(label, title, handler) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "image-action-button";
  button.textContent = label;
  button.title = title;
  button.setAttribute("aria-label", title);
  button.addEventListener("click", async (event) => {
    event.stopPropagation();
    event.preventDefault();
    if (button.disabled) return;
    button.disabled = true;
    try { await handler(); }
    catch (error) { $("#summary").textContent = error.message || title + "失败"; }
    finally { button.disabled = false; }
  });
  return button;
}

// A card rendered for an earlier task must never authorize another task.
function captureCardAction(image,taskId=state.taskId,createdAt=state.taskCreatedAt){
  const Q=JingSouGalleryQuality,id=String(resultSelectionId(image)),identity=Q.comparisonCardIdentity(image);
  const generation=galleryGenerationValue(createdAt);
  const taskCurrent=()=>generation!==null&&state.taskId===taskId&&galleryGenerationValue(state.taskCreatedAt)===generation;
  const resolve=rows=>taskCurrent()?Q.currentComparisonCard(rows,id,identity):null;
  const current=()=>!!resolve(state.images);
  const reread=async()=>{
    if(!current())return null;
    const latest=await Q.readGalleryEvidence(chrome.storage.local,navigator.locks,{taskId,createdAt:generation,current});
    return current()&&latest?resolve(latest.images):null;
  };
  return {taskId,createdAt:generation,taskCurrent,current,resolve,reread};
}
// Validate clicked destinations against both the current render and durable card.
// Keep native context-menu affordances for current links; ordinary/middle clicks
// use explicit tabs after the asynchronous read, never an obsolete href.
function cardNavigationUrl(image,kind,expected){
  if(!image||!expected||!isImageHttpUrl(expected))return "";
  if(kind==="original")return (image.originalUrl||image.url)===expected?expected:"";
  if(kind==="source")return getImageSourcePage(image)===expected?expected:"";
  if(kind==="associated"){
    const sources=[image.sourcePage,...(image.sourcePages||[])];
    const images=[image.url,image.originalUrl,image.originalCandidateUrl,...(image.variants||[]).map(v=>v.url)];
    return sources.includes(expected)&&!images.includes(expected)&&getImageSourcePage({sourcePage:expected})===expected?expected:"";
  }
  return "";
}
function bindCardNavigation(link,image,taskId,createdAt,kind,expected){
  const context=captureCardAction(image,taskId,createdAt);
  const navigate=async event=>{
    if(event.type==="auxclick"&&event.button!==1)return;
    event.stopPropagation();event.preventDefault();
    try{
      const fresh=await context.reread(),url=cardNavigationUrl(fresh,kind,expected);
      if(!context.current()||!url)return;
      if(event.shiftKey&&!event.ctrlKey&&!event.metaKey&&event.button!==1)await chrome.windows.create({url});
      else await chrome.tabs.create({url,active:!(event.ctrlKey||event.metaKey||event.button===1)||!!event.shiftKey});
    }catch(error){if(context.current())$("#summary").textContent=error.message||"打开图片链接失败";}
  };
  link.addEventListener("click",navigate);
  link.addEventListener("auxclick",navigate);
  link.addEventListener("contextmenu",event=>{if(!context.current()||!cardNavigationUrl(image,kind,expected))event.preventDefault();});
}
async function openCardHd(image,taskId=state.taskId,createdAt=state.taskCreatedAt){
  const context=captureCardAction(image,taskId,createdAt);
  try{
    const fresh=await context.reread();
    if(!context.current()||!fresh)return false;
    showLocalHdRules(fresh);
    return true;
  }catch(error){if(context.taskCurrent())$("#summary").textContent=error.message||"打开高清候选失败";return false;}
}
// Do not treat a link merely named "original" as proof of high resolution.
// The decision also prevents a verified smaller original from replacing a larger preview.
async function searchImageMaxUrl(){
  const image=getChosenMaxUrlImage();
  if(!image)return alert("请只选中一张结果图片，再使用“链接找大图”");
  return searchImageMaxUrlFor(image);
}
async function searchImageMaxUrlFor(image,cardTaskId=state.taskId,cardCreatedAt=state.taskCreatedAt){
  const context=captureCardAction(image,cardTaskId,cardCreatedAt);
  try{
    const fresh=await context.reread();
    if(!context.taskCurrent())return false;
    if(!fresh){$("#summary").textContent="图库图片已变化，未打开 Image Max URL";return false;}
    const links=getMaxUrlCandidates(fresh);
    const candidate=links.find(item=>isImageHttpUrl(item.url));
    if(!candidate){
      const sourcePage=getImageSourcePage(fresh);
      if(sourcePage){
        $("#summary").textContent="仅有本地预览数据，但保留了来源网页；正在打开来源页面寻找原图链接。";
        if(!context.current())return false;
        await chrome.tabs.create({url:sourcePage,active:true});
        return true;
      }
      $("#summary").textContent="结果仅包含本地 data:/blob: 数据，且无原图 URL 或来源网页。地址未被采集，无法凭空恢复；请重新从来源网站抓取。";
      return false;
    }
    try{await navigator.clipboard.writeText(candidate.url);}
    catch(error){console.warn("MaxURL 可选复制链接失败，继续自动查询",error);}
    if(!context.current())return false;
    const url="https://qsniyg.github.io/maxurl/index.html#url="+encodeURIComponent(candidate.url);
    await chrome.tabs.create({url,active:true});
    if(!context.current())return false;
    $("#summary").textContent="已复制"+(candidate.kind==="original"?"原图候选":"图片候选")+"链接并已发送到 Image Max URL 自动查询。共发现 "+links.length+" 个 HTTP(S) 图片链接。";
    return true;
  }catch(error){
    if(context.taskCurrent())$("#summary").textContent=error.message||"打开 Image Max URL 失败";
    return false;
  }
}

function chooseQualityDownload(image, preferOriginal) {
  const preview=image?.url || image?.originalUrl || "";
  const candidate=JingSouGalleryQuality.chooseOriginalCandidate(image);
  // Only download the current candidate. Historical verifiedOriginalUrl is not
  // a valid preferred source when an engine has since changed the original link.
  const original=candidate.url;
  const hasDistinct=Boolean(original && preview && original!==preview);
  const previewPixels=(Number(image?.width)||0)*(Number(image?.height)||0);
  const originalPixels=(Number(image?.originalWidth)||0)*(Number(image?.originalHeight)||0);
  const verified=JingSouGalleryQuality.verifiedOriginalMatches(image)&&originalPixels>0;
  if (!preferOriginal || !hasDistinct) return {
    url:preview || original, quality:"preview-only", confirmed:false
  };
  if (verified && previewPixels>0 && originalPixels<previewPixels) return {
    url:preview,quality:"original-smaller-than-preview",confirmed:false
  };
  return {
    url:original,quality:verified?"verified-original":"original-candidate-unverified",
    confirmed:verified
  };
}

async function downloadSingleImage(image,cardTaskId=state.taskId,cardCreatedAt=state.taskCreatedAt) {
  if(state.taskId!==cardTaskId||state.taskCreatedAt!==cardCreatedAt)return false;
  const context=captureDownloadContext([image],$("#preferOriginal").checked);
  try {
    const fresh=await context.reread();
    if(!context.current())return false;
    if(!fresh||fresh.length!==1){$("#summary").textContent="图库图片已变化，本次未提交下载";return false;}
    const selected=fresh[0];
    const response=await chrome.runtime.sendMessage({
      type:"downloadImages",images:[{...selected.image,downloadUrl:selected.url,taskId:context.taskId,taskCreatedAt:context.createdAt,requestedQuality:selected.quality}]
    });
    if(!context.current())return false;
    if(!response?.ok || response.failed || !response.queued){
      $("#summary").textContent=response?.error||"当前图片提交下载失败";return false;
    }
    const qualityText=selected.quality==="verified-original" ? "已核验原图"
      : selected.quality==="original-candidate-unverified" ? "原图候选（像素未核验）"
      : selected.quality==="original-smaller-than-preview" ? "已发现候选原图像素小于预览，改用预览图"
      : "仅预览图";
    $("#summary").textContent="已提交 1 项下载 · "+qualityText+"；完成情况请查看浏览器下载记录";
    return true;
  } catch(error) {
    if(context.current())$("#summary").textContent=error.message||"当前图片提交下载失败";
    return false;
  }
}

function makeLink(url, text) { const link = document.createElement("a"); link.href = url; link.target = "_blank"; link.rel = "noopener noreferrer"; link.textContent = text; link.addEventListener("click", (event) => event.stopPropagation()); return link; }

function selectVisible() {
  if(state.selectionViewImages!==state.images)return;
  selectionAnchorId=null;
  const selectable=state.visible.filter(image=>state.selectionViewIds?.has(resultSelectionId(image)));
  const shouldCheck = selectable.some((image) => !state.selected.has(resultSelectionId(image)));
  selectable.forEach((image) => shouldCheck ? state.selected.add(resultSelectionId(image)) : state.selected.delete(resultSelectionId(image)));
  render();
}

function invertVisible() {
  if(state.selectionViewImages!==state.images)return;
  selectionAnchorId=null;
  state.visible.filter(image=>state.selectionViewIds?.has(resultSelectionId(image))).forEach((image) => state.selected.has(resultSelectionId(image)) ? state.selected.delete(resultSelectionId(image)) : state.selected.add(resultSelectionId(image)));
  render();
}

function syncGalleryLoading(){budgetEnabled=$("#galleryLoadingMode").value==="paged";virtualEnabled=!budgetEnabled;$("#budgetMode").checked=budgetEnabled;$("#masonryVirtualMode").checked=virtualEnabled&&$("#layout").value==="masonry";$("#virtualMode").checked=virtualEnabled&&!$("#masonryVirtualMode").checked;}
function applyLayout() {
  const grid = $("#grid");
  grid.className = `layout-${$("#layout").value} thumb-${$("#thumbSize").value}`;
  grid.classList.toggle("sorted-order",$("#resultSort").value!=="default");
  if(virtualEnabled)renderVirtualWindow(true);
}

function updateSelectionBar() {
  const info=JingSouCrossEngine.selectionSummary(state.visible,state.selected);
  const hidden=info.folded+info.otherHidden;
  const selectedButton=$("#showSelectedOnly");selectedButton.textContent=state.selectedOnly?"返回全部":"查看已选 ("+info.total+")";selectedButton.setAttribute("aria-pressed",String(state.selectedOnly));selectedButton.disabled=!state.selectedOnly&&!info.total;
  $("#selectedCount").textContent="已选 "+info.total+" 张"+(hidden?"（隐藏 "+hidden+"）":"");
  $("#selectionHint").textContent=info.total?
    "下载所选及重新搜索包含全部已选图片（含隐藏项）；将优先下载可识别到的原始大图"+(info.folded?" · 归并隐藏已选 "+info.folded+" 张":"")+
    (info.otherHidden?" · 其它隐藏已选 "+info.otherHidden+" 张":""):
    "选择图片后可批量下载";
}

function resolutionLevel(image) {
  const dims=JingSouGalleryQuality.effectiveDimensions(image);
  const pixels=dims.width*dims.height;
  if (!pixels) return "尺寸未知";
  if (pixels >= 12000000) return "超大图 · 12MP+";
  if (pixels >= 4000000) return "大图 · 4MP+";
  if (pixels >= 1000000) return "中图 · 1MP+";
  return "小图 · <1MP";
}

function bindBoxSelection() {
  const main=document.querySelector(".results-main");
  const grid=$("#grid"),selection=$("#selectionBox");
  const threshold=6;
  let gesture=null,suppressClick=false;
  const clearHighlights=()=>grid.querySelectorAll(".item.box-hit").forEach(card=>card.classList.remove("box-hit"));
  const repaintSelected=()=>{
    grid.querySelectorAll(".item").forEach(card=>{
      const checkbox=card.querySelector('input[type="checkbox"]');
      if(!checkbox)return;
      const checked=state.selected.has(checkbox.dataset.url);
      checkbox.checked=checked;
      card.classList.toggle("selected",checked);
    });
    updateSelectionBar();
  };
  const endGesture=(event,canceled=false)=>{
    if(!gesture||event.pointerId!==gesture.pointerId)return;
    const active=gesture.dragging;
    const oldUserSelect=gesture.oldUserSelect;
    if(active&&!canceled&&gesture.images===state.images&&gesture.visible===state.visible&&state.selectionViewImages===state.images){
      const hits=[...grid.querySelectorAll(".item.box-hit")].filter(card=>state.selectionViewIds?.has(card.querySelector('input[type="checkbox"]')?.dataset.url));
      for(const card of hits){
        const id=card.querySelector('input[type="checkbox"]')?.dataset.url;
        if(id)state.selected.add(id);
      }
      if(hits.length)selectionAnchorId=null;
      repaintSelected();
      $("#selectionHint").textContent="框选了 "+hits.length+" 张 · 当前共选择 "+state.selected.size+" 张";
      // A pointerup generated after a drag is followed by a synthetic click.
      // Suppress that click so one dragged card isn't toggled off again.
    }
    // Do not turn a cancelled drag into a click on a replacement card.
    if(active)suppressClick=true;
    clearHighlights();
    selection.style.display="none";
    document.body.style.userSelect=oldUserSelect;
    gesture=null;
  };
  main.addEventListener("pointerdown",event=>{
    if(event.button!==0||(event.pointerType!=="mouse"&&event.pointerType!=="pen"))return;
    // Include image surfaces, gaps and margins OUTSIDE #grid, inside results
    // viewport. Exclude explicit controls and search/filter headers.
    if(event.target.closest("button,a,input,select,textarea,label,[role=button],.results-header,.selection-bar,.item-actions,.item-info,.result-meta .view-switch"))return;
    if(!main.contains(event.target)||state.selectionViewImages!==state.images)return;
    gesture={pointerId:event.pointerId,x:event.clientX,y:event.clientY,images:state.images,visible:state.visible,
      dragging:false,oldUserSelect:document.body.style.userSelect};
  });
  main.addEventListener("dragstart",event=>{
    if(gesture&&(event.target instanceof Element)&&event.target.closest(".image-surface img"))event.preventDefault();
  });
  main.addEventListener("click",event=>{
    if(!suppressClick)return;
    suppressClick=false;
    if(event.target.closest(".item")){
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  },true);
  document.addEventListener("pointermove",event=>{
    if(!gesture||event.pointerId!==gesture.pointerId)return;
    if(gesture.images!==state.images||gesture.visible!==state.visible||state.selectionViewImages!==state.images){
      if(gesture.dragging){event.preventDefault();endGesture(event,true);}
      return;
    }
    if(!gesture.dragging&&Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y)<threshold)return;
    if(!gesture.dragging){
      gesture.dragging=true;
      document.body.style.userSelect="none";
      selection.style.display="block";
    }
    event.preventDefault();
    const left=Math.min(gesture.x,event.clientX),top=Math.min(gesture.y,event.clientY);
    const right=Math.max(gesture.x,event.clientX),bottom=Math.max(gesture.y,event.clientY);
    Object.assign(selection.style,{left:left+"px",top:top+"px",
      width:right-left+"px",height:bottom-top+"px"});
    grid.querySelectorAll(".item").forEach(card=>{
      const rect=card.getBoundingClientRect();
      const hit=JingSouGallerySelection.intersects(rect,{x1:gesture.x,y1:gesture.y,x2:event.clientX,y2:event.clientY});
      card.classList.toggle("box-hit",hit);
    });
  });
  document.addEventListener("pointerup",event=>endGesture(event));
  document.addEventListener("pointercancel",event=>endGesture(event,true));
  window.addEventListener("blur",()=>{if(gesture)endGesture({pointerId:gesture.pointerId},true);});
}

function exportDownloadLinks(decisions) {
  const links = [...new Set(decisions.map(item => item.url).filter(isImageHttpUrl))];
  if (!links.length) {
    $("#summary").textContent = "请勾选含网络下载链接的图片";
    return;
  }
  const url = URL.createObjectURL(new Blob([links.join("\n") + "\n"], {type: "text/plain;charset=utf-8"}));
  const link = document.createElement("a");
  link.href = url;
  link.download = JingSouExportNames.filename("下载链接",chrome.runtime.getManifest().version,new Date(),"txt");
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  $("#summary").textContent = `已导出 ${links.length} 个链接，可在下载器中批量导入`;
}

function sendToFluxDown(decisions) {
  if (decisions.length !== 1 || !isImageHttpUrl(decisions[0].url)) {
    $("#summary").textContent = "FluxDown 直传需要选中一张有网络链接的图片。多张可选择导出下载链接。";
    return;
  }
  const source = JingSouGalleryQuality.externalDownloadUrl(decisions[0].url);
  if (!source) {
    $("#summary").textContent = "FluxDown 仅接收公开 HTTP(S) 图片地址；请核对链接或改用浏览器下载";
    return;
  }
  const destination = new URL("fluxdown://download");
  destination.searchParams.set("url", source.href);
  const link = document.createElement("a");
  link.href = destination.href;
  link.click();
  $("#summary").textContent = "已请求打开 FluxDown，请在桌面应用中确认下载";
}

// Capture the explicit click selection, never a later task's identity.
function captureDownloadContext(images,preferOriginal){
  const Q=JingSouGalleryQuality,taskId=state.taskId,createdAt=galleryGenerationValue(state.taskCreatedAt);
  const cards=images.map(image=>({id:resultSelectionId(image),identity:Q.comparisonCardIdentity(image),choice:chooseQualityDownload(image,preferOriginal),source:getImageSourcePage(image)}));
  const current=()=>createdAt!==null&&state.taskId===taskId&&galleryGenerationValue(state.taskCreatedAt)===createdAt;
  const resolve=rows=>{
    if(!current()||new Set(cards.map(c=>c.id)).size!==cards.length)return null;
    const decisions=[];
    for(const card of cards){
      const image=Q.currentComparisonCard(rows,String(card.id),card.identity);
      if(!image)return null;
      const choice=chooseQualityDownload(image,preferOriginal);
      if(JSON.stringify(choice)!==JSON.stringify(card.choice)||getImageSourcePage(image)!==card.source)return null;
      if(choice.url)decisions.push({image,...choice});
    }
    return [...new Map(decisions.map(item=>[item.url,item])).values()];
  };
  const reread=async()=>{
    if(!resolve(state.images))return null;
    const evidence=await Q.readGalleryDownloadEvidence(chrome.storage.local,navigator.locks,{taskId,createdAt,current});
    if(!evidence||!resolve(state.images))return null;
    const decisions=resolve(evidence.snapshot.images);
    if(!decisions)return null;
    const receipts=new Map(evidence.photoEvidence.map(row=>[row.evidenceId,row]));
    return decisions.map(item=>{
      const image=item.image;
      if(image.photoEvidenceSyncStatus!=="synced")return item;
      const receipt=receipts.get(image.photoEvidenceId);
      if(Q.photoEvidenceMatchesImage(image,receipt,{taskId,createdAt}))return item;
      // A mutable gallery flag is not proof unless its canonical receipt
      // still matches this exact task generation, card, source and byte asset.
      return {...item,image:{...image,photoEvidenceSyncStatus:"not-synced",photoEvidenceId:""}};
    });
  };
  return {taskId,createdAt,current,resolve,reread};
}

async function downloadSelected() {
  const preferOriginal = $("#preferOriginal").checked;
  const selectedImages = state.images.filter((image) => state.selected.has(resultSelectionId(image)));
  const context=captureDownloadContext(selectedImages,preferOriginal);
  const decisions=context.resolve(state.images);
  if(!decisions){$("#summary").textContent="图库图片已变化，请重新选择后下载";return;}
  if (!decisions.length) { $("#summary").textContent = "请先勾选需要下载的图片"; return; }
  const method = $("#downloadMethod").value;
  if (method === "links" || method === "fluxdown") {
    const button=$("#download");
    if(button.disabled)return;
    button.disabled=true;
    try {
      const fresh=await context.reread();
      if(!context.current())return;
      if(!fresh||!fresh.length){$("#summary").textContent="图库图片已变化，本次未提交下载";return;}
      if(method==="links")return exportDownloadLinks(fresh);
      return sendToFluxDown(fresh);
    }catch(error){
      if(context.current())$("#summary").textContent=error.message||"下载请求失败";
    }finally{button.disabled=false;}
    return;
  }
  if (method === "fluxdown-batch") {
    const button = $("#download");
    button.disabled = true;
    try {
      const fresh=await context.reread();
      if(!fresh||!context.current()){if(context.current())$("#summary").textContent="图库图片已变化，本次未提交下载";return;}
      const response = await chrome.runtime.sendMessage({type:"sendFluxDownBatch",images:fresh.map(({url,image}) => ({url,sourcePage:getImageSourcePage(image)}))});
      if(!context.current())return;
      $("#summary").textContent = response.ok
        ? `FluxDown HTTP 提交成功 ${response.queued} / ${response.total} 项，跳过无效 ${response.skippedInvalid||0} 项、重复 ${response.skippedDuplicates||0} 项` + (response.stopped ? " · " + response.stopped : "；任务接收与下载完成请在 FluxDown 内核对")
        : response.error || "提交 FluxDown 失败";
    } catch (error) {
      if(context.current())$("#summary").textContent = error.message || "提交 FluxDown 失败";
    } finally { button.disabled = false; }
    return;
  }
  if (decisions.length > 300 && !confirm(`即将下载 ${decisions.length} 张图片，浏览器可能显示多文件下载提示。是否继续？`)) return;
  const button = $("#download");
  const format = $("#downloadFormat").value || "original";
  button.disabled = true; button.textContent = "正在下载…";
  try {
    await chrome.storage.local.set({ downloadFormat: format });
    const fresh=await context.reread();
    if(!fresh||!context.current()){if(context.current())$("#summary").textContent="图库图片已变化，本次未提交下载";return;}
    const response = await chrome.runtime.sendMessage({ type: "downloadImages", images: fresh.map(({image,url,quality}) => ({ ...image, downloadUrl:url, taskId:context.taskId, taskCreatedAt:context.createdAt, requestedQuality:quality })) });
    if(!context.current())return;
    const previewCount=fresh.filter(item=>item.quality==="preview-only"||item.quality==="original-smaller-than-preview").length;
    const unverifiedCount=fresh.filter(item=>item.quality==="original-candidate-unverified").length;
    $("#summary").textContent=response.ok
      ? "已提交 "+(response.queued??response.count??0)+" 项下载；仅预览 "+previewCount+
        " 项、未核验原图候选 "+unverifiedCount+" 项"+
        (response.failed?"，提交失败 "+response.failed+" 项"+(response.failureReasons ? "（"+Object.keys(response.failureReasons).join("、")+"）" : ""):"") + (response.skippedDuplicates ? "，跳过已有 "+response.skippedDuplicates+" 项" : "")+"。下载完成情况以浏览器记录为准"
      : response.error||"下载请求失败";
  } catch (error) { if(context.current())$("#summary").textContent = error.message || "下载请求失败"; }
  finally { button.disabled = false; button.textContent = "下载所选"; }
}

async function searchSelected() {
  const selected = state.images.filter(image=>state.selected.has(resultSelectionId(image)));
  if (!selected.length) return alert("请先勾选需要搜索的图片");
  if (selected.length>30) return alert("一次最多重新搜索30张图片，请分批选择");
  const taskId=state.taskId, generation=state.taskCreatedAt;
  const generationCurrent=()=>state.taskId===taskId&&state.taskCreatedAt===generation;
  const button=$("#searchSelected");
  if(button.disabled)return;
  button.disabled=true;
  try{
    const catalog=state.engineCatalog||ENGINE_CATALOG,ids=state.enabledReverse||DEFAULT_ENABLED.reverse;
    const engines=catalog.filter(engine=>engine.category==="reverse"&&ids.includes(engine.id));
    if(!engines.length)return alert("未选择以图搜图网站");
    const custom=engines.filter(isCustomReverseEngine),builtins=engines.filter(engine=>!isCustomReverseEngine(engine));
    if(selected.length>1&&custom.length)throw Error("批量二搜暂不支持自定义识图网站，请取消勾选自定义网站或逐图搜索");
    const Q=JingSouGalleryQuality,preferOriginal=$("#preferOriginal").checked;
    const inputs=selected.map(image=>{
      const chosen=chooseQualityDownload(image,preferOriginal);
      // An unverified high-resolution candidate can be a broken CDN link or
      // another crop. Re-search the actual selected preview unless verified.
      const value=chosen.confirmed?chosen.url:image.url||chosen.url;
      if(!value)throw Error("所选图片缺少可搜索地址");
      return {id:String(resultSelectionId(image)),identity:Q.comparisonCardIdentity(image),value};
    });
    const matches=rows=>generationCurrent()&&new Set(inputs.map(x=>x.id)).size===inputs.length&&inputs.every(input=>{
      const image=Q.currentComparisonCard(rows,input.id,input.identity);
      if(!image)return false;
      const chosen=chooseQualityDownload(image,preferOriginal);
      return (chosen.confirmed?chosen.url:image.url||chosen.url)===input.value;
    });
    const current=()=>matches(state.images);
    const requireCurrent=async()=>{
      if(!current())throw Error("SEARCH_CARD_CHANGED");
      const key=taskId?"galleryTask:"+taskId:"extractedImages";
      const data=await chrome.storage.local.get([key,"extractedImages"]);
      const saved=data[key]||(data.extractedImages?.taskId===taskId?data.extractedImages:null);
      if(!current()||!saved||(saved.taskId||"")!==taskId||galleryGenerationValue(saved.createdAt)!==galleryGenerationValue(generation)||!matches(saved.images))throw Error("SEARCH_CARD_CHANGED");
    };
    if(!current())throw Error("SEARCH_CARD_CHANGED");
    const origins=[...new Set(inputs.filter(x=>!x.value.startsWith("data:image/")).map(x=>{
      const u=new URL(x.value);if(!["http:","https:"].includes(u.protocol)||u.username||u.password)throw Error("所选图片地址无效");return u.origin+"/*";
    }))];
    if(origins.length&&!await chrome.permissions.request({origins}))throw Error("未授权读取所选图片来源");
    await requireCurrent();
    const items=[];
    for(const [index,input] of inputs.entries()){
      await requireCurrent();
      const dataUrl=await readGalleryImage(input.value,"所选图片二搜",{requestPermission:false});
      await requireCurrent();
      items.push({dataUrl,fileName:"所选图片-"+(index+1)+".png"});
    }
    if(items.length>1){
      await requireCurrent();
      const response=await chrome.runtime.sendMessage({type:"batchSearch",engines:builtins,items,groupTitle:"所选图片批量重新搜索"});
      if(!response?.ok||response.opened!==true||!response.taskId)throw Error(response?.error||"批量二搜图集打开未确认");
      if(!generationCurrent())return;
      $("#summary").textContent="已启动 "+items.length+" 张图片的批量二搜，可在批量任务页查看各自图集";
      return;
    }
    const value=inputs[0].value,upload=items[0].dataUrl;
    const settings=await chrome.storage.local.get("openAllEngines");
    await requireCurrent();
    if(!builtins.length&&!custom.some(e=>e.uploadFlow)){
      const response=await chrome.runtime.sendMessage({type:"openCustomReverseSearches",engineIds:custom.map(engine=>engine.id),value:upload,sourceUrl:value});
      if(generationCurrent())$("#summary").textContent=customReverseSummary(response);return;
    }
    // Persist the actual file bytes as the new gallery reference; keep the
    // source URL for URL-mode engines and never substitute a previous task.
    const response=await chrome.runtime.sendMessage({type:"liveCollectSearches",engines:builtins,value,uploadValue:upload,customIds:custom.map(engine=>engine.id),groupTitle:"所选图片重新搜索",sourceImage:upload,keepTabs:settings.openAllEngines===true,background:true,ackOnOpen:true,requestId:crypto.randomUUID()});
    if(!response?.ok||!response.opened||!response.taskId)throw Error(response?.error||"新搜索图集打开未确认");
    if(!generationCurrent())return;
    $("#summary").textContent="已同步所选图片到新搜索图集";
  }catch(error){if(generationCurrent())$("#summary").textContent="所选搜索失败："+String(error?.message||error);}
  finally{button.disabled=false;}
}

function isImageHttpUrl(value) {
  if (typeof value !== "string") return false;
  try { const parsed = new URL(value); return parsed.protocol === "https:" || parsed.protocol === "http:"; }
  catch { return false; }
}

function getMaxUrlCandidates(image) {
  if (!image) return [];
  const links = new Map();
  const add = (url, kind, width = 0, height = 0) => {
    if (!isImageHttpUrl(url)) return;
    const pixels = (Number(width) || 0) * (Number(height) || 0);
    const priority = kind === "original" ? 3 : kind === "variant" ? 2 : 1;
    const previous = links.get(url);
    if (!previous || priority > previous.priority || pixels > previous.pixels) {
      links.set(url, { url, kind, priority, pixels });
    }
  };
  add(image.originalCandidateUrl || image.originalUrl, image.originalLinkStatus === "preview-only" ? "preview" : "original", image.originalWidth, image.originalHeight);
  for (const item of image.variants || []) add(item.url, "variant", item.width, item.height);
  add(image.downloadUrl, "original", image.originalWidth, image.originalHeight);
  add(image.url, "preview", image.width, image.height);
  return [...links.values()].sort((a, b) => b.priority - a.priority || b.pixels - a.pixels);
}

function getChosenMaxUrlImage() {
  const selected = state.images.filter((image) => state.selected.has(resultSelectionId(image)));
  if (selected.length === 1) return selected[0];
  if (!selected.length && state.selected.size === 1) {
    const [oldUrl] = state.selected;
    const possible = state.images.filter((image) =>
      [image.resultId,image.url, image.originalUrl, ...(image.variants || []).map((v) => v.url)].includes(oldUrl));
    if (possible.length === 1) return possible[0];
  }
  return null;
}

function localHdDescriptor(url){return pixelDescriptor(url,bitmap=>{const canvas=document.createElement('canvas');canvas.width=36;canvas.height=32;const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('CANVAS_UNAVAILABLE');const rect=JingSouVisualScore.fitRect(bitmap.width,bitmap.height,36,32);/* Keep letterbox alpha transparent; V3 records it as coverage evidence. */ctx.drawImage(bitmap,rect.x,rect.y,rect.width,rect.height);return {width:bitmap.width,height:bitmap.height,features:JingSouVisualScore.features(ctx.getImageData(0,0,36,32).data,36,32)};},true);}
async function localHdDimensions(url,authorize=async()=>{}){await authorize();localHdCache??=JingSouHDRules.createProbeCache();return localHdCache.measure(url,value=>pixelDescriptor(value,bitmap=>({width:bitmap.width,height:bitmap.height}),true));}
if(new URLSearchParams(location.search).get("review")==="legacy"){
 for(const id of ["learnerImageEvidencePanel","apiEvidencePanel"])$("#"+id).hidden=false;
}
$("#learnSelectedGalleryImage").onclick=async event=>{
 const button=event.currentTarget,out=$("#galleryLearningStatus");
 if(button.disabled)return;
 const image=getChosenMaxUrlImage(),taskId=state.taskId,createdAt=state.taskCreatedAt;
 const current=()=>state.taskId===taskId&&state.taskCreatedAt===createdAt&&state.selected.size===1&&getChosenMaxUrlImage()===image;
 button.disabled=true;
 try{
  if(!image||!current())throw Error("请先选中一张图片");
  const H=JingSouImageCandidateHandoff,Q=JingSouGalleryQuality;
  const provenance=H.gallerySelection(taskId,createdAt,image);
  if(!Q.publicHttpsUrl(provenance.sourceUrl)||!Q.publicHttpsUrl(provenance.imageUrl))throw Error("学习台仅接受公开图片和详情页");
  const snapshot=await Q.readGalleryEvidence(chrome.storage.local,navigator.locks,{taskId,createdAt,current});
  if(!H.matchesGallerySelection(provenance,snapshot))throw Error("图库任务或图片已变化");
  const token=await H.storeGallerySelection(chrome.storage.session,navigator.locks,provenance,current);
  if(!current())throw Error("图库选择已变化，请重新打开");
  await chrome.tabs.create({url:chrome.runtime.getURL("resource/learner.html")+"?gallerySelection="+token});
  if(current())out.textContent="已打开学习台";
 }catch(error){if(state.taskId===taskId&&state.taskCreatedAt===createdAt)out.textContent=error.message;}
 finally{button.disabled=false;}
};

// Imported evidence joins the same HD comparison UI; only a completed content comparison is persisted as a separate receipt.
let learnerImageImportGeneration=0;
if($('#learnerImageEvidenceFile'))$('#learnerImageEvidenceFile').onchange=async event=>{
 const generation=++learnerImageImportGeneration;
 const input=event.target,file=input.files[0],out=$('#learnerImageEvidenceStatus');input.value='';if(!file)return;out.textContent='';
 const task=state.taskId,createdAt=Number(state.taskCreatedAt)||0,image=getChosenMaxUrlImage();if(localHdBusy||!image||state.selected.size!==1){out.textContent='请先只选中一张图库图片，且其他核验已结束。';return;}
 const id=resultSelectionId(image),preview=image.url,source=JSON.stringify([image.sourcePage,image.sourcePages]),current=()=>{const row=getChosenMaxUrlImage();return generation===learnerImageImportGeneration&&state.taskId===task&&(Number(state.taskCreatedAt)||0)===createdAt&&state.selected.size===1&&row&&row.engineId===image.engineId&&resultSelectionId(row)===id&&row.url===preview&&JSON.stringify([row.sourcePage,row.sourcePages])===source;};
 try{if(file.size>8192)throw Error('图片观察证据超限');const pack=JingSouGalleryQuality.parseLearnerImageEvidence(await file.text());if(!current()||localHdBusy)throw Error('选中图片或任务已变化');const candidate=JingSouGalleryQuality.learnerImageCandidate(pack,image);showLocalHdRules(image,{candidate,current,pack,createdAt});out.textContent='已交接候选；观察尺寸 '+pack.width+'×'+pack.height+' 尚未复核，请主动比较。';}catch(e){if(generation===learnerImageImportGeneration)out.textContent='未交接：'+String(e.message||e);}
};
function showLocalHdRules(image,learned=null){
 const generated=learned?[learned.candidate]:JingSouHDRules.combinedCandidates(image,state.images).filter(row=>JingSouGalleryQuality.publicHttpsUrl(row.url));
 // No external query service. If no rule matches, retain existing public image links as unverified candidates.
 const rows=generated.length?generated:getMaxUrlCandidates(image).filter(row=>JingSouGalleryQuality.publicHttpsUrl(row.url)).slice(0,JingSouHDRules.LIMIT).map(row=>({url:row.url,rule:row.kind==="preview"?"已有预览链接":"已有图片链接",status:"candidate"}));
 const old=document.querySelector('#localHdDialog');if(old){if(localHdBusy)return;old.remove();}
 const dialog=document.createElement('dialog');dialog.id='localHdDialog';dialog.className='hd-workbench';dialog.style.maxWidth='min(680px,90vw)';dialog.style.maxHeight='80vh';dialog.style.overflow='auto';
 const heading=document.createElement('h3');heading.textContent='本地高清候选（非原图认证）';dialog.append(heading);
 const previous=JingSouGalleryQuality.learnerComparisonRecords(image).filter(r=>!learned||r.sourcePage===learned.pack.sourcePage&&r.url===learned.candidate.url);for(const saved of previous){const p=document.createElement('p');p.textContent=`历史比较回执：${saved.width}×${saved.height} · 相似度 ${saved.visual}% · ${new Date(saved.comparedAt).toLocaleString()} · ${saved.version===2?`形状 ${saved.shape}% / 颜色 ${saved.color}% / 空间 ${saved.spatial}%`:'旧版未保存独立特征，须重新核验'} · 非当前原图认证`;dialog.append(p);}
 const note=document.createElement('p');note.textContent='本地转换规则目前支持 Pinterest、Behance、ArtStation、ArchDaily、Wikimedia、Imgur、Tumblr、Pixabay、Britannica、Dribbble、堆糖、Refsheet、The Met、NASA、Museums Victoria、Science Museum Group 的限定地址格式及跨引擎同址线索。尺寸核验不代表内容相同或使用授权；不会替换原图或自动下载。学习器完整内容比较可保存独立回执。';dialog.append(note);
 const close=document.createElement('button');close.textContent='关闭';close.onclick=()=>{if(localHdBusy){stopped=true;batchStatus.textContent='正在停止；当前读取结束后即可关闭。';return;}dialog.close();};dialog.append(close);dialog.addEventListener('close',()=>dialog.remove());
 const rowStatus=new Map();const batchStatus=document.createElement('p'),hdProgress=document.createElement('progress');hdProgress.max=Math.max(1,rows.length);hdProgress.value=0;hdProgress.setAttribute('aria-label','候选核验进度');batchStatus.setAttribute('role','status');let stopped=false;const taskId=state.taskId,taskGeneration=Number(state.taskCreatedAt)||0,cardId=String(image.resultId||image.url||''),identity=JingSouGalleryQuality.comparisonCardIdentity(image);dialog.addEventListener('cancel',event=>{if(localHdBusy){event.preventDefault();stopped=true;batchStatus.textContent='正在停止；当前读取结束后即可关闭。';}});
 const busyElsewhere=()=>state.running||pixelBusy||highResolutionVerificationRunning||highResolutionCardVerificationRunning||visualAnalysisInProgress;
 const allowed=()=>!stopped&&dialog.isConnected&&dialog.open&&state.taskId===taskId&&(Number(state.taskCreatedAt)||0)===taskGeneration&&!!JingSouGalleryQuality.currentComparisonCard(state.images,cardId,identity)&&!busyElsewhere()&&(!learned||learned.current());
 const compare=document.createElement('button');compare.textContent='比较本图全部高清候选';const stop=document.createElement('button');stop.textContent='停止比较';stop.disabled=true;stop.onclick=()=>{stopped=true;batchStatus.textContent='正在停止，保留已完成的核验结果。';};
 const preview=String(image.url||'');if(generated.length&&imageOrigin(preview)){dialog.append(compare,stop,hdProgress,batchStatus);compare.onclick=async()=>{if(localHdBusy||!allowed())return;localHdBusy=true;stopped=false;compare.disabled=true;stop.disabled=false;const report=[];try{const origins=[...new Set([preview,...generated.map(x=>x.url)].map(imageOrigin).filter(Boolean))];if(!origins.length||!await chrome.permissions.request({origins}))throw Error('未授权');if(!allowed())return;
  const descriptor=localHdDescriptor;
  const reference=await descriptor(preview).catch(()=>null);if(!allowed())return;hdProgress.value=0;const stats=await JingSouHDRules.runBatch(generated,async row=>{// A successful descriptor already contains measured dimensions; avoid fetching it twice.
   let candidate=null;if(reference)try{candidate=await descriptor(row.url);}catch{}
   if(!allowed())throw Error('BATCH_STOPPED');
   if(candidate){localHdCache??=JingSouHDRules.createProbeCache();await localHdCache.measure(row.url,async()=>candidate);try{return {candidate,...JingSouHDRules.comparePreview(reference,candidate,JingSouVisualScore.similarity)};}catch{return {candidate,status:"REVIEW_REQUIRED",visual:null};}}
   // Only fall back to a size-only probe when content comparison cannot be read.
   const dimensions=await localHdDimensions(row.url);return {candidate:dimensions,status:"REVIEW_REQUIRED",visual:null};},{allowed,onResult:async result=>{if(!allowed())return;let persisted="";if(learned&&result.ok&&result.value.visual!==null&&reference){try{const receipt=JingSouGalleryQuality.learnerComparisonReceipt(learned.pack,image,reference,result.value);let matched=false;const saved=await JingSouGalleryQuality.commitGalleryEvidence(chrome.storage.local,navigator.locks,{taskId,createdAt:learned.createdAt,current:allowed,transform:rows=>rows.map(row=>{if(String(row.resultId||row.url||'')!==cardId||JingSouGalleryQuality.comparisonCardIdentity(row)!==identity)return row;matched=true;return JingSouGalleryQuality.appendLearnerComparison(row,receipt);})});if(!saved||!matched)throw Error("任务或来源已变化");persisted=" · 比较回执已保存";if(allowed()){state.images=saved.images;render();}}catch{persisted=" · 比较回执未确认保存";}}if(!allowed())return;const label=result.ok?`${result.value.candidate.width}×${result.value.candidate.height} · ${result.value.visual===null?"内容待比对":"相似度 "+result.value.visual+"%"} · ${ {SIMILAR_CANDIDATE:'较大且近似（非原图认证）',DIFFERENT_OR_CROPPED:'可能不同或裁切',NOT_LARGER:'尺寸未提升',REVIEW_REQUIRED:'需人工核验'}[result.value.status]}`:'无法读取';const output=rowStatus.get(result.row.url);if(output)output.textContent=' '+label+persisted;report.push(result.row.rule+' · '+label+persisted);hdProgress.value=report.length;batchStatus.textContent=report.join('；');}});if(dialog.isConnected)batchStatus.textContent=report.join('；')+`。已完成 ${stats.completed}，失败 ${stats.failed}，未处理 ${stats.pending}${stats.stopped?'（已停止）':''}。`;
 }catch(e){if(dialog.isConnected)batchStatus.textContent='比较未完成：'+String(e.message||e).slice(0,100);}finally{localHdBusy=false;compare.disabled=false;stop.disabled=true;stopped=false;}};}

 if(!generated.length){const p=document.createElement('p');p.textContent=rows.length?'当前无匹配的大图转换规则，以下仅为已有图片链接，未找到新的大图地址。':'当前无匹配规则及可核验的公开 HTTPS 图片地址。';dialog.append(p);const source=getImageSourcePage(image);if(source&&JingSouGalleryQuality.publicHttpsUrl(source)){const link=document.createElement('a');link.href=source;link.target='_blank';link.rel='noopener noreferrer';link.textContent='手动查看来源网页';dialog.append(link);}}
 for(const row of rows){const line=document.createElement('p'),link=document.createElement('a'),probe=document.createElement('button'),result=document.createElement('span');link.href=row.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=row.rule+' · 打开候选';link.title=row.url;probe.textContent='读取实际尺寸';result.textContent=' 待核验';rowStatus.set(row.url,result);line.append(link,' ',probe,result);dialog.append(line);probe.onclick=async()=>{if(localHdBusy||!allowed())return;localHdBusy=true;probe.disabled=true;try{const origin=imageOrigin(row.url);if(!origin)throw Error("PERMISSION_DENIED");const v=await localHdDimensions(row.url,async()=>{if(!await chrome.permissions.request({origins:[origin]}))throw Error("PERMISSION_DENIED");if(!allowed())throw Error("CANCELLED");});if(allowed())result.textContent=` ${v.width} × ${v.height}（内容待比对${v.cached?'，缓存':''}）`;}catch(e){if(dialog.isConnected)result.textContent=' 无法核验尺寸；保留原链接';}finally{localHdBusy=false;probe.disabled=false;}};}
 document.body.append(dialog);dialog.showModal();
}
function showLocalHdBatch(images,initialPage=0,priorPlan=null){
 if(localHdBusy||!images.length)return;
 if(images.length===1)return showLocalHdRules(images[0]);
 const prior=document.querySelector('#localHdBatchDialog');if(prior)prior.remove();
 const old=document.querySelector('#localHdDialog');if(old)old.remove();
 const taskId=state.taskId,taskGeneration=Number(state.taskCreatedAt)||0,dialog=document.createElement('dialog');dialog.id='localHdBatchDialog';dialog.className='hd-workbench';dialog.style.maxWidth='min(760px,90vw)';dialog.style.maxHeight='80vh';dialog.style.overflow='auto';
 const heading=document.createElement('h3');heading.textContent='本地大图候选 · '+images.length+' 张';
 const info=document.createElement('p');info.textContent='按需展开每张图片的大图候选；每页20张，不自动请求图片或替换图库。';
 const list=document.createElement('div'),nav=document.createElement('p'),prev=document.createElement('button'),next=document.createElement('button'),count=document.createElement('span'),close=document.createElement('button');prev.textContent='上一页';next.textContent='下一页';close.textContent='关闭';nav.append(prev,count,next,close);list.className='hd-cards';dialog.append(heading,info,nav,list);let page=Math.max(0,Math.min(initialPage,Math.ceil(images.length/20)-1));
 // Only compute the current page; do not scan a 10k gallery just to open the dialog.
 const sameGeneration=()=>state.taskId===taskId&&(Number(state.taskCreatedAt)||0)===taskGeneration;
 const candidates=priorPlan instanceof Map?priorPlan:new Map();
 const pageCandidates=()=>{if(!candidates.has(page)){candidates.set(page,images.slice(page*20,page*20+20).map(image=>JingSouHDRules.combinedCandidates(image,[])));if(candidates.size>8)candidates.delete(candidates.keys().next().value);}return candidates.get(page);};
 function draw(){list.replaceChildren();const current=pageCandidates();info.textContent=`本页本地匹配 ${current.filter(x=>x.length).length}/${current.length} 张（全图库 ${images.length} 张）；每页20张，候选不代表原图认证。`;count.textContent=` 第 ${page+1}/${Math.ceil(images.length/20)} 页 `;prev.disabled=page===0;next.disabled=(page+1)*20>=images.length;for(const [offset,image] of images.slice(page*20,page*20+20).entries()){const row=document.createElement('article'),button=document.createElement('button');row.className='hd-card';const thumb=document.createElement('img');thumb.alt='候选参考图';thumb.loading='lazy';thumb.referrerPolicy='no-referrer';if(imageOrigin(image.url))thumb.src=image.url;row.append(thumb);button.textContent=current[offset].length?`查看 ${current[offset].length} 个候选`:'查看已有链接';row.append(document.createTextNode(String(image.title||image.alt||image.url||'图片').slice(0,100)+' '),button);button.onclick=()=>{if(!sameGeneration())return;const Q=JingSouGalleryQuality,actual=Q.currentComparisonCard(state.images,String(image.resultId||image.url||''),Q.comparisonCardIdentity(image));if(!actual){info.textContent='该图片已变化，请关闭并重新打开候选工作台';return;}dialog.close();showLocalHdRules(actual);const child=document.querySelector('#localHdDialog');if(child)child.addEventListener('close',()=>{if(sameGeneration())showLocalHdBatch(images,page,null);},{once:true});};list.append(row);}}
 const scan=document.createElement('button'),resume=document.createElement('button'),download=document.createElement('button'),stop=document.createElement('button'),report=document.createElement('p'),batchProgress=document.createElement('progress');batchProgress.max=20;batchProgress.value=0;batchProgress.setAttribute('aria-label','本页候选核验进度');scan.textContent='核验本页高清候选（最多20张）';resume.textContent='续核本页未完成项';download.textContent='提交本页已比对候选下载';download.disabled=true;stop.textContent='停止本页核验';stop.disabled=true;report.setAttribute('role','status');dialog.append(scan,resume,stop,download,batchProgress,report);let approved=[],stopped=false,verifiedPage=-1;
 const allowed=()=>!stopped&&dialog.isConnected&&dialog.open&&state.taskId===taskId&&(Number(state.taskCreatedAt)||0)===taskGeneration&&!state.running&&!pixelBusy&&!highResolutionVerificationRunning&&!highResolutionCardVerificationRunning&&!visualAnalysisInProgress;
 const invalidate=()=>{approved=[];verifiedPage=-1;download.disabled=true;report.textContent='';batchProgress.value=0;};
 const scanPage=async resumeOnly=>{
  if(localHdBusy||!allowed())return;localHdBusy=true;stopped=false;invalidate();scan.disabled=resume.disabled=true;stop.disabled=false;prev.disabled=next.disabled=close.disabled=true;
  const activePage=page,Q=JingSouGalleryQuality,H=JingSouHDRules,context={taskId,createdAt:taskGeneration},index=H.candidateIndex(state.images);
  const choicesFor=(image,idx)=>idx.forImage(image).filter(x=>Q.publicHttpsUrl(x.url)&&imageOrigin(image.url));
  const rows=images.slice(page*20,page*20+20).map(image=>({image,identity:Q.comparisonCardIdentity(image),id:String(image.resultId||image.url||''),choices:choicesFor(image,index)})).filter(x=>x.choices.length&&Q.currentComparisonCard(state.images,x.id,x.identity));
  let failed=0,review=0,history=0,checkpointed=0,pendingProbes=0;batchProgress.max=Math.max(1,rows.length);const probes=H.batchLoader(localHdDescriptor,allowed,80,2);
  const samePlan=(a,b)=>JSON.stringify(a.map(x=>x.url))===JSON.stringify(b.map(x=>x.url));
  try{
   if(!rows.length){report.textContent='本页无匹配候选；未发起请求';return;}
   if(resumeOnly&&!taskId)throw Error('历史图库没有独立任务身份，请重新核验');
   const origins=[...new Set(rows.flatMap(x=>[imageOrigin(x.image.url),...x.choices.slice(0,3).map(c=>imageOrigin(c.url))]).filter(Boolean))];if(!await chrome.permissions.request({origins}))throw Error('未授权');
   const latest=await Q.readGalleryEvidence(chrome.storage.local,navigator.locks,{...context,current:allowed});if(!latest||!allowed())throw Error('图库任务已变化');const diskIndex=H.candidateIndex(latest.images);
   for(const {image,choices,id,identity} of rows){if(!allowed())break;
    const before=Q.currentComparisonCard(latest.images,id,identity);if(!before||!samePlan(choices,choicesFor(before,diskIndex))||!Q.currentComparisonCard(state.images,id,identity)){failed++;continue;}
    const historic=Q.batchComparisonRecord(before,choices,context);
    if(resumeOnly&&historic){history++;pendingProbes+=historic.pending;batchProgress.value=history+approved.length+review+failed;continue;}
    let reference,result;try{reference=await probes.load(image.url);if(!allowed())break;result=await H.bestCandidate(choices,reference,probes.load,JingSouVisualScore.similarity,{allowed,limit:3,concurrency:2});}catch{if(!allowed())break;failed++;continue;}
    if(!allowed())break;if(!Q.currentComparisonCard(state.images,id,identity))throw Error('核验期间图片已变化');
    pendingProbes+=result.pending;let approvalReceipt=null;
    // Only a completely read bounded candidate set is resumable. Failed reads remain pending for a later explicit retry.
    if(taskId&&before.resultId&&!result.failed&&result.checked===Math.min(3,choices.length)){
     const receipt=Q.batchComparisonReceipt(before,choices,reference,result,context);let matched=false;
     const saved=await Q.commitGalleryEvidence(chrome.storage.local,navigator.locks,{...context,current:allowed,transform:all=>{
      const card=Q.currentComparisonCard(all,id,identity);if(!card||!samePlan(choices,choicesFor(card,H.candidateIndex(all))))throw Error('核验期间候选已变化');
      return all.map(row=>{if(row!==card)return row;matched=true;return Q.appendBatchComparison(row,receipt,before.hdBatchEvidence,context);});
     }});if(!saved||!matched||!allowed())throw Error('批量比较凭证未确认保存');checkpointed++;approvalReceipt=receipt;
    }
    if(result.best&&(!taskId||approvalReceipt))approved.push({image,id,identity,plan:choices.map(x=>x.url),receipt:approvalReceipt,...result.best});else if(result.checked)review++;else if(result.failed)failed++;else break;
    batchProgress.value=history+approved.length+review+failed;report.textContent=`已发现 ${approved.length} 张较大近似候选；需复核 ${review}；失败 ${failed}；历史已核验 ${history}`;
   }
   verifiedPage=activePage;report.textContent=`较大近似 ${approved.length}，需复核 ${review}，失败 ${failed}，历史已核验 ${history}（不授予下载），未处理 ${rows.length-history-approved.length-review-failed}；本次保存 ${checkpointed} 项检查点；已处理图片中尚有 ${pendingProbes} 个候选未核验（每张最多3个）；实际读取 ${probes.metrics().actualReads} 次，峰值并行 ${probes.metrics().peak}，批内复用 ${probes.stats().hits} 次；不等于原图认证或下载完成。`;
   download.disabled=!approved.length||!allowed();
  }catch(e){report.textContent='未完成：'+e.message;}finally{localHdBusy=false;scan.disabled=resume.disabled=false;stop.disabled=true;close.disabled=false;prev.disabled=page===0;next.disabled=(page+1)*20>=images.length;stopped=false;}
 };
 // Background continuation is explicit, scoped to this page, and never grants download.
 if(taskId){const startBackground=document.createElement('button'),checkBackground=document.createElement('button'),stopBackground=document.createElement('button');startBackground.textContent='后台续核本页（关闭后继续）';checkBackground.textContent='查看后台核验进度';stopBackground.textContent='停止后台核验';dialog.append(startBackground,checkBackground,stopBackground);
 const requestBackground=async(type,rows)=>{const response=await chrome.runtime.sendMessage({type,taskId,createdAt:taskGeneration,rows});if(!response?.ok)throw Error(response?.error||'后台回执未确认');const j=response.job;report.textContent=j?`后台核验 ${j.status}：完成 ${j.complete}，失败 ${j.failed}，变化 ${j.changed}，待处理 ${j.pending}；不自动下载。`:'本任务没有后台核验记录';};
 startBackground.onclick=async()=>{if(localHdBusy||!allowed())return;localHdBusy=true;startBackground.disabled=true;try{const Q=JingSouGalleryQuality,H=JingSouHDRules,index=H.candidateIndex(state.images),rows=images.slice(page*20,page*20+20).map(image=>({image,id:String(image.resultId||image.url||''),identity:Q.comparisonCardIdentity(image),urls:index.forImage(image).map(x=>x.url).filter(u=>{const a=Q.publicHttpsUrl(u);return a&&!a.port&&!a.hash&&a.href===u;})})).filter(r=>r.urls.length&&r.image.resultId&&imageOrigin(r.image.url));if(!rows.length)throw Error('本页无可后台续核候选');if(!confirm('授权后台续核本页（最多20张，24小时内），关闭浏览器后重开仍可继续；不会自动下载？'))return;const origins=[...new Set(rows.flatMap(r=>[r.image.url,...r.urls.slice(0,3)].map(imageOrigin)).filter(Boolean))];if(!await chrome.permissions.request({origins})||!allowed())throw Error('未授权或任务已变化');await requestBackground('hdBackgroundStart',rows.map(({id,identity,urls})=>({id,identity,urls})));}catch(e){report.textContent='后台核验未启动：'+e.message;}finally{localHdBusy=false;startBackground.disabled=false;}};
 checkBackground.onclick=async()=>{try{await requestBackground('hdBackgroundStatus');}catch(e){report.textContent=e.message;}};stopBackground.onclick=async()=>{try{await requestBackground('hdBackgroundStop');}catch(e){report.textContent=e.message;}};}
 scan.onclick=()=>scanPage(false);resume.onclick=()=>scanPage(true);
 stop.onclick=()=>{stopped=true;report.textContent='正在停止；保留已完成比对。';};
 download.onclick=async()=>{if(localHdBusy||!allowed()||verifiedPage!==page||!approved.length)return;if(!confirm('提交 '+approved.length+' 个较大且近似的候选下载？下载时地址可能变化，须自行确认使用权；不会替换图库原图。'))return;localHdBusy=true;download.disabled=true;try{const latest=await JingSouGalleryQuality.readGalleryEvidence(chrome.storage.local,navigator.locks,{taskId,createdAt:taskGeneration,current:allowed});if(!latest||!allowed())throw Error('图库任务已变化，未提交下载');const index=JingSouHDRules.candidateIndex(latest.images),localIndex=JingSouHDRules.candidateIndex(state.images);const fresh=approved.filter(x=>{const actual=JingSouGalleryQuality.currentComparisonCard(latest.images,x.id,x.identity),local=JingSouGalleryQuality.currentComparisonCard(state.images,x.id,x.identity);if(!actual||!local)return false;const diskPlan=index.forImage(actual).filter(row=>JingSouGalleryQuality.publicHttpsUrl(row.url)),localPlan=localIndex.forImage(local).filter(row=>JingSouGalleryQuality.publicHttpsUrl(row.url));return JSON.stringify(diskPlan.map(row=>row.url))===JSON.stringify(x.plan)&&JSON.stringify(localPlan.map(row=>row.url))===JSON.stringify(x.plan)&&(!taskId||JingSouGalleryQuality.batchComparisonMatches(actual,diskPlan,{taskId,createdAt:taskGeneration},x.receipt));});const entries=[...new Map(fresh.map(x=>[x.url,x])).values()].map(x=>({...x.image,downloadUrl:x.url,taskId,taskCreatedAt:taskGeneration,requestedQuality:'local-hd-similar-candidate',originalVerified:false,verifiedOriginalUrl:'',originalLinkStatus:'candidate',originalWidth:0,originalHeight:0,width:x.width,height:x.height}));if(!entries.length){report.textContent='候选或图库已变化，请重新核验；未提交下载';return;}if(!allowed())throw Error('图库任务已变化，未提交下载');const response=await chrome.runtime.sendMessage({type:'downloadImages',images:entries});report.textContent=`浏览器接收 ${response?.queued||0}，失败 ${response?.failed||0}，按原下载台账去重跳过 ${response?.skippedDuplicates||0}；完成情况查看下载记录。`;if(!response?.ok)report.textContent+=' 提交未确认。';}catch(e){report.textContent='下载提交未确认：'+e.message;}finally{localHdBusy=false;}};
 prev.onclick=()=>{if(localHdBusy||!sameGeneration()||page===0)return;page--;invalidate();draw();};next.onclick=()=>{if(localHdBusy||!sameGeneration()||(page+1)*20>=images.length)return;page++;invalidate();draw();};close.onclick=()=>{if(localHdBusy){stopped=true;return;}dialog.close();dialog.remove();};dialog.addEventListener('cancel',event=>{if(localHdBusy){event.preventDefault();stopped=true;}else dialog.remove();});document.body.append(dialog);draw();dialog.showModal();
}
let feedbackDraft=null;
function clearSearchFeedback(){
 feedbackDraft=null;$("#searchFeedbackIntent").replaceChildren();$("#applySearchFeedback").disabled=true;
 $("#searchFeedbackStatus").textContent="根据当前原始资源与引擎状态生成建议；不会自动搜索。";
}
function refreshSearchFeedback(preserve=false){
 const selected=preserve===true?$("#searchFeedbackIntent").value:"";
 clearSearchFeedback();
 const draft=$("#galleryLiveKeyword").value,report=JingSouFeedbackV3.summarize({images:state.images,statuses:state.engineStatuses,running:state.running});
 // Advanced constraints cannot be reconstructed from a changed live draft.
 const constraints=state.textConstraints||{};
 const constrained=Object.keys(constraints).some(k=>!["manual","ai","mode"].includes(k)&&Boolean(constraints[k]))||(Boolean(constraints.ai)&&!constraints.manual)||(constraints.mode&&!["source-text-index","basic"].includes(constraints.mode));
 const choices=JingSouFeedbackV3.draftProposals(draft,report,JingSouStrategyV3,{constrained});
 feedbackDraft={taskId:state.taskId,draft,choices};
 for(const item of choices){const option=document.createElement("option");option.value=item.id;option.textContent=item.label+" · "+item.query;$("#searchFeedbackIntent").append(option);}
 if(choices.some(x=>x.id===selected))$("#searchFeedbackIntent").value=selected;
 $("#applySearchFeedback").disabled=!choices.length;
 $("#searchFeedbackStatus").textContent=`原始资源 ${report.raw} 张；失败/部分成功 ${report.failed} 站；完成但空结果 ${report.empty} 站。${report.reason}。`+(choices.length?"可采用草稿建议后手动发起新搜索；采集中仅为初步建议。":"无适用规则，保留原关键词；高级条件不会自动改写。");
}
function applySearchFeedback(){
 const current=feedbackDraft,input=$("#galleryLiveKeyword");
 if(!current||current.taskId!==state.taskId||current.draft!==input.value){clearSearchFeedback();return;}
 const chosen=current.choices.find(x=>x.id===$("#searchFeedbackIntent").value);if(!chosen)return;
 input.value=chosen.query;clearSearchFeedback();$("#galleryLiveKeywordStatus").textContent="已采用建议，仅修改草稿；请确认后点击按新关键词搜索。";
}
function setupGalleryKeywordBar(taskId,query,category,createdAt=state.taskCreatedAt){
  const applicable=normalizeGalleryTaskCategory(category)==="keyword";
  $("#galleryLiveKeywordBar").hidden=!applicable;
  if(!applicable){galleryKeywordCurrentTask="";return;}
  const scope=JSON.stringify([taskId,galleryGenerationValue(createdAt)]);
  if(galleryKeywordCurrentTask===scope)return; // Never clobber a typed edit on progressive updates.
  galleryKeywordCurrentTask=scope;
  clearSearchFeedback();
  galleryKeywordOmitReference=false;
  $("#galleryLiveKeyword").value=String(query||"").slice(0,350);
  $("#galleryLiveRemoveImage").disabled=!Boolean(state.sourceImage);
  $("#galleryLiveKeywordStatus").textContent=
    "当前图集保留；修改草稿后手动搜索。";
  refreshSearchFeedback();
}
async function submitGalleryLiveKeyword(){
  if(normalizeGalleryTaskCategory(state.engineCategory)!=="keyword")return;
  const input=$("#galleryLiveKeyword");
  const query=input.value.trim();
  const status=$("#galleryLiveKeywordStatus"),button=$("#galleryLiveSubmit");
  if(!query){status.textContent="请输入搜索关键词后再执行";input.focus();return;}
  if(button.disabled)return;
  const currentTask=state.taskId,generation=Number(state.taskCreatedAt)||0,reference=state.sourceImage,omit=galleryKeywordOmitReference;
  const current=()=>state.taskId===currentTask&&(Number(state.taskCreatedAt)||0)===generation;
  const source=omit?"":String(reference||"");
  const requestId=crypto.randomUUID();
  button.disabled=true;
  status.textContent="正在使用新关键词创建独立搜索图集…";
  try{
    const stored=await chrome.storage.local.get(["customEngines","enabled","hiddenEngineKeys"]);
    if(!current()||state.sourceImage!==reference||galleryKeywordOmitReference!==omit||input.value.trim()!==query)return;
    const catalog=jingsouVisibleEngines(JingSouKeywordEngineSelection.prepareCatalog(ENGINE_CATALOG,stored.customEngines),stored.hiddenEngineKeys);
    const previous=new Set(Object.keys(state.engineStatuses||{}));
    const enabled=JingSouKeywordEngineSelection.enabledForCatalog(catalog,stored.enabled,DEFAULT_ENABLED);
    const chosen=catalog.filter(engine=>previous.size?
      previous.has(engine.id):enabled.has(engine.id));
    if(!chosen.length)throw Error("没有可继续搜索的关键词网站，请先在网站管理中启用");
    const result=await chrome.runtime.sendMessage({
      type:"liveCollectSearches",engines:chosen,value:query,
      groupTitle:source?"关键词找图 · 更新关键词":"关键词找图 · 纯关键词",
      sourceImage:source,textConstraints:{manual:query,ai:""},
      background:true,keepTabs:false,ackOnOpen:true,requestId
    });
    if(!result?.ok||result.opened!==true||!Number.isInteger(result.galleryTabId)||typeof result.taskId!=="string")throw Error(result?.error||"未收到目标图集创建回执");
    if(current())status.textContent="已创建新关键词搜索图集；原图库未改变。";
  }catch(error){
    if(current())status.textContent="重新搜索失败："+String(error?.message||error);
  }finally{button.disabled=false;}
}
async function sendToKeywordSearch() {
  const selected=state.images.filter(item=>state.selected.has(resultSelectionId(item)));
  if(state.selected.size&&selected.length!==state.selected.size){
    $("#summary").textContent="所选图片已变化，请重新选择参考图片后再执行关键词二搜";
    return;
  }
  if(selected.length>1){
    $("#summary").textContent="请只选择一张参考图片进行关键词二搜，避免误用其它已选图片";
    return;
  }
  const image=selected[0]||
    state.visible[0]||state.images[0]||
    (state.sourceImage?{url:state.sourceImage,originalUrl:state.sourceImage,
      sourceEngine:"当前上传图片"}:null);
  if(!image){
    $("#summary").textContent="当前没有可用于关键词二搜的图片";
    return;
  }
  try{
    // The gallery owns this workspace; it does not open a narrow standalone
    // 360px browser tab. All candidate URLs belong to the SAME image.
    const taskId=state.taskId,createdAt=Number(state.taskCreatedAt)||0;
    const cardSource=state.images.includes(image),source=state.sourceImage;
    const identity=x=>JSON.stringify([resultSelectionId(x),x.engineId||"",x.url||"",x.originalUrl||"",x.originalCandidateUrl||""]);
    const keyIdentity=identity(image);
    const current=()=>state.taskId===taskId&&(Number(state.taskCreatedAt)||0)===createdAt&&(cardSource?state.images.filter(x=>resultSelectionId(x)===resultSelectionId(image)).length===1&&state.images.some(x=>identity(x)===keyIdentity):state.sourceImage===source);
    if(!current())throw Error("REFERENCE_CARD_CHANGED");
    // Snapshot the exact selected card's displayed image, never another card.
    const key=resultSelectionId(image);
    const card=[...document.querySelectorAll("#grid .item")].find(el=>el.querySelector("input[type=checkbox]")?.dataset.url===key);
    const displayed=card?.querySelector("img");
    const previewUrl=displayed?.currentSrc||displayed?.src||image.url||image.originalUrl||"";
    // Canvas is allowed only if the browser permits reading these already-loaded pixels.
    // Cross-origin taint must fall back to the existing permission-checked loader.
    let localPreview="";
    if(displayed?.complete&&displayed.naturalWidth&&displayed.naturalHeight&&displayed.naturalWidth*displayed.naturalHeight<=4000000){
      try{const canvas=document.createElement("canvas");canvas.width=displayed.naturalWidth;canvas.height=displayed.naturalHeight;
        canvas.getContext("2d").drawImage(displayed,0,0);localPreview=canvas.toDataURL("image/png");}catch{}
    }
    const readImage=async (first,_name,{signal}={})=>{
      if(signal?.aborted)throw Error("REFERENCE_READ_CANCELLED");
      if(!current())throw Error("REFERENCE_CARD_CHANGED");
      if(/^data:image\/png;/i.test(localPreview)&&localPreview.length<=7*1024*1024)return localPreview;
      const candidates=[first,image.originalCandidateUrl,image.originalUrl,
        ...(Array.isArray(image.variants)?image.variants.map(v=>v.url):[])]
        .filter((value,i,array)=>typeof value==="string"&&
          /^(?:data:image\/|https?:\/\/)/i.test(value)&&array.indexOf(value)===i)
        .slice(0,4);
      let lastError;
      for(const [index,url] of candidates.entries()){
        if(signal?.aborted)throw Error("REFERENCE_READ_CANCELLED");
        if(!current())throw Error("REFERENCE_CARD_CHANGED");
        try{const value=await readGalleryImage(url,"关键词二搜",{requestPermission:index===0,signal,preferCached:index===0});if(!current())throw Error("REFERENCE_CARD_CHANGED");return value;}
        catch(error){if(!current()||signal?.aborted)throw error;lastError=error;}
      }
      throw lastError||Error("没有可读取的同一张参考图片");
    };
    await JingSouGalleryKeywordSecond.open(image,{readImage,previewUrl,engines:ENGINE_CATALOG,current});
    $("#summary").textContent="图集内关键词二搜：参考图片载入状态见弹窗；仅在主动移除参考图后可按纯关键词搜索。";
  }catch(error){
    $("#summary").textContent="关键词二搜无法读取参考图片："+String(error?.message||error);
  }
}

function startSlideshow() {
  state.viewerItems = state.images.filter((image) => state.selected.has(resultSelectionId(image)));
  if (!state.viewerItems.length) state.viewerItems = state.visible;
  if (!state.viewerItems.length) return alert("没有可查看的图片");
  state.viewerIndex = 0; $("#viewer").hidden = false; showViewerImage();
  $("#closeViewer").focus();
}
function moveViewer(step) { if (!state.viewerItems.length) return; state.viewerIndex = (state.viewerIndex + step + state.viewerItems.length) % state.viewerItems.length; showViewerImage(); }
function showViewerImage() { const image = state.viewerItems[state.viewerIndex]; $("#viewerImage").src = $("#preferOriginal").checked ? image.originalUrl || image.url : image.url; $("#viewerText").textContent = `${state.viewerIndex + 1} / ${state.viewerItems.length} · ${image.width || "?"} × ${image.height || "?"} · 鼠标滚轮或 ↑／↓ 切换`; }
function stopSlideshow() { $("#viewer").hidden = true; $("#slideshow").focus(); }
