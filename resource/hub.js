'use strict';
const $=id=>document.getElementById(id), KEY='resourceHubAlphaV1', PENDING=KEY+'Pending', BOOKMARK_TASK='resourceHubBookmarkSearchTaskV1', ARCHIVE_LIMIT=64*1024*1024;let catalogPage=0,pendingTask=null,tree=[],rules={},selected=new Set(),searchPlan=[],searchTargets=new Set(),searchPlanQuery=null,searchPlanSelection=null,searchPlanPage=0,busy=false,loaded=false,snapshotKnown=false,snapshot=null,collectRules={},catalog=[],collection=null,visualScores=new Map(),visualContext=null,visualEpoch=0,photoEvidenceMigrationProposal=null,photoEvidenceMigrationBusy=false;
const status=s=>{$('status').textContent=s;};const elem=(tag,txt)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;return e;};
function photoEvidenceUrlLabel(value){try{const u=new URL(value);return u.origin+u.pathname.slice(0,100);}catch{return '无来源地址';}}
function renderPhotoEvidenceLedger(result){
 const box=$('photoEvidenceRows'),statusBox=$('photoEvidenceStatus');if(!box||!statusBox)return;
 box.replaceChildren();
 statusBox.textContent='权威账本共 '+result.total+' 条；本次回读 '+result.entries.length+' 条。账本损坏或读取失败不会降级为成功。';
 if(!result.entries.length){box.append(elem('p','没有符合筛选条件的照片证据记录。'));return;}
 for(const row of result.entries){
  const card=elem('article'),title=elem('h3',row.engineId+' · '+row.width+' × '+row.height+' · '+row.format);
  const meta=elem('p','状态：'+row.status+'；字节：'+row.byteLength+'；验证时间：'+new Date(row.verifiedAt).toLocaleString());
  const ids=elem('p','任务：'+row.taskId+'；资产：'+row.assetId);
  const digest=elem('p','SHA-256：'+row.sha256);
  const source=elem('p','来源：'+photoEvidenceUrlLabel(row.sourceUrl||row.candidateUrl));
  card.append(title,meta,ids,digest,source);
  if(row.sourceUrl){const a=elem('a','打开来源网页');a.href=row.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';card.append(a);}
  const original=elem('p','原图响应：'+photoEvidenceUrlLabel(row.finalUrl));
  card.append(original);
  const link=elem('a','打开已核验原图');link.href=row.finalUrl;link.target='_blank';link.rel='noopener noreferrer';card.append(link);
  box.append(card);
 }
}
async function refreshPhotoEvidenceLedger(){
 const api=globalThis.JingSouGalleryQuality;
 if(!api?.readPhotoEvidenceLedger)throw Error('照片证据读取接口未加载');
 const taskId=$('photoEvidenceTaskFilter')?.value.trim()||null;
 const result=await api.readPhotoEvidenceLedger(chrome.storage.local,{taskId,limit:100});
 renderPhotoEvidenceLedger(result);
 return result;
}
async function readBookmarkSearchTask(){
 const raw=(await chrome.storage.local.get(BOOKMARK_TASK))[BOOKMARK_TASK];if(raw==null)return null;
 if(!raw||raw.version!==1||typeof raw.taskId!=='string'||!/^[0-9a-f-]{36}$/i.test(raw.taskId)||typeof raw.query!=='string'||!raw.query.trim()||raw.query.length>512||!Number.isSafeInteger(raw.createdAt)||!Array.isArray(raw.targets)||raw.targets.length<1||raw.targets.length>10||!Array.isArray(raw.dispatch)||!['dispatching','opened','partial','collecting','completed','failed'].includes(raw.status))throw Error('书签搜索任务记录损坏');
 if(new Set(raw.targets.map(x=>x?.id)).size!==raw.targets.length||raw.targets.some(x=>!x||typeof x.id!=='string'||!x.id||!['native','google-site'].includes(x.searchMode)))throw Error('书签搜索任务目标损坏');
 return raw;
}
async function writeBookmarkSearchTask(next,expectedTaskId=null){
 return navigator.locks.request(BOOKMARK_TASK,async()=>{
  const prior=await readBookmarkSearchTask();
  if(expectedTaskId&&prior?.taskId!==expectedTaskId)throw Error('书签搜索任务已变化');
  const pending=prior&&(['dispatching','opened','collecting'].includes(prior.status)||prior.status==='partial'&&prior.collectionStatus==='pending');
  if(prior&&prior.taskId!==next.taskId&&pending)throw Error('上一书签搜索任务尚未完成闭环');
  await chrome.storage.local.set({[BOOKMARK_TASK]:next});
  const saved=await readBookmarkSearchTask();if(!saved||JSON.stringify(saved)!==JSON.stringify(next))throw Error('书签搜索任务回读不一致');
  return saved;
 });
}
async function startBookmarkSearchTask(request){
 const task={version:1,taskId:request.taskId,query:request.query,createdAt:Date.now(),
  targets:request.targets.map(x=>({id:x.id,title:x.title,searchMode:x.searchMode})),selectionSignature:searchSelectionKey(),
  dispatch:[],status:'dispatching',collectionStatus:'pending',historySaved:false,historyStatus:'pending',resourceCount:0,
  galleryTaskId:null,galleryImages:0,galleryOpened:false,missingTargets:[]};
 await writeBookmarkSearchTask(task);
 try{
  const receipt=await chrome.runtime.sendMessage({type:'resourceBookmarkSearchHistoryStart',taskId:task.taskId,query:task.query,targets:task.targets});
  task.historySaved=receipt?.saved===true;task.historyStatus=receipt?.saved?'started':receipt?.disabled?'disabled':'failed';
 }catch{task.historyStatus='failed';}
 return writeBookmarkSearchTask(task,task.taskId);
}
async function saveBookmarkSearchDispatch(task,dispatch){
 const rows=dispatch.results.map(x=>({id:x.id,status:ResourceSearchDispatcher.classifyResult(x),kind:x.kind||'',
  tabId:Number.isInteger(x.receipt?.tabId)?x.receipt.tabId:Number.isInteger(x.receipt?.id)?x.receipt.id:null,
  sampleCount:Array.isArray(x.receipt?.items)?x.receipt.items.length:0}));
 const verified=rows.filter(x=>x.status==='verified').length,opened=rows.filter(x=>x.status==='opened').length,failed=rows.filter(x=>x.status==='failed').length,accepted=verified+opened;
 return writeBookmarkSearchTask({...task,dispatch:rows,status:accepted===rows.length&&!dispatch.stopped?'opened':accepted?'partial':'failed',
  dispatchCount:accepted,dispatchVerified:verified,dispatchOpened:opened,dispatchFailures:failed,stopped:dispatch.stopped===true},task.taskId);
}
async function finalizeBookmarkSearchTask(checkpoint,nextCollection){
 const task=await readBookmarkSearchTask();
 if(!task||!['opened','partial','collecting'].includes(task.status)||task.query!==checkpoint?.query||!Array.isArray(checkpoint?.plan)||!Array.isArray(nextCollection?.batches))return null;
 const targetIds=new Set(task.targets.map(x=>x.id));
 if(checkpoint.plan.some(x=>!targetIds.has(x.id)))return null;
 const batches=nextCollection.batches.filter(x=>targetIds.has(x.siteId));
 const collected=new Set(batches.map(x=>x.siteId));
 const errors=task.targets.filter(x=>!collected.has(x.id)).map(x=>({id:x.id,error:'NOT_COLLECTED'}));
 const built=await JingSouBookmarkGalleryBridge.build({taskId:task.taskId,query:task.query,createdAt:task.createdAt,targets:task.targets,batches,errors});
 const galleryKey='galleryTask:'+task.taskId,existing=(await chrome.storage.local.get(galleryKey))[galleryKey];
 let galleryResult=null;
 if(built.galleryImages||existing)galleryResult=await JingSouBookmarkGalleryBridge.persist(chrome.storage.local,navigator.locks,built.task);
 const galleryImages=galleryResult?.task?.images?.length||0;
 let galleryOpened=false;
 if(galleryImages){
  const url=chrome.runtime.getURL('gallery.html')+'?task='+encodeURIComponent(task.taskId);
  const tabs=await chrome.tabs.query({}),tab=tabs.find(x=>x.url===url);
  if(tab)galleryOpened=true;else{const opened=await chrome.tabs.create({url,active:true});galleryOpened=Number.isInteger(opened?.id);}
 }
 const requestedHistoryStatus=built.complete&&galleryResult?.saved&&galleryOpened?'completed':'partial';
 let historyReceipt=null;
 if(task.historySaved){
  try{historyReceipt=await chrome.runtime.sendMessage({type:'resourceBookmarkSearchHistoryComplete',taskId:task.taskId,
   status:requestedHistoryStatus,count:built.resourceCount,galleryTaskId:galleryImages?task.taskId:null});}catch{}
 }
 const historyStatus=task.historySaved?(historyReceipt?.saved?requestedHistoryStatus:'pending'):task.historyStatus;
 const historyReady=task.historySaved?historyReceipt?.saved===true:task.historyStatus==='disabled';
 const complete=!!(built.complete&&galleryResult?.saved&&galleryOpened&&historyReady);
 const next={...task,status:complete?'completed':'partial',collectionStatus:built.complete?'complete':'partial',
  resourceCount:built.resourceCount,galleryTaskId:galleryImages?task.taskId:null,galleryImages,galleryOpened,
  missingTargets:built.missing,uncollectedFallback:built.uncollectedFallback,historyStatus};
 await writeBookmarkSearchTask(next,task.taskId);
 return '书签搜索闭环：资源 '+built.resourceCount+' 条；图库图片 '+galleryImages+' 张；未采集网站 '+built.missing.length+' 个；历史回执 '+historyStatus+'；'+(complete?'全部回读通过。':'尚未全部闭环，未标记成功。');
}

// Local, bounded observations. Separate from resource/task commits; no search terms, page URLs or raw errors.
const HEALTH=KEY+'RuleHealth',HEALTH_LIMIT=100;let healthRenderEpoch=0;
function healthEntry(raw){
 if(!raw||typeof raw!=='object'||typeof raw.siteId!=='string'||!raw.siteId||raw.siteId.length>256||typeof raw.origin!=='string'||raw.origin.length>512||typeof raw.ruleKey!=='string'||!raw.ruleKey||raw.ruleKey.length>4096||!Number.isSafeInteger(raw.at)||raw.at<0||raw.at>8640000000000000||!['collected','unverified-failure','unknown-empty','needs-review','structure-ok'].includes(raw.state))throw Error('规则诊断记录无效');
 const key=JSON.parse(raw.ruleKey);if(!key||typeof key.scrolling!=='boolean'||!key.rule)throw Error('诊断规则身份无效');const ruleKey=canonical({rule:ResourceCollector.rule(key.rule),scrolling:key.scrolling});if(ruleKey.length>4096)throw Error('诊断规则身份超限');
 const u=new URL(raw.origin);if(!['http:','https:'].includes(u.protocol)||u.origin!==raw.origin)throw Error('诊断来源无效');
 const verified=['unknown-empty','needs-review','structure-ok'].includes(raw.state);const d=raw.diagnostic;
 if(verified&&(!d||!Number.isInteger(d.cards)||!Number.isInteger(d.excluded)||d.cards<0||d.excluded<0||d.cards+d.excluded>200||d.status!==raw.state||(d.cards===0)!==(d.status==='unknown-empty')))throw Error('诊断证据无效');
 if(!verified&&d!=null)throw Error('未验证结果不得附加诊断');
 return {siteId:raw.siteId,origin:raw.origin,ruleKey,at:raw.at,state:raw.state,diagnostic:verified?{cards:d.cards,excluded:d.excluded,status:d.status}:null};
}
function healthHistory(raw){if(raw===undefined)return [];if(!Array.isArray(raw)||raw.length>HEALTH_LIMIT)throw Error('规则诊断历史损坏');return Array.from(raw,healthEntry);}
async function saveHealth(entry){await navigator.locks.request(HEALTH,async()=>{const old=healthHistory((await chrome.storage.local.get(HEALTH))[HEALTH]);const next=[...old,healthEntry(entry)].slice(-HEALTH_LIMIT);await chrome.storage.local.set({[HEALTH]:next});if(!same((await chrome.storage.local.get(HEALTH))[HEALTH],next))throw Error('诊断历史回读不一致');});}
async function renderHealth(){const list=$('healthHistory');if(!list)return;const epoch=++healthRenderEpoch;list.replaceChildren();try{const rows=healthHistory((await chrome.storage.local.get(HEALTH))[HEALTH]);if(epoch!==healthRenderEpoch)return;const labels={'collected':'已采集（不代表规则全字段正确）','unverified-failure':'采集失败，原因未核实','unknown-empty':'无有效卡片，原因未确认','needs-review':'字段异常需复核','structure-ok':'结构正常，空结果原因未确认'};const sites=new Map(ResourceHub.flatten(tree).map(x=>[x.id,x]));for(const r of [...rows].reverse()){let text=new Date(r.at).toLocaleString()+' · '+r.origin+' · '+r.siteId+' · '+labels[r.state];const site=sites.get(r.siteId);let current=false;try{const k=JSON.parse(r.ruleKey);current=!!site&&new URL(site.url).origin===r.origin&&!!collectRules[r.siteId]&&r.ruleKey===canonical({rule:ResourceCollector.rule(collectRules[r.siteId]),scrolling:k.scrolling});}catch{}text+=' · '+(current?'当前采集规则':'历史规则或站点已变化');if(r.diagnostic)text+=' · 卡片 '+r.diagnostic.cards+' / 排除 '+r.diagnostic.excluded;list.append(elem('p',text));}if(!rows.length)list.append(elem('p','暂无诊断历史'));}catch{if(epoch===healthRenderEpoch)list.append(elem('p','诊断历史损坏或不可读取，未覆盖原记录'));}}
if($('refreshHealth'))$('refreshHealth').onclick=renderHealth;
async function readPending(){return (await chrome.storage.local.get(PENDING))[PENDING]??null;}
// Chrome storage may return object keys in a different order. Compare data, not
// serialization order; arrays (including bookmark order) remain order-sensitive.
function same(a,b){if(a===b)return true;if(a===null||b===null||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;if(Array.isArray(a))return a.length===b.length&&a.every((v,i)=>same(v,b[i]));const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(k=>Object.prototype.hasOwnProperty.call(b,k)&&same(a[k],b[k]));}
function canonical(value){if(value===null||typeof value!=='object')return JSON.stringify(value);if(Array.isArray(value))return '['+value.map(v=>canonical(v)??'null').join(',')+']';return '{'+Object.keys(value).sort().filter(k=>value[k]!==undefined).map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}';}
function renderPending(){
 const label=$('pendingContext');$('resumeTask').disabled=pendingTask===null;$('discardTask').disabled=pendingTask===null;
 if(pendingTask===null){label.textContent='';return;}
 try{const t=ResourceCatalog.task(pendingTask);if(t.base!==canonical(snapshot)){label.textContent='未完成任务与当前资源库不一致，不能恢复；可明确放弃。';$('resumeTask').disabled=true;return;}label.textContent='未完成采集：'+t.query+' · 已记录 '+t.completed.length+'/'+t.plan.length+' 站（可能在其他窗口执行）；不会自动重启。';}
 catch(e){label.textContent='未完成任务记录损坏；已保护原资源，可明确放弃该记录。';$('resumeTask').disabled=true;}
}
async function assertBase(){const current=(await chrome.storage.local.get(KEY))[KEY]??null;if(!same(current,snapshot))throw Error('资源库已在其他窗口修改，请刷新');return current;}
async function setAndVerify(update){
 await chrome.storage.local.set(update);
 try{for(const [key,value] of Object.entries(update)){const actual=(await chrome.storage.local.get(key))[key];if(!same(actual,value))throw Error('回读不一致');}}
 catch(e){loaded=false;snapshotKnown=false;throw Error('写入已请求，但回读未确认；请刷新核对保存结果，勿重复提交');}
}
function outbox(){if(!globalThis.ResourceHistoryOutbox)throw Error("历史补偿模块未加载");return ResourceHistoryOutbox.create({storage:chrome.storage.local,crypto:globalThis.crypto,history:ResourceHistory,catalog:ResourceCatalog,archive:raw=>{if(!globalThis.ResourceHistoryBridge)throw Error("历史模块未加载");return ResourceHistoryBridge.archive(raw,{history:ResourceHistory,catalog:ResourceCatalog,factory:indexedDB,crypto:globalThis.crypto});}});}
async function writePending(expected,next,beforeWrite=null){
 await navigator.locks.request(KEY,async()=>{await assertBase();await outbox().reconcile();const current=await readPending();if(!same(current,expected))throw Error('任务记录已在其他窗口变化，请刷新');if(beforeWrite)await beforeWrite();await setAndVerify({[PENDING]:next});pendingTask=next;});renderPending();
}
async function commit(next,finishedTask=null,recovery=false,autoArchive=false,rulePlan=null,beforeWrite=null){
 if(!loaded&&!(recovery&&snapshotKnown))throw Error('尚未初始化');if(new Blob([JSON.stringify({format:'jingsou-resource-hub',version:1,data:next})]).size>ARCHIVE_LIMIT)throw Error('资源库备份体积超过64 MiB，未修改原资源库');await navigator.locks.request(KEY,async()=>{const current=await assertBase(),pending=await readPending();if(!same(pending,finishedTask))throw Error('存在未完成或其他窗口的采集任务，请恢复或放弃后再修改资源库');
 const queue=outbox();await queue.reconcile();if(autoArchive)await queue.stage(next,current,finishedTask);
 const update={[KEY]:next,[KEY+'Backup']:current};if(finishedTask)update[PENDING]=null;
 if(rulePlan){const key=ResourceAdaptive.JOURNAL_KEY;update[key]=ResourceAdaptive.appendJournal((await chrome.storage.local.get(key))[key],rulePlan);}
 if(recovery&&!loaded)update[KEY+'RecoveryBackup']={corrupt:current,previousBackup:(await chrome.storage.local.get(KEY+'Backup'))[KEY+'Backup']??null};
 if(beforeWrite)await beforeWrite();
 await setAndVerify(update);snapshot=next;if(finishedTask)pendingTask=null;});renderPending();
}
// One durable intent survives a closed page or failed history write. Auto opt-in stays session-local.
function historyControls(){const button=$('archiveHistory');if(button)button.disabled=!loaded||!collection||!globalThis.ResourceHistoryBridge;}
async function drainHistory(raw){const label=$('historyStatus');try{const result=await navigator.locks.request(KEY,async()=>{const q=outbox();if(raw!==undefined){const current=await assertBase();if(!current?.collection||!same(current.collection,raw))throw Error('当前快照已变化，请刷新');await q.enqueue(raw);}return q.drain();});if(label)label.textContent=result?(result.duplicate?'已存在相同快照':'历史归档已确认')+' · '+result.count+' 条 · '+result.id+(result.repaired?'；已自动补齐历史索引 '+result.repaired+' 条':''):'没有待补偿历史归档';}catch(e){if(label)label.textContent='历史归档未确认：'+e.message+'；已记录的待补偿快照不会自动覆盖。';}}
if($('archiveHistory'))$('archiveHistory').onclick=async()=>{if(busy||!loaded||!collection)return;busy=true;$('archiveHistory').disabled=true;try{await drainHistory(structuredClone(collection));}finally{busy=false;historyControls();}};
if($('retryHistory'))$('retryHistory').onclick=async()=>{if(busy)return;busy=true;try{await drainHistory();}finally{busy=false;historyControls();}};
// Recovery controls deliberately remain available when the primary resource store cannot initialize.
function outboxStatus(s){const e=$('outboxStatus');if(e)e.textContent=s;}
async function exportOutboxBackup(){const envelope=await navigator.locks.request(KEY,()=>outbox().exportBackup());const blob=new Blob([JSON.stringify(envelope)],{type:'application/json'});if(blob.size>ResourceHistoryOutbox.LIMIT)throw Error('备份超过8 MB');const href=URL.createObjectURL(blob),a=elem('a');try{a.href=href;a.download=JingSouExportNames.filename('历史补偿',chrome.runtime.getManifest().version);a.click();}finally{setTimeout(()=>URL.revokeObjectURL(href),30000);}outboxStatus('已请求保存独立备份，请检查下载文件（'+envelope.kind+'）；未修改数据库。');}
if($('exportOutbox'))$('exportOutbox').onclick=async()=>{if(busy)return;busy=true;try{await exportOutboxBackup();}catch(e){outboxStatus('导出未确认：'+e.message);}finally{busy=false;historyControls();}};
if($('importOutbox'))$('importOutbox').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f||busy)return;busy=true;try{if(f.size>ResourceHistoryOutbox.LIMIT)throw Error('备份超过8 MB');const data=JSON.parse(await f.text());if(!confirm('恢复此历史补偿备份？有效冲突记录不会覆盖，损坏原件会保留；恢复后当前页面不立即重试；重新打开资源工作台会按既有规则自动重试。'))return;const result=await navigator.locks.request(KEY,()=>outbox().restoreBackup(data));outboxStatus(result.status==='unchanged'?'相同记录已存在，未修改。':'补偿记录恢复已回读确认；当前页面可点击重试，重新打开工作台会自动重试。'+(result.preserved?' 原损坏记录已保全。':''));}catch(e){outboxStatus('恢复未确认：'+e.message);}finally{busy=false;historyControls();}};
if($('checkRollback'))$('checkRollback').onclick=async()=>{if(busy)return;busy=true;try{const r=await navigator.locks.request(KEY,()=>outbox().rollbackCheck());outboxStatus(r.safe?'补偿槽、未完成任务及隔离区均为空；仅通过当前时点前置检查，降级前仍须停止所有窗口写入并备份完整配置。':'禁止降级：补偿='+r.kind+'，未完成任务='+r.pending+'，隔离证据='+r.quarantine+'；请保留现场。');}catch(e){outboxStatus('禁止降级：检查未确认 '+e.message);}finally{busy=false;historyControls();}};
const bookmarkOpen=new Set(),bookmarkShown=new Map();let bookmarkEditorPage=0;
function selectedEditorSites(){const sites=ResourceHub.flatten(tree).filter(n=>selected.has(n.id)&&!n.disabled);if(ResourceHub.flatten(tree).length<=1000)return sites;bookmarkEditorPage=Math.max(0,Math.min(bookmarkEditorPage,Math.ceil(sites.length/20)-1));return sites.slice(bookmarkEditorPage*20,bookmarkEditorPage*20+20);}
function searchSelectionKey(){return ResourceSearchScope.selectionKey(selected);}
function clearSearchPlan(message='搜索范围或规则已变化，请重新生成搜索计划。'){
 searchPlan=[];searchTargets.clear();searchPlanQuery=null;searchPlanSelection=null;searchPlanPage=0;
 $('results').replaceChildren();$('searchPlanPagination').replaceChildren();$('searchPlanPagination').hidden=true;$('open').disabled=true;$('searchTargetControls').hidden=true;
 $('searchScopeStatus').textContent=message;
}
function updateSearchScopeStatus(){
 const native=ResourceSearchScope.readyRows(searchPlan).length,fallback=searchPlan.filter(x=>x.status==='fallback').length,openable=ResourceSearchScope.openableRows(searchPlan).length,picked=ResourceSearchScope.selectedRows(searchPlan,searchTargets);
 const unconfigured=searchPlan.filter(x=>x.status==='unconfigured').length;
 $('searchScopeStatus').textContent='本次计划 '+searchPlan.length+' 个书签网站：原生搜索 '+native+'，Google 定向搜索 '+fallback+'，不可搜索 '+unconfigured+'；当前勾选 '+picked.length+' 个。'+(picked.length>10?' 最多一次打开10站，请减少勾选。':'');
 $('open').disabled=!picked.length||picked.length>10;
 $('searchSelectAll').disabled=!openable;$('searchInvert').disabled=!openable;$('searchClear').disabled=!searchTargets.size;
 $('searchTargetControls').hidden=!searchPlan.length;
}
function renderCurrentSearchPlan(){
 const start=searchPlanPage*100,pageRows=searchPlan.slice(start,start+100);
 ResourceSearchScope.renderPlan($('results'),pageRows,searchTargets,next=>{searchTargets=next;updateSearchScopeStatus();});
 const nav=$('searchPlanPagination');nav.replaceChildren();const pages=Math.ceil(searchPlan.length/100);nav.hidden=pages<=1;
 if(pages>1){const prev=elem('button','上一页'),next=elem('button','下一页');prev.type=next.type='button';prev.disabled=searchPlanPage===0;next.disabled=searchPlanPage+1>=pages;prev.onclick=()=>{if(searchPlanPage>0){searchPlanPage--;renderCurrentSearchPlan();}};next.onclick=()=>{if(searchPlanPage+1<pages){searchPlanPage++;renderCurrentSearchPlan();}};nav.append(prev,elem('span','第 '+(searchPlanPage+1)+' / '+pages+' 页 · 显示 '+(start+1)+'–'+Math.min(start+100,searchPlan.length)+' / '+searchPlan.length+' 站'),next);}
}
function renderSearchPlan(rows){
 const paths=new Map(ResourceHub.flatten(tree).map(x=>[x.id,x.path||[]]));
 searchPlan=rows.map(row=>({...row,path:paths.get(row.id)||[]}));
 searchPlanPage=0;searchPlanQuery=$('keyword').value;searchPlanSelection=searchSelectionKey();
 searchTargets=ResourceSearchScope.selectAll(searchPlan);
 renderCurrentSearchPlan();updateSearchScopeStatus();
}
function render(){
 clearSearchPlan('书签选择或资源库发生变化；请重新生成搜索计划。');const root=$('tree');root.replaceChildren();const leaves=ResourceHub.flatten(tree),large=leaves.length>1000;
 function walk(nodes,parent,key){let shown=0;const more=elem('button');more.type='button';function block(){const end=large?Math.min(nodes.length,Math.max(shown+100,bookmarkShown.get(key)||0)):nodes.length;for(const n of nodes.slice(shown,end)){if(n.children){const d=elem('details'),s=elem('summary'),c=elem('input');c.type='checkbox';const children=ResourceHub.flatten(n.children).filter(x=>!x.disabled);c.checked=children.length>0&&children.every(x=>selected.has(x.id));c.indeterminate=!c.checked&&children.some(x=>selected.has(x.id));c.disabled=!children.length;c.onchange=()=>{for(const x of children)c.checked?selected.add(x.id):selected.delete(x.id);render();};s.append(c,document.createTextNode(n.title||'未命名文件夹'));d.append(s);d.open=!large||bookmarkOpen.has(n.id);let mounted=false;const mount=()=>{if(!mounted){mounted=true;walk(n.children,d,n.id);}};if(d.open)mount();d.addEventListener('toggle',()=>{if(d.open){bookmarkOpen.add(n.id);mount();}else bookmarkOpen.delete(n.id);});parent.insertBefore(d,more);}else{const l=elem('label'),c=elem('input');c.type='checkbox';c.disabled=n.disabled;c.checked=selected.has(n.id);c.onchange=()=>{c.checked?selected.add(n.id):selected.delete(n.id);render();};l.append(c,document.createTextNode(n.title||n.url||'不支持的网址'));parent.insertBefore(l,more);}}shown=end;if(large)bookmarkShown.set(key,shown);more.hidden=shown===nodes.length;more.textContent='继续显示（'+shown+'/'+nodes.length+'）';}parent.append(more);more.onclick=block;block();}
 walk(tree,root,'root');const r=$('rules');r.replaceChildren();const sites=selectedEditorSites();if(large){const total=leaves.filter(x=>selected.has(x.id)&&!x.disabled).length;if(total>20){const nav=elem('div'),prev=elem('button','上一组规则'),next=elem('button','下一组规则');prev.disabled=bookmarkEditorPage===0;next.disabled=(bookmarkEditorPage+1)*20>=total;prev.onclick=()=>{if(!busy){bookmarkEditorPage--;render();}};next.onclick=()=>{if(!busy){bookmarkEditorPage++;render();}};nav.append(prev,elem('span',' 已选 '+total+' 站 · 编辑 '+(bookmarkEditorPage*20+1)+'–'+Math.min(total,(bookmarkEditorPage+1)*20)+'（仅编辑区分页，选择不变；切页前请保存草稿） '),next);r.append(nav);}}
for(const n of sites){const l=elem('label',n.title),i=elem('input');i.type='text';i.value=rules[n.id]||'';i.placeholder=n.url+' · {query}';i.onchange=async()=>{if(busy){i.value=rules[n.id]||"";return status("正在保存，请稍后重试");}busy=true;try{if(i.value)ResourceHub.searchUrl(n,i.value,'test');if(collectRules[n.id]?.pagination){const probe=ResourceHub.searchUrl(n,i.value,'page-validation');ResourceCollector.pageUrls(probe,collectRules[n.id],i.value);}const next={...rules,[n.id]:i.value};await commit({tree,rules:next,collectRules,collection});rules=next;clearSearchPlan('搜索规则已更新，请重新生成搜索计划。');status('规则已保存');}catch(e){status('未保存：'+e.message);i.value=rules[n.id]||'';}finally{busy=false;}};l.append(i);r.append(l);} renderCollector();}
if($('importImuSites'))$('importImuSites').onclick=async()=>{if(busy||!loaded)return;busy=true;try{const plan=JingSouIMUDiscovery.resourcePlan((await chrome.storage.local.get('customEngines')).customEngines,tree,ResourceHub);if(!plan.length)return status('没有新的已登记 IMU 候选；已有站点不覆盖。');if(!confirm('追加 '+plan.length+' 个 IMU 视觉候选及关键词模板？采集规则仍需独立核验，不自动搜索。'))return;const next=ResourceHub.appendTree(tree,plan.map(r=>({title:r.title,url:r.url})),'IMU 视觉网站候选'),nextRules={...rules};const added=ResourceHub.flatten(next).filter(x=>x.id.startsWith(String(tree.length)+'.'));if(added.length!==plan.length)throw Error('新增站点映射不一致');for(let i=0;i<plan.length;i++){if(added[i].url!==plan[i].url)throw Error('站点映射已改变');ResourceHub.searchUrl(added[i],plan[i].template,'validation');nextRules[added[i].id]=plan[i].template;}await commit({...snapshot,tree:next,rules:nextRules,collectRules});tree=next;rules=nextRules;render();renderCatalog();historyControls();status('追加 '+plan.length+' 站，模板已回读；采集及翻页规则待核验。');}catch(e){status('IMU 导入未确认：'+e.message);}finally{busy=false;}};
async function commitBrowserBookmarks(imported,namespace,expectedEpoch=browserEpoch){
 if(expectedEpoch!==browserEpoch)throw Error('书签快照已变化，请重新读取');
 const plan=ResourceHub.browserDelta(tree,imported,{namespace}),conflicts=[plan.changed?'；'+plan.changed+' 条当前配置来源 ID 对应的地址/名称/目录已变化，未覆盖':'',plan.ambiguous?'；'+plan.ambiguous+' 条来源身份存在多份历史变体，需人工复核，未覆盖':'',plan.unscoped?'；'+plan.unscoped+' 条旧版未绑定配置身份的同 ID 记录需人工复核，未覆盖':''].join('');
 if(!plan.added)return status('没有新的浏览器书签；已跳过 '+plan.duplicate+' 条相同记录'+conflicts+'；其他配置的来源 ID 不参与本配置匹配');
 if(!confirm('追加 '+plan.added+' 条当前浏览器配置书签？跳过 '+plan.duplicate+' 条相同记录；不会删除或更新已有书签和规则。'+conflicts))return;
 if(expectedEpoch!==browserEpoch)throw Error('确认期间书签已变化，未写入；请重新读取');
 await commit({...snapshot,tree:plan.tree,rules,collectRules});tree=plan.tree;render();renderCatalog();historyControls();status('已追加 '+plan.added+' 条当前配置书签；跳过 '+plan.duplicate+' 条'+conflicts);
}
$('browser').onclick=async()=>{if(busy||!loaded)return status('资源库尚未就绪或正在处理任务');busy=true;try{if(!await chrome.permissions.request({permissions:['bookmarks']}))return status('未授权');ensureBrowserListeners();const epoch=browserEpoch,imported=ResourceHub.normalize(JingSouBookmarks.browserTree(await chrome.bookmarks.getTree()));if(epoch!==browserEpoch)throw Error('读取期间书签已变化，请重新读取');const namespace=await ResourceHub.ensureBrowserNamespace(chrome.storage.local,navigator.locks,crypto);await commitBrowserBookmarks(imported,namespace,epoch);}catch(e){status('导入失败：'+e.message);}finally{busy=false;}};
let browserPreviewTree=null,browserEpoch=0,browserPreviewEpoch=-1;
function clearBrowserConflict(){const e=$('browserConflictDetails');if(e){e.hidden=true;e.textContent='';}}
function onBrowserChanged(){clearBrowserConflict();browserEpoch++;if($('browserChangeStatus'))$('browserChangeStatus').textContent='浏览器书签可能已变化；请重新预览或检查，不自动同步。';if(browserPreviewTree){clearBrowserPreview();status('书签预览已失效，请重新读取');}}
// Only signal changes while this workbench is open; no background reads/writes.
const browserEvents=new Set();function ensureBrowserListeners(){for(const name of ['onCreated','onRemoved','onChanged','onMoved','onChildrenReordered','onImportBegan','onImportEnded']){const event=chrome.bookmarks?.[name];if(event?.addListener&&!browserEvents.has(name)){event.addListener(onBrowserChanged);browserEvents.add(name);}}}
async function readHistoryTasksForBookmarkAudit(){
 if(!globalThis.ResourceHistory||!globalThis.ResourceCatalog||typeof indexedDB?.databases!=='function')return {tasks:[],label:'当前环境不支持只读检查'};
 try{const databases=await indexedDB.databases();if(!databases.some(x=>x?.name===ResourceHistory.DB))return {tasks:[],label:'尚未建立独立历史数据库'};const db=await ResourceHistory.open(indexedDB);try{const audit=await ResourceHistory.auditedRead(db,ResourceCatalog);return {tasks:audit.tasks,label:'已校验 '+audit.tasks.length+' 个历史任务'};}finally{db.close();}}
 catch(e){return {tasks:[],label:'读取失败，未修复或修改：'+String(e.message||e).slice(0,240)};}
}
if($('browserAudit'))$('browserAudit').onclick=async()=>{
 if(busy||!loaded)return;busy=true;clearBrowserConflict();
 try{
  if(!await chrome.permissions.request({permissions:['bookmarks']}))throw Error('未授权');
  ensureBrowserListeners();const epoch=browserEpoch,incoming=ResourceHub.normalize(JingSouBookmarks.browserTree(await chrome.bookmarks.getTree()));
  if(epoch!==browserEpoch)throw Error('读取期间书签已变化，请重新检查');
  const namespace=await ResourceHub.ensureBrowserNamespace(chrome.storage.local,navigator.locks,crypto);
  if(epoch!==browserEpoch)throw Error('读取期间书签已变化，请重新检查');
  const historyEvidence=await readHistoryTasksForBookmarkAudit();
  if(epoch!==browserEpoch)throw Error('读取历史数据库期间书签已变化，请重新检查');
  const a=ResourceHub.browserAudit(tree,incoming,{details:true,namespace});
  $('browserChangeStatus').textContent=`当前配置一致 ${a.unchanged}；变化 ${a.changed}；当前快照未找到 ${a.missing}；历史歧义 ${a.ambiguous}；新来源 ${a.newIds}；旧版未绑定配置身份 ${a.legacyUnscoped}；其他浏览器配置 ${a.otherProfiles}。历史数据库：${historyEvidence.label}。仅对照完整快照，不认定删除，不修改书签或历史。`;
  const out=$('browserConflictDetails');
  if(out&&a.rows.length){
   const show=x=>x?x.path.join(' / ')+' / '+x.title+' ['+x.origin+']':'—',names={changed:'当前配置变化',missing:'当前快照未找到',ambiguous:'当前配置历史歧义'};
   out.textContent='只读冲突对照（地址仅显示来源域，不显示路径、查询参数或片段）\n'+a.rows.map(r=>{
    const evidence=ResourceHub.browserEvidence(tree,namespace,r.id,{rules,collectRules,collection,pending:pendingTask,historyTasks:historyEvidence.tasks});
    const linked=evidence.sites.map(x=>'资源 '+x.id+' · 搜索规则 '+(x.searchRule?'有':'无')+' · 采集规则 '+(x.collectRule?'有':'无')+' · 当前采集 '+x.collectionBatches+' 批/'+x.collectionItems+' 条 · 已绑定来源历史 '+x.historyTasks+' 任务/'+x.historyBatches+' 批/'+x.historyItems+' 条 · 旧编号同源候选（未确认身份） '+x.legacyHistoryTasks+' 任务/'+x.legacyHistoryBatches+' 批/'+x.legacyHistoryItems+' 条 · 同编号异源历史（不关联） '+x.legacyHistoryOtherOriginTasks+' 任务/'+x.legacyHistoryOtherOriginBatches+' 批 · 来源缺失/混杂历史（不关联） '+x.legacyHistoryUnscopedTasks+' 任务/'+x.legacyHistoryUnscopedBatches+' 批 · 待恢复计划 '+x.pendingPlan).join('；');
    return (names[r.status]||r.status)+' · '+r.id+' · '+r.changes.join('/')+'\n旧：'+show(r.previous)+(r.variants>1?'（'+r.variants+' 种历史记录）':'')+'\n新：'+show(r.current)+'\n关联资源：'+(linked||'未找到当前配置下的关联资源')+(evidence.ambiguous?'（存在多条关联资源，禁止自动迁移）':'');
   }).join('\n\n')+(a.omitted?'\n另有 '+a.omitted+' 项未展开':'');out.hidden=false;
  }
 }catch(e){$('browserChangeStatus').textContent='未完成检查：'+e.message;}
 finally{busy=false;}
};
function clearBrowserPreview(){browserPreviewTree=null;browserPreviewEpoch=-1;if($('browserImportPanel')){$('browserImportPanel').hidden=true;$('browserFolders').replaceChildren();}}
if($('browserPreview'))$('browserPreview').onclick=async()=>{if(busy||!loaded)return;busy=true;clearBrowserPreview();try{if(!await chrome.permissions.request({permissions:['bookmarks']}))return status('未授权');ensureBrowserListeners();const epoch=browserEpoch,incoming=ResourceHub.normalize(JingSouBookmarks.browserTree(await chrome.bookmarks.getTree()));if(epoch!==browserEpoch)throw Error('读取期间书签变化，请重新预览');const select=$('browserFolders'),options=[['*','全部目录（含根目录链接）']];function walk(list,path){for(const n of list)if(n.children){const p=[...path,n.title||'根目录'];options.push([n.id,p.join(' / ')]);walk(n.children,p);}}walk(incoming,[]);if(options.length>5000)throw Error('目录超过5000个；请分批导入HTML或在设置中使用分组预览');const frag=document.createDocumentFragment();for(const [id,label] of options){const o=elem('option',label);o.value=id;frag.append(o);}select.append(frag);browserPreviewTree=incoming;browserPreviewEpoch=epoch;$('browserImportPanel').hidden=false;status('已读取 '+ResourceHub.treeStats(incoming).links+' 条有效书签；选择目录后再追加，不修改浏览器');}catch(e){clearBrowserPreview();status('预览失败：'+e.message);}finally{busy=false;}};
if($('browserImportCancel'))$('browserImportCancel').onclick=()=>{if(!busy)clearBrowserPreview();};
if($('browserImportSelected'))$('browserImportSelected').onclick=async()=>{if(busy||!loaded||!browserPreviewTree)return;const ids=new Set(Array.from($('browserFolders').selectedOptions,o=>o.value));if(!ids.size)return status('请选择目录');busy=true;try{const expected=browserPreviewTree,epoch=browserPreviewEpoch;if(!await chrome.permissions.request({permissions:['bookmarks']}))throw Error('未授权');ensureBrowserListeners();const fresh=ResourceHub.normalize(JingSouBookmarks.browserTree(await chrome.bookmarks.getTree()));if(epoch!==browserEpoch||browserPreviewTree!==expected||JSON.stringify(fresh)!==JSON.stringify(expected)){clearBrowserPreview();throw Error('书签预览已失效，请重新读取');}const namespace=await ResourceHub.ensureBrowserNamespace(chrome.storage.local,navigator.locks,crypto);await commitBrowserBookmarks(ResourceHub.selectBrowserFolders(fresh,ids),namespace,epoch);}catch(e){status('导入失败：'+e.message);}finally{busy=false;}};
async function appendImportedBookmarks(file){
 if(busy||!loaded)throw Error('资源库尚未就绪或正在处理任务，请稍后再导入');
 if(file.size>JingSouBookmarks.MAX_BYTES)throw Error('文件超过64 MiB');
 busy=true;try{const imported=ResourceHub.parseHTML(await JingSouBookmarks.readFile(file),document),count=ResourceHub.flatten(imported).length;
 const next=ResourceHub.appendTree(tree,imported,'HTML · '+String(file.name||'书签').slice(0,100)),stats=ResourceHub.treeStats(next);
 if(!confirm('追加 '+count+' 条书签？合并后 '+stats.nodes+'/'+ResourceHub.MAX_NODES+' 个节点（含 '+stats.folders+' 个文件夹）。保留现有书签、规则、采集及历史；普通网址不自动登记为搜索引擎。'))return;
 await commit({...snapshot,tree:next,rules,collectRules});tree=next;render();renderCatalog();historyControls();status('已追加 '+count+' 条书签，原有资源保留');
 }finally{busy=false;}}
