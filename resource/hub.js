'use strict';
const $=id=>document.getElementById(id), KEY='resourceHubAlphaV1', PENDING=KEY+'Pending';let catalogPage=0,pendingTask=null,tree=[],rules={},selected=new Set(),busy=false,loaded=false,snapshotKnown=false,snapshot=null,collectRules={},catalog=[],collection=null,visualScores=new Map(),visualContext=null,visualEpoch=0;
const status=s=>{$('status').textContent=s;};const elem=(tag,txt)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;return e;};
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
async function writePending(expected,next){
 await navigator.locks.request(KEY,async()=>{await assertBase();await outbox().reconcile();const current=await readPending();if(!same(current,expected))throw Error('任务记录已在其他窗口变化，请刷新');await setAndVerify({[PENDING]:next});pendingTask=next;});renderPending();
}
async function commit(next,finishedTask=null,recovery=false,autoArchive=false){
 if(!loaded&&!(recovery&&snapshotKnown))throw Error('尚未初始化');await navigator.locks.request(KEY,async()=>{const current=await assertBase(),pending=await readPending();if(!same(pending,finishedTask))throw Error('存在未完成或其他窗口的采集任务，请恢复或放弃后再修改资源库');
 const queue=outbox();await queue.reconcile();if(autoArchive)await queue.stage(next,current,finishedTask);
 const update={[KEY]:next,[KEY+'Backup']:current};if(finishedTask)update[PENDING]=null;
 if(recovery&&!loaded)update[KEY+'RecoveryBackup']={corrupt:current,previousBackup:(await chrome.storage.local.get(KEY+'Backup'))[KEY+'Backup']??null};
 await setAndVerify(update);snapshot=next;if(finishedTask)pendingTask=null;});renderPending();
}
// One durable intent survives a closed page or failed history write. Auto opt-in stays session-local.
function historyControls(){const button=$('archiveHistory');if(button)button.disabled=!loaded||!collection||!globalThis.ResourceHistoryBridge;}
async function drainHistory(raw){const label=$('historyStatus');try{const result=await navigator.locks.request(KEY,async()=>{const q=outbox();if(raw!==undefined){const current=await assertBase();if(!current?.collection||!same(current.collection,raw))throw Error('当前快照已变化，请刷新');await q.enqueue(raw);}return q.drain();});if(label)label.textContent=result?(result.duplicate?'已存在相同快照':'历史归档已确认')+' · '+result.count+' 条 · '+result.id+(result.repaired?'；已自动补齐历史索引 '+result.repaired+' 条':''):'没有待补偿历史归档';}catch(e){if(label)label.textContent='历史归档未确认：'+e.message+'；已记录的待补偿快照不会自动覆盖。';}}
if($('archiveHistory'))$('archiveHistory').onclick=async()=>{if(busy||!loaded||!collection)return;busy=true;$('archiveHistory').disabled=true;try{await drainHistory(structuredClone(collection));}finally{busy=false;historyControls();}};
if($('retryHistory'))$('retryHistory').onclick=async()=>{if(busy)return;busy=true;try{await drainHistory();}finally{busy=false;historyControls();}};
// Recovery controls deliberately remain available when the primary resource store cannot initialize.
function outboxStatus(s){const e=$('outboxStatus');if(e)e.textContent=s;}
async function exportOutboxBackup(){const envelope=await navigator.locks.request(KEY,()=>outbox().exportBackup());const blob=new Blob([JSON.stringify(envelope)],{type:'application/json'});if(blob.size>ResourceHistoryOutbox.LIMIT)throw Error('备份超过8 MB');const href=URL.createObjectURL(blob),a=elem('a');try{a.href=href;a.download='镜搜-历史补偿-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';a.click();}finally{setTimeout(()=>URL.revokeObjectURL(href),30000);}outboxStatus('已请求保存独立备份，请检查下载文件（'+envelope.kind+'）；未修改数据库。');}
if($('exportOutbox'))$('exportOutbox').onclick=async()=>{if(busy)return;busy=true;try{await exportOutboxBackup();}catch(e){outboxStatus('导出未确认：'+e.message);}finally{busy=false;historyControls();}};
if($('importOutbox'))$('importOutbox').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f||busy)return;busy=true;try{if(f.size>ResourceHistoryOutbox.LIMIT)throw Error('备份超过8 MB');const data=JSON.parse(await f.text());if(!confirm('恢复此历史补偿备份？有效冲突记录不会覆盖，损坏原件会保留；恢复后当前页面不立即重试；重新打开资源工作台会按既有规则自动重试。'))return;const result=await navigator.locks.request(KEY,()=>outbox().restoreBackup(data));outboxStatus(result.status==='unchanged'?'相同记录已存在，未修改。':'补偿记录恢复已回读确认；当前页面可点击重试，重新打开工作台会自动重试。'+(result.preserved?' 原损坏记录已保全。':''));}catch(e){outboxStatus('恢复未确认：'+e.message);}finally{busy=false;historyControls();}};
if($('checkRollback'))$('checkRollback').onclick=async()=>{if(busy)return;busy=true;try{const r=await navigator.locks.request(KEY,()=>outbox().rollbackCheck());outboxStatus(r.safe?'补偿槽、未完成任务及隔离区均为空；仅通过当前时点前置检查，降级前仍须停止所有窗口写入并备份完整配置。':'禁止降级：补偿='+r.kind+'，未完成任务='+r.pending+'，隔离证据='+r.quarantine+'；请保留现场。');}catch(e){outboxStatus('禁止降级：检查未确认 '+e.message);}finally{busy=false;historyControls();}};
function render(){$('results').replaceChildren();const root=$('tree');root.replaceChildren();function walk(nodes,parent){for(const n of nodes){if(n.children){const d=elem('details'),s=elem('summary'),c=elem('input');c.type='checkbox';const leaves=ResourceHub.flatten(n.children).filter(x=>!x.disabled);c.checked=leaves.length>0&&leaves.every(x=>selected.has(x.id));c.indeterminate=!c.checked&&leaves.some(x=>selected.has(x.id));c.disabled=!leaves.length;c.onchange=()=>{for(const x of leaves)c.checked?selected.add(x.id):selected.delete(x.id);render();};s.append(c,document.createTextNode(n.title||'未命名文件夹'));d.append(s);d.open=true;walk(n.children,d);parent.append(d);}else{const l=elem('label'),c=elem('input');c.type='checkbox';c.disabled=n.disabled;c.checked=selected.has(n.id);c.onchange=()=>{c.checked?selected.add(n.id):selected.delete(n.id);render();};l.append(c,document.createTextNode(n.title||n.url||'不支持的网址'));parent.append(l);}}}walk(tree,root);const r=$('rules');r.replaceChildren();for(const n of ResourceHub.flatten(tree).filter(n=>selected.has(n.id)&&!n.disabled)){const l=elem('label',n.title),i=elem('input');i.type='text';i.value=rules[n.id]||'';i.placeholder=n.url+' · {query}';i.onchange=async()=>{if(busy){i.value=rules[n.id]||"";return status("正在保存，请稍后重试");}busy=true;try{if(i.value)ResourceHub.searchUrl(n,i.value,'test');if(collectRules[n.id]?.pagination){const probe=ResourceHub.searchUrl(n,i.value,'page-validation');ResourceCollector.pageUrls(probe,collectRules[n.id],i.value);}const next={...rules,[n.id]:i.value};await commit({tree,rules:next,collectRules,collection});rules=next;$('results').replaceChildren();status('规则已保存');}catch(e){status('未保存：'+e.message);i.value=rules[n.id]||'';}finally{busy=false;}};l.append(i);r.append(l);} renderCollector();}
async function replace(nodes){if(busy||!loaded)return;busy=true;try{if(tree.length&&!confirm('替换资源库副本？不会修改浏览器书签。旧规则及当前采集结果将清除。'))return;await commit({tree:nodes,rules:{},collectRules:{}});tree=nodes;rules={};collectRules={};collection=null;historyControls();selected.clear();catalog=[];renderCatalog();$('resourceContext').textContent='';render();status('已导入 '+ResourceHub.flatten(tree).length+' 条书签');await renderHealth();}finally{busy=false;}}
$('browser').onclick=async()=>{try{if(!await chrome.permissions.request({permissions:['bookmarks']}))return status('未授权');await replace(ResourceHub.normalize(await chrome.bookmarks.getTree()));}catch(e){status(e.message);}};
$('file').onchange=async e=>{try{const f=e.target.files[0];if(f&&f.size>8*1024*1024)throw Error("文件超过8 MB");if(f)await replace(ResourceHub.parseHTML(await f.text(),document));}catch(e){status(e.message);}finally{e.target.value='';}};
$('all').onclick=()=>{selected=new Set(ResourceHub.flatten(tree).filter(n=>!n.disabled).map(n=>n.id));render();};$('none').onclick=()=>{selected.clear();render();};
$('keyword').oninput=()=>{$('results').replaceChildren();for(const p of document.querySelectorAll('.rule-preview'))p.replaceChildren();};
function makePlan(dedupe=true){try{return ResourceHub.plan(tree,selected,rules,$('keyword').value,dedupe);}catch(e){status('无效搜索关键词：'+e.message);return null;}}
$('plan').onclick=()=>{if(busy||!loaded)return status('请等待初始化或保存');const rows=makePlan(),r=$('results');r.replaceChildren();if(!rows)return;for(const row of rows){const d=elem('div',row.title+' · '+(row.status==='ready'?'搜索入口':'未配置'));if(row.url){const a=elem('a',' 打开');a.href=row.url;a.target='_blank';a.rel='noopener noreferrer';d.append(a);}r.append(d);}status('生成 '+rows.length+' 个入口；未执行采集。');};
$('open').onclick=async()=>{if(busy||!loaded)return status('请等待初始化或保存');const plan=makePlan();if(!plan)return;const rows=plan.filter(x=>x.status==='ready');if(!rows.length)return status('没有已配置的搜索');if(rows.length>10)return status('请缩小范围至10站以内');if(!confirm('打开 '+rows.length+' 个网站搜索？'))return;busy=true;try{let ok=0;for(const row of rows){try{await chrome.tabs.create({url:row.url,active:false});ok++;}catch{}}status('打开 '+ok+'/'+rows.length+' 个网站；未采集。');}finally{busy=false;}};
(async()=>{try{
 const saved=(await chrome.storage.local.get(KEY))[KEY];snapshot=saved??null;snapshotKnown=true;pendingTask=await readPending();renderPending();
 if(saved!==undefined&&saved!==null){try{const checked=ResourceCatalog.library({tree:saved.tree,rules:saved.rules??{},collectRules:saved.collectRules??{},collection:saved.collection??null},ResourceHub,ResourceCollector,true);for(const r of Object.values(checked.collectRules))ResourceCollector.validateSelectors(r,document);({tree,rules,collectRules,collection}=checked);}catch(e){throw Error('已保存资源库或规则损坏，已禁止写入；可导入有效备份：'+e.message);}if(collection){catalog=ResourceCatalog.aggregate(collection.batches);showContext();renderCatalog();}}
 busy=true;try{await drainHistory();loaded=true;render();historyControls();await renderHealth();}finally{busy=false;historyControls();}
}catch(e){status('读取失败：'+e.message);}})();

