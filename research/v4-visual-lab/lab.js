'use strict';
const $=id=>document.getElementById(id), adapter=globalThis.V4VisualAdapter, catalog=globalThis.V4CandidatesN.catalog(globalThis.V4VisualCandidates,globalThis.V4Expansion);
const add=(parent,tag,text)=>{const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;};
const link=(parent,label,url)=>{const el=add(parent,'a',label);el.href=url;el.target='_blank';el.rel='noopener noreferrer';};
const evidenceLabels={'provider-doc':'官方说明','mobile-doc':'移动端说明','community-list':'第三方线索'};
function render(){const rows=catalog.filter(x=>(!$('kind').value||x.kind===$('kind').value)&&(!$('evidence').value||x.evidence===$('evidence').value));$('count').textContent=`显示 ${rows.length} / ${catalog.length} 项 · 全部未实站验收`;$('rows').replaceChildren();for(const x of rows){const row=add($('rows'),'article','');add(row,'h3',x.name+' · '+x.region);add(row,'p',evidenceLabels[x.evidence]+' · '+x.note);link(row,'来源证据',x.source);if(x.mode!=='research'){row.append(document.createTextNode('　'));link(row,'打开官网（手动）',x.home);}}}
$('kind').addEventListener('change',render);$('evidence').addEventListener('change',render);render();
const form=$('kagi'), input=$('image'), consent=$('consent'), send=$('send'), status=$('status');let busy=false, revision=0;
function update(){revision++;send.disabled=busy||input.files.length!==1||!consent.checked;status.textContent=busy?'正在校验文件头':'请选择图片并明确同意后提交。';}
input.addEventListener('change',()=>{consent.checked=false;update();});consent.addEventListener('change',update);update();
form.addEventListener('submit',async event=>{event.preventDefault();if(busy||!consent.checked||input.files.length!==1)return;const file=input.files[0],snapshot=revision;busy=true;send.disabled=true;try{const head=new Uint8Array(await file.slice(0,8).arrayBuffer());const result=adapter.checkHeader(file,head);if(snapshot!==revision||input.files[0]!==file||!adapter.canSubmit({selected:input.files.length,consent:consent.checked,headerResult:result,busy:false}))throw Error(result.ok?'选择或授权发生变化，请重新提交':`文件检查未通过：${result.code}`);const r=adapter.requestFor('v4-kagi');if(form.action!==r.action||form.method!==r.method||form.enctype!==r.enctype||input.name!==r.field)throw Error('提交目标不匹配');status.textContent='已发起提交；上传及搜索结果尚未确认。';HTMLFormElement.prototype.submit.call(form);}catch(err){busy=false;update();status.textContent=String(err.message||err);}});