$('file').onchange=async e=>{const f=e.target.files[0];try{if(f)await appendImportedBookmarks(f);}catch(e){status('导入失败（'+String(f?.name||'HTML')+'）：'+e.message);}finally{e.target.value='';}};
$('all').onclick=()=>{selected=new Set(ResourceHub.flatten(tree).filter(n=>!n.disabled).map(n=>n.id));render();};$('none').onclick=()=>{selected.clear();render();};
$('keyword').oninput=()=>{clearSearchPlan('关键词已变化，请重新生成搜索计划。');for(const p of document.querySelectorAll('.rule-preview'))p.replaceChildren();};
function makePlan(dedupe=true){try{const keyword=$('keyword').value,sites=new Map(ResourceHub.flatten(tree).map(x=>[x.id,x]));return ResourceHub.plan(tree,selected,rules,keyword,dedupe).map(row=>{if(row.status==='ready')return {...row,searchMode:'native'};const fallback=ResourceSearchScope.googleSiteUrl(sites.get(row.id),keyword);return fallback?{...row,url:fallback,status:'fallback',searchMode:'google-site'}:row;});}catch(e){status('无效搜索关键词：'+e.message);return null;}}
$('plan').onclick=()=>{if(busy||!loaded)return status('请等待初始化或保存');const rows=makePlan();if(!rows)return;if(!rows.length){clearSearchPlan('没有勾选有效书签网站；请先在左侧勾选目标网站。');return status('没有勾选有效书签网站');}renderSearchPlan(rows);status('已生成 '+rows.length+' 个网站的搜索计划；原生模板优先，未配置的公开网站使用 Google site: 备用，可逐站调整后再打开。');};
$('searchSelectAll').onclick=()=>{if(!searchPlan.length)return;searchTargets=ResourceSearchScope.selectAll(searchPlan);renderCurrentSearchPlan();updateSearchScopeStatus();};
$('searchInvert').onclick=()=>{if(!searchPlan.length)return;searchTargets=ResourceSearchScope.invert(searchPlan,searchTargets);renderCurrentSearchPlan();updateSearchScopeStatus();};
$('searchClear').onclick=()=>{searchTargets.clear();renderCurrentSearchPlan();updateSearchScopeStatus();};
async function runFormalSearch(row,query,action,{recover=false,checkInputs=null,reuseVerified=false,checkpointGet=false}={}){
 const A=ResourceAdaptive,C=ResourceCollector,origin=new URL(row.url).origin;
 const formalPost=action.method==='POST',formalGet=!formalPost&&(checkpointGet||recover);
 const check=async()=>{
  await assertBase();
  if($('keyword').value!==query||!same(action,await A.formalWorkflowForm(chrome.storage.local,row,rules[row.id],collectRules[row.id],query))||!await chrome.permissions.contains({origins:[origin+'/*']}))throw Error('正式规则、关键词或授权已变化');
  if(checkInputs)checkInputs();
  return true;
 };
 const verifyFresh=async()=>{
  await check();
  if((await chrome.tabs.query({})).some(t=>t.url===row.url||t.pendingUrl===row.url))throw Error('已存在同址结果页，请人工核对，未重复提交');
 };
 return JingSouNetworkAdmission.run(chrome.storage.local,navigator.locks,'resource:workflow-formal',async()=>{
  if(!recover)await verifyFresh();
  const read=async(step=async()=>{},binding=null)=>{
   await check();
   if(!binding){
    if(recover)throw Error('没有本次提交的结果文档凭据');
    await verifyFresh();
    const tab=await pageTab(action.entryUrl,{fresh:true});
    const result=await C.executeWorkflowGetForm(chrome,tab.id,action.entryUrl,row.url,action.selector,action.key,query,check,action.actionUrl||null,action.pageParam||null,action.disclosure||null);
    binding={tabId:tab.id,documentId:result.documentId};
    if(formalPost||formalGet)await step('pages',0,binding);
   }
   const rule=collectRules[row.id];
   const sample=await captureRuleSample(row.url,rule,null,binding.tabId,{documentId:binding.documentId,check});
   if(new Set(sample.items.map(x=>x.url)).size<2)throw Error('未取得足够的独立结果，保留现场');
   await check();
   await step('pages',1);
   await step('recheck',1);
   const searchReceiptProof=rule.searchReceipt?await verifySearchReceipt(sample,rule.searchReceipt,check):null;
   await recheckRulePages([sample],rule,check);
   await check();
   return {...sample,searchReceiptProof};
  };
  if(!formalPost&&!formalGet)return read();
  const plan={row:{site:origin,id:row.id},pages:[row.url],action:{source:action.source,revision:action.revision,method:action.method,actionUrl:action.actionUrl}};
  return A.withWorkflowTrialCheckpoint(chrome.storage.local,navigator.locks,{text:action.workflowText,plan,source:action.source,scroll:false,formalPost,formalGet,recover,reuseVerified,isolateFormal:true},read);
 },{current:check,wait:false});
}
async function openSearches(recover=false){
 if(busy||!loaded)return status('请等待初始化或保存');
 const query=$('keyword').value;
 let plan,rows,selectedIds;
 if(recover){plan=makePlan();if(!plan)return;rows=plan.filter(x=>x.status==='ready');selectedIds=rows.map(x=>x.id);}
 else{
  if(!ResourceSearchScope.validateSnapshot(searchPlan,query,searchSelectionKey(),searchPlanQuery,searchPlanSelection))return status('搜索计划已过期；请重新生成后再打开。');
  plan=searchPlan;rows=ResourceSearchScope.selectedRows(plan,searchTargets);selectedIds=[...searchTargets];
 }
 if(!rows.length)return status('没有已配置的搜索');
 if(recover&&rows.length!==1)return status('请选择一个待复核站点并输入原关键词');
 if(rows.length>10)return status('请缩小范围至10站以内');
 const selectionSignature=recover?ResourceSearchScope.selectionKey(new Set(selectedIds)):searchSelectionKey();
 const request=ResourceSearchDispatcher.createRequest({plan,selectedIds,query,expectedQuery:query,selectionSignature,expectedSelectionSignature:recover?selectionSignature:searchPlanSelection,taskId:crypto.randomUUID(),maxTargets:10});
 if(!recover){const fallbackCount=request.targets.filter(x=>x.searchMode==='google-site').length;if(!confirm('执行 '+request.targets.length+' 个已选网站搜索？其中 '+fallbackCount+' 个使用 Google site: 定向搜索（只打开 Google 结果页）；其余使用网站原生搜索规则。未选网站不会派发。'))return;}
 busy=true;let bookmarkTask=null;
 try{
  if(!recover)bookmarkTask=await startBookmarkSearchTask(request);
  const dispatch=await ResourceSearchDispatcher.dispatch(request,{
   isCurrent:async()=>{
    try{
     await assertBase();
     if($('keyword').value!==query)return false;
     return recover||ResourceSearchScope.validateSnapshot(searchPlan,query,searchSelectionKey(),searchPlanQuery,searchPlanSelection);
    }catch{return false;}
   },
   runNative:async row=>{
    const action=await ResourceAdaptive.formalWorkflowForm(chrome.storage.local,row,rules[row.id],collectRules[row.id],query);
    if(recover&&!action)throw Error('请选择原正式表单搜索规则');
    if(action)return runFormalSearch(row,query,action,{recover});
    const tab=await chrome.tabs.create({url:row.url,active:false});
    if(!Number.isInteger(tab?.id))throw Error('原生搜索标签页创建未确认');
    return {kind:'native-search-url',tabId:tab.id};
   },
   runFallback:async row=>{
    const url=new URL(row.url);
    if(!['www.google.com','www.google.co.jp','www.google.co.uk','www.google.com.hk'].includes(url.hostname)||!url.pathname.startsWith('/search')||!url.searchParams.get('q')?.startsWith('site:'))throw Error('Google site: 定向搜索地址无效');
    const tab=await chrome.tabs.create({url:url.href,active:false});
    if(!Number.isInteger(tab?.id))throw Error('Google 定向搜索标签页创建未确认');
    return {kind:'google-site-search',tabId:tab.id};
   }
  });
  const ok=dispatch.results.filter(x=>x.status==='completed').length;
  const failures=dispatch.results.filter(x=>x.status!=='completed').map(x=>(x.title||x.id)+'：'+x.error);
  if(!recover){
   bookmarkTask=await saveBookmarkSearchDispatch(bookmarkTask,dispatch);
   selected=new Set(selectedIds);render();
   status('书签搜索任务 '+request.taskId+'：'+ok+'/'+request.targets.length+' 项已派发；正式规则结果回执 '+(bookmarkTask.dispatchVerified||0)+' 项；仅打开网页 '+(bookmarkTask.dispatchOpened||0)+' 项（含 Google site:，不计为搜索成功）。已将同一批网站同步为后续采集范围；下一步执行“采集已打开的搜索结果”，完成后自动归入图库并回写历史。'+(failures.length?'失败/未执行：'+failures.join('；'):''));
  }else status('复核 '+ok+'/'+request.targets.length+' 项已派发。'+(failures.length?'失败/未执行：'+failures.join('；'):''));
 }catch(error){
  if(bookmarkTask)await writeBookmarkSearchTask({...bookmarkTask,status:'failed',dispatchFailures:request.targets.length,dispatchError:'DISPATCH_FAILED'},bookmarkTask.taskId).catch(()=>{});
  status('书签搜索未完成：'+(error?.message||String(error))+'；任务回执保留，未报告成功。');
 }finally{busy=false;}
}
if($('photoEvidenceRefresh'))$('photoEvidenceRefresh').onclick=async()=>{try{await refreshPhotoEvidenceLedger();}catch(e){$('photoEvidenceStatus').textContent='照片证据回读失败：'+e.message;}};
if($('photoEvidenceAudit'))$('photoEvidenceAudit').onclick=async()=>{const out=$('photoEvidenceAuditStatus');if(!out||busy)return;out.textContent='正在读取图库、照片证据账本与身份映射索引；只读核对，不修改历史。';try{const report=await JingSouPhotoEvidenceReconcile.read(chrome.storage.local);out.textContent='双读核对：图集已验证 '+report.galleryVerified+' 条；证据账本 '+report.ledgerEntries+' 条；一致 '+report.matched+' 条；仅图集 '+report.galleryOnly+' 条；仅账本 '+report.ledgerOnly+' 条；身份映射 '+report.identityMappings+' 条；未建映射 '+report.identityIndexMissing+' 条；索引冲突 '+report.identityIndexConflicts+' 条；身份/内容冲突 '+report.conflicts+' 条。'+(report.consistent&&report.identityIndexMissing===0?'图库、证据账本与身份映射索引一致。':report.conflicts||report.identityIndexConflicts?'存在身份/内容冲突，已保留原记录，禁止自动覆盖。':report.identityIndexMissing?'图库与证据账本匹配，但身份映射索引尚未完整建立；旧记录保留。':'存在单边历史记录，尚未完整同步；保留旧记录，未自动迁移。');}catch(e){out.textContent='双读核对未完成：'+e.message+'；未修改任何记录。';}};
if($('photoEvidenceTaskFilter'))$('photoEvidenceTaskFilter').onchange=async()=>{try{await refreshPhotoEvidenceLedger();}catch(e){$('photoEvidenceStatus').textContent='照片证据回读失败：'+e.message;}};
if($('photoEvidenceMigrationPlan'))$('photoEvidenceMigrationPlan').onclick=async()=>{
 const out=$('photoEvidenceMigrationStatus'),commit=$('photoEvidenceMigrationCommit');if(!out||photoEvidenceMigrationBusy)return;
 photoEvidenceMigrationBusy=true;commit.disabled=true;photoEvidenceMigrationProposal=null;out.textContent='正在扫描图库与照片证据账本的共享身份；仅生成只读迁移计划。';
 try{
  const proposal=await JingSouPhotoEvidenceReconcile.planMigration(chrome.storage.local);
  photoEvidenceMigrationProposal=proposal;
  const p=proposal.plan,clean=!proposal.invalidIdentity&&!p.unresolved.length&&!p.conflicts.length&&!p.ambiguous.length&&p.additions.length>0;
  commit.disabled=!clean||!navigator.locks?.request;
  out.textContent='身份迁移预览：扫描 '+proposal.scanned+' 条；完整身份 '+proposal.mapped+' 条；新增映射 '+p.additions.length+' 条；已存在 '+p.unchanged.length+' 条；未映射旧记录 '+proposal.unmappedLegacy+' 条；身份损坏 '+proposal.invalidIdentity+' 条；冲突 '+p.conflicts.length+' 条；重复键 '+p.ambiguous.length+' 条；未解决 '+p.unresolved.length+' 条。'+(clean?'可写入独立追加索引；原图库和证据账本不会被改写。':'当前计划不可提交；缺失或冲突记录保持原样。');
 }catch(e){out.textContent='身份迁移预览失败：'+e.message+'；未修改任何记录。';}
 finally{photoEvidenceMigrationBusy=false;}
};
if($('photoEvidenceMigrationCommit'))$('photoEvidenceMigrationCommit').onclick=async()=>{
 const out=$('photoEvidenceMigrationStatus'),commit=$('photoEvidenceMigrationCommit'),proposal=photoEvidenceMigrationProposal;
 if(!out||photoEvidenceMigrationBusy||!proposal)return;
 photoEvidenceMigrationBusy=true;commit.disabled=true;out.textContent='正在写入独立身份映射索引并执行回读校验。';
 try{
  const result=await JingSouPhotoEvidenceReconcile.commitMigration(chrome.storage.local,navigator.locks,proposal);
  const ledger=await JingSouPhotoEvidenceReconcile.readMigration(chrome.storage.local);
  out.textContent='身份映射索引写入成功并回读一致：新增 '+result.added+' 条；索引总计 '+ledger.entries.length+' 条。旧图库、历史和照片证据记录未被覆盖。未映射旧记录仍保留，需后续单独处理。';
  photoEvidenceMigrationProposal=null;
 }catch(e){
  out.textContent='身份映射索引提交失败：'+e.message+'。原始图库和照片证据账本未被修改；若出现 MIGRATION_ROLLBACK_FAILED，需保留现场并先核对索引状态。';
 }finally{photoEvidenceMigrationBusy=false;}
};
$('open').onclick=()=>openSearches();
if($('recoverFormalSearch'))$('recoverFormalSearch').onclick=()=>openSearches(true);
(async()=>{try{
 const saved=(await chrome.storage.local.get(KEY))[KEY];snapshot=saved??null;snapshotKnown=true;pendingTask=await readPending();renderPending();
 if(saved!==undefined&&saved!==null){try{const checked=ResourceCatalog.library({tree:saved.tree,rules:saved.rules??{},collectRules:saved.collectRules??{},collection:saved.collection??null},ResourceHub,ResourceCollector,true);for(const r of Object.values(checked.collectRules))ResourceCollector.validateSelectors(r,document);({tree,rules,collectRules,collection}=checked);}catch(e){throw Error('已保存资源库或规则损坏，已禁止写入；可导入有效备份：'+e.message);}if(collection){catalog=ResourceCatalog.aggregate(collection.batches);showContext();renderCatalog();}}
 const bookmarkRecovery=await readBookmarkSearchTask();if(bookmarkRecovery&&bookmarkRecovery.collectionStatus==='pending'&&['dispatching','opened','partial'].includes(bookmarkRecovery.status)){const available=new Set(ResourceHub.flatten(tree).map(x=>x.id));if(bookmarkRecovery.targets.every(x=>available.has(x.id))){selected=new Set(bookmarkRecovery.targets.map(x=>x.id));if(!$('keyword').value)$('keyword').value=bookmarkRecovery.query;}}
 busy=true;try{await drainHistory();loaded=true;render();historyControls();if(bookmarkRecovery&&bookmarkRecovery.collectionStatus==='pending')status('发现待完成书签搜索任务 '+bookmarkRecovery.taskId+'；已恢复原网站选择。检查已打开标签页后执行采集；不会自动重放搜索提交。');await renderHealth();}finally{busy=false;historyControls();}
}catch(e){status('读取失败：'+e.message);}})();

