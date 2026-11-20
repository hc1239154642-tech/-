const $ = (selector) => document.querySelector(selector);
let logs = [], health = {};
init();

async function init() {
  $("#statusFilter").addEventListener("change", renderLogs);
  $("#clearLogs").addEventListener("click", clearLogs);
  $("#copyLogs").addEventListener("click", copyLogs);
  $("#exportLogs").addEventListener("click", exportLogs);
  await refresh();
}

async function refresh() { const stored = await chrome.storage.local.get(["diagnosticLogs", "engineHealth"]); logs = stored.diagnosticLogs || []; health = stored.engineHealth || {}; renderHealth(); renderLogs(); }
function renderHealth() { const values = Object.entries(health).sort((a,b) => (b[1].attempts || 0) - (a[1].attempts || 0)); $("#healthGrid").replaceChildren(...(values.length ? values.map(([id,item]) => { const rate = item.attempts ? Math.round(item.successes / item.attempts * 100) : 0; const card=document.createElement("div"); card.className="health"; const title=document.createElement("b"); title.textContent=item.engineName || id; const info=document.createElement("span"); info.textContent=`成功率 ${rate}% · ${item.successes || 0}/${item.attempts || 0} · 平均 ${Math.round((item.totalDurationMs || 0)/(item.attempts || 1))}ms · 平均结果 ${Math.round((item.totalResults || 0)/(item.attempts || 1))}`; const last=document.createElement("span"); last.textContent=item.lastStatus === "failed" ? `最近失败：${item.lastError || "未知"}` : `最近成功：${item.lastSuccessAt ? new Date(item.lastSuccessAt).toLocaleString() : "无"}`; const bar=document.createElement("div"); bar.className="bar"; const fill=document.createElement("i"); fill.style.width=`${rate}%`; bar.append(fill); card.append(title,info,last,bar); return card; }) : [empty("暂无引擎健康数据")])); }
function renderLogs() { const filter=$("#statusFilter").value; const values=logs.filter((item)=>filter==="all"||item.status===filter); $("#logList").replaceChildren(...(values.length ? values.map((item)=>{const row=document.createElement("div");row.className=`log ${item.status}`;const time=document.createElement("small");time.textContent=new Date(item.createdAt).toLocaleString();const engine=document.createElement("b");engine.textContent=item.engineName||item.engineId;const result=document.createElement("span");result.textContent=item.status==="success"?`成功 · ${item.count} 张`:`失败 · ${item.stage}`;const detail=document.createElement("span");const m=item.metrics||{};const countText=["rawImages","visibleImages","mediaCards","cssMedia","embeddedYandex","parsed","merged"].filter(k=>Number.isFinite(m[k])).map(k=>k+"="+m[k]).join(" · ");detail.textContent=`${item.durationMs}ms · ${item.diagnosis||item.stage||"UNKNOWN"}${countText?" · "+countText:""}${item.error?" · "+item.error:""}`;row.append(time,engine,result,detail);return row;}) : [empty("暂无匹配日志")])); }
async function clearLogs(){if(!confirm("清空全部诊断日志和健康统计？"))return;await chrome.storage.local.set({diagnosticLogs:[],engineHealth:{}});await refresh();}
async function copyLogs(){const text=logs.slice(0,100).map((item)=>`${new Date(item.createdAt).toISOString()} ${item.engineName} ${item.stage} ${item.status} ${item.durationMs}ms ${item.count} ${item.diagnosis||""} ${JSON.stringify(item.metrics||{})} ${item.error||""}`).join("\n");await navigator.clipboard.writeText(text);}
function exportLogs(){const data={exportedAt:new Date().toISOString(),health,logs};const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));chrome.downloads.download({url,filename:`镜搜诊断-${new Date().toISOString().slice(0,10)}.json`,saveAs:true}).finally(()=>setTimeout(()=>URL.revokeObjectURL(url),30000));}
function empty(text){const node=document.createElement("div");node.className="empty";node.textContent=text;return node;}
