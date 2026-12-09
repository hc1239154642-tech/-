'use strict';
const $=id=>document.getElementById(id), KEY='resourceHubAlphaV1', PENDING=KEY+'Pending', BOOKMARK_RECEIPT=KEY+'BookmarkCollectionReceiptPending', ARCHIVE_LIMIT=64*1024*1024;let catalogPage=0,pendingTask=null,tree=[],rules={},selected=new Set(),searchPlan=[],searchTargets=new Set(),searchPlanQuery=null,searchPlanSelection=null,searchPlanPage=0,busy=false,loaded=false,snapshotKnown=false,snapshot=null,collectRules={},catalog=[],collection=null,visualScores=new Map(),visualContext=null,visualEpoch=0,activeBookmarkSearch=null,photoEvidenceMigrationProposal=null,photoEvidenceMigrationBusy=false;
const status=s=>{$('status').textContent=s;if($('searchActionStatus'))$('searchActionStatus').textContent=s;};const elem=(tag,txt)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;return e;};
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
function validateBookmarkCollectionReceipt(raw){
 if(!raw||raw.version!==1||typeof raw.searchTaskId!=='string'||!/^[a-zA-Z0-9:_-]{20,90}$/.test(raw.searchTaskId)||
    !Array.isArray(raw.targets)||!raw.targets.length||raw.targets.length>30)throw Error('书签采集回执补偿记录无效');
 const seen=new Set(),targets=Array.from(raw.targets,row=>{
  if(!row||typeof row.id!=='string'||!row.id||row.id.length>512||seen.has(row.id)||
     row.targetRunId!==JingSouIdentity.bookmarkTargetRunId(raw.searchTaskId,row.id)||
     !['collected','empty','failed'].includes(row.collectionStatus)||
     !Number.isSafeInteger(row.itemCount)||row.itemCount<0||row.itemCount>200||
     row.collectionStatus==='collected'&&row.itemCount<1||
     row.collectionStatus!=='collected'&&row.itemCount!==0)throw Error('书签采集回执补偿记录身份或数量无效');
  seen.add(row.id);return {id:row.id,targetRunId:row.targetRunId,collectionStatus:row.collectionStatus,itemCount:row.itemCount};
 });
 return {version:1,searchTaskId:raw.searchTaskId,targets};
}
function bookmarkCollectionReceiptForTask(checkpoint){
 if(!checkpoint?.searchTaskId)return null;
 const targets=checkpoint.completed.map(done=>{
  const planned=checkpoint.plan.find(p=>p.id===done.id);
  return planned?{id:done.id,targetRunId:planned.targetRunId,
   collectionStatus:done.batch?(done.batch.items?.length?'collected':'empty'):'failed',
   itemCount:done.batch?.items?.length||0}:null;
 }).filter(Boolean);
 return validateBookmarkCollectionReceipt({version:1,searchTaskId:checkpoint.searchTaskId,targets});
}
// A resource snapshot and its history receipt intent are committed together.
// Delivery may be retried after a closed window; never drop the intent on a failed acknowledgement.
async function drainBookmarkCollectionReceipt(storage,sendMessage,locks,key){
 const saved=(await storage.get(key))[key];if(saved==null)return {status:'empty'};
 const receipt=validateBookmarkCollectionReceipt(saved);
 const ack=await sendMessage({type:'bookmarkSearchCollectionUpdate',searchTaskId:receipt.searchTaskId,targets:receipt.targets});
 if(ack?.ok!==true||ack.updated!==true)return {status:'pending',error:ack?.error||'collection history receipt not acknowledged'};
 await locks.request(key+'Lock',async()=>{
  const current=(await storage.get(key))[key];
  if(current==null)return;
  if(!same(current,saved))throw Error('待回写的书签采集回执已被其他任务替换，保留现场');
  await storage.remove(key);
  if((await storage.get(key))[key]!==undefined)throw Error('书签采集回执补偿清除未确认');
 });
 return {status:'delivered'};
}
async function writePending(expected,next,beforeWrite=null,bookmarkReceipt=null){
 await navigator.locks.request(KEY,async()=>{await assertBase();await outbox().reconcile();const current=await readPending();if(!same(current,expected))throw Error('任务记录已在其他窗口变化，请刷新');if(beforeWrite)await beforeWrite();const update={[PENDING]:next};if(bookmarkReceipt){const existing=(await chrome.storage.local.get(BOOKMARK_RECEIPT))[BOOKMARK_RECEIPT];if(existing!=null)throw Error('存在未确认的书签采集回执，先恢复回写后再继续');update[BOOKMARK_RECEIPT]=validateBookmarkCollectionReceipt(bookmarkReceipt);}await setAndVerify(update);pendingTask=next;});renderPending();
}
async function commit(next,finishedTask=null,recovery=false,autoArchive=false,rulePlan=null,beforeWrite=null,bookmarkReceipt=null){
 if(!loaded&&!(recovery&&snapshotKnown))throw Error('尚未初始化');if(new Blob([JSON.stringify({format:'jingsou-resource-hub',version:1,data:next})]).size>ARCHIVE_LIMIT)throw Error('资源库备份体积超过64 MiB，未修改原资源库');await navigator.locks.request(KEY,async()=>{const current=await assertBase(),pending=await readPending();if(!same(pending,finishedTask))throw Error('存在未完成或其他窗口的采集任务，请恢复或放弃后再修改资源库');
 const queue=outbox();await queue.reconcile();if(autoArchive)await queue.stage(next,current,finishedTask);
 const update={[KEY]:next,[KEY+'Backup']:current};if(finishedTask)update[PENDING]=null;if(bookmarkReceipt){const existing=(await chrome.storage.local.get(BOOKMARK_RECEIPT))[BOOKMARK_RECEIPT];if(existing!=null)throw Error('存在未确认的书签采集回执，先恢复回写后再继续');update[BOOKMARK_RECEIPT]=validateBookmarkCollectionReceipt(bookmarkReceipt);}
 if(rulePlan){const key=ResourceAdaptive.JOURNAL_KEY;update[key]=ResourceAdaptive.appendJournal((await chrome.storage.local.get(key))[key],rulePlan);}
 if(recovery&&!loaded)update[KEY+'RecoveryBackup']={corrupt:current,previousBackup:(await chrome.storage.local.get(KEY+'Backup'))[KEY+'Backup']??null};
 if(beforeWrite)await beforeWrite();
 await setAndVerify(update);snapshot=next;if(finishedTask)pendingTask=null;});renderPending();
}
// One durable intent survives a closed page or failed history write. Auto opt-in stays session-local.
function historyControls(){const button=$('archiveHistory');if(button)button.disabled=!loaded||!collection||!globalThis.ResourceHistoryBridge;const gallery=$('openBookmarkGallery');if(gallery)gallery.disabled=!loaded||!collection?.searchTaskId;}
async function drainHistory(raw){const label=$('historyStatus');try{const result=await navigator.locks.request(KEY,async()=>{const q=outbox();if(raw!==undefined){const current=await assertBase();if(!current?.collection||!same(current.collection,raw))throw Error('当前快照已变化，请刷新');await q.enqueue(raw);}return q.drain();});if(label)label.textContent=result?(result.duplicate?'已存在相同快照':'历史归档已确认')+' · '+result.count+' 条 · '+result.id+(result.repaired?'；已自动补齐历史索引 '+result.repaired+' 条':''):'没有待补偿历史归档';}catch(e){if(label)label.textContent='历史归档未确认：'+e.message+'；已记录的待补偿快照不会自动覆盖。';}}
if($('archiveHistory'))$('archiveHistory').onclick=async()=>{if(busy||!loaded||!collection)return;busy=true;$('archiveHistory').disabled=true;try{await drainHistory(structuredClone(collection));}finally{busy=false;historyControls();}};
if($('retryHistory'))$('retryHistory').onclick=async()=>{if(busy)return;busy=true;try{await drainHistory();const receipt=await drainBookmarkCollectionReceipt(chrome.storage.local,message=>chrome.runtime.sendMessage(message),navigator.locks,BOOKMARK_RECEIPT);if(receipt.status==='pending')outboxStatus('历史归档已检查；书签采集回执仍待补偿：'+receipt.error);else if(receipt.status==='delivered')outboxStatus('书签采集历史回执已补偿并回读确认。');}catch(e){outboxStatus('历史补偿未确认：'+e.message);}finally{busy=false;historyControls();}};
// Recovery controls deliberately remain available when the primary resource store cannot initialize.
function outboxStatus(s){const e=$('outboxStatus');if(e)e.textContent=s;}
async function exportOutboxBackup(){const envelope=await navigator.locks.request(KEY,()=>outbox().exportBackup());const blob=new Blob([JSON.stringify(envelope)],{type:'application/json'});if(blob.size>ResourceHistoryOutbox.LIMIT)throw Error('备份超过8 MB');const href=URL.createObjectURL(blob),a=elem('a');try{a.href=href;a.download=JingSouExportNames.filename('历史补偿',chrome.runtime.getManifest().version);a.click();}finally{setTimeout(()=>URL.revokeObjectURL(href),30000);}outboxStatus('已请求保存独立备份，请检查下载文件（'+envelope.kind+'）；未修改数据库。');}
if($('exportOutbox'))$('exportOutbox').onclick=async()=>{if(busy)return;busy=true;try{await exportOutboxBackup();}catch(e){outboxStatus('导出未确认：'+e.message);}finally{busy=false;historyControls();}};
if($('importOutbox'))$('importOutbox').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f||busy)return;busy=true;try{if(f.size>ResourceHistoryOutbox.LIMIT)throw Error('备份超过8 MB');const data=JSON.parse(await f.text());if(!confirm('恢复此历史补偿备份？有效冲突记录不会覆盖，损坏原件会保留；恢复后当前页面不立即重试；重新打开资源工作台会按既有规则自动重试。'))return;const result=await navigator.locks.request(KEY,()=>outbox().restoreBackup(data));outboxStatus(result.status==='unchanged'?'相同记录已存在，未修改。':'补偿记录恢复已回读确认；当前页面可点击重试，重新打开工作台会自动重试。'+(result.preserved?' 原损坏记录已保全。':''));}catch(e){outboxStatus('恢复未确认：'+e.message);}finally{busy=false;historyControls();}};
if($('checkRollback'))$('checkRollback').onclick=async()=>{if(busy)return;busy=true;try{const r=await navigator.locks.request(KEY,()=>outbox().rollbackCheck());outboxStatus(r.safe?'补偿槽、未完成任务及隔离区均为空；仅通过当前时点前置检查，降级前仍须停止所有窗口写入并备份完整配置。':'禁止降级：补偿='+r.kind+'，未完成任务='+r.pending+'，隔离证据='+r.quarantine+'；请保留现场。');}catch(e){outboxStatus('禁止降级：检查未确认 '+e.message);}finally{busy=false;historyControls();}};
const bookmarkOpen=new Set(),bookmarkShown=new Map();let bookmarkEditorPage=0;
function selectedEditorSites(){const sites=ResourceHub.flatten(tree).filter(n=>selected.has(n.id)&&!n.disabled);if(ResourceHub.flatten(tree).length<=1000)return sites;bookmarkEditorPage=Math.max(0,Math.min(bookmarkEditorPage,Math.ceil(sites.length/20)-1));return sites.slice(bookmarkEditorPage*20,bookmarkEditorPage*20+20);}
// All list selectors use the gallery's stable-ID range algorithm. Each
// view owns its anchor; filter/pagination never makes a hidden item a range
// endpoint. Map selections retain immutable record receipts for later writes.
const resourceSelectionAnchors=new Map();
function resourceRange(scope,selected,visibleIds,target,shift){
 const result=JingSouGallerySelection.apply(selected,visibleIds,resourceSelectionAnchors.get(scope),target,shift);
 resourceSelectionAnchors.set(scope,result.anchorId);
 return result.selected;
}
function bindResourceCheck(check,action){
 let shift=false;check.addEventListener('click',e=>{shift=Boolean(e.shiftKey);});
 check.onchange=()=>{const range=shift;shift=false;action(check.checked,range);};
}
function reconcileResourceSelection(selected,rows,key){
 const live=new Map(rows.map(row=>[row[key],row]));
 for(const [id,expected] of selected)if(!live.has(id)||!same(live.get(id),expected))selected.delete(id);
 return selected;
}
function resourceRecordRange(scope,selected,rows,key,id,shift){
 const ids=rows.map(x=>x[key]),next=resourceRange(scope,new Set(selected.keys()),ids,id,shift);
 const live=new Map(rows.map(x=>[x[key],x]));
 for(const k of selected.keys())if(!next.has(k))selected.delete(k);
 for(const k of next)if(live.has(k)&&!selected.has(k))selected.set(k,live.get(k));
}
function resourceSelectVisible(selected,rows,key,invert=false){
 for(const row of rows){const id=row[key];if(invert&&selected.has(id))selected.delete(id);else selected.set(id,row);}
 return selected;
}
function resourceHiddenCount(selected,rows,key){
 const ids=new Set(rows.map(row=>row[key]));let count=0;for(const id of selected.keys())if(!ids.has(id))count++;return count;
}

function filteredBookmarkTree(){return ResourceSearchScope.filterBookmarkTree(tree,$('bookmarkFilter')?.value||'');}
function updateBookmarkFilterStatus(){
 const all=ResourceHub.flatten(tree).filter(x=>!x.disabled),visible=ResourceHub.flatten(filteredBookmarkTree()).filter(x=>!x.disabled),chosen=visible.filter(x=>selected.has(x.id)).length,selectedTotal=all.filter(x=>selected.has(x.id)).length,q=($('bookmarkFilter')?.value||'').trim();
 $('bookmarkFilterStatus').textContent=q?'匹配 '+visible.length+' / '+all.length+' 个网站；当前筛选已选 '+chosen+' 个，隐藏站点的原勾选仍保留。':'共 '+all.length+' 个可用书签网站；已选 '+selectedTotal+' 个。';
 $('bookmarkSelectVisible').disabled=!visible.length||visible.every(x=>selected.has(x.id));
 $('bookmarkClearVisible').disabled=!visible.some(x=>selected.has(x.id));
 $('bookmarkKeepVisible').disabled=!visible.length||(chosen===visible.length&&selectedTotal===chosen);
}
function searchSelectionKey(){return ResourceSearchScope.selectionKey(selected);}
function clearSearchPlan(message='搜索范围或规则已变化，请重新生成搜索计划。'){
 searchPlan=[];searchTargets.clear();searchPlanQuery=null;searchPlanSelection=null;searchPlanPage=0;
 if($('searchSiteFilter'))$('searchSiteFilter').value='';
 $('results').replaceChildren();$('searchPlanPagination').replaceChildren();$('searchPlanPagination').hidden=true;$('open').disabled=true;$('searchTargetControls').hidden=true;
 $('searchScopeStatus').textContent=message;
}
function filteredSearchPlan(){return ResourceSearchScope.filterRows(searchPlan,$('searchSiteFilter')?.value||'');}
function updateSearchScopeStatus(){
 const native=ResourceSearchScope.readyRows(searchPlan).length,fallback=searchPlan.filter(x=>x.status==='fallback').length,openable=ResourceSearchScope.openableRows(searchPlan).length,picked=ResourceSearchScope.selectedRows(searchPlan,searchTargets);
 const visible=filteredSearchPlan(),visibleOpenable=ResourceSearchScope.openableRows(visible).length,visiblePicked=ResourceSearchScope.selectedRows(visible,searchTargets).length;
 const unconfigured=searchPlan.filter(x=>x.status==='unconfigured').length;
 $('searchScopeStatus').textContent='本次计划 '+searchPlan.length+' 个书签网站：原生搜索 '+native+'，Google 定向搜索 '+fallback+'，不可搜索 '+unconfigured+'；当前筛选显示 '+visible.length+' 个；已勾选 '+picked.length+' 个（筛选内 '+visiblePicked+' 个）。'+(picked.length>ResourceBookmarkDispatch.MAX_TARGETS?' 聚合搜索最多30站，请减少勾选。':picked.length>10?' 聚合搜索将每10站分批，同一任务最多两站并发；兼容打开入口仍限10站。':'');
 $('open').disabled=!picked.length||picked.length>10;
 $('searchSelectAll').disabled=!visibleOpenable;$('searchInvert').disabled=!visibleOpenable;$('searchClear').disabled=!searchTargets.size;
 $('searchTargetControls').hidden=!searchPlan.length;
}
function renderCurrentSearchPlan(){
 const filtered=filteredSearchPlan(),pages=Math.ceil(filtered.length/100);
 searchPlanPage=Math.max(0,Math.min(searchPlanPage,Math.max(0,pages-1)));
 const start=searchPlanPage*100,pageRows=filtered.slice(start,start+100);
 ResourceSearchScope.renderPlan($('results'),pageRows,searchTargets,next=>{searchTargets=next;updateSearchScopeStatus();},{select:(ids,id,checked,shift)=>shift?resourceRange('search-plan',ids,ResourceSearchScope.openableRows(filtered).map(row=>row.id),id,true):(resourceSelectionAnchors.set('search-plan',id),ResourceSearchScope.toggle(pageRows,ids,id,checked))});
 if(!filtered.length&&searchPlan.length)$('results').append(elem('p','没有匹配的网站；清空筛选即可恢复完整列表。'));
 const nav=$('searchPlanPagination');nav.replaceChildren();nav.hidden=pages<=1;
 if(pages>1){const prev=elem('button','上一页'),next=elem('button','下一页');prev.type=next.type='button';prev.disabled=searchPlanPage===0;next.disabled=searchPlanPage+1>=pages;prev.onclick=()=>{if(searchPlanPage>0){searchPlanPage--;renderCurrentSearchPlan();}};next.onclick=()=>{if(searchPlanPage+1<pages){searchPlanPage++;renderCurrentSearchPlan();}};nav.append(prev,elem('span','第 '+(searchPlanPage+1)+' / '+pages+' 页 · 显示 '+(start+1)+'–'+Math.min(start+100,filtered.length)+' / '+filtered.length+' 个匹配网站（总计划 '+searchPlan.length+'）'),next);}
}
function renderSearchPlan(rows){
 const paths=new Map(ResourceHub.flatten(tree).map(x=>[x.id,x.path||[]]));
 searchPlan=rows.map(row=>({...row,path:paths.get(row.id)||[]}));
 searchPlanPage=0;searchPlanQuery=$('keyword').value;searchPlanSelection=searchSelectionKey();
 $('searchSiteFilter').value='';
 searchTargets=ResourceSearchScope.selectAll(searchPlan);
 renderCurrentSearchPlan();updateSearchScopeStatus();
}
function renderBookmarkTree(){const root=$('tree');root.replaceChildren();const visibleTree=filteredBookmarkTree(),visibleLeaves=ResourceHub.flatten(visibleTree),large=visibleLeaves.length>1000;
 function walk(nodes,parent,key){let shown=0;const more=elem('button');more.type='button';function block(){const end=large?Math.min(nodes.length,Math.max(shown+100,bookmarkShown.get(key)||0)):nodes.length;for(const n of nodes.slice(shown,end)){if(n.children){const d=elem('details'),s=elem('summary'),c=elem('input');c.type='checkbox';const children=ResourceHub.flatten(n.children).filter(x=>!x.disabled);c.checked=children.length>0&&children.every(x=>selected.has(x.id));c.indeterminate=!c.checked&&children.some(x=>selected.has(x.id));c.disabled=!children.length;c.onchange=()=>{for(const x of children)c.checked?selected.add(x.id):selected.delete(x.id);render();};const title=elem('span',n.title||'未命名文件夹');title.className='bookmark-tree-name';title.title=title.textContent;s.append(c,title);d.append(s);d.open=!!($('bookmarkFilter')?.value||'').trim()||!large||bookmarkOpen.has(n.id);let mounted=false;const mount=()=>{if(!mounted){mounted=true;walk(n.children,d,n.id);}};if(d.open)mount();d.addEventListener('toggle',()=>{if(d.open){bookmarkOpen.add(n.id);mount();}else bookmarkOpen.delete(n.id);});parent.insertBefore(d,more);}else{const l=elem('label'),c=elem('input');c.type='checkbox';c.disabled=n.disabled;c.checked=selected.has(n.id);c.dataset.bookmarkId=n.id;bindResourceCheck(c,(checked,shift)=>{const ids=[...root.querySelectorAll('input[data-bookmark-id]')].filter(x=>!x.disabled&&x.getClientRects().length).map(x=>x.dataset.bookmarkId);if(shift)selected=resourceRange('bookmark',selected,ids,n.id,true);else{resourceSelectionAnchors.set('bookmark',n.id);checked?selected.add(n.id):selected.delete(n.id);}render();});const title=elem('span',n.title||n.url||'不支持的网址');title.className='bookmark-tree-name';title.title=[title.textContent,n.url].filter(Boolean).join('\n');l.append(c,title);parent.insertBefore(l,more);}}shown=end;if(large)bookmarkShown.set(key,shown);more.hidden=shown===nodes.length;more.textContent='继续显示（'+shown+'/'+nodes.length+'）';}parent.append(more);more.onclick=block;block();}
 walk(visibleTree,root,'root');updateBookmarkFilterStatus();}
function render(){
 clearSearchPlan('书签选择或资源库发生变化；请重新生成搜索计划。');renderBookmarkTree();const r=$('rules');r.replaceChildren();const sites=selectedEditorSites(),leaves=ResourceHub.flatten(tree),large=leaves.length>1000;if(large){const total=leaves.filter(x=>selected.has(x.id)&&!x.disabled).length;if(total>20){const nav=elem('div'),prev=elem('button','上一组规则'),next=elem('button','下一组规则');prev.disabled=bookmarkEditorPage===0;next.disabled=(bookmarkEditorPage+1)*20>=total;prev.onclick=()=>{if(!busy){bookmarkEditorPage--;render();}};next.onclick=()=>{if(!busy){bookmarkEditorPage++;render();}};nav.append(prev,elem('span',' 已选 '+total+' 站 · 编辑 '+(bookmarkEditorPage*20+1)+'–'+Math.min(total,(bookmarkEditorPage+1)*20)+'（仅编辑区分页，选择不变；切页前请保存草稿） '),next);r.append(nav);}}
for(const n of sites){const d=elem('details'),summary=elem('summary',n.title),l=elem('label','搜索 URL 模板'),i=elem('input');d.className='resource-site-rule';d.dataset.siteId=n.id;i.type='text';i.value=rules[n.id]||'';i.placeholder=n.url+' · {query}';i.onchange=async()=>{if(busy){i.value=rules[n.id]||"";return status("正在保存，请稍后重试");}busy=true;try{if(i.value)ResourceHub.searchUrl(n,i.value,'test');if(collectRules[n.id]?.pagination){const probe=ResourceHub.searchUrl(n,i.value,'page-validation');ResourceCollector.pageUrls(probe,collectRules[n.id],i.value);}const next={...rules,[n.id]:i.value};await commit({tree,rules:next,collectRules,collection});rules=next;clearSearchPlan('搜索规则已更新，请重新生成搜索计划。');status('规则已保存');}catch(e){status('未保存：'+e.message);i.value=rules[n.id]||'';}finally{busy=false;renderSiteRuleList();}};l.append(i);d.append(summary,l);r.append(d);} renderCollector();renderSiteRuleList();}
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
$('bookmarkFilter').oninput=()=>{bookmarkShown.clear();renderBookmarkTree();};
$('bookmarkSelectVisible').onclick=()=>{const visible=ResourceHub.flatten(filteredBookmarkTree()).filter(x=>!x.disabled);for(const row of visible)selected.add(row.id);render();};
$('bookmarkClearVisible').onclick=()=>{const visible=ResourceHub.flatten(filteredBookmarkTree()).filter(x=>!x.disabled);for(const row of visible)selected.delete(row.id);render();};
if($('bookmarkInvertVisible'))$('bookmarkInvertVisible').onclick=()=>{for(const row of ResourceHub.flatten(filteredBookmarkTree()).filter(x=>!x.disabled))selected.has(row.id)?selected.delete(row.id):selected.add(row.id);render();};
$('bookmarkKeepVisible').onclick=()=>{const visible=ResourceHub.flatten(filteredBookmarkTree()).filter(x=>!x.disabled);selected=new Set(visible.map(x=>x.id));render();};
$('keyword').oninput=()=>{clearSearchPlan('关键词已变化，请重新生成搜索计划。');for(const p of document.querySelectorAll('.rule-preview'))p.replaceChildren();};
function makePlan(dedupe=true,selection=selected,keyword=$('keyword').value){return makePlanForSelection(selection,keyword,dedupe);}
function makePlanForSelection(selected,keyword,dedupe){try{const sites=new Map(ResourceHub.flatten(tree).map(x=>[x.id,x]));return ResourceHub.plan(tree,selected,rules,keyword,dedupe).map(row=>{if(row.status==='ready')return {...row,searchMode:'native'};const site=sites.get(row.id),fallback=ResourceSearchScope.googleSiteUrl(site,keyword);return fallback?{...row,url:fallback,status:'fallback',searchMode:'google-site',sourceOrigin:new URL(site.url).origin}:row;});}catch(e){status('无效搜索关键词：'+e.message);return null;}}
$('plan').onclick=()=>{if(busy||!loaded)return status('请等待初始化或保存');const rows=makePlan();if(!rows)return;if(!rows.length){clearSearchPlan('没有勾选有效书签网站；请先在左侧勾选目标网站。');return status('没有勾选有效书签网站');}renderSearchPlan(rows);status('已生成 '+rows.length+' 个网站的搜索计划；原生模板优先，未配置的公开网站使用 Google site: 备用，可逐站调整后再打开。');};
$('searchSiteFilter').oninput=()=>{searchPlanPage=0;renderCurrentSearchPlan();updateSearchScopeStatus();};
$('searchSelectAll').onclick=()=>{if(!searchPlan.length)return;searchTargets=ResourceSearchScope.selectVisible(filteredSearchPlan(),searchTargets,searchPlan);renderCurrentSearchPlan();updateSearchScopeStatus();};
$('searchInvert').onclick=()=>{if(!searchPlan.length)return;searchTargets=ResourceSearchScope.invertVisible(filteredSearchPlan(),searchTargets,searchPlan);renderCurrentSearchPlan();updateSearchScopeStatus();};
$('searchClear').onclick=()=>{searchTargets.clear();renderCurrentSearchPlan();updateSearchScopeStatus();};
async function runFormalSearch(row,query,action,{recover=false,checkInputs=null,reuseVerified=false,checkpointGet=false,admitted=false,searchTaskId='',targetRunId='',onBound=null,retryBinding=null}={}){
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
  if(checkInputs)checkInputs();
 };
 const execute=async()=>{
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
   if(retryBinding&&(binding.tabId!==retryBinding.tabId||binding.documentId!==retryBinding.documentId))throw Error('原任务文档已变化，禁止重搜接管');
   onBound?.(binding);
   const rule=collectRules[row.id];
   const sample=await captureRuleSample(row.url,rule,null,binding.tabId,{documentId:binding.documentId,check});
   if(new Set(sample.items.map(x=>x.url)).size<2)throw Error('未取得足够的独立结果，保留现场');
   await check();
   await step('pages',1);
   await step('recheck',1);
   const searchReceiptProof=rule.searchReceipt?await verifySearchReceipt(sample,rule.searchReceipt,check):null;
   await recheckRulePages([sample],rule,check);
   await check();
   return {...sample,searchTaskId,targetRunId,searchReceiptProof};
  };
  if(retryBinding&&!formalPost)return read(undefined,retryBinding);
  if(!formalPost&&!formalGet)return read();
  const plan={row:{site:origin,id:row.id},pages:[row.url],action:{source:action.source,revision:action.revision,method:action.method,actionUrl:action.actionUrl}};
  return A.withWorkflowTrialCheckpoint(chrome.storage.local,navigator.locks,{text:action.workflowText,plan,source:action.source,scroll:false,formalPost,formalGet,recover,reuseVerified,isolateFormal:true},read);
 };
 return admitted?execute():JingSouNetworkAdmission.run(chrome.storage.local,navigator.locks,'resource:workflow-formal',execute,{current:check,wait:false});
}
// Only a fully persisted, identity-matched native search receipt may cross into
// the collection executor. "opened" fallback tabs and history-disabled searches
// remain searchable but cannot claim a verified result-document handoff.
function bookmarkCollectionHandoff(dispatch,result,query,historyStarted,historyUpdated){
 const context={searchTaskId:dispatch.searchTaskId,query,targets:[]},samples=Object.create(null);
 if(!historyStarted||!historyUpdated||result?.searchTaskId!==dispatch.searchTaskId||result?.requestId!==dispatch.requestId||!Array.isArray(result.results))return {context,samples:null};
 const targets=new Map((dispatch.targets||[]).map(target=>[target.id,target])),seen=new Set();
 for(const item of result?.results||[]){
  const target=targets.get(item?.id),sample=item?.value?.sample;
  if(!target||target.searchMode!=='native'||target.status!=='ready'||seen.has(item.id)||item.status!=='completed'||item.targetRunId!==target.targetRunId||
     item.value?.dispatchStatus!=='verified'||item.value.searchMode!=='native'||item.value.searchTaskId!==dispatch.searchTaskId||
     item.value.targetRunId!==target.targetRunId||sample?.searchTaskId!==dispatch.searchTaskId||
     sample.targetRunId!==target.targetRunId||!Number.isSafeInteger(sample.id)||sample.id<0||
     typeof sample.documentId!=='string'||!sample.documentId||
     sample.url!==target.url||ResourceBookmarkDispatch.safeTargetUrl(sample.url)!==sample.url||
     !Array.isArray(sample.items)||sample.items.length<2||sample.items.length>200||
     !Array.from(sample.items).every(x=>typeof x?.url==='string'&&ResourceBookmarkDispatch.safeTargetUrl(x.url)===x.url)||new Set(sample.items.map(x=>x.url)).size<2)continue;
  seen.add(item.id);context.targets.push({id:target.id,targetRunId:target.targetRunId});
  samples[target.id]=sample;
 }
 return {context,samples:context.targets.length?samples:null};
}
async function startBookmarkSearchHistory(dispatch,query){
 try{
  const ack=await chrome.runtime.sendMessage({type:'bookmarkSearchHistoryStart',searchTaskId:dispatch.searchTaskId,query,targets:dispatch.targets.map(t=>({id:t.id,targetRunId:t.targetRunId,title:t.title,url:t.url,searchMode:t.searchMode,...(t.sourceOrigin?{sourceOrigin:t.sourceOrigin}:{})}))});
  if(ack?.ok===true&&ack.recorded===true)return {dispatch:true,historyStarted:true};
  if(ack?.ok===true&&ack.historyDisabled===true)return {dispatch:true,historyStarted:false};
  return {dispatch:false,historyStarted:false,error:typeof ack?.error==='string'?ack.error.slice(0,160):'历史写入未确认'};
 }catch(e){return {dispatch:false,historyStarted:false,error:String(e?.message||'历史通信失败').slice(0,160)};}
}

