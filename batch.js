let task = null,refreshEpoch=0,batchSelectionAnchor=null,batchDownloadBusy=false,batchExportBusy=false;
const selected = new Set();
function batchScope(t){return t?JSON.stringify([t.taskId,t.createdAt]):null;}
function batchResultIdentity(x){return JSON.stringify([x?.resultId||'',x?.engineId||'',x?.url||'',x?.originalUrl||'',x?.sourcePage||'',x?.downloadUrl||'']);}
function batchSelectionRows(t){const rows=t?.results.flatMap(item=>(item.images||[]).map((image,i)=>({key:`${item.index}:${i}`,identity:batchResultIdentity(image),image})))||[],counts=new Map();for(const row of rows)counts.set(row.key,(counts.get(row.key)||0)+1);return rows.filter(row=>counts.get(row.key)===1);}
const $ = (selector) => document.querySelector(selector);
const keepAlivePort = chrome.runtime.connect({ name: "batch-task" });
setInterval(() => keepAlivePort.postMessage({ type: "ping" }), 20000);
init();

async function init() {
  chrome.storage.onChanged.addListener((changes, area) => { if (area === "local" && changes.batchTaskSignal?.newValue) refreshTask(); });
  await refreshTask();
  $("#exportHtml").addEventListener("click", exportHtml);
  $("#pauseTask").addEventListener("click", () => control("pauseBatch"));
  $("#resumeTask").addEventListener("click", () => control("resumeBatch"));
  $("#cancelTask").addEventListener("click", () => control("cancelBatch"));
  $("#selectAll").addEventListener("click", () => { allResults().forEach(({ key }) => selected.add(key)); batchSelectionAnchor=null; updateSelection(); });
  $("#invertSelection").addEventListener("click", () => { allResults().forEach(({ key }) => selected.has(key) ? selected.delete(key) : selected.add(key)); batchSelectionAnchor=null; updateSelection(); });
  $("#clearSelection").addEventListener("click", () => { selected.clear(); batchSelectionAnchor=null; updateSelection(); });
  $("#downloadSelected").addEventListener("click", downloadSelected);
  $("#batchFormat").addEventListener("change", (event) => chrome.storage.local.set({ downloadFormat: event.target.value }));
  chrome.storage.local.get("downloadFormat").then(({ downloadFormat }) => { $("#batchFormat").value = downloadFormat || "original"; });
  bindBoxSelection();
}

async function refreshTask() {
 const epoch=++refreshEpoch,taskId=new URLSearchParams(location.search).get("task");
 try{const next=taskId?await JingsouTaskDB.get(taskId):null;if(epoch===refreshEpoch)updateTask(next);}
 catch(error){if(epoch===refreshEpoch)$("#summary").textContent="读取批量任务失败："+String(error?.message||error);}
}
async function control(type, extra = {}) { if (!task) return;const owner=task,scope=batchScope(owner); try { const reply=await chrome.runtime.sendMessage({ type, ...extra, taskId:owner.taskId,createdAt:owner.createdAt }); if(!reply?.ok)throw Error(reply?.error||"操作未确认"); await refreshTask(); }catch(error){await refreshTask();if(batchScope(task)===scope)$("#summary").textContent+=" · "+error.message;} }

