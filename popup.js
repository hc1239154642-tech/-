const state = { imageInputRevision:0, loadingImage:false, keywordReferenceSource:"", keywordRecognitionVersion:0, guidePlan:null, guideSignature:"", tab: "reverse", keywordSiteCategory:"all", view: "work", dataUrl: "", fileName: "image.png", batchFiles: [], enabled: {}, customEngines: [], keywordGroups:[], keywordBuiltinGroups: {}, reverseEngineOrder:[], reverseBrandOrder:["google","bing","yandex","pinterest"], engineGroup:"", engineRangeAnchor:null, history: [] };
const historySelection = new Set();
let historyRangeAnchor=null;
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

function popupResourceCategory(engine){
  const ordered=globalThis.JingSouKeywordGroupOrder?.categoryOf?.(engine);
  if(ordered==="reverse"||ordered==="keyword")return ordered;
  const migration=globalThis.JingSouResourceCategoryMigration;
  const category=typeof migration?.canonicalCategory==="function"?migration.canonicalCategory(engine?.category):engine?.category;
  return category==="reverse"||category==="keyword"?category:null;
}
function popupNormalizeResourceSettings(settings){
  const normalize=globalThis.JingSouResourceCategoryMigration?.normalizeSettings;
  if(typeof normalize==="function")return normalize(settings);
  const legacyEnabled=Object.prototype.hasOwnProperty.call(settings?.enabled||{},"design");
  const legacyCustom=(Array.isArray(settings?.customEngines)?settings.customEngines:[]).some(row=>row?.category==="design");
  if(legacyEnabled||legacyCustom)throw Error("RESOURCE_CATEGORY_MIGRATION_UNAVAILABLE");
  return {...settings};
}
function popupCategoryMigrationPatch(raw,normalized){
  const patch={};
  if(Object.prototype.hasOwnProperty.call(raw,"enabled")&&JSON.stringify(raw.enabled)!==JSON.stringify(normalized.enabled))patch.enabled=normalized.enabled;
  if(Object.prototype.hasOwnProperty.call(raw,"customEngines")&&JSON.stringify(raw.customEngines)!==JSON.stringify(normalized.customEngines))patch.customEngines=normalized.customEngines;
  return patch;
}
function popupPendingCandidates(category=state.tab){
  const registry=globalThis.JingSouEngineRegistry;
  if(!Array.isArray(registry?.pendingCandidates))return [];
  return registry.pendingCandidates.filter(row=>
    popupResourceCategory(row)===category&&row?.registryStatus==="pending-review"&&
    row.enabled===false&&row.executable===false&&
    !(typeof registry.isDeleted==="function"&&registry.isDeleted(row.id,state.hiddenEngineKeys))
  );
}
function openPopupCandidateReview(row){
  try{
    const url=new URL(row?.home||"");
    if(url.protocol!=="https:"||url.username||url.password||url.port)throw Error("候选官网地址未通过 HTTPS 校验");
    void chrome.tabs.create({url:url.href,active:true}).then(()=>{
      setStatus("已打开「"+String(row.name||row.id)+"」官网核验页。该候选仍为待审核、未启用，不会进入正式搜索或成功统计。");
    }).catch(error=>setStatus("打开候选官网失败："+String(error?.message||error)));
  }catch(error){setStatus("候选官网不可打开："+String(error?.message||error));}
}
function renderPendingPopupCandidates(host){
  const rows=popupPendingCandidates();
  if(!rows.length)return;
  const separator=document.createElement("div");
  separator.className="popup-candidate-separator";
  separator.setAttribute("role","separator");
  const separatorLabel=document.createElement("strong");
  separatorLabel.textContent="｜待审核候选（与正式搜索隔离）";
  const separatorNote=document.createElement("small");
  separatorNote.textContent="仅打开官网人工核验；不启用、不批量搜索、不计入成功统计";
  separator.append(separatorLabel,separatorNote);host.append(separator);
  const assignments=state.keywordBuiltinGroups&&typeof state.keywordBuiltinGroups==="object"?state.keywordBuiltinGroups:{};
  const order=globalThis.JingSouKeywordGroupOrder?.normalize?.(state.keywordGroups,[...ENGINE_CATALOG,...state.customEngines,...rows],assignments)||[];
  const grouped=new Map();for(const name of order)grouped.set(name,[]);
  for(const row of rows){
    const assigned=typeof assignments[row.id]==="string"&&assignments[row.id].trim()?assignments[row.id]:row.groupPath;
    const group=typeof assigned==="string"&&assigned.trim()&&assigned!=="未分组"?assigned:"待分组候选";
    if(!grouped.has(group))grouped.set(group,[]);grouped.get(group).push(row);
  }
  for(const [group,items] of grouped){
    if(!items.length)continue;
    const details=document.createElement("details");details.className="popup-pending-candidate-group";details.open=false;
    const summary=document.createElement("summary");summary.textContent=group+"（"+items.length+"）";
    const list=document.createElement("div");list.className="popup-pending-candidate-list";
    for(const row of items){
      const item=document.createElement("div");item.className="popup-pending-candidate";
      const info=document.createElement("span");info.className="popup-pending-candidate-info";
      const name=document.createElement("strong");name.textContent=String(row.name||row.id);
      const meta=document.createElement("small");meta.textContent=[row.region,row.mode==="manual"?"人工交接候选":"研究/待核验","未启用"].filter(Boolean).join(" · ");
      info.append(name,meta);if(row.note)info.title=String(row.note);
      const open=document.createElement("button");open.type="button";open.className="secondary";open.textContent="打开官网核验";
      open.addEventListener("click",()=>openPopupCandidateReview(row));item.append(info,open);list.append(item);
    }
    details.append(summary,list);host.append(details);
  }
}

bindLocalImagePickerEvents();
void init().catch(error => {
  console.error("JingSou popup initialization failed", error);
  const status=$("#status");
  if(status)status.textContent="主面板初始化失败："+String(error?.message||error);
});

async function init() {
  const saved = await chrome.storage.local.get(["enabled", "customEngines", "keywordGroups", "keywordBuiltinGroups", "reverseEngineOrder", "reverseBrandOrder", "hiddenEngineKeys", "openInBackground", "openAllEngines", "searchHistory", "historyEnabled", "lazyPreview", "shortcutEnabled", "searchByImageEnabled", "extractEnabled"]);
  state.hiddenEngineKeys=jingsouNormalizeHiddenKeys(saved.hiddenEngineKeys);
  const rawSettings={...saved,enabled:saved.enabled||structuredClone(DEFAULT_ENABLED),customEngines:Array.isArray(saved.customEngines)?saved.customEngines:[]};
  const normalizedSettings=popupNormalizeResourceSettings(rawSettings);
  const migrationPatch=popupCategoryMigrationPatch(saved,normalizedSettings);
  if(Object.keys(migrationPatch).length)await chrome.storage.local.set(migrationPatch);
  state.enabled=normalizedSettings.enabled||structuredClone(DEFAULT_ENABLED);
  state.customEngines=normalizedSettings.customEngines||[];
  state.keywordGroups=Array.isArray(saved.keywordGroups)?saved.keywordGroups:[];
  state.keywordBuiltinGroups = saved.keywordBuiltinGroups&&typeof saved.keywordBuiltinGroups==="object"?saved.keywordBuiltinGroups:{};
  state.reverseEngineOrder=Array.isArray(saved.reverseEngineOrder)?saved.reverseEngineOrder:[];
  state.reverseBrandOrder=JingSouReverseBrand.normalize(saved.reverseBrandOrder);
  state.history = Array.isArray(saved.searchHistory) ? saved.searchHistory : [];
  $("#helpVersion").textContent = chrome.runtime.getManifest().version;
  bindEvents();
  renderEngines();
  renderHistory();
  $("#quickSearchByImage").checked = saved.searchByImageEnabled !== false;
  $("#quickHistory").checked = saved.historyEnabled !== false;
  $("#quickLazy").checked = saved.lazyPreview !== false;
  $("#quickF4").checked = await JingSouF4.enabled().catch(() => false);
  chrome.storage.onChanged.addListener((changes, area) => {
    if(area==="local"&&changes.hiddenEngineKeys){state.hiddenEngineKeys=jingsouNormalizeHiddenKeys(changes.hiddenEngineKeys.newValue);clearGuidePlan();renderEngines();renderCandidatePicker();syncGroupMasters();}
    if(area==="local"&&(changes.keywordGroups||changes.keywordBuiltinGroups)){
      if(changes.keywordGroups)state.keywordGroups=Array.isArray(changes.keywordGroups.newValue)?changes.keywordGroups.newValue:[];
      if(changes.keywordBuiltinGroups)state.keywordBuiltinGroups=changes.keywordBuiltinGroups.newValue&&
        typeof changes.keywordBuiltinGroups.newValue==="object"?changes.keywordBuiltinGroups.newValue:{};
      clearGuidePlan();renderEngines();syncGroupMasters();
    }
    // The group-import page updates enabled settings outside this popup.
    // Keep checked engines in sync, without resetting the active category.
    if(area==="local"&&changes.reverseBrandOrder){
      state.reverseBrandOrder=JingSouReverseBrand.normalize(changes.reverseBrandOrder.newValue);
      renderEngines();
    }
    if(area==="local"&&changes.reverseEngineOrder){
      state.reverseEngineOrder=Array.isArray(changes.reverseEngineOrder.newValue)?changes.reverseEngineOrder.newValue:[];
      renderEngines();
    }
    if(area==="local"&&(changes.enabled||changes.customEngines)){
      try{
        const incomingEnabled=changes.enabled?changes.enabled.newValue:state.enabled;
        const incomingCustom=changes.customEngines?changes.customEngines.newValue:state.customEngines;
        const rawSettings={
          enabled:incomingEnabled===undefined||incomingEnabled===null?structuredClone(DEFAULT_ENABLED):incomingEnabled,
          customEngines:incomingCustom===undefined||incomingCustom===null?[]:incomingCustom
        };
        const normalized=popupNormalizeResourceSettings(rawSettings),patch={};
        if(changes.enabled&&changes.enabled.newValue!==undefined&&changes.enabled.newValue!==null&&JSON.stringify(changes.enabled.newValue)!==JSON.stringify(normalized.enabled))patch.enabled=normalized.enabled;
        if(changes.customEngines&&changes.customEngines.newValue!==undefined&&changes.customEngines.newValue!==null&&JSON.stringify(changes.customEngines.newValue)!==JSON.stringify(normalized.customEngines))patch.customEngines=normalized.customEngines;
        state.enabled=normalized.enabled||structuredClone(DEFAULT_ENABLED);
        state.customEngines=normalized.customEngines||[];
        if(Object.keys(patch).length)void chrome.storage.local.set(patch).catch(error=>console.error("弹窗分类迁移持久化失败",error));
        clearGuidePlan();renderEngines();syncGroupMasters();
      }catch(error){console.error("弹窗资源分类迁移失败",error);setStatus("设置更新未能安全迁移，保留当前界面状态："+String(error?.message||error));}
    }
    if (area === "local" && changes.searchHistory) {
      state.history = Array.isArray(changes.searchHistory.newValue) ? changes.searchHistory.newValue : [];
      if (state.view === "history") renderHistory();
    }
    if (area === "local" && changes.shortcutEnabled) {
      JingSouF4.enabled().then((value) => { $("#quickF4").checked = value; }).catch(() => { $("#quickF4").checked = false; });
    }
  });
  $("#quickBackground").checked = saved.openInBackground !== false;
  $("#quickOpenAll").checked = saved.openAllEngines === true;
  $("#quickExtract").checked = saved.extractEnabled !== false;
  applyFeatureSettings();
  syncGroupMasters();
  const params=new URLSearchParams(location.search);
  if(await loadResourceReference(params))return;
  await loadKeywordReference();
  const requestedTab=params.get("tab");
  if(requestedTab==="resource"||requestedTab==="lab"){switchTab(requestedTab);const frame=new URLSearchParams(location.search).get('frame');const button=$$('#'+requestedTab+'Panel .workspace-subnav button').find(b=>b.dataset.frame===frame);if(button)showWorkspaceFrame(button);}
  if(requestedTab==="keyword"||requestedTab==="design"){
    switchTab("keyword");
    if(requestedTab==="design")setKeywordSiteCategory("all");
  }
  const capture = await chrome.storage.local.get("pendingCapture");
  if(state.imageInputRevision!==0||state.loadingImage||state.dataUrl)return;
  if (capture.pendingCapture?.dataUrl && Date.now() - capture.pendingCapture.createdAt < 10 * 60 * 1000) {
    setPreview(capture.pendingCapture.dataUrl, "area-screenshot.png");
    await chrome.storage.local.remove("pendingCapture");
  } else if (!state.dataUrl) {
    const {lastUploadedImage} = await chrome.storage.local.get("lastUploadedImage");
    if(state.imageInputRevision!==0||state.loadingImage||state.dataUrl)return;
    if (lastUploadedImage?.dataUrl && /^data:image\//.test(lastUploadedImage.dataUrl)) {
      setPreview(lastUploadedImage.dataUrl, lastUploadedImage.fileName || "restored-image.png", {originalDataUrl:lastUploadedImage.originalDataUrl,angle:lastUploadedImage.angle,rotationInfo:lastUploadedImage.rotationInfo});
      setStatus("已恢复上次上传的搜索原图，可继续搜索");
    }
  }
}