// A distinct, current-task result view. Google links are read-only previews,
// never native rule receipts or persisted formal collection evidence.
let aggregateRun=null,aggregateType='all',aggregateStarting=false;
const FAVORITES_KEY=KEY+'FavoritesV1';
let favoriteRows=[],favoriteType='all',favoriteVisible=[],favoriteSelection=new Map(),favoriteBusy=false;
function aggregateSiteRoute(raw,expected){
 try{const a=new URL(raw),b=new URL(expected);return a.protocol==='https:'&&a.hostname==='www.google.com'&&!a.port&&!a.username&&!a.password&&!a.hash&&a.pathname==='/search'&&a.searchParams.getAll('q').length===1&&a.searchParams.get('q')===b.searchParams.get('q');}catch{return false;}
}
function extractGoogleSiteLinks(expected,origin){
 if(location.href!==expected||!document.body||document.querySelector('input[type=password],iframe[src*=captcha i],[id*=captcha i]'))throw Error('定向搜索页面身份或访问状态异常');
 const root=document.querySelector('#search');
 const headings=root?.querySelectorAll('h3')||[];
 const emptyText=[...document.querySelectorAll('#topstuff,#search,#bres')].map(e=>String(e.innerText||'')).join('\n');
 // The challenge surface can contain residual search text. It must never
 // authorize an empty result or result collection without human review.
 if(/unusual traffic from your computer network|our systems have detected unusual traffic|verify (?:that )?you are human|请证明您不是机器人|请验证您是人类|检测到来自您的计算机网络的异常流量|偵測到來自您的電腦網路的異常流量/i.test(String(document.body.innerText||'').slice(0,12000)))throw Error('定向搜索需要人工验证');
 if(!headings.length&&/did not match any documents|no results found for|找不到符合搜尋字詞|找不到符合搜索字词|没有找到与.{0,150}相关的结果|沒有找到與.{0,150}相關的結果|未找到与.{0,150}相关的结果/i.test(emptyText))return {explicitNoResults:true};
 if(!root)return {pending:true};
 const out=new Map();
 for(const heading of root.querySelectorAll('h3')){
  const a=heading.closest('a[href]');
  if(!a||!root.contains(a)||a.closest('[data-text-ad],[data-ad-slot],#tads,#bottomads'))continue;
  try{
   let u=new URL(a.href);
   if(u.origin===location.origin&&u.pathname==='/url'){
    const values=[...u.searchParams.getAll('q'),...u.searchParams.getAll('url')];if(values.length!==1)continue;u=new URL(values[0]);
   }
   if(u.origin!==origin||!['http:','https:'].includes(u.protocol)||u.username||u.password||u.href.length>8192)continue;
   u.hash='';const title=String(heading.textContent||'').trim().slice(0,512);if(!title||out.has(u.href))continue;
   const ext=u.pathname.toLowerCase().match(/\.(pdf|pptx?|png|jpe?g|webp|gif|mp4|webm)$/)?.[1];
   const type=ext&&/^(png|jpe?g|webp|gif)$/.test(ext)?'image':ext&&/^pptx?$/.test(ext)?'ppt':ext&&/^(mp4|webm)$/.test(ext)?'film':'other';
   out.set(u.href,{url:u.href,title,type,identifier:'',cover:null,...(ext?{metadata:{format:ext.toUpperCase()}}:{})});
   if(out.size>=200)break;
  }catch{}
 }
 return [...out.values()];
}
async function readGoogleSitePreview(tabId,row,site,checkCurrent,{wait=ms=>new Promise(r=>setTimeout(r,ms)),onBound=null,expectedDocumentId=null}={}){
 if(!Number.isInteger(tabId)||!site||site.disabled||!ResourceBookmarkDispatch.safeTargetUrl(site.url))throw Error('书签网站身份无效');
 const origin=new URL(site.url).origin,origins=['https://www.google.com/*'];
 const current=async()=>{checkCurrent();await assertBase();if(!await chrome.permissions.contains({origins}))throw Error('未获 Google 定向结果读取权限');checkCurrent();return true;};
 let tab=null;
 for(let i=0;i<60;i++){
  await current();const now=await chrome.tabs.get(tabId);
  if(now.id!==tabId||now.pendingUrl&&!aggregateSiteRoute(now.pendingUrl,row.url)||now.url&&now.url!=='about:blank'&&!aggregateSiteRoute(now.url,row.url))throw Error('定向结果页跳转或身份变化');
  if(now.status==='complete'&&!now.pendingUrl&&aggregateSiteRoute(now.url,row.url)){tab=now;break;}
  await wait(250);
 }
 if(!tab)throw Object.assign(Error('定向结果页面未就绪'),{code:'GOOGLE_PREVIEW_TIMEOUT'});
 let documentId=expectedDocumentId;
 // Only an absent/unhydrated result area or an empty nonterminal list may
 // retry; contradictory empty claims or changed identities still fail closed.
 // Reuse the exact document receipt across all probes; no reload or re-search.
 for(let probe=0;probe<8;probe++){
  const first=await ResourceCollector.executeBound(chrome,tabId,tab.url,extractGoogleSiteLinks,[tab.url,origin],{...(documentId?{documentId}:{}),beforeAction:current});
  if(!first.documentId||documentId&&first.documentId!==documentId)throw Error('定向结果文档回执无效');
  documentId=first.documentId;onBound?.({tabId,documentId,url:tab.url});
  const second=await ResourceCollector.executeBound(chrome,tabId,tab.url,extractGoogleSiteLinks,[tab.url,origin],{documentId,beforeAction:current});
  if(documentId!==second.documentId)throw Error('定向结果文档回执无效');
  if(first.result?.explicitNoResults===true&&second.result?.explicitNoResults===true){await current();return [];}
  if(first.result?.explicitNoResults===true||second.result?.explicitNoResults===true)throw Error('定向无结果证据不稳定');
  if(first.result?.pending===true||second.result?.pending===true||Array.isArray(first.result)&&!first.result.length||Array.isArray(second.result)&&!second.result.length){
   if(probe<7){await current();await wait(350);continue;}throw Object.assign(Error('定向结果页面尚未显示稳定链接'),{code:'GOOGLE_PREVIEW_TIMEOUT'});
  }
  if(!Array.isArray(first.result)||!Array.isArray(second.result)||first.result.length>200||second.result.length>200)throw Error('定向结果文档回执无效');
  const stable=new Map(second.result.map(x=>[x.url,JSON.stringify(x)]));
  const items=first.result.filter(x=>stable.get(x.url)===JSON.stringify(x)&&ResourceBookmarkDispatch.safeTargetUrl(x.url)===x.url&&new URL(x.url).origin===origin&&typeof x.title==='string'&&x.title.trim());
  if(!items.length)throw Error('未获得稳定、同源的公开搜索结果链接');
  await current();return items;
 }
 throw Object.assign(Error('定向结果页面未就绪'),{code:'GOOGLE_PREVIEW_TIMEOUT'});
}
function aggregatePreviewState(preview){
 if(Array.isArray(preview?.items))return preview.items.length?'preview':'empty';
 return preview?.errorCode==='GOOGLE_PREVIEW_TIMEOUT'?'timeout':'opened';
}
async function closeConfirmedEmptyGoogle({tab,receipt,site,enabled=false,wasActivated=()=>true,checkCurrent,chromeApi=chrome,collector=ResourceCollector}={}){
 if(!enabled||!tab||!receipt||tab.id!==receipt.tabId||!Number.isInteger(tab.id)||!Number.isInteger(tab.windowId)||!receipt.documentId||!site?.url||wasActivated())return false;
 const current=async()=>{checkCurrent();if(wasActivated())throw Error('页面已被用户使用');return true;};
 const safe=live=>live?.id===tab.id&&live.windowId===tab.windowId&&live.url===receipt.url&&live.status==='complete'&&!live.pendingUrl&&live.active===false&&!live.pinned&&!live.audible&&!live.discarded;
 try{
  await current();
  if(!safe(await chromeApi.tabs.get(tab.id)))return false;
  const proof=await collector.executeBound(chromeApi,tab.id,receipt.url,extractGoogleSiteLinks,[receipt.url,new URL(site.url).origin],{documentId:receipt.documentId,beforeAction:current});
  if(proof.documentId!==receipt.documentId||proof.result?.explicitNoResults!==true)return false;
  await current();
  if(!safe(await chromeApi.tabs.get(tab.id))||wasActivated())return false;
  checkCurrent();
  await chromeApi.tabs.remove(tab.id);
  return true;
 }catch{return false;}
}
function aggregateTypeMatches(item,type){
 const formats=(item.sources||[]).map(s=>String(s.metadata?.format||'').toUpperCase());
 return type==='all'||type==='pdf'&&formats.includes('PDF')||type==='article'&&['paper','other'].includes(item.type)&&!formats.includes('PDF')||item.type===type;
}
let aggregatePage=0;
const AGGREGATE_PAGE_SIZE=100;
function beginAggregate(dispatch){
 aggregatePage=0;
 aggregateRun={taskId:dispatch.searchTaskId,query:dispatch.query,targets:dispatch.targets.map(t=>({id:t.id,title:t.title,searchMode:t.searchMode,learningOrigin:resourceLearningOrigin(t.searchMode==='google-site'?t.sourceOrigin:t.url),state:'waiting',count:0})),batches:new Map(),message:'正在搜索所选网站…'};
 aggregateRun.dispatching=true;aggregateRun.plan=dispatch;aggregateRun.bindings=new Map();
 for(const target of aggregateRun.targets)appendDiagnosticTransition(target,'waiting',0,Date.now());
 aggregateType='all';
 if($('aggregateQuery'))$('aggregateQuery').value=dispatch.query;
 if($('aggregateSource'))$('aggregateSource').value='all';
 document.querySelector('[data-workspace-tab="results"]')?.click();renderAggregate();
}
function updateAggregate(taskId,id,state,items=null,message=''){
 if(aggregateRun?.taskId!==taskId||aggregateRun.cancelRequested)return;
 const target=aggregateRun.targets.find(t=>t.id===id);if(!target)return;
 target.state=state;target.count=Array.isArray(items)?items.length:target.count;target.message=message;
 if(['failed','stale','empty','timeout'].includes(state)){aggregateRun.batches.delete(id);target.count=0;}
 else if(Array.isArray(items)&&items.length)aggregateRun.batches.set(id,{siteId:id,site:target.title,items});
 appendDiagnosticTransition(target,state,target.count,Date.now());
 renderAggregate();
}
function finishAggregate(taskId,message,{terminal=false}={}){
 if(aggregateRun?.taskId!==taskId||aggregateRun.cancelRequested)return;
 if(terminal)for(const target of aggregateRun.targets){
  if(['waiting','searching'].includes(target.state)){
   target.state='failed';target.message=message;
   appendDiagnosticTransition(target,'failed',target.count,Date.now());
  }
 }
 aggregateRun.message=message;renderAggregate();
}
// Stop only the live operation owned by this view. Verified batches and
// durable checkpoints remain readable; an in-flight atomic write must settle.
function stopAggregateDispatch(run){
 if(!run||aggregateRun!==run||run.cancelRequested||(!run.dispatching&&!run.collecting))return false;
 run.cancelRequested=true;
 for(const target of run.targets)if(['waiting','searching'].includes(target.state)){
  target.state='cancelled';target.message='已请求停止后续派发';
  appendDiagnosticTransition(target,'cancelled',target.count,Date.now());
 }
 run.message=run.collecting?'已请求停止后续正式采集；已提交的保存操作将安全结束，保留已核验结果与待恢复记录。':'已请求停止后续搜索；保留已核验结果，正在等待执行中的请求安全结束。';
 renderAggregate();return true;
}
function checkAggregateCollection(run,taskId){
 if(!run||run.taskId!==taskId||run.cancelRequested||!run.collecting)throw Error('聚合任务已停止或变化；未提交的采集不再继续');
}
function favoriteData(raw){
 if(raw===undefined)return [];
 if(!Array.isArray(raw)||raw.length>1000)throw Error('收藏库损坏或超过容量');
 const seen=new Set();
 return raw.map(x=>{
  if(!x||typeof x.url!=='string'||ResourceBookmarkDispatch.safeTargetUrl(x.url)!==x.url||seen.has(x.url)||typeof x.title!=='string'||!x.title.trim()||x.title.length>512||typeof x.site!=='string'||x.site.length>180||typeof x.folder!=='string'||!x.folder.trim()||x.folder.length>80||x.folder==='__all__'||!Number.isSafeInteger(x.savedAt)||x.savedAt<1||!ResourceCatalog.types.includes(x.type))throw Error('收藏记录无效');
  let cover=null;
  if(x.cover!==undefined){try{const u=new URL(x.cover);if(u.protocol!=='https:'||u.username||u.password||u.origin!==new URL(x.url).origin||u.href!==x.cover||u.href.length>8192)throw Error('invalid cover');cover=u.href;}catch{throw Error('收藏封面来源无效');}}
  if(x.format!==undefined&&(typeof x.format!=='string'||!x.format.trim()||x.format.length>256))throw Error('收藏格式无效');
  const publisher=x.publisherImage===undefined?null:ResourceCatalog.publisherImage(x.publisherImage,x.url);
  if(x.publisherImage!==undefined&&!publisher)throw Error('收藏来源图片证据无效');
  seen.add(x.url);return {url:x.url,title:x.title,site:x.site,folder:x.folder,savedAt:x.savedAt,type:x.type,...(cover?{cover}:{}),...(x.format?{format:x.format}:{}),...(publisher?{publisherImage:publisher}:{})};
 });
}

// The selection stores the exact visible records, not just URLs. A concurrent
// move/remove/replace must never mutate a different revision of a favorite.
function favoriteBatchChange(prior,expected,action,folder=''){
 const rows=favoriteData(prior),chosen=favoriteData(expected);
 if(!chosen.length||!['move','remove'].includes(action))throw Error('收藏批量操作无效');
 if(action==='move'&&(typeof folder!=='string'||!folder.trim()||folder!==folder.trim()||folder.length>80||folder==='__all__'))throw Error('分类名称无效');
 const lookup=new Map(rows.map(x=>[x.url,x]));
 if(chosen.some(x=>!same(lookup.get(x.url),x)))throw Error('所选收藏已在其他窗口变化，请刷新后重新选择');
 const keys=new Set(chosen.map(x=>x.url));
 return action==='remove'?rows.filter(x=>!keys.has(x.url)):rows.map(x=>keys.has(x.url)?{...x,folder}:x);
}
function favoriteTypeMatches(item,type){
 if(type==='all')return true;
 let format=String(item.format||'').trim().toUpperCase();
 if(!format){try{format=new URL(item.url).pathname.match(/\.(pdf|pptx?)$/i)?.[1]?.toUpperCase()||'';}catch{}}
 if(type==='pdf')return format==='PDF';
 if(type==='ppt')return item.type==='ppt'||format==='PPT'||format==='PPTX';
 if(type==='article')return ['paper','other'].includes(item.type)&&!['PDF','PPT','PPTX'].includes(format);
 return item.type===type;
}
function favoriteFromResource(item,source){
 let cover=null;try{const u=new URL(item.cover);if((!item.sources||item.sources[0]?.url===source.url)&&u.protocol==='https:'&&!u.username&&!u.password&&u.origin===new URL(source.url).origin&&u.href.length<=8192)cover=u.href;}catch{}
 const format=ResourceCatalog.metadata(source.metadata).format,publisher=ResourceCatalog.publisherImage(source.publisherImage,source.url);
 return favoriteData([{url:source.url,title:item.title.slice(0,512),site:source.site.slice(0,180),folder:'未分类',savedAt:Date.now(),type:item.type,...(cover?{cover}:{}),...(format?{format}:{}),...(publisher?{publisherImage:publisher}:{})}])[0];
}
function saveFavoriteResource(prior,item,source){
 const rows=favoriteData(prior),next=favoriteFromResource(item,source),old=rows.find(x=>x.url===next.url);
 if(!old)return [...rows,next];
 if(!next.publisherImage||same(next.publisherImage,old.publisherImage))return rows;
 return rows.map(x=>x.url===old.url?{...old,publisherImage:next.publisherImage}:x);
}
async function favoriteRecordCurrent(record,read){
 try{return favoriteData(await read()).some(x=>same(x,record));}catch{return false;}
}
function favoriteStatus(message){if($('favoriteStatus'))$('favoriteStatus').textContent=message;else status(message);}
function updateFavoriteSelectionControls(){
 const count=favoriteSelection.size;
 if($('favoriteSelectionCount'))$('favoriteSelectionCount').textContent='已选 '+count+' 条（筛选外 '+resourceHiddenCount(favoriteSelection,favoriteVisible,'url')+' 条）';
 for(const id of ['favoriteClearSelection','favoriteBatchMove','favoriteBatchRemove'])if($(id))$(id).disabled=favoriteBusy||count===0;
 for(const id of ['favoriteSelectAll','favoriteInvert'])if($(id))$(id).disabled=favoriteBusy||!favoriteVisible.length;
}
async function applyFavoriteBatch(action,expected,folder=''){
 if(favoriteBusy||!expected.length)return;
 const hidden=resourceHiddenCount(new Map(expected.map(row=>[row.url,row])),favoriteVisible,'url');
 if((action==='remove'||hidden>0)&&!confirm((action==='remove'?'移除':'移动')+'所选 '+expected.length+' 条收藏（筛选外 '+hidden+' 条）？不会删除来源网站、历史或已采集资源。'))return;
 favoriteBusy=true;updateFavoriteSelectionControls();
 try{
  await changeFavorites(rows=>favoriteBatchChange(rows,expected,action,folder));
  favoriteSelection.clear();renderFavorites();favoriteStatus(action==='move'?'已移动 '+expected.length+' 条收藏至 '+folder:'已移除 '+expected.length+' 条收藏');
 }catch(e){favoriteStatus('收藏操作未确认：'+e.message);}
 finally{favoriteBusy=false;updateFavoriteSelectionControls();}
}
async function loadFavorites(){
 if(!$('favoriteCards'))return;
 try{favoriteRows=favoriteData((await chrome.storage.local.get(FAVORITES_KEY))[FAVORITES_KEY]);renderFavorites();}
 catch(e){$('favoriteEmpty').textContent='收藏库读取失败，原记录未修改：'+e.message;$('favoriteEmpty').hidden=false;}
}
async function changeFavorites(mutator){
 await navigator.locks.request(FAVORITES_KEY,async()=>{
  const prior=favoriteData((await chrome.storage.local.get(FAVORITES_KEY))[FAVORITES_KEY]);
  const next=favoriteData(mutator(prior));await setAndVerify({[FAVORITES_KEY]:next});favoriteRows=next;
 });
 renderFavorites();renderAggregate();
}

function resourceImageDownloadCandidate(item){
 const sources=Array.isArray(item.sources)?item.sources:[item];
 // Aggregation retains only the first result's cover. Never attribute it to another source.
 for(let i=0;i<sources.length;i++){
  const s=sources[i];
  try{
   const page=new URL(s.url);
   if(ResourceBookmarkDispatch.safeTargetUrl(page.href)!==s.url)continue;
   const options=[...(i===0&&item.cover?[item.cover]:[]),...(item.type==='image'&&/\.(?:png|jpe?g|webp|gif|avif)$/i.test(page.pathname)?[s.url]:[])];
   for(const candidate of options){
    let u;try{u=new URL(candidate);}catch{continue;}
    if(u.href===candidate&&u.protocol==='https:'&&!u.username&&!u.password&&u.origin===page.origin&&ResourceBookmarkDispatch.safeTargetUrl(u.href)===u.href)return {url:u.href,site:String(s.site||'资源网站').slice(0,100),source:s.url};
   }
  }catch{}
 }
 return null;
}
async function submitResourceImageDownload(item,button,context){
 if(button.disabled)return;
 const candidate=resourceImageDownloadCandidate(item);
 if(!candidate)return;
 button.disabled=true;
 try{
  if(!await chrome.permissions.request({origins:[new URL(candidate.url).origin+'/*']}))throw Error('未授权读取来源图片');
  const permitted=()=>chrome.permissions.contains({origins:[new URL(candidate.url).origin+'/*']});
  if(!await resourceDownloadCurrent(button,context,permitted))throw Error('当前资源或授权已变化');
  // Validate the exact response as an image before submitting a frozen data URL.
  const blob=await ResourceVisual.fetchCover(candidate.url);
  await ResourceVisual.features(blob);
  const dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('图片读取失败'));reader.readAsDataURL(blob);});
  if(!await resourceDownloadCurrent(button,context,permitted))throw Error('当前资源或授权已变化，未提交下载');
  const ack=await chrome.runtime.sendMessage({type:'downloadImages',images:[{url:dataUrl,downloadUrl:dataUrl,sourceEngine:candidate.site,sourcePage:candidate.source,requestedQuality:'preview-only'}]});
  if(!button.isConnected||!await context())return;
  button.textContent=ack?.ok&&ack.queued?'已提交下载':ack?.skippedDuplicates?'重复下载已跳过':'下载未确认';
  if(!(ack?.ok&&ack.queued))throw Error(ack?.error||'浏览器未确认新下载，请检查下载记录');
 }catch(e){button.textContent='重试下载';status('下载未确认：'+e.message);}
 finally{button.disabled=false;}
}
// A publisher-declared image is NOT proof of the photographer's original.
// The saved dual-read digest is compared with the exact blob sent to the
// existing image downloader. Its normal conversion setting still applies.
function verifiedPublisherDownloadCandidate(source,quality){
 const e=source?.publisherImage,page=quality.publicHttpsUrl(source?.url),image=quality.publicHttpsUrl(e?.url);
 if(!e||!page||!image||page.href!==source.url||image.href!==e.url||e.sourcePage!==source.url||page.origin!==image.origin||page.port||page.search||page.hash||page.pathname==='/'||image.port||image.search||image.hash||e.state!=='publisher-declaration-byte-matched'||e.authorityVerified!==false||e.originalVerified!==false||e.reads!==2||!Number.isSafeInteger(e.width)||e.width<1||!Number.isSafeInteger(e.height)||e.height<1||!Number.isSafeInteger(e.width*e.height)||!/^[a-f0-9]{64}$/.test(e.sha256||''))return null;
 return e;
}
async function readVerifiedPublisherDownload(source,{quality,load,current,permitted}){
 const e=verifiedPublisherDownloadCandidate(source,quality);
 if(!e||await current()!==true||!await permitted())throw Error('来源图片记录或授权已变化');
 const fresh=await load(e.url,{digest:true,retainBlob:true});
 if(fresh?.finalUrl!==e.url||fresh.width!==e.width||fresh.height!==e.height||fresh.sha256!==e.sha256||!fresh.blob||!fresh.blob.size||fresh.blob.size!==fresh.byteLength||!/^image\/(?:jpeg|png|webp|gif|avif)$/.test(fresh.mimeType))throw Error('来源图片字节、尺寸或格式已变化，请重新核验');
 if(await current()!==true||!await permitted())throw Error('来源图片记录或授权已变化');
 return {blob:fresh.blob,evidence:e};
}
function appendPublisherDownload(actions,source,context){
 if(!verifiedPublisherDownloadCandidate(source,JingSouGalleryQuality))return;
 const e=source.publisherImage,button=elem('button','下载已核验来源图');button.type='button';
 button.title=e.width+' × '+e.height+'；下载前复核字节摘要；原图身份未确认；图片格式转换设置仍适用。';
 button.onclick=async()=>{
  if(button.disabled)return;button.disabled=true;
  const origins=[new URL(e.url).origin+'/*'],permitted=()=>chrome.permissions.contains({origins}),current=async()=>button.isConnected&&await context();
  try{
   if(!await chrome.permissions.request({origins}))throw Error('未授权读取来源图片');
   const {blob,evidence}=await readVerifiedPublisherDownload(source,{quality:JingSouGalleryQuality,load:JingSouHDBackground.descriptor,current,permitted});
   const dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('图片读取失败'));reader.readAsDataURL(blob);});
   if(!await current()||!await permitted())throw Error('资源或授权已变化，未提交');
   const ack=await chrome.runtime.sendMessage({type:'downloadImages',images:[{url:dataUrl,downloadUrl:dataUrl,sourceEngine:String(source.site||'资源网站').slice(0,100),sourcePage:source.url,width:evidence.width,height:evidence.height,requestedQuality:'publisher-byte-matched'}]});
   if(!ack?.ok||!ack.queued)throw Error(ack?.error||'未确认新下载，可能已重复提交');
   if(await current())button.textContent='已提交来源图下载';
   status('来源图片读取字节及尺寸与保存证据一致，已提交下载；原图身份未确认，保存格式以下载设置为准。');
  }catch(error){if(button.isConnected)button.textContent='重试来源图下载';status('来源图下载未确认：'+error.message);}
  finally{button.disabled=false;}
 };
 actions.append(button);
}
function resourceFileDownloadCandidates(item){
 const sources=Array.isArray(item.sources)?item.sources:[item],seen=new Set(),out=[];
 for(const source of sources){
  try{
   if(typeof source.url!=='string'||source.url.length>8192||ResourceBookmarkDispatch.safeTargetUrl(source.url)!==source.url)continue;
   const url=new URL(source.url),ext=/\.(pdf|pptx|mp4)$/i.exec(url.pathname)?.[1]?.toLowerCase();
   if(url.protocol!=='https:'||url.port||url.hash||!ext||seen.has(url.href))continue;
   seen.add(url.href);out.push({url:url.href,ext,site:String(source.site||'资源网站').slice(0,100)});
  }catch{}
 }
 return out;
}
function resourceFileDownloadCandidate(item){return resourceFileDownloadCandidates(item)[0]||null;}
async function resourceDownloadCurrent(button,context,permitted){
 if(!button.isConnected||await context()!==true||!button.isConnected)return false;
 if(!await permitted()||!button.isConnected||await context()!==true)return false;
 return button.isConnected;
}
async function submitResourcePdfDownload(item,button,context,selected=null){
 if(button.disabled)return;
 const candidate=selected?resourceFileDownloadCandidates(item).find(x=>x.url===selected.url&&x.ext===selected.ext):resourceFileDownloadCandidate(item);
 if(!candidate)return;const {url,ext}=candidate,label=ext.toUpperCase(),origins=[new URL(url).origin+'/*'];
 button.disabled=true;
 try{
  if(!await chrome.permissions.request({origins}))throw Error('未授权读取资源来源');
  if(!await resourceDownloadCurrent(button,context,()=>chrome.permissions.contains({origins})))throw Error('当前资源或授权已变化，未提交下载');
  const ack=await chrome.runtime.sendMessage({type:'downloadResourceFile',url});
  if(!ack?.ok||ack.queued!==1)throw Error(ack?.error||'浏览器未确认下载');
  if(button.isConnected&&await context())button.textContent=ack.auditConfirmed?'已提交'+label+'下载':'已提交，审计未确认';
  status('浏览器已接收'+label+'下载请求；MIME及有限容器证据已核对，不代表文件可正常打开。实际完成状态见下载记录。');
 }catch(e){if(button.isConnected&&await context())button.textContent='重试'+label+'下载';status(label+'下载未确认：'+e.message);}
 finally{button.disabled=false;}
}
function appendResourceFileDownloads(actions,item,context){
 const files=resourceFileDownloadCandidates(item);
 for(const file of files){
  const b=elem('button','下载'+file.ext.toUpperCase()+(files.length>1?' · '+file.site:''));b.type='button';
  b.title=file.url+'；仅直接HTTPS PDF/PPTX/MP4，8 MiB以内；有限容器和MIME核验，不通过图片转换';
  b.onclick=()=>submitResourcePdfDownload(item,b,context,file);
  actions.append(b);
 }
}
// A Google link is not a verified book, cover, author or downloadable file.
// Classify only the observable URL shape, with unknown pages kept generic.
function previewLinkKind(raw){
 try{const u=new URL(raw);if(!['http:','https:'].includes(u.protocol)||u.username||u.password)return '未核验链接';
  if(/\.(?:pdf|pptx?|png|jpe?g|webp|gif|mp4|webm)$/i.test(u.pathname))return '文件格式链接（未核验内容）';
  if(/\/(?:search|results)(?:\/|$)/i.test(u.pathname)||['q','query','keyword','search','s'].some(k=>u.searchParams.has(k)))return '搜索入口链接';
  if(u.pathname==='/'&&!u.search)return '网站入口链接';
  return '网页链接（未核验详情）';
 }catch{return '未核验链接';}
}
function previewDetailCandidate(run,source,site,rule,URLClass=URL){
 if(!run?.plan||!source||!site||site.disabled||site.id!==source.siteId||!Number.isInteger(rule?.publisherImageLimit)||rule.publisherImageLimit<1||rule.publisherImageLimit>3)return null;
 const target=run.targets.find(t=>t.id===source.siteId&&t.searchMode==='google-site'&&t.state==='preview'),original=run.plan.targets.find(t=>t.id===source.siteId&&t.searchMode==='google-site'),batch=run.batches.get(source.siteId);
 if(!target||!original||!batch||batch.siteId!==site.id||!Array.isArray(batch.items))return null;
 try{const u=new URLClass(source.url),origin=new URLClass(site.url).origin;if(u.protocol!=='https:'||u.href!==source.url||u.origin!==origin||original.sourceOrigin!==origin||target.learningOrigin!==origin||u.username||u.password||u.port||u.search||u.hash||u.pathname==='/'||previewLinkKind(u.href)!=='网页链接（未核验详情）')return null;}catch{return null;}
 const matches=batch.items.filter(x=>x.url===source.url&&x.title===source.title);
 if(matches.length!==1||matches[0].publisherImage||batch.items.filter(x=>x.publisherImage).length>=rule.publisherImageLimit)return null;
 return {batch,item:matches[0],target,original};
}
async function verifyPreviewDetail(run,source,button){
 if(busy||!loaded||aggregateRun!==run||run.dispatching||run.collecting||pendingTask!==null)return status('当前任务未结束或待恢复，请稍后再核验');
 const site=ResourceHub.flatten(tree).find(n=>n.id===source.siteId&&!n.disabled),rule=collectRules[source.siteId],template=rules[source.siteId],candidate=previewDetailCandidate(run,source,site,rule);
 if(!candidate||!template)return status('该链接没有适用的详情来源图规则或已达到核验额度，请先学习／补采规则');
 busy=true;button.disabled=true;
 try{
  await assertBase();
  const pack=await ResourceAdaptive.formalWorkflowExport(chrome.storage.local,site,template,rule);
  if(!pack||pack.rule?.publisherImageLimit!==rule.publisherImageLimit)throw Error('当前规则没有已部署并核验的来源图能力');
  const origins=[candidate.original.sourceOrigin+'/*'];
  if(!await chrome.permissions.request({origins}))throw Error('未授权详情读取');
  const current=async()=>{if(aggregateRun!==run||!button.isConnected||pendingTask!==null||!loaded||run.dispatching||run.collecting)return false;await assertBase();const live=ResourceHub.flatten(tree).find(n=>n.id===site.id&&!n.disabled),next=previewDetailCandidate(run,source,live,collectRules[site.id]);if(!next||next.batch!==candidate.batch||next.item!==candidate.item||rules[site.id]!==template||!same(rule,collectRules[site.id])||!await chrome.permissions.contains({origins}))return false;return same(pack,await ResourceAdaptive.formalWorkflowExport(chrome.storage.local,live,template,collectRules[site.id]));};
  const {record,recheck}=await JingSouNetworkAdmission.run(chrome.storage.local,navigator.locks,'resource:publisher-image',()=>readPublisherImage(source.url,current),{current,wait:false});
  const evidence=ResourceCatalog.publisherImage(record,source.url);if(!evidence||!await current())throw Error('来源图片证据或原任务已变化');
  await recheck();if(!await current())throw Error('核验后任务或规则已变化');
  run.batches.set(site.id,{...candidate.batch,items:candidate.batch.items.map(item=>item===candidate.item?{...item,publisherImage:evidence}:item)});
  run.message='定向详情来源图已二次核验；仅更新本次预览，可收藏证据，不改写原历史、不认定原图。';renderAggregate();
 }catch(e){status('二次核验未保存：'+String(e.message||e).slice(0,160));}finally{busy=false;if(button.isConnected)button.disabled=false;}
}

