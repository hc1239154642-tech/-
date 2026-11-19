const state = { images: [], visible: [], selected: new Set(), lazyPreview: true, carouselSeconds: 3, viewerTimer: null, viewerIndex: 0, viewerItems: [], sortBasis: "similarity", brokenMode: "hide" };
const $ = (selector) => document.querySelector(selector);
init();

async function init() {
  const { extractedImages, lazyPreview, carouselSeconds } = await chrome.storage.local.get(["extractedImages", "lazyPreview", "carouselSeconds"]);
  if (!extractedImages) return $("#summary").textContent = "没有可显示的图片，请从插件重新提取。";
  state.images = extractedImages.images || [];
  state.lazyPreview = lazyPreview !== false;
  state.carouselSeconds = Math.max(1, Number(carouselSeconds) || 3);
  $("#pageInfo").textContent = extractedImages.pageTitle || extractedImages.pageUrl;
  renderSourceConsole();
  ["minWidth", "maxWidth", "minHeight", "maxHeight", "minMegapixels", "orientation"].forEach((id) => $("#" + id).addEventListener("input", render));
  $("#selectVisible").addEventListener("click", selectVisible);
  $("#invertVisible").addEventListener("click", invertVisible);
  $("#clearSelection").addEventListener("click", () => { state.selected.clear(); render(); });
  $("#layout").addEventListener("change", applyLayout);
  $("#thumbSize").addEventListener("change", applyLayout);
  $("#searchSelected").addEventListener("click", searchSelected);
  $("#download").addEventListener("click", downloadSelected);
  $("#slideshow").addEventListener("click", startSlideshow);
  $("#closeViewer").addEventListener("click", stopSlideshow);
  document.querySelectorAll('input[name="sortBasis"]').forEach((input) => input.addEventListener("change", () => { state.sortBasis = input.value; markSegment(input); render(); }));
  document.querySelectorAll('input[name="displayMode"]').forEach((input) => input.addEventListener("change", () => { $("#layout").value = input.value; markSegment(input); applyLayout(); }));
  document.querySelectorAll('input[name="brokenMode"]').forEach((input) => input.addEventListener("change", () => { state.brokenMode = input.value; markSegment(input); $("#grid").classList.toggle("show-broken", input.value === "show"); }));
  bindBoxSelection();
  render();
}

async function renderSourceConsole() {
  const source = state.images[0];
  if (source) $("#sourcePreview").src = source.originalUrl || source.url;
  const settings = await chrome.storage.local.get("enabled");
  const enabled = settings.enabled?.reverse || DEFAULT_ENABLED.reverse;
  $("#engineStrip").replaceChildren(...ENGINE_CATALOG.filter((engine) => engine.category === "reverse").map((engine) => {
    const button = document.createElement("button"); button.className = `engine-tile${enabled.includes(engine.id) ? " active" : ""}`; button.title = `使用 ${engine.name} 搜索`; button.type = "button";
    const icon = galleryEngineIcon(engine.id);
    if (icon) { const image = document.createElement("img"); image.src = icon; image.alt = engine.name; button.append(image); }
    else { const fallback = document.createElement("span"); fallback.textContent = engine.name.slice(0, 1); button.append(fallback); }
    button.addEventListener("click", () => openEngine(engine)); return button;
  }));
}

async function openEngine(engine) {
  const source = state.images.find((image) => state.selected.has(image.url)) || state.images[0];
  if (!source) return alert("没有可用于搜索的图片");
  const value = $("#preferOriginal").checked ? source.originalUrl || source.url : source.url;
  const response = await chrome.runtime.sendMessage({ type: "openSearches", engines: [engine], value, groupTitle: engine.name, background: false });
  $("#summary").textContent = response.ok ? `已打开 ${engine.name}` : response.error || "打开失败";
}

function galleryEngineIcon(id) {
  const icons = { "google-lens":"google.png", "bing-visual":"bing.png", baidu:"baidu.png", yandex:"yandex.png", "yandex-ru":"yandex.png", "yandex-tr":"yandex.png", "yandex-kz":"yandex.png", tineye:"tineye.png", saucenao:"saucenao.png", ascii2d:"ascii2d.png", iqdb:"iqdb.png" };
  return icons[id] ? `icons/engines/${icons[id]}` : "";
}

