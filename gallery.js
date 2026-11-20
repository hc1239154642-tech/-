const state = { images: [], visible: [], selected: new Set(), lazyPreview: true, carouselSeconds: 3, viewerTimer: null, viewerIndex: 0, viewerItems: [], quickFilter: "all", activeEngineId: "", engineCategory: "reverse", sourceImage: "", searchValue: "", engineStatuses: {}, running: false, taskId: "" };
let engineClickTimer = null;
const $ = (selector) => document.querySelector(selector);
init();

async function init() {
  const { extractedImages, lazyPreview, carouselSeconds, downloadFormat } = await chrome.storage.local.get(["extractedImages", "lazyPreview", "carouselSeconds", "downloadFormat"]);
  if (!extractedImages) return $("#summary").textContent = "没有可显示的图片，请从插件重新提取。";
  state.images = extractedImages.images || [];
  state.sourceImage = extractedImages.sourceImage || "";
  state.searchValue = extractedImages.searchValue || "";
  state.engineStatuses = extractedImages.engineStatuses || {};
  state.engineCategory = extractedImages.engineCategory || inferEngineCategory(state.engineStatuses);
  state.running = extractedImages.running === true;
  state.taskId = extractedImages.taskId || "";
  state.lazyPreview = lazyPreview !== false;
  state.carouselSeconds = Math.max(1, Number(carouselSeconds) || 3);
  $("#previewVersion").textContent = `v${chrome.runtime.getManifest().version} · 实时预览`;
  $("#pageInfo").textContent = extractedImages.pageTitle || extractedImages.pageUrl;
  renderSourceConsole();
  $("#quickFilters").addEventListener("click", (event) => { const button = event.target.closest("[data-filter]"); if (!button) return; state.quickFilter = button.dataset.filter; document.querySelectorAll("[data-filter]").forEach((item) => item.classList.toggle("active", item === button)); render(); });
  $("#openFilter").addEventListener("click", () => toggleFilter(true));
  $("#closeFilter").addEventListener("click", () => toggleFilter(false));
  $("#filterBackdrop").addEventListener("click", () => toggleFilter(false));
  $("#applyFilter").addEventListener("click", () => { render(); toggleFilter(false); });
  $("#resetFilter").addEventListener("click", resetFilters);
  $("#selectVisible").addEventListener("click", selectVisible);
  $("#invertVisible").addEventListener("click", invertVisible);
  $("#clearSelection").addEventListener("click", () => { state.selected.clear(); render(); });
  $("#showAllEngines").addEventListener("click", () => { state.activeEngineId = ""; renderSourceConsole(); render(); });
  $("#layout").addEventListener("change", applyLayout);
  $("#thumbSize").addEventListener("change", applyLayout);
  $("#downloadFormat").value = downloadFormat || "original";
  $("#downloadFormat").addEventListener("change", (event) => chrome.storage.local.set({ downloadFormat: event.target.value }));
  $("#searchSelected").addEventListener("click", searchSelected);
  $("#sendToKeyword").addEventListener("click", sendToKeywordSearch);
  $("#download").addEventListener("click", downloadSelected);
  $("#slideshow").addEventListener("click", startSlideshow);
  $("#closeViewer").addEventListener("click", stopSlideshow);
  $("#viewer").addEventListener("wheel", handleViewerWheel, { passive: false });
  $("#viewerImage").addEventListener("wheel", handleViewerWheel, { passive: false });
  document.addEventListener("wheel", handleViewerWheel, { passive: false, capture: true });
  $("#newSearch").addEventListener("click", async () => { try { await chrome.action.openPopup(); } catch { alert("请点击浏览器工具栏中的镜搜图标，选择新的图片。"); } });
  bindBoxSelection();
  chrome.storage.onChanged.addListener(handleStorageUpdate);
  render();
}

