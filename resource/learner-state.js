(function(global){
 'use strict';
 const KEYWORD_CANDIDATE_KEY='learnerKeywordRegistrationCandidate';
 function originOf(value){
  if(typeof value!=='string'||!value.trim())return null;
  const expanded=value.replace(/%s/g,'jingsou-query').replace(/\{[^}]+\}/g,'jingsou-query');
  try{const url=new URL(expanded);return ['https:','http:'].includes(url.protocol)&&!url.username&&!url.password?url.origin:null;}catch{return null;}
 }
 function keywordCandidateMatches(candidate,site,template=null){
  return !!candidate&&candidate.schema==='jingsou-keyword-registration-candidate-1'&&candidate.site===site&&
   typeof candidate.template==='string'&&candidate.template.trim().length>0&&candidate.template.length<=4096&&originOf(candidate.template)===site&&
   Number.isSafeInteger(candidate.createdAt)&&candidate.createdAt>0&&(template===null||template===undefined||candidate.template===template);
 }
 function readRegistrations(rows,site,keywordTemplate=null){
  if(!Array.isArray(rows)||typeof site!=='string'||!site)return {keywordRegistered:false,imageRegistered:false,imageWorkflowBound:false};
  const keywordMatches=typeof keywordTemplate==='string'&&keywordTemplate?rows.filter(row=>row?.category!=='reverse'&&row?.mode==='keyword'&&originOf(row.template)===site&&row.template===keywordTemplate):[];
  const keywordRegistered=keywordMatches.length===1;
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
 async function loadRegistrations(storage,site,keywordTemplate=null,readHistory=null){
  try{
   const stored=await storage.get(['customEngines',KEYWORD_CANDIDATE_KEY]),rows=stored?.customEngines,candidate=keywordCandidateMatches(stored?.[KEYWORD_CANDIDATE_KEY],site)?stored[KEYWORD_CANDIDATE_KEY]:null;
   const expectedTemplate=typeof keywordTemplate==='string'?(originOf(keywordTemplate)===site?keywordTemplate:null):(candidate?.template||null);
   const state=readRegistrations(rows,site,expectedTemplate);
   if(state.imageWorkflowBound){
    try{
     if(typeof readHistory!=='function')throw Error('行为链修订读取器不可用');
     const history=await readHistory(site);
     state.imageWorkflowBound=rows.some(row=>row?.category==='reverse'&&row?.mode==='assist'&&originOf(row.home)===site&&imageWorkflowSourceMatches(history,row));
    }catch{state.imageWorkflowBound=false;}
   }
   return {state,error:null,keywordCandidate:candidate};
  }catch(error){return {state:{keywordRegistered:false,imageRegistered:false,imageWorkflowBound:false},error:String(error?.message||error),keywordCandidate:null};}
 }
 function actionChainSourceMatches(source,trace,current){
  if(!source||!trace||!current||typeof source.site!=='string'||!source.site||source.site!==current.site||
   source.tabId!==current.tabId||trace.site!==current.site||trace.tabId!==current.tabId||
   typeof source.sessionId!=='string'||!source.sessionId||trace.sessionId!==source.sessionId||
   typeof source.documentId!=='string'||!source.documentId||
   typeof source.segmentId!=='string'||!/^document-[1-8]$/.test(source.segmentId)||
   trace.state!=='stopped'||!Array.isArray(trace.segments))return false;
  const number=Number(source.segmentId.slice(9)),segment=trace.segments[number-1];
  if(!segment||segment.documentId!==source.segmentId||!segment.complete||segment.end!=='stopped')return false;
  if(current.documentId!==undefined&&source.documentId!==current.documentId)return false;
  if(current.documentNumber!==undefined&&number!==current.documentNumber)return false;
  return true;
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
 global.JingSouLearnerState={KEYWORD_CANDIDATE_KEY,originOf,keywordCandidateMatches,readRegistrations,loadRegistrations,imageWorkflowSourceMatches,actionChainSourceMatches,uploadDraftReceiptMatches};
})(globalThis);
