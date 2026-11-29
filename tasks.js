const $ = (selector) => document.querySelector(selector);
let tasks = [];
init();

async function init() {
  $("#cleanTasks").addEventListener("click", cleanOldTasks);
  $("#refreshRecovery").addEventListener("click",refreshRecovery);
  const outcomes=await Promise.allSettled([refresh(),refreshRecovery()]);if(outcomes[0].status==='rejected'){$("#summary").textContent="批量任务库不可读取；其他恢复记录仍可单独查看。";$("#cleanTasks").disabled=true;}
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

// Read-only authoritative snapshots; an unavailable batch DB must not hide these.
async function refreshRecovery(){
 const grid=$("#recoveryGrid"),status=$("#recoveryStatus");if($("#refreshRecovery").disabled)return;$("#refreshRecovery").disabled=true;grid.replaceChildren();let failures=0,count=0;
 function add(title,detail,path){const card=document.createElement('article');card.className='task-card';const h=document.createElement('h2');h.textContent=title;const p=document.createElement('p');p.textContent=detail;const open=document.createElement('button');open.textContent='打开原工作台';open.onclick=()=>chrome.tabs.create({url:chrome.runtime.getURL(path)});card.append(h,p,open);grid.append(card);count++;}
 try{const all=await chrome.storage.local.get(null);for(const [key,v] of Object.entries(all)){if(!key.startsWith('galleryTask:'))continue;if(typeof v?.taskId!=='string'||!/^[-a-zA-Z0-9_:]{3,180}$/.test(v.taskId)||key!=='galleryTask:'+v.taskId||!Array.isArray(v.images)){failures++;continue;}add('具名图库',v.images.length+' 张 · '+(v.running?'运行中':'已保存；按图库状态人工继续'),'gallery.html?task='+encodeURIComponent(v.taskId));}}catch{failures++;}
 try{const key='resourceHubAlphaV1Pending',raw=(await chrome.storage.local.get(key))[key],row=JingSouPersistentTaskQueue.resourceInput(raw);if(row)add('资源采集检查点',row.progress.completed+'/'+row.progress.total+' 站 · 人工继续','resource/hub.html');else if(raw!=null)failures++;}catch{failures++;}
 try{const key='jingsouV4ReviewGroupsN1',raw=(await chrome.storage.local.get(key))[key];if(raw!=null){if(!Array.isArray(raw.groups))throw Error('invalid review groups');for(const g of raw.groups){const row=JingSouPersistentTaskQueue.reviewInput(g);if(row)add('视觉审查组',row.progress.total+' 条 · 独立未核验记录','visual-v4/index.html?group='+encodeURIComponent(row.ownerId));else failures++;}}}catch{failures++;}
 try{const C=ResourceCollector,rows=C.pausedDraftList((await chrome.storage.local.get(C.LEARN_PAUSED_KEY))[C.LEARN_PAUSED_KEY]);for(const row of rows)add('学习器暂停草稿',row.origin+' · '+new Date(row.at).toLocaleString()+' · 手动打开原网址并重新绑定','resource/learner.html');}catch{failures++;}
 // Reuse the authoritative learner intent validator. Do not acknowledge or replay
 // from this overview: the learner owns the explicit confirmation boundary.
 try{const C=ResourceCollector,rows=C.uploadIntentList((await chrome.storage.local.get(C.LEARN_UPLOAD_KEY))[C.LEARN_UPLOAD_KEY]);for(const row of rows)add('学习器上传待核对',row.origin+' · '+new Date(row.at).toLocaleString()+' · 原工作台人工核对，不自动重传','resource/learner.html');}catch{failures++;}
 try{const row=await ResourceAdaptive.readWorkflowTrialCheckpoint(chrome.storage.local);if(row&&['running','failed'].includes(row.state))add('行为链试运行待核对',row.site+' · '+row.completed+'/'+row.total+' 页 · 未确认；原工作台只读复核或人工核对，不自动重放','resource/hub.html');}catch{failures++;}
 // Presence only: the resource hub validates the outbox checksum and live
 // transaction context. Do not display the snapshot or infer a successful write.
 try{const key=ResourceHistoryOutbox.SLOT,raw=(await chrome.storage.local.get(key))[key];if(raw!=null)add('历史归档待核对','存在补偿记录 · 未核验；请在资源工作台检查提交证据','resource/hub.html');}catch{failures++;}
 let index='';try{const rows=(await JingSouPersistentTaskQueue.list(chrome.storage.local)).entries;index='；任务索引 '+rows.length+' 条（'+rows.filter(x=>x.status==='running').length+' 标记运行中，'+rows.filter(x=>x.requiresUserAction).length+' 需人工操作；仅索引，非运行证明）';}catch{failures++;}
 status.textContent=count+' 个可定位记录'+index+(failures?'；'+failures+' 类记录未确认或损坏，未覆盖原数据':'')+'。仅导航，不自动执行或上传。';$("#refreshRecovery").disabled=false;
}