// Feedback is only accepted while the same document and evidence remain available.
async function verifyAdaptiveFeedback(tabId,documentId,url,rule,samples){
 if(typeof documentId!=='string'||!documentId)throw Error('宿主未提供文档身份，不能记录经验');
 const tab=uniqueResultTab(await chrome.tabs.query({}),url);if(tab.id!==tabId)throw Error('学习标签页已变化');
 const items=await readResultTab(tab,url,rule,false,documentId);const urls=new Set(items.map(x=>x.url));
 if(urls.size<2||samples&&new Set(samples.filter(x=>urls.has(x.url)).map(x=>x.url)).size<2)throw Error('当前候选证据已变化，请重新学习');
 return items;
}
async function refreshAdaptiveStats(){const out=$('adaptiveStatus');if(!out||!globalThis.ResourceAdaptive)return;try{const raw=(await chrome.storage.local.get(ResourceAdaptive.KEY))[ResourceAdaptive.KEY],a=ResourceAdaptive.stats(raw);const index=$('adaptiveTermIndex');if(index){const q=($('adaptiveTermFilter')?.value||'').normalize('NFKC').trim().toLowerCase();index.replaceChildren();for(const t of ResourceAdaptive.termIndex(raw).filter(x=>!q||x.term.includes(q))){const d=elem('details');d.append(elem('summary',t.term+' · 认可 '+t.accepted+' / 反例 '+t.rejected+' / 修正 '+t.corrected));for(const e of t.entries)d.append(elem('p',e.id+' · '+e.site+' · '+({accepted:'认可',rejected:'反例',corrected:'修正'}[e.decision])));index.append(d);}}out.textContent=`共 ${a.total} 条 / ${a.sites} 站；认可 ${a.accepted}、反例 ${a.rejected}、修正 ${a.corrected}；剩余 ${a.remaining} 条容量`;}catch(e){out.textContent='经验库不可读，原件未修改，可导出取证：'+e.message;}}
if($('adaptiveRefresh'))$('adaptiveRefresh').onclick=refreshAdaptiveStats;
if($('adaptiveTermFilter'))$('adaptiveTermFilter').oninput=refreshAdaptiveStats;
if($('adaptiveExport'))$('adaptiveExport').onclick=async()=>{if(busy)return;busy=true;try{const a=ResourceAdaptive,backup=await a.exportBackup(chrome.storage.local,navigator.locks);const blob=new Blob([JSON.stringify(backup)],{type:'application/json'});if(blob.size>a.LIMIT)throw Error('经验备份超限');const href=URL.createObjectURL(blob),link=elem('a');try{link.href=href;link.download=JingSouExportNames.filename('学习经验',chrome.runtime.getManifest().version);link.click();}finally{setTimeout(()=>URL.revokeObjectURL(href),30000);}status('已请求下载经验备份（'+backup.kind+'），请检查文件；未修改经验库');}catch(e){status('经验备份未确认：'+e.message);}finally{busy=false;}};
if($('adaptiveImport'))$('adaptiveImport').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f||busy)return;busy=true;try{const a=ResourceAdaptive;if(f.size>a.LIMIT)throw Error('经验备份超限');const backup=JSON.parse(await f.text());if(!confirm('恢复经验备份？只允许同一历史的增量恢复，不覆盖分叉或损坏记录。'))return;const result=await a.restoreBackup(chrome.storage.local,navigator.locks,backup);status(result.status==='restored'?'经验恢复已回读确认；请重新学习候选':'当前经验已包含此备份，未修改');for(const p of document.querySelectorAll('.rule-preview'))p.replaceChildren();renderCollector();await refreshAdaptiveStats();}catch(e){status('经验恢复未确认：'+e.message);}finally{busy=false;}};
async function freshRuleRegistry(){return await navigator.locks.request(KEY,async()=>{await assertBase();const key=ResourceAdaptive.JOURNAL_KEY,raw=(await chrome.storage.local.get(key))[key];return ResourceAdaptive.registrySnapshot(ResourceHub.flatten(tree).filter(x=>!selected.size||selected.has(x.id)),rules,collectRules,raw,globalThis.JingSouIMUDiscovery?.catalog||[],globalThis.JingSouHDRules?.compiledRuleInventory()||[]);});}
if($('ruleRegistryRefresh'))$('ruleRegistryRefresh').onclick=async()=>{if(busy||!loaded)return;busy=true;const out=$('ruleRegistryStatus'),list=$('ruleRegistryList');list.replaceChildren();try{const all=await freshRuleRegistry(),query=String($('ruleRegistryFilter')?.value||'').trim().toLowerCase(),rows=query?all.filter(x=>x.site.toLowerCase().includes(query)||String(x.id).toLowerCase().includes(query)):all;for(const row of rows.slice(0,200)){const rev={'current':'R'+row.revisionNumber,'drift':'历史与当前规则不一致','untracked':'无修订记录'}[row.revision];list.append(elem('p',row.site+' · A 搜索 '+(row.search?'已配置':'未配置')+' / 采集 '+(row.collection?'已配置':'未配置')+' / '+rev+' · B '+(row.hdCandidateRule?'Pinterest 高清候选 '+row.hdCandidateRule:row.hdPrefixRule?'固定路径候选 '+row.hdPrefixRule:row.hdSource?'IMU 来源线索 '+row.hdSource.host:'本索引未关联')+' · C 保留现有任务保护 · D '+(row.pagination?'已配置 '+row.pagination.param:'未配置数字分页')));}out.textContent='只读索引 '+rows.length+' 站'+(rows.length>200?'（显示前200站，可按选择缩小范围）':'')+'；筛选仅影响显示，导出仍为当前选择范围；不代表联网验证，不修改规则。';}catch(err){out.textContent='索引不可读：'+err.message;}finally{busy=false;}};
if($('ruleRegistryExport'))$('ruleRegistryExport').onclick=async()=>{if(busy||!loaded)return;busy=true;const out=$('ruleRegistryStatus');try{const rows=await freshRuleRegistry(),blob=new Blob([JSON.stringify({format:'jingsou-rule-registry-readonly',version:1,createdAt:new Date().toISOString(),liveVerified:false,rows},null,2)],{type:'application/json'});if(blob.size>16*1024*1024)throw Error('索引导出超过16 MiB');const href=URL.createObjectURL(blob),a=elem('a');try{a.href=href;a.download=JingSouExportNames.filename('规则注册表只读',chrome.runtime.getManifest().version);a.click();}finally{setTimeout(()=>URL.revokeObjectURL(href),30000);}out.textContent='已请求导出 '+rows.length+' 站只读索引；不是可部署规则包，未修改正式规则。';}catch(err){out.textContent='索引导出未确认：'+err.message;}finally{busy=false;}};
// No storage, permission requests, navigation, automatic engine assignment or rule writes.
if($('pageChainReview'))$('pageChainReview').onchange=async e=>{const file=e.target.files[0];e.target.value='';const out=$('pageChainReviewStatus');if(!file)return;if(busy){out.textContent='工作台忙，请重新选择文件';return;}busy=true;out.textContent='正在预审（只读）';try{const C=ResourceCollector,X=JingSouReverseRuleExtractor;if(file.size>C.PAGE_CHAIN_EVIDENCE_LIMIT)throw Error('行为链证据超限');const p=C.readPageChainEvidence(await file.text()),r=X.reviewPageChain(X.build(JingSouEngineRuleSeeds.current()),p);out.textContent=r.origin+' · '+r.nodeCount+' 个观察节点 · 旧版 '+r.legacyNodes+' · 截断 '+r.truncatedNodes+'\n待审核维度：'+r.facets.join(' / ')+'\n'+(r.engines.length?r.engines.map(x=>x.id+' · 资料已有：'+(x.sourceReference.join(' / ')||'无')+' · 未知：'+(x.unknown.join(' / ')||'无')).join('\n'):'未匹配当前内置引擎（不自动登记）')+'\n仅为导入的人工观察资料，非真实站点认证，不写入正式规则；需独立核验。';}catch(err){out.textContent='预审未完成：'+err.message;}finally{busy=false;}};
if($('multiRuleReview'))$('multiRuleReview').onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file||busy||!loaded)return;busy=true;const out=$('multiRuleReviewStatus'),list=$('multiRuleReviewList');list.replaceChildren();try{if(file.size>ResourceAdaptive.MULTI_LIMIT)throw Error('规则包超限');const text=await file.text(),raw=JSON.parse(text),workflow=raw?.format===ResourceAdaptive.WORKFLOW_FORMAT?ResourceAdaptive.parseWorkflow(text):null;if(workflow){for(const step of workflow.stages){const op=workflow.operations.find(o=>o.stage===step.id);list.append(elem('p',step.id+' · '+step.state+(workflow.pack.version>=2&&op?' · '+op.action+' · 控件候选 '+(op.refs?.length||0)+' · '+(op.execution==='existing-verifier'?'原核验流程':'人工审核'):'')));}if(workflow.observations.length)list.append(elem('p','人工前后状态观察 '+workflow.observations.length+' 组；非执行回执或成功认证。'));if(!workflow.projection){out.textContent='八步草稿仅供人工审核：'+workflow.reasons.join('；');return;}const limits=workflow.pack.rule?.publisherImageLimit;
 const scope='仅 '+(workflow.pack.formReplay?.method||'GET')+'＋采集子流程';
 list.append(elem('p',limits?scope+'及来源图片核验进入下列审核。':scope+'进入下列审核，其他步骤不部署。'));
 const pagination=workflow.paginationReview;
 if(pagination?.kind==='numeric'){
  const reach=pagination.keywords===2?'两个关键词各核验 '+pagination.pages+' 页':'第一个关键词核验 '+pagination.pages+' 页，第二个关键词核验首页';
  const link= pagination.nextSelector?'；逐页核对下一页链接（'+pagination.nextSelector+'）':'';
  list.append(elem('p','数字分页：'+reach+link+'。'));
 }else if(pagination?.kind==='scroll'){
  list.append(elem('p','窗口滚动：两个关键词结果页各核验最多 '+pagination.steps+' 步，每步等待 '+pagination.delay+' 毫秒。'));
 }
 if(workflow.pack.rule?.searchReceipt)list.append(elem('p','搜索成功：正式执行要双读公开同源回执，并匹配原结果页操作标识。'));
 if(limits)list.append(elem('p','来源图片：部署时核验两个不同详情页，正式采集时最多核验 '+limits+' 个不同详情页。原图身份待人工确认。'));}const preview=await navigator.locks.request(KEY,async()=>{await assertBase();const experience=(await chrome.storage.local.get(ResourceAdaptive.KEY))[ResourceAdaptive.KEY];const result=ResourceAdaptive.reviewMultiPack(text,ResourceHub.flatten(tree),rules,collectRules,experience);const pack=ResourceAdaptive.parseExecutionPack(text);for(const row of pack.entries)ResourceCollector.validateSelectors(row.rule,document);return result;});for(const row of preview.entries){const label={'unchanged':'已存在','negative-evidence':'人工反例（阻止部署）','upgrade-pending':'待核验升级','add-pending':'待核验新增'}[row.status];list.append(elem('p',row.site+' · '+label+' · '+row.card+' · '+(row.pagination?'包含分页':'无分页')));}out.textContent='只读预审 '+preview.entries.length+' 站；未访问网站、未部署。正式部署需重新核验。';}catch(err){out.textContent='预审拒绝：'+err.message;}finally{busy=false;}};
