const state = { tab: "reverse", view: "work", dataUrl: "", fileName: "image.png", batchFiles: [], enabled: {}, customEngines: [], history: [] };
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

init();

async function init() {
  const saved = await chrome.storage.local.get(["enabled", "customEngines", "openInBackground", "openAllEngines", "searchHistory", "historyEnabled", "lazyPreview", "shortcutEnabled", "searchByImageEnabled", "extractEnabled"]);
  state.enabled = saved.enabled || structuredClone(DEFAULT_ENABLED);
  state.customEngines = saved.customEngines || [];
  state.history = saved.searchHistory || [];
  $("#helpVersion").textContent = chrome.runtime.getManifest().version;
  bindEvents();
  renderEngines();
  renderHistory();
  $("#quickSearchByImage").checked = saved.searchByImageEnabled !== false;
  $("#quickHistory").checked = saved.historyEnabled !== false;
  $("#quickLazy").checked = saved.lazyPreview !== false;
  $("#quickF4").checked = await JingSouF4.enabled().catch(() => false);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.shortcutEnabled) {
      JingSouF4.enabled().then((value) => { $("#quickF4").checked = value; }).catch(() => { $("#quickF4").checked = false; });
    }
  });
  $("#quickBackground").checked = saved.openInBackground !== false;
  $("#quickOpenAll").checked = saved.openAllEngines === true;
  $("#quickExtract").checked = saved.extractEnabled !== false;
  applyFeatureSettings();
  syncGroupMasters();
  await loadKeywordReference();
  if (new URLSearchParams(location.search).get("tab") === "keyword") switchTab("keyword");
  const capture = await chrome.storage.local.get("pendingCapture");
  if (capture.pendingCapture?.dataUrl && Date.now() - capture.pendingCapture.createdAt < 10 * 60 * 1000) {
    setPreview(capture.pendingCapture.dataUrl, "area-screenshot.png");
    await chrome.storage.local.remove("pendingCapture");
  }
}

function bindEvents() {
  $$(".top-tab").forEach((button) => button.addEventListener("click", () => switchView(button.dataset.view)));
  $$(".tab").forEach((button) => button.addEventListener("click", () => switchTab(button.dataset.tab)));
  $("#dropZone").addEventListener("click", () => $("#fileInput").click());
  $("#chooseFile").addEventListener("click", (event) => { event.stopPropagation(); $("#fileInput").click(); });
  $("#fileInput").addEventListener("change", (event) => loadFiles(event.target.files));
  $("#dropZone").addEventListener("dragover", (event) => { event.preventDefault(); event.currentTarget.classList.add("drag"); });
  $("#dropZone").addEventListener("dragleave", (event) => event.currentTarget.classList.remove("drag"));
  $("#dropZone").addEventListener("drop", (event) => { event.preventDefault(); event.currentTarget.classList.remove("drag"); loadFiles(event.dataTransfer.files); });
  document.addEventListener("paste", handlePaste);
  $("#pasteImage").addEventListener("click", pasteFromClipboard);
  $("#captureVisible").addEventListener("click", captureVisible);
  $("#captureArea").addEventListener("click", startAreaCapture);
  $("#extractImages").addEventListener("click", extractImages);
  $("#clearKeywordReference").addEventListener("click", clearKeywordReference);
  $("#aiKeywordFromReference").addEventListener("click", recognizeReferenceAndSearch);
  $("#gatherAllPages").addEventListener("click", gatherAllPages);
  $("#collectSearchResults").addEventListener("click", collectSearchResults);
  $("#sendUploadToKeyword").addEventListener("click", sendUploadToKeywordSearch);
  $("#recognizeImage").addEventListener("click", recognizeImage);
  $("#useForKeyword").addEventListener("click", () => useRecognized("keyword"));
  $("#useForDesign").addEventListener("click", () => useRecognized("design"));
  $("#searchButton").addEventListener("click", runSearch);
  $("#urlSearchHint").addEventListener("click", runSearch);
  $("#toggleAll").addEventListener("click", toggleAll);
  $("#openOptions").addEventListener("click", () => chrome.runtime.openOptionsPage());
  $("#clearHistory").addEventListener("click", clearHistory);
  $("#openTasks").addEventListener("click", () => chrome.tabs.create({ url: chrome.runtime.getURL("tasks.html") }));
  $("#openDiagnostics").addEventListener("click", () => chrome.tabs.create({ url: chrome.runtime.getURL("diagnostics.html") }));
  [["quickSearchByImage","searchByImageEnabled"],["quickHistory","historyEnabled"],["quickLazy","lazyPreview"],["quickBackground","openInBackground"],["quickOpenAll","openAllEngines"],["quickExtract","extractEnabled"]].forEach(([id,key]) => $("#"+id).addEventListener("change", async (event) => { await chrome.storage.local.set({ [key]: event.target.checked }); applyFeatureSettings(); }));
  $("#quickF4").addEventListener("change", configureQuickF4);
  $$(".group-toggle").forEach((button) => button.addEventListener("click", () => toggleSettingGroup(button)));
  $$(".group-master").forEach((master) => master.addEventListener("change", () => toggleSettingChildren(master)));
  $$(".setting-items input").forEach((input) => input.addEventListener("change", syncGroupMasters));
  $$("[data-keyword]").forEach((button) => button.addEventListener("click", () => { $("#keyword").value = button.dataset.keyword; }));
  $$("[data-strategy]").forEach((button) => button.addEventListener("click", () => applyRecognitionStrategy(button.dataset.strategy)));
}

