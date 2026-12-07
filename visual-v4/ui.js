'use strict';
const $=id=>document.getElementById(id), ex=V4Expansion, cat=V4CandidatesN.catalog(V4VisualCandidates,ex), groups=V4GroupsN.api(cat,ex,V4ContractsN), KEY=V4GroupsN.KEY;
let staged=[], pendingProvider='', stageValid=false, history=groups.empty(), known=false, busy=false, page=0, requestEpoch=0;
const add=(p,t,s)=>{const e=document.createElement(t);e.textContent=s;p.append(e);return e;};
function link(p,s,url){if(!ex.safeUrl(url))return;const a=add(p,'a',s);a.href=url;a.target='_blank';a.rel='noopener noreferrer';}
const manualOpenedTabs=new Map(),manualOpenEpochs=new Map();
const status=s=>{$('status').textContent=s;};
async function confirmManualCandidate(id){
 const opened=manualOpenedTabs.get(id);if(!opened||opened.auditSaved!==true)return status('交接历史未能保存，不能确认结果页；请重新进行人工交接。');
 try{
  const handoff=JingSouManualHandoff.create(JingSouEngineRegistry,V4Expansion,id),origin=new URL(handoff.targetUrl).origin;
  const granted=await chrome.permissions.request({origins:[origin+'/*']});
  if(manualOpenedTabs.get(id)!==opened)return;
  if(!granted)throw Error('未授予该网站读取权限；没有读取页面内容。');
  const message=JingSouLabBridge.manualConfirmationRequest(JingSouEngineRegistry,V4Expansion,{type:'confirmManualVisualResultsPage',mode:'manual',action:'confirm-results-page',engineId:id,tabId:opened.tabId,handoffId:opened.handoffId,consent:true});
  const r=await chrome.runtime.sendMessage(message);
  if(manualOpenedTabs.get(id)!==opened)return;
  if(!r?.ok||r.status!=='RESULTS_PAGE_CONFIRMED'||r.engineId!==id||r.tabId!==opened.tabId||r.origin!==origin||r.readOnly!==true||r.automatedUpload!==false||r.automatedSubmit!==false||r.automatedCollection!==false||typeof r.documentId!=='string'||!r.documentId)throw Error(r?.error||'结果页身份确认未完成');
  manualOpenedTabs.delete(id);catalog();
  status('结果页身份已确认：'+r.origin+' · 文档 '+r.documentId.slice(0,12)+'；只读身份凭证有效5分钟；尚未采集图片。');
 }catch(e){if(manualOpenedTabs.get(id)===opened)status('结果页确认失败：'+String(e?.message||e));}
}
async function openManualCandidate(id){
 const epoch=(manualOpenEpochs.get(id)||0)+1;manualOpenEpochs.set(id,epoch);manualOpenedTabs.delete(id);catalog();
 try{
  const message=JingSouLabBridge.manualRequest(JingSouEngineRegistry,V4Expansion,{type:'labRunFormalSearch',mode:'manual',action:'open-official-page',engineId:id,consent:true});
  const r=await chrome.runtime.sendMessage(message);
  if(manualOpenEpochs.get(id)!==epoch)return;
  const receipt=JingSouManualHandoff.readReceipt(r,id);
  const expected=JingSouManualHandoff.create(JingSouEngineRegistry,V4Expansion,id);
  if(receipt.targetUrl!==expected.targetUrl||typeof r.handoffId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(r.handoffId))throw Error('人工交接回执身份无效');
  manualOpenedTabs.set(id,{tabId:r.tabId,handoffId:r.handoffId,auditSaved:r.auditSaved===true});catalog();
  status((r.auditSaved===true?'已打开官方页面；交接记录已保存。':'已打开官方页面，但交接审计记录未能保存，请检查本地存储。')+' '+JingSouManualHandoff.formatLimits(receipt.limits)+'；请本人完成上传。完成后点击“我已完成上传，确认结果页”；镜搜不会自动上传或提交。');
 }catch(e){if(manualOpenEpochs.get(id)===epoch)status('人工交接失败：'+String(e?.message||e));}
}
function catalog(){
 const q=$('filter').value.trim().toLowerCase(),mode=$('catalogMode').value,kind=$('catalogKind').value,evidence=$('catalogEvidence').value,sort=$('catalogSort').value,onlyPending=$('catalogOnlyPending').checked;
 const list=cat.filter(x=>{
  if(mode&&x.mode!==mode||kind&&x.kind!==kind||evidence&&x.evidence!==evidence)return false;
  if(onlyPending&&(x.enabled===true&&x.hostVerified===true&&x.collectionVerified===true))return false;
  return !q||[x.name,x.region,x.id,x.kind,x.mode,x.home,x.source,x.note].join(' ').toLowerCase().includes(q);
 });
 if(sort==='name'||sort==='region')list.sort((a,b)=>String(a[sort]||'').localeCompare(String(b[sort]||''),'zh-CN'));
 const verified=cat.filter(x=>x.enabled===true&&x.hostVerified===true&&x.collectionVerified===true).length;
 $('count').textContent=`显示 ${list.length}/${cat.length} 项 · 已完成入口/采集核验 ${verified} 项 · 其余仍待人工验证`;
 $('catalog').replaceChildren();
 for(const x of list){
  const card=add($('catalog'),'article','');card.className='candidate-card';card.dataset.candidateId=x.id;
  const top=add(card,'div','');top.className='candidate-card-top';
  const icon=add(top,'img','');icon.src='../icons/engines/'+({reverse:'google',stock:'bing',design:'bing',product:'baidu',semantic:'iqdb',api:'ascii2d',registry:'yandex'}[x.kind]||'tineye')+'.png';icon.width=26;icon.height=26;icon.alt='分类图标（非品牌标识）';
  const title=add(top,'h3',x.name+' · '+x.region);
  const tags=add(card,'div','');tags.className='candidate-tags';
  for(const [label,value] of [['分类',x.kind],['方式',x.mode],['资料',x.evidence]]){const tag=add(tags,'span',label+'：'+value);tag.className='candidate-tag';}
  const state=add(card,'div','');state.className='candidate-checks';
  for(const [label,ok] of [['登记',x.enabled===true],['入口',x.hostVerified===true],['采集',x.collectionVerified===true]]){const item=add(state,'span',(ok?'✓ ':'○ ')+label+(ok?'已核验':'待核验'));item.className=ok?'check-pass':'check-pending';}
  add(card,'p',x.note);
  const links=add(card,'div','');links.className='candidate-links';
  if(x.source)link(links,'来源证据',x.source);
  if(x.home)link(links,'官方入口（人工访问）',x.home);
  const actions=add(card,'div','');actions.className='candidate-actions';
  if(x.mode==='manual'){
   const b=add(actions,'button','人工交接');b.type='button';b.addEventListener('click',()=>void openManualCandidate(x.id));
   if(manualOpenedTabs.has(x.id)){const opened=manualOpenedTabs.get(x.id),confirm=add(actions,'button','我已完成上传，确认结果页');confirm.type='button';confirm.disabled=opened.auditSaved!==true;confirm.addEventListener('click',()=>void confirmManualCandidate(x.id));}
  }
  if(x.mode==='semantic'){
   const b=add(actions,'button','用此平台生成检索指令');b.type='button';b.addEventListener('click',()=>{$('semantic').value=x.id;$('promptButton').click();$('prompt').scrollIntoView({block:'nearest'});});
  }
  const apiKind=x.id==='v4-adobe-stock-api'?'adobe':x.id==='v4-google-cloud-vision'?'vision':x.id==='v4-shutterstock-api'?'shutterstock':null;
  if(apiKind){const a=add(actions,'a','进入独立 API 审查');a.href='live.html?embed=api&kind='+apiKind;a.target='_blank';a.rel='noopener noreferrer';}
  if(!actions.childElementCount)add(actions,'span',x.mode==='research'?'仅研究资料，不可执行':'等待适配和实站验收');
  const evidence=add(actions,'button','查看已存证据');evidence.type='button';
  evidence.addEventListener('click',()=>openCandidateEvidence(x.id));
 }
}
const kindValues=[...new Set(cat.map(x=>x.kind).filter(Boolean))].sort();
for(const value of kindValues){const o=add($('catalogKind'),'option',value);o.value=value;}
$('filter').oninput=$('catalogMode').onchange=$('catalogKind').onchange=$('catalogEvidence').onchange=$('catalogSort').onchange=$('catalogOnlyPending').onchange=catalog;
catalog();
for(const x of cat){for(const select of ['provider','viewProvider']){const o=add($(select),'option',x.name);o.value=x.id;}if(x.mode==='semantic'){const o=add($('semantic'),'option',x.name);o.value=x.id;}}
$('promptButton').onclick=()=>{try{const id=$('semantic').value;if(!cat.some(x=>x.id===id&&x.mode==='semantic'))throw Error('不是可交接语义平台');$('prompt').value=ex.prompt(id==='v4-claude'?'v4-chatgpt':id,$('goal').value,cat);}catch(e){$('prompt').value='拒绝：'+e.message;}};
$('semantic').onchange=$('goal').oninput=()=>{$('prompt').value='';};
let requestedReviewGroup=new URLSearchParams(location.search).get('group');
function current(){return history.groups.find(g=>g.id===$('group').value);}
function openCandidateEvidence(provider){
 $('reviewEvidenceSection').scrollIntoView({block:'start'});
 if(busy||!known)return status('审查组尚未读取，请刷新后重试。');
 const matching=history.groups.find(group=>group.items.some(item=>item.provider===provider));
 if(!matching)return status('此候选尚无已保存的审查证据。');
 $('group').value=matching.id;$('viewProvider').value=provider;
 $('display').value='saved';$('query').value='';$('kind').value='';page=0;
 controls();render();
}
function controls(){$('save').disabled=busy||!known||!stageValid||!staged.length||pendingProvider!==$('provider').value;$('refresh').disabled=busy;$('stage').disabled=busy;$('group').disabled=busy;$('provider').disabled=busy;$('title').disabled=busy||!!current();}
function populate(){const selected=$('group').value;$('group').replaceChildren();const o=add($('group'),'option','新建组');o.value='';for(const g of history.groups){const opt=add($('group'),'option',`${g.title} · ${g.items.length} 条 · r${g.rev}`);opt.value=g.id;}if(history.groups.some(g=>g.id===selected))$('group').value=selected;controls();}
async function refresh(){if(busy)return;busy=true;known=false;controls();try{const r=await chrome.storage.local.get(KEY);history=r[KEY]===undefined?groups.empty():groups.validate(r[KEY]);known=true;populate();const requested=requestedReviewGroup;requestedReviewGroup=null;if(requested&&history.groups.some(g=>g.id===requested)){$('group').value=requested;$('display').value='saved';}status('独立历史已读取；原图库未修改。');}catch(e){status('历史读取失败，禁止写入：'+e.message);}finally{busy=false;controls();render();}}
function render(){const items=$('display').value==='saved'?current()?.items||[]:staged;const r=groups.view(items,{provider:$('viewProvider').value,kind:$('kind').value,q:$('query').value,sort:$('sort').value});const pages=Math.max(1,Math.ceil(r.length/50));page=Math.min(page,pages-1);$('viewCount').textContent=`${r.length} 条 · ${page+1}/${pages} 页 · 未核验`;$('prev').disabled=page===0;$('next').disabled=page+1>=pages;$('results').replaceChildren();for(const row of r.slice(page*50,(page+1)*50)){const a=add($('results'),'article','');add(a,'p',`${cat.find(x=>x.id===row.provider)?.name||row.provider} · ${row.kind} · 许可未知`);if(row.assetId)add(a,'p','素材 ID：'+row.assetId);link(a,'打开图片地址（访问外站）',row.imageUrl);add(a,'p',row.imageUrl);if(row.sourceUrl)link(a,'原始来源（访问外站）',row.sourceUrl);}}
$('stage').onclick=()=>{stageValid=false;try{if($('input').value.length>2*1024*1024)throw Error('输入过大');const next=groups.parse($('mode').value,$('provider').value,JSON.parse($('input').value));staged=next;stageValid=true;pendingProvider=$('provider').value;$('display').value='stage';page=0;status(`已暂存 ${next.length} 条，尚未保存`);render();}catch(e){status('拒绝导入，原暂存保留：'+e.message);}controls();};
function invalidateStage(){stageValid=false;controls();status('输入已变化，需重新校验后才能保存；原暂存仍可查看。');}
$('provider').onchange=$('mode').onchange=$('input').oninput=invalidateStage;$('group').onchange=()=>{page=0;controls();render();};$('refresh').onclick=refresh;
$('save').onclick=async()=>{if(busy||!known||!stageValid||!staged.length||pendingProvider!==$('provider').value)return;const old=current(),title=old?.title||$('title').value.trim(),id=old?.id||'v4g-'+crypto.randomUUID();if(!confirm(`保存 ${staged.length} 条未核验记录到「${title}」？仅保存到 V4 独立审查库。`))return;busy=true;controls();try{const r=await groups.persist(chrome.storage.local,navigator.locks,{id,title,rev:old?.rev||0,now:Date.now(),items:staged});history=r.state;populate();$('group').value=id;$('display').value='saved';status(r.changed?'独立组保存并回读确认':'重复证据，未写入');}catch(e){known=false;status('未确认保存，请刷新核对：'+e.message);}finally{busy=false;controls();render();}};
$('export').onclick=()=>{const g=current();if(busy||!known||!g)return status('请先选择已保存组');const blob=new Blob([JSON.stringify({schema:'jingsou-v4-review-group-1',productionImport:false,group:g,evidence:globalThis.JingSouLabBridge.evidenceView(g.items,items=>groups.view(items))},null,2)],{type:'application/json'});const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=JingSouExportNames.filename('实验室审查组',chrome.runtime.getManifest().version);a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};
for(const id of ['query','viewProvider','kind','sort','display'])$(id).oninput=()=>{page=0;render();};$('prev').onclick=()=>{page--;render();};$('next').onclick=()=>{page++;render();};
function clearRequest(){requestEpoch++;$('request').value='';$('apiConsent').checked=false;}
$('apiFile').onchange=clearRequest;$('apiConsent').onchange=()=>{requestEpoch++;$('request').value='';};$('clearRequest').onclick=()=>{clearRequest();$('apiFile').value='';$('uploadReceipt').value='';};
$('prepare').onclick=async()=>{const f=$('apiFile').files[0],e=++requestEpoch;$('request').value='';try{if(!f||!$('apiConsent').checked||f.size>V4ContractsN.MAX)throw Error('需要合规图片与授权');const bytes=new Uint8Array(await f.arrayBuffer());if(e!==requestEpoch||!$('apiConsent').checked||$('apiFile').files[0]!==f)return;$('request').value=JSON.stringify(V4ContractsN.upload(bytes,f.type,true));}catch(err){if(e===requestEpoch)$('request').value='拒绝：'+err.message;}};
$('prepareGet').onclick=()=>{requestEpoch++;try{$('request').value=JSON.stringify(V4ContractsN.similar(JSON.parse($('uploadReceipt').value)));}catch(e){$('request').value='拒绝：'+e.message;}};
controls();refresh();

