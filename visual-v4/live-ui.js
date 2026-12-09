'use strict';
const $=id=>document.getElementById(id),api=V4LiveAPI,ex=V4Expansion,groups=V4GroupsN.api(V4CandidatesN.catalog(V4VisualCandidates,ex),ex,V4ContractsN),KEY=V4GroupsN.KEY,review=V4ApiReview;
let active=null,rows=[],known=null,saving=false,epoch=0,reviewSaving=false,reviewEpoch=0,auditEpoch=0,reviewReady=false,reviewRevision=null;
const say=message=>{$('status').textContent=message;};
const reviewSay=message=>{$('reviewStatus').textContent=message;};
function controls(){
 const busy=!!active||saving;
 for(const id of ['kind','credential','file','consent','send','refresh','group','title'])$(id).disabled=busy;
 $('cancel').disabled=!active;$('save').disabled=busy||!known||!rows.length;
 $('reviewProvider').disabled=reviewSaving;
 $('reviewSave').disabled=reviewSaving||!reviewReady;
 $('reviewLegacyLoad').disabled=reviewSaving||!reviewReady;
 $('reviewLoad').disabled=reviewSaving;
 for(const id of ['reviewTermsUrl','reviewPrivacyUrl','reviewAuthMethod','reviewScope','reviewSearchCapability','reviewImageHandling','reviewRetention','reviewLicenseDownload','reviewPricingQuota','reviewRateLimit','reviewAutomationPolicy','reviewReviewer','reviewDecision','reviewNotes','reviewEvidenceUrls',...Object.values(checkMap)])$(id).disabled=reviewSaving||!reviewReady;
}
function render(){
 const box=$('rows');box.replaceChildren();
 for(const r of rows){const p=document.createElement('p');p.textContent=r.kind+' · '+(r.assetId||'无素材 ID')+' · '+r.imageUrl;box.append(p);}
 controls();
}
function invalidate(){epoch++;rows=[];render();}
for(const id of ['kind','file','credential','consent'])$(id).onchange=()=>{
 invalidate();
 if(id==='kind'){$('reviewProvider').value=$('kind').value;void refreshReview();}
};
function populate(selected){
 $('group').replaceChildren();
 for(const x of [{id:'',title:'新建组'},...known.groups]){
  const o=document.createElement('option');o.value=x.id;o.textContent=x.title;$('group').append(o);
 }
 if(known.groups.some(x=>x.id===selected))$('group').value=selected;
}
async function refresh(){
 if(active||saving)return;
 known=null;saving=true;controls();
 try{const data=await chrome.storage.local.get(KEY);known=data[KEY]===undefined?groups.empty():groups.validate(data[KEY]);populate($('group').value);say('已读取独立审查组；与 API 授权审查记录分开保存。');}
 catch{say('独立历史读取失败；禁止写入');}
 finally{saving=false;controls();}
}
$('refresh').onclick=refresh;
async function recordAudit(kind,taskId,sequence,stage,fields={}){
 const p=review.providers[kind];
 const event={
  eventId:crypto.randomUUID(),taskId,provider:p.id,at:Date.now(),sequence:++sequence.value,stage,
  method:fields.method??null,origin:fields.origin??null,path:fields.path??null,
  httpStatus:fields.httpStatus??null,contentType:fields.contentType??'',
  responseBytes:fields.responseBytes??null,resultCount:fields.resultCount??null,
  errorCode:fields.errorCode??null,admission:fields.admission??'none'
 };
 await review.appendAudit(chrome.storage.local,navigator.locks,event);
 return sequence.value;
}
$('send').onclick=async()=>{
 if(active||saving)return;
 const kind=$('kind').value,f=$('file').files[0],key=$('credential').value;
 if(!$('consent').checked||!f||!['image/jpeg','image/png'].includes(f.type)||f.size<8||f.size>V4ContractsN.MAX||key.length<8){say('请选择有效图片、凭据并明确授权');return;}
 const p=api.get(kind);
 if(!confirm(`发送非保密测试图片到 ${p.origin}？可能产生费用；Shutterstock 将先上传再查询。`))return;
 invalidate();
 const e=epoch,controller=new AbortController(),taskId=crypto.randomUUID(),sequence={value:0};
 let lastStage='',auditFailed=false;
 active=controller;controls();$('credential').value='';$('consent').checked=false;
 const timer=setTimeout(()=>controller.abort(),60000);
 try{
  await recordAudit(kind,taskId,sequence,'CONSENT_CONFIRMED');
  const permission=await chrome.permissions.request({origins:[p.origin+'/*']});
  if(!permission){lastStage='REQUEST_FAILED';try{await recordAudit(kind,taskId,sequence,'REQUEST_FAILED',{errorCode:'PERMISSION_DENIED'});}catch(error){auditFailed=true;throw error;}throw Error('未授予供应商访问权限');}
  await recordAudit(kind,taskId,sequence,'PERMISSION_GRANTED');
  if(controller.signal.aborted)throw Error('已取消');
  const bytes=new Uint8Array(await f.arrayBuffer());
  if(e!==epoch||controller.signal.aborted)throw Error('已取消');
  await recordAudit(kind,taskId,sequence,'NETWORK_SLOT_REQUESTED',{admission:'requested'});
  const result=await JingSouNetworkAdmission.run(chrome.storage.local,navigator.locks,'paid-api:'+kind,async()=>{
   await recordAudit(kind,taskId,sequence,'NETWORK_SLOT_ACQUIRED',{admission:'acquired'});
   return api.run({kind,bytes,mime:f.type,credential:key,consent:true,signal:controller.signal,
    onAudit:async event=>{lastStage=event.stage;try{await recordAudit(kind,taskId,sequence,event.stage,event);}catch(error){auditFailed=true;throw error;}}},fetch);
  },{wait:false,current:()=>e===epoch&&!controller.signal.aborted});
  if(e===epoch&&!controller.signal.aborted){
   try{await recordAudit(kind,taskId,sequence,'TASK_COMPLETED',{resultCount:result.length});}
   catch(error){auditFailed=true;throw error;}
   if(e!==epoch||controller.signal.aborted)return;
   rows=result;
   say(`返回 ${rows.length} 条未核验证据；请求、响应和解析摘要已写入独立审计日志，结果尚未保存。`);
  }else say('已取消，不接收迟到结果');
 }catch(err){
  if(!auditFailed&&!['REQUEST_FAILED','CANCELLED'].includes(lastStage)){
   const message=String(err?.message||'');
   const code=controller.signal.aborted?'ABORTED':message.includes('访问权限')?'PERMISSION_DENIED':message.includes('供应商 HTTP 429')?'HTTP_429':message.includes('供应商 HTTP 403')?'HTTP_403':message.includes('供应商 HTTP 401')?'HTTP_401':message.includes('网络准入')?'ADMISSION_REJECTED':'INVALID_RESPONSE';
   const stage=code==='ADMISSION_REJECTED'?'NETWORK_SLOT_REJECTED':'REQUEST_FAILED';
   await recordAudit(kind,taskId,sequence,stage,{errorCode:code,admission:stage==='NETWORK_SLOT_REJECTED'?'rejected':'none'}).catch(()=>{});
  }
  say(auditFailed?'API 请求审计写入失败；本次请求结果不予接收，请先检查本地审计存储。':controller.signal.aborted?'已取消或超时；已发送内容无法撤回':(/^供应商 HTTP \d+$/.test(err.message)?err.message:'请求未完成：检查接口授权、图片格式、网络或供应商回执；未自动重试'));
 }finally{
  clearTimeout(timer);active=null;render();await refreshAudit().catch(()=>{});
 }
};
$('cancel').onclick=()=>{epoch++;active?.abort();say('正在取消；已发送内容无法撤回');};
$('save').onclick=async()=>{
 if(active||saving||!known||!rows.length)return;
 const selected=$('group').value,old=known.groups.find(x=>x.id===selected);
 if(selected&&!old){say('目标组已变化，请刷新');return;}
 const title=old?.title||$('title').value.trim();
 if(!title||!confirm(`将 ${rows.length} 条未核验证据追加到「${title}」？不写入原图库或 API 审查日志。`))return;
 saving=true;controls();
 try{
  const id=old?.id||'v4g-'+crypto.randomUUID();
  const r=await groups.persist(chrome.storage.local,navigator.locks,{id,title,rev:old?.rev||0,now:Date.now(),items:rows});
  known=r.state;populate(id);say(r.changed?'独立结果组保存并回读确认':'完全重复，未写入');rows=[];
 }catch{known=null;say('未确认保存；请刷新独立历史核对');}
 finally{saving=false;render();}
};