// Explicit, non-deploying trial of a workflow against the registered GET contract.
if($('workflowTrial'))$('workflowTrial').onchange=e=>{
 const file=e.target.files[0];e.target.value='';
 if(!file)return;
 return runWorkflowTrial(()=>{
  if(file.size>ResourceAdaptive.WORKFLOW_LIMIT)throw Error('行为链规则包超限');
  return file.text();
 });
};
if($('trialSavedWorkflow'))$('trialSavedWorkflow').onclick=()=>{
 if(busy||!loaded)return;
 try{
  const site=selectedWorkflowSite();
  return runWorkflowTrial(()=>readSavedWorkflow(site),site.id);
 }catch(e){$('workflowTrialStatus').textContent=e.message;}
};
async function runWorkflowTrial(readText,siteId=null){
 if(busy||!loaded)return;
 busy=true;const out=$('workflowTrialStatus');out.textContent='正在检查试运行条件';let opened=0;
 try{
  const text=await readText(),first=$('keyword').value,second=$('multiRuleSecond').value,scrolling=!!$('workflowTrialScroll')?.checked,recover=!!$('workflowTrialRecover')?.checked,A=ResourceAdaptive;
  const source=await A.workflowExecutionFence(chrome.storage.local,text);
  const current=async()=>{if(siteId!==null&&(selected.size!==1||!selected.has(siteId)))throw Error('所选试运行站点已变化');await assertBase();await A.workflowExecutionFence(chrome.storage.local,text,source);if($('keyword').value!==first||$('multiRuleSecond').value!==second||!!$('workflowTrialScroll')?.checked!==scrolling||!!$('workflowTrialRecover')?.checked!==recover)throw Error('核验输入已变化');const experience=(await chrome.storage.local.get(A.KEY))[A.KEY];return A.workflowTrialPlan(text,ResourceHub.flatten(tree),rules,collectRules,experience,first,second);};
  const plan=await current(),{row,pages}=plan,rule=ResourceCollector.validateSelectors(row.rule,document),origins=[row.site+'/*'];
  if(siteId!==null&&row.id!==siteId)throw Error('所选试运行站点与规则不一致');
  const declaredScroll=!!rule.scrollPlan,declaredImages=!!rule.publisherImageLimit;
  const declaredNotice=recover?'':(rule.searchReceipt?'\n双读两个结果页对应的公开同源搜索回执。':'')+(declaredScroll?'\n在两个关键词结果页分别核验规则定义的窗口滚动。':'')+(declaredImages?'\n另核验两个详情页的来源图片。':'');
  if(!confirm((recover?'恢复只读复核：不会打开新标签或再次滚动。\n':'')+(plan.formReplay&&!recover?'V4/V5 原生 GET/POST 表单：在新标签页实际提交两次搜索；站点可能响应表单提交。\n':'')+'试运行已登记的 '+(plan.formReplay?.method||'GET')+' 搜索及采集规则（最多 '+pages.length+' 个标签页）？\n'+pages.join('\n')+(scrolling&&!recover&&!declaredScroll?'\n在首个关键词结果页执行一次有界窗口滚动（最多4步），可能触发网站懒加载。':'')+declaredNotice+'\n不部署、不上传、不自动重试；标签页保留供人工核验。')){out.textContent='已取消试运行；未打开页面。';return;}
  if(siteId!==null&&!same(await current(),plan))throw Error('试运行计划已变化');
  if(!await chrome.permissions.request({origins}))throw Error('未授权');
  const check=async()=>{if(!same(await current(),plan)||!await chrome.permissions.contains({origins}))throw Error('规则或授权已变化');return true;};
  const receipt=await JingSouNetworkAdmission.run(chrome.storage.local,navigator.locks,'resource:workflow-trial',async()=>{
   return A.withWorkflowTrialCheckpoint(chrome.storage.local,navigator.locks,{text,plan,source,scroll:scrolling||declaredScroll,recover},async step=>{
   if(!recover&&(declaredScroll||declaredImages)){
    const result=await verifyDeclaredWorkflowSamples(plan,rule,check,step,{onOpen:()=>opened++});
    await recheckRulePages(result.documents,rule,check);
    for(const proof of result.searchReceipts||[])await proof.recheck();
    for(const image of result.images||[])await image.recheck();
    return result;
   }
   const {result,samples}=await runWorkflowSamples(plan,rule,check,step,{recover,onOpen:()=>opened++});
   if(scrolling&&!recover){await step('scroll',samples.length);const prior=result.documents[0],grown=await captureRuleSample(prior.url,rule,prior,prior.id,{scrolling:true,check});await check();const visible=await captureRuleSample(prior.url,rule,null,prior.id,{documentId:prior.documentId,check});result.scroll=verifyRuleScroll(samples[0],grown,visible);await check();}return result;
   });
  },{current:check,wait:false});
  await check();
  out.textContent=(plan.formReplay&&!recover?(plan.formReplay.method==='POST'?'V5 POST 表单实际交接；':'V4 表单实际交接；'):'')+'样本核验通过：两个独立关键词 '+receipt.evidence.map(x=>x.count).join('/')+' 条；新增分页 '+receipt.extra+' 页。'+(receipt.scroll?'窗口滚动观察：新增 '+receipt.scroll.added+' 条独立详情；未持久化滚动规则。':'')+(receipt.scrollVerified?'两个关键词的窗口滚动核验通过；':'')+(receipt.images?.length?'来源图片核验 '+receipt.images.length+' 个详情页；':'')+(source?'草稿修订 r'+source.rev+'；':'未绑定本地修订；')+(recover?(declaredScroll||declaredImages?'恢复只读复核仅覆盖结果页，未重放滚动或来源图片核验；':'恢复只读复核，未重放滚动；'):'')+'未部署，非真实站点认证。';
 }catch(err){out.textContent='试运行未确认：'+err.message+'；已处理 '+opened+' 个目标页，保留现场，不自动重试。';}finally{busy=false;}
}
async function currentWorkflowCheckpoint(){
 const A=ResourceAdaptive,storage=chrome.storage.local;
 const shared=await A.readWorkflowTrialCheckpoint(storage);
 const site=selected.size===1?ResourceHub.flatten(tree).find(row=>selected.has(row.id)&&!row.disabled):null;
 if(site){
  const key=A.formalWorkflowCheckpointKey(site.url),row=await A.readWorkflowTrialCheckpoint(storage,key);
  if(row&&(['running','failed'].includes(row.state)||!shared||!['running','failed'].includes(shared.state)))return {key,row};
 }
 return {key:A.WORKFLOW_TRIAL_KEY,row:shared};
}
if($('workflowTrialCheckpointRefresh'))$('workflowTrialCheckpointRefresh').onclick=async()=>{try{const {row}=await currentWorkflowCheckpoint();$('workflowTrialCheckpointStatus').textContent=row?row.site+' · '+({running:'执行中或中断待核对',failed:'未确认',verified:'历史动作核验完成',acknowledged:'已人工核对'}[row.state])+' · '+row.completed+'/'+row.total+' 页 · '+row.phase+(row.recovered?' · 只读恢复（未重放滚动）':'')+'；不代表当前授权或正在执行。':'没有试运行检查点';}catch(e){$('workflowTrialCheckpointStatus').textContent=e.message;}};
if($('workflowTrialCheckpointAck'))$('workflowTrialCheckpointAck').onclick=async()=>{if(busy)return;busy=true;try{const A=ResourceAdaptive,{key,row}=await currentWorkflowCheckpoint();if(!row||!['running','failed'].includes(row.state))throw Error('没有待核对动作');if(!confirm('确认已人工核对现场？不会关闭网页、撤销操作或自动重试。'))return;await A.acknowledgeWorkflowTrial(chrome.storage.local,navigator.locks,row,Date.now,key);$('workflowTrialCheckpointStatus').textContent='已人工核对；可以重新发起搜索或试运行，不代表此前成功。';}catch(e){$('workflowTrialCheckpointStatus').textContent=e.message;}finally{busy=false;}};
if($('multiRuleExport'))$('multiRuleExport').onclick=async()=>{
 if(busy||!loaded)return;
 const out=$('multiRuleStatus'),selection=[...selected];
 busy=true;
 try{
  const data=await navigator.locks.request(ResourceAdaptive.WORKFLOW_JOURNAL_KEY,()=>navigator.locks.request(KEY,async()=>{
   await assertBase();
   const sites=ResourceHub.flatten(tree).filter(x=>!x.disabled&&(!selection.length||selection.includes(x.id))&&rules[x.id]&&collectRules[x.id]);
   if(!sites.length)throw Error('没有可导出的已配置站点');
   const markers=[];
   for(const site of sites)if(await ResourceAdaptive.formalWorkflowMarker(chrome.storage.local,site,rules[site.id]))markers.push(site);
   if(!same(selection,[...selected]))throw Error('站点选择已变化，请重新导出');
   if(markers.length){
    if(sites.length!==1)throw Error('正式表单行为链请逐站选择并单独导出');
    const [site]=sites;
    const pack=await ResourceAdaptive.formalWorkflowExport(chrome.storage.local,site,rules[site.id],collectRules[site.id]);
    if(!pack||!same(selection,[...selected]))throw Error('正式规则或站点选择已变化，请重新导出');
    return {pack,name:'正式网站行为链',message:'已请求导出当前行为链规则；接收端需保存为本地修订并重新核验部署。'};
   }
   const rows=sites.map(site=>({site:new URL(site.url).origin,template:rules[site.id],rule:collectRules[site.id],terms:[]}));
   return {pack:ResourceAdaptive.multiPack(rows),name:'多站点规则',message:'已请求导出 '+rows.length+' 站；未修改规则'};
  }));
  const blob=new Blob([JSON.stringify(data.pack,null,2)],{type:'application/json'});
  if(blob.size>ResourceAdaptive.MULTI_LIMIT)throw Error('规则包超限');
  const a=elem('a'),url=URL.createObjectURL(blob);
  a.href=url;a.download=JingSouExportNames.filename(data.name,chrome.runtime.getManifest().version);
  a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);out.textContent=data.message;
 }catch(e){out.textContent=e.message;}finally{busy=false;}
};
if($('ruleRevisionRefresh'))$('ruleRevisionRefresh').onclick=async()=>{const el=$('ruleRevisionList');try{const key=ResourceAdaptive.JOURNAL_KEY,db=ResourceAdaptive.journal((await chrome.storage.local.get(key))[key]);el.replaceChildren();for(const row of [...db.entries].reverse()){const line=elem('p','R'+row.rev+' · '+row.site+' · '+(row.action==='reverify'?'动作复核':row.action==='upgrade'?'升级':'新增')+(row.workflowSource?' · 来源草稿 r'+row.workflowSource.rev+'（摘要 '+row.workflowSource.sha256.slice(0,12)+'）':'')+' · '+(row.previousRule?.card||'无')+' → '+row.rule.card);if(row.previousRule&&row.action!=='reverify'){const button=elem('button','导出 R'+row.rev+' 回退核验包');button.onclick=async()=>{if(busy||!loaded||!line.isConnected)return;busy=true;try{const pack=await navigator.locks.request(KEY,async()=>{await assertBase();const latest=(await chrome.storage.local.get(key))[key];if(!same(ResourceAdaptive.journal(latest).entries.find(x=>x.rev===row.rev),row))throw Error('修订已变化');return ResourceAdaptive.rollbackPack(latest,row.rev,ResourceHub.flatten(tree),rules,collectRules);});const href=URL.createObjectURL(new Blob([JSON.stringify(pack)],{type:'application/json'})),a=elem('a');try{a.href=href;a.download=JingSouExportNames.filename('规则回退-R'+row.rev,chrome.runtime.getManifest().version);a.click();}finally{setTimeout(()=>URL.revokeObjectURL(href),30000);} $('ruleRevisionStatus').textContent='已请求导出回退核验包；须通过多站规则包双页面核验后部署，当前规则未修改。';}catch(e){$('ruleRevisionStatus').textContent='回退包未导出：'+e.message;}finally{busy=false;}};line.append(button);}el.append(line);}if(!db.entries.length)el.append(elem('p','暂无本版本起的多站部署记录'));}catch(e){el.textContent='规则修订历史不可读取，未覆盖：'+e.message;}};
if($('ruleRevisionExport'))$('ruleRevisionExport').onclick=async()=>{if(busy)return;busy=true;const out=$('ruleRevisionStatus');try{const key=ResourceAdaptive.JOURNAL_KEY,backup=await navigator.locks.request(KEY,async()=>ResourceAdaptive.journalBackup((await chrome.storage.local.get(key))[key]));const blob=new Blob([JSON.stringify(backup)],{type:'application/json'});if(blob.size>ResourceAdaptive.JOURNAL_BACKUP_LIMIT)throw Error('修订备份超限');const href=URL.createObjectURL(blob),a=elem('a');try{a.href=href;a.download=JingSouExportNames.filename('规则修订记录',chrome.runtime.getManifest().version);a.click();}finally{setTimeout(()=>URL.revokeObjectURL(href),30000);}out.textContent='已请求导出 '+backup.data.entries.length+' 条修订历史；请检查下载文件。';}catch(e){out.textContent='导出未确认：'+e.message;}finally{busy=false;}};
if($('ruleRevisionImport'))$('ruleRevisionImport').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f||busy)return;busy=true;const out=$('ruleRevisionStatus');try{if(f.size>ResourceAdaptive.JOURNAL_BACKUP_LIMIT)throw Error('修订备份超限');const backup=JSON.parse(await f.text());if(!confirm('仅恢复修订历史记录？不会修改正式规则，冲突或损坏历史不覆盖。'))return;const key=ResourceAdaptive.JOURNAL_KEY,result=await navigator.locks.request(KEY,async()=>{const raw=(await chrome.storage.local.get(key))[key],plan=await ResourceAdaptive.journalRestorePlan(raw,backup);if(plan.status==='restored'){if(!same(raw,(await chrome.storage.local.get(key))[key]))throw Error('修订历史已变化，请重试');await setAndVerify({[key]:plan.data});}return plan;});out.textContent=(result.status==='restored'?'恢复并回读确认 ':'历史相同或更旧，未修改 ')+result.data.entries.length+' 条；正式规则未修改。';$('ruleRevisionRefresh').click();}catch(e){out.textContent='恢复未确认：'+e.message;}finally{busy=false;}};
async function deployWorkflowRules(readText,siteId=null){if(busy||!loaded)return;busy=true;const out=$('multiRuleStatus');try{const first=$('keyword').value,second=$('multiRuleSecond').value;if(!first.trim()||!second.trim()||first.normalize('NFKC').trim().toLowerCase()===second.normalize('NFKC').trim().toLowerCase())throw Error('请输入两个不同关键词');const text=await readText(),isWorkflow=JSON.parse(text)?.format===ResourceAdaptive.WORKFLOW_FORMAT,pack=ResourceAdaptive.parseExecutionPack(text),plan=ResourceAdaptive.deploymentPlan(pack,ResourceHub.flatten(tree),rules,collectRules),source=isWorkflow?await ResourceAdaptive.workflowExecutionFence(chrome.storage.local,text):null,v4=isWorkflow&&ResourceAdaptive.parseWorkflow(text).pack.version>=4;if(v4&&!source)throw Error('V4 正式部署必须先保存本地学习修订');if(!v4&&plan.some(row=>row.rule.pagination?.nextSelector))throw Error('下一页链接核验须随正式表单行为链部署');if(!v4&&plan.some(row=>row.rule.searchReceipt))throw Error('搜索回执须随正式表单行为链部署');if(!v4&&plan.some(row=>row.rule.publisherImageLimit))throw Error('来源图片核验须随正式表单行为链部署');const fresh=v4?plan.map(x=>x.unchanged?{...x,unchanged:false,reverify:true,previousRule:x.rule}:x):plan.filter(x=>!x.unchanged);const checkSource=async()=>{if(siteId!==null&&(selected.size!==1||!selected.has(siteId)||plan.length!==1||plan[0].id!==siteId))throw Error('所选部署站点已变化');if(isWorkflow)await ResourceAdaptive.workflowExecutionFence(chrome.storage.local,text,source);};if(source)for(const row of fresh){row.workflowSource=source;if(v4)row.formReplay=true;}if(!fresh.length){out.textContent='规则均已存在，未修改';return;}const experience=(await chrome.storage.local.get(ResourceAdaptive.KEY))[ResourceAdaptive.KEY];for(const row of fresh)if(ResourceAdaptive.rejectedForDeployment(experience,row.site,row.rule))throw Error('存在本站人工反例：'+row.site);const upgrading=fresh.some(x=>x.upgrade),reverifying=fresh.some(x=>x.reverify);if(!confirm((v4?'V4/V5 将实际提交两次已学习的原生 GET/POST 表单并核验结果。配置了来源图片核验时，还需复核两个详情页。\n':isWorkflow?'仅核验并部署 GET＋采集子流程；弹窗、上传、原图等步骤不会执行。\n':'')+'核验 '+fresh.length+' 站并一次性'+(reverifying?'复核已学习动作（采集规则不变，保留旧修订）？':upgrading?'升级正式规则（仅限旧版本完全匹配，保留备份）':'部署新增规则？不会替换正式规则。')))return;await checkSource();if(!await chrome.permissions.request({origins:[...new Set(fresh.map(x=>x.site+'/*'))]}))throw Error('未授权');const next={...collectRules};let verifiedCount=0;const verifiedTabs=[];for(const row of fresh){const rule=ResourceCollector.validateSelectors(row.rule,document);let receipt;try{await checkSource();if(v4){const A=ResourceAdaptive,origins=[row.site+'/*'],trial=A.workflowTrialPlan(text,ResourceHub.flatten(tree),rules,collectRules,experience,first,second);const check=async()=>{await assertBase();await checkSource();if($('keyword').value!==first||$('multiRuleSecond').value!==second||!await chrome.permissions.contains({origins})||A.rejectedForDeployment((await chrome.storage.local.get(A.KEY))[A.KEY],row.site,rule))throw Error('V4 核验输入、授权或反例已变化');return true;};receipt=await JingSouNetworkAdmission.run(chrome.storage.local,navigator.locks,'resource:workflow-deploy',()=>A.withWorkflowTrialCheckpoint(chrome.storage.local,navigator.locks,{text,plan:trial,source,scroll:!!rule.scrollPlan},async step=>{return verifyDeclaredWorkflowSamples(trial,rule,check,step);}),{current:check,wait:false});}else receipt=await verifyRulePages({url:row.site},row.template,rule,first,second,async()=>{await assertBase();return $('keyword').value===first&&$('multiRuleSecond').value===second;});}catch(error){throw Error('部署核验文档身份或样本无效：'+error.message);}await checkSource();verifiedTabs.push({rule,documents:receipt.documents,images:receipt.images||[],links:receipt.links||[],searchReceipts:receipt.searchReceipts||[]});next[row.id]=rule;out.textContent='已核验 '+(++verifiedCount)+'/'+fresh.length+' 站；尚未部署';}const checkInputs=()=>{if($('keyword').value!==first||$('multiRuleSecond').value!==second)throw Error('核验输入已变化');};checkInputs();const deploy=()=>navigator.locks.request(ResourceAdaptive.KEY,async()=>{await checkSource();const latest=(await chrome.storage.local.get(ResourceAdaptive.KEY))[ResourceAdaptive.KEY];for(const row of fresh)if(ResourceAdaptive.rejectedForDeployment(latest,row.site,row.rule))throw Error('部署前发现本站人工反例：'+row.site);const check=async()=>{checkInputs();for(const prior of verifiedTabs){try{await recheckRulePages(prior.documents,prior.rule);for(const image of prior.images)await image.recheck();for(const proof of prior.searchReceipts)await proof.recheck();for(const link of prior.links)await checkNextPageLink(link.prior,link.next,prior.rule);}catch(error){throw Error('部署前文档身份已变化或样本失效：'+error.message);}}checkInputs();await checkSource();};await commit({tree,rules,collectRules:next,collection},null,false,false,fresh,check);});if(isWorkflow)await navigator.locks.request(ResourceAdaptive.WORKFLOW_JOURNAL_KEY,deploy);else await deploy();collectRules=next;renderCollector();out.textContent=(reverifying?'动作复核 ':upgrading?'升级 ':'新增 ')+fresh.length+' 站规则已提交并回读；'+(upgrading||reverifying?'旧规则快照已备份':'原有规则保留');}catch(err){out.textContent='部署未确认：'+err.message;}finally{busy=false;}}
if($('multiRuleImport'))$('multiRuleImport').onchange=e=>{
 const file=e.target.files[0];
 e.target.value='';
 if(!file)return;
 return deployWorkflowRules(()=>{
  if(file.size>ResourceAdaptive.MULTI_LIMIT)throw Error('规则包超限');
  return file.text();
 });
};
function selectedWorkflowSite(){
 if(selected.size!==1)throw Error('请选择一个站点以读取已保存行为链。');
 const [siteId]=selected,site=ResourceHub.flatten(tree).find(row=>row.id===siteId&&!row.disabled);
 if(!site||!rules[siteId])throw Error('所选站点缺少搜索模板。');
 return site;
}
async function readSavedWorkflow(site){
 const {rows}=await ResourceAdaptive.workflowHistory(chrome.storage.local,new URL(site.url).origin);
 const head=rows.filter(row=>row.pack.mode==='keyword').at(-1);
 if(!head)throw Error('所选站点没有已保存的关键词行为链');
 return JSON.stringify(head.pack);
}
if($('deploySavedWorkflow'))$('deploySavedWorkflow').onclick=()=>{
 if(busy||!loaded)return;
 try{
  const site=selectedWorkflowSite();
  return deployWorkflowRules(()=>readSavedWorkflow(site),site.id);
 }catch(e){$('multiRuleStatus').textContent=e.message;}
};
// The document ID alone does not fence SPA DOM changes. Keep bounded, transient
// exact sample evidence; do not persist search terms, result rows or approval.
async function captureRuleSample(url,rule,prior=null,expectedTabId=null,{scrolling=false,documentId=null,check=null}={}){
 const tab=uniqueResultTab(await chrome.tabs.query({}),url);
 if(prior&&tab.id!==prior.id||expectedTabId!==null&&tab.id!==expectedTabId)throw Error('核验页面已变化');
 const origin=new URL(url).origin;
 let row,frameToken=null;if(scrolling&&rule.scrollPlan){const grown=await ResourceCollector.collectBoundScroll(chrome,tab.id,url,rule,{documentId:prior?.documentId||documentId,check:check||(()=>true)});row={result:grown,documentId:grown.documentId};}else if(rule.scopedFrameUrl&&!scrolling){const stable=await ResourceCollector.recoverStableExtraction(chrome,tab.id,url,rule,{documentId:prior?.documentId||documentId,check:check||(()=>true)});frameToken=stable.frameToken;if(prior?.frameToken&&prior.frameToken!==frameToken)throw Error('核验框架文档已变化');row={result:stable.items,documentId:stable.documentId};}else row=await ResourceCollector.executeBound(chrome,tab.id,url,scrolling?ResourceCollector.extractScrolling:ResourceCollector.extract,scrolling?[url,rule,4,400,true]:[url,rule],{documentId:prior?.documentId||documentId,beforeAction:async()=>await chrome.permissions.contains({origins:[origin+'/*']})&&(!check||await check()===true)});
 const sampleKey=items=>{if(!Array.isArray(items)||items.length>200||items.some(x=>!x||typeof x.title!=='string'||!x.title.trim()||!ResourceHub.safeUrl(x.url)||new URL(x.url).origin!==origin||x.url===url))throw Error('采集核验样本无效');const key=JSON.stringify(items.map(canonical).sort());if(key.length>1024*1024)throw Error('采集核验证据超限');return key;};
 const items=scrolling?row.result?.items:row.result,key=sampleKey(items);
 if(scrolling&&(!prior||sampleKey(row.result?.initial)!==prior.key))throw Error('滚动前即时样本已变化');
 if(prior&&!scrolling&&prior.key!==key)throw Error('核验样本内容已变化，请重新核验');
 return {id:tab.id,url,documentId:row.documentId,key,items,...(frameToken?{frameToken}:{})};
}
async function checkNextPageLink(prior,next,rule,check){
 const origins=[new URL(prior.url).origin+'/*'];
 const beforeAction=async()=>await chrome.permissions.contains({origins})&&(!check||await check()===true);
 const {result}=await ResourceCollector.executeBound(chrome,prior.id,prior.url,ResourceCollector.verifyNextPageLink,[prior.url,next,rule.pagination.nextSelector],{documentId:prior.documentId,beforeAction});
 if(result!==true)throw Error('页面上的下一页链接与已审核分页目标不一致');
}
// The same bounded, document-bound sample execution for trial and deployment.
async function verifySearchReceipt(sample,rule,check){
 const C=ResourceCollector,Q=JingSouGalleryQuality,origin=new URL(sample.url).origin;
 const permitted=()=>chrome.permissions.contains({origins:[origin+'/*']});
 const read=async()=>(await C.executeBound(chrome,sample.id,sample.url,C.readSearchOperationId,[sample.url,rule.operationSelector],{documentId:sample.documentId,beforeAction:check})).result;
 const operationId=await read();
 if(!operationId)throw Error('结果文档缺少唯一有效的搜索操作标识');
 const url=origin+rule.path.replace('{operationId}',operationId);
 const receipt=await JingSouScopedLearning.verifyBusinessReceipt({url,operationId,idField:rule.idField,statusField:rule.statusField,expectedStatus:rule.expectedStatus},{site:origin,quality:Q,permitted,current:async()=>await check()===true&&await read()===operationId});
 if(receipt.state!=='supplied-contract-matched')throw Error('搜索回执与当前结果文档不匹配或已经变化');
 const contract={url,operationId,idField:rule.idField,statusField:rule.statusField,expectedStatus:rule.expectedStatus};
 return {operationId,recheck:async()=>{
  if(!await permitted()||await read()!==operationId)throw Error('搜索操作标识在写入前已变化');
  const finalReceipt=await JingSouScopedLearning.recheckBusinessReceipt(contract,{site:origin,quality:Q,permitted,current:async()=>await check()===true&&await read()===operationId});
  if(finalReceipt.state!=='supplied-contract-matched')throw Error('搜索业务回执在写入前已变化或不匹配');
 }};
}
async function runWorkflowSamples(plan,rule,check,step,{recover=false,onOpen=()=>{}}={}){
 const samples=[],links=[];for(const url of plan.pages){await check();await step('pages',samples.length);await check();const i=samples.length;let tab,documentId=null;
  if(!recover&&plan.formReplay&&i<2){if((await chrome.tabs.query({})).some(t=>t.url===url||t.pendingUrl===url))throw Error('V4 请先关闭已有同址结果页，避免重复提交');tab=await pageTab(plan.formReplay.entryUrl,{fresh:true});onOpen();await check();const result=await ResourceCollector.executeWorkflowGetForm(chrome,tab.id,plan.formReplay.entryUrl,url,plan.formReplay.selector,plan.formReplay.key,plan.formReplay.queries[i],check,plan.formReplay.actionUrl||null,plan.formReplay.pageParam||null,plan.formReplay.disclosure||null);documentId=result.documentId;}
  else{
   if(i>=2&&rule.pagination?.nextSelector){
    const group=(plan.pageGroups||[[plan.urls[0],...plan.pages.slice(2)],[plan.urls[1]]]).find(group=>group.includes(url));
    const prior=samples.find(sample=>sample.url===group[group.indexOf(url)-1]);
    await checkNextPageLink(prior,url,rule,check);
    links.push({prior,next:url});
   }
   tab=recover?uniqueResultTab(await chrome.tabs.query({}),url):await pageTab(url);onOpen();
  }
  await check();samples.push(await captureRuleSample(url,rule,null,tab.id,{documentId,check}));await step('pages',samples.length);
 }
 await check();await step('recheck',samples.length);const result=verifyRuleSamples(plan.urls,samples,plan.pageGroups);if(rule.searchReceipt&&!recover){
  const first=await verifySearchReceipt(samples[0],rule.searchReceipt,check),second=await verifySearchReceipt(samples[1],rule.searchReceipt,check);
  if(first.operationId===second.operationId)throw Error('两个关键词复用了同一搜索操作标识');
  result.searchReceipts=[first,second];
 }await recheckRulePages(result.documents,rule,check);await check();return {result:{...result,...(links.length?{links}:{})},samples};
}
async function verifyRulePages(site,template,rule,first,second,check=null){
 const {urls,pages}=ResourceAdaptive.samplePageUrls(site,template,rule,first,second);
 const samples=[];for(const url of pages){if(check&&await check()!==true)throw Error('核验输入已变化');samples.push(await captureRuleSample(url,rule,null,null,{check}));}
 return rule.scrollPlan?verifyDeploymentScroll(urls,samples,rule,check):verifyRuleSamples(urls,samples);
}
async function verifyDeclaredWorkflowSamples(trial,rule,check,step,options){
 const {result,samples}=await runWorkflowSamples(trial,rule,check,step,options);
 let receipt=result;
 if(rule.scrollPlan){
  await step('scroll',samples.length);
  receipt={...receipt,...await verifyDeploymentScroll(trial.urls,samples,rule,check)};
 }
 if(rule.publisherImageLimit){
  const first=samples[0].items[0].url;
  const second=samples[1].items.find(item=>item.url!==first)?.url;
  if(!second)throw Error('需两个独立结果详情页核验来源图片');
  if(!confirm('核验两个关键词各一个详情页的同源来源图片？'))throw Error('未确认来源图片核验');
  const imageA=await readPublisherImage(first,check);
  const imageB=await readPublisherImage(second,check);
  return {...receipt,images:[imageA,imageB]};
 }
 return receipt;
}
async function verifyDeploymentScroll(urls,samples,rule,check){
 verifyRuleSamples(urls,samples);
 if(check&&await check()!==true)throw Error('核验输入已变化');
 if(!confirm('在两个独立关键词结果页执行有界滚动并恢复原位置？'))throw Error('未确认滚动核验');
 for(let i=0;i<2;i++){
  const prior=samples[i];
  const grown=await captureRuleSample(prior.url,rule,prior,prior.id,{scrolling:true,check});
  const visible=await captureRuleSample(prior.url,rule,null,prior.id,{documentId:prior.documentId,check});
  verifyRuleScroll(prior,grown,visible);
  samples[i]=visible;
 }
 return {...verifyRuleSamples(urls,samples),scrollVerified:true};
}
// Both trial and deployment must pass identical independent-document and new-page checks.
function verifyRuleSamples(urls,samples,pageGroups=null){
 if(!Array.isArray(samples)||samples.length<2||samples.length>6||samples[0].url!==urls[0]||samples[1].url!==urls[1]||new Set(samples.map(x=>x.url)).size!==samples.length)throw Error('核验样本地址无效');
 if(new Set(samples.map(x=>x.documentId)).size!==samples.length||new Set(samples.map(x=>x.id)).size!==samples.length)throw Error('需要独立标签页和文档样本');
 const evidence=ResourceCollector.verifyExtraction(urls,samples.slice(0,2).map(x=>x.items));
 pageGroups??=[[urls[0],...samples.slice(2).map(sample=>sample.url)],[urls[1]]];
 const byUrl=new Map(samples.map(sample=>[sample.url,sample])),grouped=pageGroups.flat();
 if(pageGroups.length!==2||pageGroups.some((group,i)=>group[0]!==urls[i])||grouped.length!==samples.length||new Set(grouped).size!==samples.length||grouped.some(url=>!byUrl.has(url)))throw Error('分页核验分组无效');
 for(const group of pageGroups){
  const [first,...extraUrls]=group.map(url=>byUrl.get(url));
  const seen=new Set(first.items.map(item=>item.url));
  for(const extra of extraUrls){
   ResourceCollector.verifyExtraction([first.url,extra.url],[first.items,extra.items]);
   if(!extra.items.some(item=>!seen.has(item.url)))throw Error('分页未发现新增独立资源');
   for(const item of extra.items)seen.add(item.url);
  }
 }
 const documents=samples.map(({items,...r})=>r);return {evidence,samples:samples.slice(0,2).map(x=>x.items),documents,extra:samples.length-2};
}
// A bounded scroll trial is exploratory evidence only. Do not replay scrolling
// to certify it; require a fresh read from the same document after restoration.
function verifyRuleScroll(before,grown,visible){
 if(!before||!grown||!visible||[grown,visible].some(x=>x.id!==before.id||x.url!==before.url||x.documentId!==before.documentId))throw Error('滚动样本文档不一致');
 const urls=sample=>new Set(sample.items.map(x=>new URL(x.url).href)),a=urls(before),b=urls(grown),c=urls(visible);
 const added=[...b].filter(x=>!a.has(x));
 if(a.size<2||!added.length||[...a].some(x=>!b.has(x)))throw Error('滚动未核验到新增独立资源，或原结果已变化');
 if(c.size<2||[...c].some(x=>!b.has(x))||!added.some(x=>c.has(x)))throw Error('滚动后回读未确认');
 return {added:added.length,count:b.size};
}
async function recheckRulePages(documents,rule,check=null){for(const prior of documents){if(check&&await check()!==true)throw Error('核验规则或授权已变化');await captureRuleSample(prior.url,rule,prior,prior.id,{check});if(check&&await check()!==true)throw Error('核验规则或授权已变化');}}
function renderCollector(){
 const root=$('collectRules');root.replaceChildren();
 for(const site of selectedEditorSites()){
  const d=elem('div'),title=elem('strong',site.title),fields={};d.append(title);
  for(const k of ['card','title','link','cover','identifier','exclude','scopedRoot','scopedFrameUrl']){const i=elem('input');i.placeholder=k;i.value=collectRules[site.id]?.[k]||'';fields[k]=i;d.append(i);}
  const type=elem('select');for(const k of ResourceCatalog.types){const o=elem('option',k);o.value=k;type.append(o);}type.value=collectRules[site.id]?.type||'other';d.append(type);
  const pageLabel=elem('label','可选分页（固定数字查询参数；默认仅采一页）'),pageParam=elem('input'),pageCount=elem('select');pageParam.placeholder='例如 page（须存在于搜索模板）';pageParam.value=collectRules[site.id]?.pagination?.param||'';pageParam.setAttribute('aria-label','分页参数');pageCount.setAttribute('aria-label','最多采集页数');
  for(const n of [1,2,3]){const o=elem('option',n+' 页');o.value=String(n);pageCount.append(o);}pageCount.value=String(collectRules[site.id]?.pagination?.pages||1);pageLabel.append(pageParam,pageCount);d.append(pageLabel);
  const scrollLabel=elem('label','有界动态滚动规则（双页面实际滚动核验）'),learnedScroll=elem('input');learnedScroll.type='checkbox';let draftScrollPlan=collectRules[site.id]?.scrollPlan||{steps:4,delay:400};learnedScroll.checked=!!collectRules[site.id]?.scrollPlan;scrollLabel.append(learnedScroll);d.append(scrollLabel);const metaBox=elem('details'),metaInputs={};metaBox.append(elem('summary','可选资源元数据 CSS 选择器'));for(const k of ResourceCollector.metadataFields){const label=elem('label',k),i=elem('input');i.placeholder='metadata.'+k;i.value=collectRules[site.id]?.metadata?.[k]||'';metaInputs[k]=i;label.append(i);metaBox.append(label);}d.append(metaBox);
  let draftNextSelector=collectRules[site.id]?.pagination?.nextSelector,draftPublisherImages=collectRules[site.id]?.publisherImageLimit,draftSearchReceipt=collectRules[site.id]?.searchReceipt;
  function readRule(){const raw={...Object.fromEntries(Object.entries(fields).map(([k,i])=>[k,i.value])),type:type.value,metadata:Object.fromEntries(Object.entries(metaInputs).filter(([,i])=>i.value.trim()).map(([k,i])=>[k,i.value]))};if(learnedScroll.checked)raw.scrollPlan=draftScrollPlan;if(Number(pageCount.value)>1)raw.pagination={param:pageParam.value.trim(),pages:Number(pageCount.value),...(draftNextSelector?{nextSelector:draftNextSelector}:{})};if(draftPublisherImages)raw.publisherImageLimit=draftPublisherImages;if(draftSearchReceipt)raw.searchReceipt=draftSearchReceipt;return ResourceCollector.validateSelectors(ResourceCollector.rule(raw),document);}
  let learningDraft=null,draftRequired=false,proof=null;const previewBox=elem('div');previewBox.className='rule-preview';const invalidate=()=>{proof=null;previewBox.replaceChildren();};const markDraft=()=>{draftRequired=true;invalidate();};for(const i of [...Object.values(fields),...Object.values(metaInputs),type,pageParam,pageCount,learnedScroll])i.addEventListener('input',invalidate);
  const save=elem('button','保存采集规则');save.onclick=async()=>{if(busy||!loaded)return;busy=true;try{const v=readRule();if(v.pagination?.nextSelector||v.publisherImageLimit||v.searchReceipt)throw Error('来源图片、下一页链接或搜索回执配置须通过正式行为链部署');if(v.pagination){const probe=ResourceHub.searchUrl(site,rules[site.id],'page-validation');ResourceCollector.pageUrls(probe,v,rules[site.id]);}const mustVerify=draftRequired||!!(v.pagination||v.scopedRoot||v.scrollPlan||collectRules[site.id]?.scopedRoot||collectRules[site.id]?.scrollPlan)&&!same(v,collectRules[site.id]);const receipt=proof;const checkProof=async()=>{if(!receipt||receipt!==proof||!d.isConnected||receipt.key!==JSON.stringify(readRule())||receipt.key!==JSON.stringify(v)||v.scrollPlan&&!receipt.scrollVerified||receipt.first!==$('keyword').value||receipt.second!==second.value||receipt.template!==rules[site.id])throw Error('草稿需先通过当前规则的双页面核验');await recheckRulePages(receipt.documents,v);if(receipt!==proof||receipt.key!==JSON.stringify(readRule())||receipt.first!==$('keyword').value||receipt.second!==second.value||receipt.template!==rules[site.id]||!d.isConnected)throw Error('核验输入已变化');};if(mustVerify){await checkProof();if(!confirm('保存已核验的采集草稿为本站正式规则？保留原版本快照。'))return;}const next={...collectRules,[site.id]:v},plan=ResourceAdaptive.manualRevisionPlan(site,rules[site.id],collectRules[site.id],v);const deploy=()=>commit({tree,rules,collectRules:next,collection},null,false,false,plan,mustVerify?checkProof:null);if(mustVerify){await navigator.locks.request(ResourceAdaptive.KEY,async()=>{const latest=(await chrome.storage.local.get(ResourceAdaptive.KEY))[ResourceAdaptive.KEY];if(ResourceAdaptive.rejectedForDeployment(latest,site.url,v))throw Error('存在本站人工反例，请先明确修正经验');await deploy();});}else await deploy();collectRules=next;draftRequired=false;proof=null;status('采集规则已保存');await renderHealth();}catch(e){invalidate();status('未保存：'+e.message);}finally{busy=false;}};
  const preview=elem('button','预检规则（只读，不保存）');preview.onclick=async()=>{if(busy||!loaded)return;previewBox.replaceChildren();busy=true;try{
   const keyword=$('keyword').value,r=readRule(),key=JSON.stringify(r),url=ResourceHub.searchUrl(site,rules[site.id],keyword),pages=ResourceCollector.pageUrls(url,r,rules[site.id]);
   if(!await chrome.permissions.request({origins:[new URL(url).origin+'/*']}))throw Error('未授权预检');
   const tab=uniqueResultTab(await chrome.tabs.query({}),url);const items=await readResultTab(tab,url,r,false);
   if(!d.isConnected||$('keyword').value!==keyword||JSON.stringify(readRule())!==key)return status('预检输入已变化，结果未显示');
   previewBox.append(elem('p','当前页匹配 '+items.length+' 条（最多200条），计划 '+pages.length+' 页；未保存规则或资源。'));for(const item of items.slice(0,5))previewBox.append(elem('p',item.title+' · '+item.url));status('规则预检完成（不是全站验收）');
  }catch(e){status('预检失败：'+e.message);}finally{busy=false;}};d.append(save,preview);
  const second=elem('input');second.placeholder='第二个关键词（需已打开对应搜索页）';second.addEventListener('input',invalidate);d.append(second);
  const verifyRule=elem('button',learnedScroll.checked?'双页面采集规则核验（滚动另行确认）':'双页面采集规则核验（只读）');learnedScroll.addEventListener('input',()=>{verifyRule.textContent=learnedScroll.checked?'双页面采集规则核验（滚动另行确认）':'双页面采集规则核验（只读）';});verifyRule.onclick=async()=>{if(busy||!loaded)return;busy=true;previewBox.replaceChildren();try{
   proof=null;const first=$('keyword').value,other=second.value,r=readRule(),key=JSON.stringify(r),template=rules[site.id];
   if(!first.trim()||!other.trim()||first.normalize('NFKC').trim().toLowerCase()===other.normalize('NFKC').trim().toLowerCase())throw Error('需要两个不同关键词');
   const urls=[first,other].map(q=>ResourceHub.searchUrl(site,template,q));if(urls[0]===urls[1])throw Error('两个搜索地址相同');
   if(!await chrome.permissions.request({origins:[new URL(urls[0]).origin+'/*']}))throw Error('未授权核验');
   const assertInput=()=>{if(!d.isConnected||$('keyword').value!==first||second.value!==other||JSON.stringify(readRule())!==key||rules[site.id]!==template)throw Error('核验输入已变化');};
   const {samples,documents,evidence,extra,scrollVerified}=await verifyRulePages(site,template,r,first,other,()=>{assertInput();return true;});
   assertInput();await recheckRulePages(documents,r);assertInput();
   for(let i=0;i<2;i++){previewBox.append(elem('p','样本 '+(i+1)+'：'+evidence[i].count+' 条不同资源'));for(const item of samples[i].slice(0,3))previewBox.append(elem('p',item.title+' · '+item.url));}
   proof={first,second:other,key,template,documents,scrollVerified};status('双页面采集核验通过'+(scrollVerified?'，两次实际滚动增长已核验':'')+(extra?'，额外分页 '+extra+' 页通过':'')+'；未保存规则，不代表全站验收');
  }catch(e){previewBox.replaceChildren();status('双页面核验失败：'+e.message);}finally{busy=false;}};d.append(verifyRule);
  const termInput=elem('input');termInput.placeholder='人工词条（可选，逗号分隔，例如景观、标题）';termInput.maxLength=600;termInput.setAttribute('aria-label','人工经验词条');d.append(termInput);const readTerms=()=>ResourceAdaptive.terms(termInput.value.split(/[,，、]/).map(x=>x.trim()).filter(Boolean));
  const recall=elem('button','按词条调回本站规则草稿');recall.onclick=async()=>{if(busy||!loaded||!d.isConnected)return;busy=true;previewBox.replaceChildren();try{const labels=readTerms(),raw=(await chrome.storage.local.get(ResourceAdaptive.KEY))[ResourceAdaptive.KEY];if(!d.isConnected)return;const rows=ResourceAdaptive.recall(raw,site.url,labels);if(!rows.length){previewBox.append(elem('p','无匹配的本站正向经验；不使用其他网站规则。'));return;}for(const row of rows){const r=ResourceCollector.validateSelectors(row.rule,document),line=elem('div');line.append(elem('p',row.id+' · '+(row.terms.join('、')||'未分类')+' · '+r.card));const use=elem('button','填入草稿（不保存）');use.onclick=()=>{if(busy||!d.isConnected||!line.isConnected)return;markDraft();learningDraft=null;for(const [k,i] of Object.entries(fields))i.value=r[k]||'';for(const [k,i] of Object.entries(metaInputs))i.value=r.metadata?.[k]||'';type.value=r.type||'other';pageParam.value=r.pagination?.param||'';pageCount.value=String(r.pagination?.pages||1);draftNextSelector=r.pagination?.nextSelector;draftPublisherImages=r.publisherImageLimit;draftSearchReceipt=r.searchReceipt;draftScrollPlan=r.scrollPlan||{steps:4,delay:400};learnedScroll.checked=!!r.scrollPlan;learnedScroll.dispatchEvent(new Event('input'));previewBox.replaceChildren();status('本站历史草稿已填入；请重新预检，不是正式规则。');};line.append(use);previewBox.append(line);}}catch(e){status('经验检索失败：'+e.message);}finally{busy=false;}};d.append(recall);
  const transfer=elem('button','跨站词条规则参考（仅草稿）');transfer.onclick=async()=>{if(busy||!loaded||!d.isConnected)return;busy=true;previewBox.replaceChildren();try{const labels=readTerms(),inputs=[...Object.values(fields),...Object.values(metaInputs),type,pageParam,pageCount,termInput],snapshot=JSON.stringify(inputs.map(i=>i.value));if(!labels.length)throw Error('请先输入词条');const raw=(await chrome.storage.local.get(ResourceAdaptive.KEY))[ResourceAdaptive.KEY];if(!d.isConnected||JSON.stringify(inputs.map(i=>i.value))!==snapshot)throw Error('草稿已变化，请重试');const rows=ResourceAdaptive.transferDrafts(raw,site.url,labels);if(!rows.length){previewBox.append(elem('p','没有可参考的跨站正向规则（含反例冲突排除）。'));return;}for(const row of rows){const r=ResourceCollector.validateSelectors(row.rule,document),line=elem('div');line.append(elem('p',r.card+' · '+row.donors.length+' 个参考站点 · '+row.conflicts+' 个冲突站点'));for(const donor of row.donors.slice(0,5))line.append(elem('p',donor.site+' · '+donor.id));const use=elem('button','引用选择器为草稿（不含分页）');use.onclick=()=>{if(busy||!d.isConnected||!line.isConnected)return;if(JSON.stringify(inputs.map(i=>i.value))!==snapshot){status('草稿已变化，请重新检索跨站经验');return;}markDraft();learningDraft=null;for(const [k,i] of Object.entries(fields))i.value=r[k]||'';for(const [k,i] of Object.entries(metaInputs))i.value=r.metadata?.[k]||'';type.value=r.type||'other';pageParam.value='';pageCount.value='1';draftNextSelector=undefined;draftPublisherImages=undefined;draftSearchReceipt=undefined;draftScrollPlan={steps:4,delay:400};learnedScroll.checked=false;learnedScroll.dispatchEvent(new Event('input'));previewBox.replaceChildren();status('跨站选择器已填入草稿，未保存；请在本站双页面核验。');};line.append(use);previewBox.append(line);}}catch(e){status('跨站经验参考失败：'+e.message);}finally{busy=false;}};d.append(transfer);
  const learnPage=elem('button','识别下一页规则（只读）');learnPage.onclick=async()=>{if(busy||!loaded||!d.isConnected)return;busy=true;previewBox.replaceChildren();try{const keyword=$('keyword').value,template=rules[site.id],url=ResourceHub.searchUrl(site,template,keyword),before=[pageParam.value,pageCount.value];if(!await chrome.permissions.request({origins:[new URL(url).origin+'/*']}))throw Error('未授权');const tab=uniqueResultTab(await chrome.tabs.query({}),url),result=await ResourceCollector.executeBound(chrome,tab.id,url,JingSouSearchContinuation.inspectLinks,[url]);if(!d.isConnected||$('keyword').value!==keyword||rules[site.id]!==template||pageParam.value!==before[0]||pageCount.value!==before[1])throw Error('分页上下文已变化');const candidate=JingSouSearchContinuation.learnNumericPage(url,result.result,template);if(!candidate)throw Error('未发现唯一、固定步长+1且与搜索模板一致的下一页链接；保留现有规则');markDraft();pageParam.value=candidate.param;pageCount.value=String(candidate.pages);draftNextSelector=undefined;learningDraft=null;status('分页候选已填入草稿（2页）；需预检及手动保存，未执行翻页。');}catch(e){status('翻页识别失败：'+e.message);}finally{busy=false;}};d.append(learnPage);
  const packExport=elem('button','导出本站规则草稿包'),packImport=elem('input'),packLoad=elem('button','导入本站规则草稿包');packImport.type='file';packImport.accept='.json,application/json';packImport.hidden=true;packImport.setAttribute('aria-label','本站规则草稿包');
  packExport.onclick=()=>{if(busy||!loaded)return;try{const pack=ResourceAdaptive.makeDraftPack(site.url,readRule(),readTerms()),blob=new Blob([JSON.stringify(pack,null,2)],{type:'application/json'});if(blob.size>ResourceAdaptive.PACK_LIMIT)throw Error('规则包超限');const href=URL.createObjectURL(blob),a=elem('a');a.href=href;a.download=JingSouExportNames.filename('规则草稿',chrome.runtime.getManifest().version);a.click();setTimeout(()=>URL.revokeObjectURL(href),30000);status('已请求下载本站规则草稿包；不修改正式规则');}catch(e){status('草稿包导出失败：'+e.message);}};
  packLoad.onclick=()=>{if(!busy&&loaded)packImport.click();};packImport.onchange=async()=>{const file=packImport.files?.[0];packImport.value='';if(!file||busy||!loaded)return;busy=true;const inputs=[...Object.values(fields),...Object.values(metaInputs),type,pageParam,pageCount,termInput],before=JSON.stringify(inputs.map(i=>i.value));try{if(file.size>ResourceAdaptive.PACK_LIMIT)throw Error('规则包超限');const pack=ResourceAdaptive.parseDraftPack(await file.text(),site.url),r=ResourceCollector.validateSelectors(pack.rule,document);if(!d.isConnected||JSON.stringify(inputs.map(i=>i.value))!==before)throw Error('草稿已变化，请重试');if(r.pagination)ResourceCollector.pageUrls(ResourceHub.searchUrl(site,rules[site.id],'page-validation'),r,rules[site.id]);markDraft();learningDraft=null;for(const [k,i] of Object.entries(fields))i.value=r[k]||'';for(const [k,i] of Object.entries(metaInputs))i.value=r.metadata?.[k]||'';type.value=r.type||'other';pageParam.value=r.pagination?.param||'';pageCount.value=String(r.pagination?.pages||1);draftNextSelector=r.pagination?.nextSelector;draftPublisherImages=r.publisherImageLimit;draftSearchReceipt=r.searchReceipt;draftScrollPlan=r.scrollPlan||{steps:4,delay:400};learnedScroll.checked=!!r.scrollPlan;learnedScroll.dispatchEvent(new Event('input'));termInput.value=pack.terms.join('、');previewBox.replaceChildren();status('本站规则包已填入草稿；请预检，不会自动保存。');}catch(e){status('草稿包导入失败：'+e.message);}finally{busy=false;}};d.append(packExport,packLoad,packImport);const handoffToken=new URLSearchParams(location.search).get('handoff');if(handoffToken){const receive=elem('button','接收学习器草稿（仅填入本站）');receive.onclick=async()=>{if(busy||!loaded)return;busy=true;try{if(!chrome.storage.session)throw Error('浏览器不支持临时草稿交接');const inputs=[...Object.values(fields),...Object.values(metaInputs),type,pageParam,pageCount,termInput],before=JSON.stringify(inputs.map(i=>i.value)),template=rules[site.id];const current=()=>d.isConnected&&selected.has(site.id)&&rules[site.id]===template&&JSON.stringify(inputs.map(i=>i.value))===before;const key=ResourceAdaptive.HANDOFF_KEY,pack=ResourceAdaptive.readHandoff((await chrome.storage.session.get(key))[key],handoffToken);if(!ResourceAdaptive.handoffSites(pack,[site],rules).length)throw Error('本站未配置同源搜索模板');const r=ResourceCollector.validateSelectors(pack.rule,document);if(r.pagination)ResourceCollector.pageUrls(ResourceHub.searchUrl(site,rules[site.id],'page-validation'),r,rules[site.id]);if(!d.isConnected)throw Error('工作台已变化');if(!confirm('仅填入同源草稿，正式保存前需双页面核验？此临时草稿只能接收一次。'))return;await ResourceAdaptive.consumeHandoff(chrome.storage.session,navigator.locks,handoffToken,async incoming=>{if(!current()||JSON.stringify(incoming)!==JSON.stringify(pack)||ResourceAdaptive.handoffSites(incoming,[site],rules).length!==1)return false;await assertBase();return current();});if(!current())throw Error('草稿已消费，但界面已变化；未填入，需重新发送');markDraft();learningDraft=null;for(const [k,i] of Object.entries(fields))i.value=r[k]||'';for(const [k,i] of Object.entries(metaInputs))i.value=r.metadata?.[k]||'';type.value=r.type||'other';pageParam.value=r.pagination?.param||'';pageCount.value=String(r.pagination?.pages||1);draftNextSelector=r.pagination?.nextSelector;draftPublisherImages=r.publisherImageLimit;draftSearchReceipt=r.searchReceipt;draftScrollPlan=r.scrollPlan||{steps:4,delay:400};learnedScroll.checked=!!r.scrollPlan;learnedScroll.dispatchEvent(new Event('input'));termInput.value=pack.terms.join('、');status('已接收草稿，尚未保存。');}catch(e){status('草稿交接失败：'+e.message);}finally{busy=false;}};d.append(receive);}
  const suggest=elem('button','学习候选采集规则（只读）'),pick=elem('button','网页点选候选卡片（不保存）');const learnCandidates=async(interactive=false)=>{if(busy||!loaded)return;busy=true;previewBox.replaceChildren();try{
   const keyword=$('keyword').value,url=ResourceHub.searchUrl(site,rules[site.id],keyword),draft=JSON.stringify([...Object.values(fields),...Object.values(metaInputs),type,pageParam,pageCount].map(i=>i.value));
   if(!await chrome.permissions.request({origins:[new URL(url).origin+'/*']}))throw Error('未授权学习');
   const tab=uniqueResultTab(await chrome.tabs.query({}),url),receipt=await ResourceCollector.executeBound(chrome,tab.id,url,ResourceCollector.discover,[url]),result=[receipt];
   if(!Array.isArray(receipt.result)||receipt.result.length>8)throw Error('学习页面上下文变化');
   if(!d.isConnected||$('keyword').value!==keyword||JSON.stringify([...Object.values(fields),...Object.values(metaInputs),type,pageParam,pageCount].map(i=>i.value))!==draft)throw Error('学习输入已变化');
   let candidates=result[0].result;
   if(interactive){
    const selectors=candidates.map(c=>ResourceCollector.validateSelectors(ResourceCollector.rule(c.rule),document).card);if(!selectors.length)throw Error('未发现候选卡片；请手动配置');
    await chrome.tabs.update(tab.id,{active:true});if(Number.isInteger(tab.windowId))await chrome.windows.update(tab.windowId,{focused:true});
    const chosen=[await ResourceCollector.executeBound(chrome,tab.id,url,ResourceCollector.pickCandidate,[url,selectors],{documentId:receipt.documentId})];
    const choice=chosen[0].result;if(choice?.status!=='selected')throw Error('未选中候选（取消、超时或上下文变化）');
    if(!Number.isInteger(choice.index)||!candidates[choice.index])throw Error('点选索引无效');
    const candidate=candidates[choice.index],r=ResourceCollector.validateSelectors(ResourceCollector.rule(candidate.rule),document),items=await readResultTab(tab,url,r,false,chosen[0].documentId||result[0].documentId);if(new Set(items.map(x=>x.url)).size<2)throw Error('点选后候选未通过重新采集');candidates=[{rule:r,count:items.length,samples:items.slice(0,5)}];
    if(!d.isConnected||$('keyword').value!==keyword||JSON.stringify([...Object.values(fields),...Object.values(metaInputs),type,pageParam,pageCount].map(i=>i.value))!==draft)throw Error('点选期间输入已变化');
   }
   let adaptive=globalThis.ResourceAdaptive,adaptiveWarning='';learningDraft=null;
   if(adaptive){try{const stored=(await chrome.storage.local.get(adaptive.KEY))[adaptive.KEY];candidates=adaptive.rank(stored===undefined?{version:1,entries:[]}:stored,url,candidates);}catch(e){adaptiveWarning='；经验库不可用，已保留原候选顺序，未修改经验库';adaptive=null;}}
   if(!d.isConnected||$('keyword').value!==keyword||JSON.stringify([...Object.values(fields),...Object.values(metaInputs),type,pageParam,pageCount].map(i=>i.value))!==draft)throw Error('学习输入已变化');
   for(const c of candidates){const r=ResourceCollector.validateSelectors(ResourceCollector.rule(c.rule),document);if(!Number.isInteger(c.count)||c.count<2||c.count>200||!Array.isArray(c.samples)||c.samples.length<2||c.samples.length>5||c.samples.some(x=>typeof x.title!=='string'||!ResourceHub.safeUrl(x.url)||new URL(x.url).origin!==new URL(url).origin))continue;const row=elem('div');row.append(elem('p',r.card+' · '+r.title+' · '+c.count+' 条候选'));for(const sample of c.samples)row.append(elem('p',sample.title+' · '+sample.url));const use=elem('button','填入候选（不保存）');use.onclick=()=>{if(busy||!d.isConnected||!row.isConnected||$('keyword').value!==keyword)return;markDraft();learningDraft=adaptive?{keyword,url,rule:r,tabId:tab.id,documentId:result[0].documentId,samples:c.samples}:null;for(const [k,i] of Object.entries(fields))i.value=r[k]||'';for(const [k,i] of Object.entries(metaInputs))i.value=r.metadata?.[k]||'';type.value=r.type||'other';pageParam.value=r.pagination?.param||'';pageCount.value=String(r.pagination?.pages||1);draftNextSelector=r.pagination?.nextSelector;draftPublisherImages=r.publisherImageLimit;draftSearchReceipt=r.searchReceipt;draftScrollPlan=r.scrollPlan||{steps:4,delay:400};learnedScroll.checked=!!r.scrollPlan;learnedScroll.dispatchEvent(new Event('input'));previewBox.replaceChildren();status('已填入候选，请预检、换关键词复核后手动保存');};row.append(use);if(adaptive){row.append(elem('p','经验排序分 '+c.score+'：本站认可 '+c.local+' / 跨站 '+c.transfer+' / 本站反例 -'+c.negative+' / 冲突站 '+c.conflictingSites+'（非置信度；仍需人工审核）'));for(const [label,decision] of [['记录人工认可','accepted'],['记录误判反例','rejected']]){const feedback=elem('button',label);feedback.onclick=async()=>{if(busy||!row.isConnected||!d.isConnected||$('keyword').value!==keyword)return;busy=true;try{const corrected=decision==='corrected'?readRule():r;const labels=readTerms();if(!confirm('仅保存人工经验及所填词条，不修改网站采集规则。确认？'))return;await verifyAdaptiveFeedback(tab.id,result[0].documentId,url,r,c.samples);if(!row.isConnected||!d.isConnected||$('keyword').value!==keyword||ResourceHub.searchUrl(site,rules[site.id],keyword)!==url)throw Error('学习上下文已变化');const db=await adaptive.record(chrome.storage.local,navigator.locks,{site:url,candidate:r,rule:corrected,decision,terms:labels});await refreshAdaptiveStats();status('经验已记录，共 '+db.entries.length+' 条；未认证或替换采集规则，请重新学习刷新排序');}catch(e){status('经验未确认保存：'+e.message);}finally{busy=false;}};row.append(feedback);}}previewBox.append(row);}
   status((previewBox.childElementCount?'候选学习完成；未保存，需人工复核':'未发现可靠候选；请手动配置')+adaptiveWarning);
  }catch(e){previewBox.replaceChildren();status('学习失败：'+e.message);}finally{busy=false;}};suggest.onclick=()=>learnCandidates(false);pick.onclick=()=>learnCandidates(true);d.append(suggest,pick,previewBox);
  const fieldChoice=elem('select');for(const k of ['title','link','cover','identifier','exclude',...ResourceCollector.metadataFields]){const o=elem('option',k);o.value=k;fieldChoice.append(o);}const fieldPick=elem('button','网页独立字段点选（不保存）'),diagnose=elem('button','规则结构诊断（只读）');
  async function fieldAction(interactive){if(busy||!loaded)return;busy=true;previewBox.replaceChildren();try{const keyword=$('keyword').value,url=ResourceHub.searchUrl(site,rules[site.id],keyword),card=fields.card.value.trim(),field=fieldChoice.value,inputs=[...Object.values(fields),...Object.values(metaInputs),type,pageParam,pageCount,fieldChoice],draft=JSON.stringify(inputs.map(i=>i.value));if(fields.scopedRoot.value.trim())throw Error('嵌套规则请使用学习器根路径提炼及双页面核验');if(!card)throw Error('先填写资源卡片选择器');const r=interactive?null:readRule();if(!await chrome.permissions.request({origins:[new URL(url).origin+'/*']}))throw Error('未授权');const tab=uniqueResultTab(await chrome.tabs.query({}),url);const probe=await ResourceCollector.executeBound(chrome,tab.id,url,()=>location.href);if(interactive){await chrome.tabs.update(tab.id,{active:true});if(Number.isInteger(tab.windowId))await chrome.windows.update(tab.windowId,{focused:true});}const result=await ResourceCollector.executeBound(chrome,tab.id,url,interactive?ResourceCollector.pickCandidate:ResourceCollector.diagnose,interactive?[url,[card],30000,field]:[url,r],{documentId:probe.documentId});if(!d.isConnected||$('keyword').value!==keyword||JSON.stringify(inputs.map(i=>i.value))!==draft)throw Error('点选或诊断上下文已变化');const data=result.result;if(interactive){if(data?.status!=='selected'||typeof data.selector!=='string'||!data.selector||data.selector.length>512)throw Error('未选中有效字段');document.createDocumentFragment().querySelector(data.selector);markDraft();(fields[field]||metaInputs[field]).value=data.selector;status('已填入字段候选，需预检及手动保存');}else{previewBox.append(elem('p','卡片 '+data.cards+' · 排除 '+(data.excluded||0)+' · '+data.status));for(const [k,v] of Object.entries(data.fields))previewBox.append(elem('p',k+'：缺失 '+v.missing+' · 多匹配 '+v.ambiguous+' · 无效 '+v.invalid));status('诊断完成；空结果原因未确认，不自动替换规则');}}catch(e){status('字段操作失败：'+e.message);}finally{busy=false;}}
  fieldPick.onclick=()=>fieldAction(true);diagnose.onclick=()=>fieldAction(false);d.append(fieldChoice,fieldPick,diagnose);
  if(globalThis.ResourceAdaptive){const correction=elem('button','记录已填入候选的人工修正（不保存网站规则）');correction.onclick=async()=>{if(busy||!loaded)return;busy=true;try{if(!learningDraft||!d.isConnected||$('keyword').value!==learningDraft.keyword||ResourceHub.searchUrl(site,rules[site.id],learningDraft.keyword)!==learningDraft.url)throw Error('请先学习并填入当前搜索的候选');const r=readRule();const labels=readTerms();if(!confirm('记录修正前后规则及所填词条；这不是采集认证。确认？'))return;const evidence=learningDraft;await verifyAdaptiveFeedback(evidence.tabId,evidence.documentId,evidence.url,evidence.rule,evidence.samples);await verifyAdaptiveFeedback(evidence.tabId,evidence.documentId,evidence.url,r,null);if(learningDraft!==evidence||!d.isConnected||$('keyword').value!==evidence.keyword||ResourceHub.searchUrl(site,rules[site.id],evidence.keyword)!==evidence.url||!same(readRule(),r))throw Error('修正上下文已变化');const db=await ResourceAdaptive.record(chrome.storage.local,navigator.locks,{site:evidence.url,candidate:evidence.rule,rule:r,decision:'corrected',terms:labels});await refreshAdaptiveStats();status('人工修正已记录，共 '+db.entries.length+' 条；需重新核验');learningDraft=null;}catch(e){status('修正未保存：'+e.message);}finally{busy=false;}};d.append(correction);}
  const before=elem('input'),after=elem('input'),kw=elem('input'),after2=elem('input'),kw2=elem('input'),learn=elem('button','双样本核验并保存模板');after2.placeholder='第二次搜索后网址';kw2.placeholder='第二个不同关键词';before.placeholder='搜索前网址';after.placeholder='搜索后网址';kw.placeholder='实际测试关键词';learn.onclick=async()=>{if(busy||!loaded)return;busy=true;try{const template=ResourceCollector.learn(site,before.value,after.value,kw.value);ResourceCollector.verify(site,template,[{keyword:kw.value,url:after.value},{keyword:kw2.value,url:after2.value}],ResourceHub.searchUrl);if(collectRules[site.id]?.pagination)ResourceCollector.pageUrls(ResourceHub.searchUrl(site,template,'page-validation'),collectRules[site.id],template);const next={...rules,[site.id]:template};await commit({tree,rules:next,collectRules,collection});rules=next;render();status('双样本一致，已保存候选模板；不代表真站自动化通过');}catch(e){status(e.message);}finally{busy=false;}};d.append(before,after,kw,after2,kw2,learn);root.append(d);
 }
}
function uniqueResultTab(tabs,url){const candidates=tabs.filter(t=>t.url===url||t.pendingUrl===url);if(candidates.length!==1||candidates[0].url!==url||candidates[0].status!=='complete'||candidates[0].pendingUrl&&candidates[0].pendingUrl!==url)throw Error('搜索页不存在、未完成或不唯一');return candidates[0];}
async function readResultTab(tab,url,rule,scrolling,expectedDocumentId,check=null){
 let row;try{if(scrolling&&rule.scrollPlan){const stable=await ResourceCollector.collectBoundScroll(chrome,tab.id,url,rule,{documentId:expectedDocumentId||null,check:check||(()=>true)});row={result:stable.items,documentId:stable.documentId};}else if(rule.scopedRoot){if(scrolling)throw Error('嵌套规则不支持顶层滚动');const stable=await ResourceCollector.recoverStableExtraction(chrome,tab.id,url,rule,{documentId:expectedDocumentId||null,check:check||(()=>true)});row={result:stable.items,documentId:stable.documentId};}else row=await ResourceCollector.executeBound(chrome,tab.id,url,scrolling?ResourceCollector.extractScrolling:ResourceCollector.extract,[url,rule],{documentId:expectedDocumentId||null,beforeAction:check});if(check&&await check()!==true)throw Error('采集规则或授权已变化');}catch(error){if(String(error?.message||error).includes('RESULT_CONTEXT_CHANGED'))throw Error('采集文档已变化：'+error.message);throw error;}
 if(!Array.isArray(row.result)||row.result.length>200)throw Error('采集结果无效');
 const items=row.result.filter(x=>x&&typeof x.title==='string'&&x.title.trim()&&ResourceHub.safeUrl(x.url)&&new URL(x.url).origin===new URL(url).origin);
 if(!items.length){
  let detail='可能是空结果、加载未完成或规则失效',health=null;const documentId=row.documentId;
  try{const {result:d}=await ResourceCollector.executeBound(chrome,tab.id,url,ResourceCollector.diagnose,[url,rule],{documentId});
   if(!d||!Number.isInteger(d.cards)||d.cards<0||d.cards>200||!Number.isInteger(d.excluded)||d.excluded<0||d.cards+d.excluded>200||!['unknown-empty','needs-review','structure-ok'].includes(d.status))throw Error('诊断结果无效');
   if((d.cards===0)!==(d.status==='unknown-empty'))throw Error('诊断状态矛盾');health={cards:d.cards,excluded:d.excluded,status:d.status};detail+='；结构诊断：卡片 '+d.cards+'，已排除 '+d.excluded+'，'+(d.status==='needs-review'?'字段异常需复核':d.status==='unknown-empty'?'无有效卡片，原因未确认':'当前结构正常，原因未确认');
  }catch{detail+='；无法可靠读取同一文档的诊断证据';}
  const error=Error('没有可验证资源；'+detail);error.ruleHealth=health;throw error;
 }return items;
}
async function pageTab(url,{fresh=false}={}){
 const tabs=fresh?[]:await chrome.tabs.query({});const matches=tabs.filter(t=>t.url===url||t.pendingUrl===url);if(matches.length>1)throw Error('分页标签页不唯一');
 let tab=matches[0];if(!tab)tab=await chrome.tabs.create({url,active:false});
 // Never close or repurpose a user's tab. Extra tabs stay open for inspection.
 if(!Number.isInteger(tab.id)||tab.id<0)throw Error('分页标签页创建失败');const deadline=Date.now()+12000;
 while(Date.now()<deadline){const now=await chrome.tabs.get(tab.id);if(!now||now.id!==undefined&&now.id!==tab.id)throw Error('分页标签页身份变化');if(now.pendingUrl&&now.pendingUrl!==url)throw Error('分页发生意外跳转');if(now.status==='complete'&&!now.pendingUrl){if(now.url!==url)throw Error('分页发生意外跳转');return now;}if(now.url&&now.url!=='about:blank'&&now.url!==url)throw Error('分页目标变化');await new Promise(r=>setTimeout(r,200));}throw Error('分页加载超时');
}
async function collectSite(row,scrolling,check=null,verified=null,pageSamples=null){
 const site=ResourceHub.flatten(tree).find(n=>n.id===row.id);
 if(!site||site.disabled||new URL(site.url).origin!==new URL(row.url).origin)throw Error('采集来源身份已变化');
 const sourceIdentity=site.sourceNamespace&&site.browserId?{namespace:site.sourceNamespace,browserId:site.browserId,origin:new URL(site.url).origin}:null;
 const provenance=sourceIdentity?{sourceIdentity}:{};
 const r=row.rule,urls=row.pages,items=new Map();
 if((r.pagination?.nextSelector||r.searchReceipt)&&!verified)throw Error('此分页规则须使用正式搜索并采集');let pagesRead=0,prefetch=null;const preload=!!$('prefetchPages')?.checked&&!r.pagination?.nextSelector;
 const guarded=async()=>{if(check&&await check()!==true)throw Error('采集规则或授权已变化');};await guarded();
 const firstPage=async()=>{
  if(!verified){const tab=uniqueResultTab(await chrome.tabs.query({}),urls[0]);return readResultTab(tab,urls[0],r,scrolling,null,check);}
  const current=await captureRuleSample(urls[0],r,verified,verified.id,{check});
  if(pageSamples)pageSamples.push(current);
  if(!scrolling)return current.items;
  const tab=uniqueResultTab(await chrome.tabs.query({}),urls[0]);
  if(tab.id!==current.id)throw Error('已核验结果标签页已变化');
  return readResultTab(tab,urls[0],r,true,current.documentId,check);
 };
 if(urls.length===1)return {siteId:row.id,site:row.title,items:await firstPage(),...provenance};
 try{for(const url of urls){if(items.size>=200)break;await guarded();let tab;if(pagesRead>0){if(pageSamples&&r.pagination?.nextSelector)await checkNextPageLink(pageSamples.at(-1),url,r,check);if(prefetch){const pending=await prefetch;prefetch=null;if(!pending.ok)throw pending.error;tab=pending.tab;const current=await chrome.tabs.get(tab.id);if(current.url!==url||current.status!=='complete'||current.pendingUrl&&current.pendingUrl!==url)throw Error('预加载页面上下文变化');}else tab=await pageTab(url);}
  // Do not prefetch from an unverified first result page. At most one explicit
  // next tab can load while a subsequent page is read. No arbitrary links.
  if(preload&&pagesRead>0&&pagesRead+1<urls.length){const nextUrl=urls[pagesRead+1];await guarded();prefetch=pageTab(nextUrl).then(tab=>({ok:true,tab}),error=>({ok:false,error}));}
  let values;
  if(pagesRead===0)values=await firstPage();
  else if(pageSamples){
   const sample=await captureRuleSample(url,r,null,tab.id,{check});
   pageSamples.push(sample);
   values=sample.items;
  }else values=await readResultTab(tab,url,r,scrolling,null,check);
  const count=items.size;
  for(const x of values){const href=new URL(x.url).href,key=JSON.stringify([href,x.type||"other",x.identifier||""]);if(items.size<200&&!items.has(key))items.set(key,{...x,url:href});}
  if(items.size===count)throw Error('分页未产生新资源；未提交该站新增结果');pagesRead++;
 }await guarded();return {siteId:row.id,site:row.title,items:[...items.values()],...provenance};}finally{if(prefetch)await prefetch;}
}
// The collection task snapshots the same deployed action revision as search.
// Legacy selector-only tasks retain their exact ruleKey shape. No auto submit.
async function collectionWorkflowMarker(row){
 const A=globalThis.ResourceAdaptive;
 if(!A){if((await chrome.storage.local.get('resourceHubAlphaV1RuleRevisions')).resourceHubAlphaV1RuleRevisions!==undefined)throw Error('规则修订模块未加载，禁止采集');return null;}
 return A.formalWorkflowMarker(chrome.storage.local,row,rules[row.id]);
}
async function collectionWorkflowCheck(row,query,marker){
 await assertBase();const current=await collectionWorkflowMarker(row);
 if(!same(current,marker))throw Error('正式 V4 采集动作修订已变化；请重新生成任务');
 if(current){const action=await ResourceAdaptive.formalWorkflowForm(chrome.storage.local,row,rules[row.id],collectRules[row.id],query);
  if(!action||!same({source:action.source,revision:action.revision},marker)||!await chrome.permissions.contains({origins:[new URL(row.url).origin+'/*']}))throw Error('正式 V4 采集规则或授权已变化');}
 return true;
}
async function collectionPlan(query,selection,scrolling){
 let rows=ResourceHub.plan(tree,selection,rules,query,false).filter(x=>x.status==='ready'&&collectRules[x.id]).map(x=>({...x,url:new URL(x.url).href,rule:ResourceCollector.rule(collectRules[x.id])}));
 if(!rows.length||rows.length>10)throw Error('请选择1至10个已配置采集规则的网站');for(const row of rows){if(scrolling&&row.rule.scopedRoot&&!row.rule.scrollPlan)throw Error('嵌套采集不支持顶层滚动，请取消滚动选项');row.pages=ResourceCollector.pageUrls(row.url,row.rule,rules[row.id]);row.workflow=await collectionWorkflowMarker(row);}
 if(rows.reduce((n,x)=>n+x.pages.length-1,0)>10)throw Error('本次额外分页最多10页，请缩小搜索范围');
 const fullPlan=rows.map(x=>({id:x.id,url:x.url,ruleKey:JSON.stringify({rule:x.rule,scrolling,...(x.workflow?{workflow:x.workflow}:{})})}));if(fullPlan.some(x=>x.ruleKey.length>4096))throw Error("采集规则序列化超限");return {rows,fullPlan};
}
function newTask(mode,query,plan,prior){return ResourceCatalog.task({version:1,mode,base:canonical(snapshot),query,startedAt:new Date().toISOString(),plan,completed:mode==='retry'?prior.batches.map(b=>({id:b.siteId,batch:b})):[]});}
async function executeTask(checkpoint,rows,scrolling,resume,formal=null){
 // Fully staged tasks have no network work: commit only the durable snapshot.
 if(!rows.length)return executeTaskAdmitted(checkpoint,rows,scrolling,resume);
 status('等待公共网络任务槽位；未开始采集');
 return JingSouNetworkAdmission.run(chrome.storage.local,navigator.locks,'resource:collection',()=>executeTaskAdmitted(checkpoint,rows,scrolling,resume,formal),{current:async()=>loaded&&snapshotKnown&&same((await chrome.storage.local.get(KEY))[KEY]??null,snapshot)&&same(await readPending(),resume?checkpoint:null)});
}
async function executeTaskAdmitted(checkpoint,rows,scrolling,resume,formal=null){
 // The collection lock serializes tasks across resource windows. The data lock
 // protects each durable checkpoint and the final atomic resource commit.
 await navigator.locks.request(KEY+'Collect',async()=>{
  if(checkpoint.base!==canonical(snapshot))throw Error('原资源库已变化，不能恢复旧任务');
  if(resume){await assertBase();if(!same(await readPending(),checkpoint))throw Error('任务已变化，请刷新');}
  else if(formal){
   // Stage only a batch read from the document returned by this submission.
   // A crash before staging cannot turn recovery into an unbound URL read.
   const [row]=rows;
   const check=async()=>{formal.checkInputs();return collectionWorkflowCheck(row,checkpoint.query,row.workflow);};
   if(await readPending()!==null)throw Error('已有未完成采集');
   const pageSamples=row.pages.length>1?[]:null;
   const batch=await collectSite(row,scrolling,check,formal.sample,pageSamples);
   const verifiedImages=new Map();
   if(row.rule.publisherImageLimit){
    const urls=[...new Set(batch.items.map(item=>item.url))].slice(0,row.rule.publisherImageLimit);
    for(const url of urls)verifiedImages.set(url,await readPublisherImage(url,check));
    batch.items=batch.items.map(item=>verifiedImages.has(item.url)?{...item,publisherImage:verifiedImages.get(item.url).record}:item);
   }
   checkpoint=ResourceCatalog.task({...checkpoint,completed:[{id:row.id,batch}]});
   await writePending(null,checkpoint,async()=>{
    for(const image of verifiedImages.values())await image.recheck();
    if(pageSamples){
     await recheckRulePages(pageSamples,row.rule,check);
     if(row.rule.pagination?.nextSelector)for(let i=1;i<pageSamples.length;i++)await checkNextPageLink(pageSamples[i-1],pageSamples[i].url,row.rule,check);
    }
    if(formal.sample.searchReceiptProof)await formal.sample.searchReceiptProof.recheck();
    await check();
   });
   rows=[];
  }else await writePending(null,checkpoint);
  const priorCount=checkpoint.mode==='retry'?(collection?.batches.length||0):0;
  let healthFailures=0;for(const row of rows){let outcome,diagnostic=null;try{const check=()=>collectionWorkflowCheck(row,checkpoint.query,row.workflow);outcome={id:row.id,batch:await collectSite(row,scrolling,check)};}catch(e){diagnostic=e?.ruleHealth??null;outcome={id:row.id,error:(row.title+': '+(e?.message||String(e))).slice(0,1024)};}
   const next=ResourceCatalog.task({...checkpoint,completed:[...checkpoint.completed,outcome]});await writePending(checkpoint,next);checkpoint=next;
   try{const plan=checkpoint.plan.find(p=>p.id===row.id);await saveHealth({siteId:row.id,origin:new URL(plan.url).origin,ruleKey:plan.ruleKey,at:Date.now(),state:outcome.batch?'collected':diagnostic?.status||'unverified-failure',diagnostic});}catch{healthFailures++;}
  }
  if(checkpoint.completed.length!==checkpoint.plan.length)throw Error('任务仍有未处理站点');
  const batches=checkpoint.completed.filter(o=>o.batch).map(o=>o.batch),errors=checkpoint.completed.filter(o=>o.error!==undefined).map(o=>o.error),successes=batches.length-priorCount;let bookmarkReceipt='';
  if(successes>0){const next=ResourceCatalog.restore({query:checkpoint.query,requested:checkpoint.plan.length,batches,errors,createdAt:new Date().toISOString(),plan:checkpoint.plan});if(!next)throw Error('采集快照校验失败');ResourceCatalog.library({tree,rules,collectRules,collection:next},ResourceHub,ResourceCollector);const autoArchive=!!$('autoHistory')?.checked;const verifySources=async()=>{for(const batch of batches){const planned=checkpoint.plan.find(p=>p.id===batch.siteId);await collectionWorkflowCheck(planned,checkpoint.query,JSON.parse(planned.ruleKey).workflow??null);}};
   const save=()=>commit({tree,rules,collectRules,collection:next},checkpoint,false,autoArchive,null,verifySources);
   // Match the deployment lock order: workflow journal -> experience -> hub.
   // Hold the source locks through the final write, not only the last read.
   if(globalThis.ResourceAdaptive)await navigator.locks.request(ResourceAdaptive.WORKFLOW_JOURNAL_KEY,()=>navigator.locks.request(ResourceAdaptive.KEY,save));else await save();collection=next;catalog=ResourceCatalog.aggregate(next.batches);showContext();renderCatalog();if(autoArchive)await drainHistory();try{bookmarkReceipt=await finalizeBookmarkSearchTask(checkpoint,collection)||'';}catch(e){bookmarkReceipt='书签图库/历史回执未确认：'+(e?.message||String(e));}}
  else await writePending(checkpoint,null);
  status('本次读取 '+successes+'/'+(checkpoint.plan.length-priorCount)+' 站；'+(successes?'已保存本次结果 '+catalog.length+' 条':'未替换旧结果')+'；'+errors.join('；')+(healthFailures?'；'+healthFailures+' 条诊断历史未确认保存':'')+(bookmarkReceipt?'；'+bookmarkReceipt:''));
  await renderHealth();
 });
}
function confirmPages(rows){const extra=rows.reduce((n,x)=>n+x.pages.length-1,0);return !extra||confirm('本次最多额外打开 '+extra+' 个同源分页标签页；保留标签页供检查，每站最多200条。继续？');}
async function collectFormalSearch(recover=false){
 if(busy||!loaded)return;
 if(pendingTask!==null)return status('存在未完成采集，请先恢复或放弃');
 const query=$('keyword').value,scrolling=$('scrollCollect').checked,selection=[...selected];
 if(selection.length!==1)return status('请选择一个已部署正式搜索规则的站点');
 const checkInputs=()=>{
  if($('keyword').value!==query||$('scrollCollect').checked!==scrolling||!same([...selected],selection))throw Error('关键词、站点或滚动选项已变化');
 };
 busy=true;
 try{
  const {rows,fullPlan}=await collectionPlan(query,new Set(selection),scrolling),[row]=rows;
  if(!row.workflow)throw Error('请先核验并部署该站的正式搜索规则');
  if(scrolling&&row.pages.length>1)throw Error('正式数字分页请取消滚动采集');
  const action=await ResourceAdaptive.formalWorkflowForm(chrome.storage.local,row,rules[row.id],collectRules[row.id],query);
  if(!action||!same(row.workflow,{source:action.source,revision:action.revision}))throw Error('正式规则修订已变化');
  const message=recover?'复核原正式搜索结果并保存采集？如有已配置的分页或滚动，也会执行。':'实际提交一次已部署的搜索表单，并保存核验后的采集结果？';
  const imageNotice=row.rule.publisherImageLimit?' 还会打开最多 '+row.rule.publisherImageLimit+' 个结果详情页核验来源图片。':'';
  if(!confirm(message+imageNotice)||!confirmPages(rows))return status('已取消采集');
  if(!await chrome.permissions.request({origins:[new URL(row.url).origin+'/*']}))return status('未授权搜索并采集');
  checkInputs();
  const checkpoint=newTask('new',query,fullPlan,null);
  const sample=await runFormalSearch(row,query,action,{checkInputs,recover,reuseVerified:recover,checkpointGet:true});
  checkInputs();
  await executeTask(checkpoint,rows,scrolling,false,{sample,checkInputs});
 }catch(e){status((recover?'复核并采集未确认：':'搜索并采集未确认：')+e.message+'；请核对搜索现场与待恢复采集记录。');}
 finally{busy=false;}
}
if($('collectFormalSearch'))$('collectFormalSearch').onclick=()=>collectFormalSearch();
if($('recoverFormalCollection'))$('recoverFormalCollection').onclick=()=>collectFormalSearch(true);
async function collectResources(retry=false){
 if(busy||!loaded)return;if(pendingTask!==null)return status('存在未完成采集，请先恢复或放弃');const query=$('keyword').value,scrolling=$('scrollCollect').checked,selection=new Set(selected);busy=true;try{const planned=await collectionPlan(query,selection,scrolling);let {rows,fullPlan}=planned;
 if($('keyword').value!==query||$('scrollCollect').checked!==scrolling||!same([...selection],[...selected]))throw Error('采集参数在规划期间已变化，请重新发起');
 const prior=collection;if(retry){try{const pending=new Set(ResourceCatalog.retryPlan(prior,query,fullPlan).map(x=>x.id));rows=rows.filter(x=>pending.has(x.id));}catch(e){return status(e.message);}}
 if(!confirmPages(rows))return status('已取消分页采集');const origins=[...new Set(rows.map(x=>new URL(x.url).origin+'/*'))];
  if(!await chrome.permissions.request({origins}))return status('未授权采集');await executeTask(newTask(retry?'retry':'new',query,fullPlan,prior),rows,scrolling,false);
 }catch(e){status(e.message+'；未确认完成，请核对已保存资源及任务记录；如需恢复请刷新。');}finally{busy=false;}
}
$('resumeTask').onclick=async()=>{
 if(busy||!loaded||!pendingTask)return;busy=true;try{
  const task=ResourceCatalog.task(pendingTask);if(!same(task,pendingTask)||task.base!==canonical(snapshot))throw Error('任务记录或原资源库已变化，不能恢复');const sites=new Map(ResourceHub.flatten(tree).map(n=>[n.id,n]));for(const row of task.completed)if(row.batch)ResourceCatalog.assertBatchSource(row.batch,sites.get(row.batch.siteId));
  const flags=task.plan.map(p=>JSON.parse(p.ruleKey).scrolling);if(flags.some(x=>typeof x!=='boolean'||x!==flags[0]))throw Error('恢复任务滚动参数损坏');const scrolling=flags[0],selection=new Set(task.plan.map(p=>p.id));
  const {rows,fullPlan}=await collectionPlan(task.query,selection,scrolling);if(!same(fullPlan,task.plan))throw Error('查询、站点或规则已变化，不能恢复');
  if(task.mode==='retry'){ResourceCatalog.retryPlan(collection,task.query,fullPlan);for(const batch of collection.batches)if(!task.completed.some(o=>o.id===batch.siteId&&same(o.batch,batch)))throw Error('历史成功批次不一致，不能恢复');}
  const done=new Set(task.completed.map(o=>o.id)),remaining=rows.filter(r=>!done.has(r.id));if(!confirmPages(remaining))return status('已取消恢复');
  const origins=[...new Set(remaining.map(r=>new URL(r.url).origin+'/*'))];if(origins.length&&!await chrome.permissions.request({origins}))return status('未授权恢复');
  selected=selection;$('keyword').value=task.query;$('scrollCollect').checked=scrolling;render();await executeTask(task,remaining,scrolling,true);
 }catch(e){status('未恢复：'+e.message);}finally{busy=false;}
};
$('discardTask').onclick=async()=>{
 if(busy||!snapshotKnown||pendingTask===null||!confirm('放弃未完成的采集任务？已保存资源不变，未完成记录保留一份本地备份。'))return;busy=true;try{
  await navigator.locks.request(KEY+'Collect',async()=>{await navigator.locks.request(KEY,async()=>{await outbox().reconcile();const current=await readPending();if(!same(current,pendingTask))throw Error('任务已在其他窗口变化，请刷新');await setAndVerify({[PENDING+'Discarded']:current,[PENDING]:null});pendingTask=null;});});renderPending();status('已放弃未完成任务，原资源未修改');
 }catch(e){status('未放弃：'+e.message);}finally{busy=false;}
};
$('collect').onclick=()=>collectResources();$('retryFailed').onclick=()=>collectResources(true);