const ex=globalThis.V4Expansion;let staged=[],openedManualHandoff=null,confirmedManualGrant=null,learnerGrantContext=null,handoffEpoch=0;
function clearStructureRead(){
 $('readStructure').disabled=true;
 $('readStructureStatus').textContent='';
 $('readStructureRows').replaceChildren();
}
function renderStructure(snapshot){
 const box=$('readStructureRows');box.replaceChildren();
 const c=snapshot.counts;
 add(box,'p','结构统计：图片 '+c.images+'（抽样 '+c.imageScanCount+'，已加载 '+c.loadedImages+'，有布局尺寸 '+c.laidOutImages+'）；链接 '+c.links+'；视频 '+c.videos+'；按钮 '+c.buttons+'；文件上传控件 '+c.fileInputs+'。');
 const list=document.createElement('ul');box.append(list);
 if(!snapshot.signatures.length)add(list,'li','未发现重复的 class 结构样本。');
 for(const item of snapshot.signatures){
  const sample=item.samples[0]||{imageDescendants:0,linkDescendants:0,childCount:0};
  add(list,'li',item.tag+' .'+item.classes.join('.')+' × '+item.count+
   '（样本子节点 '+sample.childCount+'，图片后代 '+sample.imageDescendants+'，链接后代 '+sample.linkDescendants+'）');
 }
 if(snapshot.truncated)add(box,'p','页面节点或图片数量超过本次扫描上限，样本已截断。');
}
for(const x of catalog.filter(x=>x.mode==='manual'||x.mode==='semantic')){const option=add($('handoff'),'option',x.name);option.value=x.id;}
function refreshHandoff(){
 handoffEpoch++;
 openedManualHandoff=null;confirmedManualGrant=null;learnerGrantContext=null;
 $('confirmHandoff').disabled=true;$('openLearnerPicker').disabled=true;clearStructureRead();
 const x=catalog.find(x=>x.id===$('handoff').value);if(!x)return;
 $('handoffLink').href=x.home;$('makePrompt').disabled=x.mode!=='semantic';$('prompt').value='';
 $('handoffInfo').textContent=x.mode==='semantic'?x.note:ex.handoff(catalog,x.id).instruction;
}
$('handoff').addEventListener('change',refreshHandoff);refreshHandoff();
$('handoffLink').addEventListener('click',async event=>{
 const selected=catalog.find(x=>x.id===$('handoff').value);if(selected?.mode!=='manual')return;
 event.preventDefault();const epoch=++handoffEpoch;openedManualHandoff=null;confirmedManualGrant=null;learnerGrantContext=null;$('openLearnerPicker').disabled=true;clearStructureRead();$('confirmHandoff').disabled=true;
 try{
  const message=JingSouLabBridge.manualRequest(JingSouEngineRegistry,V4Expansion,
   {type:'labRunFormalSearch',mode:'manual',action:'open-official-page',engineId:selected.id,consent:true});
  const r=await chrome.runtime.sendMessage(message);
  if(epoch!==handoffEpoch||$('handoff').value!==selected.id)return;
  const receipt=JingSouManualHandoff.readReceipt(r,selected.id);
  if(receipt.targetUrl!==new URL(selected.home).href||typeof r.handoffId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(r.handoffId))throw Error('人工交接回执身份无效');
  openedManualHandoff={engineId:selected.id,tabId:r.tabId,handoffId:r.handoffId};$('confirmHandoff').disabled=r.auditSaved!==true;
  $('handoffInfo').textContent=receipt.instruction+' '+JingSouManualHandoff.formatLimits(receipt.limits)+
   (r.auditSaved===true?' 已打开官方页面，交接记录已保存；':' 已打开官方页面，但交接审计记录未能保存，请检查本地存储；')+
   '请本人完成上传和搜索，完成后返回本页点击“确认结果页”。镜搜不会自动上传或提交。';
 }catch(e){if(epoch===handoffEpoch)$('handoffInfo').textContent='人工交接失败：'+String(e?.message||e);}
});
$('confirmHandoff').addEventListener('click',async()=>{
 const opened=openedManualHandoff;if(!opened||$('handoff').value!==opened.engineId)return;const epoch=handoffEpoch;
 try{
  const row=catalog.find(x=>x.id===opened.engineId);if(!row||row.mode!=='manual')throw Error('候选状态已变化');
  const origin=new URL(row.home).origin,granted=await chrome.permissions.request({origins:[origin+'/*']});
  if(epoch!==handoffEpoch||opened!==openedManualHandoff)return;
  if(!granted)throw Error('未授予该网站读取权限；没有读取页面内容。');
  const message=JingSouLabBridge.manualConfirmationRequest(JingSouEngineRegistry,V4Expansion,
   {type:'confirmManualVisualResultsPage',mode:'manual',action:'confirm-results-page',engineId:opened.engineId,tabId:opened.tabId,handoffId:opened.handoffId,consent:true});
  const result=await chrome.runtime.sendMessage(message);
  if(epoch!==handoffEpoch||opened!==openedManualHandoff)return;
  if(!result?.ok||result.status!=='RESULTS_PAGE_CONFIRMED'||result.engineId!==opened.engineId||result.tabId!==opened.tabId||result.origin!==origin||result.readOnly!==true||result.automatedUpload!==false||result.automatedSubmit!==false||result.automatedCollection!==false||typeof result.documentId!=='string'||!result.documentId||typeof result.grantToken!=='string'||!Number.isFinite(result.expiresAt)||result.expiresAt<=Date.now())throw Error(result?.error||'结果页身份确认未完成');
  confirmedManualGrant={engineId:opened.engineId,tabId:opened.tabId,grantToken:result.grantToken,expiresAt:result.expiresAt};
  learnerGrantContext={...confirmedManualGrant};$('openLearnerPicker').disabled=false;
  openedManualHandoff=null;$('confirmHandoff').disabled=true;$('readStructure').disabled=false;
  $('handoffInfo').textContent='结果页身份已确认：'+result.origin+' · 文档 '+result.documentId.slice(0,12)+
   '；只读身份凭证有效5分钟；Chrome 单站权限会保留，需在扩展管理中撤销。尚未采集图片。';
  $('readStructureStatus').textContent='已确认页面身份。点击“只读检查结果页结构”后才会读取有限结构统计。';
 }catch(error){if(epoch===handoffEpoch)$('handoffInfo').textContent='结果页确认失败：'+String(error?.message||error);}
});
$('openLearnerPicker').addEventListener('click',async()=>{
 const grant=learnerGrantContext;if(!grant)return;
 if(Date.now()>=grant.expiresAt){learnerGrantContext=null;$('openLearnerPicker').disabled=true;$('readStructureStatus').textContent='只读授权已过期，请重新打开官网并确认结果页。';return;}
 try{
  const url=JingSouManualLearnerBridge.buildLearnerUrl(chrome.runtime.getURL('resource/learner.html'),grant);
  const tab=await chrome.tabs.create({url});if(!Number.isInteger(tab?.id))throw Error('学习器标签页未能打开');
  $('readStructureStatus').textContent='已打开学习器。请绑定原结果页标签，人工点选图片并交接；候选仍未核验，不进入正式图库。';
 }catch(error){$('readStructureStatus').textContent='学习器打开失败：'+String(error?.message||error);}
});
$('readStructure').addEventListener('click',async()=>{
 const grant=confirmedManualGrant;if(!grant)return;const epoch=handoffEpoch;
 if(Date.now()>=grant.expiresAt){confirmedManualGrant=null;clearStructureRead();$('readStructureStatus').textContent='只读身份凭证已过期，请重新打开官网并确认结果页。';return;}
 $('readStructure').disabled=true;$('readStructureStatus').textContent='正在执行有界只读结构检查……';
 try{
  const message=JingSouLabBridge.manualReadRequest(JingSouEngineRegistry,V4Expansion,
   {type:'readManualVisualResultsPage',mode:'manual',action:'read-only-structure',engineId:grant.engineId,
    tabId:grant.tabId,grantToken:grant.grantToken,consent:true});
  const result=await chrome.runtime.sendMessage(message);
  if(epoch!==handoffEpoch||grant!==confirmedManualGrant)return;
  if(!result?.ok||result.status!=='READ_ONLY_STRUCTURE_CAPTURED')throw Error(result?.error||'只读结构样本未确认');
  renderStructure(result.snapshot);confirmedManualGrant=null;
  $('readStructureStatus').textContent='结构样本已保存（'+(result.duplicate?'读取回执重放':'本次读取')+'）。它仅是未核验结构证据，不代表结果卡、图片来源或分页规则已验证；未生成 parser、未写入图库。';
 }catch(error){
  if(epoch!==handoffEpoch||grant!==confirmedManualGrant)return;
  $('readStructureStatus').textContent='只读结构检查失败：'+String(error?.message||error);
  if(Date.now()>=grant.expiresAt)confirmedManualGrant=null;else $('readStructure').disabled=false;
 }
});
$('makePrompt').addEventListener('click',()=>{try{$('prompt').value=ex.prompt($('handoff').value,$('goal').value,catalog);}catch(e){$('prompt').value=e.message;}});
$('stage').addEventListener('click',()=>{try{const raw=$('records').value;if(raw.length>2*1024*1024)throw Error('输入超过2 MiB');const data=JSON.parse(raw);const next=$('inputMode').value==='vision'?ex.parseVision(data):ex.manualStage(data);staged=next;$('stageRows').replaceChildren();for(const x of staged.slice(0,100)){const row=add($('stageRows'),'article','');add(row,'p',x.kind+' · 未核验 · 许可未知');add(row,'p',x.imageUrl);if(x.sourceUrl)link(row,'人工核查来源',x.sourceUrl);}$('stageStatus').textContent=`暂存 ${staged.length} 条，显示前100条；未写入原图库。`;$('export').disabled=!staged.length;}catch(e){$('stageStatus').textContent='拒绝导入，保留原暂存：'+e.message;}});
$('export').addEventListener('click',()=>{if(!staged.length)return;const u=URL.createObjectURL(new Blob([JSON.stringify(ex.exportStage(staged),null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download=JingSouExportNames.filename('实验室暂存证据',chrome.runtime.getManifest().version);a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);});
