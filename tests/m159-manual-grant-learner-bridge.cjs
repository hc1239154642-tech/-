'use strict';
const A=require('node:assert/strict');
const fs=require('node:fs');
const B=require('../visual-v4/manual-result-learner-bridge.js');
const NOW=1796271000000,token='123e4567-e89b-42d3-a456-426614174000';
const engineId='v4-stocksy',handoffId='223e4567-e89b-42d3-a456-426614174000';
const context={grantToken:token,engineId,tabId:7};
const origin='https://www.stocksy.com',pageUrl=origin+'/search';
const target={id:7,url:pageUrl+'?q=landscape',origin};
function fixture(options={}){
 const grant={token,engineId,handoffId,tabId:7,documentId:'doc-1',origin,pageUrl,
  authorizedAt:NOW-1000,expiresAt:NOW+299000,status:'READ_ONLY_PAGE_CONFIRMED',
  readOnly:true,automatedUpload:false,automatedSubmit:false,automatedCollection:false,
  ...(options.grant||{})};
 const history={handoffId,engineId,tabId:7,targetOrigin:origin,status:'RESULTS_PAGE_CONFIRMED',
  documentId:'doc-1',grantExpiresAt:NOW+299000,...(options.history||{})};
 let storageReads=0;
 const chrome={
  storage:{local:{get:async()=>{storageReads++;return {manualResultPageGrants:[grant],manualHandoffHistory:[history]};}}},
  tabs:{get:async()=>options.tab||{id:7,status:'complete',url:target.url}},
  permissions:{contains:async()=>options.permission!==false}
 };
 return {chrome,target:options.target||target,documentId:options.documentId||'doc-1',now:()=>options.now??NOW,get storageReads(){return storageReads;}};
}
(async()=>{
 A.deepEqual(B.fromSearch('?tab=7&manualEngine=v4-stocksy&manualGrant='+token),context);
 A.equal(B.fromSearch('?tab=7'),null);
 A.throws(()=>B.fromSearch('?tab=7&manualEngine=v4-stocksy'),/参数无效/);
 A.throws(()=>B.fromSearch('?tab=7&manualEngine=v4-stocksy&manualGrant=bad'),/参数无效/);
 for(const query of [
  '?tab=7&tab=8&manualEngine=v4-stocksy&manualGrant='+token,
  '?tab=7&manualEngine=v4-stocksy&manualEngine=v4-other&manualGrant='+token,
  '?tab=7&manualEngine=v4-stocksy&manualGrant='+token+'&manualGrant='+token
 ])A.throws(()=>B.fromSearch(query),/参数重复或缺失/);
 console.log('PASS learner launch context is explicit, unique, complete and token-bound');

 const url=B.buildLearnerUrl('chrome-extension://abcdefghijklmnop/resource/learner.html',
  {...context,expiresAt:NOW+299000});
 const parsed=new URL(url);
 A.equal(parsed.searchParams.get('tab'),'7');
 A.equal(parsed.searchParams.get('manualEngine'),engineId);
 A.equal(parsed.searchParams.get('manualGrant'),token);
 A.equal(parsed.searchParams.has('expiresAt'),false);
 A.deepEqual(B.fromSearch(parsed.search),context);
 A.throws(()=>B.buildLearnerUrl('https://evil.example/resource/learner.html',context),/不是本扩展网页/);
 console.log('PASS Research Lab creates an internal learner URL without persisting the grant expiry or page query');

 let f=fixture(),evidence=await B.verify(context,f);
 A.deepEqual(evidence,{engineId,handoffId,grantExpiresAt:NOW+299000});
 f=fixture({grant:{status:'READ_ONLY_STRUCTURE_CAPTURED'}});
 A.equal((await B.verify(context,f)).handoffId,handoffId);
 console.log('PASS valid and structure-captured grants remain bound to the same confirmed tab/document');

 for(const now of [NaN,Infinity,-1,NOW+0.5]){
  f=fixture({now});
  await A.rejects(()=>B.verify(context,f));
  A.equal(f.storageReads,0,'invalid clock must be rejected before reading the grant store');
 }
 console.log('PASS invalid clock values fail before any grant storage read');
 for(const options of [
  {grant:{expiresAt:NOW}},
  {grant:{expiresAt:NOW+300001}},
  {grant:{authorizedAt:NOW+1}},
  {now:NaN},
  {now:Infinity},
  {now:-1},
  {now:NOW+0.5},
  {grant:{engineId:'v4-other'}},
  {grant:{documentId:'doc-2'}},
  {grant:{pageUrl:pageUrl+'?q=private'}},
  {grant:{automatedUpload:true}},
  {documentId:'doc-2'},
  {target:{...target,id:8}},
  {target:{...target,origin:'https://evil.example'}},
  {target:{...target,url:origin+'/other'}},
  {tab:{id:7,status:'loading',url:target.url}},
  {tab:{id:7,status:'complete',url:'https://user:pass@www.stocksy.com/search'}},
  {history:{status:'OFFICIAL_PAGE_OPENED'}},
  {history:{documentId:'doc-2'}},
  {history:{grantExpiresAt:NOW+298999}},
  {permission:false}
 ]){
  f=fixture(options);
  await A.rejects(()=>B.verify(context,f));
 }
 console.log('PASS expired, forged, cross-document, cross-path, credential-bearing, stale-history and revoked-permission grants fail closed');

 const learner=fs.readFileSync('resource/learner.js','utf8');
 const learnerHtml=fs.readFileSync('resource/learner.html','utf8');
 const research=fs.readFileSync('research/v4-visual-lab/lab.js','utf8');
 const researchHtml=fs.readFileSync('research/v4-visual-lab/index.html','utf8');
 const ledger=fs.readFileSync('visual-v4/image-candidate-handoff.js','utf8');
 A.ok(learnerHtml.includes('manual-result-learner-bridge.js'));
 A.ok(researchHtml.includes('manual-result-learner-bridge.js'));
 A.ok(learner.includes('JingSouManualLearnerBridge.verify('));
 A.ok(learner.includes('manualContext:manualEvidence'));
 A.ok(research.includes('JingSouManualLearnerBridge.buildLearnerUrl'));
 A.ok(researchHtml.includes('id="openLearnerPicker"'));
 A.ok(ledger.includes('validManualContext'));
 console.log('PASS production UI wiring binds the M154 grant to the existing learner picker and candidate ledger');
 console.log('TOTAL 5 PASS; isolated Node grant/identity harness, not Windows Chrome host acceptance');
})().catch(error=>{console.error(error);process.exitCode=1;});
