'use strict';
const A=require('node:assert/strict');
const B=require('../visual-v4/manual-result-learner-bridge.js');
const NOW=1796271000000,token='123e4567-e89b-42d3-a456-426614174000',engineId='v4-stocksy',handoffId='223e4567-e89b-42d3-a456-426614174000';
const context={grantToken:token,engineId,tabId:7},origin='https://www.stocksy.com',pageUrl=origin+'/search';
const target={id:7,url:pageUrl+'?q=landscape',origin};
function fixture(end,first=NOW,authorizedAt=first-1000){
 let now=first,reads=0;
 const grant={token,engineId,handoffId,tabId:7,documentId:'doc-1',origin,pageUrl,authorizedAt,expiresAt:authorizedAt+300000,status:'READ_ONLY_PAGE_CONFIRMED',readOnly:true,automatedUpload:false,automatedSubmit:false,automatedCollection:false};
 const history={handoffId,engineId,tabId:7,targetOrigin:origin,status:'RESULTS_PAGE_CONFIRMED',documentId:'doc-1',grantExpiresAt:grant.expiresAt};
 const chrome={storage:{local:{get:async()=>({manualResultPageGrants:[grant],manualHandoffHistory:[history],manualResultPageSnapshots:[]})}},tabs:{get:async()=>({id:7,status:'complete',url:target.url})},permissions:{contains:async()=>{now=end;return true;}}};
 return {chrome,target,documentId:'doc-1',now:()=>{reads++;return now;},grant,reads:()=>reads};
}
(async()=>{
 const failures=[];
 for(const [name,end,first,issued] of [['expires during permission check',NOW+299000],['invalid end clock',NaN],['backward clock',NOW-1],['negative grant issue time',0,0,-1000]]){
  try{await A.rejects(()=>B.verify(context,fixture(end,first,issued)));console.log('PASS reject',name);}catch(e){failures.push(name);console.error('FAIL',name,e.message);}
 }
 const good=fixture(NOW+1);const evidence=await B.verify(context,good);A.deepEqual(evidence,{engineId,handoffId,grantExpiresAt:good.grant.expiresAt});
 A.equal(failures.length,0,failures.join('; '));
 console.log('PASS 5 manual grant clock cases, without enabling upload or submission');
})().catch(e=>{console.error(e);process.exitCode=1;});