function makeResourceCard(item,{favorite=false,previewOnly=false,previewSourceCount=0}={}){
 const d=elem('article');d.className='aggregate-card';const source=item.sources?.[0]||item;
 const cover=elem('div');cover.className='aggregate-cover';cover.textContent=({image:'图片',book:'书籍',paper:'文章',film:'视频',ppt:'PPT'}[item.type]||'资源链接');
 if(item.cover){
  const load=elem('button','加载封面');load.type='button';
  load.onclick=async()=>{load.disabled=true;let url=null;try{
   if(!ResourceVisual.candidates([favorite?{...item,sources:[{url:item.url}]}:item]).length||!await chrome.permissions.request({origins:[new URL(item.cover).origin+'/*']}))throw Error('封面未获授权或不满足同源规则');
   const blob=await ResourceVisual.fetchCover(item.cover);if(!cover.isConnected)return;
   const image=elem('img');url=URL.createObjectURL(blob);image.alt=item.title;image.referrerPolicy='no-referrer';image.onload=()=>URL.revokeObjectURL(url);image.onerror=()=>{URL.revokeObjectURL(url);image.remove();load.disabled=false;cover.append(load);};image.src=url;cover.replaceChildren(image);
  }catch(e){if(url)URL.revokeObjectURL(url);load.disabled=false;status('封面未加载：'+e.message);}};cover.append(load);
 }
 if(previewOnly)cover.textContent='Google 定向链接';
 const title=elem('strong',item.title),meta=elem('p',(previewOnly?'定向预览 · '+previewLinkKind(source.url)+' · ':'')+source.site+(item.sources?.length>1?' · '+item.sources.length+' 个来源':'')+(!previewOnly&&previewSourceCount?'（含 '+previewSourceCount+' 个定向预览）':'')+(favorite?' · '+item.folder+' · '+new Date(item.savedAt).toLocaleDateString():''));meta.className='aggregate-meta';
 const actions=elem('div');actions.className='aggregate-actions';
 const link=elem('a',previewOnly?'打开预览链接':'打开来源');link.href=source.url;link.target='_blank';link.rel='noopener noreferrer';actions.append(link);
 const savedFavorite=favoriteRows.find(x=>x.url===source.url);
 const refreshEvidence=!!savedFavorite&&!!source.publisherImage&&!same(savedFavorite.publisherImage,source.publisherImage);
 const save=elem('button',favorite?'移动分类':refreshEvidence?'更新收藏来源图证据':savedFavorite?'已收藏':'收藏');save.type='button';
 save.onclick=async()=>{try{
  if(favorite){const folder=prompt('移动到分类',item.folder);if(folder===null||!folder.trim())return;await applyFavoriteBatch('move',[item],folder.trim());}
  else await changeFavorites(rows=>saveFavoriteResource(rows,item,source));
 }catch(e){status('收藏未确认：'+e.message);}};
 actions.append(save);
 const task=aggregateRun,record=favorite?item:null;
 if(previewOnly){const target=task?.targets.find(t=>t.id===source.siteId&&t.searchMode==='google-site');if(target?.learningOrigin){const learn=elem('button','学习／补采规则');learn.type='button';learn.title='未获得本链接的独立详情采集规则；先学习核验，不自动提交';learn.onclick=async()=>{try{await openSiteLearning({id:target.id,origin:target.learningOrigin},()=>aggregateRun===task&&learn.isConnected);}catch(e){status('学习台未打开：'+e.message);}};actions.append(learn);const site=ResourceHub.flatten(tree).find(n=>n.id===source.siteId&&!n.disabled);if(previewDetailCandidate(task,source,site,collectRules[source.siteId])){const detail=elem('button','二次核验来源图');detail.type='button';detail.title='仅使用当前已部署的来源图规则；核验公开同源详情，不更改历史';detail.onclick=()=>verifyPreviewDetail(task,source,detail);actions.append(detail);}}}
 const current=()=>favorite?favoriteRecordCurrent(record,async()=>(await chrome.storage.local.get(FAVORITES_KEY))[FAVORITES_KEY]):aggregateRun===task;
 if(resourceImageDownloadCandidate(item)){
  const download=elem('button','下载图片（非原图）');download.type='button';
  download.onclick=()=>submitResourceImageDownload(item,download,current);
  actions.append(download);
 }
 for(const s of favorite?[item]:item.sources||[])appendPublisherDownload(actions,s,current);
 appendResourceFileDownloads(actions,item,current);
 if(favorite){
  const del=elem('button','移除');del.type='button';del.onclick=()=>applyFavoriteBatch('remove',[item]);actions.append(del);
  const label=elem('label'),check=elem('input');label.className='favorite-pick';check.type='checkbox';check.checked=favoriteSelection.has(item.url);check.setAttribute('aria-label','选择收藏 '+item.title);
  bindResourceCheck(check,(checked,shift)=>{if(shift){resourceRecordRange('favorite',favoriteSelection,favoriteVisible,'url',item.url,true);renderFavorites();}else{resourceSelectionAnchors.set('favorite',item.url);checked?favoriteSelection.set(item.url,item):favoriteSelection.delete(item.url);updateFavoriteSelectionControls();}});
  label.append(check,document.createTextNode('选择'));d.append(label);
 }
 d.append(cover,title,meta,actions);return d;
}
function renderFavorites(){
 const list=$('favoriteCards'),select=$('favoriteFolder');if(!list||!select)return;
 const prior=select.value,folders=[...new Set(['未分类',...favoriteRows.map(x=>x.folder)])].sort();
 select.replaceChildren(elem('option','全部收藏'));select.firstChild.value='__all__';
 for(const folder of folders){const o=elem('option',folder);o.value=folder;select.append(o);}select.value=folders.includes(prior)?prior:'__all__';
 const nav=$('favoriteFolderList');if(nav){
  nav.replaceChildren(...['__all__',...folders].map(folder=>{
   const b=elem('button',(folder==='__all__'?'全部收藏':folder)+' ('+favoriteRows.filter(x=>folder==='__all__'||x.folder===folder).length+')');b.type='button';b.setAttribute('aria-pressed',String(folder===select.value));b.onclick=()=>{select.value=folder;renderFavorites();};return b;
  }));
 }
 const q=String($('favoriteSearch')?.value||'').normalize('NFKC').trim().toLowerCase();
 const rows=favoriteRows.filter(x=>(select.value==='__all__'||x.folder===select.value)&&favoriteTypeMatches(x,favoriteType)&&(!q||[x.title,x.site,x.folder].some(v=>v.normalize('NFKC').toLowerCase().includes(q)))).sort((a,b)=>b.savedAt-a.savedAt||a.url.localeCompare(b.url));
 favoriteVisible=rows;
 reconcileResourceSelection(favoriteSelection,favoriteRows,'url');
 if($('favoriteTypes'))for(const button of $('favoriteTypes').querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.type===favoriteType));
 list.dataset.layout=$('favoriteLayout')?.value||'cards';
 list.replaceChildren(...rows.map(x=>makeResourceCard(x,{favorite:true})));$('favoriteEmpty').hidden=rows.length>0;
 $('favoriteEmpty').textContent=favoriteRows.length?'当前筛选无收藏，请调整分类或类型。':'暂无收藏。请在聚合结果卡片上点击收藏。';
 if($('favoriteCount'))$('favoriteCount').textContent=rows.length+' 条 / 共 '+favoriteRows.length+' 条';
 updateFavoriteSelectionControls();
}

function siteRuleProjection(sites,searchRules,collectionRules){
 return sites.filter(site=>!site.disabled).map(site=>{
  const search=!!searchRules[site.id],r=collectionRules[site.id],collection=!!r;
  return {id:site.id,title:site.title||site.url,url:site.url,host:new URL(site.url).hostname,path:(site.path||[]).join(' / '),state:search&&collection?'both':search?'search':collection?'collection':'unconfigured',search,collection,pagination:!!r?.pagination,scroll:!!r?.scrollPlan,cover:!!r?.cover,publisherImageLimit:Number.isInteger(r?.publisherImageLimit)&&r.publisherImageLimit>=1&&r.publisherImageLimit<=3?r.publisherImageLimit:0};
 });
}
// Read-only evidence detail; the actual deployment validator is reused.
async function siteRuleEvidence(site,template,rule,storage,adaptive){
 const saved=(await storage.get(adaptive.JOURNAL_KEY))[adaptive.JOURNAL_KEY];
 const journal=adaptive.journal(saved),origin=new URL(site.url).origin;
 const revisions=journal.entries.filter(e=>e.id===site.id&&e.site===origin&&e.template===template),latest=revisions.at(-1);
 const history=await adaptive.workflowHistory(storage,origin);
 const keyword=history.heads.keyword,image=history.heads.image;
 let formal='无正式表单部署证据';
 try{
  const pack=await adaptive.formalWorkflowExport(storage,site,template,rule);
  if(pack)formal='当前正式表单规则与来源修订一致（仅本地核验）';
 }catch(e){formal='正式规则待重新核验：'+String(e.message||e).slice(0,180);}
 let rollback=false;
 if(latest?.previousRule&&latest.action!=='reverify'&&rule){
  try{adaptive.rollbackPack(saved,latest.rev,[site],{[site.id]:template},{[site.id]:rule});rollback=true;}catch{}
 }
 return {revision:latest?.rev||null,revisionCount:revisions.length,keywordRevision:keyword?.rev||null,imageRevision:image?.rev||null,formal,rollback};
}
function resourceLearningOrigin(raw){
 try{const u=new URL(raw);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.origin:null;}catch{return null;}
}
async function openSiteLearning(expected,isCurrent){
 if(busy||!loaded||!isCurrent()||!expected.origin)throw Error('当前网站或任务已变化，请刷新');
 await assertBase();
 const site=ResourceHub.flatten(tree).find(x=>x.id===expected.id&&!x.disabled);
 if(!isCurrent()||busy||!loaded||!site||resourceLearningOrigin(site.url)!==expected.origin||(expected.url!==undefined&&site.url!==expected.url))throw Error('当前网站或任务已变化，请刷新');
 await chrome.tabs.create({url:chrome.runtime.getURL('resource/learner.html')+'?resourceSiteOrigin='+encodeURIComponent(expected.origin)});
}
let siteRulePage=0;
function siteRulePageWindow(total,page,size=200){const pages=Math.max(1,Math.ceil(total/size)),index=Math.max(0,Math.min(page,pages-1));return {pages,index,start:index*size,end:Math.min(total,(index+1)*size)};}
function renderSiteRuleList(){
 const root=$('siteRuleList');if(!root)return;root.replaceChildren();
 try{
  const q=String($('siteRuleQuery')?.value||'').normalize('NFKC').trim().toLowerCase(),state=$('siteRuleState')?.value||'all';
  const all=siteRuleProjection(ResourceHub.flatten(tree),rules,collectRules),rows=all.filter(r=>(state==='all'||r.state===state)&&(!q||[r.title,r.host,r.path].some(x=>x.toLowerCase().includes(q))));
  const table=elem('table'),head=elem('tr');table.setAttribute('aria-label','网站规则配置状态（不是实站验收）');for(const label of ['网站','搜索模板','采集规则','分页/滚动','封面（非原图）','来源图核验配置','操作']){const th=elem('th',label);th.scope='col';head.append(th);}table.append(head);
  const pageWindow=siteRulePageWindow(rows.length,siteRulePage);siteRulePage=pageWindow.index;
  const visibleIds=rows.map(r=>r.id),visibleSet=new Set(visibleIds);
  for(const [id,mode] of [['siteRuleSelectVisible','all'],['siteRuleInvertVisible','invert'],['siteRuleClearVisible','clear']])if($(id)){$(id).disabled=busy||!loaded||!rows.length;$(id).onclick=()=>{if(busy||!loaded)return;for(const key of visibleIds){if(mode==='all')selected.add(key);else if(mode==='clear')selected.delete(key);else selected.has(key)?selected.delete(key):selected.add(key);}resourceSelectionAnchors.delete('site-rule');render();};}
  if($('siteRuleSelectionCount'))$('siteRuleSelectionCount').textContent='已选 '+selected.size+' 站（筛选外 '+[...selected].filter(id=>!visibleSet.has(id)).length+'）';
  for(const row of rows.slice(pageWindow.start,pageWindow.end)){
   const tr=elem('tr'),site=elem('td');const title=elem('strong',row.title);title.title=row.title+'\n'+row.url;const domain=elem('small',row.host);domain.title=row.url;const pick=elem('label'),check=elem('input');check.type='checkbox';check.checked=selected.has(row.id);check.disabled=busy||!loaded;check.setAttribute('aria-label','选择网站 '+row.title);bindResourceCheck(check,(checked,shift)=>{if(busy||!loaded){check.checked=selected.has(row.id);return;}if(shift)selected=resourceRange('site-rule',selected,visibleIds,row.id,true);else{resourceSelectionAnchors.set('site-rule',row.id);checked?selected.add(row.id):selected.delete(row.id);}render();});pick.append(check,title);site.append(pick,domain);tr.append(site,elem('td',row.search?'已配置':'未配置'),elem('td',row.collection?'已配置':'未配置'),elem('td',row.pagination?'数字分页':row.scroll?'滚动':'未配置'),elem('td',row.cover?'选择器已配置':'未配置'),elem('td',row.publisherImageLimit?'配置 '+row.publisherImageLimit+' 张／待执行核验（非原图认证）':'未配置；原图身份未确认'));
   const action=elem('td'),edit=elem('button','编辑搜索'),collect=elem('button','编辑采集');edit.type=collect.type='button';
   const selectSite=()=>{if(busy||!loaded)return false;if(!selected.has(row.id))selected.add(row.id);const leaves=ResourceHub.flatten(tree);if(leaves.length>1000){const i=leaves.filter(x=>selected.has(x.id)&&!x.disabled).findIndex(x=>x.id===row.id);bookmarkEditorPage=Math.max(0,Math.floor(i/20));}render();return true;};
   edit.onclick=()=>{if(!selectSite())return;const d=[...$('rules').querySelectorAll('details')].find(x=>x.dataset.siteId===row.id);if(d){d.open=true;d.scrollIntoView({block:'nearest'});}};
   collect.onclick=()=>{if(!selectSite())return;document.querySelector('[data-workspace-tab="advanced"]')?.click();const d=[...$('collectRules').querySelectorAll('details')].find(x=>x.dataset.siteId===row.id);if(d){d.open=true;d.scrollIntoView({block:'nearest'});}};
   const inspect=elem('button','能力与修订'),tools=elem('button','试运行／回退工具');inspect.type=tools.type='button';
   const evidence=elem('p');evidence.className='site-rule-evidence';evidence.hidden=true;
   inspect.onclick=async()=>{
    if(busy||!loaded||!inspect.isConnected)return;
    inspect.disabled=true;evidence.hidden=false;evidence.textContent='正在读取本地规则证据…';
    try{
     await assertBase();
     const site=ResourceHub.flatten(tree).find(x=>x.id===row.id&&!x.disabled),template=rules[row.id],rule=collectRules[row.id];
     if(!site)throw Error('网站已变化');
     const info=await siteRuleEvidence(site,template,rule,chrome.storage.local,ResourceAdaptive);
     await assertBase();if(!inspect.isConnected)return;
     if(!same(site,ResourceHub.flatten(tree).find(x=>x.id===row.id))||template!==rules[row.id]||!same(rule,collectRules[row.id]))throw Error('网站规则已变化，请刷新');
     evidence.textContent=['部署修订：'+(info.revision?'R'+info.revision+'（共'+info.revisionCount+'条）':'无匹配修订证据'),'关键词行为链：'+(info.keywordRevision?'r'+info.keywordRevision:'未保存'),'图片行为链：'+(info.imageRevision?'r'+info.imageRevision:'未保存'),info.formal,info.rollback?'可导出回退核验包；不直接覆盖':'未确认可回退修订'].join('\n');
    }catch(e){if(inspect.isConnected)evidence.textContent='证据未确认：'+e.message;}
    finally{inspect.disabled=false;}
   };
   tools.onclick=()=>{
    if(busy||!loaded||!tools.isConnected)return;
    if(!ResourceHub.flatten(tree).some(x=>x.id===row.id&&!x.disabled))return status('网站已变化，请刷新');
    // Explicit navigation to existing tools; no trial, deploy or rollback is run.
    selected=new Set([row.id]);bookmarkEditorPage=0;render();
    document.querySelector('[data-workspace-tab="advanced"]')?.click();
    const panel=$('trialSavedWorkflow')?.closest('details');if(panel){panel.open=true;panel.scrollIntoView({block:'nearest'});}
    status('已选 '+row.title+'；可查看修订、试运行或导出回退核验包，尚未访问网站或部署规则。');
   };
   const learn=elem('button','学习本站');learn.type='button';learn.onclick=async()=>{try{await openSiteLearning({id:row.id,url:row.url,origin:resourceLearningOrigin(row.url)},()=>learn.isConnected);}catch(e){$('siteRuleStatus').textContent='学习台未打开：'+e.message;}};
   const buttons=elem('details');buttons.className='site-rule-menu';const menu=elem('summary','操作');menu.title='展开本站操作';const controls=elem('div');controls.className='site-rule-actions';controls.append(edit,collect,inspect,tools,learn);buttons.append(menu,controls,evidence);action.append(buttons);tr.append(action);table.append(tr);
  }
  root.append(table);if(pageWindow.pages>1){const nav=elem('div');nav.className='site-rule-pages';const prev=elem('button','上一页'),next=elem('button','下一页');prev.type=next.type='button';prev.disabled=pageWindow.index===0;next.disabled=pageWindow.index+1>=pageWindow.pages;prev.onclick=()=>{siteRulePage--;renderSiteRuleList();};next.onclick=()=>{siteRulePage++;renderSiteRuleList();};nav.append(prev,elem('span','第 '+(pageWindow.index+1)+' / '+pageWindow.pages+' 页'),next);root.append(nav);}$('siteRuleStatus').textContent=rows.length+' / '+all.length+' 站'+(rows.length?'（显示 '+(pageWindow.start+1)+'–'+pageWindow.end+'）':'')+'。配置状态不代表真实站点或正式部署通过；修订与双样本核验沿用原规则工具。';
 }catch(e){$('siteRuleStatus').textContent='规则索引不可读取：'+e.message;}
}
// Diagnostic actions must belong to the visible live task. Historical views and
// unrelated pending checkpoints are never allowed to trigger background recovery.
function diagnosticRecoveryAction(run,pending,saved,context){
 if(!run||typeof run.taskId!=='string'||!run.taskId||run.taskId.startsWith('archive:')||run.taskId.startsWith('preview-history:'))return null;
 if(pending!==null&&pending!==undefined)return pending.searchTaskId===run.taskId&&pending.query===run.query?'resumeTask':null;
 if(saved?.searchTaskId===run.taskId&&saved.query===run.query&&Array.isArray(saved.errors)&&context?.searchTaskId===run.taskId&&context.query===run.query&&context.samples&&(saved.errors.length||Array.isArray(saved.plan)&&context.targets?.some(t=>context.samples[t.id]&&!saved.plan.some(p=>p.id===t.id))))return 'retryFailed';
 if(saved?.searchTaskId!==run.taskId&&run.historyStarted===true&&run.historyUpdated===true&&context?.searchTaskId===run.taskId&&context.query===run.query&&context.samples&&run.targets?.some(t=>t.collectionFailed===true&&context.samples[t.id]))return 'collect';
 return null;
}
function diagnosticRecoveryAvailability(action,{busy,starting,loaded,control}){
 if(busy||starting)return {enabled:false,reason:'当前正在执行任务，请等待操作结束'};
 if(!loaded)return {enabled:false,reason:'资源库尚未完成初始化，请先刷新'};
 if(!action)return {enabled:false,reason:'当前任务没有可安全恢复的原采集链路；其他任务请从独立恢复入口处理'};
 if(!control||control.disabled)return {enabled:false,reason:'原采集恢复入口当前不可用，请检查原任务状态'};
 return {enabled:true,reason:'仅恢复当前任务的采集链路'};
}
function currentDiagnosticRecovery(){
 const action=diagnosticRecoveryAction(aggregateRun,pendingTask,collection,activeBookmarkSearch);
 return {...diagnosticRecoveryAvailability(action,{busy,starting:aggregateStarting,loaded,control:action?$(action):null}),action};
}
function syncDiagnosticRecovery(){
 const hint=$('diagnosticRecoveryHint'),state=currentDiagnosticRecovery();if($('retryFailed'))$('retryFailed').textContent='重试原失败站点／补采已核验站点';
 for(const id of ['diagnosticRecover','aggregateRecover']){const button=$(id);if(button){button.disabled=!state.enabled;button.title=state.reason;}}if(hint)hint.textContent=state.reason;
}
// Record only observed transitions from the current in-memory aggregate. No
// synthetic history, URL/query/body, or raw exception text in the export.
const DIAGNOSTIC_STATES=['waiting','searching','preview','verified','saved','failed','opened','stale','empty','cancelled','timeout'];
function appendDiagnosticTransition(target,state,count,at){
 if(!DIAGNOSTIC_STATES.includes(state)||!Number.isSafeInteger(count)||count<0||!Number.isSafeInteger(at)||at<0)return;
 const trace=Array.isArray(target.diagnosticTrace)?target.diagnosticTrace:[];
 const last=trace.at(-1);if(last?.state===state&&last.count===count)return;
 const next=[...trace,{state,count,at}];target.diagnosticTraceDropped=(target.diagnosticTraceDropped||0)+Math.max(0,next.length-24);target.diagnosticTrace=next.slice(-24);
}
function diagnosticSnapshot(run,version,at){
 if(!run||typeof run.taskId!=='string'||!run.taskId||run.taskId.length>256||!Array.isArray(run.targets)||run.targets.length>200)throw Error('没有可导出的当前任务或任务身份无效');
 const historical=run.taskId.startsWith('archive:')||run.taskId.startsWith('preview-history:');
 const targets=run.targets.map(t=>{
  if(typeof t.id!=='string'||!t.id||t.id.length>256||!DIAGNOSTIC_STATES.includes(t.state)||!Number.isSafeInteger(t.count)||t.count<0)throw Error('任务站点状态无效');
  const trace=historical?[]:(t.diagnosticTrace||[]).map(e=>({state:e.state,count:e.count,at:e.at}));
  if(trace.length>24||trace.some(e=>!DIAGNOSTIC_STATES.includes(e.state)||!Number.isSafeInteger(e.count)||e.count<0||!Number.isSafeInteger(e.at)||e.at<0))throw Error('阶段证据无效');
  return {siteId:t.id,searchMode:['native','google-site'].includes(t.searchMode)?t.searchMode:'unknown',state:t.state,count:t.count,hasDiagnosticMessage:!!t.message,...(!historical&&t.collectionFailed===true?{collectionFailed:true}:{}),transitions:trace,droppedTransitions:historical?0:(t.diagnosticTraceDropped||0)};
 });
 return {format:'jingsou-resource-task-diagnostic',version:1,productVersion:version,capturedAt:new Date(at).toISOString(),taskId:run.taskId,scope:historical?'historical-readonly':'current-session',traceComplete:false,targets};
}
function renderDiagnosticDashboard(){
 const root=$('diagnosticTasks'),summary=$('diagnosticSummary');if(!root||!summary)return;
 const targets=aggregateRun?.targets||[];
 const running=targets.filter(t=>['waiting','searching'].includes(t.state)).length;
 const complete=targets.filter(t=>['saved','verified','preview','empty'].includes(t.state)&&!t.collectionFailed).length;
 const abnormal=targets.length-running-complete;
 summary.replaceChildren(...[['等待/运行中',running],['已结束（含无结果）',complete],['失败/超时/仅打开/停止',abnormal]].map(([label,count])=>{const d=elem('div');d.append(elem('small',label),elem('strong',String(count)));return d;}));
 root.replaceChildren();
 for(const t of targets){
  const row=elem('article');row.className='diagnostic-task';row.dataset.state=t.state;
  const label=({waiting:'排队',searching:'搜索中',preview:'定向链接预览',empty:'无结果（已结束）',verified:'原生样本已核验（未确认保存）',saved:'正式采集已保存',failed:'失败',timeout:'结果等待超时',opened:'仅打开、未确认采集',stale:'任务已变化',cancelled:'已停止派发'})[t.state]||'未知状态';
  row.append(elem('strong',t.title),elem('p',label+' · '+t.count+' 条'),elem('p',t.message||'无附加诊断'));if(t.diagnosticTrace?.length){const detail=elem('details');detail.append(elem('summary','本次已记录阶段（'+t.diagnosticTrace.length+'）'));for(const e of t.diagnosticTrace)detail.append(elem('p',new Date(e.at).toLocaleTimeString()+' · '+e.state+' · '+e.count+' 条'));if(t.diagnosticTraceDropped)detail.append(elem('p','更早阶段 '+t.diagnosticTraceDropped+' 条已超出本次保留上限'));row.append(detail);}
  if(t.learningOrigin&&['failed','opened','stale','timeout'].includes(t.state)&&!aggregateRun.taskId.startsWith('archive:')&&!aggregateRun.taskId.startsWith('preview-history:')){const run=aggregateRun,learn=elem('button','学习此站');learn.type='button';learn.onclick=async()=>{try{await openSiteLearning({id:t.id,origin:t.learningOrigin},()=>learn.isConnected&&aggregateRun===run&&run.targets.includes(t)&&['failed','opened','stale','timeout'].includes(t.state));}catch(e){$('diagnosticStatus').textContent='学习台未打开：'+e.message;}};row.append(learn);}
  root.append(row);
 }
 if(!targets.length)root.append(elem('p','暂无本次资源任务。下方规则健康观察记录可回看实际采集诊断。'));
 $('diagnosticStatus').textContent=aggregateRun?((aggregateRun.taskId.startsWith('archive:')||aggregateRun.taskId.startsWith('preview-history:'))?'历史只读快照 ':'当前任务 ')+aggregateRun.taskId+'；仅显示已记录的真实阶段，不推测百分比。':'尚未发起资源任务。';
 syncDiagnosticRecovery();if($('diagnosticExport'))$('diagnosticExport').disabled=!aggregateRun;
}
if($('siteRuleQuery'))$('siteRuleQuery').oninput=()=>{siteRulePage=0;renderSiteRuleList();};
if($('siteRuleState'))$('siteRuleState').onchange=()=>{siteRulePage=0;renderSiteRuleList();};
if($('siteRuleRefresh'))$('siteRuleRefresh').onclick=renderSiteRuleList;
document.querySelector('[data-workspace-tab="sites"]')?.addEventListener('click',renderSiteRuleList);
if($('diagnosticRefresh'))$('diagnosticRefresh').onclick=()=>{renderDiagnosticDashboard();void renderHealth();};
for(const id of ['diagnosticRecover','aggregateRecover'])if($(id))$(id).onclick=()=>{const state=currentDiagnosticRecovery();syncDiagnosticRecovery();if(!state.enabled)return status('未恢复：'+state.reason);$(state.action).click();};
if($('diagnosticLearner'))$('diagnosticLearner').onclick=()=>$('openRecoveryLearner')?.click();
if($('diagnosticExport'))$('diagnosticExport').onclick=()=>{const out=$('diagnosticExportStatus');try{
 const envelope=diagnosticSnapshot(aggregateRun,chrome.runtime.getManifest().version,Date.now());
 const blob=new Blob([JSON.stringify(envelope,null,2)],{type:'application/json'});if(blob.size>1024*1024)throw Error('诊断快照超过1 MiB');
 const href=URL.createObjectURL(blob),a=elem('a');try{a.href=href;a.download=JingSouExportNames.filename('资源任务诊断',chrome.runtime.getManifest().version);a.click();}finally{setTimeout(()=>URL.revokeObjectURL(href),30000);}
 out.textContent='已请求保存当前任务只读诊断快照，请检查下载文件；不含关键词、网址、图片或错误原文，不代表完整失败链。';
 }catch(e){out.textContent='未导出：'+e.message;}};