function showContext(){historyControls();catalogPage=0; $('resourceContext').textContent=collection?'已保存采集：'+collection.query+' · '+collection.batches.length+'/'+collection.requested+' 站 · '+collection.createdAt+(collection.errors.length?' · 部分站点失败':''):'';}
$('clearResources').onclick=async()=>{if(busy||!loaded||!collection)return;if(!confirm('清除当前采集结果？保留书签及网站规则。'))return;busy=true;try{await commit({tree,rules,collectRules,collection:null});collection=null;catalog=[];showContext();renderCatalog();status('已清除采集结果');}catch(e){status('未清除：'+e.message);}finally{busy=false;}};
for(const k of ResourceCatalog.types){const o=elem('option',k);o.value=k;$('resourceType').append(o);}function filteredCatalog(){return ResourceCatalog.filter(catalog,$('resourceType').value,$('resourceFilter').value).filter(r=>(!$('identifiedOnly').checked||!!r.identifier)&&($('resourceSource').value==='all'||r.sources.some(s=>s.siteId===$('resourceSource').value))&&(!$('formatFilter').value.trim()||r.sources.some(s=>($('resourceSource').value==='all'||s.siteId===$('resourceSource').value)&&String(s.metadata?.format||'').normalize('NFKC').toLowerCase().trim()===$('formatFilter').value.normalize('NFKC').toLowerCase().trim())));}
function refreshSources(){const select=$('resourceSource'),previous=select.value,sites=new Map();for(const r of catalog)for(const s of r.sources)sites.set(s.siteId,s.site);const all=elem('option','全部来源');all.value='all';select.replaceChildren(all);for(const [id,name] of sites){const opt=elem('option',name);opt.value=id;select.append(opt);}select.value=sites.has(previous)?previous:'all';}
function renderPublisherImage(output,evidence){
 const link=elem('a','查看来源声明图片');link.href=evidence.url;link.target='_blank';link.rel='noopener noreferrer';
 const summary=elem('span',evidence.width+' × '+evidence.height+' · 已保存来源图片核验记录 · 原图身份未确认 ');
 const details=elem('details');details.append(elem('summary','核验详情'),elem('p',evidence.checkedAt),elem('p',evidence.url),elem('p','SHA-256 '+evidence.sha256));
 output.replaceChildren(summary,link,details);
}
async function readPublisherImage(sourceUrl,current){
 const Q=JingSouGalleryQuality,C=ResourceCollector,url=Q.publicHttpsUrl(sourceUrl);
 if(!url||url.href!==sourceUrl||url.port||url.search||url.hash||url.pathname==='/')throw Error('仅支持明确的公开 HTTPS 详情页');
 const permitted=()=>chrome.permissions.contains({origins:[url.origin+'/*']});
 if(await current()!==true||!await permitted())throw Error('采集记录或授权已变化');
 const tab=await pageTab(url.href);
 const read=documentId=>C.executeBound(chrome,tab.id,url.href,C.inspectPublisherImageDeclaration,[url.href],{documentId,beforeAction:current});
 const first=await read(null);
 if(first.result?.sourcePage!==url.href)throw Error('详情页声明与采集来源不一致');
 const declarationCurrent=async()=>await current()===true&&await permitted()&&same((await read(first.documentId)).result,first.result);
 const evidence=await JingSouScopedLearning.verifyPublisherImage(first.result,{quality:Q,load:JingSouHDBackground.descriptor,permitted,current:declarationCurrent});
 return {record:{...evidence,checkedAt:new Date().toISOString()},recheck:async()=>{
  if(!await declarationCurrent())throw Error('来源图片声明或授权已变化');
  await JingSouScopedLearning.recheckPublisherImage(first.result,evidence,{quality:Q,load:JingSouHDBackground.descriptor,permitted,current:declarationCurrent});
  if(!await declarationCurrent())throw Error('来源图片声明或授权已变化');
 }};
}
async function verifyCollectedSource(source,output){
 if(busy||!loaded)return;
 if(pendingTask!==null)return status('请先处理待恢复采集，再核验来源图片');
 const url=JingSouGalleryQuality.publicHttpsUrl(source.url);
 if(!url||url.href!==source.url||url.port||url.search||url.hash||url.pathname==='/')return status('仅支持明确的公开 HTTPS 详情页');
 if(!confirm('打开该详情页并读取它唯一声明的同源图片，核验图片字节和尺寸？'))return;
 const currentCollection=collection,origins=[url.origin+'/*'];
 busy=true;output.textContent='正在核验来源图片';
 try{
  if(!await chrome.permissions.request({origins}))throw Error('未授权读取详情页');
  const current=async()=>output.isConnected&&collection===currentCollection&&same((await chrome.storage.local.get(KEY))[KEY]??null,snapshot)&&await chrome.permissions.contains({origins});
  const {record,recheck}=await JingSouNetworkAdmission.run(chrome.storage.local,navigator.locks,'resource:publisher-image',()=>readPublisherImage(url.href,current),{current,wait:false});
  if(!await current())throw Error('采集记录或授权已变化');
  const next=ResourceCatalog.restore({...currentCollection,batches:currentCollection.batches.map(batch=>batch.siteId===source.siteId?{...batch,items:batch.items.map(item=>item.url===source.url?{...item,publisherImage:record}:item)}:batch)});
  if(!next?.batches.some(batch=>batch.siteId===source.siteId&&batch.items.some(item=>item.url===source.url&&same(item.publisherImage,record))))throw Error('采集来源或核验凭据无效');
  await commit({tree,rules,collectRules,collection:next},null,false,false,null,recheck);
  collection=next;catalog=ResourceCatalog.aggregate(next.batches);renderCatalog();
 }catch(e){
  if(source.publisherImage)renderPublisherImage(output,source.publisherImage);else output.replaceChildren();
  output.append(elem('span','本次来源图片未确认：'+e.message));
 }
 finally{busy=false;}
}
function renderCatalog(){refreshSources();const list=$('resources');list.replaceChildren();const rows=(visualContext===collection&&visualScores.size?ResourceVisual.rank(filteredCatalog(),visualScores):filteredCatalog());const pages=Math.max(1,Math.ceil(rows.length/100));catalogPage=Math.min(catalogPage,pages-1);const nav=$('catalogPager');nav.replaceChildren();const prev=elem('button','上一页'),next=elem('button','下一页');prev.disabled=catalogPage===0;next.disabled=catalogPage+1>=pages;prev.onclick=()=>{catalogPage--;renderCatalog();};next.onclick=()=>{catalogPage++;renderCatalog();};nav.append(prev,elem('span',`第 ${catalogPage+1}/${pages} 页 · 共 ${rows.length} 条`),next);for(const item of rows.slice(catalogPage*100,(catalogPage+1)*100)){const d=elem('article');d.append(elem('strong',item.title),elem('p',item.type+(item.identifier?' · '+item.identifier:'')+' · '+item.sources.length+' 个来源'+(visualContext===collection&&visualScores.has(item.key)?' · 像素相似度 '+visualScores.get(item.key)+'%':'')));if(item.cover){const preview=elem('button','加载封面（访问来源网站）');preview.onclick=async()=>{preview.disabled=true;try{if(!ResourceVisual.candidates([item]).length)throw Error('仅支持同源 HTTPS 封面');if(!await chrome.permissions.request({origins:[new URL(item.cover).origin+'/*']}))throw Error('未授权');const blob=await ResourceVisual.fetchCover(item.cover);if(!preview.isConnected)return;const img=elem('img'),local=URL.createObjectURL(blob);img.alt=item.title;img.referrerPolicy='no-referrer';img.onload=()=>URL.revokeObjectURL(local);img.onerror=()=>{URL.revokeObjectURL(local);img.remove();preview.disabled=false;preview.textContent='封面加载失败，重试';};img.src=local;d.insertBefore(img,preview);}catch(e){preview.disabled=false;status('封面未加载：'+e.message);}};d.append(preview);}for(const source of item.sources){const a=elem('a',source.site+' · 原始详情');a.href=source.url;a.target='_blank';a.rel='noopener noreferrer';d.append(a,elem('p',source.url));if(globalThis.JingSouScopedLearning&&globalThis.JingSouHDBackground){const button=elem('button','核验来源图片'),output=elem('div');if(source.publisherImage)renderPublisherImage(output,source.publisherImage);button.onclick=()=>verifyCollectedSource(source,output);d.append(button,output);}for(const [k,v] of Object.entries(source.metadata||{}))d.append(elem('p',k+'：'+v));}list.append(d);}}$('formatFilter').oninput=$('resourceSource').onchange=$('identifiedOnly').onchange=$('resourceType').onchange=$('resourceFilter').oninput=()=>{catalogPage=0;renderCatalog();};