function handleStorageUpdate(changes, areaName) {
  if (areaName !== "local" || !changes.extractedImages?.newValue) return;
  const next = changes.extractedImages.newValue;
  const requestedTask = new URLSearchParams(location.search).get("task");
  if (requestedTask && next.taskId && next.taskId !== requestedTask) return;
  state.images = next.images || [];
  state.sourceImage = next.sourceImage || state.sourceImage;
  state.searchValue = next.searchValue || state.searchValue;
  state.engineStatuses = next.engineStatuses || {};
  state.engineCategory = next.engineCategory || state.engineCategory || inferEngineCategory(state.engineStatuses);
  state.running = next.running === true;
  state.taskId = next.taskId || state.taskId;
  $("#pageInfo").textContent = next.pageTitle || next.pageUrl || "实时搜索结果";
  $("#refreshState").textContent = `已更新 ${new Date(next.updatedAt || Date.now()).toLocaleTimeString()}`;
  applyEngineStatuses();
  render();
}

async function renderSourceConsole() {
  const source = state.sourceImage || state.images[0]?.originalUrl || state.images[0]?.url;
  if (source) $("#sourcePreview").src = source;
  const settings = await chrome.storage.local.get("enabled");
  const enabled = settings.enabled?.[state.engineCategory] || DEFAULT_ENABLED[state.engineCategory] || [];
  $("#showAllEngines").hidden = !state.activeEngineId;
  $("#engineStrip").replaceChildren(...ENGINE_CATALOG.filter((engine) => engine.category === state.engineCategory).map((engine) => {
    const button = document.createElement("button"); button.className = `engine-tile${enabled.includes(engine.id) ? " active" : ""}`; button.title = `${engine.name} · 单击筛选 / 双击打开 / 三击重新搜索`; button.type = "button";
    const icon = galleryEngineIcon(engine.id);
    if (icon) { const image = document.createElement("img"); image.src = icon; image.alt = engine.name; button.append(image); }
    else { const fallback = document.createElement("span"); fallback.textContent = engine.name.slice(0, 1); button.append(fallback); }
    button.dataset.engineId = engine.id;
    button.classList.toggle("selected-engine", state.activeEngineId === engine.id);
    // Delay all click actions so a triple click does not first open a website
    // on the second click. A single click filters, double opens, triple retries.
    button.addEventListener("click", (event) => {
      event.preventDefault();
      clearTimeout(engineClickTimer);
      const clicks = event.detail;
      if (clicks >= 3) {
        engineClickTimer = null;
        retryEngineSearch(engine);
      } else {
        engineClickTimer = setTimeout(() => {
          if (clicks === 2) openEnginePage(engine);
          else filterEngine(engine);
          engineClickTimer = null;
        }, 360);
      }
    }); return button;
  }));
  applyEngineStatuses();
}

function inferEngineCategory(statuses) { const id = Object.keys(statuses || {}).find((value) => ENGINE_CATALOG.some((engine) => engine.id === value)); return ENGINE_CATALOG.find((engine) => engine.id === id)?.category || "reverse"; }

function applyEngineStatuses() {
  document.querySelectorAll(".engine-tile[data-engine-id]").forEach((button) => {
    const status = state.engineStatuses[button.dataset.engineId];
    button.dataset.status = status?.status || "idle";
    if (status) button.title = `${status.name}：${statusLabel(status)}`;
  });
}

function statusLabel(status) {
  if (status.status === "pending") return "等待搜索";
  if (status.status === "searching") return "正在搜索…";
  if (status.status === "done") return `完成，发现 ${status.count || 0} 张`;
  if (status.status === "failed") return `失败：${status.error || "无法采集"}`;
  return "点击按需搜索";
}

function filterEngine(engine) {
  state.activeEngineId = state.activeEngineId === engine.id ? "" : engine.id;
  renderSourceConsole();
  render();
}

function handleViewerWheel(event) {
  if ($("#viewer").hidden || !event.deltaY) return;
  event.preventDefault();
  event.stopPropagation();
  moveViewer(event.deltaY > 0 ? 1 : -1);
}

function currentEngineSearchValue() {
  const selected = state.images.find((image) => state.selected.has(image.url));
  const source = selected || (state.sourceImage
    ? { url: state.sourceImage, originalUrl: state.sourceImage }
    : state.images[0]);
  return state.engineCategory === "reverse"
    ? ($("#preferOriginal").checked ? source?.originalUrl || source?.url : source?.url)
    : state.searchValue;
}

