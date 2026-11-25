const $ = (selector) => document.querySelector(selector);
let tasks = [];
init();

async function init() {
  $("#cleanTasks").addEventListener("click", cleanOldTasks);
  await refresh();
}

async function refresh() {
  tasks = (await JingsouTaskDB.list()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const bytes = tasks.reduce((sum, task) => sum + new Blob([JSON.stringify(task)]).size, 0);
  const estimate = await navigator.storage?.estimate?.() || {};
  $("#storageInfo").textContent = `镜搜任务约 ${formatBytes(bytes)} · 浏览器已用 ${formatBytes(estimate.usage || 0)} / ${formatBytes(estimate.quota || 0)}`;
  $("#summary").textContent = `共 ${tasks.length} 个任务 · ${tasks.filter((task) => task.status === "running").length} 个运行中 · ${tasks.filter((task) => task.status === "done").length} 个已完成`;
  $("#taskGrid").replaceChildren(...(tasks.length ? tasks.map(renderTask) : [emptyState()]));
}

function renderTask(task) {
  const card = document.createElement("article"); card.className = "task-card";
  const title = document.createElement("h2"); title.textContent = task.title || "批量搜图任务";
  const meta = document.createElement("div"); meta.className = "meta";
  const status = document.createElement("span"); status.className = `status ${task.status}`; status.textContent = statusText(task.status);
  const completed = task.results?.filter((item) => item.status === "done").length || 0;
  const count = task.results?.reduce((sum, item) => sum + (item.images?.length || 0), 0) || 0;
  meta.append(status, text(`${completed}/${task.total || 0} 张原图`), text(`${count} 张结果`), text(new Date(task.updatedAt || task.createdAt).toLocaleString()));
  const previews = document.createElement("div"); previews.className = "previews";
  for (const item of (task.results || []).slice(0, 4)) { const img = document.createElement("img"); img.src = item.sourceImage; img.loading = "lazy"; previews.append(img); }
  const actions = document.createElement("div"); actions.className = "actions";
  const open = document.createElement("button"); open.className = "primary"; open.textContent = "打开任务"; open.addEventListener("click", () => chrome.tabs.create({ url: `${chrome.runtime.getURL("batch.html")}?task=${encodeURIComponent(task.taskId)}` }));
  const remove = document.createElement("button"); remove.textContent = "删除"; remove.disabled = ["running", "paused"].includes(task.status); remove.title = remove.disabled ? "请先取消任务再删除" : "删除任务及本地缓存"; remove.addEventListener("click", async () => { if (!confirm("删除该任务及本地图片缓存？")) return; await chrome.runtime.sendMessage({ type: "clearBatch", taskId: task.taskId }); await refresh(); });
  actions.append(open, remove); card.append(title, meta, previews, actions); return card;
}

async function cleanOldTasks() {
  const cutoff = Date.now() - Number($("#cleanAge").value) * 86400000;
  const removable = tasks.filter((task) => ["done", "cancelled"].includes(task.status) && (task.updatedAt || task.createdAt) < cutoff);
  for (const task of removable) await chrome.runtime.sendMessage({ type: "clearBatch", taskId: task.taskId });
  await refresh();
}

function emptyState() { const node = document.createElement("div"); node.className = "empty"; node.textContent = "暂无批量任务"; return node; }
function text(value) { const node = document.createElement("span"); node.textContent = value; return node; }
function statusText(value) { return ({ running:"运行中", paused:"已暂停", done:"已完成", cancelled:"已取消" })[value] || value; }
function formatBytes(value) { if (!value) return "0 B"; const units = ["B","KB","MB","GB"]; const index = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1); return `${(value / 1024 ** index).toFixed(index ? 1 : 0)} ${units[index]}`; }