function openLocalImagePicker(input) {
  if(!input){
    setStatus("图片选择器不可用：找不到本地文件输入控件");
    return false;
  }
  if(typeof input.showPicker==="function"){
    try{
      input.showPicker();
      setStatus("请在 Windows 本地文件选择窗口中选择图片。");
      return true;
    }catch(error){
      console.warn("Windows 本地文件选择窗口 showPicker 失败，尝试兼容入口",error);
      try{
        input.click();
        setStatus("已回退尝试打开本地文件选择窗口；若仍未弹出，请再次点击“选择”。");
        return true;
      }catch(fallbackError){
        setStatus("无法打开 Windows 本地文件选择窗口："+String(fallbackError?.message||error?.message||"浏览器拒绝打开文件选择器"));
        return false;
      }
    }
  }
  try{
    input.click();
    setStatus("请在 Windows 本地文件选择窗口中选择图片。");
    return true;
  }catch(error){
    setStatus("无法打开 Windows 本地文件选择窗口："+String(error?.message||"浏览器拒绝打开文件选择器"));
    return false;
  }
}

function bindLocalImagePickerEvents() {
  const dropZone=$("#dropZone"),chooseFile=$("#chooseFile"),fileInput=$("#fileInput");
  if(!dropZone||!chooseFile||!fileInput){
    const message="图片选择入口初始化失败：缺少 dropZone、chooseFile 或 fileInput";
    console.error(message);
    setStatus(message);
    return false;
  }
  const openPicker=()=>openLocalImagePicker(fileInput);
  // Register these handlers before async storage hydration so the native picker
  // remains usable even if unrelated popup initialization is delayed or fails.
  dropZone.addEventListener("click",event=>{if(event.target!==fileInput)openPicker();});
  chooseFile.addEventListener("click",event=>{event.preventDefault();event.stopPropagation();openPicker();});
  fileInput.addEventListener("change", (event) => {
    const files=[...event.target.files];event.target.value="";
    if(!files.length){setStatus("未选择图片，当前参考图保持不变");return;}
    void loadFiles(files);
  });
  fileInput.addEventListener("cancel",()=>setStatus("已取消选择图片，当前参考图保持不变"));
  dropZone.addEventListener("dragover",event=>{event.preventDefault();event.currentTarget.classList.add("drag");});
  dropZone.addEventListener("dragleave",event=>event.currentTarget.classList.remove("drag"));
  dropZone.addEventListener("drop",event=>{
    event.preventDefault();
    event.currentTarget.classList.remove("drag");
    void loadFiles(event.dataTransfer?.files||[]);
  });
  return true;
}

function bindEvents() {
  $("#batchRotationIndex").onchange=()=>selectRotationBatch(Number($("#batchRotationIndex").value));
  $("#popupLeft").onclick=()=>rotatePopup((state.rotationAngle||0)-90);
  $("#popupRight").onclick=()=>rotatePopup((state.rotationAngle||0)+90);
  $("#popupAngle").addEventListener("keydown",event=>{if(event.key==="Enter"){event.preventDefault();event.stopPropagation();rotatePopup(event.currentTarget.value);}});
  $("#popupReset").onclick=()=>rotatePopup(0);
  $$(".top-tab").forEach((button) => button.addEventListener("click", () => switchView(button.dataset.view)));
  $$(".tab").forEach((button) => button.addEventListener("click", () => switchTab(button.dataset.tab)));
  $$(".workspace-subnav [data-frame]").forEach(button=>button.addEventListener("click",()=>{
    if(button.dataset.frame==="resourceLearnerFrame"&&!document.body.classList.contains("workspace-full")){void chrome.tabs.create({url:chrome.runtime.getURL("resource/learner.html")});return;}
    showWorkspaceFrame(button);
  }));
  const full=new URLSearchParams(location.search).get('workspace')==='full';document.body.classList.toggle('workspace-full',full);
  $$('[data-workspace-pin]').forEach(button=>{button.hidden=full;button.addEventListener('click',()=>{const tab=button.dataset.workspacePin;if(!['resource','lab'].includes(tab))return;const frame=button.closest('.embedded-panel').querySelector('.workspace-subnav button.active')?.dataset.frame||'';void chrome.tabs.create({url:chrome.runtime.getURL('popup.html')+'?workspace=full&tab='+tab+'&frame='+encodeURIComponent(frame)});});});
  bindCandidatePicker();
  $$("[data-site-category]").forEach(button=>button.addEventListener("click",()=>setKeywordSiteCategory(button.dataset.siteCategory)));
  document.addEventListener("paste", handlePaste);
  $("#pasteImage").addEventListener("click", pasteFromClipboard);
  $("#captureVisible").addEventListener("click", captureVisible);
  $("#captureArea").addEventListener("click", startAreaCapture);
  $("#extractImages").addEventListener("click", extractImages);
  $("#clearKeywordReference").addEventListener("click", clearKeywordReference);
  $("#keywordAddImage").addEventListener("click",()=>$("#keywordImageFile").click());
  $("#keywordImageFile").addEventListener("change", loadKeywordImageFile);
  ["dualAiKeywords","keyword","dualRequireBoth"].forEach(id=>$("#"+id).addEventListener(id==="dualRequireBoth"?"change":"input",updateDualPreview));
  $("#recognizeKeywordReference").addEventListener("click", recognizeKeywordReference);
  $("#gatherAllPages").addEventListener("click", gatherAllPages);
  $("#collectSearchResults").addEventListener("click", collectSearchResults);
  $("#sendUploadToKeyword").addEventListener("click", sendUploadToKeywordSearch);
  $("#recognizeImage").addEventListener("click", () => recognizeImage());
  $("#useForKeyword").addEventListener("click", () => useRecognized("keyword"));
  $("#useForDesign").addEventListener("click", () => useRecognized("design"));
  $("#searchButton").addEventListener("click", runSearch);
  bindSearchGuide();
  $("#urlSearchHint").addEventListener("click", runSearch);
  $("#toggleAll").addEventListener("click", toggleAll);
  $("#popupEngineGroup").addEventListener("change",event=>{
    state.engineGroup=event.target.value;state.engineRangeAnchor=null;renderEngines();
  });
  $("#invertEngineGroup").addEventListener("click",()=>void changeVisibleEngineSelection("invert"));
  $("#clearEngineGroup").addEventListener("click",()=>void changeVisibleEngineSelection("clear"));
  $("#engineList").addEventListener("pointerdown",beginEngineBoxSelection);
  $("#openOptions").addEventListener("click", () => chrome.runtime.openOptionsPage());
  $("#manageGroups").addEventListener("click", () => chrome.tabs.create({url:chrome.runtime.getURL("group-management.html#groupSettingsManager")}));
  $("#clearHistory").addEventListener("click", clearHistory);
  $("#deleteSelectedHistory").addEventListener("click", deleteSelectedHistory);
  $("#historySelectAll").addEventListener("change", toggleHistorySelectAll);
  $("#historyInvert")?.addEventListener("click",()=>applyHistorySelectionAction("invert"));
  $("#historyClearSelection")?.addEventListener("click",()=>applyHistorySelectionAction("clear"));
  $("#historyDateRange").addEventListener("change", updateHistoryControls);
  $("#historySearch").addEventListener("input", renderHistory);
  $("#historyType").addEventListener("change", renderHistory);
  $("#deleteHistoryRange").addEventListener("click", deleteHistoryByDate);
  $("#openTasks").addEventListener("click", () => chrome.tabs.create({ url: chrome.runtime.getURL("tasks.html") }));
  $("#openDiagnostics").addEventListener("click", () => chrome.tabs.create({ url: chrome.runtime.getURL("diagnostics.html") }));
  [["quickSearchByImage","searchByImageEnabled"],["quickHistory","historyEnabled"],["quickLazy","lazyPreview"],["quickBackground","openInBackground"],["quickOpenAll","openAllEngines"],["quickExtract","extractEnabled"]].forEach(([id,key]) => $("#"+id).addEventListener("change", async (event) => { await chrome.storage.local.set({ [key]: event.target.checked }); applyFeatureSettings(); }));
  $("#quickF4").addEventListener("change", configureQuickF4);
  $$(".group-toggle").forEach((button) => button.addEventListener("click", () => toggleSettingGroup(button)));
  $$(".group-master").forEach((master) => master.addEventListener("change", () => toggleSettingChildren(master)));
  $$(".setting-items input").forEach((input) => input.addEventListener("change", syncGroupMasters));
  $$("[data-keyword]").forEach((button) => button.addEventListener("click", () => { $("#keyword").value = button.dataset.keyword; }));
  $$("[data-design-term]").forEach(button=>button.addEventListener("click",()=>{
    const term=button.dataset.designTerm.trim();
    const input=$("#keyword");
    input.value=JingSouDesignKeywords.appendDesignTerm(input.value,term);
    clearGuidePlan();
    switchTab("keyword");setKeywordSiteCategory("design");
    input.focus();
  }));
  $$("[data-strategy]").forEach((button) => button.addEventListener("click", () => applyRecognitionStrategy(button.dataset.strategy)));
}


async function consumeResourceReference(params,session,locks,now=Date.now()){
 const token=params.get('resourceReference');
 if(token===null)return null;
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(token)||!session||!locks)throw Error('参考图交接身份无效');
 const key='resourceReference:'+token;
 return locks.request(key,async()=>{
  const seed=(await session.get(key))[key];
  if(!seed)throw Error('参考图交接不存在或已使用');
  await session.remove(key);
  if((await session.get(key))[key]!==undefined)throw Error('参考图交接清除未确认');
  if(seed.token!==token||!['reverse','keyword'].includes(seed.mode)||!Number.isSafeInteger(seed.createdAt)||now-seed.createdAt<0||now-seed.createdAt>120000||typeof seed.dataUrl!=='string'||seed.dataUrl.length>7100000||!/^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/.test(seed.dataUrl)||typeof seed.fileName!=='string'||!seed.fileName||seed.fileName.length>255||typeof seed.query!=='string'||seed.query.length>512)throw Error('参考图交接无效或过期');
  return seed;
 });
}
async function loadResourceReference(params){
 if(!params.has('resourceReference'))return false;
 const revision=state.imageInputRevision,keywordVersion=state.keywordRecognitionVersion;
 try{
  const seed=await consumeResourceReference(params,chrome.storage.session,navigator.locks);
  if(revision!==state.imageInputRevision||keywordVersion!==state.keywordRecognitionVersion)return true;
  const prepared=await prepareLocalUpload(seed.dataUrl);
  if(revision!==state.imageInputRevision||keywordVersion!==state.keywordRecognitionVersion)return true;
  if(seed.mode==='reverse'){
   switchTab('reverse');$('#imageUrl').value='';
   setPreview(prepared.dataUrl,seed.fileName,{originalDataUrl:seed.dataUrl,angle:0});
   setStatus('资源工作台参考图已准备；选择搜图引擎后开始搜索。');
  }else{
   switchTab('keyword');
   $('#keyword').value=seed.query;
   await loadKeywordReference({previewUrl:prepared.dataUrl,sourceEngine:'资源工作台本地参考图',suggestedKeyword:seed.query,createdAt:Date.now()});
   setStatus('参考图已载入；可识别图片特征并组合关键词，再选择引擎搜索。');
  }
 }catch(e){setStatus('参考图交接失败：'+String(e.message||e)+'；请重新选择图片，不使用历史图片代替。');}
 return true;
}
async function loadKeywordReference(scopedSeed=null) {
  const { keywordSearchSeed } = scopedSeed?{keywordSearchSeed:scopedSeed}:await chrome.storage.local.get("keywordSearchSeed");
  state.scopedKeywordReference=scopedSeed||null;
  if (!keywordSearchSeed?.previewUrl || Date.now() - Number(keywordSearchSeed.createdAt || 0) > 24 * 60 * 60 * 1000) return;
  if(state.keywordReferenceSource!==keywordSearchSeed.previewUrl){
    state.keywordRecognitionVersion++;
    $("#dualAiKeywords").value="";
  }
  state.keywordReferenceSource=keywordSearchSeed.previewUrl;
  clearGuidePlan();
  const preview=$("#keywordReferenceImage");
  preview.hidden=true; // Reveal only after onload confirms pixels are available.
  const addButton=$("#keywordAddImage");
  addButton.classList.remove("has-image");
  addButton.setAttribute("aria-label","上传参考图片");
  preview.hidden=false;
  preview.onerror=()=>{
    // Do not show a broken <img> icon or imply image-text constraints can
    // run when the reference itself could not be loaded.
    preview.hidden=true;
    if(state.keywordReferenceSource!==keywordSearchSeed.previewUrl)return;
    $("#keywordReferenceDetails").hidden=true;
    addButton.classList.remove("has-image");
    addButton.setAttribute("aria-label","上传参考图片");
    state.keywordReferenceSource="";
    state.keywordRecognitionVersion++;
    $("#dualAiKeywords").value="";
    clearGuidePlan();
    $("#keywordReferenceMeta").textContent="参考图片无法加载（图床防盗链或链接过期）；请重新选择或上传本地参考图";
    updateDualPreview();
  };
  preview.onload=()=>{
    if(state.keywordReferenceSource!==keywordSearchSeed.previewUrl)return;
    preview.hidden=false;
    addButton.classList.add("has-image");
    addButton.setAttribute("aria-label","更换当前参考图片");
  };
  $("#keywordReferenceMeta").textContent=`${keywordSearchSeed.sourceEngine || "搜索结果"} · 已从结果页发送`;
  preview.src=keywordSearchSeed.previewUrl;
  $("#keywordReferenceDetails").hidden = false;
  updateDualPreview();
  const suggestion = String(keywordSearchSeed.suggestedKeyword || "").trim();
  if (suggestion && !$("#keyword").value.trim()) $("#keyword").value = suggestion;
}