function renderCollector(){
 const root=$('collectRules');root.replaceChildren();
 for(const site of ResourceHub.flatten(tree).filter(n=>selected.has(n.id)&&!n.disabled)){
  const d=elem('div'),title=elem('strong',site.title),fields={};d.append(title);
  for(const k of ['card','title','link','cover','identifier','exclude']){const i=elem('input');i.placeholder=k;i.value=collectRules[site.id]?.[k]||'';fields[k]=i;d.append(i);}
  const type=elem('select');for(const k of ResourceCatalog.types){const o=elem('option',k);o.value=k;type.append(o);}type.value=collectRules[site.id]?.type||'other';d.append(type);
  const pageLabel=elem('label','可选分页（固定数字查询参数；默认仅采一页）'),pageParam=elem('input'),pageCount=elem('select');pageParam.placeholder='例如 page（须存在于搜索模板）';pageParam.value=collectRules[site.id]?.pagination?.param||'';pageParam.setAttribute('aria-label','分页参数');pageCount.setAttribute('aria-label','最多采集页数');
  for(const n of [1,2,3]){const o=elem('option',n+' 页');o.value=String(n);pageCount.append(o);}pageCount.value=String(collectRules[site.id]?.pagination?.pages||1);pageLabel.append(pageParam,pageCount);d.append(pageLabel);
  const metaBox=elem('details'),metaInputs={};metaBox.append(elem('summary','可选资源元数据 CSS 选择器'));for(const k of ResourceCollector.metadataFields){const label=elem('label',k),i=elem('input');i.placeholder='metadata.'+k;i.value=collectRules[site.id]?.metadata?.[k]||'';metaInputs[k]=i;label.append(i);metaBox.append(label);}d.append(metaBox);
  function readRule(){const raw={...Object.fromEntries(Object.entries(fields).map(([k,i])=>[k,i.value])),type:type.value,metadata:Object.fromEntries(Object.entries(metaInputs).filter(([,i])=>i.value.trim()).map(([k,i])=>[k,i.value]))};if(Number(pageCount.value)>1)raw.pagination={param:pageParam.value.trim(),pages:Number(pageCount.value)};return ResourceCollector.validateSelectors(ResourceCollector.rule(raw),document);}
  const previewBox=elem('div');previewBox.className='rule-preview';const invalidate=()=>previewBox.replaceChildren();for(const i of [...Object.values(fields),...Object.values(metaInputs),type,pageParam,pageCount])i.addEventListener('input',invalidate);
  const save=elem('button','保存采集规则');save.onclick=async()=>{if(busy||!loaded)return;busy=true;try{const v=readRule();if(v.pagination){const probe=ResourceHub.searchUrl(site,rules[site.id],'page-validation');ResourceCollector.pageUrls(probe,v,rules[site.id]);}const next={...collectRules,[site.id]:v};await commit({tree,rules,collectRules:next,collection});collectRules=next;status('采集规则已保存');await renderHealth();}catch(e){status('未保存：'+e.message);}finally{busy=false;}};
  const preview=elem('button','预检规则（只读，不保存）');preview.onclick=async()=>{if(busy||!loaded)return;previewBox.replaceChildren();busy=true;try{
   const keyword=$('keyword').value,r=readRule(),key=JSON.stringify(r),url=ResourceHub.searchUrl(site,rules[site.id],keyword),pages=ResourceCollector.pageUrls(url,r,rules[site.id]);
   if(!await chrome.permissions.request({origins:[new URL(url).origin+'/*']}))throw Error('未授权预检');
   const tab=uniqueResultTab(await chrome.tabs.query({}),url);const items=await readResultTab(tab,url,r,false);
   if(!d.isConnected||$('keyword').value!==keyword||JSON.stringify(readRule())!==key)return status('预检输入已变化，结果未显示');
   previewBox.append(elem('p','当前页匹配 '+items.length+' 条（最多200条），计划 '+pages.length+' 页；未保存规则或资源。'));for(const item of items.slice(0,5))previewBox.append(elem('p',item.title+' · '+item.url));status('规则预检完成（不是全站验收）');
  }catch(e){status('预检失败：'+e.message);}finally{busy=false;}};d.append(save,preview);
  const second=elem('input');second.placeholder='第二个关键词（需已打开对应搜索页）';second.addEventListener('input',invalidate);d.append(second);
  const verifyRule=elem('button','双页面采集规则核验（只读）');verifyRule.onclick=async()=>{if(busy||!loaded)return;busy=true;previewBox.replaceChildren();try{
   const first=$('keyword').value,other=second.value,r=readRule(),key=JSON.stringify(r),template=rules[site.id];
   if(first.normalize('NFKC').trim().toLowerCase()===other.normalize('NFKC').trim().toLowerCase())throw Error('需要两个不同关键词');
   const urls=[first,other].map(q=>ResourceHub.searchUrl(site,template,q));if(urls[0]===urls[1])throw Error('两个搜索地址相同');
   if(!await chrome.permissions.request({origins:[new URL(urls[0]).origin+'/*']}))throw Error('未授权核验');
   const samples=[];for(const u of urls){const tab=uniqueResultTab(await chrome.tabs.query({}),u);samples.push(await readResultTab(tab,u,r,false));}
   const evidence=ResourceCollector.verifyExtraction(urls,samples);
   if(!d.isConnected||$('keyword').value!==first||second.value!==other||JSON.stringify(readRule())!==key||rules[site.id]!==template)throw Error('核验输入已变化');
   for(let i=0;i<2;i++){previewBox.append(elem('p','样本 '+(i+1)+'：'+evidence[i].count+' 条不同资源'));for(const item of samples[i].slice(0,3))previewBox.append(elem('p',item.title+' · '+item.url));}
   status('双页面采集核验通过；未保存规则，不代表全站验收');
  }catch(e){previewBox.replaceChildren();status('双页面核验失败：'+e.message);}finally{busy=false;}};d.append(verifyRule);
  const suggest=elem('button','学习候选采集规则（只读）'),pick=elem('button','网页点选候选卡片（不保存）');const learnCandidates=async(interactive=false)=>{if(busy||!loaded)return;busy=true;previewBox.replaceChildren();try{
   const keyword=$('keyword').value,url=ResourceHub.searchUrl(site,rules[site.id],keyword),draft=JSON.stringify([...Object.values(fields),...Object.values(metaInputs),type,pageParam,pageCount].map(i=>i.value));
   if(!await chrome.permissions.request({origins:[new URL(url).origin+'/*']}))throw Error('未授权学习');
   const tab=uniqueResultTab(await chrome.tabs.query({}),url),result=await chrome.scripting.executeScript({target:{tabId:tab.id},func:ResourceCollector.discover,args:[url]});
   const current=await chrome.tabs.get(tab.id);if(current.url!==url||current.status!=='complete'||current.pendingUrl&&current.pendingUrl!==url||!Array.isArray(result)||result.length!==1||result[0].frameId!==0||!Array.isArray(result[0].result)||result[0].result.length>8)throw Error('学习页面上下文变化');
   if(result[0].documentId){const probe=await chrome.scripting.executeScript({target:{tabId:tab.id,documentIds:[result[0].documentId]},func:()=>location.href});const last=await chrome.tabs.get(tab.id);if(probe.length!==1||probe[0].documentId!==result[0].documentId||probe[0].frameId!==0||probe[0].result!==url||last.url!==url||last.status!=='complete'||last.pendingUrl&&last.pendingUrl!==url)throw Error('学习文档已变化');}
   if(!d.isConnected||$('keyword').value!==keyword||JSON.stringify([...Object.values(fields),...Object.values(metaInputs),type,pageParam,pageCount].map(i=>i.value))!==draft)throw Error('学习输入已变化');
   let candidates=result[0].result;
   if(interactive){
    const selectors=candidates.map(c=>ResourceCollector.validateSelectors(ResourceCollector.rule(c.rule),document).card);if(!selectors.length)throw Error('未发现候选卡片；请手动配置');
    await chrome.tabs.update(tab.id,{active:true});if(Number.isInteger(tab.windowId))await chrome.windows.update(tab.windowId,{focused:true});
    const target=result[0].documentId?{tabId:tab.id,documentIds:[result[0].documentId]}:{tabId:tab.id};
    const chosen=await chrome.scripting.executeScript({target,func:ResourceCollector.pickCandidate,args:[url,selectors]});
    const last=await chrome.tabs.get(tab.id);if(last.url!==url||last.status!=='complete'||last.pendingUrl&&last.pendingUrl!==url||!Array.isArray(chosen)||chosen.length!==1||chosen[0].frameId!==0||result[0].documentId&&chosen[0].documentId!==result[0].documentId)throw Error('点选文档已变化');
    const choice=chosen[0].result;if(choice?.status!=='selected')throw Error('未选中候选（取消、超时或上下文变化）');
    if(!Number.isInteger(choice.index)||!candidates[choice.index])throw Error('点选索引无效');
    const candidate=candidates[choice.index],r=ResourceCollector.validateSelectors(ResourceCollector.rule(candidate.rule),document),items=await readResultTab(tab,url,r,false,chosen[0].documentId||result[0].documentId);if(new Set(items.map(x=>x.url)).size<2)throw Error('点选后候选未通过重新采集');candidates=[{rule:r,count:items.length,samples:items.slice(0,5)}];
    if(!d.isConnected||$('keyword').value!==keyword||JSON.stringify([...Object.values(fields),...Object.values(metaInputs),type,pageParam,pageCount].map(i=>i.value))!==draft)throw Error('点选期间输入已变化');
   }
   for(const c of candidates){const r=ResourceCollector.validateSelectors(ResourceCollector.rule(c.rule),document);if(!Number.isInteger(c.count)||c.count<2||c.count>200||!Array.isArray(c.samples)||c.samples.length<2||c.samples.length>5||c.samples.some(x=>typeof x.title!=='string'||!ResourceHub.safeUrl(x.url)||new URL(x.url).origin!==new URL(url).origin))continue;const row=elem('div');row.append(elem('p',r.card+' · '+r.title+' · '+c.count+' 条候选'));for(const sample of c.samples)row.append(elem('p',sample.title+' · '+sample.url));const use=elem('button','填入候选（不保存）');use.onclick=()=>{if(busy||!d.isConnected||!row.isConnected||$('keyword').value!==keyword)return;for(const [k,i] of Object.entries(fields))i.value=r[k]||'';previewBox.replaceChildren();status('已填入候选，请预检、换关键词复核后手动保存');};row.append(use);previewBox.append(row);}
   status(previewBox.childElementCount?'候选学习完成；未保存，需人工复核':'未发现可靠候选；请手动配置');
  }catch(e){previewBox.replaceChildren();status('学习失败：'+e.message);}finally{busy=false;}};suggest.onclick=()=>learnCandidates(false);pick.onclick=()=>learnCandidates(true);d.append(suggest,pick,previewBox);
  const fieldChoice=elem('select');for(const k of ['title','link','cover','identifier','exclude',...ResourceCollector.metadataFields]){const o=elem('option',k);o.value=k;fieldChoice.append(o);}const fieldPick=elem('button','网页独立字段点选（不保存）'),diagnose=elem('button','规则结构诊断（只读）');
  async function fieldAction(interactive){if(busy||!loaded)return;busy=true;previewBox.replaceChildren();try{const keyword=$('keyword').value,url=ResourceHub.searchUrl(site,rules[site.id],keyword),card=fields.card.value.trim(),field=fieldChoice.value,inputs=[...Object.values(fields),...Object.values(metaInputs),type,pageParam,pageCount,fieldChoice],draft=JSON.stringify(inputs.map(i=>i.value));if(!card)throw Error('先填写资源卡片选择器');const r=interactive?null:readRule();if(!await chrome.permissions.request({origins:[new URL(url).origin+'/*']}))throw Error('未授权');const tab=uniqueResultTab(await chrome.tabs.query({}),url);const probe=await chrome.scripting.executeScript({target:{tabId:tab.id},func:()=>location.href});if(probe.length!==1||probe[0].frameId!==0||probe[0].result!==url||!probe[0].documentId)throw Error('无法绑定目标文档');const target={tabId:tab.id,documentIds:[probe[0].documentId]};if(interactive){await chrome.tabs.update(tab.id,{active:true});if(Number.isInteger(tab.windowId))await chrome.windows.update(tab.windowId,{focused:true});}const result=await chrome.scripting.executeScript({target,func:interactive?ResourceCollector.pickCandidate:ResourceCollector.diagnose,args:interactive?[url,[card],30000,field]:[url,r]});const verify=await chrome.scripting.executeScript({target,func:()=>location.href});const last=await chrome.tabs.get(tab.id);if(verify.length!==1||verify[0].frameId!==0||verify[0].documentId!==probe[0].documentId||verify[0].result!==url||result.length!==1||result[0].frameId!==0||result[0].documentId!==probe[0].documentId||last.url!==url||last.status!=='complete'||last.pendingUrl&&last.pendingUrl!==url||!d.isConnected||$('keyword').value!==keyword||JSON.stringify(inputs.map(i=>i.value))!==draft)throw Error('点选或诊断上下文已变化');const data=result[0].result;if(interactive){if(data?.status!=='selected'||typeof data.selector!=='string'||!data.selector||data.selector.length>512)throw Error('未选中有效字段');document.createDocumentFragment().querySelector(data.selector);(fields[field]||metaInputs[field]).value=data.selector;status('已填入字段候选，需预检及手动保存');}else{previewBox.append(elem('p','卡片 '+data.cards+' · 排除 '+(data.excluded||0)+' · '+data.status));for(const [k,v] of Object.entries(data.fields))previewBox.append(elem('p',k+'：缺失 '+v.missing+' · 多匹配 '+v.ambiguous+' · 无效 '+v.invalid));status('诊断完成；空结果原因未确认，不自动替换规则');}}catch(e){status('字段操作失败：'+e.message);}finally{busy=false;}}
  fieldPick.onclick=()=>fieldAction(true);diagnose.onclick=()=>fieldAction(false);d.append(fieldChoice,fieldPick,diagnose);
  const before=elem('input'),after=elem('input'),kw=elem('input'),after2=elem('input'),kw2=elem('input'),learn=elem('button','双样本核验并保存模板');after2.placeholder='第二次搜索后网址';kw2.placeholder='第二个不同关键词';before.placeholder='搜索前网址';after.placeholder='搜索后网址';kw.placeholder='实际测试关键词';learn.onclick=async()=>{if(busy||!loaded)return;busy=true;try{const template=ResourceCollector.learn(site,before.value,after.value,kw.value);ResourceCollector.verify(site,template,[{keyword:kw.value,url:after.value},{keyword:kw2.value,url:after2.value}],ResourceHub.searchUrl);if(collectRules[site.id]?.pagination)ResourceCollector.pageUrls(ResourceHub.searchUrl(site,template,'page-validation'),collectRules[site.id],template);const next={...rules,[site.id]:template};await commit({tree,rules:next,collectRules,collection});rules=next;render();status('双样本一致，已保存候选模板；不代表真站自动化通过');}catch(e){status(e.message);}finally{busy=false;}};d.append(before,after,kw,after2,kw2,learn);root.append(d);
 }
}
function uniqueResultTab(tabs,url){const candidates=tabs.filter(t=>t.url===url||t.pendingUrl===url);if(candidates.length!==1||candidates[0].url!==url||candidates[0].status!=='complete'||candidates[0].pendingUrl&&candidates[0].pendingUrl!==url)throw Error('搜索页不存在、未完成或不唯一');return candidates[0];}
async function readResultTab(tab,url,rule,scrolling,expectedDocumentId){
 const target=expectedDocumentId?{tabId:tab.id,documentIds:[expectedDocumentId]}:{tabId:tab.id};
 const result=await chrome.scripting.executeScript({target,func:scrolling?ResourceCollector.extractScrolling:ResourceCollector.extract,args:[url,rule]});
 const current=await chrome.tabs.get(tab.id);if(current.url!==url||current.status!=='complete'||current.pendingUrl&&current.pendingUrl!==url||!Array.isArray(result)||result.length!==1||result[0].frameId!==0||expectedDocumentId&&result[0].documentId!==expectedDocumentId)throw Error('页面上下文变化');
 // On hosts that expose documentId, verify the same document still exists, not just the tab address.
 if(result[0].documentId){const verify=await chrome.scripting.executeScript({target:{tabId:tab.id,documentIds:[result[0].documentId]},func:()=>location.href});if(!Array.isArray(verify)||verify.length!==1||verify[0].documentId!==result[0].documentId||verify[0].frameId!==0||verify[0].result!==url)throw Error('采集文档已变化');const last=await chrome.tabs.get(tab.id);if(last.url!==url||last.status!=='complete'||last.pendingUrl&&last.pendingUrl!==url)throw Error('采集文档已变化');}
 if(!Array.isArray(result[0].result)||result[0].result.length>200)throw Error('采集结果无效');
 const items=result[0].result.filter(x=>x&&typeof x.title==='string'&&x.title.trim()&&ResourceHub.safeUrl(x.url)&&new URL(x.url).origin===new URL(url).origin);
 if(!items.length){
  let detail='可能是空结果、加载未完成或规则失效',health=null;const documentId=result[0].documentId;
  if(documentId){try{const bound={tabId:tab.id,documentIds:[documentId]},diagnostics=await chrome.scripting.executeScript({target:bound,func:ResourceCollector.diagnose,args:[url,rule]});const probe=await chrome.scripting.executeScript({target:bound,func:()=>location.href});const latest=await chrome.tabs.get(tab.id);
   if(diagnostics.length!==1||diagnostics[0].frameId!==0||diagnostics[0].documentId!==documentId||probe.length!==1||probe[0].frameId!==0||probe[0].documentId!==documentId||probe[0].result!==url||latest.url!==url||latest.status!=='complete'||latest.pendingUrl&&latest.pendingUrl!==url)throw Error('诊断文档已变化');
   const d=diagnostics[0].result;if(!d||!Number.isInteger(d.cards)||d.cards<0||d.cards>200||!Number.isInteger(d.excluded)||d.excluded<0||d.cards+d.excluded>200||!['unknown-empty','needs-review','structure-ok'].includes(d.status))throw Error('诊断结果无效');
   if((d.cards===0)!==(d.status==='unknown-empty'))throw Error('诊断状态矛盾');health={cards:d.cards,excluded:d.excluded,status:d.status};detail+='；结构诊断：卡片 '+d.cards+'，已排除 '+d.excluded+'，'+(d.status==='needs-review'?'字段异常需复核':d.status==='unknown-empty'?'无有效卡片，原因未确认':'当前结构正常，原因未确认');
  }catch{detail+='；无法可靠读取同一文档的诊断证据';}}
  const error=Error('没有可验证资源；'+detail);error.ruleHealth=health;throw error;
 }return items;
}
async function pageTab(url){
 const tabs=await chrome.tabs.query({});const matches=tabs.filter(t=>t.url===url||t.pendingUrl===url);if(matches.length>1)throw Error('分页标签页不唯一');
 let tab=matches[0];if(!tab)tab=await chrome.tabs.create({url,active:false});
 // Never close or repurpose a user's tab. Extra tabs stay open for inspection.
 if(!Number.isInteger(tab.id))throw Error('分页标签页创建失败');const deadline=Date.now()+12000;
 while(Date.now()<deadline){const now=await chrome.tabs.get(tab.id);if(now.pendingUrl&&now.pendingUrl!==url)throw Error('分页发生意外跳转');if(now.status==='complete'){if(now.url!==url)throw Error('分页发生意外跳转');return now;}if(now.url&&now.url!=='about:blank'&&now.url!==url)throw Error('分页目标变化');await new Promise(r=>setTimeout(r,200));}throw Error('分页加载超时');
}
async function collectSite(row,scrolling){
 const r=row.rule,urls=row.pages,items=new Map();let pagesRead=0;
 if(urls.length===1){const tab=uniqueResultTab(await chrome.tabs.query({}),urls[0]);return {siteId:row.id,site:row.title,items:await readResultTab(tab,urls[0],r,scrolling)};}
 for(const url of urls){if(items.size>=200)break;const tab=pagesRead===0?uniqueResultTab(await chrome.tabs.query({}),url):await pageTab(url);const values=await readResultTab(tab,url,r,scrolling);const count=items.size;
  for(const x of values){const href=new URL(x.url).href,key=JSON.stringify([href,x.type||"other",x.identifier||""]);if(items.size<200&&!items.has(key))items.set(key,{...x,url:href});}
  if(items.size===count)throw Error('分页未产生新资源；未提交该站新增结果');pagesRead++;
 }
 return {siteId:row.id,site:row.title,items:[...items.values()]};
}
function collectionPlan(query,selection,scrolling){
 let rows=ResourceHub.plan(tree,selection,rules,query,false).filter(x=>x.status==='ready'&&collectRules[x.id]).map(x=>({...x,url:new URL(x.url).href,rule:ResourceCollector.rule(collectRules[x.id])}));
 if(!rows.length||rows.length>10)throw Error('请选择1至10个已配置采集规则的网站');for(const row of rows)row.pages=ResourceCollector.pageUrls(row.url,row.rule,rules[row.id]);
 if(rows.reduce((n,x)=>n+x.pages.length-1,0)>10)throw Error('本次额外分页最多10页，请缩小搜索范围');
 const fullPlan=rows.map(x=>({id:x.id,url:x.url,ruleKey:JSON.stringify({rule:x.rule,scrolling})}));if(fullPlan.some(x=>x.ruleKey.length>4096))throw Error("采集规则序列化超限");return {rows,fullPlan};
}
function newTask(mode,query,plan,prior){return ResourceCatalog.task({version:1,mode,base:canonical(snapshot),query,startedAt:new Date().toISOString(),plan,completed:mode==='retry'?prior.batches.map(b=>({id:b.siteId,batch:b})):[]});}
async function executeTask(checkpoint,rows,scrolling,resume){
 // The collection lock serializes tasks across resource windows. The data lock
 // protects each durable checkpoint and the final atomic resource commit.
 await navigator.locks.request(KEY+'Collect',async()=>{
  if(checkpoint.base!==canonical(snapshot))throw Error('原资源库已变化，不能恢复旧任务');
  if(resume){await assertBase();if(!same(await readPending(),checkpoint))throw Error('任务已变化，请刷新');}
  else await writePending(null,checkpoint);
  const priorCount=checkpoint.mode==='retry'?(collection?.batches.length||0):0;
  let healthFailures=0;for(const row of rows){let outcome,diagnostic=null;try{outcome={id:row.id,batch:await collectSite(row,scrolling)};}catch(e){diagnostic=e?.ruleHealth??null;outcome={id:row.id,error:(row.title+': '+(e?.message||String(e))).slice(0,1024)};}
   const next=ResourceCatalog.task({...checkpoint,completed:[...checkpoint.completed,outcome]});await writePending(checkpoint,next);checkpoint=next;
   try{const plan=checkpoint.plan.find(p=>p.id===row.id);await saveHealth({siteId:row.id,origin:new URL(plan.url).origin,ruleKey:plan.ruleKey,at:Date.now(),state:outcome.batch?'collected':diagnostic?.status||'unverified-failure',diagnostic});}catch{healthFailures++;}
  }
  if(checkpoint.completed.length!==checkpoint.plan.length)throw Error('任务仍有未处理站点');
  const batches=checkpoint.completed.filter(o=>o.batch).map(o=>o.batch),errors=checkpoint.completed.filter(o=>o.error!==undefined).map(o=>o.error),successes=batches.length-priorCount;
  if(successes>0){const next=ResourceCatalog.restore({query:checkpoint.query,requested:checkpoint.plan.length,batches,errors,createdAt:new Date().toISOString(),plan:checkpoint.plan});if(!next)throw Error('采集快照校验失败');const autoArchive=!!$('autoHistory')?.checked;await commit({tree,rules,collectRules,collection:next},checkpoint,false,autoArchive);collection=next;catalog=ResourceCatalog.aggregate(next.batches);showContext();renderCatalog();if(autoArchive)await drainHistory();}
  else await writePending(checkpoint,null);
  status('本次读取 '+successes+'/'+(checkpoint.plan.length-priorCount)+' 站；'+(successes?'已保存本次结果 '+catalog.length+' 条':'未替换旧结果')+'；'+errors.join('；')+(healthFailures?'；'+healthFailures+' 条诊断历史未确认保存':''));
  await renderHealth();
 });
}
function confirmPages(rows){const extra=rows.reduce((n,x)=>n+x.pages.length-1,0);return !extra||confirm('本次最多额外打开 '+extra+' 个同源分页标签页；保留标签页供检查，每站最多200条。继续？');}
async function collectResources(retry=false){
 if(busy||!loaded)return;if(pendingTask!==null)return status('存在未完成采集，请先恢复或放弃');const query=$('keyword').value,scrolling=$('scrollCollect').checked;let rows,fullPlan;try{({rows,fullPlan}=collectionPlan(query,selected,scrolling));}catch(e){return status(e.message);}
 const prior=collection;if(retry){try{const pending=new Set(ResourceCatalog.retryPlan(prior,query,fullPlan).map(x=>x.id));rows=rows.filter(x=>pending.has(x.id));}catch(e){return status(e.message);}}
 if(!confirmPages(rows))return status('已取消分页采集');const origins=[...new Set(rows.map(x=>new URL(x.url).origin+'/*'))];busy=true;try{
  if(!await chrome.permissions.request({origins}))return status('未授权采集');await executeTask(newTask(retry?'retry':'new',query,fullPlan,prior),rows,scrolling,false);
 }catch(e){status(e.message+'；未确认完成，请核对已保存资源及任务记录；如需恢复请刷新。');}finally{busy=false;}
}
$('resumeTask').onclick=async()=>{
 if(busy||!loaded||!pendingTask)return;busy=true;try{
  const task=ResourceCatalog.task(pendingTask);if(!same(task,pendingTask)||task.base!==canonical(snapshot))throw Error('任务记录或原资源库已变化，不能恢复');
  const flags=task.plan.map(p=>JSON.parse(p.ruleKey).scrolling);if(flags.some(x=>typeof x!=='boolean'||x!==flags[0]))throw Error('恢复任务滚动参数损坏');const scrolling=flags[0],selection=new Set(task.plan.map(p=>p.id));
  const {rows,fullPlan}=collectionPlan(task.query,selection,scrolling);if(!same(fullPlan,task.plan))throw Error('查询、站点或规则已变化，不能恢复');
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
function renderCatalog(){refreshSources();const list=$('resources');list.replaceChildren();const rows=(visualContext===collection&&visualScores.size?ResourceVisual.rank(filteredCatalog(),visualScores):filteredCatalog());const pages=Math.max(1,Math.ceil(rows.length/100));catalogPage=Math.min(catalogPage,pages-1);const nav=$('catalogPager');nav.replaceChildren();const prev=elem('button','上一页'),next=elem('button','下一页');prev.disabled=catalogPage===0;next.disabled=catalogPage+1>=pages;prev.onclick=()=>{catalogPage--;renderCatalog();};next.onclick=()=>{catalogPage++;renderCatalog();};nav.append(prev,elem('span',`第 ${catalogPage+1}/${pages} 页 · 共 ${rows.length} 条`),next);for(const item of rows.slice(catalogPage*100,(catalogPage+1)*100)){const d=elem('article');d.append(elem('strong',item.title),elem('p',item.type+(item.identifier?' · '+item.identifier:'')+' · '+item.sources.length+' 个来源'+(visualContext===collection&&visualScores.has(item.key)?' · 像素相似度 '+visualScores.get(item.key)+'%':'')));if(item.cover){const preview=elem('button','加载封面（访问来源网站）');preview.onclick=async()=>{preview.disabled=true;try{if(!ResourceVisual.candidates([item]).length)throw Error('仅支持同源 HTTPS 封面');if(!await chrome.permissions.request({origins:[new URL(item.cover).origin+'/*']}))throw Error('未授权');const blob=await ResourceVisual.fetchCover(item.cover);if(!preview.isConnected)return;const img=elem('img'),local=URL.createObjectURL(blob);img.alt=item.title;img.referrerPolicy='no-referrer';img.onload=()=>URL.revokeObjectURL(local);img.onerror=()=>{URL.revokeObjectURL(local);img.remove();preview.disabled=false;preview.textContent='封面加载失败，重试';};img.src=local;d.insertBefore(img,preview);}catch(e){preview.disabled=false;status('封面未加载：'+e.message);}};d.append(preview);}for(const source of item.sources){const a=elem('a',source.site+' · 原始详情');a.href=source.url;a.target='_blank';a.rel='noopener noreferrer';d.append(a,elem('p',source.url));for(const [k,v] of Object.entries(source.metadata||{}))d.append(elem('p',k+'：'+v));}list.append(d);}}$('formatFilter').oninput=$('resourceSource').onchange=$('identifiedOnly').onchange=$('resourceType').onchange=$('resourceFilter').oninput=()=>{catalogPage=0;renderCatalog();};

// Optional visual comparison; no persisted reference or scores, no image upload.
function resetVisual(){catalogPage=0;visualEpoch++;visualContext=null;visualScores=new Map();renderCatalog();}
$('referenceImage').onchange=resetVisual;$('resetVisual').onclick=resetVisual;
$('compareImages').onclick=async()=>{if(busy||!loaded)return status('正在执行其他任务');const file=$('referenceImage').files[0];if(!file)return status('请先选择本地参考图');const rows=ResourceVisual.candidates(filteredCatalog());if(!rows.length)return status('没有可比较的同源 HTTPS 封面');const epoch=++visualEpoch,context=collection,origins=[...new Set(rows.map(r=>new URL(r.cover).origin+'/*'))];busy=true;try{if(!await chrome.permissions.request({origins}))return status('未授权读取封面');const ref=await ResourceVisual.features(file),scores=new Map();let failures=0;for(const row of rows){if(epoch!==visualEpoch||context!==collection)return;try{const cover=await ResourceVisual.features(await ResourceVisual.fetchCover(row.cover));scores.set(row.key,JingSouVisualScore.similarity(ref,cover).visual);}catch{failures++;}}if(epoch!==visualEpoch||context!==collection)return;visualScores=scores;visualContext=context;catalogPage=0;renderCatalog();status('像素比较 '+scores.size+'/'+rows.length+'；未验证 '+failures+'；参考图未上传');}catch(e){if(epoch===visualEpoch)status('比较失败：'+e.message);}finally{busy=false;}};

// Explicit, local-only resource archive exchange. Existing storage is backed up by commit().
$('exportArchive').onclick=()=>{if(busy||!loaded)return status('请等待资源库初始化或保存');try{const envelope={format:'jingsou-resource-hub',version:1,data:{tree,rules,collectRules,collection}};ResourceCatalog.archive(envelope,ResourceHub,ResourceCollector);const blob=new Blob([JSON.stringify(envelope,null,2)],{type:'application/json'});if(blob.size>8*1024*1024)throw Error('备份超过8 MB，未导出');const href=URL.createObjectURL(blob),a=elem('a');a.href=href;a.download='镜搜-资源库-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(href),30000);status('已请求保存备份，请检查下载文件；包含个人书签及搜索记录。');}catch(e){status('导出失败：'+e.message);}};
$('importArchive').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f||busy||!snapshotKnown)return;busy=true;try{if(f.size>8*1024*1024)throw Error('备份超过8 MB');const next=ResourceCatalog.archive(JSON.parse(await f.text()),ResourceHub,ResourceCollector);for(const r of Object.values(next.collectRules))ResourceCollector.validateSelectors(r,document);if(!confirm('替换资源库副本？当前数据将保留在本地上一版本备份中；不会修改浏览器书签。'))return;await commit(next,null,true);loaded=true;({tree,rules,collectRules,collection}=next);selected.clear();catalog=collection?ResourceCatalog.aggregate(collection.batches):[];resetVisual();showContext();render();status('资源库备份已导入');await renderHealth();}catch(e){status('未导入：'+e.message);}finally{busy=false;}};