// Optional visual comparison; no persisted reference or scores, no image upload.
function resetVisual(){catalogPage=0;visualEpoch++;visualContext=null;visualScores=new Map();renderCatalog();}
$('referenceImage').onchange=resetVisual;$('resetVisual').onclick=resetVisual;
$('compareImages').onclick=async()=>{if(busy||!loaded)return status('正在执行其他任务');const file=$('referenceImage').files[0];if(!file)return status('请先选择本地参考图');const rows=ResourceVisual.candidates(filteredCatalog());if(!rows.length)return status('没有可比较的同源 HTTPS 封面');const epoch=++visualEpoch,context=collection,origins=[...new Set(rows.map(r=>new URL(r.cover).origin+'/*'))];busy=true;try{if(!await chrome.permissions.request({origins}))return status('未授权读取封面');const ref=await ResourceVisual.features(file),scores=new Map();let failures=0;for(const row of rows){if(epoch!==visualEpoch||context!==collection)return;try{const cover=await ResourceVisual.features(await ResourceVisual.fetchCover(row.cover));scores.set(row.key,JingSouVisualScore.similarity(ref,cover).visual);}catch{failures++;}}if(epoch!==visualEpoch||context!==collection)return;visualScores=scores;visualContext=context;catalogPage=0;renderCatalog();status('像素比较 '+scores.size+'/'+rows.length+'；未验证 '+failures+'；参考图未上传');}catch(e){if(epoch===visualEpoch)status('比较失败：'+e.message);}finally{busy=false;}};

