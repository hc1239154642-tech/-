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

async function refresh() { const stored = await chrome.storage.local.get(["diagnosticLogs", "engineHealth"]); logs = stored.diagnosticLogs || []; health = stored.engineHealth || {}; renderHealth(); renderPerformance(); renderLogs(); }
function renderHealth() { const values = Object.entries(health).sort((a,b) => (b[1].attempts || 0) - (a[1].attempts || 0)); $("#healthGrid").replaceChildren(...(values.length ? values.map(([id,item]) => { const rate = item.attempts ? Math.round(item.successes / item.attempts * 100) : 0; const card=document.createElement("div"); card.className="health"; const title=document.createElement("b"); title.textContent=item.engineName || id; const info=document.createElement("span"); const firstResultInfo=item.firstResultSamples?` · 首批平均 ${Math.round((item.totalFirstResultMs||0)/item.firstResultSamples)}ms`:""; info.textContent=`成功率 ${rate}% · ${item.successes || 0}/${item.attempts || 0} · 平均 ${Math.round((item.totalDurationMs || 0)/(item.attempts || 1))}ms · 平均结果 ${Math.round((item.totalResults || 0)/(item.attempts || 1))}${firstResultInfo}`; const last=document.createElement("span"); last.textContent=item.lastStatus === "failed" ? `最近失败：${item.lastError || "未知"}` : `最近成功：${item.lastSuccessAt ? new Date(item.lastSuccessAt).toLocaleString() : "无"}`; const bar=document.createElement("div"); bar.className="bar"; const fill=document.createElement("i"); fill.style.width=`${rate}%`; bar.append(fill); card.append(title,info,last,bar); return card; }) : [empty("暂无引擎健康数据")])); }
function renderPerformance(){
 const cutoff=Date.now()-30*24*60*60*1000;
 const grouped=new Map();
 for(const item of logs){
  const metrics=item.metrics||{},first=Number(metrics.firstResultMs)||0;
  // No images => no first result. Old zero-page logs cannot bias latency down.
  if(!Number.isFinite(first)||first<=0||Number(metrics.firstBatchAdded)<=0||
     Number(item.createdAt||0)<cutoff||!item.engineId)continue;
  const browser=["Chrome","Edge"].includes(item.browserFamily)?item.browserFamily:"unknown";
  const strategy=["adaptive-direct","upload-serial"].includes(item.searchStrategy)?item.searchStrategy:"unknown";
  // Never combine different browsers or upload/direct strategies in one A/B bucket.
  const key=JSON.stringify([item.engineId,browser,strategy]);
  if(!grouped.has(key))grouped.set(key,{name:item.engineName||item.engineId,browser,strategy,samples:[]});
  grouped.get(key).samples.push(item);
 }
 const median=values=>{
  const sorted=values.filter(Number.isFinite).sort((a,b)=>a-b);
  if(!sorted.length)return 0;
  const mid=Math.floor(sorted.length/2);
  return sorted.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2;
 };
 const percentile=(values,p)=>{
  const sorted=values.filter(Number.isFinite).sort((a,b)=>a-b);
  return sorted.length?sorted[Math.min(sorted.length-1,Math.ceil(sorted.length*p)-1)]:0;
 };
 const values=[...grouped.values()].map(group=>{
  group.samples.sort((a,b)=>Number(a.createdAt)-Number(b.createdAt));
  group.samples=group.samples.slice(-20);
  const metrics=group.samples.map(x=>x.metrics||{});
  const first=metrics.map(x=>Number(x.firstResultMs)||0).filter(x=>x>0);
  const total=metrics.map(x=>Number(x.totalSearchMs)||0).filter(x=>x>0);
  const added=metrics.map(x=>Number(x.firstBatchAdded)||0);
  const merged=metrics.map(x=>Number(x.merged)||0);
  return {name:group.name,browser:group.browser,strategy:group.strategy,count:first.length,
    firstMedian:median(first),firstP90:percentile(first,.9),totalMedian:median(total),
    firstAddedMedian:median(added),mergedMedian:median(merged)};
 }).sort((a,b)=>b.count-a.count||a.firstMedian-b.firstMedian).slice(0,15);
 const cards=values.map(item=>{
  const card=document.createElement("div");card.className="health";
  const title=document.createElement("b");
  const strategyName=item.strategy==="adaptive-direct"?"自适应直搜":item.strategy==="upload-serial"?"串行上传":"策略未知";
  title.textContent=item.name+" · "+(item.browser==="unknown"?"浏览器未知":item.browser)+" · "+strategyName;
  const timing=document.createElement("span");
  timing.textContent="首批中位 "+Math.round(item.firstMedian)+"ms · P90 "+
    Math.round(item.firstP90)+"ms · 总耗时中位 "+Math.round(item.totalMedian)+"ms";
  const counts=document.createElement("span");
  counts.textContent="首批新增中位 "+Math.round(item.firstAddedMedian)+
    " 张 · 最终合并中位 "+Math.round(item.mergedMedian)+" 张";
  const sample=document.createElement("span");
  sample.textContent=item.count<5?"样本不足（"+item.count+"/5），暂不作速度结论":
    "已达到 5 次样本；仅供趋势参考，未证明图片、网络、账号和地区等条件完全一致";
  card.append(title,timing,counts,sample);return card;
 });
 $("#performanceGrid").replaceChildren(...(cards.length?cards:[empty("暂无首批响应数据；完成真实引擎搜索后自动汇总。")]));
}
function renderLogs() { const filter=$("#statusFilter").value; const values=logs.filter((item)=>filter==="all"||item.status===filter); $("#logList").replaceChildren(...(values.length ? values.map((item)=>{const row=document.createElement("div");row.className=`log ${item.status}`;const time=document.createElement("small");time.textContent=new Date(item.createdAt).toLocaleString();const engine=document.createElement("b");engine.textContent=item.engineName||item.engineId;const result=document.createElement("span");result.textContent=item.status==="success"?`成功 · ${item.count} 张`:`失败 · ${item.stage}`;const detail=document.createElement("span");const m=item.metrics||{};const labels={rawImages:"原始图",visibleImages:"可见图",mediaCards:"卡片",cssMedia:"CSS图",embeddedYandex:"Yandex内嵌",parsed:"解析",merged:"合并",firstResultMs:"首批响应",firstBatchParsed:"首批解析",firstBatchAdded:"首批新增",firstBatchCollectionMs:"首批采集",lastBatchDurationMs:"最近批次",totalSearchMs:"总耗时",totalPages:"页数"};const timingKeys=new Set(["firstResultMs","firstBatchCollectionMs","lastBatchDurationMs","totalSearchMs"]);const countText=Object.entries(labels).filter(([key])=>Number.isFinite(m[key])).map(([key,label])=>label+"="+m[key]+(timingKeys.has(key)?"ms":"")).join(" · ");detail.textContent=`${item.durationMs}ms · ${item.diagnosis||item.stage||"UNKNOWN"}${countText?" · "+countText:""}${item.error?" · "+item.error:""}`;row.append(time,engine,result,detail);return row;}) : [empty("暂无匹配日志")])); }
async function clearLogs(){if(!confirm("清空全部诊断日志和健康统计？"))return;await chrome.storage.local.set({diagnosticLogs:[],engineHealth:{}});await refresh();}
async function copyLogs(){const text=logs.slice(0,100).map((item)=>`${new Date(item.createdAt).toISOString()} ${item.engineName} ${item.stage} ${item.status} ${item.durationMs}ms ${item.count} ${item.diagnosis||""} ${JSON.stringify(item.metrics||{})} ${item.error||""}`).join("\n");await navigator.clipboard.writeText(text);}
function exportLogs(){const data={exportedAt:new Date().toISOString(),health,logs};const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));chrome.downloads.download({url,filename:`镜搜诊断-${new Date().toISOString().slice(0,10)}.json`,saveAs:true}).finally(()=>setTimeout(()=>URL.revokeObjectURL(url),30000));}
function empty(text){const node=document.createElement("div");node.className="empty";node.textContent=text;return node;}
