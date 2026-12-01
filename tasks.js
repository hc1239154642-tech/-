const $ = (selector) => document.querySelector(selector);
let tasks = [];
init();

async function init() {
  $("#cleanTasks").addEventListener("click", cleanOldTasks);
  $("#refreshRecovery").addEventListener("click", refreshRecovery);
  $("#refreshTasks").addEventListener("click", refresh);
  $("#taskSearch").addEventListener("input", renderTasks);
  $("#taskStatus").addEventListener("change", renderTasks);
  $("#taskSort").addEventListener("change", renderTasks);
  const outcomes=await Promise.allSettled([refresh(),refreshRecovery()]);
  if(outcomes[0].status==='rejected'){
    $("#summary").textContent="批量任务库不可读取；其他恢复记录仍可单独查看。";
    $("#cleanTasks").disabled=true;
  }
}

async function refresh() {
  tasks = (await JingsouTaskDB.list()).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
  const bytes=tasks.reduce((sum,task)=>sum+new Blob([JSON.stringify(task)]).size,0);
  const estimate=await navigator.storage?.estimate?.()||{};
  $("#storageInfo").textContent=`镜搜任务 ${formatBytes(bytes)} · 浏览器已用 ${formatBytes(estimate.usage||0)} / ${formatBytes(estimate.quota||0)}`;
  const counts={
    total:tasks.length,
    running:tasks.filter(task=>task.status==="running").length,
    done:tasks.filter(task=>task.status==="done").length,
    attention:tasks.filter(task=>["paused","failed"].includes(task.status)).length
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

function resultCount(task){return (task.results||[]).reduce((sum,item)=>sum+(Array.isArray(item.images)?item.images.length:0),0);}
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
  const processed=Math.min(total,completed+failed);
  const percent=total?Math.max(0,Math.min(100,Math.round(processed/total*100))):0;
  const count=resultCount(task);
  const meta=document.createElement("div");meta.className="meta";
  meta.append(text(`进度 ${processed}/${total} 张`),text(`结果 ${count} 张`),text(`失败 ${failed} 项`),text(new Date(task.updatedAt||task.createdAt||Date.now()).toLocaleString()));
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
  remove.addEventListener("click",async()=>{if(!confirm("删除该任务及本地图片缓存？"))return;await chrome.runtime.sendMessage({type:"clearBatch",taskId:task.taskId});await refresh();});
  actions.append(open,remove);card.append(heading,meta,progress,previews,actions);return card;
}

async function cleanOldTasks(){
  const cutoff=Date.now()-Number($("#cleanAge").value)*86400000;
  const removable=tasks.filter(task=>["done","cancelled","failed"].includes(task.status)&&(task.updatedAt||task.createdAt)<cutoff);
  for(const task of removable)await chrome.runtime.sendMessage({type:"clearBatch",taskId:task.taskId});
  await refresh();
}

function emptyState(message="暂无批量任务"){const node=document.createElement("div");node.className="empty";node.textContent=message;return node;}
function text(value){const node=document.createElement("span");node.textContent=value;return node;}
function statusText(value){return ({queued:"排队中",running:"运行中",paused:"已暂停",done:"已完成",cancelled:"已取消",failed:"失败"})[value]||"状态未知";}
function formatBytes(value){if(!value)return "0 B";const units=["B","KB","MB","GB"],index=Math.min(Math.floor(Math.log(value)/Math.log(1024)),units.length-1);return `${(value/1024**index).toFixed(index?1:0)} ${units[index]}`;}

async function refreshRecovery(){
  const grid=$("#recoveryGrid"),status=$("#recoveryStatus");
  if($("#refreshRecovery").disabled)return;
  $("#refreshRecovery").disabled=true;grid.replaceChildren();let failures=0,count=0;
  function add(title,detail,path){
    const card=document.createElement("article");card.className="task-card recovery-card";
    const h=document.createElement("h2");h.textContent=title;
    const p=document.createElement("p");p.textContent=detail;
    const open=document.createElement("button");open.textContent="打开原工作台";open.onclick=()=>chrome.tabs.create({url:chrome.runtime.getURL(path)});
    card.append(h,p,open);grid.append(card);count++;
  }
  try{
    const all=await chrome.storage.local.get(null);
    for(const [key,v] of Object.entries(all)){
      if(!key.startsWith("galleryTask:"))continue;
      if(typeof v?.taskId!=="string"||!/^[-a-zA-Z0-9_:]{3,180}$/.test(v.taskId)||key!=="galleryTask:"+v.taskId||!Array.isArray(v.images)){failures++;continue;}
      add("具名图库",v.images.length+" 张 · "+(v.running?"运行中":"已保存；按图库状态人工继续"),"gallery.html?task="+encodeURIComponent(v.taskId));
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