async function clearKeywordReference() {
  state.keywordRecognitionVersion++;
  clearGuidePlan();
  state.keywordReferenceSource="";
  if(!state.scopedKeywordReference)await chrome.storage.local.remove("keywordSearchSeed");
  state.scopedKeywordReference=null;
  $("#dualAiKeywords").value="";
  $("#keywordImageFile").value="";
  $("#keywordReferenceDetails").hidden = true;
  $("#keywordReferenceImage").removeAttribute("src");
  $("#keywordReferenceImage").hidden=true;
  $("#keywordAddImage").classList.remove("has-image");
  $("#keywordAddImage").setAttribute("aria-label","上传参考图片");
  updateDualPreview();
}

async function recognizeKeywordReference() {
  const version=state.keywordRecognitionVersion;
  const { keywordSearchSeed } = state.scopedKeywordReference?{keywordSearchSeed:state.scopedKeywordReference}:await chrome.storage.local.get("keywordSearchSeed");
  const source = keywordSearchSeed?.previewUrl || "";
  if(version!==state.keywordRecognitionVersion||source!==state.keywordReferenceSource)return;
  if (!source.startsWith("data:image/")) {
    return setStatus("参考图不是本地图片副本，无法安全进行本地识别；请从“发送当前图到关键词二搜”进入后再试");
  }
  const found=await recognizeImage(source, $("#recognizeKeywordReference"));
  if(!found||version!==state.keywordRecognitionVersion)return;
  const value=[found.zh,found.en].filter(Boolean).join(" ");
  if(value){
    $("#dualAiKeywords").value=value;
    clearGuidePlan();
    updateDualPreview();
    setStatus("已提取图片特征关键词；请检查 AI 词，并与人工关键词共同约束搜索");
  }
}

async function loadKeywordImageFile(event){
  const file=event.target.files?.[0];if(!file)return;
  const version=++state.keywordRecognitionVersion;
  if(!/^image\/(?:png|jpeg|webp|gif)$/.test(file.type)||file.size>10*1024*1024||!file.size){
    setStatus("请选择不超过 10 MB 的 PNG / JPG / WebP / GIF 图片");
    event.target.value="";return;
  }
  try{
    const value=await new Promise((resolve,reject)=>{
      const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error("读取图片失败"));reader.readAsDataURL(file);
    });
    if(version!==state.keywordRecognitionVersion)return;
    const probe=new Image();probe.src=value;await probe.decode();
    if(version!==state.keywordRecognitionVersion)return;
    await chrome.storage.local.set({keywordSearchSeed:{previewUrl:value,sourceEngine:"关键词页本地上传",suggestedKeyword:"",createdAt:Date.now()}});
    if(version!==state.keywordRecognitionVersion)return;
    $("#dualAiKeywords").value="";
    await loadKeywordReference();
    setStatus("参考图已载入；点击 AI 生成关键词，再填写人工关键词");
  }catch(error){setStatus("读取参考图失败："+String(error.message||error));}
  finally{event.target.value="";}
}
function updateDualPreview(){
  const hasImage=Boolean(state.keywordReferenceSource);
  const ai=$("#dualAiKeywords").value.trim(),manual=$("#keyword").value.trim();
  const status=$("#dualPreview");
  if(!hasImage){
    status.textContent=ai?"AI 词 + 人工词将作为普通关键词组合搜索；没有上传参考图。":"未上传图片：按原有关键词搜索方式运行。";
    return;
  }
  try{
    const plan=JingSouDualSearch.planBatch({manual,ai,hasImage:true,requireBoth:$("#dualRequireBoth").checked});
    status.textContent="组合搜索词："+plan.queries[0]+"（图片特征转文字约束；非第三方原生图文相似度搜索）";
  }catch(error){status.textContent="待补充："+error.message;}
}

async function sendUploadToKeywordSearch() {
  if (!state.dataUrl) return setStatus("请先上传、粘贴或截图一张图片");
  await chrome.storage.local.set({ keywordSearchSeed: { previewUrl: state.dataUrl, sourceEngine: "当前上传图片", suggestedKeyword: "", createdAt: Date.now() } });
  await loadKeywordReference();
  switchTab("keyword");
  setStatus("当前上传图片已发送到关键词页，可填写关键词后开始二次搜索");
}

function toggleSettingGroup(button) {
  const group = button.closest(".setting-group");
  const collapsed = group.classList.toggle("collapsed");
  button.textContent = collapsed ? "▸" : "▾";
  button.setAttribute("aria-expanded", String(!collapsed));
}

