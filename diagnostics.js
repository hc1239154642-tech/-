const $ = (selector) => document.querySelector(selector);
let logs = [], health = {}, traces = [];
init();

async function init() {
  $("#statusFilter").addEventListener("change", renderLogs);
  $("#clearLogs").addEventListener("click", clearLogs);
  $("#copyLogs").addEventListener("click", copyLogs);
  $("#exportLogs").addEventListener("click", exportLogs);
  $("#exportBugChain").addEventListener("click", exportBugChain);
  $("#bugTaskFilter").addEventListener("change",renderBugChains);
  await refresh();
}

async function refresh() {
 const stored=await chrome.storage.local.get(["diagnosticLogs","engineHealth","diagnosticTraceEvents"]);
 logs=Array.isArray(stored.diagnosticLogs)?stored.diagnosticLogs:[];
 health=stored.engineHealth||{};
 traces=Array.isArray(stored.diagnosticTraceEvents)?stored.diagnosticTraceEvents:[];
 renderHealth();renderRecentHealth();renderPerformance();renderTaskPicker();renderBugChains();renderLogs();
}
function renderHealth() { const values = Object.entries(health).sort((a,b) => (b[1].attempts || 0) - (a[1].attempts || 0)); $("#healthGrid").replaceChildren(...(values.length ? values.map(([id,item]) => { const rate = item.attempts ? Math.round(item.successes / item.attempts * 100) : 0; const card=document.createElement("div"); card.className="health"; const title=document.createElement("b"); title.textContent=item.engineName || id; const info=document.createElement("span"); const firstResultInfo=item.firstResultSamples?` · 首批平均 ${Math.round((item.totalFirstResultMs||0)/item.firstResultSamples)}ms`:""; info.textContent=`实际图片命中率 ${rate}% · ${item.successes || 0}/${item.attempts || 0} · 平均 ${Math.round((item.totalDurationMs || 0)/(item.attempts || 1))}ms · 平均新增 ${Math.round((item.totalResults || 0)/(item.attempts || 1))} 张${firstResultInfo}`+(item.legacyBeforeHitPolicy?.attempts?" · 旧口径统计已分离":""); const last=document.createElement("span"); last.textContent=item.lastStatus==="failed"?`最近失败：${item.lastError||"未知"}`:item.lastStatus==="partial"?"最近部分采集完成":item.lastStatus==="no-results"?"最近完成但无实际新增图片":`最近真实命中：${item.lastSuccessAt?new Date(item.lastSuccessAt).toLocaleString():"无"}`; const bar=document.createElement("div"); bar.className="bar"; const fill=document.createElement("i"); fill.style.width=`${rate}%`; bar.append(fill); card.append(title,info,last,bar); return card; }) : [empty("暂无引擎健康数据")])); }
function renderRecentHealth(){
 const rows=JingSouEngineHealth.summarize(logs);
 const stateLabels={"insufficient":"样本不足","blocked-observed":"观察到访问限制","degraded-observed":"观察到多次失败","healthy-observed":"样本内全部命中","mixed-observed":"结果混合"};
 const failureLabels={cancelled:"任务取消或上下文变化",blocked:"登录／验证／权限限制",navigation:"导航或网络",upload:"上传交接",result:"结果等待",collection:"结果采集",unknown:"未分类"};
 const cards=rows.map(item=>{
  const card=document.createElement("div");card.className="health";
  const title=document.createElement("b");title.textContent=health[item.engineId]?.engineName||item.engineId;
  const status=document.createElement("span");status.textContent=stateLabels[item.state]+" · "+item.attempts+" 次终态记录";
  const count=document.createElement("span");const c=item.counts;
  count.textContent="完整命中 "+c.success+" · 部分 "+c.partial+" · 无新增 "+c.empty+" · 失败 "+c.failed+" · 受限 "+c.blocked+" · 取消 "+c.cancelled;
  const timing=document.createElement("span");
  timing.textContent="完整命中占全部记录 "+Math.round(item.fullHitRate*100)+"% · 平均耗时 "+item.avgDurationMs+"ms"+(item.firstSamples?" · 首批平均 "+item.avgFirstResultMs+"ms（"+item.firstSamples+"次）":" · 无首批耗时证据");
  const failure=document.createElement("span");failure.textContent=Object.entries(item.failures).map(([k,n])=>(failureLabels[k]||"未分类")+" "+n).join(" · ")||"无已记录失败分类";
  card.append(title,status,count,timing,failure);return card;
 });
 $("#recentHealthGrid").replaceChildren(...(cards.length?cards:[empty("暂无新口径终态记录；旧日志保留，不自动转换为本轮统计。")]));
}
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
function bugReport(taskId=""){
 const report=JingSouBugChain.buildReport({
  events:traces,logs,health,taskId,version:chrome.runtime.getManifest().version,limit:150
 });
 if(!globalThis.JingSouRC6Triage)return report;
 return {...report,triageSchema:"jingsou-rc6-triage-v1",chains:report.chains.map(chain=>({
  ...chain,rc6Triage:JingSouRC6Triage.triage(chain)
 }))};
}
function renderTaskPicker(){
 const select=$("#bugTaskFilter"),previous=select.value;
 const items=[...traces,...logs].filter(x=>x?.taskId&&x.createdAt).sort((a,b)=>b.createdAt-a.createdAt);
 const ids=[...new Set(items.map(x=>JingSouBugChain.token(x.taskId,80)))].filter(Boolean).slice(0,30);
 const options=[new Option("全部任务",""),...ids.map(id=>{
   const one=items.find(x=>x.taskId===id);
   return new Option("任务 "+id.slice(0,8)+" · "+new Date(one.createdAt).toLocaleString(),id);
 })];
 select.replaceChildren(...options);
 select.value=ids.includes(previous)?previous:"";
}
function renderBugChains(){
 const report=bugReport($("#bugTaskFilter").value);
 const cards=report.chains.slice(0,30).map(chain=>{
   const row=document.createElement("div");
   row.className="bug-chain";
   const title=document.createElement("b");
   title.textContent="任务 "+chain.taskId.slice(0,8)+" · "+chain.engineId+
     " · "+chain.finalStatus+" · "+chain.eventCount+" 个阶段节点";
   const context=document.createElement("small");
   context.textContent=chain.failureCount?"故障 "+chain.failureCount+" 次 · 历史去重约 "+
     chain.estimatedDistinctFailureRecords+" 条 · 本次操作故障 "+
     chain.latestOperationFailureRecords+" 条 · 首次阶段 "+
     chain.failureStage+" · 分类 "+(chain.errorCode||"未分类"):"本链无已识别失败";
   const detail=document.createElement("div");
   detail.className="bug-steps";
   detail.textContent=chain.timeline.slice(-15).map(item=>
     new Date(item.createdAt).toLocaleTimeString()+" "+item.stage+
     " ["+item.status+"] "+item.count+" 张"+
     (item.durationMs?" · "+item.durationMs+"ms":"")+
     (item.errorCode?" · "+item.errorCode:"")).join(" → ");
   const triage=chain.rc6Triage||globalThis.JingSouRC6Triage?.triage(chain);
   const guidance=document.createElement("small");
   guidance.className="diagnostic-rc6-guidance";
   guidance.textContent=triage?"归因提示 · "+triage.level+" · "+
     triage.diagnosticHint:"归因模块暂不可用";
   row.append(title,context,guidance,detail);
   return row;
 });
 $("#bugChainList").replaceChildren(...(cards.length?cards:[
   empty("暂无阶段链。运行一次搜索后会自动记录，无须上传图片或搜索内容。")
 ]));
}
function downloadDiagnosticFile(data,name){
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json;charset=utf-8"}));
 return Promise.resolve(chrome.downloads.download({url,filename:name,saveAs:true,conflictAction:"uniquify"}))
   .finally(()=>setTimeout(()=>URL.revokeObjectURL(url),30000));
}
function exportBugChain(){
 const report=bugReport($("#bugTaskFilter").value);
 const status=$("#bugExportStatus");
 if(!report.chains.length){status.textContent="没有可导出的任务阶段记录";return;}
 const button=document.querySelector("#exportBugChain");
 if(button?.disabled)return;
 if(button)button.disabled=true;
 status.textContent="正在保存并核对脱敏 Bug 链文件名…";
 JingSouBugChain.saveReport(report).then(saved=>{
   status.textContent=saved.matched
     ?"Bug 链已保存并核对文件名："+saved.actual+" · "+report.summary.engineChains+" 条引擎链，"+report.summary.failures+" 条含故障"
     :"Bug 链已保存，但实际文件名不符合约定："+saved.actual+"；应为 "+saved.expected+"。请检查浏览器或下载管理扩展。";
 }).catch(()=>{
   status.textContent="Bug 链保存或文件名核验未完成；请检查浏览器下载记录，日志仍保存在本机。";
 }).finally(()=>{if(button)button.disabled=false;});
}
function renderLogs() { const filter=$("#statusFilter").value; const values=logs.filter((item)=>filter==="all"||item.status===filter); $("#logList").replaceChildren(...(values.length ? values.map((item)=>{const row=document.createElement("div");row.className=`log ${item.status}`;const time=document.createElement("small");time.textContent=new Date(item.createdAt).toLocaleString();const engine=document.createElement("b");engine.textContent=item.engineName||item.engineId;const result=document.createElement("span");result.textContent=item.status==="success"?`命中 · ${item.count} 张`:item.status==="partial"?`部分采集 · ${item.count} 张`:item.status==="no-results"?"执行完成 · 无图片命中":`失败 · ${item.stage}`;const detail=document.createElement("span");const m=item.metrics||{};const labels={rawImages:"原始图",visibleImages:"可见图",mediaCards:"卡片",cssMedia:"CSS图",embeddedYandex:"Yandex内嵌",parsed:"解析",merged:"合并",fileInputs:"文件控件",eligibleInputs:"可用控件",rankedInputs:"候选控件",entryControls:"入口控件",handoffAttempted:"交接尝试",fileInputAccepted:"文件已接收",probeComplete:"探针完整",probeIncomplete:"探针不完整",excludedCrossOriginFrames:"排除跨域帧",excludedUnreadableFrames:"不可读帧",excludedFrames:"排除帧",googleUploadModalCount:"Google上传窗",googleUploadModalTriggerCount:"上传触发器",googleUploadModalScoped:"上传窗已绑定",googleUploadModalInputAssociated:"文件控件已关联",firstResultMs:"首批响应",firstBatchParsed:"首批解析",firstBatchAdded:"首批新增",firstBatchCollectionMs:"首批采集",lastBatchDurationMs:"最近批次",totalSearchMs:"总耗时",totalPages:"页数"};const timingKeys=new Set(["firstResultMs","firstBatchCollectionMs","lastBatchDurationMs","totalSearchMs"]);const countText=Object.entries(labels).filter(([key])=>Number.isFinite(m[key])).map(([key,label])=>label+"="+m[key]+(timingKeys.has(key)?"ms":"")).join(" · ");detail.textContent=`${item.durationMs}ms · ${item.diagnosis||item.stage||"UNKNOWN"}${countText?" · "+countText:""}${item.error?" · "+item.error:""}`;row.append(time,engine,result,detail);return row;}) : [empty("暂无匹配日志")])); }
async function clearLogs(){
 if(!confirm("清空全部诊断日志、Bug 链和健康统计？"))return;
 await chrome.storage.local.set({diagnosticLogs:[],diagnosticTraceEvents:[],engineHealth:{}});
 await refresh();
}
async function copyLogs(){
 const safe=logs.slice(0,100).map(JingSouBugChain.normalizeLog);
 const content=safe.map(item=>new Date(item.createdAt).toISOString()+" "+item.engineId+
   " "+item.stage+" "+item.status+" "+item.durationMs+"ms "+item.count+
   " "+item.errorCode+" "+JSON.stringify(item.metrics)).join("\n");
 await navigator.clipboard.writeText(content);
}
function exportLogs(){
 const report=bugReport();
 const data={schema:"jingsou-diagnostics-sanitized-v1",exportedAt:new Date().toISOString(),
   health:report.health,recentHealth:JingSouEngineHealth.summarize(logs),logs:logs.slice(0,500).map(JingSouBugChain.normalizeLog)};
 downloadDiagnosticFile(data,"镜搜诊断脱敏-"+new Date().toISOString().slice(0,10)+".json")
   .catch(()=>{ $("#bugExportStatus").textContent="诊断 JSON 下载请求失败";});
}
function empty(text){const node=document.createElement("div");node.className="empty";node.textContent=text;return node;}
