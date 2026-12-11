(function(global){
 'use strict';
 function originOf(value){
  if(typeof value!=='string'||!value.trim())return null;
  const expanded=value.replace(/%s/g,'jingsou-query').replace(/\{[^}]+\}/g,'jingsou-query');
  try{const url=new URL(expanded);return ['https:','http:'].includes(url.protocol)&&!url.username&&!url.password?url.origin:null;}catch{return null;}
 }
 function readRegistrations(rows,site,keywordTemplate=null){
  if(!Array.isArray(rows)||typeof site!=='string'||!site)return {keywordRegistered:false,imageRegistered:false,imageWorkflowBound:false};
  const keywordRegistered=rows.some(row=>row?.category!=='reverse'&&row?.mode==='keyword'&&originOf(row.template)===site&&(!keywordTemplate||row.template===keywordTemplate));
  const images=rows.filter(row=>row?.category==='reverse'&&row?.mode==='assist'&&originOf(row.home)===site);
  const imageRegistered=images.length>0;
  const imageWorkflowBound=images.some(row=>{
   const rule=row.uploadRule,receipt=row.uploadRuleReceipt,source=row.workflowSource;
   return row.uploadRuleStatus==='active'&&rule&&receipt&&receipt.ruleId===rule.ruleId&&receipt.revision===rule.revision&&receipt.sha256===rule.sha256&&
    Number.isSafeInteger(source?.rev)&&source.rev>0&&typeof source.sha256==='string'&&/^[a-f0-9]{64}$/i.test(source.sha256)&&
    !!row.uploadFlow?.resultRule&&typeof row.uploadFlow.resultRule==='object';
  });
  return {keywordRegistered,imageRegistered,imageWorkflowBound};
 }
 function imageWorkflowSourceMatches(history,row){
  const source=row?.workflowSource,rule=row?.uploadRule,receipt=row?.uploadRuleReceipt,head=history?.heads?.image;
  if(!source||!rule||!receipt||!head||source.rev!==head.rev||source.sha256!==head.sha256)return false;
  if(row.uploadRuleStatus!=='active'||receipt.ruleId!==rule.ruleId||receipt.revision!==rule.revision||receipt.sha256!==rule.sha256)return false;
  const entries=Array.isArray(history.rows)?history.rows.filter(entry=>entry?.rev===source.rev):[];
  if(entries.length!==1)return false;
  const entry=entries[0],ref=entry.pack?.uploadRuleRef;
  return entry.pack?.site===originOf(row.home)&&entry.pack?.mode==='image'&&ref?.engineId===row.id&&ref?.ruleId===rule.ruleId&&ref?.revision===rule.revision&&ref?.sha256===rule.sha256;
 }
 function uploadDraftReceiptMatches(receipt,current){
  return !!receipt&&!!current&&receipt.site===current.site&&receipt.tabId===current.tabId&&receipt.documentId===current.documentId&&
   receipt.selector===current.selector&&receipt.flowText===current.flowText&&receipt.candidateSnapshot===current.candidateSnapshot&&
   receipt.trace===current.trace&&typeof current.selector==='string'&&!!current.selector&&typeof current.flowText==='string'&&!!current.flowText;
 }
 global.JingSouLearnerState={originOf,readRegistrations,imageWorkflowSourceMatches,uploadDraftReceiptMatches};
})(globalThis);