function toggleSettingChildren(master) {
  master.closest(".setting-group").querySelectorAll(".setting-items input").forEach((input) => {
    if (input.checked === master.checked) return;
    input.checked = master.checked;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

function syncGroupMasters() {
  $$(".setting-group").forEach((group) => {
    const master = group.querySelector(".group-master");
    const children = [...group.querySelectorAll(".setting-items input")];
    const checked = children.filter((input) => input.checked).length;
    master.checked = checked === children.length;
    master.indeterminate = checked > 0 && checked < children.length;
  });
}

function applyFeatureSettings() {
  const reverseEnabled = $("#quickSearchByImage").checked;
  const extractEnabled = $("#quickExtract").checked;
  const reverseTab = $('.tab[data-tab="reverse"]');
  reverseTab.disabled = !reverseEnabled;
  ["extractImages", "gatherAllPages", "collectSearchResults"].forEach((id) => { $("#" + id).disabled = !extractEnabled; });
  if (!reverseEnabled && state.tab === "reverse") switchTab("keyword");
}

function switchView(view) {
  state.view = view;
  document.body.classList.toggle("workspace-active",view==="work"&&["resource","lab"].includes(state.tab));
  $$(".top-tab").forEach((button) => button.classList.toggle("active", button.dataset.view === view));
  $$(".view").forEach((panel) => panel.classList.remove("active"));
  $(`#${view}View`).classList.add("active");
  if (view === "history") refreshHistory();
}

function switchTab(tab) {
  // Legacy ?tab=design deep links are mapped to the merged keyword workspace.
  if(tab==="design"){tab="keyword";state.keywordSiteCategory="all";}
  if(!["reverse","keyword","resource","lab"].includes(tab))return;
  if(state.tab==="lab"&&tab!=="lab"){candidateEpoch++;candidateReady=null;}
  state.tab = tab;
  $$(".tab").forEach(button=>{const active=button.dataset.tab===tab;button.classList.toggle("active",active);button.setAttribute("aria-pressed",String(active));});
  $$(".panel").forEach(panel=>panel.classList.remove("active"));
  $(`#${tab}Panel`).classList.add("active");
  const workspace=tab==="resource"||tab==="lab";
  $("#searchControls").hidden=workspace;
  document.body.classList.toggle("workspace-active",workspace&&state.view==="work");
  if(workspace){closeSearchGuide();const nav=$(`#${tab}Panel .workspace-subnav`);const button=nav.querySelector("button.active")||nav.querySelector("button");showWorkspaceFrame(button);return;}
  state.keywordSiteCategory="all";
  renderEngines();
  $("#keywordGuideLauncher").hidden=tab!=="keyword";
  if(tab!=="keyword")closeSearchGuide();
}
function syncKeywordSiteCategoryControls(){
  $$("[data-site-category]").forEach(button=>{
    const active=button.dataset.siteCategory===state.keywordSiteCategory;
    button.classList.toggle("active",active);
    button.setAttribute("aria-pressed",String(active));
  });
}
function setKeywordSiteCategory(category){
  if(!["all","keyword","design"].includes(category))return;
  state.keywordSiteCategory="all";syncKeywordSiteCategoryControls();
  if(state.tab==="keyword"){clearGuidePlan();renderEngines();}
}
function keywordSearchCatalog(){
  return jingsouVisibleEngines(ENGINE_CATALOG.concat(state.customEngines),state.hiddenEngineKeys).filter(engine=>
    popupResourceCategory(engine)==="keyword");
}
function engineListForCurrentTab(){
  if(state.tab==="reverse"){
    const reverseEngines=jingsouVisibleEngines(ENGINE_CATALOG.concat(state.customEngines),state.hiddenEngineKeys)
      .filter(engine=>popupResourceCategory(engine)==="reverse");
    const byId=new Map(reverseEngines.map(engine=>[engine.id,engine]));
    return JingSouReverseBrand.flatten(reverseEngines,state.reverseEngineOrder,state.reverseBrandOrder)
      .map(id=>byId.get(id)).filter(Boolean);
  }
  const keywordEngines=keywordSearchCatalog();
  return JingSouReverseBrand.arrangeKeywordEngines(keywordEngines,state.reverseBrandOrder,state.reverseEngineOrder);
}
function popupManagedGroups(engines,declared,assignments,catalog){
 const groups=new Map();
 if(state.tab==="reverse"){
  const model=globalThis.JingSouReverseBrand;
  // engineListForCurrentTab() has already applied configured brand and regional
  // order. Keep that order while exposing only the two user-facing categories.
  const external=engines.filter(engine=>!!model.brandOf(engine));
  const other=engines.filter(engine=>!model.brandOf(engine));
  if(external.length)groups.set("外网搜索",external);
  if(other.length)groups.set("其他图像引擎",other);
  return groups;
 }
 const groupOrder=JingSouKeywordGroupOrder.normalize(declared,[...(Array.isArray(catalog)?catalog:[]),...(Array.isArray(state.customEngines)?state.customEngines:[])],assignments);
 for(const name of groupOrder)groups.set(name,[]);
 for(const engine of engines){
  const name=jingsouManagedSiteGroup(engine,assignments,catalog)||"内置网站 / 未分组";
  if(!groups.has(name))groups.set(name,[]);
  groups.get(name).push(engine);
 }
 return groups;
}
let cancelPopupEngineBox=null;
function renderEngines() {
  if(!["reverse","keyword"].includes(state.tab))return;
  cancelPopupEngineBox?.();
  
  const engines=engineListForCurrentTab();
  const enabled = state.tab==="reverse"
    ?new Set(state.enabled.reverse||[])
    :new Set(state.enabled.keyword||[]);
  const engineHost=$("#engineList");
  engineHost.replaceChildren();
  const groupPick=$("#popupEngineGroup"),prev=state.engineGroup;
  const allGroups=popupManagedGroups(engines,state.keywordGroups,state.keywordBuiltinGroups,ENGINE_CATALOG);
  const groupNames=new Set(allGroups.keys());
  groupPick.replaceChildren();
  const allOpt=document.createElement("option");allOpt.value="";allOpt.textContent="全部分组";groupPick.append(allOpt);
  for(const name of groupNames){
    const option=document.createElement("option");option.value=name;
    option.textContent=name;groupPick.append(option);
  }
  state.engineGroup=groupNames.has(prev)?prev:"";
  groupPick.value=state.engineGroup;
  const groups=new Map([...allGroups].filter(([name,items])=>
    state.engineGroup?name===state.engineGroup:items.length>0));
  function makeEngine(engine){
    const label = document.createElement("label");
    label.className = "engine";
    const regionMatch=engine.id.match(/^(?:google-lens|yandex)-([a-z]{2})$/i);
    const region=regionMatch?regionMatch[1].toUpperCase():"";
    label.title = engine.name+" · "+engine.id+" · Shift 连续选择";
    label.setAttribute("aria-label",`${engine.name}${region?`（${region}）`:""}`);
    label.dataset.engineId=engine.id;
    const input = document.createElement("input");
    input.type = "checkbox"; input.value = engine.id; input.checked = enabled.has(engine.id);
    const icon = jingsouEngineIcon(engine);
    let visual;
    if (icon) { visual = document.createElement("img"); visual.src = icon; visual.alt = engine.name; visual.addEventListener("error", () => { const fallback = document.createElement("span"); fallback.className = "engine-fallback"; fallback.style.background = /^#[0-9a-f]{6}$/i.test(engine.color || "") ? engine.color : "#64748b"; fallback.textContent = engine.name.slice(0, 1); visual.replaceWith(fallback); }); }
    else { visual = document.createElement("span"); visual.className = "engine-fallback"; visual.style.background = /^#[0-9a-f]{6}$/i.test(engine.color || "") ? engine.color : "#64748b"; visual.textContent = engine.name.slice(0, 1); }
    label.append(input, visual);
    if(region){const badge=document.createElement("small");badge.className="engine-region-badge";badge.textContent=region;badge.setAttribute("aria-hidden","true");label.append(badge);}
    label.addEventListener("click",event=>{
      if(event.shiftKey&&state.engineRangeAnchor){
        event.preventDefault();
        const ids=$$("#engineList .engine").filter(node=>node.closest("details")?.open!==false).map(node=>node.dataset.engineId);
        const range=JingSouKeywordEngineSelection.range(ids,state.engineRangeAnchor,engine.id);
        const chosen=new Set($$("#engineList input:checked").map(node=>node.value));
        for(const id of range)chosen.add(id);
        // Apply after the label's native checkbox activation has settled.
        setTimeout(()=>{
          for(const box of $$("#engineList input"))box.checked=chosen.has(box.value);
          clearGuidePlan();void saveSelection();
        },0);
      }else state.engineRangeAnchor=engine.id;
    });
    input.addEventListener("change",()=>{clearGuidePlan();void saveSelection();});
    return label;
  }
  // Folder controls change the actual checked engines; never launch an unrelated group.
  for(const [group,items] of groups){
    const details=document.createElement("details");
    details.className="engine-folder";
    details.open=!!state.engineGroup||groups.size<=3||group==="内置网站 / 未分组";
    const summary=document.createElement("summary");
    summary.textContent=group+"（"+items.length+"）";
    const actions=document.createElement("div");actions.className="engine-folder-actions";
    const select=document.createElement("button");select.type="button";select.className="secondary";
    select.textContent="仅选本组";select.disabled=!items.length;
    select.addEventListener("click",async()=>{await selectEngineGroup(items);setStatus("已选「"+group+"」"+items.length+" 个网站");});
    const search=document.createElement("button");search.type="button";search.className="secondary";
    search.textContent="搜索本组";search.disabled=!items.length;
    search.addEventListener("click",()=>{clearGuidePlan();void runSearch(items.map(engine=>engine.id));});
    actions.append(select,search);
    const grid=document.createElement("div");grid.className="engine-folder-items";
    grid.append(...items.map(makeEngine));
    if(!items.length){const empty=document.createElement("small");empty.textContent="本组没有当前搜索模式可用的网站";grid.append(empty);}
    details.append(summary,actions,grid);engineHost.append(details);
  }
  renderPendingPopupCandidates(engineHost);
  updatePopupEngineCount();
}


function updatePopupEngineCount(){
 const shown=$("#engineList input"),count=shown.filter(i=>i.checked).length;
 const formalRows=jingsouVisibleEngines(ENGINE_CATALOG.concat(state.customEngines),state.hiddenEngineKeys);
 const category=state.tab==="reverse"?"reverse":"keyword";
 const total=formalRows.filter(e=>popupResourceCategory(e)===category&&(state.enabled[category]||[]).includes(e.id)).length;
 const catalogCounts=ENGINE_CATALOG.reduce((out,e)=>{const key=popupResourceCategory(e);if(key)out[key]=(out[key]||0)+1;return out;},{reverse:0,keyword:0});
 const pendingCounts={reverse:popupPendingCandidates("reverse").length,keyword:popupPendingCandidates("keyword").length};
 const formal=Number(globalThis.JingSouEngineRegistry?.summary?.formal)||ENGINE_CATALOG.length;
 const scope=(category==="reverse"?"以图搜图 ":"关键词搜索 ")+(catalogCounts[category]||0)+" 个";
 const pendingLabel="待审核候选 "+pendingCounts[category]+" 个（与正式资源隔离）";
 $("#popupEngineSelectionStatus").textContent=scope+" · 正式目录总计 "+formal+" 个 · "+pendingLabel+" · 当前已选 "+count+"/"+shown.length+" · 本类已启用 "+total+" 个";
 $("#searchButton").textContent="开始搜索（"+currentSearchEngines().length+" 站）";
 $("#toggleAll").textContent=shown.length&&count===shown.length?"取消全选":"全选";
}
async function changeVisibleEngineSelection(mode){
 for(const input of $$("#engineList input[type=checkbox]")){
  if(mode==="select")input.checked=true;
  if(mode==="invert")input.checked=!input.checked;
  if(mode==="clear")input.checked=false;
 }
 clearGuidePlan();await saveSelection();
}
function beginEngineBoxSelection(event){
 if(event.button!==0||(!event.altKey&&event.target.closest("label,input,button,select,summary")))return;
 if(event.altKey)event.preventDefault();
 cancelPopupEngineBox?.();
 const host=$("#engineList"),bounds=host.getBoundingClientRect(),x=event.clientX,y=event.clientY;
 const previous=new Set($$("#engineList input:checked").map(i=>i.value));
 const eligible=$$("#engineList .engine").filter(el=>el.closest("details")?.open!==false);
 const visibleIds=new Set(eligible.map(el=>el.dataset.engineId));
 const overlay=document.createElement("div");overlay.className="popup-engine-selection-rect";overlay.hidden=true;
 host.append(overlay);
 let moved=false;
 const move=ev=>{
  if(Math.hypot(ev.clientX-x,ev.clientY-y)<5)return;
  moved=true;overlay.hidden=false;
  const box={left:Math.min(x,ev.clientX),right:Math.max(x,ev.clientX),
    top:Math.min(y,ev.clientY),bottom:Math.max(y,ev.clientY)};
  const clip={left:Math.max(bounds.left,box.left),right:Math.min(bounds.right,box.right),
    top:Math.max(bounds.top,box.top),bottom:Math.min(bounds.bottom,box.bottom)};
  Object.assign(overlay.style,{left:clip.left-bounds.left+host.scrollLeft+"px",
    top:clip.top-bounds.top+host.scrollTop+"px",
    width:Math.max(0,clip.right-clip.left)+"px",height:Math.max(0,clip.bottom-clip.top)+"px"});
  const entries=eligible.map(el=>({id:el.dataset.engineId,rect:el.getBoundingClientRect()}));
  const ids=JingSouKeywordEngineSelection.boxIds(entries,clip);
  const base=event.ctrlKey||event.metaKey?previous:[...previous].filter(id=>!visibleIds.has(id));
  const next=JingSouKeywordEngineSelection.select(base,ids,"select");
  for(const input of $$("#engineList input"))input.checked=next.has(input.value);
 };
 const finish=ev=>{
  window.removeEventListener("pointermove",move);window.removeEventListener("pointerup",finish);
  window.removeEventListener("pointercancel",finish);overlay.remove();cancelPopupEngineBox=null;
  if(ev?.type==="pointercancel"){
    for(const input of $$("#engineList input"))input.checked=previous.has(input.value);
  }else if(moved){clearGuidePlan();void saveSelection();}
 };
 cancelPopupEngineBox=()=>finish({type:"pointercancel"});
 window.addEventListener("pointermove",move);window.addEventListener("pointerup",finish);
 window.addEventListener("pointercancel",finish);
}
// Search scope is the current category, not the currently displayed group.
function currentSearchEngines(explicitIds=null){
 const scope=engineListForCurrentTab();
 const enabled=new Set(Array.isArray(explicitIds)?explicitIds:state.tab==="reverse"?
  (state.enabled.reverse||[]):(state.enabled.keyword||[]));
 return scope.filter(engine=>enabled.has(engine.id));
}
async function selectEngineGroup(engines){
 const ids=new Set(engines.map(engine=>engine.id));
 const scope=engineListForCurrentTab().map(engine=>({id:engine.id,category:popupResourceCategory(engine)}));
 clearGuidePlan();
 await persistSelectionScope(scope,ids);
}
async function saveSelection() {
  const checked=new Set($$("#engineList input:checked").map(input=>input.value));
  const shown=new Set($$("#engineList input[type=checkbox]").map(x=>x.value));
  const scope=engineListForCurrentTab().filter(engine=>shown.has(engine.id))
    .map(engine=>({id:engine.id,category:popupResourceCategory(engine)}));
  await persistSelectionScope(scope,checked);
}
async function persistSelectionScope(scope,checked){
 const edits=scope.filter(e=>Boolean((state.enabled[e.category]||[]).includes(e.id))!==checked.has(e.id))
   .map(e=>({...e,enabled:checked.has(e.id)}));
 if(!edits.length)return;
 for(const e of edits){
  const ids=new Set(state.enabled[e.category]||[]);
  if(e.enabled)ids.add(e.id);else ids.delete(e.id);
  state.enabled[e.category]=[...ids];
 }
 try{
  await navigator.locks.request("jingsou-custom-engines",async()=>{
   const saved=await chrome.storage.local.get(["enabled","customEngines"]);
   const normalized=popupNormalizeResourceSettings({enabled:saved.enabled||structuredClone(DEFAULT_ENABLED),customEngines:Array.isArray(saved.customEngines)?saved.customEngines:[]});
   const live=new Map([...ENGINE_CATALOG,...normalized.customEngines].map(e=>[e.id,popupResourceCategory(e)]));
   const next=structuredClone(normalized.enabled||DEFAULT_ENABLED);
   for(const e of edits){
    if(live.get(e.id)!==e.category)continue;
    const ids=new Set(next[e.category]||[]);
    if(e.enabled)ids.add(e.id);else ids.delete(e.id);
    next[e.category]=[...ids];
   }
   const patch={enabled:next};
   if(JSON.stringify(saved.customEngines||[])!==JSON.stringify(normalized.customEngines))patch.customEngines=normalized.customEngines;
   await chrome.storage.local.set(patch);
   state.enabled=next;state.customEngines=normalized.customEngines;
  });
  renderEngines();updatePopupEngineCount();
 }catch(error){
  const saved=await chrome.storage.local.get("enabled").catch(()=>({}));
  state.enabled=saved.enabled||structuredClone(DEFAULT_ENABLED);
  renderEngines();setStatus("保存网站勾选失败："+String(error.message||error));
 }
}

async function toggleAll(){
 const boxes=$$("#engineList input");
 await changeVisibleEngineSelection(boxes.length&&boxes.every(box=>box.checked)?"clear":"select");
}

async function prepareLocalUpload(dataUrl){
  // A popup can preview local bytes independently of a waking service worker.
  // Same signature/size/encoding contract used by the worker for gallery uploads.
  return JingSouSelectedImageUpload.prepareInline(dataUrl,{toDataUrl:blob=>new Promise((resolve,reject)=>{
    const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error("SELECTED_IMAGE_ENCODING_FAILED"));reader.readAsDataURL(blob);
  })});
}
async function loadFile(file){return loadFiles([file]);}
async function loadFiles(fileList){
  if($("#searchButton").disabled)return setStatus("当前搜索正在提交，请在结束后选择新图片");
  const files=[...(fileList||[])].filter(Boolean);
  if(!files.length)return setStatus("请选择图片文件");
  if(files.length>30)return setStatus("一次最多30张图片，请分批选择");
  if(files.some(file=>!file.size||file.size>40*1024*1024))
    return setStatus("请选择非空、单张不超过 40 MiB 的图片文件（按文件实际签名校验）");
  const revision=++state.imageInputRevision;state.loadingImage=true;
  setStatus("正在检查图片并生成搜索副本…");
  try{
    const items=[];
    for(const file of files){
      const dataUrl=await new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(reader.result);
        reader.onerror=()=>reject(Error("SELECTED_IMAGE_READ_FAILED: 图片文件读取失败"));
        reader.readAsDataURL(file);
      });
      if(revision!==state.imageInputRevision)return;
      let prepared;
      try{prepared=await prepareLocalUpload(dataUrl);}catch(error){throw Error((file.name||"图片")+"："+String(error?.message||error));}
      if(revision!==state.imageInputRevision)return;
      const originalDataUrl=prepared.sourceMime?dataUrl.replace(/^data:[^,]*;base64,/i,"data:"+prepared.sourceMime+";base64,"):dataUrl;
      items.push({dataUrl:prepared.dataUrl,originalDataUrl,fileName:file.name,angle:0});
    }
    if(revision!==state.imageInputRevision)return;
    state.batchFiles=items;state.batchRotationIndex=0;$("#imageUrl").value="";
    $("#batchRotationIndex").replaceChildren(...items.map((item,i)=>new Option(`${i+1}. ${item.fileName}`,String(i))));
    $("#batchRotationChoice").hidden=items.length<2;
    state.loadingImage=false;setPreview(items[0].dataUrl,items[0].fileName,{originalDataUrl:items[0].originalDataUrl,angle:0,keepBatch:true});
    setStatus(items.length>1?`已准备 ${items.length} 张图片上传副本，将按顺序搜索`:"图片已准备好（原始文件未修改）");
  }catch(error){
    if(revision===state.imageInputRevision)setStatus("图片预处理失败："+String(error?.message||error));
  }finally{if(revision===state.imageInputRevision)state.loadingImage=false;}
}

function selectRotationBatch(index){
  if(state.loadingImage||state.rotating||$("#searchButton").disabled){$("#batchRotationIndex").value=state.batchRotationIndex||0;return;}
  const item=state.batchFiles[index];if(!item)return;
  state.batchRotationIndex=index;setPreview(item.dataUrl,item.fileName,{originalDataUrl:item.originalDataUrl,angle:item.angle,rotationInfo:item.rotationInfo,keepBatch:true});
}
async function rotatePopup(angle){
  if(!state.rotationSource||state.loadingImage||state.rotating||$("#searchButton").disabled)return;

  const source=state.rotationSource,revision=state.imageInputRevision;state.rotating=true;
  try{const result=await JingSouImageRotation.rotate(source,angle);if(state.rotationSource!==source||state.imageInputRevision!==revision)return;
    const prepared=await prepareLocalUpload(result.dataUrl);if(state.rotationSource!==source||state.imageInputRevision!==revision)return;
    state.rotationAngle=result.angle;state.rotationInfo=rotationMetrics(result);state.dataUrl=prepared.dataUrl;
    if(state.batchFiles[state.batchRotationIndex||0])Object.assign(state.batchFiles[state.batchRotationIndex||0],{dataUrl:prepared.dataUrl,angle:result.angle,rotationInfo:state.rotationInfo});
    $("#preview").src=state.dataUrl;$("#popupAngle").value=result.angle;$("#imageUrl").value="";
    state.previewPersist=chrome.storage.local.set({lastUploadedImage:{dataUrl:state.dataUrl,originalDataUrl:source,angle:result.angle,rotationInfo:state.rotationInfo,fileName:state.fileName,createdAt:Date.now()}}).catch(()=>{});
    setStatus(`旋转 ${result.angle}° · ${result.width}×${result.height}${prepared.normalized?"（已按上传大小限制生成副本）":""}，点击搜索提交`);
  }catch(e){if(state.imageInputRevision===revision)setStatus(e.message);}finally{state.rotating=false;}
}
function rotationMetrics(r){return {rotationAngle:r.angle,originalWidth:r.originalWidth,originalHeight:r.originalHeight,rotatedWidth:r.width,rotatedHeight:r.height};}
function setPreview(dataUrl, fileName = "image.png",opts={}) {
  ++state.imageInputRevision;state.loadingImage=false;
  if(!opts.keepBatch){state.batchFiles=[];state.batchRotationIndex=0;$("#batchRotationChoice").hidden=true;}
  state.rotationSource=opts.originalDataUrl||dataUrl;state.rotationAngle=JingSouImageRotation.normalize(opts.angle||0);state.rotationInfo=opts.rotationInfo||null;
  $("#popupAngle").value=state.rotationAngle;$("#popupRotation").hidden=false;
  state.dataUrl = dataUrl;
  state.fileName = fileName;
  state.previewPersist = chrome.storage.local.set({ lastUploadedImage: { dataUrl, fileName, originalDataUrl:state.rotationSource,angle:state.rotationAngle,rotationInfo:state.rotationInfo,createdAt: Date.now() } })
    .catch((error) => { console.warn("无法持久保存当前搜索图片", error); setStatus("图片当前可用，但恢复记录保存失败"); });
  $("#preview").src = dataUrl;
  $("#preview").hidden = false;
  $("#dropHint").hidden = true;
  $("#localNotice").hidden = false;
  setStatus("图片已准备好");
}

function handlePaste(event) {
  const item = [...(event.clipboardData?.items || [])].find((entry) => entry.type.startsWith("image/"));
  if (item) loadFile(item.getAsFile());
}

async function pasteFromClipboard() {
  const button=$("#pasteImage");
  if(button.disabled||state.loadingImage||state.rotating||$("#searchButton").disabled)return;
  const revision=state.imageInputRevision;
  const current=()=>revision===state.imageInputRevision&&!state.loadingImage&&!state.rotating&&!$("#searchButton").disabled;
  if(typeof navigator.clipboard?.read!=="function"||typeof chrome.permissions?.request!=="function")return setStatus("当前浏览器不支持按钮读取剪贴板，请按 Ctrl+V 粘贴图片");
  button.disabled=true;
  try {
    // Request directly from the explicit click, before any asynchronous work.
    // Ctrl+V remains a separate, permission-free browser paste event.
    const granted=await chrome.permissions.request({permissions:["clipboardRead"]});
    if(!current())return;
    if(!granted)return setStatus("未授权读取剪贴板，请允许权限或按 Ctrl+V 粘贴图片");
    const items=await navigator.clipboard.read();
    if(!current())return;
    for(const item of items){
      const type=item.types.find(value=>value.startsWith("image/"));
      if(!type)continue;
      const blob=await item.getType(type);
      if(!current())return;
      return await loadFile(new File([blob],"clipboard.png",{type}));
    }
    setStatus("剪贴板中没有图片，请复制图片而不是图片网址");
  } catch {
    if(current())setStatus("剪贴板读取失败；请重新打开插件点击粘贴，或按 Ctrl+V");
  } finally {button.disabled=false;}
}

async function captureVisible() {
  if($("#searchButton").disabled)return;
  const revision=++state.imageInputRevision;
  state.loadingImage=true;
  const current=()=>revision===state.imageInputRevision;
  setStatus("正在截取当前页面…");
  try{
    const response=await chrome.runtime.sendMessage({type:"captureVisible"});
    if(!current())return;
    if(!response?.ok||!response.dataUrl)throw Error(response?.error||"截图失败");
    const prepared=await prepareLocalUpload(response.dataUrl);
    if(!current())return;
    setPreview(prepared.dataUrl,"screenshot.png",{originalDataUrl:response.dataUrl});
  }catch(error){if(current())setStatus(error.message||"截图失败");}
  finally{if(current())state.loadingImage=false;}
}

async function startAreaCapture() {
  setStatus("请在网页中拖动选择截图区域，按 Esc 取消");
  try {
    const response = await chrome.runtime.sendMessage({ type: "startAreaCapture" });
    if (!response?.ok) setStatus(response?.error || "无法启动框选截图");
    else window.close();
  } catch (error) {
    setStatus("无法启动框选截图：" + String(error?.message || error || "后台消息调用失败"));
  }
}

async function extractImages() {
  setStatus("正在分析当前网页图片…");
  try {
    const response = await chrome.runtime.sendMessage({ type: "extractPageImages" });
    if (!response?.ok) setStatus(response?.error || "网页图片提取失败：后台未返回成功回执");
    else setStatus(`已提取 ${response.count} 张图片`);
  } catch (error) {
    console.error("JingSou webpage image extraction failed", error);
    setStatus("网页图片提取失败：" + String(error?.message || error || "后台消息调用失败"));
  }
}

async function gatherAllPages() {
  setStatus("正在申请当前网站的分页访问权限…");
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url?.startsWith("http")) return setStatus("当前页面不支持分页抓取");
  const origin = `${new URL(tab.url).origin}/*`;
  const granted = await chrome.permissions.request({ origins: [origin] });
  if (!granted) return setStatus("未获得当前网站权限，已取消抓取");
  setStatus("正在识别分页并抓取图片，可关闭此窗口…");
  const response = await chrome.runtime.sendMessage({ type: "gatherAllPages", startUrl: tab.url, pageTitle: tab.title });
  setStatus(response.ok ? `已扫描 ${response.pages} 页，找到 ${response.count} 张图片` : response.error || "分页抓取失败");
}

async function collectSearchResults() {
  setStatus("正在滚动并分析各搜索结果页，请稍候…");
  const response = await chrome.runtime.sendMessage({ type: "collectSearchResults" });
  setStatus(response.ok ? `已从 ${response.tabs} 个结果页汇总 ${response.count} 张图片` : response.error || "没有可汇总的搜索结果");
}

// Search-guide second input: prepare only, never perform search on dialog open.
const guideFields=["guideKeywords","guideMode","guideExact","guideSite","guideFiletype","guideAfter","guideBefore",
  "guideTitle","guideIntext","guideInurl","guideAlternatives","guideExclude"];
function guideFingerprint(){
 return JSON.stringify([$("#keyword").value,$("#dualAiKeywords").value,state.keywordRecognitionVersion,Boolean(state.keywordReferenceSource),$("#dualRequireBoth").checked,currentSearchEngines().map(x=>x.id).sort()]);
}
function clearGuidePlan(){
 state.guidePlan=null;state.guideSignature="";
 $("#searchGuideApplied").textContent="";
}
function currentKeywordPlan(useAi=true){
 const manual=$("#keyword").value.trim(),ai=useAi?$("#dualAiKeywords").value.trim():"",hasImage=Boolean(state.keywordReferenceSource);
 if(hasImage||ai){const plan=JingSouDualSearch.planBatch({manual,ai,hasImage,requireBoth:$("#dualRequireBoth").checked});if(plan.batch)throw Error("搜索优化面板请逐条处理批量关键词");return plan.queries[0];}
 if(!manual)throw Error("请先输入关键词，或在优化面板里二次输入");
 return manual;
}
function bindSearchGuide(){
 $("#openSearchGuide").addEventListener("click",openSearchGuide);
 $("#guideClose").addEventListener("click",closeSearchGuide);
 $("#guideCancel").addEventListener("click",closeSearchGuide);
 $("#guideReset").addEventListener("click",()=>{
   for(const id of ["guideSite","guideAfter","guideBefore","guideTitle","guideIntext","guideInurl","guideAlternatives","guideExclude"])
     $("#"+id).value="";
   $("#guideSitePreset").value="";$("#guideFiletype").value="";$("#guideExact").checked=false;
   $("#guideMode").value="basic";refreshGuide();
 });
 $("#guideApply").addEventListener("click",applySearchGuide);
 $("#guideIntent").addEventListener("change",()=>{$("#guideIntentApply").disabled=!$("#guideIntent").value;});
 $("#guideIntentApply").addEventListener("click",()=>{
   const draft=JingSouStrategyV3.choose($("#guideKeywords").value,$("#guideIntent").value,guideOptions());
   if(draft!==null)$("#guideKeywords").value=draft;
   $("#guideIntent").value="";refreshGuide();
 });
 $("#guideTargetGroup").addEventListener("change",refreshGuide);
 $("#guideSitePreset").addEventListener("change",()=>{
   const site=$("#guideSitePreset").value;
   $("#guideSite").value=site;
   const targets=guideTargets();
   if(site&&targets.googleOnly)$("#guideMode").value="google";
   refreshGuide();
   if(site&&!targets.googleOnly)$("#guideStatus").textContent=
     "已选择限定域名，但当前搜索目标包含非 Google 网站。请先将目标分组切换为 Google 关键词网站，再启用 Google 高级检索；通用模式不会静默应用 site:。";
 });
 $("#guideSite").addEventListener("input",()=>{
   $("#guideSitePreset").value=[...$("#guideSitePreset").options].some(o=>o.value===$("#guideSite").value.trim())?$("#guideSite").value.trim():"";
 });
 $("#guideUseAi").addEventListener("change",()=>{try{$("#guideKeywords").value=currentKeywordPlan($("#guideUseAi").checked);}catch{$("#guideKeywords").value=$("#keyword").value.trim();}refreshGuide();});
 $("#guidePageIndex").addEventListener("change",refreshGuide);
 for(const id of guideFields){
   const input=$("#"+id);
   input.addEventListener(id==="guideMode"||id==="guideExact"?"change":"input",refreshGuide);
   if(id==="guideMode"||id==="guideFiletype")input.addEventListener("change",refreshGuide);
 }
 for(const id of ["keyword","dualAiKeywords","dualRequireBoth"]){
   $("#"+id).addEventListener(id==="dualRequireBoth"?"change":"input",clearGuidePlan);
 }
 $("#searchGuideOverlay").addEventListener("click",event=>{
   if(event.target===$("#searchGuideOverlay"))closeSearchGuide();
 });
 document.addEventListener("keydown",event=>{
   if(event.key==="Escape"&&!$("#searchGuideOverlay").hidden){
     event.preventDefault();closeSearchGuide();
   }
 });
}
function openSearchGuide(){
 if(state.tab!=="keyword")return;
 try{$("#guideKeywords").value=currentKeywordPlan($("#guideUseAi").checked);}
 catch{$("#guideKeywords").value=$("#keyword").value.trim();}
 populateGuideTargetGroups();
 $("#searchGuideOverlay").hidden=false;
 refreshGuide();
 $("#guideKeywords").focus();
}
function closeSearchGuide(){
 $("#searchGuideOverlay").hidden=true;
 $("#openSearchGuide").focus();
}
function guideTargetCatalog(){
 return engineListForCurrentTab().map(engine=>({...engine,groupPath:jingsouManagedSiteGroup(engine,state.keywordBuiltinGroups,ENGINE_CATALOG)}));
}
function populateGuideTargetGroups(){
 const selector=$("#guideTargetGroup"),previous=selector.value;
 selector.replaceChildren();
 const current=document.createElement("option");
 current.value="";current.textContent="当前勾选的网站";selector.append(current);
 for(const group of JingSouTargetPolicy.groups(guideTargetCatalog())){
   const option=document.createElement("option");option.value=group.name;
   option.textContent=group.name+" · "+group.count+" 站";selector.append(option);
 }
 selector.value=[...selector.options].some(x=>x.value===previous)?previous:"";
}
function guideTargets(){
 return JingSouTargetPolicy.resolve(guideTargetCatalog(),currentSearchEngines().map(x=>x.id),$("#guideTargetGroup").value);
}
function guideOptions(){
 const get=id=>$("#"+id).value.trim();
 return {keywords:get("guideKeywords"),mode:get("guideMode"),exact:$("#guideExact").checked,
   site:get("guideSite"),filetype:get("guideFiletype"),after:get("guideAfter"),before:get("guideBefore"),
   title:get("guideTitle"),intext:get("guideIntext"),inurl:get("guideInurl"),
   alternatives:get("guideAlternatives"),exclude:get("guideExclude")};
}
function refreshGuideIntents(){
 const select=$("#guideIntent"),previous=select.value;
 const suggestions=JingSouStrategyV3.suggestions($("#guideKeywords").value,guideOptions());
 select.replaceChildren();
 const none=document.createElement("option");none.value="";none.textContent="不改变原关键词";select.append(none);
 for(const item of suggestions){const option=document.createElement("option");option.value=item.id;option.textContent=item.label+" · "+item.query;select.append(option);}
 select.value=suggestions.some(x=>x.id===previous)?previous:"";
 $("#guideIntentApply").disabled=!select.value;
 $("#guideIntentStatus").textContent=suggestions.length?"本地景观建筑检索意图建议：手动采用，不会自动搜索。":"当前关键词不适用简单意图扩展，保留原查询。";
}
function refreshGuide(){
 const targets=guideTargets();
 const mode=$("#guideMode"),option=mode.querySelector('option[value="google"]');
 if(option)option.disabled=!targets.googleOnly;
 if(!targets.googleOnly&&mode.value==="google")mode.value="basic";
 $("#guideGoogleOptions").hidden=mode.value!=="google";
 refreshGuideIntents();
 $("#guideSitePreset").disabled=!targets.googleOnly;
 $("#guideTargetCapabilities").textContent=targets.count?
  "目标 "+targets.count+" 站 · Google 高级语法："+(targets.googleOnly?"可用":"不兼容")+
  " · 图片 AI 词："+($("#dualAiKeywords").value.trim()?"可选":"尚未生成")+
  " · 网页文字：搜索后可索引":"未找到关键词搜索网站；请选择其他分组";
 $("#guideStatus").textContent="页面正文需要搜索后主动授权读取；不能用关键词分冒充视觉评分";
 try{
   const result=JingSouSearchGuide.compile(guideOptions());
   $("#guideGenerated").value=result.query;
   $("#guideApply").disabled=!targets.count||(result.googleOnly&&!targets.googleOnly);
 }catch(error){
   $("#guideGenerated").value="";
   $("#guideApply").disabled=true;
   $("#guideStatus").textContent=error.message;
 }
}
async function applySearchGuide(){
 if(state.tab!=="keyword")return;
 const targets=guideTargets();
 let result;
 try{result=JingSouSearchGuide.compile(guideOptions());}
 catch(error){$("#guideStatus").textContent=error.message;return;}
 if(!targets.count||result.googleOnly&&!targets.googleOnly){
   $("#guideStatus").textContent="所选网站不支持当前搜索策略，请更换分组或切换通用模式";return;
 }
 if($("#guideTargetGroup").value){
   await selectEngineGroup(engineListForCurrentTab().filter(engine=>targets.ids.includes(engine.id)));
 }
 state.guidePlan={...result,selectedTargets:targets.ids,
   postSearchIndex:$("#guidePageIndex").checked,useAi:$("#guideUseAi").checked};
 state.guideSignature=guideFingerprint();
 $("#searchGuideApplied").textContent="已选 "+targets.count+" 站 · "+result.query.slice(0,80);
 closeSearchGuide();
 setStatus("优化已应用，返回主面板点击开始搜索");
}

async function runSearch(explicitIds=null) {
  const button = $("#searchButton");
  if (button.disabled)return;
  if(state.rotating||state.loadingImage)return setStatus("图片仍在准备，请在预览完成后搜索");
  button.disabled = true;
  try {
    await submitSearch(Array.isArray(explicitIds)?explicitIds:null);
  }
  catch (error) { setStatus(error.message || "搜索失败"); }
  finally { button.disabled = false; }
}

async function submitSearch(explicitIds=null) {
  if(!["reverse","keyword"].includes(state.tab))return;
  let engines=currentSearchEngines(explicitIds);
  if (!engines.length) return setStatus("请至少选择一个搜索网站");
  // A popup may stay open while preparation or settings reads are pending.
  // Never switch the submitted mode, query, reference or target set mid-action.
  const submissionFingerprint=()=>JSON.stringify([state.tab,state.imageInputRevision,state.keywordRecognitionVersion,
    state.keywordReferenceSource,state.keywordSiteCategory,state.guideSignature,state.guidePlan,
    $("#imageUrl").value,$("#keyword").value,$("#dualAiKeywords").value,$("#dualRequireBoth").checked,
    currentSearchEngines(explicitIds)]);
  const expectedSubmission=submissionFingerprint();
  const assertSubmission=()=>{if(submissionFingerprint()!==expectedSubmission)throw Error("搜索条件已变化，请重新点击搜索");};
  let value = "";
  let customIds = [];
  let uploadValue,keywordBatch=null;

  if (state.tab === "reverse") {
    const url = $("#imageUrl").value.trim();
    if (!url && !state.dataUrl) return setStatus("请提供图片或图片网址");
    if (url && engines.some(engine => engine.mode === "assist")) {
      const remote = new URL(url);
      if (!/^https?:$/.test(remote.protocol) || remote.username || remote.password)
        return setStatus("请输入有效的图片网址");
      const granted=await chrome.permissions.request({origins:[remote.origin + "/*"]});
      assertSubmission();
      if (!granted)return setStatus("未授权读取图片来源");
      setStatus("正在读取图片文件…");
      const prepared = await chrome.runtime.sendMessage({type:"prepareSelectedImageForUpload",url});
      assertSubmission();
      if (!prepared?.ok || !prepared.dataUrl) return setStatus(prepared?.error || "无法读取图片文件");
      if(prepared.normalized)setStatus("已生成较小的识图上传副本（原始图片未修改）");
      uploadValue = prepared.dataUrl;
    }
    const custom = engines.filter(isCustomReverseEngine);
    if (custom.length) {
      if (!url && state.batchFiles.length > 1) return setStatus("自定义网站支持单图，请只选择一张图片");
      customIds = custom.map(engine => engine.id);
      engines = engines.filter(engine => !isCustomReverseEngine(engine));
      if (!engines.length&&!custom.some(e=>e.uploadFlow)) {
        setStatus("正在打开自定义搜图网站…");
        const response = await chrome.runtime.sendMessage({
          type: "openCustomReverseSearches", engineIds: customIds, value: uploadValue || url || state.dataUrl, sourceUrl:url
        });
        return setStatus(customReverseSummary(response));
      }
    }
    if (url) value = url;
    else {
      if (state.batchFiles.length > 1) {
        engines = engines.map((engine) => localUploadEngine(engine));
        setStatus(`正在创建 ${state.batchFiles.length} 张图片的批量任务…`);
        const response = await chrome.runtime.sendMessage({ type: "batchSearch", engines, items: state.batchFiles.map(({dataUrl,fileName,rotationInfo})=>({dataUrl,fileName,rotationInfo})), groupTitle: "批量以图搜图" });
        setStatus(response.ok ? "批量任务已启动，可在任务页查看进度" : response.error || "批量任务启动失败");
        return;
      }
      const preparedLocal=await prepareLocalUpload(state.dataUrl);
       assertSubmission();
       if(preparedLocal.dataUrl!==state.dataUrl){state.dataUrl=preparedLocal.dataUrl;$("#preview").src=state.dataUrl;}
       await copyImageToClipboard(preparedLocal.dataUrl);
       assertSubmission();
       value = preparedLocal.dataUrl;
      engines = engines.map((engine) => localUploadEngine(engine));
    }
  } else {
    value = $("#keyword").value.trim();
    if(state.tab==="keyword"&&state.guidePlan){
      if(state.guideSignature!==guideFingerprint()){
        clearGuidePlan();return setStatus("关键词、图片或网站已变化，请重新应用搜索优化");
      }
      if(state.guidePlan.selectedTargets?.length!==engines.length||
         engines.some(engine=>!state.guidePlan.selectedTargets.includes(engine.id))){
        clearGuidePlan();return setStatus("搜索目标已变化，请重新应用搜索优化");
      }
      if(state.guidePlan.googleOnly&&engines.some(engine=>!JingSouSearchGuide.isGoogleSearchEngine(engine)))
        return setStatus("包含不支持 Google 高级语法的网站");
      value=state.guidePlan.query;
    }else if(state.tab==="keyword"){
      const hasImage=Boolean(state.keywordReferenceSource),ai=$("#dualAiKeywords").value.trim();
      if(hasImage||ai){
        try{keywordBatch=JingSouDualSearch.planBatch({manual:value,ai,hasImage,requireBoth:$("#dualRequireBoth").checked});value=keywordBatch.queries[0];}
        catch(error){return setStatus(error.message);}
      }
    }
    if(!value)return setStatus("请填写关键词，或在优化面板中二次输入");
    if (state.tab === "keyword" && !state.guidePlan) {
      const keywords = keywordBatch?.queries||JingSouDualSearch.splitManual(value);
      if (keywords.length > 1) {
        setStatus(`正在创建 ${keywords.length} 个关键词的批量任务…`);
        const response = await chrome.runtime.sendMessage({ type: "batchKeywordSearch", engines, keywords, groupTitle: "批量关键词找图" });
        setStatus(response.ok ? "关键词批量任务已启动，可在任务页查看进度" : response.error || "批量任务启动失败");
        return;
      }
    }
  }

  if (state.tab === "reverse" && state.previewPersist) await state.previewPersist;
  const groupTitle = state.tab === "reverse" ? "以图搜图" : (state.keywordReferenceSource ? "关键词搜索 · 上传参考图片" : "关键词搜索");
  const searchSettings = await chrome.storage.local.get(["openInBackground", "openAllEngines"]);
  assertSubmission();
  setStatus(`正在创建结果页，并在后台并发搜索 ${engines.length} 个网站…`);
  const textConstraints=state.tab==="keyword" && (state.guidePlan?state.guidePlan.postSearchIndex:Boolean(state.keywordReferenceSource)) ? {
    manual:state.guidePlan?.query||$("#keyword").value.trim(),
    ai:state.guidePlan?.useAi===false?"":$("#dualAiKeywords").value.trim()
  } : null;
  const response = await chrome.runtime.sendMessage({ type: "liveCollectSearches", engines, customIds, value, uploadValue, groupTitle, textConstraints, reuseSingle:state.tab==="reverse"&&engines.length===1&&!customIds.length, rotation:state.tab==="reverse"&&!$("#imageUrl").value.trim()&&state.rotationInfo?{...state.rotationInfo,originalDataUrl:state.rotationSource}:null, sourceImage: state.tab === "reverse" ? uploadValue || value : state.tab === "keyword" && state.keywordReferenceSource.startsWith("data:image/") ? state.keywordReferenceSource : "", keepTabs: searchSettings.openAllEngines === true, background: searchSettings.openInBackground !== false });
  const summary = response.ok ? `${response.reusedTask?"已在原图库重搜：":"已完成 "}${response.engines} 个网站，共采集 ${response.count} 张图片` : response.error || "搜索失败";
  setStatus(response.custom ? summary + "；" + customReverseSummary({ok: !response.custom.error, ...response.custom}) : summary);
  // Search history is saved immediately by the background worker, even if this popup closes.
}

function localUploadEngine(engine) {
  if (engine.mode !== "url") return engine;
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

async function refreshHistory() {
  const {searchHistory}=await chrome.storage.local.get("searchHistory");
  state.history=Array.isArray(searchHistory)?searchHistory:[];
  renderHistory();
}

function historyRecordId(record) {
  return String(record?.id || record?.taskId || "");
}
function historyDateIds(records, days, now = Date.now()) {
  const span = Number(days);
  if (![7,15,30].includes(span)) return new Set();
  const cutoff = now - span * 86400000;
  return new Set(records.filter(record => {
    const date=Number(record?.createdAt);
    return Number.isFinite(date) && date>=cutoff && date<=now;
  }).map(historyRecordId).filter(Boolean));
}
function historyFilteredRows(){
  const q=String($("#historySearch")?.value||"").trim().toLocaleLowerCase();
  const type=$("#historyType")?.value||"";
  return (Array.isArray(state.history)?state.history:[]).filter(record=>{
    if(type&&record.type!==type)return false;
    if(!q)return true;
    const value=[record.value,record.type,record.batch?"批量":"",...(Array.isArray(record.engines)?record.engines.flatMap(id=>[id,ENGINE_CATALOG.find(engine=>engine.id===id)?.name||""]):[])].join(" ").toLocaleLowerCase();
    const date=Number.isFinite(Number(record.createdAt))?new Date(record.createdAt).toLocaleString():"";
    return value.includes(q)||date.toLocaleLowerCase().includes(q);
  });
}
function updateHistoryControls() {
  const ids=new Set(state.history.map(historyRecordId).filter(Boolean));
  for(const id of historySelection) if(!ids.has(id)) historySelection.delete(id);
  const visible=historyFilteredRows(),visibleIds=new Set(visible.map(historyRecordId).filter(Boolean));
  const total=ids.size, selected=historySelection.size, selectedVisible=[...visibleIds].filter(id=>historySelection.has(id)).length;
  $("#historySelectedCount").textContent="已选 "+selected+" 条"+(selected>selectedVisible?" · 筛选外 "+(selected-selectedVisible)+" 条":"");
  $("#historyVisibleCount").textContent="显示 "+visible.length+" / "+total+" 条";
  $("#deleteSelectedHistory").disabled=selected===0;
  const all=$("#historySelectAll");
  all.checked=visibleIds.size>0&&selectedVisible===visibleIds.size;
  all.indeterminate=selectedVisible>0&&selectedVisible<visibleIds.size;
  if($("#historyInvert"))$("#historyInvert").disabled=!visibleIds.size;
  if($("#historyClearSelection"))$("#historyClearSelection").disabled=!selected;
  const matching=historyDateIds(state.history,$("#historyDateRange").value);
  const byDate=$("#deleteHistoryRange");
  byDate.disabled=matching.size===0;
  byDate.textContent=matching.size?"删除 "+matching.size+" 条":"删除所选日期";
  $("#clearHistory").disabled=total===0;
}
// Same stable-ID Shift range as gallery and resource workbench. A filtered
// out anchor starts a new range; hidden selections survive visible actions.
function historySelectionChange(selected,visible,anchor,id,checked,shift,logic=JingSouGallerySelection){
 const ids=[...new Set(visible.filter(Boolean))],next=new Set(selected);
 if(!id||!ids.includes(id))return {selected:next,anchorId:anchor};
 if(shift&&ids.includes(anchor))return logic.apply(next,ids,anchor,id,true);
 checked?next.add(id):next.delete(id);
 return {selected:next,anchorId:id};
}
function applyHistorySelectionAction(action){
 const visible=new Set(historyFilteredRows().map(historyRecordId).filter(Boolean));
 if(action==="clear")historySelection.clear();
 else if(action==="invert")for(const id of visible)historySelection.has(id)?historySelection.delete(id):historySelection.add(id);
 else return;
 historyRangeAnchor=null;renderHistory();
}
function toggleHistorySelectAll(event) {
  const visibleIds=new Set(historyFilteredRows().map(historyRecordId).filter(Boolean));
  for(const id of visibleIds){if(event.target.checked)historySelection.add(id);else historySelection.delete(id);}
  historyRangeAnchor=null;renderHistory();
}
async function deleteHistoryWhere(predicate,description) {
  const {searchHistory}=await chrome.storage.local.get("searchHistory");
  const records=Array.isArray(searchHistory)?searchHistory:[];
  const removing=records.filter(predicate);
  if(!removing.length){await refreshHistory();return;}
  if(!confirm("确定"+description+"？将删除 "+removing.length+" 条搜索历史，此操作不可撤销。"))return;
  try{
    const ids=[...new Set(removing.map(historyRecordId).filter(Boolean))];
    const result=await chrome.runtime.sendMessage({type:"removeSearchHistory",ids});
    if(!result?.ok)throw Error(result?.error||"搜索历史删除未确认");
    for(const id of ids)historySelection.delete(id);
    await refreshHistory();
    $("#historyActionStatus").textContent=`已删除 ${result.removed} 条搜索历史`;
  }catch(error){
    $("#historyActionStatus").textContent=error.message;
  }
}
async function deleteSelectedHistory() {
  if(!historySelection.size)return;
  const selected=new Set(historySelection);
  await deleteHistoryWhere(record=>selected.has(historyRecordId(record)),"删除选中的历史记录");
}
async function deleteHistoryByDate() {
  const days=Number($("#historyDateRange").value);
  if(![7,15,30].includes(days))return;
  const cutoff=Date.now()-days*86400000,now=Date.now();
  await deleteHistoryWhere(record=>{
    const stamp=Number(record.createdAt);
    return Number.isFinite(stamp)&&stamp>=cutoff&&stamp<=now;
  },"删除最近 "+days+" 天内的搜索历史");
}
function renderHistory() {
  const container=$("#historyList");
  const allRows=Array.isArray(state.history)?state.history:[];
  const rows=historyFilteredRows();
  if(!rows.length){
    container.replaceChildren();
    const empty=document.createElement("p");empty.className="history-empty";
    empty.textContent=allRows.length?"没有符合当前筛选条件的历史记录。":"暂无搜索历史。新的搜索任务启动时会自动记录。";
    container.append(empty);updateHistoryControls();return;
  }
  container.replaceChildren(...rows.map(record=>{
    const card=document.createElement("div");card.className="history-card";
    const id=historyRecordId(record);
    const checkbox=document.createElement("input");checkbox.type="checkbox";
    checkbox.className="history-pick";checkbox.checked=historySelection.has(id);
    checkbox.dataset.historyId=id;checkbox.disabled=!id;
    checkbox.setAttribute("aria-label","选择搜索历史 "+new Date(record.createdAt).toLocaleString());
    checkbox.title="单击勾选 · Shift 连续选择";
    let shift=false;
    checkbox.addEventListener("click",event=>{shift=Boolean(event.shiftKey);});
    checkbox.addEventListener("change",()=>{
      const range=shift;shift=false;
      const result=historySelectionChange(historySelection,historyFilteredRows().map(historyRecordId),historyRangeAnchor,id,checkbox.checked,range);
      historySelection.clear();for(const selectedId of result.selected)historySelection.add(selectedId);
      historyRangeAnchor=result.anchorId;
      // Update the currently rendered checkboxes without remounting the list
      // or losing keyboard focus on a Shift click.
      for(const pick of container.querySelectorAll("input.history-pick")){
        pick.checked=historySelection.has(pick.dataset.historyId);pick.closest(".history-card")?.classList.toggle("selected",pick.checked);
      }
      updateHistoryControls();
    });
    card.classList.toggle("selected",checkbox.checked);
    const image=document.createElement("img");
    image.src=record.thumbnail||"icons/icon128.png";
    image.loading="lazy";
    image.alt=record.type==="reverse"?"以图搜图历史预览":record.type==="keyword-image"?"关键词找图上传参考图片":"关键词搜索历史";
    const info=document.createElement("div");info.className="history-info";
    const stamp=document.createElement("div");stamp.textContent=new Date(record.createdAt).toLocaleString();
    const query=document.createElement("div");query.className="history-query";
    query.textContent=(record.batch?"批量 "+(record.itemCount||"")+" 项 · ":"")+
      (record.type==="keyword-image"?"关键词找图 · 上传参考图片 · ":"")+
      (record.value||(record.type==="reverse"?"图片搜索":"关键词搜索"));
    info.append(stamp,query);
    if(record.bookmarkSearch&&Array.isArray(record.bookmarkTargets)){
      const targets=document.createElement('div');targets.className='history-bookmark-targets';
      const labels={queued:'待执行',completed:'搜索已验证',opened:'仅打开 Google 定向结果页',failed:'搜索失败',stale:'计划失效'};
      targets.textContent='书签网站：'+record.bookmarkTargets.map(target=>(target.title||target.host)+'（'+target.host+'，'+(labels[target.status]||'未知')+'）').join('；');
      info.append(targets);
    }
    const icons=document.createElement("div");icons.className="history-engines";
    (Array.isArray(record.engines)?record.engines:[]).slice(0,10).forEach(engineId=>{
      const path=jingsouEngineIconPath(engineId);
      if(path){const icon=document.createElement("img");icon.src=path;icon.title=engineId;icons.append(icon);}
    });
    const remove=document.createElement("button");remove.className="history-delete";
    remove.type="button";remove.textContent="删除";remove.title="删除此条历史";
    remove.addEventListener("click",()=>deleteHistoryWhere(item=>historyRecordId(item)===id,"删除这条搜索历史"));
    card.append(checkbox,image,info,icons,remove);return card;
  }));
  updateHistoryControls();
}
async function clearHistory() {
  await deleteHistoryWhere(()=>true,"删除全部搜索历史");
}

async function configureQuickF4(event) {
  const field = event.target;
  field.disabled = true;
  try {
    await JingSouF4.setEnabled(field.checked);
  } catch (error) {
    setStatus(error.message);
  } finally {
    field.checked = await JingSouF4.enabled().catch(() => false);
    field.disabled = false;
  }
}

let localModel;
let recognitionStrategies = {}, recognitionRun=0;
async function recognizeImage(sourceDataUrl = state.dataUrl, triggerButton = $("#recognizeImage")) {
  if (typeof sourceDataUrl!=="string"||!sourceDataUrl.startsWith("data:image/")) return setStatus("请先上传、粘贴或截取一张本地图片");
  const button = triggerButton;
  if(button.disabled)return;
  const run=++recognitionRun,version=state.keywordRecognitionVersion;
  const isCurrent=()=>run===recognitionRun&&(button.id==="recognizeKeywordReference"?
    version===state.keywordRecognitionVersion&&sourceDataUrl===state.keywordReferenceSource:sourceDataUrl===state.dataUrl);
  recognitionStrategies={};
  $("#recognitionResult").hidden=true;
  button.disabled = true;
  button.textContent = localModel ? "正在本地识别…" : "首次加载本地模型…";
  setStatus("图片只在本机分析，不会上传到识别服务器");
  try {
    if (!localModel) localModel = await mobilenet.load({ version: 2, alpha: 0.5, modelUrl: chrome.runtime.getURL("models/mobilenet/model.json"), inputRange: [0, 1] });
    if(!isCurrent())return;
    const image = new Image();
    image.src = sourceDataUrl;
    await image.decode();
    if(!isCurrent())return;
    const predictions = await localModel.classify(image, 5);
    if(!isCurrent())return;
    const visual = analyzeVisual(image);
    const keywords = buildBilingualKeywords(predictions, visual);
    const ocr = await recognizeTextLocally(image);
    if(!isCurrent())return;
    const ocrWords = ocr.split(/\s+/).filter((word) => word.length > 1).slice(0, 8);
    recognitionStrategies = buildRecognitionStrategies(keywords, visual, ocrWords);
    $("#recognizedZh").value = keywords.zh.join("、");
    $("#recognizedEn").value = keywords.en.join(", ");
    $("#recognizedOcr").value = ocr;
    $("#recognitionResult").hidden = false;
    setStatus(ocr ? "主体、视觉特征与 OCR 识别完成" : "主体与视觉特征识别完成；当前浏览器未返回 OCR 文字");
    return {zh:keywords.zh.join("、"),en:keywords.en.join(", ")};
  } catch (error) {
    console.error(error);
    if(isCurrent())setStatus("本地识别失败，请重新加载扩展后再试");
  } finally {
    button.disabled = false;
    button.textContent = button.id === "recognizeKeywordReference" ? "AI 生成关键词" : "本地识别并生成中英文关键词";
  }
}

function analyzeVisual(image) {
  const canvas = document.createElement("canvas");
  canvas.width = 32; canvas.height = 32;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.drawImage(image, 0, 0, 32, 32);
  const pixels = context.getImageData(0, 0, 32, 32).data;
  let red = 0, green = 0, blue = 0, count = 0;
  for (let index = 0; index < pixels.length; index += 16) { if (pixels[index + 3] < 128) continue; red += pixels[index]; green += pixels[index + 1]; blue += pixels[index + 2]; count++; }
  if(!count){const ratio=image.naturalWidth/image.naturalHeight;return {color:"neutral",aspect:ratio>1.25?"landscape":ratio<0.8?"portrait":"square",lighting:"unknown"};}
  red /= count; green /= count; blue /= count;
  const max = Math.max(red, green, blue), min = Math.min(red, green, blue);
  let color = "neutral";
  if (max - min < 22) color = max > 205 ? "white" : max < 55 ? "black" : "gray";
  else if (red > green * 1.2 && red > blue * 1.2) color = green > blue * 1.25 ? "orange" : "red";
  else if (blue > red * 1.18 && blue > green * 1.08) color = "blue";
  else if (green > red * 1.12 && green > blue * 1.05) color = "green";
  else if (red > blue * 1.15 && green > blue * 1.1) color = "yellow";
  const ratio = image.naturalWidth / image.naturalHeight;
  const brightness = (red + green + blue) / 3;
  return { color, aspect: ratio > 1.25 ? "landscape" : ratio < 0.8 ? "portrait" : "square", lighting: brightness > 190 ? "bright" : brightness < 75 ? "dark" : "balanced" };
}

async function recognizeTextLocally(image) {
  if (!("TextDetector" in globalThis)) return "";
  let bitmap;
  try { const detector = new TextDetector(); bitmap = await createImageBitmap(image); const results = await detector.detect(bitmap); return results.map((item) => item.rawValue || "").filter(Boolean).join(" ").slice(0, 500); } catch { return ""; } finally { bitmap?.close(); }
}

function buildRecognitionStrategies(keywords, visual, ocrWords) {
  const subjectEn = keywords.en.slice(0, 3), subjectZh = keywords.zh.slice(0, 3);
  const lighting = visual.lighting === "bright" ? ["明亮", "bright lighting"] : visual.lighting === "dark" ? ["暗色", "dark mood"] : visual.lighting==="balanced"?["均衡明暗", "balanced brightness"]:[];
  return {
    exact: { zh: [...subjectZh, ...ocrWords], en: [...subjectEn, ...ocrWords] },
    style: { zh: [...subjectZh, COLOR_ZH[visual.color], lighting[0], "相似风格"], en: [...subjectEn, visual.color, lighting[1], "similar style"] },
    design: { zh: [...subjectZh, "设计参考", "高清素材", ASPECT_ZH[visual.aspect]], en: [...subjectEn, "design reference", "high resolution", `${visual.aspect} composition`] }
  };
}

function applyRecognitionStrategy(name) {
  const strategy = recognitionStrategies[name];
  if (!strategy) return;
  $("#recognizedZh").value = [...new Set(strategy.zh.filter(Boolean))].join("、");
  $("#recognizedEn").value = [...new Set(strategy.en.filter(Boolean))].join(", ");
}

function useRecognized(target) {
  const value = [$("#recognizedZh").value.trim(), $("#recognizedEn").value.trim()].filter(Boolean).join(" ");
  if(target==="design"){
    $("#keyword").value=value;
    clearGuidePlan();
    switchTab("keyword");
    setKeywordSiteCategory("all");
  }else{
    $("#dualAiKeywords").value=value;
    clearGuidePlan();updateDualPreview();
    switchTab("keyword");
  }
}

async function copyImageToClipboard(dataUrl) {
  try {
    const blob = await (await fetch(dataUrl)).blob();
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob.type === "image/png" ? blob : await toPng(blob) })]);
    setStatus("图片已复制，可在上传页直接粘贴");
  } catch { setStatus("已打开上传页，请手动选择原图片"); }
}