function localUploadEngine(engine, value) {
  if (!String(value).startsWith("data:image/") || engine.mode !== "url") return engine;
  const home = engine.id.startsWith("google-lens") ? "https://www.google.com/"
    : engine.id === "bing-visual" ? "https://www.bing.com/images"
    : engine.id.startsWith("yandex") ? engine.template.split("/images/")[0] + "/images/"
    : engine.template.split("?")[0];
  return { ...engine, mode: "assist", home };
}

async function openEnginePage(engine) {
  const value = currentEngineSearchValue();
  if (!value) return alert("当前没有可用的图片或关键词");
  const selectedEngine = localUploadEngine(engine, value);
  // Opening a website should not silently start a retry.
  const response = await chrome.runtime.sendMessage({
    type: "openSearches", engines: [selectedEngine], value,
    groupTitle: engine.name, background: false
  });
  $("#summary").textContent = response.ok ? `已打开 ${engine.name}` : response.error || "打开失败";
}

async function retryEngineSearch(engine) {
  const value = currentEngineSearchValue();
  if (!value) return alert("当前没有可重新搜索的图片或关键词");
  const selectedEngine = localUploadEngine(engine, value);
  $("#summary").textContent = `正在重新搜索 ${engine.name}…`;
  try {
    const response = await chrome.runtime.sendMessage({
      type: "retryLiveEngine", engine: selectedEngine,
      taskId: state.taskId, value
    });
    $("#summary").textContent = response.ok
      ? `${engine.name} 重新搜索完成，采集 ${response.count} 张图片`
      : `${engine.name} 重新搜索失败：${response.error || "未知错误"}`;
  } catch (error) {
    $("#summary").textContent = `${engine.name} 重新搜索失败：${error.message}`;
  }
}

function galleryEngineIcon(id) {
  const icons = { "google-lens":"google.png", "bing-visual":"bing.png", "sogou-visual":"sogou.png", baidu:"baidu.png", yandex:"yandex.png", "yandex-ru":"yandex.png", "yandex-tr":"yandex.png", "yandex-kz":"yandex.png", "yandex-by":"yandex.png", "yandex-uz":"yandex.png", "yandex-az":"yandex.png", "yandex-ge":"yandex.png", "yandex-md":"yandex.png", "yandex-am":"yandex.png", tineye:"tineye.png", saucenao:"saucenao.png", ascii2d:"ascii2d.png", iqdb:"iqdb.png" };
  if (id.startsWith("google-")) return "icons/engines/google.png";
  if (id.startsWith("yandex-")) return "icons/engines/yandex.png";
  return icons[id] ? `icons/engines/${icons[id]}` : "";
}

function toggleFilter(open) { $("#filterDrawer").classList.toggle("open", open); $("#filterDrawer").setAttribute("aria-hidden", String(!open)); $("#filterBackdrop").hidden = !open; }
function resetFilters() { ["minWidth", "maxWidth", "minHeight", "maxHeight", "minMegapixels", "urlFilter", "keywordFilter"].forEach((id) => $("#" + id).value = ""); $("#orientation").value = "all"; render(); }

function isSearchDecoration(image) {
  if (!image) return true;
  const values = [image.originalUrl, image.url].filter(Boolean);
  const width = Math.max(0, Number(image.width) || 0);
  const height = Math.max(0, Number(image.height) || 0);
  const knownSize = width > 0 && height > 0;
  if (knownSize && (width <= 64 || height <= 64)) return true;
  for (const value of values) {
    if (String(value).startsWith("data:image/svg")) return true;
    let path = "";
    try { path = decodeURIComponent(new URL(value).pathname).toLowerCase(); }
    catch { continue; }
    if (/\.(?:ico|svg)$/.test(path)) return true;
    if (/(?:^|[\/._-])(?:favicon|apple-touch-icon|sprite|site-logo|brand-logo|profile-avatar|user-avatar|emoji)(?:[\/._-]|$)/i.test(path)) return true;
    if (/(?:^|[\/._-])(?:logo|icon|avatar)(?:[\/._-]|$)/i.test(path) &&
      (!knownSize || (width <= 320 && height <= 320))) return true;
  }
  const label = String(image.alt || "").trim().toLowerCase();
  if (/^(?:logo|website logo|site logo|favicon|icon|avatar|头像|网站标志|网站logo)$/i.test(label) &&
    (!knownSize || (width <= 320 && height <= 320))) return true;
  return false;
}