// Explicit, local-only resource archive exchange. Existing storage is backed up by commit().
$('exportArchive').onclick=()=>{if(busy||!loaded)return status('请等待资源库初始化或保存');try{const envelope={format:'jingsou-resource-hub',version:1,data:{tree,rules,collectRules,collection}};ResourceCatalog.archive(envelope,ResourceHub,ResourceCollector);const blob=new Blob([JSON.stringify(envelope)],{type:'application/json'});if(blob.size>ARCHIVE_LIMIT)throw Error('备份超过64 MiB，未导出');const href=URL.createObjectURL(blob),a=elem('a');a.href=href;a.download=JingSouExportNames.filename('资源库',chrome.runtime.getManifest().version);a.click();setTimeout(()=>URL.revokeObjectURL(href),30000);status('已请求保存备份，请检查下载文件；包含个人书签及搜索记录。');}catch(e){status('导出失败：'+e.message);}};
$('importArchive').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f||busy||!snapshotKnown)return;busy=true;try{if(f.size>ARCHIVE_LIMIT)throw Error('备份超过64 MiB');const next=ResourceCatalog.archive(JSON.parse(await f.text()),ResourceHub,ResourceCollector);for(const r of Object.values(next.collectRules))ResourceCollector.validateSelectors(r,document);if(!confirm('替换资源库副本？当前数据将保留在本地上一版本备份中；不会修改浏览器书签。'))return;await commit(next,null,true);loaded=true;({tree,rules,collectRules,collection}=next);selected.clear();bookmarkOpen.clear();bookmarkShown.clear();bookmarkEditorPage=0;catalog=collection?ResourceCatalog.aggregate(collection.batches):[];resetVisual();showContext();render();status('资源库备份已导入');await renderHealth();}catch(e){status('未导入：'+e.message);}finally{busy=false;}};

