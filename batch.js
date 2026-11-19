let task = null;
const $ = (selector) => document.querySelector(selector);
const keepAlivePort = chrome.runtime.connect({ name: "batch-task" });
setInterval(() => keepAlivePort.postMessage({ type: "ping" }), 20000);
init();

async function init() {
  await refreshTask();
  chrome.storage.onChanged.addListener((changes, area) => { if (area === "local" && changes.batchTaskSignal?.newValue) refreshTask(); });
  $("#exportHtml").addEventListener("click", exportHtml);
  $("#pauseTask").addEventListener("click", () => control("pauseBatch"));
  $("#resumeTask").addEventListener("click", () => control("resumeBatch"));
  $("#cancelTask").addEventListener("click", () => control("cancelBatch"));
}

async function refreshTask() { const taskId = new URLSearchParams(location.search).get("task"); if (taskId) updateTask(await JingsouTaskDB.get(taskId)); }
async function control(type, extra = {}) { if (!task) return; await chrome.runtime.sendMessage({ type, taskId: task.taskId, ...extra }); await refreshTask(); }

function updateTask(next) {
  if (!next) return;
  const requested = new URLSearchParams(location.search).get("task");
  if (requested && next.taskId !== requested) return;
  task = next;
  const completed = task.results.filter((item) => item.status === "done").length;
  const count = task.results.reduce((sum, item) => sum + (item.images?.length || 0), 0);
  const stateText = { done: "已完成", paused: "已暂停", cancelled: "已取消", running: "正在运行" }[task.status] || task.status;
  $("#summary").textContent = `${stateText} · ${completed}/${task.total} 张原图 · 共找到 ${count} 张结果`;
  $("#pauseTask").disabled = task.status !== "running";
  $("#resumeTask").disabled = task.status !== "paused";
  $("#cancelTask").disabled = task.status === "done" || task.status === "cancelled";
  $("#exportHtml").disabled = !task.results.some((item) => item.images?.length);
  $("#taskList").replaceChildren(...task.results.map(renderItem));
}

function renderItem(item) {
  const section = document.createElement("section"); section.className = "task";
  const source = document.createElement("div"); source.className = "source";
  const image = document.createElement("img"); image.src = item.sourceImage;
  const name = document.createElement("b"); name.textContent = item.fileName;
  const status = document.createElement("span"); status.textContent = item.status === "done" ? `完成 · ${item.images.length} 张结果` : item.status === "searching" ? "后台搜索中…" : "等待处理";
  const retry = document.createElement("button"); retry.textContent = "重新搜索此图"; retry.disabled = item.status === "searching"; retry.addEventListener("click", () => control("retryBatchItem", { index: item.index }));
  source.append(image, name, status, retry);
  const content = document.createElement("div");
  const engines = document.createElement("div"); engines.className = "engines";
  for (const value of Object.values(item.engineStatuses || {})) { const tag = document.createElement("span"); tag.className = `engine ${value.status}`; tag.textContent = `${value.name} · ${label(value)}`; engines.append(tag); }
  const results = document.createElement("div"); results.className = "results";
  if (item.images?.length) results.append(...item.images.slice(0, 120).map((result) => { const link = document.createElement("a"); link.className = "result"; link.href = result.originalUrl || result.url; link.target = "_blank"; const img = document.createElement("img"); img.src = result.url; img.loading = "lazy"; img.referrerPolicy = "no-referrer"; link.append(img); return link; }));
  else { const empty = document.createElement("div"); empty.className = "empty"; empty.textContent = item.status === "searching" ? "结果将实时显示在这里" : "暂无结果"; results.append(empty); }
  content.append(engines, results); section.append(source, content); return section;
}

function label(value) { return value.status === "done" ? `${value.count || 0} 张` : value.status === "failed" ? "失败" : value.status === "searching" ? "搜索中" : "等待"; }

async function exportHtml() {
  if (!task) return;
  const button = $("#exportHtml");
  button.disabled = true; button.textContent = "正在准备离线图片…";
  let canEmbed = false;
  try { canEmbed = await chrome.permissions.request({ origins: ["http://*/*", "https://*/*"] }); } catch {}
  const allImages = task.results.flatMap((item) => item.images || []).slice(0, 500);
  const embedded = new Map();
  if (canEmbed) {
    let next = 0, finished = 0;
    await Promise.all(Array.from({ length: 4 }, async () => { while (next < allImages.length) { const image = allImages[next++]; const source = image.url || image.originalUrl; if (!embedded.has(source)) embedded.set(source, await fetchAsDataUrl(source)); finished++; button.textContent = `正在嵌入 ${finished}/${allImages.length}`; } }));
  }
  const esc = (value) => String(value || "").replace(/[&<>"']/g, (char) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[char]));
  const sections = task.results.map((item) => `<section><h2>${esc(item.fileName)} · ${item.images.length} 张</h2><img class="source" src="${esc(item.sourceImage)}"><div class="grid">${item.images.map((image) => { const preview = embedded.get(image.url || image.originalUrl) || image.url; return `<a href="${esc(image.originalUrl || image.url)}" target="_blank"><img src="${esc(preview)}" loading="lazy"><span>${esc(image.sourceEngine || "搜索结果")} · ${image.width || "?"}×${image.height || "?"}</span></a>`; }).join("")}</div></section>`).join("");
  const embeddedCount = [...embedded.values()].filter((value) => value?.startsWith("data:")).length;
  const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>${esc(task.title)}</title><style>body{margin:24px;background:#f5f6fa;font:14px system-ui;color:#20213b}section{margin-bottom:28px;padding:18px;background:#fff;border-radius:12px}.source{width:180px;max-height:150px;object-fit:contain}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin-top:14px}.grid a{color:#333;text-decoration:none}.grid img{display:block;width:100%;height:120px;object-fit:cover;border-radius:7px}.grid span{display:block;padding:5px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}</style><body><h1>${esc(task.title)}</h1><p>导出时间：${new Date().toLocaleString()} · ${canEmbed ? `已内嵌 ${embeddedCount} 张缩略图` : "联网缩略图模式"}</p>${sections}</body></html>`;
  const url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
  await chrome.downloads.download({ url, filename: `镜搜批量报告-${new Date().toISOString().slice(0, 10)}.html`, saveAs: true });
  setTimeout(() => URL.revokeObjectURL(url), 30000); button.disabled = false; button.textContent = "下载离线 HTML 报告";
}

async function fetchAsDataUrl(url) {
  if (!url || url.startsWith("data:")) return url || "";
  const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), 10000);
  try { const response = await fetch(url, { credentials: "omit", signal: controller.signal }); if (!response.ok) return url; const blob = await response.blob(); if (!blob.type.startsWith("image/") || blob.size > 5 * 1024 * 1024) return url; return await new Promise((resolve) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => resolve(url); reader.readAsDataURL(blob); }); } catch { return url; } finally { clearTimeout(timer); }
}