function render() {
  const minWidth = Number($("#minWidth").value) || 0;
  const maxWidth = Number($("#maxWidth").value) || Infinity;
  const minHeight = Number($("#minHeight").value) || 0;
  const maxHeight = Number($("#maxHeight").value) || Infinity;
  const minPixels = (Number($("#minMegapixels").value) || 0) * 1000000;
  const orientation = $("#orientation").value;
  const urlFilter = $("#urlFilter").value.trim().toLowerCase();
  const keyword = $("#keywordFilter").value.trim().toLowerCase();
  state.visible = state.images.filter((image) => {
    if (isSearchDecoration(image)) return false;
    const active = state.activeEngineId ? ENGINE_CATALOG.find((engine) => engine.id === state.activeEngineId) : null;
    if (active && image.engineId !== active.id && !(image.sourceEngines || []).includes(active.name) && !String(image.sourceEngine || "").includes(active.name)) return false;
    const urls = `${image.url || ""} ${image.originalUrl || ""} ${image.sourcePage || ""}`.toLowerCase();
    const words = `${image.alt || ""} ${image.title || ""} ${image.sourceEngine || ""}`.toLowerCase();
    if (urlFilter && !urls.includes(urlFilter)) return false;
    if (keyword && !words.includes(keyword)) return false;
    if (!image.width || !image.height) return minWidth === 0 && minHeight === 0 && minPixels === 0 && orientation === "all" && state.quickFilter === "all";
    if (image.width < minWidth || image.width > maxWidth || image.height < minHeight || image.height > maxHeight || image.width * image.height < minPixels) return false;
    const ratio = image.width / image.height;
    const orientationPass = orientation === "all" || (orientation === "landscape" && ratio > 1.1) || (orientation === "portrait" && ratio < 0.9) || (orientation === "square" && ratio >= 0.9 && ratio <= 1.1);
    const quickPass = state.quickFilter === "all" || (state.quickFilter === "large" && image.width * image.height >= 4000000) || (state.quickFilter === "landscape" && ratio > 1.1) || (state.quickFilter === "portrait" && ratio < 0.9) || (state.quickFilter === "square" && ratio >= 0.9 && ratio <= 1.1);
    return orientationPass && quickPass;
  });
  const progress = Object.values(state.engineStatuses);
  const finished = progress.filter((item) => item.status === "done" || item.status === "failed").length;
  $("#summary").textContent = state.running ? `正在搜索 ${finished}/${progress.length} 个网站 · 已实时采集 ${state.images.length} 张` : `找到 ${state.visible.length} 张图片 · 共采集 ${state.images.length} 张`;
  if (!state.running && state.images.length) $("#refreshState").textContent = `结果已同步 · ${state.images.length} 张`;
  $("#grid").replaceChildren(...state.visible.map(makeCard));
  $("#emptyState").hidden = state.visible.length !== 0;
  if (!state.visible.length) {
    $("#emptyState b").textContent = state.running ? "正在获取各搜索网站结果…" : "没有符合条件的图片";
    $("#emptyState span").textContent = state.running ? "结果会在采集完成后自动出现在这里" : "请放宽筛选条件后重试";
  }
  updateSelectionBar();
}

function makeCard(image, index) {
  const card = document.createElement("div");
  card.className = "item";
  const check = document.createElement("input");
  check.type = "checkbox"; check.dataset.url = image.url; check.dataset.originalUrl = image.originalUrl || image.url; check.checked = state.selected.has(image.url);
  card.classList.toggle("selected", check.checked);
  check.addEventListener("change", () => { if (check.checked) state.selected.add(image.url); else state.selected.delete(image.url); card.classList.toggle("selected", check.checked); updateSummary(); });
  const img = document.createElement("img");
  img.src = image.url; img.loading = state.lazyPreview ? "lazy" : "eager"; img.referrerPolicy = "no-referrer";
  img.addEventListener("error", () => card.classList.add("broken"));
  img.addEventListener("load", () => {
    if (!image.width || !image.height) { image.width = img.naturalWidth; image.height = img.naturalHeight; size.textContent = `${image.width} × ${image.height}`; badge.textContent = resolutionLevel(image); }
  });
  img.addEventListener("click", () => { check.checked = !check.checked; check.dispatchEvent(new Event("change")); });
  const info = document.createElement("div"); info.className = "item-info";
  const name = document.createElement("b"); name.textContent = image.sourceEngine || image.alt || `图片 ${index + 1}`;
  const size = document.createElement("span"); size.textContent = image.width && image.height ? `${image.width} × ${image.height}` : "尺寸未知";
  const badge = document.createElement("span"); badge.className = "size-badge"; badge.textContent = resolutionLevel(image);
  info.append(name, size, badge);
  const actions = document.createElement("div"); actions.className = "item-actions";
  actions.append(makeLink(image.originalUrl || image.url, "打开原图"));
  if (image.sourcePage) actions.append(makeLink(image.sourcePage, "来源网页"));
  card.append(check, img, info, actions); return card;
}