async function toPng(blob) {
  const bitmap = await createImageBitmap(blob);
  try {
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("无法建立图片转换画布");
    context.drawImage(bitmap, 0, 0);
    return await canvas.convertToBlob({ type: "image/png" });
  } finally {
    bitmap.close();
  }
}

function setStatus(message) { $("#status").textContent = message; }

function showWorkspaceFrame(button){
 const panel=button?.closest('.embedded-panel');if(!panel)return;
 for(const b of panel.querySelectorAll('.workspace-subnav button')){b.classList.toggle('active',b===button);b.setAttribute('aria-pressed',String(b===button));}
 for(const frame of panel.querySelectorAll('iframe[data-src]')){frame.hidden=frame.id!==button.dataset.frame;if(!frame.hidden&&!frame.hasAttribute('src'))frame.src=frame.dataset.src;}
 for(const section of panel.querySelectorAll('[data-workspace-section]'))section.hidden=section.id!==button.dataset.frame;
 if(button.dataset.frame==='labCandidateFrame')renderCandidatePicker();
 else if(panel.id==='labPanel'){candidateEpoch++;candidateReady=null;}
}
let candidateEpoch=0,candidateReady=null,candidateObservationKey="";
function candidateMode(){return $("#candidateMode").value==="reverse"?"reverse":"keyword";}
function candidateRows(){const rows=JingSouCandidateIntegration.rows(V4VisualCandidates,V4Expansion,V4CandidatesN).filter(row=>!JingSouEngineRegistry.isDeleted(row.id,state.hiddenEngineKeys));return typeof JingSouIMUDiscovery!=="undefined"&&candidateMode()!=="reverse"?[...rows,...JingSouIMUDiscovery.rows(rows,ENGINE_CATALOG)]:rows;}
function renderCandidatePicker(){
 const select=$('#candidateSelect'),prev=select.value,q=$('#candidateQuery').value.trim().toLowerCase();
 const rows=candidateRows().filter(r=>!q||[r.name,r.region,r.id,r.home,r.sourceHost].join(' ').toLowerCase().includes(q));
 select.replaceChildren(...rows.map(r=>{const o=document.createElement('option');o.value=r.id;o.textContent=r.name+' · '+r.region+' · '+r.mode;return o;}));if(rows.some(r=>r.id===prev))select.value=prev;
 void prepareCandidate();
}
async function prepareCandidate(){
 const epoch=++candidateEpoch;candidateReady=null;const row=candidateRows().find(r=>r.id===$('#candidateSelect').value),status=$('#candidateStatus');$('#candidateAdd').disabled=true;$('#candidateOpen').disabled=!row;$('#imuFormHints').hidden=row?.evidence!=='imu-domain-r5';if(!row){$('#candidateObserved').hidden=true;$('#candidateObserved').replaceChildren();status.textContent='无候选';return;}
 let def=null;const imu=row.evidence==='imu-domain-r5',kind=candidateMode();const picker=$('#candidateObserved');const previous=candidateObservationKey===row.id?picker.value:'';picker.hidden=true;picker.replaceChildren();
 try{let observed=null,tabs=[];if(kind!=='reverse'){tabs=await chrome.tabs.query({});if(epoch!==candidateEpoch)return;const choices=imu?JingSouIMUDiscovery.observations(row,tabs):JingSouCandidateIntegration.observations(row,tabs,JingSouSiteTemplates);if(choices.length){const prompt=document.createElement('option');prompt.value='';prompt.textContent='请选择已观察的搜索入口';picker.append(prompt);for(const o of choices){const opt=document.createElement('option');opt.value=o.template;opt.textContent=o.template;picker.append(opt);}picker.hidden=choices.length===1;picker.value=choices.some(o=>o.template===previous)?previous:choices.length===1?choices[0].template:'';candidateObservationKey=row.id;observed=choices.find(o=>o.template===picker.value);}}def=imu?JingSouIMUDiscovery.definition(row,kind,observed?.template,tabs):JingSouCandidateIntegration.definition(row,kind,observed);}catch{}
 if(epoch!==candidateEpoch)return;candidateReady=def;$('#candidateAdd').disabled=!def;status.textContent=imu?(def?'IMU '+row.sourceHost+' · 源码行 '+row.line+'；双地址一致。请人工确认均是视觉资源结果；未验证采集。':'IMU '+row.sourceHost+' · 源码行 '+row.line+'；请打开候选站，在两个标签页实际搜索不同关键词（同源、单关键词参数或限定搜索路径，可含固定初始页码）。域名不是搜索入口。'):def?'可打开独立人工测试页；不会加入正式搜索。':row.mode==='api-offline'||row.kind==='api'||row.kind==='semantic'?'请在实验室使用授权 API 或语义检索；不作为普通反搜。':candidateMode()==='reverse'?'暂未确认桌面上传适配，请在实验室研究。':'先打开官网实际搜索一次，再返回刷新候选，可匹配已观察的关键词地址。';
}
function bindCandidatePicker(){
 $('#candidateMode').addEventListener('change',renderCandidatePicker);
 $('#candidateQuery').addEventListener('input',renderCandidatePicker);$('#candidateSelect').addEventListener('change',prepareCandidate);$('#candidateObserved').addEventListener('change',prepareCandidate);$('#candidatePicker').addEventListener('toggle',()=>{if($('#candidatePicker').open)void prepareCandidate();});
 $('#candidateOpen').addEventListener('click',()=>{const row=candidateRows().find(r=>r.id===$('#candidateSelect').value);if(row)void chrome.tabs.create({url:row.home});});
 $('#imuFormHints').addEventListener('click',async()=>{const row=candidateRows().find(r=>r.id===$('#candidateSelect').value),status=$('#candidateStatus'),epoch=candidateEpoch;if(row?.evidence!=='imu-domain-r5')return;try{const origin=new URL(row.home).origin;const tabs=(await chrome.tabs.query({active:true,currentWindow:true})).filter(t=>t.status==='complete'&&t.url&&new URL(t.url).origin===origin);if(tabs.length!==1)throw Error('请在当前窗口选中该站已加载网页后操作');const tab=tabs[0];if(!await chrome.permissions.request({origins:[origin+'/*']}))throw Error('未授权');const live=await chrome.tabs.get(tab.id);if(live.url!==tab.url||live.status!=='complete'||epoch!==candidateEpoch)throw Error('页面或候选已变化');const results=await chrome.scripting.executeScript({target:{tabId:tab.id},func:JingSouIMUDiscovery.inspectForms,args:[tab.url]});const after=await chrome.tabs.get(tab.id),identity=await chrome.scripting.executeScript({target:{tabId:tab.id},func:()=>location.href});if(after.url!==tab.url||after.status!=='complete'||epoch!==candidateEpoch||results.length!==1||results[0].frameId!==0||!results[0].documentId||identity.length!==1||identity[0].frameId!==0||identity[0].documentId!==results[0].documentId||identity[0].result!==tab.url)throw Error('页面身份未确认');status.textContent=results[0].result.length?'只读表单线索（仍须双样本）：'+results[0].result.join('；'):'没有安全的单字段 GET 搜索表单；请手动搜索。';}catch(e){status.textContent=e.message;}});
 $('#candidateAdd').addEventListener('click',()=>{const def=candidateReady;if(!def)return;const row=candidateRows().find(r=>r.id===$('#candidateSelect').value);if(!row)return;try{let target=row.home;if(def.mode==='keyword'&&def.template){const query=prompt('输入本次人工测试关键词（不会保存到正式引擎）：');if(!query||!query.trim())return;target=def.template.replace('{query}',encodeURIComponent(query.trim()));}const url=new URL(target);if(url.protocol!=='https:'||url.username||url.password)throw Error('候选测试地址不安全');void chrome.tabs.create({url:url.href});$('#candidateStatus').textContent='已在独立标签页打开候选人工测试。此操作不登记正式引擎、不改变启用状态、不进入批量任务；请人工记录测试结果。';}catch(error){$('#candidateStatus').textContent=String(error.message||error);}});
}