function updateTask(next) {
  if(!next){task=null;selected.clear();batchSelectionAnchor=null;$("#batchDownloadStatus").textContent="";$("#taskList").replaceChildren();for(const id of ["pauseTask","resumeTask","cancelTask","exportHtml","downloadSelected"])$("#"+id).disabled=true;$("#summary").textContent="批量任务不存在或已删除";updateSelection();return;}
  const requested = new URLSearchParams(location.search).get("task");
  if (requested && next.taskId !== requested) return;
  if(batchScope(task)!==batchScope(next)){selected.clear();batchSelectionAnchor=null;$("#batchDownloadStatus").textContent="";}
  else{const before=new Map(batchSelectionRows(task).map(x=>[x.key,x.identity])),after=new Map(batchSelectionRows(next).map(x=>[x.key,x.identity]));for(const key of selected)if(!before.has(key)||before.get(key)!==after.get(key))selected.delete(key);}
  if(batchSelectionAnchor&&!batchSelectionRows(next).some(row=>row.key===batchSelectionAnchor.key&&row.identity===batchSelectionAnchor.identity))batchSelectionAnchor=null;
  task = next;
  const completed = task.results.filter((item) => item.status === "done").length;
  const count = task.results.reduce((sum, item) => sum + (item.images?.length || 0), 0);
  const hasPartial = task.results.some(item=>Object.values(item.engineStatuses||{}).some(e=>e.status==="partial"||e.status==="failed"));
  const stateText = { done: hasPartial?"已处理（含部分结果或失败）":"已完成", paused: "已暂停", cancelled: "已取消", running: "正在运行" }[task.status] || task.status;
  $("#summary").textContent = `${stateText} · ${completed}/${task.total} ${task.kind==="keyword"?"个关键词":"张原图"} · 共找到 ${count} 张结果${task.pauseReason?" · "+task.pauseReason:""}`;
  $("#pauseTask").disabled = task.status !== "running";
  $("#resumeTask").disabled = task.status !== "paused";
  $("#cancelTask").disabled = task.status === "done" || task.status === "cancelled";
  $("#exportHtml").disabled = batchExportBusy||!task.results.some((item) => item.images?.length);
  $("#taskList").replaceChildren(...task.results.map(renderItem));
  updateSelection();
}

function renderItem(item) {
  const section = document.createElement("section"); section.className = "task";
  const source = document.createElement("div"); source.className = "source";
  const image = document.createElement("img");
  if (task.kind === "keyword") { image.hidden = true; source.classList.add("keyword-source"); }
  else image.src = item.sourceImage;
  const name = document.createElement("b"); name.textContent = item.fileName;
  const status = document.createElement("span"); status.textContent = item.status === "done" ? `${Object.values(item.engineStatuses||{}).some(e=>e.status==="partial"||e.status==="failed")?"已处理（含部分或失败）":"完成"} · ${item.images.length} 张结果` : item.status === "searching" ? "后台搜索中…" : "等待处理";
  const retry = document.createElement("button"); retry.textContent = task.kind === "keyword" ? "重新搜索此词" : "重新搜索此图"; retry.disabled = item.status === "searching" || task.status === "running"; retry.addEventListener("click", () => {if(batchScope(task)===ownerScope)void control("retryBatchItem",{index:item.index});});
  const ownerScope=batchScope(task),ownerTask=task.taskId,ownerCreated=task.createdAt;
  const gallery=document.createElement("button");gallery.textContent=task.kind==="keyword"?"查看此词搜索图集（快照）":"查看此图搜索图集（快照）";gallery.hidden=!["image","keyword"].includes(task.kind);
  gallery.addEventListener("click",async()=>{if(gallery.disabled||batchScope(task)!==ownerScope)return;gallery.disabled=true;try{const response=await chrome.runtime.sendMessage({type:"openBatchItemGallery",taskId:ownerTask,createdAt:ownerCreated,index:item.index});if(!response?.ok)throw Error(response?.error||"打开图集未确认");}catch(error){if(batchScope(task)===ownerScope)$("#summary").textContent="打开图集失败："+error.message;}finally{gallery.disabled=false;}});
  source.append(image, name, status, retry,gallery);
  const content = document.createElement("div");
  const engines = document.createElement("div"); engines.className = "engines";
  for (const [engineId,value] of Object.entries(item.engineStatuses || {})) { const tag = document.createElement("span"); tag.className = `engine ${value.status}`; tag.textContent = `${value.name} · ${label(value,engineId,item)}`; engines.append(tag); }
  const results = document.createElement("div"); results.className = "results";
  if (item.images?.length) results.append(...item.images.slice(0, 120).map((result, imageIndex) => { const key = `${item.index}:${imageIndex}`; const link = document.createElement("a"); link.className = "result"; link.dataset.key = key; link.href = result.originalUrl || result.url; link.target = "_blank"; link.classList.toggle("selected", selected.has(key)); link.addEventListener("click", (event) => { event.preventDefault(); selectBatchCard(ownerScope,key,batchResultIdentity(result),event.shiftKey); }); const img = document.createElement("img"); img.src = result.url; img.loading = "lazy"; img.referrerPolicy = "no-referrer"; link.append(img); return link; }));
  else { const empty = document.createElement("div"); empty.className = "empty"; empty.textContent = item.status === "searching" ? "结果将实时显示在这里" : "暂无结果"; results.append(empty); }
  content.append(engines, results); section.append(source, content); return section;
}