/* Learner image candidates stay in a separate evidence ledger, never the search-result groups. */
(()=>{
 const H=globalThis.JingSouImageCandidateHandoff;
 if(!H||!document.getElementById('learnerCandidateSection'))return;
 const $id=id=>document.getElementById(id),params=new URLSearchParams(location.search);
 let pending=null,selected=null,saved=[],decisionBusy=false;const pairIds=new Set();
 const say=message=>{$id('learnerCandidateStatus').textContent=message;};
 function link(parent,label,url){const a=document.createElement('a');a.textContent=label;a.href=url;a.target='_blank';a.rel='noopener noreferrer';parent.append(a);}
 function candidateCard(row,container,isPending=false){
  const card=document.createElement('article');card.className='learner-candidate-card';
  const title=document.createElement('strong');title.textContent=(isPending?'待接收':'已接收')+' · '+row.imageHost;
  const meta=document.createElement('p');meta.textContent=`${row.width} × ${row.height} px · ${new Date(row.createdAt).toLocaleString()} · 未核验 · 许可未知`;
  const source=document.createElement('p');link(source,'打开观察页面（非认证来源）',row.sourcePage);
  const image=document.createElement('p');link(image,'打开图片候选',row.imageUrl);
  const detail=document.createElement('p');if(row.detailCandidateUrl)link(detail,'打开待核验的关联详情链接',row.detailCandidateUrl);else detail.textContent='未发现可独立核对的关联详情链接。';
  const structure=document.createElement('p');
  structure.textContent=row.cardStructure?.candidates?.length
   ? '结果卡结构候选（非正式规则）：'+row.cardStructure.candidates.slice(0,3).map(x=>x.selector+' × '+x.matchCount).join('；')
   : '未取得可重复匹配的结果卡结构候选。';
  const note=document.createElement('p');note.textContent='观察站点：'+row.sourceOrigin+'；详情及原图均未认证；不自动下载或导入正式图库。';
  const identity=document.createElement('p');
  identity.textContent=row.manualContext
   ? '人工交接来源 '+row.manualContext.engineId+' · 交接 '+row.manualContext.handoffId.slice(0,8)+
     (row.manualContext.structureSnapshotId?' · 结构样本 '+row.manualContext.structureSnapshotId.slice(0,8)+'（未核验）':' · 未附结构样本')
   : row.provenance
    ? '图库来源 '+row.provenance.taskId+' · '+row.provenance.engineId+' · '+row.provenance.resultId
    : '外部观察';
  const receipt=document.createElement('p');
  receipt.textContent='候选 '+row.candidateId+' · 目标 独立视觉证据库'+(row.acceptedAt?' · 已接收 '+new Date(row.acceptedAt).toLocaleString():' · 待接收');
  card.append(title,meta,source,image,detail,structure,identity,receipt,note);
  if(!isPending){const choose=document.createElement('button');choose.type='button';choose.textContent='选择此条证据';choose.onclick=()=>{if(decisionBusy)return;selected=row;updateControls();say('已选择 '+row.candidateId+'；仍为未核验候选。');};card.append(choose);
   const label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.checked=pairIds.has(row.candidateId);
   check.onchange=()=>{if(decisionBusy||check.checked&&pairIds.size>=2){check.checked=pairIds.has(row.candidateId);return;}if(check.checked)pairIds.add(row.candidateId);else pairIds.delete(row.candidateId);updateControls();};
   label.append(check,document.createTextNode('加入双样本对照'));card.append(label);}
  container.append(card);
 }
 function updateControls(){$id('learnerCandidateAccept').disabled=decisionBusy||!pending;$id('learnerCandidateReject').disabled=decisionBusy||!pending;$id('learnerCandidateExport').disabled=decisionBusy||!selected||!H.validSaved(selected);$id('learnerCandidateRefresh').disabled=decisionBusy;$id('learnerPairExport').disabled=decisionBusy||pairIds.size!==2;$id('learnerPairStatus').textContent='已选 '+pairIds.size+'/2 条；审核草稿不会部署规则。';}
 async function refresh(){
  pending=null;selected=null;saved=[];pairIds.clear();$id('learnerCandidateSummary').textContent='';$id('learnerCandidatePending').replaceChildren();$id('learnerCandidateRows').replaceChildren();
  try{
   const token=params.get('imageHandoff');
   if(token){pending=await H.receive(chrome.storage.session,token);candidateCard(pending,$id('learnerCandidatePending'),true);say('已读取一次性交接：目标来源与图片尺寸已绑定；请确认归档。');}
   else say('没有新的待接收令牌；以下为本机已接收候选。');
  }catch(error){say('待接收候选不可用：'+String(error?.message||error));}
  try{
   saved=await H.list(chrome.storage.local);
   const grouped=H.groupCandidates(saved);
   $id('learnerCandidateSummary').textContent=grouped.length+' 个精确图片地址 · '+saved.length+' 次观察 · '+grouped.filter(g=>g.dimensionConflict).length+' 组尺寸冲突；相同 URL 不代表相同图片内容。';
   for(const group of [...grouped].reverse()){
    const section=document.createElement('section'),heading=document.createElement('h4');
    heading.textContent=group.sourcePages.length+' 个来源 · '+group.observations.length+' 次观察'+(group.dimensionConflict?' · 尺寸冲突，待复核':'');
    section.append(heading);$id('learnerCandidateRows').append(section);
    for(const row of [...group.observations].reverse()){candidateCard(row,section);if(!selected)selected=row;}
   }
   if(!saved.length&&!pending)say('当前没有学习器图片候选；请先在学习台点选图片并交接。');
  }catch(error){say('候选库读取失败，未覆盖原记录：'+String(error?.message||error));}
  updateControls();
 }
 async function decide(accept){
  if(!pending||decisionBusy)return;
  const token=pending.token;
  decisionBusy=true;updateControls();
  try{
   if(accept)await H.accept(chrome.storage.session,chrome.storage.local,navigator.locks,token);
   else await H.reject(chrome.storage.session,chrome.storage.local,navigator.locks,token);
   pending=null;params.delete('imageHandoff');
   globalThis.history.replaceState(null,'',location.pathname+(params.toString()?'?'+params.toString():'')); 
   await refresh();
   say(accept?'已归档到独立候选库；仍为未核验，未写入正式图库。':'已拒绝本次待接收候选；未删除历史或写入正式图库。');
  }catch(error){say('候选操作未确认：'+String(error?.message||error));}
  finally{decisionBusy=false;updateControls();}
 }
 $id('learnerCandidateAccept').onclick=()=>void decide(true);
 $id('learnerCandidateReject').onclick=()=>void decide(false);
 $id('learnerCandidateExport').onclick=()=>{
  if(decisionBusy||!selected||!H.validSaved(selected))return;
  try{const pack=H.exportRecord(selected),blob=new Blob([JSON.stringify(pack,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=JingSouExportNames.filename('学习器图片候选证据',chrome.runtime.getManifest().version);a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);say('已导出独立候选证据；仍未认证原图或许可。');}
  catch(error){say('导出失败：'+String(error?.message||error));}
 };
 $id('learnerPairExport').onclick=async()=>{
  if(decisionBusy||pairIds.size!==2)return;
  decisionBusy=true;updateControls();
  try{
   const pack=await H.reviewSavedCardPair(chrome.storage.local,[...pairIds]);
   const blob=new Blob([JSON.stringify(pack,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
   a.href=url;a.download=JingSouExportNames.filename('双样本结果卡审核草稿',chrome.runtime.getManifest().version);a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
   say('共同结构 '+pack.cardSelector+'；已请求导出非执行审核草稿。标题、链接、封面及实机双样本仍须核验。');
  }catch(error){say('双样本审核未通过：'+String(error?.message||error));}
  finally{decisionBusy=false;updateControls();}
 };
 $id('learnerCandidateRefresh').onclick=()=>{if(!decisionBusy)void refresh();};void refresh();
})();