document.querySelector('[data-workspace-tab="advanced"]')?.addEventListener('click',()=>{renderDiagnosticDashboard();void renderHealth();});
// Only the original live task's owned tab and exact result document are
// eligible. No URL guessing, new group, unrelated tab, or repeat POST.
function aggregateTargetRetryReason(run,target,{busy=false,starting=false,pending=null,loaded=true}={}){
 if(!run?.plan||!target||!run.targets.includes(target)||!run.plan.targets.some(t=>t.id===target.id))return '不是当前搜索任务';
 if(busy||starting||run.dispatching||run.collecting||!loaded)return '当前任务尚未结束';
 if(pending!==null)return '请先处理原采集恢复记录';
 if(run.historyStarted&&!run.historyUpdated)return '原任务历史回执未确认';
 if(!['failed','opened','empty','stale','cancelled','timeout'].includes(target.state))return '已有可核验结果，无需异常重搜';
 const binding=run.bindings?.get(target.id);
 if(!binding?.documentId||!Number.isInteger(binding.tabId)||binding.searchMode!==target.searchMode)return '原任务无可核验文档，禁止盲目重提';
 return '';
}
async function reloadAggregateGoogle(run,binding,row,site,check,{wait=ms=>new Promise(r=>setTimeout(r,ms))}={}){
 const current=async()=>{check();await assertBase();if(!await chrome.permissions.contains({origins:['https://www.google.com/*']}))throw Error('Google读取权限已变化');check();return true;};
 const old=await ResourceCollector.executeBound(chrome,binding.tabId,binding.url,()=>location.href,[],{documentId:binding.documentId,beforeAction:current});
 if(old.documentId!==binding.documentId||old.result!==binding.url||!aggregateSiteRoute(binding.url,row.url))throw Error('原定向文档已变化');
 await current();
 const result=await chrome.scripting.executeScript({target:{tabId:binding.tabId,documentIds:[binding.documentId]},args:[binding.url,row.url],func:(expected,next)=>{
  if(location.href!==expected||window!==window.top||document.prerendering||document.querySelector('input[type=password],iframe[src*=captcha i],[id*=captcha i]')||/unusual traffic|verify you are human|人机验证|验证码/i.test((document.body?.innerText||'').slice(0,12000)))return false;
  location.assign(next);return true;
 }});
 if(!Array.isArray(result)||result.length!==1||result[0].frameId!==0||result[0].documentId!==binding.documentId||result[0].result!==true)throw Error('定向重搜交接未确认，不自动重复提交');
 for(let i=0;i<60;i++){
  await current();const tab=await chrome.tabs.get(binding.tabId);
  if(tab.id!==binding.tabId||tab.pendingUrl&&!aggregateSiteRoute(tab.pendingUrl,row.url)||tab.url&&!aggregateSiteRoute(tab.url,row.url))throw Error('定向重搜目标已变化');
  if(tab.status==='complete'&&!tab.pendingUrl){
   const fresh=await ResourceCollector.executeBound(chrome,binding.tabId,tab.url,()=>location.href,[],{beforeAction:current});
   if(fresh.documentId!==binding.documentId&&fresh.result===tab.url){
    run.bindings.set(row.id,{tabId:binding.tabId,documentId:fresh.documentId,url:tab.url,searchMode:'google-site'});
    return readGoogleSitePreview(binding.tabId,row,site,check,{wait,expectedDocumentId:fresh.documentId});
   }
  }
  await wait(250);
 }
 throw Error('定向重搜结果未就绪');
}
function aggregateRetryHistoryRecord(run,stored,URLClass=URL){
 const plan=run.plan,taskId=run.taskId;
 if(!plan||plan.searchTaskId!==taskId||plan.query!==run.query||!Array.isArray(plan.targets)||!Array.isArray(stored?.searchHistory)||stored.historyEnabled===false)throw Error('原任务历史已变化');
 const matches=stored.searchHistory.filter(x=>x?.id===taskId||x?.taskId===taskId||x?.searchTaskId===taskId);
 const record=matches[0],targets=record?.bookmarkTargets;
 if(matches.length!==1||record.bookmarkSearch!==true||record.id!==taskId||record.taskId!==taskId||record.searchTaskId!==taskId||record.value!==run.query||!['completed','partial','opened','cancelled','failed'].includes(record.status)||!Array.isArray(targets)||targets.length!==plan.targets.length)throw Error('原任务历史已变化');
 const byId=new Map(targets.map(t=>[t?.bookmarkId,t]));
 if(byId.size!==targets.length||plan.targets.some(p=>{const t=byId.get(p.id);return !t||t.targetRunId!==p.targetRunId||t.searchMode!==p.searchMode||t.sourceOrigin!==p.sourceOrigin||t.host!==new URLClass(p.url).hostname.toLowerCase().replace(/\.+$/,'');}))throw Error('原任务站点身份已变化');
 return record;
}
function aggregateRetryHandoffAllowed(run,original,before,after,equal=same){
 try{
  const context=after.resourceBookmarkSearchContext;
  if(!context||context.historyDisabled===true||context.searchTaskId!==run.taskId||context.query!==run.query||!equal(before.resourceBookmarkSearchContext,context))return false;
  const record=aggregateRetryHistoryRecord(run,after);
  const target=record.bookmarkTargets.find(t=>t.bookmarkId===original.id);
  return target?.status==='completed'&&target.searchMode==='native'&&target.targetRunId===original.targetRunId;
 }catch{return false;}
}
async function retryAggregateTarget(run,target){
 const reason=aggregateTargetRetryReason(run,target,{busy,starting:aggregateStarting,pending:pendingTask,loaded});if(reason)return status(reason);
 const original=run.plan.targets.find(t=>t.id===target.id),binding=run.bindings.get(target.id);
 const query=run.query,site=ResourceHub.flatten(tree).find(n=>n.id===target.id&&!n.disabled);
 const rows=makePlanForSelection(new Set([target.id]),query,false),row=rows?.[0];
 if(!site||!row||row.id!==original.id||row.url!==original.url||row.searchMode!==original.searchMode||row.sourceOrigin!==original.sourceOrigin||$('keyword').value!==query)return status('原搜索站点、关键词或规则已变化，请从搜索页重新生成计划');
 const oldState=target.state,oldCount=target.count;
 const attempt=crypto.randomUUID();busy=true;run.dispatching=true;run.cancelRequested=false;run.retryAttempt=attempt;
 const check=()=>{if(aggregateRun!==run||run.retryAttempt!==attempt||run.cancelRequested||$('keyword').value!==query||pendingTask!==null)throw Error('原重搜任务已停止或变化');};
 try{
  await assertBase();check();
  const storage=await chrome.storage.local.get(['searchHistory','historyEnabled','resourceBookmarkSearchContext']);
  const expected=run.historyStarted?aggregateRetryHistoryRecord(run,storage):null;
  const verifyHistory=async()=>{
   check();
   if(run.historyStarted){
    const live=await chrome.storage.local.get(['searchHistory','historyEnabled']);
    check();if(!same(aggregateRetryHistoryRecord(run,live),expected))throw Error('原任务历史已变化');
   }
  };
  if(run.historyStarted&&expected.bookmarkPreview?.targets?.some(t=>t.id===target.id))throw Error('原定向快照已归档，不能覆盖；请显式创建独立搜索');
  if(run.historyStarted&&!expected.bookmarkTargets?.some(t=>t.bookmarkId===target.id&&t.targetRunId===original.targetRunId&&['failed','stale',...(original.searchMode==='google-site'?['opened']:[])].includes(t.status)))throw Error('原站点已不属于可重搜终态');
  if(original.searchMode==='native'&&run.historyStarted&&expected.bookmarkTargets.find(t=>t.bookmarkId===target.id)?.collectionStatus!==undefined)throw Error('请使用原任务采集恢复入口');
  if(!await chrome.permissions.request({origins:[new URL(row.url).origin+'/*']}))throw Error('未授权原站点');await verifyHistory();check();
  updateAggregate(run.taskId,target.id,'searching',null,'在原标签页重搜／复核');
  const result=await JingSouNetworkAdmission.run(chrome.storage.local,navigator.locks,'resource:bookmark-retry:'+run.taskId+':'+target.id,async()=>{
   await verifyHistory();check();
   if(original.searchMode==='google-site')return {items:await reloadAggregateGoogle(run,binding,row,site,check),status:'opened'};
   const action=await ResourceAdaptive.formalWorkflowForm(chrome.storage.local,row,rules[row.id],collectRules[row.id],query);
   await verifyHistory();check();if(!action||!same(action,binding.action))throw Error('原正式规则修订已变化');
   const sample=await runFormalSearch(row,query,action,{recover:true,reuseVerified:true,admitted:true,searchTaskId:run.taskId,targetRunId:original.targetRunId,checkInputs:check,retryBinding:binding});
   return {sample,items:sample.items,status:'completed'};
  },{current:()=>{try{check();return true}catch{return false}},wait:true});
  check();
  let durable=false;
  if(run.historyStarted){
   const ack=await chrome.runtime.sendMessage({type:'bookmarkSearchTargetRetryReceipt',searchTaskId:run.taskId,expected,target:original,outcome:result.status,items:original.searchMode==='google-site'?result.items:[]});
   durable=ack?.updated===true;if(!durable)throw Error('本次重搜历史未确认，保留旧任务记录');
  }
  check();
  let handoffReady=false;
  if(result.sample){
   const outcome={id:original.id,targetRunId:original.targetRunId,status:'completed',value:{dispatchStatus:'verified',searchMode:'native',searchTaskId:run.taskId,targetRunId:original.targetRunId,sample:result.sample}};
   run.outcomes?.set(target.id,outcome);
   // Retain the newly verified sample for explicit append. No automatic
   // change to an existing durable collection or its original plan.
   if(durable){
    const live=await chrome.storage.local.get(['searchHistory','historyEnabled','resourceBookmarkSearchContext']);check();
    if(aggregateRetryHandoffAllowed(run,original,storage,live)){
     const handoff=bookmarkCollectionHandoff(run.plan,{requestId:run.plan.requestId,searchTaskId:run.taskId,results:[...run.outcomes.values()]},query,true,true);
     if(handoff.samples?.[target.id]){activeBookmarkSearch={...handoff.context,samples:handoff.samples};handoffReady=true;}
    }
   }
  }
  updateAggregate(run.taskId,target.id,result.sample?'verified':result.items.length?'preview':'empty',result.items,durable?'原任务重搜历史已确认':'当前会话结果，历史关闭');
  run.message=result.sample&&durable&&!handoffReady?'本次重搜历史已确认，但采集交接身份已变化；只保留本次核验预览，不接管其他任务。':handoffReady&&collection?.searchTaskId===run.taskId?'原任务新增核验样本；可通过原任务恢复／补采追加，既有正式采集快照保持不变。':'指定站重搜／复核结束；未重派其他站。';
 }catch(e){if(aggregateRun===run&&!run.cancelRequested){target.state=oldState;target.count=oldCount;target.message='重搜未确认：'+String(e.message||e).slice(0,160);appendDiagnosticTransition(target,target.state,target.count,Date.now());run.message=target.message;}}
 finally{busy=false;if(aggregateRun===run){run.dispatching=false;run.retryAttempt=null;renderAggregate();}}
}

// Read-only projection of durable evidence for the exact original task.
function planAggregateRefresh(run,stored,{catalog=ResourceCatalog,dispatch=ResourceBookmarkDispatch,equal=same,URLClass=URL}={}){
 const plan=run?.plan;if(!plan||!dispatch.validPlan(plan)||plan.searchTaskId!==run.taskId||plan.query!==run.query)throw Error('当前任务没有完整原搜索身份');
 const targets=new Map(plan.targets.map(t=>[t.id,t]));
 if(run.targets.length!==targets.size||new Set(run.targets.map(t=>t.id)).size!==targets.size||run.targets.some(t=>targets.get(t.id)?.searchMode!==t.searchMode))throw Error('当前站点身份变化');
 const verifyPlan=rows=>{if(!Array.isArray(rows)||rows.some(p=>{const t=targets.get(p.id);return !t||t.searchMode!=='native'||p.targetRunId!==t.targetRunId||p.url!==t.url;}))throw Error('正式采集计划不属于原搜索');};
 const matches=(Array.isArray(stored.searchHistory)?stored.searchHistory:[]).filter(t=>t?.id===run.taskId||t?.taskId===run.taskId||t?.searchTaskId===run.taskId);
 const record=matches[0],updates=[];
 if(run.historyStarted){
  if(matches.length!==1||!record?.bookmarkSearch||record.id!==run.taskId||record.taskId!==run.taskId||record.searchTaskId!==run.taskId||record.value!==run.query||!Array.isArray(record.bookmarkTargets)||record.bookmarkTargets.length!==targets.size||new Set(record.bookmarkTargets.map(t=>t.bookmarkId)).size!==targets.size||record.bookmarkTargets.some(t=>{const p=targets.get(t.bookmarkId);return !p||p.targetRunId!==t.targetRunId||p.searchMode!==t.searchMode||p.sourceOrigin!==t.sourceOrigin||t.host!==new URLClass(p.url).hostname;}))throw Error('原历史记录缺失或站点身份变化');
 }else if(matches.length)throw Error('历史归属未确认，拒绝接管');
 const raw=stored.library?.collection;
 let saved=0,pending=0,preview=0,receiptPending=0,collectionFailed=0;
 if(raw?.searchTaskId===run.taskId){
  if(!run.historyStarted)throw Error('无历史身份的正式结果不得接管');
  const c=catalog.restore(raw);if(!c||c.query!==run.query)throw Error('正式采集快照无效');
  verifyPlan(c.plan);
  const known=new Map(record.bookmarkTargets.map(t=>[t.bookmarkId,t]));
  for(const b of c.batches){
   const t=known.get(b.siteId);
   if(t?.status!=='completed'||t.searchMode!=='native'||t.targetRunId!==b.targetRunId||t.collectionStatus==='collected'&&t.collectedCount!==b.items.length||t.collectionStatus==='empty')throw Error('正式采集与搜索历史回执冲突');
   if(t.collectionStatus!=='collected')receiptPending++;
   updates.push({id:b.siteId,state:'saved',batch:b});saved++;
  }
 }
 if(stored.pending?.searchTaskId===run.taskId){
  const p=catalog.task(stored.pending);if(p.query!==run.query||p.base!==stored.baseKey)throw Error('原任务待恢复记录与资源库不一致');
  verifyPlan(p.plan);pending=p.completed.length;
 }
 // Search verification and the durable collection outcome are separate.
 for(const t of record?.bookmarkTargets||[]){
  if(t.collectionStatus==='failed'){
   if(t.status!=='completed'||t.searchMode!=='native'||t.collectedCount!==0)throw Error('采集失败回执身份或数量不一致');
   if(!updates.some(u=>u.id===t.bookmarkId&&u.state==='saved')){collectionFailed++;updates.push({id:t.bookmarkId,state:'verified',collectionFailed:true});}
  }
 }
 if(record?.bookmarkPreview!==undefined){
  const v=dispatch.previewSnapshot(record,record.bookmarkPreview.targets);if(!equal(v,record.bookmarkPreview))throw Error('定向历史证据不一致');
  for(const b of v.targets){
   const t=targets.get(b.id);if(!t||t.searchMode!=='google-site'||t.targetRunId!==b.targetRunId||t.sourceOrigin!==b.sourceOrigin)throw Error('定向预览来源变化');
   const prior=run.batches.get(b.id);
   if(prior){const sameLinks=prior.items.length===b.items.length&&prior.items.every((x,i)=>x.url===b.items[i].url&&x.title===b.items[i].title);if(!sameLinks)throw Error('当前预览与保存快照不一致');}
   else updates.push({id:b.id,state:'preview',batch:{siteId:b.id,site:t.title,items:b.items}});
   preview++;
  }
 }
 return {updates,saved,pending,preview,receiptPending,collectionFailed,historyStatus:record?.status||'disabled'};
}
function applyAggregateReadback(run,projected){
 for(const u of projected.updates){
  const target=run.targets.find(t=>t.id===u.id);if(!target)throw Error('原站点已变化');
  if(u.collectionFailed){
   // Keep the previously verified search preview; it is not a saved batch.
   target.collectionFailed=true;target.state='verified';target.count=run.batches.get(u.id)?.items.length||0;target.message='正式采集失败；保留搜索核验状态，使用原任务恢复入口';
   appendDiagnosticTransition(target,target.state,target.count,Date.now());continue;
  }
  if(u.state==='saved')target.collectionFailed=false;
  run.batches.set(u.id,u.batch);if(target.state!==u.state||target.count!==u.batch.items.length||u.state==='saved'&&target.message?.startsWith('正式采集失败')){target.state=u.state;target.count=u.batch.items.length;target.message='已从原任务存储回读';appendDiagnosticTransition(target,target.state,target.count,Date.now());}
 }
}
async function refreshAggregateEvidence({duringStart=false}={}){
 const run=aggregateRun;if(!run)return;
 if(busy||aggregateStarting&&!duringStart||run.dispatching||run.collecting){renderAggregate();return status('当前执行中；已刷新实时进度，不重复发起请求。');}
 busy=true;
 const current=()=>aggregateRun===run;
 const read=async()=>{const x=await chrome.storage.local.get([KEY,PENDING,'searchHistory']);return {library:x[KEY]??null,pending:x[PENDING]??null,searchHistory:x.searchHistory,baseKey:canonical(x[KEY]??null)};};
 try{
  const first=await read();
  if(!current())return;
  if(run.historyRef){
   const resolve=async data=>{
    const ref=run.historyRef;
    const a=ref.archiveId?historyTaskProjection((await readHistoryTasksForBookmarkAudit()).tasks).find(t=>t.id===ref.archiveId):null;
    const p=ref.previewId?projectPreviewHistory(data.searchHistory).find(t=>t.id===ref.previewId):null;
    if(ref.archiveId&&!a||ref.previewId&&!p)throw Error('原历史快照已删除或不可读取');
    return {a,p};
   };
   const one=await resolve(first),two=await resolve(await read());
   if(!current())return;
   if(!same(one,two))throw Error('历史读取期间发生变化');
   const view=composeHistoryAggregate(two.a,two.p);
   if(view.taskId!==run.taskId||view.query!==run.query)throw Error('历史任务身份变化');
   run.targets=view.targets;run.batches=view.batches;run.message=view.message+' 已重新读取原历史。';
  }else{
   const projected=planAggregateRefresh(run,first),second=await read();
   if(!current())return;
   if(!same(first,second))throw Error('读取期间保存证据发生变化，请再次刷新');
   applyAggregateReadback(run,projected);
   run.message='已只读核对原任务：正式保存 '+projected.saved+' 站、历史定向 '+projected.preview+' 站、待恢复已记录 '+projected.pending+' 站、正式采集失败 '+projected.collectionFailed+' 站；历史 '+projected.historyStatus+(projected.receiptPending?'；'+projected.receiptPending+' 站正式回执待确认':'')+'。保留当前会话已核验结果，不重新搜索。';
  }
 }catch(e){if(current())run.message='刷新未确认：'+String(e.message||e).slice(0,180)+'；保留现有视图，不接管其他任务。';}
 finally{busy=false;if(current())renderAggregate();}
}

// Google previews are link evidence, not the primary verified resource.
function aggregateSourceRows(run,source,catalog=ResourceCatalog){
 const modes=new Map(run.targets.map(t=>[t.id,t.searchMode]));
 const batches=[...run.batches.values()].filter(b=>source==='all'||b.siteId===source);
 const preview=b=>modes.get(b.siteId)==='google-site';
 return catalog.aggregate([...batches.filter(b=>!preview(b)),...batches.filter(preview)]).map(item=>{
  const count=item.sources.filter(preview).length;
  return {item,previewOnly:count===item.sources.length,previewSourceCount:count};
 });
}
function renderAggregate(){
 const list=$('aggregateCards');if(!list||!aggregateRun)return;
 if($('aggregateArchive'))$('aggregateArchive').disabled=!collection||collection.searchTaskId!==aggregateRun.taskId;
 if($('aggregateRefresh'))$('aggregateRefresh').disabled=false;
 if($('aggregateStop')){$('aggregateStop').disabled=(!aggregateRun.dispatching&&!aggregateRun.collecting)||aggregateRun.cancelRequested===true;$('aggregateStop').title=$('aggregateStop').disabled?'当前没有可停止的聚合操作':'停止本次后续派发或采集，保留已核验结果';}
 const select=$('aggregateSource'),prior=select.value;
 select.replaceChildren(elem('option','全部网站'));select.firstChild.value='all';
 for(const target of aggregateRun.targets){const o=elem('option',target.title);o.value=target.id;select.append(o);}select.value=aggregateRun.targets.some(t=>t.id===prior)?prior:'all';
 $('aggregateSiteStatus').replaceChildren(...aggregateRun.targets.map(t=>{const p=elem('p',t.title+' · '+({waiting:'排队',searching:'搜索中',preview:'定向预览',empty:'无结果（已结束）',verified:'原生样本已核验',saved:'正式采集已保存',failed:'失败',timeout:'结果等待超时',opened:'仅打开',stale:'任务已变化',cancelled:'已停止派发'}[t.state]||t.state)+(t.count?' · '+t.count+' 条':'')+(t.message?' · '+t.message:''));p.dataset.state=t.state;if(['failed','opened','empty','stale','cancelled','timeout'].includes(t.state)&&aggregateRun.plan){const run=aggregateRun,retry=elem('button',t.searchMode==='native'?'复核原站':'重搜本站');retry.type='button';const reason=aggregateTargetRetryReason(run,t,{busy,starting:aggregateStarting,pending:pendingTask,loaded});retry.disabled=!!reason;retry.title=reason||'仅复用原任务标签和文档';retry.onclick=()=>retryAggregateTarget(run,t);p.append(retry);}return p;}));
 $('aggregateStatus').textContent=aggregateRun.message;
 for(const button of $('aggregateTypes').querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.type===aggregateType));
 let rows=aggregateSourceRows(aggregateRun,select.value).filter(x=>aggregateTypeMatches(x.item,aggregateType));
 if($('aggregateSort').value==='title')rows=rows.slice().sort((a,b)=>a.item.title.localeCompare(b.item.title,'zh-CN'));
 list.dataset.layout=$('aggregateLayout').value;
 const pages=Math.max(1,Math.ceil(rows.length/AGGREGATE_PAGE_SIZE));
 aggregatePage=Math.max(0,Math.min(aggregatePage,pages-1));
 list.replaceChildren(...rows.slice(aggregatePage*AGGREGATE_PAGE_SIZE,(aggregatePage+1)*AGGREGATE_PAGE_SIZE).map(x=>makeResourceCard(x.item,{previewOnly:x.previewOnly,previewSourceCount:x.previewSourceCount})));
 $('aggregateCount').textContent=rows.length+' 条';
 const nav=$('aggregatePages');if(nav){nav.replaceChildren();nav.hidden=pages<=1;if(pages>1){const prev=elem('button','上一页'),next=elem('button','下一页');prev.type=next.type='button';prev.disabled=aggregatePage===0;next.disabled=aggregatePage+1>=pages;prev.onclick=()=>{aggregatePage--;renderAggregate();};next.onclick=()=>{aggregatePage++;renderAggregate();};nav.append(prev,elem('span','第 '+(aggregatePage+1)+' / '+pages+' 页'),next);}}
 $('aggregateEmpty').hidden=rows.length>0;$('aggregateEmpty').textContent=aggregateRun.targets.some(t=>['waiting','searching'].includes(t.state))?'正在等待可核验结果…':'当前筛选没有可核验结果。请查看各站状态或调整筛选。';
 renderDiagnosticDashboard();
}