function batchEngineRuntime(value,engineId,item,owner=task){
 const manager=value?.managerJob,runtime=manager?.runtime;
 if(!owner||!item||manager?.version!==1||manager.runtimeVersion!==2||runtime?.version!==2||
    manager.batchTaskId!==owner.taskId||manager.batchGeneration!==owner.createdAt||manager.itemIndex!==item.index||
    manager.engineId!==engineId||runtime.taskId!==owner.taskId||runtime.taskCreatedAt!==owner.createdAt||
    runtime.itemIndex!==item.index||runtime.engineId!==engineId||runtime.attemptId!==manager.attemptId||
    runtime.managerTaskId!==manager.managerTaskId||runtime.managerGeneration!==manager.managerGeneration||
    runtime.region!==(manager.region??null)||!Array.isArray(runtime.evidenceRefs)||runtime.evidenceRefs.length>128)return null;
 return runtime;
}
function label(value,engineId,item) {
 const runtime=batchEngineRuntime(value,engineId,item);
 if(runtime){
  const labels={queued:"排队中",preparing:"准备中",uploading:"上传中","handoff-uncertain":"上传回执待核验",
   "waiting-result":"等待结果页","result-timeout":"结果页超时",collecting:"采集中",partial:"部分完成",
   succeeded:"已完成",paused:"已暂停",recovering:"恢复校验中",interrupted:"已中断·需手动继续",
   failed:"失败",cancelled:"已取消"};
  const evidence=runtime.evidenceRefs.filter(row=>row&&["source-input","committed-image-set","staged-image-set","upload-receipt","download-verification","original-file"].includes(row.kind)&&typeof row.sha256==="string"&&/^[a-f0-9]{64}$/i.test(row.sha256)).length;
  const pageBound=Number.isInteger(runtime.tabId)&&typeof runtime.documentId==="string"&&runtime.documentId;
  return (labels[runtime.state]||"状态待核对")+(evidence?` · 证据链 ${evidence} 项`:"")+(pageBound?" · 页面已绑定":"");
 }
 return value.status === "done" ? `${value.count || 0} 张` : value.status === "failed" ? "失败" :
  value.status === "partial" ? `部分 · ${value.count||0} 张` : value.status === "searching" ? "搜索中" :
  value.status === "interrupted" ? "已中断·需手动继续" : "等待";
}