function markSegment(input) { input.closest(".segments").querySelectorAll("label").forEach((label) => label.classList.toggle("active", label.contains(input))); }

function render() {
  const minWidth = Number($("#minWidth").value) || 0;
  const maxWidth = Number($("#maxWidth").value) || Infinity;
  const minHeight = Number($("#minHeight").value) || 0;
  const maxHeight = Number($("#maxHeight").value) || Infinity;
  const minPixels = (Number($("#minMegapixels").value) || 0) * 1000000;
  const orientation = $("#orientation").value;
  state.visible = state.images.filter((image) => {
    if (!image.width || !image.height) return minWidth === 0 && minHeight === 0 && minPixels === 0 && orientation === "all";
    if (image.width < minWidth || image.width > maxWidth || image.height < minHeight || image.height > maxHeight || image.width * image.height < minPixels) return false;
    const ratio = image.width / image.height;
    return orientation === "all" || (orientation === "landscape" && ratio > 1.1) || (orientation === "portrait" && ratio < 0.9) || (orientation === "square" && ratio >= 0.9 && ratio <= 1.1);
  });
  if (state.sortBasis !== "similarity") state.visible.sort((a, b) => state.sortBasis === "height" ? (b.height || 0) - (a.height || 0) : state.sortBasis === "width" ? (b.width || 0) - (a.width || 0) : ((b.width || 0) * (b.height || 0)) - ((a.width || 0) * (a.height || 0)));
  const selected = state.selected.size;
  $("#summary").textContent = `共提取 ${state.images.length} 张，符合分辨率范围 ${state.visible.length} 张${selected ? `，已选择 ${selected} 张` : ""}`;
  $("#grid").replaceChildren(...state.visible.map(makeCard));
  $("#grid").classList.toggle("show-broken", state.brokenMode === "show");
  $("#loadingMark").hidden = true;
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
  const name = document.createElement("b"); name.textContent = image.alt || `图片 ${index + 1}`;
  const size = document.createElement("span"); size.textContent = image.width && image.height ? `${image.width} × ${image.height}` : "尺寸未知";
  const source = document.createElement("span"); source.textContent = image.originalUrl && image.originalUrl !== image.url ? `原图：${image.originalSource || "已发现"}` : "当前地址即最佳源";
  const badge = document.createElement("span"); badge.className = "size-badge"; badge.textContent = resolutionLevel(image);
  if (image.sourceEngine) { const engine = document.createElement("span"); engine.className = "source-engine"; engine.textContent = image.sourceEngine; info.append(engine); }
  info.append(name, size, source, badge);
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
  const response = await chrome.runtime.sendMessage({ type: "downloadImages", urls });
  $("#summary").textContent = response.ok ? `已开始下载 ${response.count} 张图片${response.failed ? `，${response.failed} 张失败` : ""}` : response.error || "下载失败";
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

function updateSummary() {
  $("#summary").textContent = `共提取 ${state.images.length} 张，符合分辨率范围 ${state.visible.length} 张${state.selected.size ? `，已选择 ${state.selected.size} 张` : ""}`;
}

function startSlideshow() {
  state.viewerItems = state.images.filter((image) => state.selected.has(image.url));
  if (!state.viewerItems.length) state.viewerItems = state.visible;
  if (!state.viewerItems.length) return alert("没有可轮播的图片");
  state.viewerIndex = 0; $("#viewer").hidden = false; showViewerImage();
  clearInterval(state.viewerTimer); state.viewerTimer = setInterval(() => { state.viewerIndex = (state.viewerIndex + 1) % state.viewerItems.length; showViewerImage(); }, state.carouselSeconds * 1000);
}
function showViewerImage() { const image = state.viewerItems[state.viewerIndex]; $("#viewerImage").src = $("#preferOriginal").checked ? image.originalUrl || image.url : image.url; $("#viewerText").textContent = `${state.viewerIndex + 1} / ${state.viewerItems.length} · ${image.width || "?"} × ${image.height || "?"}`; }
function stopSlideshow() { clearInterval(state.viewerTimer); state.viewerTimer = null; $("#viewer").hidden = true; }