const checkMap={
 officialDocs:'checkOfficialDocs',terms:'checkTerms',privacy:'checkPrivacy',authentication:'checkAuthentication',
 permissionScope:'checkPermissionScope',searchCapability:'checkSearchCapability',imageHandling:'checkImageHandling',
 retention:'checkRetention',licenseDownload:'checkLicenseDownload',pricingQuota:'checkPricingQuota',
 rateLimit:'checkRateLimit',automationPolicy:'checkAutomationPolicy'
};
function setReviewForm(row){
 for(const id of ['reviewTermsUrl','reviewPrivacyUrl','reviewAuthMethod','reviewScope','reviewSearchCapability','reviewImageHandling','reviewRetention','reviewLicenseDownload','reviewPricingQuota','reviewRateLimit','reviewAutomationPolicy','reviewReviewer','reviewDecision','reviewNotes'])
  $(id).value=row[id.replace(/^review/,'').replace(/^./,c=>c.toLowerCase())]??'';
 $('reviewTermsUrl').value=row.termsUrl||'';$('reviewPrivacyUrl').value=row.privacyUrl||'';
 $('reviewAuthMethod').value=row.authMethod||'';$('reviewScope').value=row.scope||'';
 $('reviewSearchCapability').value=row.searchCapability||'';$('reviewImageHandling').value=row.imageHandling||'';
 $('reviewRetention').value=row.retention||'';$('reviewLicenseDownload').value=row.licenseDownload||'';
 $('reviewPricingQuota').value=row.pricingQuota||'';$('reviewRateLimit').value=row.rateLimit||'';
 $('reviewAutomationPolicy').value=row.automationPolicy||'';$('reviewReviewer').value=row.reviewer||'';
 $('reviewDecision').value=row.decision||'pending';$('reviewNotes').value=row.notes||'';
 $('reviewEvidenceUrls').value=(row.evidenceUrls||[]).join('\n');
 for(const [key,id] of Object.entries(checkMap))$(id).checked=!!row.checks?.[key];
}
function collectReview(){
 const kind=$('reviewProvider').value,base=review.emptyReview(kind);
 const evidenceUrls=$('reviewEvidenceUrls').value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 const checks=Object.fromEntries(Object.entries(checkMap).map(([key,id])=>[key,$(id).checked]));
 return {...base,decision:$('reviewDecision').value,reviewer:$('reviewReviewer').value.trim(),
  termsUrl:$('reviewTermsUrl').value.trim(),privacyUrl:$('reviewPrivacyUrl').value.trim(),
  authMethod:$('reviewAuthMethod').value.trim(),scope:$('reviewScope').value.trim(),
  searchCapability:$('reviewSearchCapability').value.trim(),imageHandling:$('reviewImageHandling').value.trim(),
  retention:$('reviewRetention').value.trim(),licenseDownload:$('reviewLicenseDownload').value.trim(),
  pricingQuota:$('reviewPricingQuota').value.trim(),rateLimit:$('reviewRateLimit').value.trim(),
  automationPolicy:$('reviewAutomationPolicy').value.trim(),evidenceUrls,notes:$('reviewNotes').value.trim(),checks};
}
function renderDocs(kind){
 const p=review.providers[kind],box=$('apiReviewDocs');box.replaceChildren();
 $('apiReviewProviderSummary').textContent=`当前客户端接口域名：${p.origin}。认证：${p.authMethod} 当前范围：${p.scope}`;
 for(const url of p.docs){const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=url;box.append(a);}
}
async function refreshReview(){
 const kind=$('reviewProvider').value,token=++reviewEpoch;reviewReady=false;controls();renderDocs(kind);
 const current=()=>token===reviewEpoch&&$('reviewProvider').value===kind;
 try{
  const records=await review.listReviews(chrome.storage.local),latest=records.filter(x=>x.provider===kind).sort((a,b)=>b.revision-a.revision)[0];
  if(!current())return;
  reviewRevision=latest?.reviewId??null;
  setReviewForm(latest||review.emptyReview(kind));
  const host=$('apiReviewRecords');host.replaceChildren();
  for(const row of records.filter(x=>x.provider===kind).sort((a,b)=>b.revision-a.revision).slice(0,20)){
   const card=document.createElement('article');card.className='api-review-record';
   const title=document.createElement('strong');title.textContent=`版本 r${row.revision} · ${({pending:'待审查',approved:'人工审查通过',rejected:'拒绝'})[row.decision]}`;
   const meta=document.createElement('p');meta.textContent=new Date(row.updatedAt).toLocaleString()+' · 审查人：'+(row.reviewer||'未填写')+' · 证据链接 '+row.evidenceUrls.length+' 条';
   const missing=review.checkKeys.filter(k=>!row.checks[k]);
   const note=document.createElement('p');note.textContent=missing.length?'未完成核对：'+missing.join('、'):'所有核对项已勾选；仍以人工证据内容为准。';
   card.append(title,meta,note);host.append(card);
  }
  if(!host.childElementCount){const p=document.createElement('p');p.textContent='该供应商尚无独立审查版本。';host.append(p);}
  reviewSay(latest?'已读取最近审查版本；未自动继承“通过”结论。':'已载入该供应商的待审查模板；所有许可、费用和留存仍需人工核实。');
  reviewReady=true;
 }catch(error){if(current())reviewSay('审查记录读取失败：'+String(error?.message||error));}
 finally{if(current())controls();}
 if(current())await refreshAudit();
}
$('reviewProvider').onchange=()=>void refreshReview();
$('apiAuditRefresh').onclick=()=>void refreshAudit();
$('reviewLoad').onclick=()=>void refreshReview();
$('reviewSave').onclick=async()=>{
 if(reviewSaving||!reviewReady)return;const provider=$('reviewProvider').value;reviewSaving=true;controls();
 try{
  const row=await review.saveReview(chrome.storage.local,navigator.locks,collectReview(),Date.now(),reviewRevision);
  if($('reviewProvider').value===provider){reviewSay(`已追加保存 ${row.provider} 审查版本 r${row.revision}（${row.decision}）；不覆盖旧版本。`);await refreshReview();}
 }catch(error){if($('reviewProvider').value===provider)reviewSay('审查版本未保存：'+String(error?.message||error));}
 finally{reviewSaving=false;controls();}
};
$('reviewLegacyLoad').onclick=async()=>{
 if(reviewSaving||!reviewReady)return;
 const kind=$('reviewProvider').value,token=reviewEpoch,current=()=>token===reviewEpoch&&$('reviewProvider').value===kind;
 if(!confirm('将旧版资料载入当前表单作为待审查草稿？不会覆盖已保存版本，也不会继承原审核结论。'))return;
 reviewSaving=true;controls();
 try{
  const draft=await review.readLegacyDraft(chrome.storage.local,kind);
  if(!current())return;
  if(!draft){reviewSay('此供应商没有旧版审查资料。');return;}
  setReviewForm(draft);reviewSay('旧版资料已载入待审查草稿，未写入存储。核对后可保存新版本。');
 }catch{if(current())reviewSay('旧版资料无法安全读取；原始记录未修改。请核对旧版备份。');}
 finally{reviewSaving=false;controls();}
};
$('reviewExport').onclick=async()=>{
 try{
  const [reviews,audit]=await Promise.all([review.listReviews(chrome.storage.local),review.listAudit(chrome.storage.local)]);
  const bundle=review.exportBundle(reviews,audit),blob=new Blob([JSON.stringify(bundle,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=JingSouExportNames.filename('授权API独立审查与审计',chrome.runtime.getManifest().version);a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  reviewSay('已导出独立审查版本和脱敏请求审计；不包含凭据、图片字节或原始响应。');
 }catch(error){reviewSay('导出失败：'+String(error?.message||error));}
};
async function refreshAudit(){
 const token=++auditEpoch;
 try{
  const events=await review.listAudit(chrome.storage.local);if(token!==auditEpoch)return;const box=$('apiAuditRows');box.replaceChildren();
  for(const event of [...events].reverse().slice(0,100)){
   const card=document.createElement('article');card.className='api-audit-record';
   const p=Object.values(review.providers).find(x=>x.id===event.provider);
   const title=document.createElement('strong');title.textContent=(p?.name||event.provider)+' · '+event.stage;
   const meta=document.createElement('p');meta.textContent=new Date(event.at).toLocaleString()+' · 任务 '+event.taskId.slice(0,8)+' · #'+event.sequence+' · '+(event.method||'—')+' '+(event.path||'')+' · HTTP '+(event.httpStatus??'—');
   const detail=document.createElement('p');detail.textContent='响应 '+(event.responseBytes===null?'未知':event.responseBytes+' B')+' · 结果 '+(event.resultCount===null?'—':event.resultCount)+' · 准入 '+event.admission+' · '+(event.errorCode||'无错误码');
   card.append(title,meta,detail);box.append(card);
  }
  $('apiAuditStatus').textContent='本机审计事件 '+events.length+' 条；仅包含脱敏请求/响应元数据，不包含密钥、图片内容、请求正文或响应正文。';
  if(!events.length){const p=document.createElement('p');p.textContent='尚无真实 API 请求审计事件。';box.append(p);}
 }catch(error){if(token===auditEpoch)$('apiAuditStatus').textContent='审计日志读取失败：'+String(error?.message||error);}
}
function initialReviewProvider(search,fallback){
 const kinds=new URLSearchParams(search).getAll("kind");
 return kinds.length===1&&Object.hasOwn(review.providers,kinds[0])?kinds[0]:fallback;
}
$('reviewProvider').value=$('kind').value;
$('reviewProvider').value=initialReviewProvider(location.search,$('kind').value);
controls();refresh();void refreshReview();