let referenceTransferBusy=false;
async function handoffResourceReference(file,mode,query,{session,locks,uuid,read,open,now=Date.now()}){
 if(!file||!['reverse','keyword'].includes(mode)||typeof query!=='string'||query.length>512||!/^image\/(?:png|jpeg|webp|gif)$/.test(file.type)||!Number.isSafeInteger(file.size)||file.size<1||file.size>5*1024*1024)throw Error('请选择不超过5 MiB的PNG/JPG/WebP/GIF参考图');
 const dataUrl=await read(file);
 if(typeof dataUrl!=='string'||dataUrl.length>7100000||!/^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/.test(dataUrl))throw Error('参考图编码无效');
 const token=uuid(),key='resourceReference:'+token;
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(token))throw Error('参考图交接身份无效');
 const seed={token,mode,query,dataUrl,fileName:String(file.name||'reference.png').slice(0,255),createdAt:now};
 await locks.request(key,async()=>{
  if((await session.get(key))[key]!==undefined)throw Error('参考图交接身份冲突');
  try{
   await session.set({[key]:seed});
   if(!same((await session.get(key))[key],seed))throw Error('参考图交接回读未确认');
   const tab=await open(token,mode);
   if(!Number.isInteger(tab?.id)||tab.id<0)throw Error('搜图页打开未确认');
  }catch(e){await session.remove(key);throw e;}
 });
 return token;
}
async function openResourceReference(mode,inputId){
 if(referenceTransferBusy||!loaded)return;
 const input=$(inputId),file=input?.files?.[0],output=$(inputId==='aggregateReferenceImage'?'aggregateReferenceStatus':'resourceReferenceStatus');
 if(!file){if(output)output.textContent='请先选择本地参考图';return status('请先选择本地参考图');}
 referenceTransferBusy=true;
 try{
  if(!chrome.storage.session)throw Error('当前浏览器不支持独立会话交接');
  const query=inputId==='aggregateReferenceImage'?aggregateRun?.query||'':$('keyword').value;
  await handoffResourceReference(file,mode,query,{session:chrome.storage.session,locks:navigator.locks,uuid:()=>crypto.randomUUID(),read:f=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('参考图读取失败'));reader.readAsDataURL(f);}),open:(token,mode)=>chrome.tabs.create({url:chrome.runtime.getURL('popup.html')+'?tab='+mode+'&resourceReference='+encodeURIComponent(token),active:true})});
  if(output)output.textContent='已打开正式图片搜索页；请选择引擎并提交，不自动上传。';
  status('已打开正式图片搜索页；不自动上传参考图。');
 }catch(e){if(output)output.textContent='参考图交接未确认：'+e.message;status('参考图交接未确认：'+e.message);}
 finally{referenceTransferBusy=false;}
}
async function startAggregateSearch(){
 if(busy||!loaded||aggregateStarting)return status('正在初始化或执行其他任务');
 aggregateStarting=true;const priorAggregate=aggregateRun;
 try{
  const query=$('keyword').value;
  if(!ResourceSearchScope.validateSnapshot(searchPlan,query,searchSelectionKey(),searchPlanQuery,searchPlanSelection)){const plan=makePlan();if(!plan)return;renderSearchPlan(plan);}
  const rows=ResourceSearchScope.dispatchRows(searchPlan,searchTargets);
  if(!rows.length||rows.length>ResourceBookmarkDispatch.MAX_TARGETS)return status('请选择1至30个可搜索网站');
  const closeConfirmedEmpty=$('closeConfirmedEmptyGoogle')?.checked===true;
  const snapshotKey=JSON.stringify([query,searchSelectionKey(),ResourceSearchScope.selectionKey(searchTargets),rows,closeConfirmedEmpty]);
  if(!confirm('搜索 '+rows.length+' 站（每10站分批、共享两槽）并显示聚合结果？原生正式规则将采集；Google 定向仅读取公开同源链接预览；历史开启时保存可回读的链接快照。'))return;
  const origins=[...new Set(rows.map(row=>new URL(row.url).origin+'/*'))];
  if(!await chrome.permissions.request({origins}))return status('未授权本次搜索结果读取');
  if(snapshotKey!==JSON.stringify([$('keyword').value,searchSelectionKey(),ResourceSearchScope.selectionKey(searchTargets),ResourceSearchScope.dispatchRows(searchPlan,searchTargets),$('closeConfirmedEmptyGoogle')?.checked===true]))return status('搜索范围已变化，请重新发起');
  const outcome=await openSearches(false,{aggregate:true,confirmed:true,closeConfirmedEmpty});
  if(!outcome||aggregateRun?.taskId!==outcome.taskId||outcome.stopped||aggregateRun.cancelRequested)return;
  if(outcome.canCollect&&activeBookmarkSearch?.searchTaskId===outcome.taskId){
   const run=aggregateRun;run.collecting=true;
   finishAggregate(outcome.taskId,'原生样本已核验，正在保存正式采集结果…');
   try{await collectResources(false,{auto:true,expectedTaskId:outcome.taskId});}finally{run.collecting=false;}
   if(aggregateRun!==run)return;
   if(run.cancelRequested){
    if(collection?.searchTaskId===outcome.taskId){for(const b of collection.batches){const target=run.targets.find(t=>t.id===b.siteId);if(target){target.state='saved';target.count=b.items.length;run.batches.set(b.siteId,b);appendDiagnosticTransition(target,'saved',target.count,Date.now());}}run.message='已停止后续操作；原子保存已经完成，请核对正式采集结果。';}
    else run.message='已停止后续正式采集；保留已核验结果。'+(pendingTask?.searchTaskId===outcome.taskId?'本次任务已留恢复记录。':'尚未确认正式保存。');
    renderAggregate();return;
   }
   if(collection?.searchTaskId===outcome.taskId){
    for(const b of collection.batches)updateAggregate(outcome.taskId,b.siteId,'saved',b.items);
    finishAggregate(outcome.taskId,'正式采集已保存 '+collection.batches.length+' 站。'+(aggregateRun?.previewNote||''));
   }else finishAggregate(outcome.taskId,'原生样本可查看，但正式采集尚未确认保存。'+$('status').textContent);
   // Read actual history receipts after collection, including an all-failed run.
   await refreshAggregateEvidence({duringStart:true});
  }else finishAggregate(outcome.taskId,'搜索已结束。请查看各站状态；定向预览不冒充正式采集。'+(aggregateRun?.previewNote||''));
 }catch(e){status('聚合搜索未确认：'+e.message);if(aggregateRun&&aggregateRun!==priorAggregate)finishAggregate(aggregateRun.taskId,$('status').textContent,{terminal:true});}
 finally{aggregateStarting=false;if(aggregateRun)renderAggregate();syncDiagnosticRecovery();}
}
if($('startAggregateSearch'))$('startAggregateSearch').onclick=startAggregateSearch;
for(const [button,mode,input] of [['resourceReverseReference','reverse','resourceReferenceImage'],['resourceKeywordReference','keyword','resourceReferenceImage'],['aggregateReverseReference','reverse','aggregateReferenceImage'],['aggregateKeywordReference','keyword','aggregateReferenceImage']])if($(button))$(button).onclick=()=>openResourceReference(mode,input);
if($('aggregateArchive'))$('aggregateArchive').onclick=async()=>{
 if(busy||aggregateStarting||!loaded||!collection||collection.searchTaskId!==aggregateRun?.taskId)return;
 const id=aggregateRun.taskId,expected=structuredClone(collection);
 if(!confirm('归档本次正式采集结果至本机历史资源库？仅保存已有快照，不重新搜索。'))return;
 busy=true;try{if(aggregateRun?.taskId!==id||!same(collection,expected))throw Error('当前任务已变化');await drainHistory(expected);finishAggregate(id,$('historyStatus').textContent);}catch(e){status('归档未确认：'+e.message);}finally{busy=false;}
};
if($('aggregateRefresh'))$('aggregateRefresh').onclick=refreshAggregateEvidence;
if($('aggregateStop'))$('aggregateStop').onclick=()=>{stopAggregateDispatch(aggregateRun);};
for(const id of ['aggregateBack','aggregateNewSearch'])if($(id))$(id).onclick=()=>document.querySelector('[data-workspace-tab="search"]')?.click();
if($('aggregateTypes'))$('aggregateTypes').onclick=e=>{const type=e.target.closest('button[data-type]')?.dataset.type;if(type){aggregateType=type;aggregatePage=0;renderAggregate();}};
for(const id of ['aggregateSource','aggregateSort','aggregateLayout'])if($(id))$(id).onchange=()=>{aggregatePage=0;renderAggregate();};
if($('favoriteFolder'))$('favoriteFolder').onchange=()=>{renderFavorites();};
if($('favoriteSearch'))$('favoriteSearch').oninput=()=>{renderFavorites();};
if($('favoriteTypes'))$('favoriteTypes').onclick=e=>{const type=e.target.closest('button[data-type]')?.dataset.type;if(type){favoriteType=type;renderFavorites();}};
if($('favoriteLayout'))$('favoriteLayout').onchange=renderFavorites;
if($('favoriteSelectAll'))$('favoriteSelectAll').onclick=()=>{resourceSelectVisible(favoriteSelection,favoriteVisible,'url');renderFavorites();};
if($('favoriteInvert'))$('favoriteInvert').onclick=()=>{resourceSelectVisible(favoriteSelection,favoriteVisible,'url',true);renderFavorites();};
if($('favoriteClearSelection'))$('favoriteClearSelection').onclick=()=>{favoriteSelection.clear();resourceSelectionAnchors.delete('favorite');renderFavorites();};
if($('favoriteBatchMove'))$('favoriteBatchMove').onclick=()=>applyFavoriteBatch('move',[...favoriteSelection.values()],$('favoriteMoveFolder').value.trim());
if($('favoriteBatchRemove'))$('favoriteBatchRemove').onclick=()=>applyFavoriteBatch('remove',[...favoriteSelection.values()]);
if($('favoriteCards'))void loadFavorites();


// Historical resources reuse the existing audited IndexedDB snapshots, not a
// parallel history store. Opening is read-only and never dispatches a search.
let historyTaskRows=[],historyTaskEpoch=0,historyTaskSelection=new Map(),historyTaskVisible=[],historyTaskAudited=false;
function historyTaskProjection(tasks){
 if(!Array.isArray(tasks))throw Error('历史任务列表无效');
 const seen=new Set();
 return tasks.map(task=>{
  const snapshot=ResourceCatalog.restore(task?.snapshot);
  if(!snapshot||typeof task.id!=='string'||!/^[a-zA-Z0-9_-]{1,128}$/.test(task.id)||seen.has(task.id)||task.query!==snapshot.query||task.createdAt!==snapshot.createdAt||task.count!==snapshot.batches.reduce((n,b)=>n+b.items.length,0))throw Error('历史任务身份或计数不一致');
  seen.add(task.id);return {id:task.id,query:task.query,createdAt:task.createdAt,count:task.count,snapshot};
 });
}
function historyTaskFilter(rows,query,days,now=Date.now()){
 const q=String(query||'').normalize('NFKC').toLowerCase().trim();
 if(!['all','7','15','30'].includes(days))throw Error('日期筛选无效');
 const since=days==='all'?-Infinity:now-Number(days)*86400000;
 return rows.filter(x=>Date.parse(x.createdAt)>=since&&(!q||[x.query,x.id,...x.snapshot.batches.map(b=>b.site)].some(v=>String(v).normalize('NFKC').toLowerCase().includes(q)))).sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt)||a.id.localeCompare(b.id));
}
function historyMatchesType(row,type){
 if(type==='all')return true;
 return row.snapshot.batches.some(b=>b.items.some(item=>{
  const format=String(item.metadata?.format||'').trim().toUpperCase();
  return type==='pdf'?format==='PDF':type==='ppt'?item.type==='ppt'||['PPT','PPTX'].includes(format):item.type===type;
 }));
}
function updateHistorySelection(){
 const scope=$('historyDeleteScope')?.value||'selected';
 if($('historySelectionCount'))$('historySelectionCount').textContent='已选 '+historyTaskSelection.size+' 项（筛选外 '+resourceHiddenCount(historyTaskSelection,historyTaskVisible,'id')+' 项）';
 if($('historyDeleteTasks'))$('historyDeleteTasks').disabled=!historyTaskAudited||(scope==='selected'?!historyTaskSelection.size:!historyTaskRows.length);
 for(const id of ['historySelectAll','historyInvert'])if($(id))$(id).disabled=!historyTaskAudited||!historyTaskVisible.length;
 if($('historyClearSelection'))$('historyClearSelection').disabled=!historyTaskSelection.size;
}

let previewHistoryRows=[],previewHistorySelection=new Map(),previewHistoryVisible=[],previewHistoryAudited=false;
function projectPreviewHistory(raw){
 if(raw===undefined)return [];
 if(!Array.isArray(raw))throw Error('搜索历史格式无效');
 const out=[],seen=new Set();
 for(const record of raw){
  if(record?.bookmarkPreview===undefined)continue;
  const snapshot=ResourceBookmarkDispatch.previewSnapshot(record,record.bookmarkPreview?.targets);
  if(!same(snapshot,record.bookmarkPreview)||seen.has(snapshot.searchTaskId))throw Error('定向历史快照身份或内容不一致');
  seen.add(snapshot.searchTaskId);
  out.push({id:snapshot.searchTaskId,query:snapshot.query,createdAt:new Date(snapshot.createdAt).toISOString(),snapshot,targets:record.bookmarkTargets.map(t=>({id:t.bookmarkId,title:t.title||t.bookmarkId,searchMode:t.searchMode,status:t.status,targetRunId:t.targetRunId}))});
 }
 return out;
}
function renderPreviewHistory(){
 const root=$('previewHistoryRows');if(!root)return;root.replaceChildren();
 const q=String($('historyTaskQuery')?.value||'').normalize('NFKC').trim().toLowerCase(),days=$('historyTaskDays')?.value||'all',type=$('historyTaskType')?.value||'all',since=days==='all'?-Infinity:Date.now()-Number(days)*86400000;
 const visible=previewHistoryRows.filter(x=>Date.parse(x.createdAt)>=since&&(!q||[x.query,x.id,...x.targets.map(t=>t.title)].some(v=>String(v).normalize('NFKC').toLowerCase().includes(q)))&&historyMatchesType({snapshot:{batches:x.snapshot.targets}},type)).sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt));
 previewHistoryVisible=visible;reconcileResourceSelection(previewHistorySelection,previewHistoryRows,'id');
 for(const row of visible){
  const d=elem('article');d.className='history-task-row';const title=elem('strong',row.query),meta=elem('p',new Date(row.createdAt).toLocaleString()+' · 定向链接预览 · '+row.snapshot.targets.length+' 站 · '+row.snapshot.targets.reduce((n,t)=>n+t.items.length,0)+' 条');
  const open=elem('button','打开定向快照');open.type='button';open.onclick=()=>openPreviewHistory(row);const replay=elem('button','按历史生成重搜计划');replay.type='button';replay.onclick=()=>prepareHistoryReplay(row,'preview');d.classList.add('history-preview-row');const actions=elem('div');actions.className='history-task-actions';const pick=elem('label'),check=elem('input');check.type='checkbox';check.checked=previewHistorySelection.has(row.id);check.setAttribute('aria-label','选择定向历史 '+row.query);bindResourceCheck(check,(checked,shift)=>{if(shift){resourceRecordRange('preview-history',previewHistorySelection,previewHistoryVisible,'id',row.id,true);renderPreviewHistory();}else{resourceSelectionAnchors.set('preview-history',row.id);checked?previewHistorySelection.set(row.id,row):previewHistorySelection.delete(row.id);updatePreviewSelection();}});pick.append(check,document.createTextNode('选择'));actions.append(open,replay,pick);d.append(title,meta,actions);root.append(d);
 }
 if(!root.childElementCount)root.append(elem('p','暂无符合筛选的定向链接历史。'));
 updatePreviewSelection();
}
function updatePreviewSelection(){
 const scope=$('previewDeleteScope')?.value||'selected';
 if($('previewSelectionCount'))$('previewSelectionCount').textContent='已选 '+previewHistorySelection.size+' 项（筛选外 '+resourceHiddenCount(previewHistorySelection,previewHistoryVisible,'id')+' 项）';
 for(const id of ['previewSelectAll','previewInvert'])if($(id))$(id).disabled=!previewHistoryAudited||!previewHistoryVisible.length;
 if($('previewClearSelection'))$('previewClearSelection').disabled=!previewHistorySelection.size;
 if($('previewDeleteTasks'))$('previewDeleteTasks').disabled=!previewHistoryAudited||(scope==='selected'?!previewHistorySelection.size:!previewHistoryRows.length);
}
async function removeSelectedPreviewHistory(){
 if(busy||aggregateStarting||!loaded||!previewHistoryAudited)return;
 const scope=$('previewDeleteScope').value,days=['7','15','30'].includes(scope)?Number(scope):null;
 if(!['selected','all','7','15','30'].includes(scope))return;
 const expected=scope==='selected'?[...previewHistorySelection.values()]:previewHistoryRows.filter(x=>days===null||Date.parse(x.createdAt)>=Date.now()-days*86400000);
 if(!expected.length)return;
 if(!confirm('仅删除 '+expected.length+' 个定向链接快照（筛选外 '+resourceHiddenCount(new Map(expected.map(row=>[row.id,row])),previewHistoryVisible,'id')+' 项）？同任务正式归档、收藏和普通搜索历史仍保留，原混合结果之后只能回看剩余正式快照。'))return;
 busy=true;
 try{
  await navigator.locks.request(KEY,async()=>{
   await assertBase();
   if(await readPending()!==null||await outbox().load()!==null)throw Error('存在待恢复任务，请先处理');
   const actual=projectPreviewHistory((await chrome.storage.local.get('searchHistory')).searchHistory);
   for(const row of expected)if(!same(actual.find(x=>x.id===row.id),row))throw Error('定向历史已变化，请刷新');
   const receipt=await chrome.runtime.sendMessage({type:'removeBookmarkPreviewHistory',expected:expected.map(x=>x.snapshot)});
   if(!receipt?.ok||receipt.removed!==expected.length)throw Error(receipt?.error||'删除回执未确认');
   const after=projectPreviewHistory((await chrome.storage.local.get('searchHistory')).searchHistory);
   if(after.some(x=>expected.some(y=>y.id===x.id)))throw Error('删除回读未确认');
  });
  previewHistorySelection.clear();await refreshPreviewHistory(historyTaskEpoch);
  $('previewHistoryStatus').textContent='已删除 '+expected.length+' 个定向快照，正式归档和收藏未修改。';
 }catch(e){$('previewHistoryStatus').textContent='删除未确认：'+e.message;}
 finally{busy=false;updatePreviewSelection();}
}


function composeHistoryAggregate(archived,preview){
 if(!archived&&!preview)throw Error('没有历史快照');
 const snapshot=archived?ResourceCatalog.restore(archived.snapshot):null;
 if(archived&&!snapshot)throw Error('正式采集快照损坏');
 if(snapshot&&preview){
  if(!snapshot.searchTaskId||snapshot.searchTaskId!==preview.id||snapshot.query!==preview.query||preview.snapshot.searchTaskId!==preview.id)throw Error('历史任务身份或关键词不一致');
  const registered=new Map(preview.targets.map(t=>[t.id,t]));
  if(registered.size!==preview.targets.length||snapshot.plan.some(p=>{const t=registered.get(p.id);return !t||t.searchMode!=='native'||t.status!=='completed'||t.targetRunId!==p.targetRunId;}))throw Error('正式采集目标与原搜索历史不一致');
 }
 const targets=[],batches=new Map();
 if(snapshot)for(const b of snapshot.batches){
  targets.push({id:b.siteId,title:b.site,state:'saved',searchMode:'archive',count:b.items.length});
  batches.set(b.siteId,b);
 }
 if(preview)for(const b of preview.snapshot.targets){
  const old=preview.targets.find(t=>t.id===b.id);
  if(!old||old.searchMode!=='google-site'||old.status!=='opened'||old.targetRunId!==b.targetRunId||batches.has(b.id))throw Error('历史来源冲突');
  targets.push({id:b.id,title:old.title,state:'preview',searchMode:'google-site',count:b.items.length});
  batches.set(b.id,{siteId:b.id,site:old.title,items:b.items});
 }
 return {taskId:archived?'archive:'+archived.id:'preview-history:'+preview.id,historyRef:{archiveId:archived?.id||null,previewId:preview?.id||null},query:snapshot?.query||preview.query,targets,batches,message:(snapshot&&preview?'原搜索任务的混合历史快照 · 正式采集与定向链接分别标记':snapshot?'历史快照 · '+new Date(snapshot.createdAt).toLocaleString()+' · '+snapshot.errors.length+' 站失败':'定向链接历史快照 · 非原生采集或原图核验')+'；只读回看，不重新搜索。'};
}
function displayHistoryAggregate(value){
 aggregateRun=value;aggregateType='all';aggregatePage=0;
 $('aggregateQuery').value=value.query;$('aggregateSource').value='all';
 document.querySelector('[data-workspace-tab="results"]')?.click();renderAggregate();
}
async function openPreviewHistory(expected){
 if(busy||aggregateStarting||!loaded)return;
 busy=true;
 try{
  const fresh=projectPreviewHistory((await chrome.storage.local.get('searchHistory')).searchHistory).find(x=>x.id===expected.id);
  if(!fresh||!same(fresh,expected))throw Error('定向历史已变化或删除，请刷新');
  const audit=await readHistoryTasksForBookmarkAudit(),archives=historyTaskProjection(audit.tasks).filter(x=>x.snapshot.searchTaskId===fresh.id);
  // Multiple revisions of a native snapshot are not interchangeable. A
  // specific archived row is the only unambiguous selection in that case.
  if(archives.length===1)displayHistoryAggregate(composeHistoryAggregate(archives[0],fresh));
  else{
   const view=composeHistoryAggregate(null,fresh);
   if(archives.length>1)view.message+=' 有多个正式采集修订，请从历史资源列表打开指定快照。';
   else view.message+=' 未找到唯一已归档正式采集快照。';
   displayHistoryAggregate(view);
  }
 }catch(e){$('previewHistoryStatus').textContent='定向快照未打开：'+e.message;}
 finally{busy=false;}
}
async function refreshPreviewHistory(epoch){
 if(!$('previewHistoryRows'))return;
 previewHistoryAudited=false;previewHistorySelection.clear();updatePreviewSelection();
 try{const rows=projectPreviewHistory((await chrome.storage.local.get('searchHistory')).searchHistory);if(epoch!==historyTaskEpoch)return;previewHistoryRows=rows;previewHistoryAudited=true;renderPreviewHistory();$('previewHistoryStatus').textContent='已校验 '+rows.length+' 个定向链接快照；随原搜索历史保存和清理。';}
 catch(e){if(epoch===historyTaskEpoch){previewHistoryRows=[];renderPreviewHistory();$('previewHistoryStatus').textContent='定向历史不可读取：'+e.message+'；未改写原记录。';}}
}
// Prepare a new search through the existing dispatcher. History is evidence,
// not permission to replay old actions or reuse an archived task/run ID.
function historyReplayTargets(archived,preview){
 const snapshot=archived?.snapshot;
 if(!snapshot&&!preview)throw Error('没有可重搜的历史快照');
 if(snapshot&&!snapshot.plan?.length)throw Error('旧历史缺少站点计划，只能只读查看');
 if(snapshot&&preview&&(snapshot.searchTaskId!==preview.id||snapshot.query!==preview.query))throw Error('历史身份不一致');
 const query=snapshot?.query||preview.query,targets=new Map();
 if(typeof query!=='string'||!query.trim()||query.length>512)throw Error('历史关键词无效');
 const add=(id,entry)=>{if(typeof id!=='string'||!id||targets.has(id))throw Error('历史目标身份重复');targets.set(id,entry);};
 for(const p of snapshot?.plan||[])add(p.id,{searchMode:'native',url:p.url});
 for(const p of preview?.snapshot?.targets||[])add(p.id,{searchMode:'google-site',sourceOrigin:p.sourceOrigin});
 if(!targets.size||targets.size>30)throw Error('历史搜索范围无效或超过30站');
 return {query,targets};
}
function validateHistoryReplayRows(replay,rows){
 if(!replay||!Array.isArray(rows))throw Error('当前规则不可用');
 const indexed=new Map(rows.map(r=>[r.id,r]));
 if(indexed.size!==rows.length||indexed.size!==replay.targets.size)throw Error('原历史站点已缺失、合并或变化，请重新选择');
 for(const [id,old] of replay.targets){
  const row=indexed.get(id);
  if(!row||row.searchMode!==old.searchMode||old.searchMode==='native'&&(row.status!=='ready'||row.url!==old.url)||
     old.searchMode==='google-site'&&(row.status!=='fallback'||row.sourceOrigin!==old.sourceOrigin))
   throw Error('原站点或搜索入口已变化：'+id+'；请重新配置，不自动重放');
 }
 return rows;
}
async function prepareHistoryReplay(expected,kind){
 if(busy||aggregateStarting||!loaded||pendingTask!==null)return status('存在运行中或待恢复任务，请先处理');
 busy=true;const epoch=historyTaskEpoch;
 try{
  await assertBase();
  const audit=await readHistoryTasksForBookmarkAudit(),archives=historyTaskProjection(audit.tasks);
  const previews=projectPreviewHistory((await chrome.storage.local.get('searchHistory')).searchHistory);
  let archived=null,preview=null;
  if(kind==='archive'){
   archived=archives.find(x=>x.id===expected.id);
   if(!archived||!same(archived,expected))throw Error('历史任务已变化或删除');
   if(archived.snapshot.searchTaskId)preview=previews.find(x=>x.id===archived.snapshot.searchTaskId)||null;
  }else if(kind==='preview'){
   preview=previews.find(x=>x.id===expected.id);
   if(!preview||!same(preview,expected))throw Error('定向历史已变化或删除');
   const matches=archives.filter(x=>x.snapshot.searchTaskId===preview.id);
   if(matches.length>1)throw Error('有多个正式采集修订，请从正式历史行选择指定快照');
   archived=matches[0]||null;
  }else throw Error('历史类型无效');
  if(archived&&preview)composeHistoryAggregate(archived,preview);
  const replay=historyReplayTargets(archived,preview),ids=new Set(replay.targets.keys());
  const rows=validateHistoryReplayRows(replay,makePlan(false,ids,replay.query));
  await assertBase();
  if(epoch!==historyTaskEpoch||pendingTask!==null)throw Error('历史或当前任务已变化，请刷新');
  // Re-read the saved records after asynchronous storage checks. No writes,
  // no network requests, and no changes to archived results in this action.
  if(archived){const again=historyTaskProjection((await readHistoryTasksForBookmarkAudit()).tasks).find(x=>x.id===archived.id);if(!same(again,archived))throw Error('历史已变化，请刷新');}
  if(preview){const again=projectPreviewHistory((await chrome.storage.local.get('searchHistory')).searchHistory).find(x=>x.id===preview.id);if(!same(again,preview))throw Error('定向历史已变化，请刷新');}
  await assertBase();
  if(epoch!==historyTaskEpoch||pendingTask!==null||await readPending()!==null)throw Error('历史或当前任务已变化，请刷新');
  selected=ids;$('keyword').value=replay.query;render();renderSearchPlan(rows);
  document.querySelector('[data-workspace-tab="search"]')?.click();
  status('已按历史证据恢复 '+rows.length+' 个站点和原关键词；当前入口已核对。点击聚合搜索创建新任务，旧历史保持只读。');
 }catch(e){status('历史重搜计划未生成：'+e.message);}
 finally{busy=false;}
}
function renderHistoryTaskRows(){
 const root=$('historyTaskRows');if(!root)return;
 const rows=historyTaskFilter(historyTaskRows,$('historyTaskQuery').value,$('historyTaskDays').value).filter(row=>historyMatchesType(row,$('historyTaskType')?.value||'all'));
 historyTaskVisible=rows;reconcileResourceSelection(historyTaskSelection,historyTaskRows,'id');
 root.replaceChildren();
 for(const row of rows.slice(0,200)){
  const d=elem('article');d.className='history-task-row';
  const title=elem('strong',row.query),meta=elem('p',new Date(row.createdAt).toLocaleString()+' · '+row.snapshot.batches.length+'/'+row.snapshot.requested+' 站 · '+row.count+' 条资源');
  const open=elem('button','打开结果');open.type='button';open.onclick=()=>openHistoryTask(row);
  const replay=elem('button','按历史生成重搜计划');replay.type='button';replay.disabled=!row.snapshot.plan?.length;if(replay.disabled){replay.title='旧历史未保存完整站点搜索计划，无法安全重搜';replay.setAttribute('aria-label','按历史生成重搜计划（旧记录缺少完整站点计划）');}replay.onclick=()=>prepareHistoryReplay(row,'archive');
  const detail=elem('details');detail.append(elem('summary','任务详情'),elem('p','历史编号：'+row.id),elem('p','来源：'+row.snapshot.batches.map(b=>b.site).join('、')),elem('p','失败站点：'+row.snapshot.errors.length));
  const pick=elem('label'),check=elem('input');pick.className='history-task-pick';check.type='checkbox';check.checked=historyTaskSelection.has(row.id);check.setAttribute('aria-label','选择历史任务 '+row.query);bindResourceCheck(check,(checked,shift)=>{if(shift){resourceRecordRange('history',historyTaskSelection,historyTaskVisible.slice(0,200),'id',row.id,true);renderHistoryTaskRows();}else{resourceSelectionAnchors.set('history',row.id);checked?historyTaskSelection.set(row.id,row):historyTaskSelection.delete(row.id);updateHistorySelection();}});pick.append(check,document.createTextNode('选择'));
  const thumb=elem('div',row.snapshot.batches.some(b=>b.items.some(x=>x.type==='image'))?'图片资源':'资源快照');thumb.className='history-task-thumb';
  const candidate=ResourceVisual.candidates(ResourceCatalog.aggregate(row.snapshot.batches))[0];
  if(candidate){const button=elem('button','加载缩略图');button.type='button';button.onclick=async()=>{button.disabled=true;let href;try{if(!await chrome.permissions.request({origins:[new URL(candidate.cover).origin+'/*']}))throw Error('未授权');const blob=await ResourceVisual.fetchCover(candidate.cover);if(!thumb.isConnected||!historyTaskRows.some(x=>same(x,row)))return;href=URL.createObjectURL(blob);const image=elem('img');image.alt=candidate.title;image.onload=image.onerror=()=>URL.revokeObjectURL(href);image.src=href;thumb.replaceChildren(image);}catch(e){if(href)URL.revokeObjectURL(href);button.disabled=false;status('缩略图未加载：'+e.message);}};thumb.replaceChildren(button);}
  const actions=elem('div');actions.className='history-task-actions';actions.append(open,replay);if(replay.disabled){const hint=elem('small','旧记录缺少完整站点计划，无法重搜');hint.className='history-replay-hint';actions.append(hint);}d.append(pick,thumb,title,meta,actions,detail);root.append(d);
 }
 if(!rows.length)root.append(elem('p','当前没有匹配的已归档资源。'));
 if(rows.length>200)root.append(elem('p','显示前200条；全选当前筛选包含所有 '+rows.length+' 个匹配任务。'));
 updateHistorySelection();renderPreviewHistory();
}
async function refreshHistoryTaskRows(){
 const epoch=++historyTaskEpoch;
 if(!$('historyTaskRows'))return;
 historyTaskAudited=false;historyTaskSelection.clear();updateHistorySelection();$('historyTaskStatus').textContent='正在审计历史快照…';void refreshPreviewHistory(epoch);
 try{
  const result=await readHistoryTasksForBookmarkAudit();
  if(epoch!==historyTaskEpoch)return;
  if(!result.label.startsWith('已校验')&&result.tasks.length)throw Error('历史审计状态不一致');
  historyTaskRows=historyTaskProjection(result.tasks);historyTaskAudited=result.label.startsWith('已校验');renderHistoryTaskRows();$('historyTaskStatus').textContent=result.label;
 }catch(e){if(epoch===historyTaskEpoch){historyTaskRows=[];renderHistoryTaskRows();$('historyTaskStatus').textContent='历史记录不可读取：'+e.message+'；未修改数据库。';}}
}
async function openHistoryTask(expected){
 if(busy||aggregateStarting||!loaded)return status('当前任务正在运行，暂不能切换到历史结果');
 busy=true;const epoch=historyTaskEpoch;
 try{
  const result=await readHistoryTasksForBookmarkAudit(),fresh=historyTaskProjection(result.tasks).find(x=>x.id===expected.id);
  if(epoch!==historyTaskEpoch||!fresh||!same(fresh,expected))throw Error('历史任务已变化或已删除，请刷新');
  let preview=null,note='';
  if(fresh.snapshot.searchTaskId)try{preview=projectPreviewHistory((await chrome.storage.local.get('searchHistory')).searchHistory).find(x=>x.id===fresh.snapshot.searchTaskId)||null;}catch(e){note=' 定向历史未通过核验，未合并。';}
  let view;
  try{view=composeHistoryAggregate(fresh,preview);}catch(e){view=composeHistoryAggregate(fresh,null);note=' 定向历史身份不一致，未合并。';}
  if(epoch!==historyTaskEpoch)throw Error('历史列表已变化，请刷新');
  view.message+=note;displayHistoryAggregate(view);
 }catch(e){$('historyTaskStatus').textContent='历史结果未打开：'+e.message;}
 finally{busy=false;}
}