async function loadKeywordReference() {
  const { keywordSearchSeed } = await chrome.storage.local.get("keywordSearchSeed");
  if (!keywordSearchSeed?.previewUrl || Date.now() - Number(keywordSearchSeed.createdAt || 0) > 24 * 60 * 60 * 1000) return;
  $("#keywordReferenceImage").src = keywordSearchSeed.previewUrl;
  $("#keywordReferenceImage").onerror = () => { $("#keywordReferenceMeta").textContent = "参考图地址无法预览，仍可手动输入关键词"; };
  $("#keywordReferenceMeta").textContent = `${keywordSearchSeed.sourceEngine || "搜索结果"} · 已从结果页发送`;
  $("#keywordReference").hidden = false;
  const suggestion = String(keywordSearchSeed.suggestedKeyword || "").trim();
  if (suggestion && !$("#keyword").value.trim()) $("#keyword").value = suggestion;
}

async function recognizeReferenceAndSearch() {
  const button = $("#aiKeywordFromReference");
  button.disabled = true;
  button.textContent = "正在识别参考图…";
  try {
    const { keywordSearchSeed } = await chrome.storage.local.get("keywordSearchSeed");
    const url = keywordSearchSeed?.previewUrl;
    if (!url) throw new Error("没有二次搜索参考图，请重新选择图片");
    if (!localModel) {
      localModel = await mobilenet.load({
        version: 2, alpha: 0.5,
        modelUrl: chrome.runtime.getURL("models/mobilenet/model.json"),
        inputRange: [0, 1]
      });
    }
    // Fetch as an extension resource rather than drawing a foreign-origin
    // image directly onto a canvas, which would taint pixel analysis.
    const response = await fetch(url, { credentials: "omit", cache: "no-store",
      signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error("参考图片无法读取（HTTP " + response.status + "）");
    const blob = await response.blob();
    if (!blob.type.startsWith("image/")) throw new Error("参考链接未返回图片");
    const image = await createImageBitmap(blob);
    let keywords;
    try {
      const predictions = await localModel.classify(image, 5);
      keywords = buildBilingualKeywords(predictions, analyzeVisual(image));
    } finally {
      image.close();
    }
    const text = [...keywords.zh.slice(0, 3), ...keywords.en.slice(0, 2)].filter(Boolean).join(" ");
    if (!text || keywords.quality === "unknown") {
      throw new Error("当前 AI 模型无法可靠识别该图片，请手动填写关键词后搜索");
    }
    $("#keyword").value = text;
    switchTab("keyword");
    setStatus("AI 候选词：" + text + "。正在用关键词执行二次搜索；识别仅供参考");
    await runSearch();
  } catch (error) {
    setStatus("参考图 AI 关键词搜索未完成：" + error.message);
  } finally {
    button.disabled = false;
    button.textContent = "AI 生成关键词并搜索";
  }
}

async function clearKeywordReference() {
  await chrome.storage.local.remove("keywordSearchSeed");
  $("#keywordReference").hidden = true;
  $("#keywordReferenceImage").removeAttribute("src");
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
  $$(".top-tab").forEach((button) => button.classList.toggle("active", button.dataset.view === view));
  $$(".view").forEach((panel) => panel.classList.remove("active"));
  $(`#${view}View`).classList.add("active");
  if (view === "history") renderHistory();
}

function switchTab(tab) {
  state.tab = tab;
  $$(".tab").forEach((button) => button.classList.toggle("active", button.dataset.tab === tab));
  $$(".panel").forEach((panel) => panel.classList.remove("active"));
  $(`#${tab}Panel`).classList.add("active");
  renderEngines();
}

function renderEngines() {
  const custom = state.customEngines.filter((engine) => engine.category === state.tab);
  const engines = ENGINE_CATALOG.filter((engine) => engine.category === state.tab).concat(custom);
  const enabled = state.enabled[state.tab] || [];
  $("#engineList").replaceChildren(...engines.map((engine) => {
    const label = document.createElement("label");
    label.className = "engine";
    label.title = engine.name;
    const input = document.createElement("input");
    input.type = "checkbox"; input.value = engine.id; input.checked = enabled.includes(engine.id);
    const icon = engineIcon(engine.id);
    let visual;
    if (icon) { visual = document.createElement("img"); visual.src = icon; visual.alt = engine.name; visual.addEventListener("error", () => { const fallback = document.createElement("span"); fallback.className = "engine-fallback"; fallback.style.background = /^#[0-9a-f]{6}$/i.test(engine.color || "") ? engine.color : "#64748b"; fallback.textContent = engine.name.slice(0, 1); visual.replaceWith(fallback); }); }
    else { visual = document.createElement("span"); visual.className = "engine-fallback"; visual.style.background = /^#[0-9a-f]{6}$/i.test(engine.color || "") ? engine.color : "#64748b"; visual.textContent = engine.name.slice(0, 1); }
    label.append(input, visual);
    input.addEventListener("change", saveSelection);
    return label;
  }));
}

async function saveSelection() {
  state.enabled[state.tab] = $$("#engineList input:checked").map((input) => input.value);
  await chrome.storage.local.set({ enabled: state.enabled });
}

async function toggleAll() {
  const boxes = $$("#engineList input");
  const check = boxes.some((box) => !box.checked);
  boxes.forEach((box) => { box.checked = check; });
  await saveSelection();
}

function loadFile(file) {
  if (!file || !file.type.startsWith("image/")) return setStatus("请选择图片文件");
  if (file.size > 15 * 1024 * 1024) return setStatus("图片不能超过 15 MB");
  state.batchFiles = [];
  const reader = new FileReader();
  reader.onload = () => setPreview(reader.result, file.name);
  reader.readAsDataURL(file);
}

async function loadFiles(fileList) {
  const files = [...(fileList || [])].filter((file) => file.type.startsWith("image/") && file.size <= 15 * 1024 * 1024);
  if (!files.length) return setStatus("请选择不超过 15 MB 的图片文件");
  const items = await Promise.all(files.map((file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ dataUrl: reader.result, fileName: file.name });
    reader.onerror = reject;
    reader.readAsDataURL(file);
  })));
  state.batchFiles = items;
  setPreview(items[0].dataUrl, items[0].fileName);
  setStatus(items.length > 1 ? `已选择 ${items.length} 张图片，将按顺序搜索` : "图片已准备好");
}

function setPreview(dataUrl, fileName = "image.png") {
  state.dataUrl = dataUrl;
  state.fileName = fileName;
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
  try {
    const items = await navigator.clipboard.read();
    for (const item of items) {
      const type = item.types.find((value) => value.startsWith("image/"));
      if (type) return loadFile(new File([await item.getType(type)], "clipboard.png", { type }));
    }
    setStatus("剪贴板中没有图片");
  } catch {
    setStatus("请在插件窗口内按 Ctrl+V 粘贴图片");
  }
}

async function captureVisible() {
  setStatus("正在截取当前页面…");
  const response = await chrome.runtime.sendMessage({ type: "captureVisible" });
  if (response.ok) setPreview(response.dataUrl, "screenshot.png");
  else setStatus(response.error || "截图失败");
}

async function startAreaCapture() {
  setStatus("请在网页中拖动选择截图区域，按 Esc 取消");
  const response = await chrome.runtime.sendMessage({ type: "startAreaCapture" });
  if (!response.ok) setStatus(response.error || "无法启动框选截图");
  else window.close();
}

async function extractImages() {
  setStatus("正在分析当前网页图片…");
  const response = await chrome.runtime.sendMessage({ type: "extractPageImages" });
  if (!response.ok) setStatus(response.error || "提取失败");
  else setStatus(`已提取 ${response.count} 张图片`);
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

async function runSearch() {
  const selectedIds = $$("#engineList input:checked").map((input) => input.value);
  if (!selectedIds.length) return setStatus("请至少选择一个搜索网站");
  const allEngines = ENGINE_CATALOG.concat(state.customEngines);
  let engines = allEngines.filter((engine) => selectedIds.includes(engine.id));
  let value = "";

  if (state.tab === "reverse") {
    const url = $("#imageUrl").value.trim();
    if (!url && !state.dataUrl) return setStatus("请提供图片或图片网址");
    if (url) value = url;
    else {
      if (state.batchFiles.length > 1) {
        engines = engines.map((engine) => engine.mode === "url" ? { ...engine, mode: "assist", home: engine.id.startsWith("google-lens") ? "https://www.google.com/" : engine.id.startsWith("bing-visual") ? "https://www.bing.com/images" : engine.id.startsWith("yandex") ? engine.template.split("/images/")[0] + "/images/" : engine.template.split("?")[0] } : engine);
        setStatus(`正在创建 ${state.batchFiles.length} 张图片的批量任务…`);
        const response = await chrome.runtime.sendMessage({ type: "batchSearch", engines, items: state.batchFiles, groupTitle: "批量以图搜图" });
        setStatus(response.ok ? "批量任务已启动，可在任务页查看进度" : response.error || "批量任务启动失败");
        return;
      }
      await copyImageToClipboard(state.dataUrl);
      value = state.dataUrl;
      const adapterIds = engines.map((engine) => engine.id);
      if (adapterIds.length) {
        const uploads = {};
        for (const id of adapterIds) { const pending = { dataUrl: state.dataUrl, fileName: state.fileName, createdAt: Date.now(), preferTrusted: /^(google-lens|yandex|bing-visual)/.test(id) }; uploads[`pendingUpload_${id}`] = pending; if (id.startsWith("google-lens")) uploads["pendingUpload_google-lens"] = pending; }
        await chrome.storage.local.set(uploads);
      }
      engines = engines.map((engine) => engine.mode === "url" ? { ...engine, mode: "assist", home: engine.id.startsWith("google-lens") ? "https://www.google.com/" : engine.id.startsWith("bing-visual") ? "https://www.bing.com/images" : engine.id.startsWith("yandex") ? engine.template.split("/images/")[0] + "/images/" : engine.template.split("?")[0] } : engine);
    }
  } else {
    value = $(state.tab === "keyword" ? "#keyword" : "#designKeyword").value.trim();
    if (!value) return setStatus("请输入关键词");
    if (state.tab === "keyword") {
      const keywords = value.split(/[\n；;|]+/).map((item) => item.trim()).filter(Boolean);
      if (keywords.length > 1) {
        setStatus(`正在创建 ${keywords.length} 个关键词的批量任务…`);
        const response = await chrome.runtime.sendMessage({ type: "batchKeywordSearch", engines, keywords, groupTitle: "批量关键词找图" });
        setStatus(response.ok ? "关键词批量任务已启动，可在任务页查看进度" : response.error || "批量任务启动失败");
        return;
      }
    }
  }

  const groupTitle = state.tab === "reverse" ? "以图搜图" : state.tab === "keyword" ? "关键词找图" : "设计素材";
  const searchSettings = await chrome.storage.local.get(["openInBackground", "openAllEngines"]);
  setStatus(`正在创建结果页，并在后台并发搜索 ${engines.length} 个网站…`);
  const response = await chrome.runtime.sendMessage({ type: "liveCollectSearches", engines, value, groupTitle, sourceImage: state.tab === "reverse" ? value : "", keepTabs: searchSettings.openAllEngines === true, background: searchSettings.openInBackground !== false });
  setStatus(response.ok ? `已完成 ${response.engines} 个网站，共采集 ${response.count} 张图片` : response.error || "搜索失败");
  if (response.ok) await addHistoryRecord(engines, value);
}

function engineIcon(id) {
  const names = { "google-lens":"google.png", "google-images":"google.png", "google-hk-images":"google.png", "google-jp-images":"google.png", "google-uk-images":"google.png", "google-de-images":"google.png", "google-fr-images":"google.png", "google-ca-images":"google.png", "google-au-images":"google.png", "baidu":"baidu.png", "baidu-images":"baidu.png", "bing-visual":"bing.png", "bing-images":"bing.png", "sogou-visual":"sogou.png", "sogou-images":"sogou.png", yandex:"yandex.png", "yandex-ru":"yandex.png", "yandex-tr":"yandex.png", "yandex-kz":"yandex.png", "yandex-by":"yandex.png", "yandex-uz":"yandex.png", "yandex-az":"yandex.png", "yandex-ge":"yandex.png", "yandex-md":"yandex.png", "yandex-am":"yandex.png", tineye:"tineye.png", saucenao:"saucenao.png", ascii2d:"ascii2d.png", iqdb:"iqdb.png" };
  if (names[id]) return `icons/engines/${names[id]}`;
  const engine = ENGINE_CATALOG.concat(state.customEngines || []).find((item) => item.id === id);
  const page = engine?.home || engine?.template?.replace(/\{(?:query|imageUrl)\}/, "");
  return page ? `chrome://favicon2/?size=32&scale_factor=1x&page_url=${encodeURIComponent(page)}` : "";
}

async function addHistoryRecord(engines, value) {
  const { historyEnabled } = await chrome.storage.local.get("historyEnabled");
  if (historyEnabled === false) return;
  const thumbnail = state.dataUrl ? await makeThumbnail(state.dataUrl) : "";
  state.history.unshift({ id: crypto.randomUUID(), createdAt: Date.now(), type: state.tab, thumbnail, value: String(value).startsWith("data:") ? "本地图片" : String(value).slice(0, 240), engines: engines.map((engine) => engine.id) });
  state.history = state.history.slice(0, 30);
  await chrome.storage.local.set({ searchHistory: state.history });
}

async function makeThumbnail(dataUrl) {
  try { const image = new Image(); image.src = dataUrl; await image.decode(); const canvas = document.createElement("canvas"); canvas.width = 160; canvas.height = 120; const ctx = canvas.getContext("2d"); const scale = Math.min(160/image.naturalWidth,120/image.naturalHeight); const width=image.naturalWidth*scale,height=image.naturalHeight*scale; ctx.fillStyle="#f4f4f4";ctx.fillRect(0,0,160,120);ctx.drawImage(image,(160-width)/2,(120-height)/2,width,height); return canvas.toDataURL("image/jpeg",.72); } catch { return ""; }
}

function renderHistory() {
  const container = $("#historyList");
  if (!state.history.length) { container.innerHTML = `<p class="history-empty">暂无搜索历史</p>`; return; }
  container.replaceChildren(...state.history.map((record) => {
    const card = document.createElement("div"); card.className = "history-card";
    const image = document.createElement("img"); image.src = record.thumbnail || "icons/icon128.png";
    const info = document.createElement("div"); info.className = "history-info"; info.textContent = new Date(record.createdAt).toLocaleString();
    const icons = document.createElement("div"); icons.className = "history-engines";
    record.engines.slice(0,10).forEach((id) => { const path=engineIcon(id); if(path){const img=document.createElement("img");img.src=path;img.title=id;icons.append(img);} });
    const remove = document.createElement("button"); remove.className = "history-delete"; remove.textContent = "▰"; remove.title = "删除"; remove.addEventListener("click", async () => { state.history=state.history.filter((item)=>item.id!==record.id); await chrome.storage.local.set({searchHistory:state.history}); renderHistory(); });
    info.append(icons); card.append(image,info,remove); return card;
  }));
}

async function clearHistory() { state.history=[]; await chrome.storage.local.set({searchHistory:[]}); renderHistory(); }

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
let recognitionStrategies = {};
async function recognizeImage() {
  if (!state.dataUrl) return setStatus("请先上传、粘贴或截取一张图片");
  const button = $("#recognizeImage");
  button.disabled = true;
  button.textContent = localModel ? "正在本地识别…" : "首次加载本地模型…";
  setStatus("图片只在本机分析，不会上传到识别服务器");
  try {
    if (!localModel) localModel = await mobilenet.load({ version: 2, alpha: 0.5, modelUrl: chrome.runtime.getURL("models/mobilenet/model.json"), inputRange: [0, 1] });
    const image = new Image();
    image.src = state.dataUrl;
    await image.decode();
    const predictions = await localModel.classify(image, 5);
    const visual = analyzeVisual(image);
    const keywords = buildBilingualKeywords(predictions, visual);
    const ocr = await recognizeTextLocally(image);
    const ocrWords = ocr.split(/\s+/).filter((word) => word.length > 1).slice(0, 8);
    recognitionStrategies = buildRecognitionStrategies(keywords, visual, ocrWords);
    $("#recognizedZh").value = keywords.zh.join("、");
    $("#recognizedEn").value = keywords.en.join(", ");
    const ranked = predictions
      .filter((item) => Number.isFinite(item.probability))
      .slice(0, 3)
      .map((item) => `${item.className.split(",")[0]} (${(item.probability * 100).toFixed(1)}%)`);
    $("#recognitionConfidence").textContent =
      "通用模型原始候选：" + (ranked.join(" / ") || "无") +
      "。此处不是专业景观/建筑场景识别；请先核对中文关键词。";
    $("#recognizedOcr").value = ocr;
    $("#recognitionResult").hidden = false;
    setStatus(keywords.warning + (ocr ? " 已检测到图片文字，可辅助人工判断。" : ""));
  } catch (error) {
    console.error(error);
    setStatus("本地识别失败，请重新加载扩展后再试");
  } finally {
    button.disabled = false;
    button.textContent = "本地识别并生成中英文关键词";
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
  red /= count || 1; green /= count || 1; blue /= count || 1;
  const max = Math.max(red, green, blue), min = Math.min(red, green, blue);
  let color = "neutral";
  if (max - min < 22) color = max > 205 ? "white" : max < 55 ? "black" : "gray";
  else if (red > green * 1.2 && red > blue * 1.2) color = green > blue * 1.25 ? "orange" : "red";
  else if (blue > red * 1.18 && blue > green * 1.08) color = "blue";
  else if (green > red * 1.12 && green > blue * 1.05) color = "green";
  else if (red > blue * 1.15 && green > blue * 1.1) color = "yellow";
  const ratio = (image.naturalWidth || image.width) / (image.naturalHeight || image.height);
  const brightness = (red + green + blue) / 3;
  return { color, aspect: ratio > 1.25 ? "landscape" : ratio < 0.8 ? "portrait" : "square", lighting: brightness > 190 ? "bright" : brightness < 75 ? "dark" : "balanced" };
}

async function recognizeTextLocally(image) {
  if (!("TextDetector" in globalThis)) return "";
  try { const detector = new TextDetector(); const bitmap = await createImageBitmap(image); const results = await detector.detect(bitmap); bitmap.close(); return results.map((item) => item.rawValue || "").filter(Boolean).join(" ").slice(0, 500); } catch { return ""; }
}

function buildRecognitionStrategies(keywords, visual, ocrWords) {
  const subjectEn = keywords.en.slice(0, 3), subjectZh = keywords.zh.slice(0, 3);
  // ImageNet cannot reliably identify architectural scene types. Do not
  // expand an unrecognized subject into invented style/design search terms.
  const hasSubject = subjectZh.length > 0;
  const lighting = visual.lighting === "bright" ? ["明亮光照", "bright lighting"] : visual.lighting === "dark" ? ["暗光环境", "low lighting"] : ["自然光", "natural lighting"];
  return {
    exact: { zh: [...subjectZh, ...ocrWords], en: [...subjectEn, ...ocrWords] },
    style: {
      zh: hasSubject ? [...subjectZh, ...keywords.featuresZh.slice(0, 1), lighting[0], "相似风格"] : [],
      en: hasSubject ? [...subjectEn, ...keywords.featuresEn.slice(0, 1), lighting[1], "similar style"] : []
    },
    design: {
      zh: hasSubject ? [...subjectZh, "设计参考", ...keywords.featuresZh.slice(0, 1)] : [],
      en: hasSubject ? [...subjectEn, "design reference", ...keywords.featuresEn.slice(0, 1)] : []
    }
  };
}

function applyRecognitionStrategy(name) {
  const strategy = recognitionStrategies[name];
  if (!strategy) return;
  if (!strategy.zh.length && !strategy.en.length) {
    setStatus("当前图片主体尚未可靠识别，请先手动补充主体名称，避免生成不相关的搜索词");
    return;
  }
  $("#recognizedZh").value = [...new Set(strategy.zh.filter(Boolean))].join("、");
  $("#recognizedEn").value = [...new Set(strategy.en.filter(Boolean))].join(", ");
}

function useRecognized(target) {
  const value = [$("#recognizedZh").value.trim(), $("#recognizedEn").value.trim()].filter(Boolean).join(" ");
  if (!value.trim()) return setStatus("没有可靠关键词，请先手工输入图片主体名称");
  if (target === "keyword") $("#keyword").value = value;
  else $("#designKeyword").value = value;
  switchTab(target);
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
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  canvas.getContext("2d").drawImage(bitmap, 0, 0);
  return canvas.convertToBlob({ type: "image/png" });
}

function setStatus(message) { $("#status").textContent = message; }
function escapeHtml(value) { return String(value).replace(/[&<>"']/g, (char) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", "\"":"&quot;", "'":"&#39;" })[char]); }
