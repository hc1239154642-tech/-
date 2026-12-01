'use strict';
const $=id=>document.getElementById(id),review=V4ApiReview,registry=JingSouEngineRegistry;
let reviewSaving=false;
const checkMap={officialDocs:'checkOfficialDocs',terms:'checkTerms',privacy:'checkPrivacy',authentication:'checkAuthentication',permissionScope:'checkPermissionScope',searchCapability:'checkSearchCapability',imageHandling:'checkImageHandling',retention:'checkRetention',licenseDownload:'checkLicenseDownload',pricingQuota:'checkPricingQuota',rateLimit:'checkRateLimit',automationPolicy:'checkAutomationPolicy'};
function reviewSay(message){$('reviewStatus').textContent=message;}
function reviewProviders(){return Object.entries(review.providers).filter(([,p])=>registry.get(p.id)&&registry.get(p.id).registryStatus==='research-only');}
function renderReviewProviders(){const select=$('reviewProvider'),old=select.value;select.replaceChildren();for(const [key,p] of reviewProviders()){const option=document.createElement('option');option.value=key;option.textContent=registry.get(p.id).name;select.append(option);}if([...select.options].some(o=>o.value===old))select.value=old;}
function setReviewForm(row){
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
 const engine=registry.get(p.id);
 $('apiReviewProviderSummary').textContent=engine.name+' · '+engine.registryStatus+' · '+p.origin+'。'+p.authMethod+' '+p.scope;
 for(const url of p.docs){const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=url;box.append(a);}
}
async function refreshAudit(){
 try{
  const events=await review.listAudit(chrome.storage.local),box=$('apiAuditRows');box.replaceChildren();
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
 }catch(error){$('apiAuditStatus').textContent='审计日志读取失败：'+String(error?.message||error);}
}
async function refreshReview(){
 const kind=$('reviewProvider').value;renderDocs(kind);
 try{
  const records=await review.listReviews(chrome.storage.local),latest=records.filter(x=>x.provider===kind).sort((a,b)=>b.revision-a.revision)[0];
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
 }catch(error){reviewSay('审查记录读取失败：'+String(error?.message||error));}
 await refreshAudit();
}
$('reviewProvider').onchange=()=>void refreshReview();
$('apiAuditRefresh').onclick=()=>void refreshAudit();
$('reviewLoad').onclick=()=>void refreshReview();
$('reviewSave').onclick=async()=>{
 if(reviewSaving)return;reviewSaving=true;$('reviewSave').disabled=true;
 try{const row=await review.saveReview(chrome.storage.local,navigator.locks,collectReview());reviewSay(`已追加保存 ${row.provider} 审查版本 r${row.revision}（${row.decision}）；不覆盖旧版本。`);await refreshReview();}
 catch(error){reviewSay('审查版本未保存：'+String(error?.message||error));}
 finally{reviewSaving=false;$('reviewSave').disabled=false;}
};
$('reviewExport').onclick=async()=>{
 try{const [reviews,audit]=await Promise.all([review.listReviews(chrome.storage.local),review.listAudit(chrome.storage.local)]);const bundle=review.exportBundle(reviews,audit),blob=new Blob([JSON.stringify(bundle,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=JingSouExportNames.filename('授权API独立审查与审计',chrome.runtime.getManifest().version);a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);reviewSay('已导出独立审查版本和脱敏请求审计；不包含凭据、图片字节或原始响应。');}
 catch(error){reviewSay('导出失败：'+String(error?.message||error));}
};
renderReviewProviders();void refreshReview();