function makeLink(url, text) { const link = document.createElement("a"); link.href = url; link.target = "_blank"; link.rel = "noopener noreferrer"; link.textContent = text; link.addEventListener("click", (event) => event.stopPropagation()); return link; }

function selectVisible() {
  const shouldCheck = state.visible.some((image) => !state.selected.has(image.url));
  state.visible.forEach((image) => shouldCheck ? state.selected.add(image.url) : state.selected.delete(image.url));
  render();
}

function invertVisible() {
  state.visible.forEach((image) => state.selected.has(image.url) ? state.selected.delete(image.url) : state.selected.add(image.url));
  render();
}

function applyLayout() {
  const grid = $("#grid");
  grid.className = `layout-${$("#layout").value} thumb-${$("#thumbSize").value}`;
}

function updateSelectionBar() { $("#selectedCount").textContent = `已选 ${state.selected.size} 张`; $("#selectionHint").textContent = state.selected.size ? "将优先下载可识别到的原始大图" : "选择图片后可批量下载"; }

function resolutionLevel(image) {
  const pixels = (image.width || 0) * (image.height || 0);
  if (!pixels) return "尺寸未知";
  if (pixels >= 12000000) return "超大图 · 12MP+";
  if (pixels >= 4000000) return "大图 · 4MP+";
  if (pixels >= 1000000) return "中图 · 1MP+";
  return "小图 · <1MP";
}

function bindBoxSelection() {
  const grid = $("#grid"), selection = $("#selectionBox");
  let start = null;
  grid.addEventListener("pointerdown", (event) => {
    if (event.target !== grid || event.button !== 0) return;
    start = { x: event.clientX, y: event.clientY };
    selection.style.display = "block";
    selection.setPointerCapture?.(event.pointerId);
  });
  document.addEventListener("pointermove", (event) => {
    if (!start) return;
    const left = Math.min(start.x, event.clientX), top = Math.min(start.y, event.clientY);
    const right = Math.max(start.x, event.clientX), bottom = Math.max(start.y, event.clientY);
    Object.assign(selection.style, { left: `${left}px`, top: `${top}px`, width: `${right-left}px`, height: `${bottom-top}px` });
    document.querySelectorAll("#grid .item").forEach((card, index) => {
      const rect = card.getBoundingClientRect();
      const hit = rect.left < right && rect.right > left && rect.top < bottom && rect.bottom > top;
      card.classList.toggle("box-hit", hit);
    });
  });
  document.addEventListener("pointerup", () => {
    if (!start) return;
    document.querySelectorAll("#grid .item.box-hit").forEach((card) => {
      const checkbox = card.querySelector("input");
      state.selected.add(checkbox.dataset.url);
      card.classList.remove("box-hit");
    });
    start = null; selection.style.display = "none"; render();
  });
}