async function removeSelectedHistoryTasks(){
 if(busy||aggregateStarting||!loaded||!historyTaskAudited)return;
 const scope=$('historyDeleteScope').value;
 const expected=scope==='selected'?[...historyTaskSelection.values()]:historyTaskFilter(historyTaskRows,'',scope);
 if(!expected.length)return;
 if(!confirm('删除 '+expected.length+' 个已归档历史快照（筛选外 '+resourceHiddenCount(new Map(expected.map(row=>[row.id,row])),historyTaskVisible,'id')+' 项）？不删除当前资源库、独立收藏或普通搜图历史；带独有历史标注的资源会拒绝删除。'))return;
 busy=true;
 try{
  const result=await navigator.locks.request(KEY,async()=>{
   await assertBase();
   if(await readPending()!==null||await outbox().load()!==null)throw Error('存在待恢复采集或归档记录，请先处理，防止删除后重新归档');
   const db=await ResourceHistory.open(indexedDB);
   try{
    const receipt=await ResourceHistory.removeTasks(db,expected,ResourceCatalog),after=await ResourceHistory.auditedRead(db,ResourceCatalog),ids=new Set(expected.map(x=>x.id));
    if(receipt.removedTasks!==expected.length||after.tasks.some(x=>ids.has(x.id)))throw Error('历史删除回读未确认，请刷新核对，不要重复提交');
    return receipt;
   }finally{db.close();}
  });
  historyTaskSelection.clear();await refreshHistoryTaskRows();
  $('historyTaskStatus').textContent='已删除 '+result.removedTasks+' 个历史快照、'+result.removedItems+' 条索引；其他资源与收藏未修改。';
 }catch(e){$('historyTaskStatus').textContent='删除未确认：'+e.message;}
 finally{busy=false;updateHistorySelection();}
}
if($('historyTaskRefresh'))$('historyTaskRefresh').onclick=refreshHistoryTaskRows;
for(const id of ['historyTaskQuery','historyTaskDays','historyTaskType'])if($(id))$(id)[id==='historyTaskQuery'?'oninput':'onchange']=()=>{renderHistoryTaskRows();};
if($('historySelectAll'))$('historySelectAll').onclick=()=>{resourceSelectVisible(historyTaskSelection,historyTaskVisible,'id');renderHistoryTaskRows();};
if($('historyInvert'))$('historyInvert').onclick=()=>{resourceSelectVisible(historyTaskSelection,historyTaskVisible,'id',true);renderHistoryTaskRows();};
if($('historyClearSelection'))$('historyClearSelection').onclick=()=>{historyTaskSelection.clear();renderHistoryTaskRows();};
if($('historyDeleteScope'))$('historyDeleteScope').onchange=updateHistorySelection;
if($('historyDeleteTasks'))$('historyDeleteTasks').onclick=removeSelectedHistoryTasks;
if($('previewSelectAll'))$('previewSelectAll').onclick=()=>{resourceSelectVisible(previewHistorySelection,previewHistoryVisible,'id');renderPreviewHistory();};
if($('previewInvert'))$('previewInvert').onclick=()=>{resourceSelectVisible(previewHistorySelection,previewHistoryVisible,'id',true);renderPreviewHistory();};
if($('previewClearSelection'))$('previewClearSelection').onclick=()=>{previewHistorySelection.clear();renderPreviewHistory();};
if($('previewDeleteScope'))$('previewDeleteScope').onchange=updatePreviewSelection;
if($('previewDeleteTasks'))$('previewDeleteTasks').onclick=removeSelectedPreviewHistory;
document.querySelector('[data-workspace-tab="history"]')?.addEventListener('click',()=>{if(loaded&&!busy)void refreshHistoryTaskRows();});