function allResults() { return batchSelectionRows(task); }
function selectBatchCard(ownerScope,key,identity,shift=false){
  if(!task||batchScope(task)!==ownerScope)return;
  const rows=allResults(),byKey=new Map(rows.map(row=>[row.key,row]));
  if(byKey.get(key)?.identity!==identity)return;
  const visible=[...new Set(Array.from(document.querySelectorAll(".result[data-key]"),node=>node.dataset.key))].filter(k=>byKey.has(k));
  if(!visible.includes(key))return;
  const anchor=batchSelectionAnchor;
  const anchorKey=anchor&&byKey.get(anchor.key)?.identity===anchor.identity?anchor.key:null;
  const next=JingSouGallerySelection.apply(selected,visible,anchorKey,key,shift);
  selected.clear();for(const id of next.selected)selected.add(id);
  batchSelectionAnchor=next.anchorId?{key:next.anchorId,identity:byKey.get(next.anchorId).identity}:null;
  updateSelection();
}
function updateSelection() { $("#downloadSelected").disabled=batchDownloadBusy||!selected.size;const nodes=Array.from(document.querySelectorAll(".result[data-key]")),visible=new Set(nodes.map(node=>node.dataset.key)),hidden=[...selected].filter(key=>!visible.has(key)).length; $("#selectedCount").textContent = `已选 ${selected.size} 张${hidden?`（含未展示 ${hidden} 张）`:""}`; nodes.forEach((node) => node.classList.toggle("selected", selected.has(node.dataset.key))); }
async function downloadSelected() {
  if(!task||batchDownloadBusy)return;
  const scope=batchScope(task),taskId=task.taskId;
  const snapshot=allResults().filter(row=>selected.has(row.key));
  if(!snapshot.length||snapshot.length!==selected.size)return;
  const matches=rows=>{const map=new Map(rows.map(row=>[row.key,row]));return snapshot.every(row=>map.get(row.key)?.identity===row.identity);};
  const current=()=>batchScope(task)===scope;
  const sameSelection=()=>current()&&selected.size===snapshot.length&&snapshot.every(row=>selected.has(row.key))&&matches(allResults());
  const status=$("#batchDownloadStatus");
  batchDownloadBusy=true;updateSelection();status.textContent="正在核对 "+snapshot.length+" 张图片…";
  try{
    const fresh=await JingsouTaskDB.get(taskId);
    if(!current())return;
    if(batchScope(fresh)!==scope||!sameSelection()||!matches(batchSelectionRows(fresh))){
      status.textContent="图片或选择已变化，本次未提交下载";return;
    }
    const response=await chrome.runtime.sendMessage({type:"downloadImages",images:snapshot.map(row=>row.image)});
    if(!current())return;
    if(!response?.ok){status.textContent=response?.error||"下载请求未确认";return;}
    status.textContent="本次 "+snapshot.length+" 张：已提交 "+(response.queued??response.count??0)+"，失败 "+(response.failed||0)+"，跳过重复 "+(response.skippedDuplicates||0)+"；完成情况见下载记录";
  }catch(error){if(current())status.textContent="下载请求失败："+String(error?.message||error);}
  finally{batchDownloadBusy=false;updateSelection();}
}
function bindBoxSelection() {
  const list=$("#taskList"),box=$("#selectionBox");
  let gesture=null;
  const cards=()=>Array.from(list.querySelectorAll(".result[data-key]"));
  const clear=()=>{
    if(gesture)for(const node of gesture.cards)node.classList.remove("box-hit");
    for(const node of cards())node.classList.remove("box-hit");
    box.style.display="none";gesture=null;
  };
  const current=()=>gesture&&gesture.task===task&&gesture.cards.every(node=>list.contains(node));
  const finish=(event,canceled=false)=>{
    if(!gesture||event.pointerId!==gesture.pointerId)return;
    if(!canceled&&gesture.dragging&&current()){
      const keys=new Set(allResults().map(row=>row.key));
      for(const node of gesture.cards)if(node.classList.contains("box-hit")&&keys.has(node.dataset.key))selected.add(node.dataset.key);
      batchSelectionAnchor=null;updateSelection();
    }
    clear();
  };
  list.addEventListener("pointerdown",event=>{
    if(!task||gesture||event.button!==0||event.isPrimary===false||event.target.closest(".result,button,a,input,select,textarea,label,[role=button]"))return;
    gesture={pointerId:event.pointerId,task,cards:cards(),x:event.clientX,y:event.clientY,dragging:false};
  });
  document.addEventListener("pointermove",event=>{
    if(!gesture||event.pointerId!==gesture.pointerId)return;
    if(!current()){clear();return;}
    if(!gesture.dragging&&Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y)<6)return;
    gesture.dragging=true;box.style.display="block";event.preventDefault();
    const {x,y}=gesture,left=Math.min(x,event.clientX),top=Math.min(y,event.clientY);
    Object.assign(box.style,{left:left+"px",top:top+"px",width:Math.abs(event.clientX-x)+"px",height:Math.abs(event.clientY-y)+"px"});
    for(const node of gesture.cards)node.classList.toggle("box-hit",JingSouGallerySelection.intersects(node.getBoundingClientRect(),{x1:x,y1:y,x2:event.clientX,y2:event.clientY}));
  });
  document.addEventListener("pointerup",event=>finish(event));
  document.addEventListener("pointercancel",event=>finish(event,true));
  window.addEventListener("blur",clear);
}