async function downloadSelected() {
  const preferOriginal = $("#preferOriginal").checked;
  const selectedImages = state.images.filter((image) => state.selected.has(image.url));
  const urls = selectedImages.map((image) => preferOriginal ? image.originalUrl || image.url : image.url);
  if (!urls.length) { $("#summary").textContent = "请先勾选需要下载的图片"; return; }
  if (urls.length > 300 && !confirm(`即将下载 ${urls.length} 张图片，浏览器可能显示多文件下载提示。是否继续？`)) return;
  const button = $("#download");
  const format = $("#downloadFormat").value || "original";
  button.disabled = true; button.textContent = "正在下载…";
  try {
    await chrome.storage.local.set({ downloadFormat: format });
    const response = await chrome.runtime.sendMessage({ type: "downloadImages", images: selectedImages.map((image) => ({ ...image, downloadUrl: preferOriginal ? image.originalUrl || image.url : image.url })) });
    $("#summary").textContent = response.ok ? `已开始下载 ${response.count} 张${format === "original" ? "原始格式" : format.toUpperCase()}图片${response.failed ? `，${response.failed} 张失败` : ""}` : response.error || "下载失败";
  } catch (error) { $("#summary").textContent = error.message || "下载请求失败"; }
  finally { button.disabled = false; button.textContent = "下载所选"; }
}

async function searchSelected() {
  const first = state.images.find((image) => state.selected.has(image.url));
  if (!first) return alert("请先选择一张图片");
  const settings = await chrome.storage.local.get(["enabled", "openInBackground", "openAllEngines"]);
  const ids = settings.enabled?.reverse || DEFAULT_ENABLED.reverse;
  const engines = ENGINE_CATALOG.filter((engine) => ids.includes(engine.id));
  const value = $("#preferOriginal").checked ? first.originalUrl || first.url : first.url;
  const response = await chrome.runtime.sendMessage({ type: "openSearches", engines: settings.openAllEngines === true ? engines : engines.slice(0, 1), value, groupTitle: "网页图片", background: settings.openInBackground !== false });
  $("#summary").textContent = response.ok ? `已打开 ${response.count} 个搜索结果` : response.error || "搜索失败";
}

async function sendToKeywordSearch() {
  const image = state.images.find((item) => state.selected.has(item.url)) || state.visible[0] || state.images[0] || (state.sourceImage ? { url: state.sourceImage, originalUrl: state.sourceImage, sourceEngine: "当前上传图片" } : null);
  if (!image) { $("#summary").textContent = "当前没有可发送到关键词搜索的图片"; return; }
  const previewUrl = image.originalUrl || image.url;
  await chrome.storage.local.set({ keywordSearchSeed: {
    previewUrl,
    sourcePage: image.sourcePage || "",
    sourceEngine: image.sourceEngine || "搜索结果",
    suggestedKeyword: String(image.alt || image.title || "").slice(0, 180),
    createdAt: Date.now()
  } });
  await chrome.tabs.create({ url: `${chrome.runtime.getURL("popup.html")}?tab=keyword`, active: true });
  $("#summary").textContent = "已发送图片到关键词搜索页，可填写或生成关键词后二次搜索";
}

function updateSummary() {
  const progress = Object.values(state.engineStatuses);
  const finished = progress.filter((item) => item.status === "done" || item.status === "failed").length;
  $("#summary").textContent = state.running ? `正在搜索 ${finished}/${progress.length} 个网站 · 已实时采集 ${state.images.length} 张` : `找到 ${state.visible.length} 张图片 · 共采集 ${state.images.length} 张`;
  updateSelectionBar();
}

function startSlideshow() {
  state.viewerItems = state.images.filter((image) => state.selected.has(image.url));
  if (!state.viewerItems.length) state.viewerItems = state.visible;
  if (!state.viewerItems.length) return alert("没有可轮播的图片");
  state.viewerIndex = 0; $("#viewer").hidden = false; showViewerImage();
  clearInterval(state.viewerTimer); state.viewerTimer = setInterval(() => { state.viewerIndex = (state.viewerIndex + 1) % state.viewerItems.length; showViewerImage(); }, state.carouselSeconds * 1000);
}
function moveViewer(step) { if (!state.viewerItems.length) return; state.viewerIndex = (state.viewerIndex + step + state.viewerItems.length) % state.viewerItems.length; showViewerImage(); }
function showViewerImage() { const image = state.viewerItems[state.viewerIndex]; $("#viewerImage").src = $("#preferOriginal").checked ? image.originalUrl || image.url : image.url; $("#viewerText").textContent = `${state.viewerIndex + 1} / ${state.viewerItems.length} · ${image.width || "?"} × ${image.height || "?"} · 鼠标滚轮切换`; }
function stopSlideshow() { clearInterval(state.viewerTimer); state.viewerTimer = null; $("#viewer").hidden = true; }