async function openSearches(recover=false,{aggregate=false,confirmed=false,closeConfirmedEmpty=false}={}){
 if(busy||!loaded)return status('请等待初始化或保存');
 const query=$('keyword').value;
 let plan,rows;
 if(recover){plan=makePlan();if(!plan)return;rows=plan.filter(x=>x.status==='ready');}
 else{
  if(!ResourceSearchScope.validateSnapshot(searchPlan,query,searchSelectionKey(),searchPlanQuery,searchPlanSelection))return status('搜索计划已过期；请重新生成后再打开。');
  plan=searchPlan;try{rows=ResourceSearchScope.dispatchRows(plan,searchTargets);}catch(e){return status('搜索选择无效，未派发：'+e.message);}
 }
 if(!rows.length)return status('没有已配置的搜索');
 if(recover&&rows.length!==1)return status('请选择一个待复核站点并输入原关键词');
 if(rows.length>(aggregate&&!recover?ResourceBookmarkDispatch.MAX_TARGETS:10))return status(aggregate?'聚合搜索最多30站，请缩小范围。':'兼容打开入口最多10站，请使用聚合搜索处理更多站点。');
 if(!recover&&!confirmed){const fallbackCount=rows.filter(x=>x.searchMode==='google-site').length;if(!confirm('打开 '+rows.length+' 个网站搜索？其中 '+fallbackCount+' 个使用 Google site: 定向搜索（只打开 Google 结果页）；其余原生搜索按已部署规则执行。'))return;}
 const treeSelection=searchSelectionKey();
 const targetSelection=ResourceSearchScope.selectionKey(new Set(rows.map(row=>row.id)));
 const selectionSignature=JSON.stringify([treeSelection,targetSelection]);
 let dispatch;
 try{dispatch=ResourceBookmarkDispatch.build(rows,query,selectionSignature,crypto.randomUUID());}
 catch(error){return status('搜索计划无效，未派发：'+String(error?.message||error));}
 if(aggregate)beginAggregate(dispatch);
 busy=true;
 try{
 const admission=await startBookmarkSearchHistory(dispatch,query);
 if(!admission.dispatch){const reason='搜索任务历史未能建立，未打开任何网站。'+(admission.error?' '+admission.error:'');if(aggregate)finishAggregate(dispatch.searchTaskId,reason,{terminal:true});return status(reason+' 请检查历史后重试。');}
 const historyStarted=admission.historyStarted;
 if(aggregate&&aggregateRun?.taskId===dispatch.searchTaskId)aggregateRun.historyStarted=historyStarted;
 let historyUpdated=false;
 const isCurrent=()=>{
  if(aggregate&&(aggregateRun?.taskId!==dispatch.searchTaskId||aggregateRun.cancelRequested))return false;
  if($('keyword').value!==query||searchSelectionKey()!==treeSelection)return false;
  if(recover){
   const fresh=makePlan();if(!fresh)return false;
   return ResourceBookmarkDispatch.matches(dispatch,fresh.filter(row=>row.status==='ready'),query,selectionSignature);
  }
  if(!ResourceSearchScope.validateSnapshot(searchPlan,query,searchSelectionKey(),searchPlanQuery,searchPlanSelection))return false;
  let currentRows;try{currentRows=ResourceSearchScope.dispatchRows(searchPlan,searchTargets);}catch{return false;}
  const currentSignature=JSON.stringify([searchSelectionKey(),ResourceSearchScope.selectionKey(searchTargets)]);
  return currentSignature===selectionSignature&&ResourceBookmarkDispatch.matches(dispatch,currentRows,query,selectionSignature);
 };
  const previews=new Map();
  const result=await ResourceBookmarkDispatch.dispatch(dispatch,{
   isCurrent,concurrency:aggregate&&!recover?2:1,
   onSettled:(outcome,target)=>{
    if(!aggregate)return;
    if(outcome.status==='completed')updateAggregate(dispatch.searchTaskId,target.id,'verified',outcome.value.sample.items);
    else if(outcome.status==='opened'){
     const p=previews.get(target.id);
     updateAggregate(dispatch.searchTaskId,target.id,aggregatePreviewState(p),p?.items||null,p?.error||(Array.isArray(p?.items)&&!p.items.length?'已确认搜索无结果':''));
    }else updateAggregate(dispatch.searchTaskId,target.id,outcome.status==='failed'?'failed':'stale',null,outcome.error||'');
   },
   admit:(target,run)=>JingSouNetworkAdmission.run(chrome.storage.local,navigator.locks,'resource:bookmark:'+dispatch.requestId+':'+target.id,run,{current:isCurrent,wait:aggregate&&!recover}),
   execute:async target=>{
    const assertCurrent=()=>{if(!isCurrent())throw Error('搜索计划或已选网站发生变化');};
    assertCurrent();
    await assertBase();assertCurrent();
    const row=rows.find(item=>item.id===target.id);
    if(!row)throw Error('目标网站已失效');
    if(aggregate)updateAggregate(dispatch.searchTaskId,target.id,'searching');
    if(target.searchMode==='google-site'){
     const activated=new Set(),track=info=>activated.add(info.tabId);
     const tracking=aggregate&&closeConfirmedEmpty&&!!chrome.tabs.onActivated?.addListener&&!!chrome.tabs.onActivated?.removeListener;
     if(tracking)chrome.tabs.onActivated.addListener(track);
     try{
      const tab=await chrome.tabs.create({url:row.url,active:false});
      if(aggregate){
       try{
        const site=ResourceHub.flatten(tree).find(n=>n.id===row.id);
        const items=await readGoogleSitePreview(tab.id,row,site,assertCurrent,{onBound:binding=>{if(aggregateRun?.taskId===dispatch.searchTaskId)aggregateRun.bindings.set(target.id,{...binding,searchMode:'google-site'});}});
        assertCurrent();
        const receipt=aggregateRun?.taskId===dispatch.searchTaskId?aggregateRun.bindings.get(target.id):null;
        const closed=items.length===0&&tracking&&await closeConfirmedEmptyGoogle({tab,receipt,site,enabled:true,wasActivated:()=>activated.has(tab.id),checkCurrent:assertCurrent});
        assertCurrent();
        if(closed&&aggregateRun?.taskId===dispatch.searchTaskId)aggregateRun.bindings.delete(target.id);
        previews.set(target.id,{items,...(closed?{error:'已确认搜索无结果；按本次设置关闭后台定向页'}:{})});
       }catch(e){assertCurrent();previews.set(target.id,{error:String(e.message||e).slice(0,180),errorCode:e.code==='GOOGLE_PREVIEW_TIMEOUT'?e.code:''});}
      }
      return {dispatchStatus:'opened',searchTaskId:dispatch.searchTaskId,targetRunId:target.targetRunId,tabId:tab.id,searchMode:'google-site'};
     }finally{if(tracking)chrome.tabs.onActivated.removeListener(track);}
    }
    const action=await ResourceAdaptive.formalWorkflowForm(chrome.storage.local,row,rules[row.id],collectRules[row.id],query);
    assertCurrent();
    if(!action)throw Error('该站点没有可执行的正式关键词搜索规则；请先配置站内搜索规则，或明确选择 Google site: 定向搜索。');
    const sample=await runFormalSearch(row,query,action,{recover,admitted:true,searchTaskId:dispatch.searchTaskId,targetRunId:target.targetRunId,checkInputs:assertCurrent,onBound:binding=>{if(aggregate&&aggregateRun?.taskId===dispatch.searchTaskId)aggregateRun.bindings.set(target.id,{...binding,searchMode:'native',url:row.url,action:structuredClone(action)});}});
    assertCurrent();
    return {dispatchStatus:'verified',searchTaskId:dispatch.searchTaskId,targetRunId:target.targetRunId,searchMode:'native',sample};
   }
  });
  if(aggregate)for(const target of dispatch.targets){const outcome=result.results.find(x=>x.id===target.id);if(outcome?.status==='failed'||outcome?.status==='stale'||!outcome)updateAggregate(dispatch.searchTaskId,target.id,outcome?.status==='failed'?'failed':'stale',null,outcome?.error||'未派发');}
  const failures=result.results.filter(item=>item.status==='failed').map(item=>{
   const target=dispatch.targets.find(row=>row.id===item.id);
   return (target?.title||item.id)+'：'+String(item.error||'未确认').slice(0,160);
  });
  const {targets:historyTargets,status:historyStatus}=ResourceBookmarkDispatch.historyReceipt(dispatch,result);
 if(historyStarted)try{const ack=await chrome.runtime.sendMessage({type:'bookmarkSearchHistoryUpdate',searchTaskId:dispatch.searchTaskId,status:historyStatus,targets:historyTargets});historyUpdated=ack?.ok===true&&ack.updated===true;}catch{}
 if(aggregate&&aggregateRun?.taskId===dispatch.searchTaskId){aggregateRun.historyUpdated=historyUpdated;aggregateRun.outcomes=new Map(result.results.map(x=>[x.id,x]));}
 let previewSaved=false;
 const previewTargets=aggregate&&!result.stopped?dispatch.targets.filter(t=>result.results.some(r=>r.id===t.id&&r.status==='opened')&&previews.get(t.id)?.items?.length&&t.sourceOrigin).map(t=>({id:t.id,targetRunId:t.targetRunId,sourceOrigin:t.sourceOrigin,items:previews.get(t.id).items})):[];
 if(historyStarted&&historyUpdated&&previewTargets.length)try{const ack=await chrome.runtime.sendMessage({type:'bookmarkSearchPreviewSave',searchTaskId:dispatch.searchTaskId,targets:previewTargets});previewSaved=ack?.ok===true&&ack.updated===true;}catch{}
 if(aggregate&&aggregateRun?.taskId===dispatch.searchTaskId)aggregateRun.previewNote=previewTargets.length?(previewSaved?'定向链接快照已保存至搜索历史。':'定向链接仅本次会话可见（历史关闭或保存未确认）。'):'';
 const handoff=bookmarkCollectionHandoff(dispatch,result,query,historyStarted,historyUpdated),context=handoff.context;
 try{
  // Disabled history must not persist a new keyword through the collection handoff.
  const storedContext=historyStarted?context:{searchTaskId:dispatch.searchTaskId,targets:[],historyDisabled:true};
  await chrome.storage.local.set({resourceBookmarkSearchContext:storedContext});
  const read=(await chrome.storage.local.get('resourceBookmarkSearchContext')).resourceBookmarkSearchContext;
  if(!same(read,storedContext))throw Error('书签搜索上下文回读不一致');
  activeBookmarkSearch=handoff.samples?{...context,samples:handoff.samples}:null;
 }catch{activeBookmarkSearch=null;}
 if(aggregate&&result.stopped&&aggregateRun?.taskId===dispatch.searchTaskId){
  if(aggregateRun.cancelRequested){aggregateRun.message='本次搜索已停止；已核验结果仅保留当前视图，不自动启动正式采集。';renderAggregate();}
  else{aggregateRun.batches.clear();for(const t of aggregateRun.targets){t.state='stale';t.count=0;}finishAggregate(dispatch.searchTaskId,'搜索范围已变化，未保留本次未完成预览。');}
 }
 status((recover?'原结果页只读复核：':'书签搜索派发：')+'已验证 '+result.completed+'，仅打开 '+result.opened+'，失败 '+result.failed+' / '+result.total+'；任务 '+dispatch.searchTaskId.slice(0,8)+'；共享 FIFO。'+(result.stopped?' 搜索计划变化，已停止后续派发。':'')+(failures.length?' 未确认（不自动重试）：'+failures.join('；'):'')+'；历史记录：'+(historyStarted&&historyUpdated?'已同步':historyStarted?'已创建、结果更新待确认':'已关闭，本次仅搜索、不建立图库采集交接'));
 if(aggregate){const stopped=result.stopped||aggregateRun?.taskId!==dispatch.searchTaskId||aggregateRun.cancelRequested===true;return {taskId:dispatch.searchTaskId,stopped,canCollect:!stopped&&activeBookmarkSearch?.searchTaskId===dispatch.searchTaskId};}
 }finally{busy=false;if(aggregate&&aggregateRun?.taskId===dispatch.searchTaskId){aggregateRun.dispatching=false;if(aggregateRun.cancelRequested)aggregateRun.message='本次后续派发已停止；保留当前视图中已核验结果。';renderAggregate();}}
}
$('open').onclick=()=>openSearches();
if($('recoverFormalSearch'))$('recoverFormalSearch').onclick=()=>openSearches(true);
(async()=>{try{
 const saved=(await chrome.storage.local.get(KEY))[KEY];snapshot=saved??null;snapshotKnown=true;pendingTask=await readPending();renderPending();
 if(saved!==undefined&&saved!==null){try{const checked=ResourceCatalog.library({tree:saved.tree,rules:saved.rules??{},collectRules:saved.collectRules??{},collection:saved.collection??null},ResourceHub,ResourceCollector,true);for(const r of Object.values(checked.collectRules))ResourceCollector.validateSelectors(r,document);({tree,rules,collectRules,collection}=checked);}catch(e){throw Error('已保存资源库或规则损坏，已禁止写入；可导入有效备份：'+e.message);}if(collection){catalog=ResourceCatalog.aggregate(collection.batches);showContext();renderCatalog();}}
 busy=true;try{await drainHistory();let receiptRecovery;try{receiptRecovery=await drainBookmarkCollectionReceipt(chrome.storage.local,message=>chrome.runtime.sendMessage(message),navigator.locks,BOOKMARK_RECEIPT);}catch(e){receiptRecovery={status:'pending',error:e.message};}if(receiptRecovery.status==='pending')status('资源库已载入；书签采集历史回执待补偿：'+receiptRecovery.error);loaded=true;render();historyControls();await renderHealth();}finally{busy=false;historyControls();}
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
if($('multiRuleReview'))$('multiRuleReview').onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file||busy||!loaded)return;busy=true;const out=$('multiRuleReviewStatus'),list=$('multiRuleReviewList');list.replaceChildren();try{if(file.size>ResourceAdaptive.MULTI_LIMIT)throw Error('规则包超限');const text=await file.text(),raw=JSON.parse(text),workflow=raw?.format===ResourceAdaptive.WORKFLOW_FORMAT?ResourceAdaptive.parseWorkflowForReview(text):null;if(workflow){for(const step of workflow.stages){const op=workflow.executionPlan?.stages.find(o=>o.stage===step.id)||workflow.operations.find(o=>o.stage===step.id);const executorNames={'read-only-entry-preflight':'只读入口核验','native-details-verifier':'原生展开核验','same-origin-get-template':'同源 GET 执行器','native-get-form':'原生 GET 表单','native-post-form':'原生 POST 表单','result-sample-verifier':'结果样本核验','resource-collector':'统一结果采集器','bounded-numeric-pagination':'有界数字分页','bounded-scroll':'有界滚动','publisher-image-verifier':'来源图片核验','learned-image-upload':'学习上传执行器','learned-upload-result-verifier':'上传结果核验','learned-upload-result-collector':'上传结果采集器','learned-image-source-verifier':'图片来源核验','pause-manual-review':'暂停并人工恢复','manual-review':'人工审核'};list.append(elem('p',step.id+' · '+step.state+(workflow.pack.version>=2&&op?' · '+op.action+' · 执行器 '+(executorNames[op.executor]||op.executor)+' · 控件候选 '+(op.refs?.length||0)+' · '+(op.execution==='existing-verifier'?'原核验流程':'人工审核'):'')));}if(workflow.observations.length)list.append(elem('p','人工前后状态观察 '+workflow.observations.length+' 组；非执行回执或成功认证。'));if(workflow.legacyReview){const old=workflow.legacyReview;list.append(elem('p','旧版 V6 资料：'+old.sessions.length+' 份动作会话，'+old.annotations.length+' 份人工样本。原记录保留，不继承审核结论。'));for(const sample of old.annotations)list.append(elem('p',sample.step+' · r'+sample.revision+' · '+sample.verdict+'；预期：'+sample.expectedOutcome+'；实际：'+sample.actualOutcome+(sample.failureReason?'；失败原因：'+sample.failureReason:'')));out.textContent='旧版 V6 资料仅供人工审核：请在学习台重新确认八步并保存新修订；未访问网站、未部署。';return;}if(!workflow.projection){out.textContent='八步草稿仅供人工审核：'+workflow.reasons.join('；');return;}const limits=workflow.pack.rule?.publisherImageLimit;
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
async function recheckRulePages(documents,rule,check=null){const samples=[];for(const prior of documents){if(check&&await check()!==true)throw Error('核验规则或授权已变化');samples.push((await captureRuleSample(prior.url,rule,prior,prior.id,{check})).items);if(check&&await check()!==true)throw Error('核验规则或授权已变化');}return samples;}
function renderCollector(){
 const root=$('collectRules');root.replaceChildren();
 for(const site of selectedEditorSites()){
  const d=elem('details'),title=elem('summary',site.title),fields={};d.className='resource-site-collector-rule';d.dataset.siteId=site.id;d.append(title);
  for(const k of ['card','title','link','cover','identifier','exclude','scopedRoot','scopedFrameUrl']){const i=elem('input');i.placeholder=k;i.value=collectRules[site.id]?.[k]||'';fields[k]=i;d.append(i);}
  const type=elem('select');for(const k of ResourceCatalog.types){const o=elem('option',({book:'书籍',film:'视频',music:'音乐',ppt:'PPT',paper:'文章/论文',model:'模型',software:'软件',image:'图片',other:'其他'})[k]||k);o.value=k;type.append(o);}type.value=collectRules[site.id]?.type||'other';d.append(type);
  const pageLabel=elem('label','可选分页（固定数字查询参数；默认仅采一页）'),pageParam=elem('input'),pageCount=elem('select');pageParam.placeholder='例如 page（须存在于搜索模板）';pageParam.value=collectRules[site.id]?.pagination?.param||'';pageParam.setAttribute('aria-label','分页参数');pageCount.setAttribute('aria-label','最多采集页数');
  for(const n of [1,2,3]){const o=elem('option',n+' 页');o.value=String(n);pageCount.append(o);}pageCount.value=String(collectRules[site.id]?.pagination?.pages||1);pageLabel.append(pageParam,pageCount);d.append(pageLabel);
  const scrollLabel=elem('label','有界动态滚动规则（双页面实际滚动核验）'),learnedScroll=elem('input');learnedScroll.type='checkbox';let draftScrollPlan=collectRules[site.id]?.scrollPlan||{steps:4,delay:400};learnedScroll.checked=!!collectRules[site.id]?.scrollPlan;scrollLabel.append(learnedScroll);d.append(scrollLabel);const metaBox=elem('details'),metaInputs={};metaBox.append(elem('summary','可选资源元数据 CSS 选择器'));for(const k of ResourceCollector.metadataFields){const label=elem('label',k),i=elem('input');i.placeholder='metadata.'+k;i.value=collectRules[site.id]?.metadata?.[k]||'';metaInputs[k]=i;label.append(i);metaBox.append(label);}d.append(metaBox);
  let draftNextSelector=collectRules[site.id]?.pagination?.nextSelector,draftPublisherImages=collectRules[site.id]?.publisherImageLimit,draftSearchReceipt=collectRules[site.id]?.searchReceipt;
  function readRule(){const raw={...Object.fromEntries(Object.entries(fields).map(([k,i])=>[k,i.value])),type:type.value,metadata:Object.fromEntries(Object.entries(metaInputs).filter(([,i])=>i.value.trim()).map(([k,i])=>[k,i.value]))};if(learnedScroll.checked)raw.scrollPlan=draftScrollPlan;if(Number(pageCount.value)>1)raw.pagination={param:pageParam.value.trim(),pages:Number(pageCount.value),...(draftNextSelector?{nextSelector:draftNextSelector}:{})};if(draftPublisherImages)raw.publisherImageLimit=draftPublisherImages;if(draftSearchReceipt)raw.searchReceipt=draftSearchReceipt;return ResourceCollector.validateSelectors(ResourceCollector.rule(raw),document);}
  let learningDraft=null,draftRequired=false,proof=null,pairReview=null;const previewBox=elem('div');previewBox.className='rule-preview';const invalidate=()=>{proof=null;previewBox.replaceChildren();};const markDraft=()=>{draftRequired=true;invalidate();};for(const i of [...Object.values(fields),...Object.values(metaInputs),type,pageParam,pageCount,learnedScroll])i.addEventListener('input',invalidate);
  const save=elem('button','保存采集规则');save.onclick=async()=>{if(busy||!loaded)return;busy=true;try{const v=readRule();const checkPair=async()=>{if(!pairReview)return;if(!v.cover||v.card!==pairReview.cardSelector||v.scopedRoot||v.scopedFrameUrl||v.type!=='image'||!rules[site.id]||!selected.has(site.id))throw Error('双样本草稿须保留审核卡片、填写标题链接封面并配置同源搜索模板');JingSouImageCandidateHandoff.verifyCardPairPages(pairReview,[$('keyword').value,second.value].map(q=>ResourceHub.searchUrl(site,rules[site.id],q)));const fresh=await JingSouImageCandidateHandoff.readCardPairReview(chrome.storage.local,JSON.stringify(pairReview),new URL(site.url).origin+'/');if(!same(fresh,pairReview))throw Error('双样本审核证据已变化');};await checkPair();if(v.pagination?.nextSelector||v.publisherImageLimit||v.searchReceipt)throw Error('来源图片、下一页链接或搜索回执配置须通过正式行为链部署');if(v.pagination){const probe=ResourceHub.searchUrl(site,rules[site.id],'page-validation');ResourceCollector.pageUrls(probe,v,rules[site.id]);}const mustVerify=draftRequired||!!(v.pagination||v.scopedRoot||v.scrollPlan||collectRules[site.id]?.scopedRoot||collectRules[site.id]?.scrollPlan)&&!same(v,collectRules[site.id]);const receipt=proof;const checkProof=async()=>{await checkPair();if(!receipt||receipt!==proof||!d.isConnected||receipt.key!==JSON.stringify(readRule())||receipt.key!==JSON.stringify(v)||v.scrollPlan&&!receipt.scrollVerified||receipt.first!==$('keyword').value||receipt.second!==second.value||receipt.template!==rules[site.id])throw Error('草稿需先通过当前规则的双页面核验');const liveSamples=await recheckRulePages(receipt.documents,v);if(pairReview)JingSouImageCandidateHandoff.verifyCardPairCovers(liveSamples.slice(0,2));await checkPair();if(receipt!==proof||receipt.key!==JSON.stringify(readRule())||receipt.first!==$('keyword').value||receipt.second!==second.value||receipt.template!==rules[site.id]||!d.isConnected)throw Error('核验输入已变化');};if(mustVerify){await checkProof();if(!confirm('保存已核验的采集草稿为本站正式规则？保留原版本快照。'))return;}const next={...collectRules,[site.id]:v},plan=ResourceAdaptive.manualRevisionPlan(site,rules[site.id],collectRules[site.id],v);const deploy=()=>commit({tree,rules,collectRules:next,collection},null,false,false,plan,mustVerify?checkProof:null);if(mustVerify){await navigator.locks.request(ResourceAdaptive.KEY,async()=>{const latest=(await chrome.storage.local.get(ResourceAdaptive.KEY))[ResourceAdaptive.KEY];if(ResourceAdaptive.rejectedForDeployment(latest,site.url,v))throw Error('存在本站人工反例，请先明确修正经验');await deploy();});}else await deploy();collectRules=next;draftRequired=false;proof=null;pairReview=null;status('采集规则已保存');await renderHealth();}catch(e){invalidate();status('未保存：'+e.message);}finally{busy=false;}};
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
   if(pairReview){if(r.card!==pairReview.cardSelector||!r.cover||r.scopedRoot||r.scopedFrameUrl||r.type!=='image')throw Error('双样本草稿须保留顶层图片卡片及封面');JingSouImageCandidateHandoff.verifyCardPairPages(pairReview,urls);}
   if(!await chrome.permissions.request({origins:[new URL(urls[0]).origin+'/*']}))throw Error('未授权核验');
   const assertInput=()=>{if(!d.isConnected||$('keyword').value!==first||second.value!==other||JSON.stringify(readRule())!==key||rules[site.id]!==template)throw Error('核验输入已变化');};
   const {samples,documents,evidence,extra,scrollVerified}=await verifyRulePages(site,template,r,first,other,()=>{assertInput();return true;});
   assertInput();const liveSamples=await recheckRulePages(documents,r);if(pairReview)JingSouImageCandidateHandoff.verifyCardPairCovers(liveSamples.slice(0,2));assertInput();
   for(let i=0;i<2;i++){previewBox.append(elem('p','样本 '+(i+1)+'：'+evidence[i].count+' 条不同资源'));for(const item of samples[i].slice(0,3))previewBox.append(elem('p',item.title+' · '+item.url));}
   proof={first,second:other,key,template,documents,scrollVerified};status('双页面采集核验通过'+(scrollVerified?'，两次实际滚动增长已核验':'')+(extra?'，额外分页 '+extra+' 页通过':'')+'；未保存规则，不代表全站验收');
  }catch(e){previewBox.replaceChildren();status('双页面核验失败：'+e.message);}finally{busy=false;}};d.append(verifyRule);
  const termInput=elem('input');termInput.placeholder='人工词条（可选，逗号分隔，例如景观、标题）';termInput.maxLength=600;termInput.setAttribute('aria-label','人工经验词条');d.append(termInput);const readTerms=()=>ResourceAdaptive.terms(termInput.value.split(/[,，、]/).map(x=>x.trim()).filter(Boolean));
  const recall=elem('button','按词条调回本站规则草稿');recall.onclick=async()=>{if(busy||!loaded||!d.isConnected)return;busy=true;previewBox.replaceChildren();try{const labels=readTerms(),raw=(await chrome.storage.local.get(ResourceAdaptive.KEY))[ResourceAdaptive.KEY];if(!d.isConnected)return;const rows=ResourceAdaptive.recall(raw,site.url,labels);if(!rows.length){previewBox.append(elem('p','无匹配的本站正向经验；不使用其他网站规则。'));return;}for(const row of rows){const r=ResourceCollector.validateSelectors(row.rule,document),line=elem('div');line.append(elem('p',row.id+' · '+(row.terms.join('、')||'未分类')+' · '+r.card));const use=elem('button','填入草稿（不保存）');use.onclick=()=>{if(busy||!d.isConnected||!line.isConnected)return;markDraft();pairReview=null;learningDraft=null;for(const [k,i] of Object.entries(fields))i.value=r[k]||'';for(const [k,i] of Object.entries(metaInputs))i.value=r.metadata?.[k]||'';type.value=r.type||'other';pageParam.value=r.pagination?.param||'';pageCount.value=String(r.pagination?.pages||1);draftNextSelector=r.pagination?.nextSelector;draftPublisherImages=r.publisherImageLimit;draftSearchReceipt=r.searchReceipt;draftScrollPlan=r.scrollPlan||{steps:4,delay:400};learnedScroll.checked=!!r.scrollPlan;learnedScroll.dispatchEvent(new Event('input'));previewBox.replaceChildren();status('本站历史草稿已填入；请重新预检，不是正式规则。');};line.append(use);previewBox.append(line);}}catch(e){status('经验检索失败：'+e.message);}finally{busy=false;}};d.append(recall);
  const transfer=elem('button','跨站词条规则参考（仅草稿）');transfer.onclick=async()=>{if(busy||!loaded||!d.isConnected)return;busy=true;previewBox.replaceChildren();try{const labels=readTerms(),inputs=[...Object.values(fields),...Object.values(metaInputs),type,pageParam,pageCount,termInput],snapshot=JSON.stringify(inputs.map(i=>i.value));if(!labels.length)throw Error('请先输入词条');const raw=(await chrome.storage.local.get(ResourceAdaptive.KEY))[ResourceAdaptive.KEY];if(!d.isConnected||JSON.stringify(inputs.map(i=>i.value))!==snapshot)throw Error('草稿已变化，请重试');const rows=ResourceAdaptive.transferDrafts(raw,site.url,labels);if(!rows.length){previewBox.append(elem('p','没有可参考的跨站正向规则（含反例冲突排除）。'));return;}for(const row of rows){const r=ResourceCollector.validateSelectors(row.rule,document),line=elem('div');line.append(elem('p',r.card+' · '+row.donors.length+' 个参考站点 · '+row.conflicts+' 个冲突站点'));for(const donor of row.donors.slice(0,5))line.append(elem('p',donor.site+' · '+donor.id));const use=elem('button','引用选择器为草稿（不含分页）');use.onclick=()=>{if(busy||!d.isConnected||!line.isConnected)return;if(JSON.stringify(inputs.map(i=>i.value))!==snapshot){status('草稿已变化，请重新检索跨站经验');return;}markDraft();pairReview=null;learningDraft=null;for(const [k,i] of Object.entries(fields))i.value=r[k]||'';for(const [k,i] of Object.entries(metaInputs))i.value=r.metadata?.[k]||'';type.value=r.type||'other';pageParam.value='';pageCount.value='1';draftNextSelector=undefined;draftPublisherImages=undefined;draftSearchReceipt=undefined;draftScrollPlan={steps:4,delay:400};learnedScroll.checked=false;learnedScroll.dispatchEvent(new Event('input'));previewBox.replaceChildren();status('跨站选择器已填入草稿，未保存；请在本站双页面核验。');};line.append(use);previewBox.append(line);}}catch(e){status('跨站经验参考失败：'+e.message);}finally{busy=false;}};d.append(transfer);
  const learnPage=elem('button','识别下一页规则（只读）');learnPage.onclick=async()=>{if(busy||!loaded||!d.isConnected)return;busy=true;previewBox.replaceChildren();try{const keyword=$('keyword').value,template=rules[site.id],url=ResourceHub.searchUrl(site,template,keyword),before=[pageParam.value,pageCount.value];if(!await chrome.permissions.request({origins:[new URL(url).origin+'/*']}))throw Error('未授权');const tab=uniqueResultTab(await chrome.tabs.query({}),url),result=await ResourceCollector.executeBound(chrome,tab.id,url,JingSouSearchContinuation.inspectLinks,[url]);if(!d.isConnected||$('keyword').value!==keyword||rules[site.id]!==template||pageParam.value!==before[0]||pageCount.value!==before[1])throw Error('分页上下文已变化');const candidate=JingSouSearchContinuation.learnNumericPage(url,result.result,template);if(!candidate)throw Error('未发现唯一、固定步长+1且与搜索模板一致的下一页链接；保留现有规则');markDraft();pageParam.value=candidate.param;pageCount.value=String(candidate.pages);draftNextSelector=undefined;learningDraft=null;status('分页候选已填入草稿（2页）；需预检及手动保存，未执行翻页。');}catch(e){status('翻页识别失败：'+e.message);}finally{busy=false;}};d.append(learnPage);
  // Reuse the existing single-site editor, live dual-page verifier and journal.
  // This entry never saves, visits a site or executes a rule.
  const pairLoad=elem('button','导入双样本结果卡审核草稿'),pairFile=elem('input');
  pairFile.type='file';pairFile.accept='.json,application/json';pairFile.hidden=true;
  pairFile.setAttribute('aria-label','双样本结果卡审核草稿');
  pairLoad.onclick=()=>{if(!busy&&loaded)pairFile.click();};
  pairFile.onchange=async()=>{
   const file=pairFile.files?.[0];pairFile.value='';if(!file||busy||!loaded)return;
   busy=true;
   const inputs=[...Object.values(fields),...Object.values(metaInputs),type,pageParam,pageCount,learnedScroll,termInput];
   const snapshot=()=>JSON.stringify(inputs.map(i=>[i.value,i.checked]));
   const before=snapshot(),template=rules[site.id];
   try{
    if(file.size>65536||!template||!selected.has(site.id))throw Error('须选择已配置搜索模板的本站；审核草稿不得超过64 KiB');
    const source=new URL(ResourceHub.searchUrl(site,template,'card-review-validation')).origin+'/';
    const pair=await JingSouImageCandidateHandoff.readCardPairReview(chrome.storage.local,await file.text(),source);
    JingSouImageCandidateHandoff.verifyCardPairPages(pair,['card-review-validation','card-review-validation-2'].map(q=>ResourceHub.searchUrl(site,template,q)));
    document.querySelector(pair.cardSelector);
    const current=()=>d.isConnected&&selected.has(site.id)&&rules[site.id]===template&&snapshot()===before;
    if(!current())throw Error('站点或草稿已变化');
    if(!confirm('仅引用同源结果卡候选；清除本编辑草稿中的旧字段、分页、滚动与特殊行为配置，重新填写标题、链接、封面并双页面核验。现有正式规则不修改。'))return;
    if(!current())throw Error('站点或草稿已变化');
    markDraft();learningDraft=null;pairReview=pair;
    for(const [k,i] of Object.entries(fields))i.value=k==='card'?pair.cardSelector:'';
    for(const i of Object.values(metaInputs))i.value='';
    type.value='image';pageParam.value='';pageCount.value='1';termInput.value='';
    draftNextSelector=undefined;draftPublisherImages=undefined;draftSearchReceipt=undefined;
    draftScrollPlan={steps:4,delay:400};learnedScroll.checked=false;learnedScroll.dispatchEvent(new Event('input'));
    previewBox.append(elem('p','审核候选：'+pair.cardSelector+'；请填写标题、链接和封面，执行原双页面核验后保存。'));
    status('双样本审核已交接到本站草稿；未部署或访问网页。');
   }catch(e){status('双样本草稿导入失败：'+e.message);}finally{busy=false;}
  };d.append(pairLoad,pairFile);
  const packExport=elem('button','导出本站规则草稿包'),packImport=elem('input'),packLoad=elem('button','导入本站规则草稿包');packImport.type='file';packImport.accept='.json,application/json';packImport.hidden=true;packImport.setAttribute('aria-label','本站规则草稿包');
  packExport.onclick=()=>{if(busy||!loaded)return;try{if(pairReview)throw Error('双样本草稿尚未正式保存，请保留原审核文件并在本站完成双页面核验，不能转为无来源普通草稿');const pack=ResourceAdaptive.makeDraftPack(site.url,readRule(),readTerms()),blob=new Blob([JSON.stringify(pack,null,2)],{type:'application/json'});if(blob.size>ResourceAdaptive.PACK_LIMIT)throw Error('规则包超限');const href=URL.createObjectURL(blob),a=elem('a');a.href=href;a.download=JingSouExportNames.filename('规则草稿',chrome.runtime.getManifest().version);a.click();setTimeout(()=>URL.revokeObjectURL(href),30000);status('已请求下载本站规则草稿包；不修改正式规则');}catch(e){status('草稿包导出失败：'+e.message);}};
  packLoad.onclick=()=>{if(!busy&&loaded)packImport.click();};packImport.onchange=async()=>{const file=packImport.files?.[0];packImport.value='';if(!file||busy||!loaded)return;busy=true;const inputs=[...Object.values(fields),...Object.values(metaInputs),type,pageParam,pageCount,termInput],before=JSON.stringify(inputs.map(i=>i.value));try{if(file.size>ResourceAdaptive.PACK_LIMIT)throw Error('规则包超限');const pack=ResourceAdaptive.parseDraftPack(await file.text(),site.url),r=ResourceCollector.validateSelectors(pack.rule,document);if(!d.isConnected||JSON.stringify(inputs.map(i=>i.value))!==before)throw Error('草稿已变化，请重试');if(r.pagination)ResourceCollector.pageUrls(ResourceHub.searchUrl(site,rules[site.id],'page-validation'),r,rules[site.id]);markDraft();pairReview=null;learningDraft=null;for(const [k,i] of Object.entries(fields))i.value=r[k]||'';for(const [k,i] of Object.entries(metaInputs))i.value=r.metadata?.[k]||'';type.value=r.type||'other';pageParam.value=r.pagination?.param||'';pageCount.value=String(r.pagination?.pages||1);draftNextSelector=r.pagination?.nextSelector;draftPublisherImages=r.publisherImageLimit;draftSearchReceipt=r.searchReceipt;draftScrollPlan=r.scrollPlan||{steps:4,delay:400};learnedScroll.checked=!!r.scrollPlan;learnedScroll.dispatchEvent(new Event('input'));termInput.value=pack.terms.join('、');previewBox.replaceChildren();status('本站规则包已填入草稿；请预检，不会自动保存。');}catch(e){status('草稿包导入失败：'+e.message);}finally{busy=false;}};d.append(packExport,packLoad,packImport);const handoffToken=new URLSearchParams(location.search).get('handoff');if(handoffToken){const receive=elem('button','接收学习器草稿（仅填入本站）');receive.onclick=async()=>{if(busy||!loaded)return;busy=true;try{if(!chrome.storage.session)throw Error('浏览器不支持临时草稿交接');const inputs=[...Object.values(fields),...Object.values(metaInputs),type,pageParam,pageCount,termInput],before=JSON.stringify(inputs.map(i=>i.value)),template=rules[site.id];const current=()=>d.isConnected&&selected.has(site.id)&&rules[site.id]===template&&JSON.stringify(inputs.map(i=>i.value))===before;const key=ResourceAdaptive.HANDOFF_KEY,pack=ResourceAdaptive.readHandoff((await chrome.storage.session.get(key))[key],handoffToken);if(!ResourceAdaptive.handoffSites(pack,[site],rules).length)throw Error('本站未配置同源搜索模板');const r=ResourceCollector.validateSelectors(pack.rule,document);if(r.pagination)ResourceCollector.pageUrls(ResourceHub.searchUrl(site,rules[site.id],'page-validation'),r,rules[site.id]);if(!d.isConnected)throw Error('工作台已变化');if(!confirm('仅填入同源草稿，正式保存前需双页面核验？此临时草稿只能接收一次。'))return;await ResourceAdaptive.consumeHandoff(chrome.storage.session,navigator.locks,handoffToken,async incoming=>{if(!current()||JSON.stringify(incoming)!==JSON.stringify(pack)||ResourceAdaptive.handoffSites(incoming,[site],rules).length!==1)return false;await assertBase();return current();});if(!current())throw Error('草稿已消费，但界面已变化；未填入，需重新发送');markDraft();pairReview=null;learningDraft=null;for(const [k,i] of Object.entries(fields))i.value=r[k]||'';for(const [k,i] of Object.entries(metaInputs))i.value=r.metadata?.[k]||'';type.value=r.type||'other';pageParam.value=r.pagination?.param||'';pageCount.value=String(r.pagination?.pages||1);draftNextSelector=r.pagination?.nextSelector;draftPublisherImages=r.publisherImageLimit;draftSearchReceipt=r.searchReceipt;draftScrollPlan=r.scrollPlan||{steps:4,delay:400};learnedScroll.checked=!!r.scrollPlan;learnedScroll.dispatchEvent(new Event('input'));termInput.value=pack.terms.join('、');status('已接收草稿，尚未保存。');}catch(e){status('草稿交接失败：'+e.message);}finally{busy=false;}};d.append(receive);}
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
   for(const c of candidates){const r=ResourceCollector.validateSelectors(ResourceCollector.rule(c.rule),document);if(!Number.isInteger(c.count)||c.count<2||c.count>200||!Array.isArray(c.samples)||c.samples.length<2||c.samples.length>5||c.samples.some(x=>typeof x.title!=='string'||!ResourceHub.safeUrl(x.url)||new URL(x.url).origin!==new URL(url).origin))continue;const row=elem('div');row.append(elem('p',r.card+' · '+r.title+' · '+c.count+' 条候选'));for(const sample of c.samples)row.append(elem('p',sample.title+' · '+sample.url));const use=elem('button','填入候选（不保存）');use.onclick=()=>{if(busy||!d.isConnected||!row.isConnected||$('keyword').value!==keyword)return;markDraft();pairReview=null;learningDraft=adaptive?{keyword,url,rule:r,tabId:tab.id,documentId:result[0].documentId,samples:c.samples}:null;for(const [k,i] of Object.entries(fields))i.value=r[k]||'';for(const [k,i] of Object.entries(metaInputs))i.value=r.metadata?.[k]||'';type.value=r.type||'other';pageParam.value=r.pagination?.param||'';pageCount.value=String(r.pagination?.pages||1);draftNextSelector=r.pagination?.nextSelector;draftPublisherImages=r.publisherImageLimit;draftSearchReceipt=r.searchReceipt;draftScrollPlan=r.scrollPlan||{steps:4,delay:400};learnedScroll.checked=!!r.scrollPlan;learnedScroll.dispatchEvent(new Event('input'));previewBox.replaceChildren();status('已填入候选，请预检、换关键词复核后手动保存');};row.append(use);if(adaptive){row.append(elem('p','经验排序分 '+c.score+'：本站认可 '+c.local+' / 跨站 '+c.transfer+' / 本站反例 -'+c.negative+' / 冲突站 '+c.conflictingSites+'（非置信度；仍需人工审核）'));for(const [label,decision] of [['记录人工认可','accepted'],['记录误判反例','rejected']]){const feedback=elem('button',label);feedback.onclick=async()=>{if(busy||!row.isConnected||!d.isConnected||$('keyword').value!==keyword)return;busy=true;try{const corrected=decision==='corrected'?readRule():r;const labels=readTerms();if(!confirm('仅保存人工经验及所填词条，不修改网站采集规则。确认？'))return;await verifyAdaptiveFeedback(tab.id,result[0].documentId,url,r,c.samples);if(!row.isConnected||!d.isConnected||$('keyword').value!==keyword||ResourceHub.searchUrl(site,rules[site.id],keyword)!==url)throw Error('学习上下文已变化');const db=await adaptive.record(chrome.storage.local,navigator.locks,{site:url,candidate:r,rule:corrected,decision,terms:labels});await refreshAdaptiveStats();status('经验已记录，共 '+db.entries.length+' 条；未认证或替换采集规则，请重新学习刷新排序');}catch(e){status('经验未确认保存：'+e.message);}finally{busy=false;}};row.append(feedback);}}previewBox.append(row);}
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
 const bookmarkIdentity=row.searchTaskId?{searchTaskId:row.searchTaskId,targetRunId:row.targetRunId}:{};
 if(row.searchTaskId)ResourceCatalog.assertBookmarkSample(row,verified);
 if(row.searchTaskId&&row.targetRunId!==JingSouIdentity.bookmarkTargetRunId(row.searchTaskId,row.id))throw Error('书签采集目标身份不匹配');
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
 if(urls.length===1)return {siteId:row.id,site:row.title,items:await firstPage(),...provenance,...bookmarkIdentity};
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
 }await guarded();return {siteId:row.id,site:row.title,items:[...items.values()],...provenance,...bookmarkIdentity};}finally{if(prefetch)await prefetch;}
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
async function bookmarkContextForCollection(query,siteIds,expectedSearchTaskId=null){
 // The durable history, not a matching keyword or the first matching row,
 // authorizes collection. Reject duplicate aliases and mixed target identities.
 const stored=await chrome.storage.local.get(['resourceBookmarkSearchContext','searchHistory']);
 const history=stored.searchHistory;
 if(!Array.isArray(history)||!Array.isArray(siteIds)||!siteIds.length||new Set(siteIds).size!==siteIds.length)return null;
 const context=activeBookmarkSearch?.query===query?activeBookmarkSearch:stored.resourceBookmarkSearchContext;
 if(!expectedSearchTaskId&&context?.historyDisabled===true)return null;
 const taskId=expectedSearchTaskId||(context?.query===query?context.searchTaskId:null);
 if(!taskId)return null;
 try{
  if(JingSouIdentity.bookmarkSearchTaskId(taskId)!==taskId)return null;
  const matches=history.filter(x=>x?.id===taskId||x?.taskId===taskId||x?.searchTaskId===taskId);
  if(matches.length!==1)return null;
  const record=matches[0],targets=record.bookmarkTargets;
  if(record.bookmarkSearch!==true||record.id!==taskId||record.taskId!==taskId||record.searchTaskId!==taskId||record.value!==query||!['completed','partial','cancelled'].includes(record.status)||!Array.isArray(targets)||!targets.length||targets.length>30)return null;
  const seen=new Set(),targetRunById=new Map();
  for(const target of targets){
   if(!target||seen.has(target.bookmarkId)||target.targetRunId!==JingSouIdentity.bookmarkTargetRunId(taskId,target.bookmarkId))return null;
   seen.add(target.bookmarkId);
   if(target.status==='completed'&&target.searchMode==='native')targetRunById.set(target.bookmarkId,target.targetRunId);
  }
  if(siteIds.some(id=>!targetRunById.has(id)))return null;
  return {searchTaskId:taskId,targetRunById};
 }catch{return null;}
}
async function collectionPlan(query,selection,scrolling,expectedSearchTaskId=null,ignoreBookmarkContext=false){
 let rows=ResourceHub.plan(tree,selection,rules,query,false).filter(x=>x.status==='ready'&&collectRules[x.id]).map(x=>({...x,url:new URL(x.url).href,rule:ResourceCollector.rule(collectRules[x.id])}));
 if(!rows.length||rows.length>30)throw Error('请选择1至30个已配置采集规则的网站');
 const bookmarkContext=ignoreBookmarkContext?null:await bookmarkContextForCollection(query,rows.map(x=>x.id),expectedSearchTaskId);
 // A retry/resume bound to an earlier bookmark search must never silently
 // degrade into an ordinary URL collection if its durable identity is missing.
 if(expectedSearchTaskId&&!bookmarkContext)throw Error('原书签搜索历史或目标身份无法核验，禁止降级为普通采集');
 if(rows.length>10&&!bookmarkContext)throw Error('普通采集最多10站；更大范围必须绑定已核验的聚合搜索任务');
 if(bookmarkContext)rows=rows.map(row=>({...row,searchTaskId:bookmarkContext.searchTaskId,targetRunId:bookmarkContext.targetRunById.get(row.id)}));
 for(const row of rows){if(scrolling&&row.rule.scopedRoot&&!row.rule.scrollPlan)throw Error('嵌套采集不支持顶层滚动，请取消滚动选项');row.pages=ResourceCollector.pageUrls(row.url,row.rule,rules[row.id]);row.workflow=await collectionWorkflowMarker(row);}
 if(rows.reduce((n,x)=>n+x.pages.length-1,0)>(bookmarkContext?30:10))throw Error('本次额外分页超过安全上限（原生聚合30页、普通采集10页），请缩小搜索范围');
 const fullPlan=rows.map(x=>({id:x.id,url:x.url,ruleKey:JSON.stringify({rule:x.rule,scrolling,...(x.workflow?{workflow:x.workflow}:{})}),...(bookmarkContext?{targetRunId:x.targetRunId}:{})}));if(fullPlan.some(x=>x.ruleKey.length>4096))throw Error("采集规则序列化超限");return {rows,fullPlan,searchTaskId:bookmarkContext?.searchTaskId||null};
}
function newTask(mode,query,plan,prior,searchTaskId=null){return ResourceCatalog.task({version:searchTaskId?2:1,mode,base:canonical(snapshot),query,startedAt:new Date().toISOString(),plan,...(searchTaskId?{searchTaskId}:{}),completed:mode==='retry'?prior.batches.map(b=>({id:b.siteId,batch:b})):[]});}
async function executeTask(checkpoint,rows,scrolling,resume,formal=null,verifiedSamples=null,checkInputs=null){
 // Fully staged tasks have no network work: commit only the durable snapshot.
 if(!rows.length)return executeTaskAdmitted(checkpoint,rows,scrolling,resume,formal,verifiedSamples,checkInputs);
 status('等待公共网络任务槽位；未开始采集');
 return JingSouNetworkAdmission.run(chrome.storage.local,navigator.locks,'resource:collection',()=>executeTaskAdmitted(checkpoint,rows,scrolling,resume,formal,verifiedSamples,checkInputs),{current:async()=>{try{checkInputs?.();return loaded&&snapshotKnown&&same((await chrome.storage.local.get(KEY))[KEY]??null,snapshot)&&same(await readPending(),resume?checkpoint:null);}catch{return false;}}});
}
async function executeTaskAdmitted(checkpoint,rows,scrolling,resume,formal=null,verifiedSamples=null,checkInputs=null){
 // The collection lock serializes tasks across resource windows. The data lock
 // protects each durable checkpoint and the final atomic resource commit.
 await navigator.locks.request(KEY+'Collect',async()=>{
  // The FIFO or collection lock may have waited while UI inputs changed.
  checkInputs?.();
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
  }else await writePending(null,checkpoint,checkInputs);
  const priorCount=checkpoint.mode==='retry'?(collection?.batches.length||0):0;
  let healthFailures=0;for(const row of rows){checkInputs?.();let outcome,diagnostic=null;try{const check=()=>{checkInputs?.();return collectionWorkflowCheck(row,checkpoint.query,row.workflow);},verified=verifiedSamples?.[row.id]||null,pageSamples=row.pages.length>1?[]:null;const batch=await collectSite(row,scrolling,check,verified,pageSamples),verifiedImages=new Map();if(row.rule.publisherImageLimit){const urls=[...new Set(batch.items.map(item=>item.url))].slice(0,row.rule.publisherImageLimit);for(const url of urls)verifiedImages.set(url,await readPublisherImage(url,check));batch.items=batch.items.map(item=>verifiedImages.has(item.url)?{...item,publisherImage:verifiedImages.get(item.url).record}:item);}if(verified?.searchReceiptProof)await verified.searchReceiptProof.recheck();if(pageSamples){await recheckRulePages(pageSamples,row.rule,check);if(row.rule.pagination?.nextSelector)for(let i=1;i<pageSamples.length;i++)await checkNextPageLink(pageSamples[i-1],pageSamples[i].url,row.rule,check);}for(const image of verifiedImages.values())await image.recheck();outcome={id:row.id,batch};}catch(e){diagnostic=e?.ruleHealth??null;outcome={id:row.id,error:(row.title+': '+(e?.message||String(e))).slice(0,1024)};}
   checkInputs?.();
   const next=ResourceCatalog.task({...checkpoint,completed:[...checkpoint.completed,outcome]});await writePending(checkpoint,next,checkInputs);checkpoint=next;
   try{const plan=checkpoint.plan.find(p=>p.id===row.id);await saveHealth({siteId:row.id,origin:new URL(plan.url).origin,ruleKey:plan.ruleKey,at:Date.now(),state:outcome.batch?'collected':diagnostic?.status||'unverified-failure',diagnostic});}catch{healthFailures++;}
  }
  checkInputs?.();
  if(checkpoint.completed.length!==checkpoint.plan.length)throw Error('任务仍有未处理站点');
  const batches=checkpoint.completed.filter(o=>o.batch).map(o=>o.batch),errors=checkpoint.completed.filter(o=>o.error!==undefined).map(o=>o.error),successes=batches.length-priorCount;let collectionHistorySaved=null;
  const bookmarkReceipt=bookmarkCollectionReceiptForTask(checkpoint);
  if(successes>0){const next=ResourceCatalog.restore({query:checkpoint.query,requested:checkpoint.plan.length,batches,errors,createdAt:new Date().toISOString(),plan:checkpoint.plan,...(checkpoint.searchTaskId?{searchTaskId:checkpoint.searchTaskId}:{})});if(!next)throw Error('采集快照校验失败');ResourceCatalog.library({tree,rules,collectRules,collection:next},ResourceHub,ResourceCollector);const autoArchive=!!$('autoHistory')?.checked;const verifySources=async()=>{for(const batch of batches){const planned=checkpoint.plan.find(p=>p.id===batch.siteId);await collectionWorkflowCheck(planned,checkpoint.query,JSON.parse(planned.ruleKey).workflow??null);checkInputs?.();}};
   const save=()=>commit({tree,rules,collectRules,collection:next},checkpoint,false,autoArchive,null,verifySources,bookmarkReceipt);
   // Match the deployment lock order: workflow journal -> experience -> hub.
   // Hold the source locks through the final write, not only the last read.
   if(globalThis.ResourceAdaptive)await navigator.locks.request(ResourceAdaptive.WORKFLOW_JOURNAL_KEY,()=>navigator.locks.request(ResourceAdaptive.KEY,save));else await save();collection=next;catalog=ResourceCatalog.aggregate(next.batches);showContext();renderCatalog();if(autoArchive)await drainHistory();
}
  else await writePending(checkpoint,null,checkInputs,bookmarkReceipt);
  if(checkpoint.searchTaskId){try{const receipt=await drainBookmarkCollectionReceipt(chrome.storage.local,message=>chrome.runtime.sendMessage(message),navigator.locks,BOOKMARK_RECEIPT);collectionHistorySaved=receipt.status==='delivered';}catch{collectionHistorySaved=false;}}
  status('本次读取 '+successes+'/'+(checkpoint.plan.length-priorCount)+' 站；'+(successes?'已保存本次结果 '+catalog.length+' 条':'未替换旧结果')+'；'+errors.join('；')+(healthFailures?'；'+healthFailures+' 条诊断历史未确认保存':'')+(collectionHistorySaved===false?(successes?'；资源已保存，但搜索历史的 collected 状态回写未确认':'；本次未产生成功资源批次，搜索历史的失败状态回写未确认'):'')+(collectionHistorySaved===true?'；搜索历史已回写独立 collected 状态':''));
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
  const {rows,fullPlan,searchTaskId}=await collectionPlan(query,new Set(selection),scrolling,null,true),[row]=rows;
  if(!row.workflow)throw Error('请先核验并部署该站的正式搜索规则');
  if(scrolling&&row.pages.length>1)throw Error('正式数字分页请取消滚动采集');
  const action=await ResourceAdaptive.formalWorkflowForm(chrome.storage.local,row,rules[row.id],collectRules[row.id],query);
  if(!action||!same(row.workflow,{source:action.source,revision:action.revision}))throw Error('正式规则修订已变化');
  const message=recover?'复核原正式搜索结果并保存采集？如有已配置的分页或滚动，也会执行。':'实际提交一次已部署的搜索表单，并保存核验后的采集结果？';
  const imageNotice=row.rule.publisherImageLimit?' 还会打开最多 '+row.rule.publisherImageLimit+' 个结果详情页核验来源图片。':'';
  if(!confirm(message+imageNotice)||!confirmPages(rows))return status('已取消采集');
  if(!await chrome.permissions.request({origins:[new URL(row.url).origin+'/*']}))return status('未授权搜索并采集');
  checkInputs();
  const checkpoint=newTask('new',query,fullPlan,null,searchTaskId);
  const sample=await runFormalSearch(row,query,action,{checkInputs,recover,reuseVerified:recover,checkpointGet:true});
  checkInputs();
  await executeTask(checkpoint,rows,scrolling,false,{sample,checkInputs});
 }catch(e){status((recover?'复核并采集未确认：':'搜索并采集未确认：')+e.message+'；请核对搜索现场与待恢复采集记录。');}
 finally{busy=false;}
}
if($('collectFormalSearch'))$('collectFormalSearch').onclick=()=>collectFormalSearch();
if($('recoverFormalCollection'))$('recoverFormalCollection').onclick=()=>collectFormalSearch(true);
async function collectResources(retry=false,{auto=false,expectedTaskId=null}={}){
 if(busy||!loaded)return;
 if(pendingTask!==null)return status('存在未完成采集，请先恢复或放弃');
 const query=$('keyword').value,scrolling=$('scrollCollect').checked,initialSelection=[...selected];
 const checkInputs=()=>{
  if(expectedTaskId)checkAggregateCollection(aggregateRun,expectedTaskId);
  if($('keyword').value!==query||$('scrollCollect').checked!==scrolling||!same([...selected],initialSelection))throw Error('采集参数已变化，请重新发起');
 };
 let selection=new Set(initialSelection),prior=collection,bookmarkContext=null,verifiedSamples=null;
 busy=true;
 try{
  const pendingReceipt=await drainBookmarkCollectionReceipt(chrome.storage.local,message=>chrome.runtime.sendMessage(message),navigator.locks,BOOKMARK_RECEIPT);
  if(pendingReceipt.status==='pending')throw Error('上一次书签采集历史回执尚未确认，已保留补偿记录；本次不启动新采集');
  if(!retry){
   if(expectedTaskId&&activeBookmarkSearch?.searchTaskId!==expectedTaskId)throw Error('聚合任务身份已变化');
   bookmarkContext=activeBookmarkSearch;
   if(!bookmarkContext||bookmarkContext.query!==query){const stored=await chrome.storage.local.get('resourceBookmarkSearchContext');bookmarkContext=stored.resourceBookmarkSearchContext||null;}
   if(bookmarkContext?.query===query&&Array.isArray(bookmarkContext.targets)&&bookmarkContext.targets.length){
    const ids=bookmarkContext.targets.filter(t=>selection.has(t.id)).map(t=>t.id);
    if(!ids.length)throw Error('本次已验证书签搜索目标与当前书签选择没有交集；请恢复对应书签选择');
    if(collection?.searchTaskId===bookmarkContext.searchTaskId)throw Error('本次书签搜索任务已经采集；如有失败站点，请使用原任务重试');
    verifiedSamples=activeBookmarkSearch?.searchTaskId===bookmarkContext.searchTaskId?activeBookmarkSearch.samples:null;
    if(!verifiedSamples||ids.some(id=>!verifiedSamples[id]))throw Error('本次搜索的文档级样本不在当前工作台会话中；请重新执行书签搜索后再采集，禁止从旧标签页猜测接续');
    selection=new Set(ids);
    if(!auto&&!confirm('将只采集本次书签搜索已验证的 '+ids.length+' 个网站，并沿用原 searchTaskId / targetRunId / 文档样本。继续？'))return status('已取消采集');
   }else bookmarkContext=null;
  }else if(prior?.searchTaskId){
   const context=activeBookmarkSearch;
   if(!context||context.searchTaskId!==prior.searchTaskId||!context.samples)throw Error('原书签搜索的文档级样本已不在当前会话；请重新搜索后建立新采集任务，不能盲目重放旧任务');
   if(context.query!==query||!Array.isArray(prior.plan))throw Error('原书签采集查询或计划不一致');
   verifiedSamples=context.samples;
   const eligible=new Set((context.targets||[]).filter(t=>verifiedSamples[t.id]).map(t=>t.id));
   selection=new Set([...prior.plan.map(p=>p.id),...initialSelection.filter(id=>eligible.has(id))]);
  }
  const expectedSearchTaskId=retry?(prior?.searchTaskId||null):(bookmarkContext?.searchTaskId||null);
  const planned=await collectionPlan(query,selection,scrolling,expectedSearchTaskId,!expectedSearchTaskId);
  let {rows,fullPlan}=planned;
  checkInputs();
  if(retry){try{
   if(expectedSearchTaskId){const order=new Map(prior.plan.map((p,i)=>[p.id,i]));fullPlan.sort((a,b)=>(order.get(a.id)??prior.plan.length)-(order.get(b.id)??prior.plan.length));}
   const pending=new Set(ResourceCatalog.retryPlan(prior,query,fullPlan,{extendSearchTaskId:expectedSearchTaskId}).map(x=>x.id));rows=rows.filter(x=>pending.has(x.id));
   if(expectedSearchTaskId)for(const row of rows)ResourceCatalog.assertBookmarkSample(row,verifiedSamples[row.id]);
   const added=fullPlan.length-prior.plan.length;if(added>0&&!confirm('在原任务中明确追加 '+added+' 个已核验站点；保留 '+prior.batches.length+' 个已保存成功批次，不重采成功站。继续？'))return status('已取消原任务补采');
  }catch(e){return status(e.message);}}
  if(!confirmPages(rows))return status('已取消分页采集');
  const origins=[...new Set(rows.map(x=>new URL(x.url).origin+'/*'))];
  if(!(auto?await chrome.permissions.contains({origins}):await chrome.permissions.request({origins})))return status('未授权采集');
  checkInputs();
  await executeTask(newTask(retry?'retry':'new',query,fullPlan,prior,planned.searchTaskId),rows,scrolling,false,null,verifiedSamples,checkInputs);
 }catch(e){status(e.message+'；未确认完成，请核对已保存资源及任务记录；如需恢复请刷新。');}
 finally{busy=false;}
}
$('resumeTask').onclick=async()=>{
 if(busy||!loaded||!pendingTask)return;busy=true;try{
  const task=ResourceCatalog.task(pendingTask);if(!same(task,pendingTask)||task.base!==canonical(snapshot))throw Error('任务记录或原资源库已变化，不能恢复');const sites=new Map(ResourceHub.flatten(tree).map(n=>[n.id,n]));for(const row of task.completed)if(row.batch)ResourceCatalog.assertBatchSource(row.batch,sites.get(row.batch.siteId));
  const flags=task.plan.map(p=>JSON.parse(p.ruleKey).scrolling);if(flags.some(x=>typeof x!=='boolean'||x!==flags[0]))throw Error('恢复任务滚动参数损坏');const scrolling=flags[0],selection=new Set(task.plan.map(p=>p.id));
  const {rows,fullPlan}=await collectionPlan(task.query,selection,scrolling,task.searchTaskId||null,!task.searchTaskId);if(task.mode==='retry'&&task.searchTaskId){const order=new Map(task.plan.map((p,i)=>[p.id,i]));fullPlan.sort((a,b)=>order.get(a.id)-order.get(b.id));}if(!same(fullPlan,task.plan))throw Error('查询、站点或规则已变化，不能恢复');
  if(task.mode==='retry'){ResourceCatalog.retryPlan(collection,task.query,fullPlan,{extendSearchTaskId:task.searchTaskId||null});for(const batch of collection.batches)if(!task.completed.some(o=>o.id===batch.siteId&&same(o.batch,batch)))throw Error('历史成功批次不一致，不能恢复');}
  const done=new Set(task.completed.map(o=>o.id)),remaining=rows.filter(r=>!done.has(r.id));let verifiedSamples=null;if(task.searchTaskId&&remaining.length){const context=activeBookmarkSearch;if(!context||context.searchTaskId!==task.searchTaskId||!context.samples||remaining.some(row=>!context.samples[row.id]))throw Error('原书签搜索的文档级样本已不在当前会话；不能从旧标签页恢复，请重新搜索');verifiedSamples=context.samples;}if(!confirmPages(remaining))return status('已取消恢复');
  const origins=[...new Set(remaining.map(r=>new URL(r.url).origin+'/*'))];if(origins.length&&!await chrome.permissions.request({origins}))return status('未授权恢复');
  selected=selection;$('keyword').value=task.query;$('scrollCollect').checked=scrolling;render();await executeTask(task,remaining,scrolling,true,null,verifiedSamples);
 }catch(e){status('未恢复：'+e.message);}finally{busy=false;}
 if(aggregateRun?.historyStarted&&aggregateRun.historyUpdated&&!busy)await refreshAggregateEvidence();
};
$('discardTask').onclick=async()=>{
 if(busy||!snapshotKnown||pendingTask===null||!confirm('放弃未完成的采集任务？已保存资源不变，未完成记录保留一份本地备份。'))return;busy=true;try{
  await navigator.locks.request(KEY+'Collect',async()=>{await navigator.locks.request(KEY,async()=>{await outbox().reconcile();const current=await readPending();if(!same(current,pendingTask))throw Error('任务已在其他窗口变化，请刷新');await setAndVerify({[PENDING+'Discarded']:current,[PENDING]:null});pendingTask=null;});});renderPending();status('已放弃未完成任务，原资源未修改');
 }catch(e){status('未放弃：'+e.message);}finally{busy=false;}
};
$('collect').onclick=async()=>{await collectResources();if(aggregateRun?.historyStarted&&aggregateRun.historyUpdated&&!busy)await refreshAggregateEvidence();};$('retryFailed').onclick=async()=>{await collectResources(true);if(aggregateRun?.historyStarted&&aggregateRun.historyUpdated&&!busy)await refreshAggregateEvidence();};

function showContext(){historyControls();catalogPage=0; $('resourceContext').textContent=collection?'已保存采集：'+collection.query+' · '+collection.batches.length+'/'+collection.requested+' 站 · '+collection.createdAt+(collection.errors.length?' · 部分站点失败':''):'暂无已保存采集。请从资源搜索发起任务；这里的筛选不会联网搜索。';}
if($('openBookmarkGallery'))$('openBookmarkGallery').onclick=async()=>{
 if(busy||!loaded||!collection?.searchTaskId)return;
 if(!confirm('将本次已保存的书签封面交接到统一图库？图库可能加载来源网站的预览图，不进行原图核验或重新搜索。'))return;
 busy=true;try{
  const receipt=await ResourceCatalog.publishBookmarkGallery({storage:chrome.storage.local,locks:navigator.locks,quality:globalThis.JingSouGalleryQuality,expected:collection});
  const tab=await chrome.tabs.create({url:chrome.runtime.getURL('gallery.html')+'?task='+encodeURIComponent(receipt.taskId),active:true});
  if(!Number.isInteger(tab?.id))throw Error('图库已保存，打开标签页未确认；可再次点击打开同一图库');
  status('统一图库 '+receipt.count+' 张封面；跳过 '+receipt.skipped+' 条无效或重复封面；未核验原图。');
 }catch(e){status('图库交接未确认：'+e.message);}finally{busy=false;historyControls();}
};
$('clearResources').onclick=async()=>{if(busy||!loaded||!collection)return;if(!confirm('清除当前采集结果？保留书签及网站规则。'))return;busy=true;try{await commit({tree,rules,collectRules,collection:null});collection=null;catalog=[];showContext();renderCatalog();status('已清除采集结果');}catch(e){status('未清除：'+e.message);}finally{busy=false;}};
for(const k of ResourceCatalog.types){const o=elem('option',({book:'书籍',film:'视频',music:'音乐',ppt:'PPT',paper:'文章/论文',model:'模型',software:'软件',image:'图片',other:'其他'})[k]||k);o.value=k;$('resourceType').append(o);}function filteredCatalog(){return ResourceCatalog.filter(catalog,$('resourceType').value,$('resourceFilter').value).filter(r=>(!$('identifiedOnly').checked||!!r.identifier)&&($('resourceSource').value==='all'||r.sources.some(s=>s.siteId===$('resourceSource').value))&&(!$('formatFilter').value.trim()||r.sources.some(s=>($('resourceSource').value==='all'||s.siteId===$('resourceSource').value)&&String(s.metadata?.format||'').normalize('NFKC').toLowerCase().trim()===$('formatFilter').value.normalize('NFKC').toLowerCase().trim())));}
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
function renderCatalog(){refreshSources();const list=$('resources');list.replaceChildren();const rows=(visualContext===collection&&visualScores.size?ResourceVisual.rank(filteredCatalog(),visualScores):filteredCatalog());const pages=Math.max(1,Math.ceil(rows.length/100));catalogPage=Math.min(catalogPage,pages-1);const nav=$('catalogPager');nav.replaceChildren();const prev=elem('button','上一页'),next=elem('button','下一页');prev.disabled=catalogPage===0;next.disabled=catalogPage+1>=pages;prev.onclick=()=>{catalogPage--;renderCatalog();};next.onclick=()=>{catalogPage++;renderCatalog();};nav.append(prev,elem('span',`第 ${catalogPage+1}/${pages} 页 · 共 ${rows.length} 条`),next);for(const item of rows.slice(catalogPage*100,(catalogPage+1)*100)){const d=elem('article');d.append(elem('strong',item.title),elem('p',item.type+(item.identifier?' · '+item.identifier:'')+' · '+item.sources.length+' 个来源'+(visualContext===collection&&visualScores.has(item.key)?' · 像素相似度 '+visualScores.get(item.key)+'%':'')));if(item.cover){const preview=elem('button','加载封面（访问来源网站）');preview.onclick=async()=>{preview.disabled=true;try{if(!ResourceVisual.candidates([item]).length)throw Error('仅支持同源 HTTPS 封面');if(!await chrome.permissions.request({origins:[new URL(item.cover).origin+'/*']}))throw Error('未授权');const blob=await ResourceVisual.fetchCover(item.cover);if(!preview.isConnected)return;const img=elem('img'),local=URL.createObjectURL(blob);img.alt=item.title;img.referrerPolicy='no-referrer';img.onload=()=>URL.revokeObjectURL(local);img.onerror=()=>{URL.revokeObjectURL(local);img.remove();preview.disabled=false;preview.textContent='封面加载失败，重试';};img.src=local;d.insertBefore(img,preview);}catch(e){preview.disabled=false;status('封面未加载：'+e.message);}};d.append(preview);}for(const source of item.sources){const a=elem('a',source.site+' · 原始详情');a.href=source.url;a.target='_blank';a.rel='noopener noreferrer';d.append(a,elem('p',source.url));if(globalThis.JingSouScopedLearning&&globalThis.JingSouHDBackground){const button=elem('button','核验来源图片'),output=elem('div');if(source.publisherImage)renderPublisherImage(output,source.publisherImage);button.onclick=()=>verifyCollectedSource(source,output);d.append(button,output);const currentCollection=collection,currentSnapshot=snapshot;appendPublisherDownload(d,source,async()=>collection===currentCollection&&same((await chrome.storage.local.get(KEY))[KEY]??null,currentSnapshot));}for(const [k,v] of Object.entries(source.metadata||{}))d.append(elem('p',k+'：'+v));}const currentCollection=collection,currentSnapshot=snapshot;appendResourceFileDownloads(d,item,async()=>collection===currentCollection&&same((await chrome.storage.local.get(KEY))[KEY]??null,currentSnapshot));list.append(d);}}$('formatFilter').oninput=$('resourceSource').onchange=$('identifiedOnly').onchange=$('resourceType').onchange=$('resourceFilter').oninput=()=>{catalogPage=0;renderCatalog();};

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


function photoEvidenceUrlLabel(value){
 try{const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password)return '地址不可显示';return u.origin+u.pathname.slice(0,100);}catch{return '无来源地址';}
}
function renderPhotoEvidenceLedger(result){
 const box=$('photoEvidenceRows'),out=$('photoEvidenceStatus');if(!box||!out)return;
 box.replaceChildren();
 out.textContent='证据记录 '+result.total+' 条；本次显示 '+result.entries.length+' 条。'+(result.legacyFormat?'检测到 M151 旧版账本容器，当前仅只读展示，未改写原始记录。':'');
 if(!result.entries.length){box.append(elem('p','没有符合筛选条件的照片证据记录。'));return;}
 for(const row of result.entries){
  const card=elem('article'),title=elem('h3',String(row.engineId||'未知引擎')+' · '+String(row.width||'?')+' × '+String(row.height||'?')+' · '+String(row.mimeType||row.format||'未知格式'));
  const meta=elem('p','状态：'+String(row.status||'未知')+'；字节：'+String(row.byteLength||0)+'；验证时间：'+(Number.isSafeInteger(row.verifiedAt)?new Date(row.verifiedAt).toLocaleString():'历史记录'));
  const task=elem('p','任务：'+String(row.taskId||'未知')+'；资产：'+String(row.assetId||row.identity?.assetId||'未建立'));
  const digest=elem('p','SHA-256：'+String(row.sha256||'未记录'));
  const source=elem('p','来源：'+photoEvidenceUrlLabel(row.sourceUrl||row.sourcePage||row.candidateUrl));
  card.append(title,meta,task,digest,source);box.append(card);
 }
}
async function refreshPhotoEvidenceLedger(){
 const filter=$('photoEvidenceTaskFilter')?.value.trim()||null,assetId=$('photoEvidenceAssetFilter')?.value.trim()||null;
 const result=await JingSouGalleryQuality.readPhotoEvidenceLedger(chrome.storage.local,{taskId:filter,assetId,limit:100});
 renderPhotoEvidenceLedger(result);return result;
}
if($('photoEvidenceRefresh'))$('photoEvidenceRefresh').onclick=async()=>{
 const button=$('photoEvidenceRefresh');if(button.disabled||photoEvidenceMigrationBusy)return;
 button.disabled=true;try{await refreshPhotoEvidenceLedger();}catch(e){$('photoEvidenceStatus').textContent='照片证据读取失败：'+e.message+'；未修改记录。';}finally{button.disabled=false;}
};
for(const filterId of ['photoEvidenceTaskFilter','photoEvidenceAssetFilter'])if($(filterId))$(filterId).onchange=async()=>{try{await refreshPhotoEvidenceLedger();}catch(e){$('photoEvidenceStatus').textContent='照片证据读取失败：'+e.message+'；未修改记录。';}};
if($('photoEvidenceAudit'))$('photoEvidenceAudit').onclick=async()=>{
 const button=$('photoEvidenceAudit'),out=$('photoEvidenceAuditStatus');
 if(button.disabled||photoEvidenceMigrationBusy||!out)return;
 button.disabled=true;out.textContent='正在只读核对图库、照片证据账本及 M151 历史身份索引…';
 try{
  const r=await JingSouPhotoEvidenceReconcile.read(chrome.storage.local);
  out.textContent='图库已核验 '+r.galleryVerified+'；账本已核验 '+r.ledgerEntries+'；双读匹配 '+r.matched+'；仅图库 '+r.galleryOnly+'；仅账本 '+r.ledgerOnly+'；身份映射 '+r.identityMappings+'（指纹匹配 '+r.matchedIdentityMappings+'）；未映射旧身份 '+r.identityIndexMissing+'；身份冲突 '+r.identityIndexConflicts+'；无效身份 '+r.invalidIdentity+'；重复源 '+r.duplicateSource+'；总冲突 '+r.conflicts+'。'+(r.legacyLedgerFormat?'检测到 M151 旧版账本容器 '+r.legacyLedgerEntries+' 条；原始记录只读保留。':'')+(r.consistent?'双读及已登记身份索引一致。':'存在缺口或冲突；不自动覆盖、不删除、不改写旧记录。');
 }catch(e){out.textContent='只读核对未完成：'+e.message+'；未修改任何记录。';}
 finally{button.disabled=false;}
};
if($('photoEvidenceMigrationPlan'))$('photoEvidenceMigrationPlan').onclick=async()=>{
 const out=$('photoEvidenceMigrationStatus'),commit=$('photoEvidenceMigrationCommit');if(!out||photoEvidenceMigrationBusy)return;
 photoEvidenceMigrationBusy=true;commit.disabled=true;photoEvidenceMigrationProposal=null;out.textContent='正在扫描 M151 旧身份引用；仅生成只读迁移计划。';
 try{
  const proposal=await JingSouPhotoEvidenceReconcile.planMigration(chrome.storage.local);photoEvidenceMigrationProposal=proposal;
  const p=proposal.plan,clean=!proposal.invalidIdentity&&!p.unresolved.length&&!p.conflicts.length&&!p.ambiguous.length&&p.additions.length>0;
  commit.disabled=!clean||!navigator.locks?.request;
  out.textContent='身份迁移预览：扫描 '+proposal.scanned+' 条；可映射旧身份 '+proposal.mapped+' 条；新增映射 '+p.additions.length+' 条；已存在 '+p.unchanged.length+' 条；未携带旧身份 '+proposal.unmappedLegacy+' 条；无效身份 '+proposal.invalidIdentity+' 条；冲突 '+p.conflicts.length+' 条；重复键 '+p.ambiguous.length+' 条；未解决 '+p.unresolved.length+' 条。'+(clean?'可写入独立追加索引；原图库及照片证据账本不改写。':'计划不可提交；缺失、冲突和现版确定性身份保持原样。');
 }catch(e){out.textContent='身份迁移预览失败：'+e.message+'；未修改任何记录。';}
 finally{photoEvidenceMigrationBusy=false;}
};
if($('photoEvidenceMigrationCommit'))$('photoEvidenceMigrationCommit').onclick=async()=>{
 const out=$('photoEvidenceMigrationStatus'),button=$('photoEvidenceMigrationCommit'),proposal=photoEvidenceMigrationProposal;
 if(!out||photoEvidenceMigrationBusy||!proposal)return;
 photoEvidenceMigrationBusy=true;button.disabled=true;out.textContent='正在重新核对源指纹并追加身份映射索引…';
 try{
  const result=await JingSouPhotoEvidenceReconcile.commitMigration(chrome.storage.local,navigator.locks,proposal);
  const ledger=await JingSouPhotoEvidenceReconcile.readMigration(chrome.storage.local);
  out.textContent='身份映射索引写入并回读一致：新增 '+result.added+' 条；索引总计 '+ledger.entries.length+' 条。图库、照片证据账本及原始身份均未改写。';
  photoEvidenceMigrationProposal=null;
 }catch(e){out.textContent='身份映射索引提交失败：'+e.message+'。原始图库与证据账本未被修改；若出现 MIGRATION_ROLLBACK_FAILED，保留现场并先核对索引。';}
 finally{photoEvidenceMigrationBusy=false;}
};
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