if($('adaptiveStatus'))refreshAdaptiveStats();

// Recovery reference panel uses existing resource store; no silent deployment.
if($('openRecoveryLearner'))$('openRecoveryLearner').onclick=()=>chrome.tabs.create({url:chrome.runtime.getURL('resource/learner.html')});
if($('engineSeedLibrary')&&globalThis.JingSouEngineRuleSeedUI)JingSouEngineRuleSeedUI.mount($('engineSeedLibrary'),{onApply:async row=>{if(busy||!loaded)throw Error('资源库未就绪');busy=true;try{const plan=JingSouEngineRuleSeeds.templatePlan(JingSouEngineRuleSeeds.current().rows,row.id,ResourceHub.flatten(tree),selected,rules,ResourceHub),count=Object.keys(plan).length;if(!count)return '无未配置同源网站';if(!confirm('保存 '+count+' 个同源关键词搜索模板？不部署采集规则。'))return '已取消';return await JingSouReverseRuleExtractor.withTemplateReference(chrome.storage.local,navigator.locks,row,async exact=>{const fresh=JingSouEngineRuleSeeds.templatePlan(JingSouEngineRuleSeeds.current().rows,exact.id,ResourceHub.flatten(tree),selected,rules,ResourceHub);if(!same(fresh,plan))throw Error('模板计划已变化，请重新选择');const next={...rules,...fresh};await commit({tree,rules:next,collectRules,collection});rules=next;render();return '已保存 '+count+' 个模板；未部署采集规则。';});}finally{busy=false;}}});

const workspaceNavigation=document.querySelector('.resource-workspace-nav');
if(workspaceNavigation){
 const nav=workspaceNavigation;
 const links=[...nav.querySelectorAll('a[href^="#"]')];
 function activeResourceSection(){
  for(const link of links){
   if(link.hash===location.hash)link.setAttribute('aria-current','location');
   else link.removeAttribute('aria-current');
  }
 }
 const size=new ResizeObserver(()=>document.body.style.setProperty('--resource-nav-height',`${nav.offsetHeight+8}px`));
 size.observe(nav);
 window.addEventListener('hashchange',activeResourceSection);
 activeResourceSection();
}