async function exportHtml() {
  if (!task||batchExportBusy||!task.results.some(item=>item.images?.length)) return;
  batchExportBusy=true;
  const snapshot=task,scope=batchScope(task);
  const button = $("#exportHtml");
  button.disabled = true; button.textContent = "正在准备离线图片…";
  try{
  let canEmbed = false;
  try { canEmbed = await chrome.permissions.request({ origins: ["http://*/*", "https://*/*"] }); } catch {}
  if(batchScope(task)!==scope)return;
  // Reports are opened outside the extension CSP. Never serialize executable
  // navigation schemes or arbitrary data types from collected image metadata.
  const webUrl=value=>typeof value==="string"&&/^https?:\/\/[^\s<>"'\\]+$/i.test(value)?value:"";
  const raster=value=>typeof value==="string"&&/^data:image\/(?:png|jpeg|gif|webp|bmp|avif);base64,[a-z0-9+/]+={0,2}$/i.test(value)?value:"";
  const imageUrl=value=>webUrl(value)||raster(value);
  const previewSource=image=>imageUrl(image?.url)||imageUrl(image?.originalUrl);
  const allImages = snapshot.results.flatMap((item) => item.images || []);
  const sources=[...new Set(allImages.map(previewSource).filter(Boolean))].slice(0,500);
  const embedded = new Map();
  if (canEmbed) {
    let next = 0, finished = 0;
    await Promise.all(Array.from({ length: Math.min(4,sources.length) }, async () => {
      while (next < sources.length&&batchScope(task)===scope) {
        const source=sources[next++];embedded.set(source,imageUrl(await fetchAsDataUrl(source))||source);finished++;
        if(batchScope(task)===scope)button.textContent = `正在嵌入 ${finished}/${sources.length}`;
      }
    }));
  }
  if(batchScope(task)!==scope)return;
  const esc = (value) => String(value || "").replace(/[&<>"']/g, (char) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[char]));
  const sections = snapshot.results.map((item) => `<section><h2>${esc(item.fileName)} · ${(item.images||[]).length} 张</h2>${snapshot.kind==="keyword"?"":`<img class="source" src="${esc(imageUrl(item.sourceImage))}">`}<div class="grid">${(item.images||[]).map((image) => { const source=previewSource(image),preview=imageUrl(embedded.get(source))||source,href=webUrl(image.originalUrl)||webUrl(image.url); const dim=n=>Number.isSafeInteger(n)&&n>0?String(n):"?"; return `<a${href?` href="${esc(href)}" target="_blank" rel="noopener noreferrer"`:""}>${preview?`<img src="${esc(preview)}" loading="lazy" referrerpolicy="no-referrer">`:"<span>图片地址不可用</span>"}<span>${esc(image.sourceEngine || "搜索结果")} · ${dim(image.width)}×${dim(image.height)}</span></a>`; }).join("")}</div></section>`).join("");
  const embeddedCount = allImages.filter(image=>raster(embedded.get(previewSource(image))||previewSource(image))).length;
  const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src https: http: data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><meta name="referrer" content="no-referrer"><title>${esc(snapshot.title)}</title><style>body{margin:24px;background:#f5f6fa;font:14px system-ui;color:#20213b}section{margin-bottom:28px;padding:18px;background:#fff;border-radius:12px}.source{width:180px;max-height:150px;object-fit:contain}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin-top:14px}.grid a{color:#333;text-decoration:none}.grid img{display:block;width:100%;height:120px;object-fit:cover;border-radius:7px}.grid span{display:block;padding:5px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}</style><body><h1>${esc(snapshot.title)}</h1><p>导出时间：${new Date().toLocaleString()} · ${canEmbed ? `已内嵌 ${embeddedCount}/${allImages.length} 张缩略图${embeddedCount<allImages.length?"，其余需联网或不可用":""}` : "联网缩略图模式"}</p>${sections}</body></html>`;
  if(batchScope(task)!==scope)return;
  const url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
  try{await chrome.downloads.download({ url, filename: `镜搜批量报告-${new Date().toISOString().slice(0, 10)}.html`, saveAs: true });}
  finally{setTimeout(() => URL.revokeObjectURL(url), 30000);}
  }catch(error){if(batchScope(task)===scope)$("#summary").textContent="导出失败："+String(error?.message||error);}
  finally{batchExportBusy=false;button.disabled=!task?.results.some(item=>item.images?.length);button.textContent="下载离线 HTML 报告";}
}

async function fetchAsDataUrl(url) {
  if (!url || url.startsWith("data:")) return url || "";
  const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), 10000);
  try { const response = await fetch(url, { credentials: "omit", signal: controller.signal }); if (!response.ok) return url; const blob = await response.blob(); if (!blob.type.startsWith("image/") || blob.size > 5 * 1024 * 1024) return url; return await new Promise((resolve) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => resolve(url); reader.readAsDataURL(blob); }); } catch { return url; } finally { clearTimeout(timer); }
}
