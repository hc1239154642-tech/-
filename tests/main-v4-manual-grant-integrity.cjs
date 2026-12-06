'use strict';
const A=require('node:assert/strict');
const B=require(process.argv[2]||'../visual-v4/manual-result-learner-bridge.js');
const NOW=1796271000000,token='123e4567-e89b-42d3-a456-426614174000',engineId='v4-stocksy',handoffId='223e4567-e89b-42d3-a456-426614174000';
const context={grantToken:token,engineId,tabId:7},origin='https://www.stocksy.com',pageUrl=origin+'/search';
const target={id:7,url:pageUrl+'?q=landscape',origin};
function fixture(captured=false){
 let now=NOW,tab={id:7,status:'complete',url:target.url};
 const grant={token,engineId,handoffId,tabId:7,documentId:'doc-1',origin,pageUrl,authorizedAt:NOW-1000,expiresAt:NOW+299000,status:'READ_ONLY_PAGE_CONFIRMED',readOnly:true,automatedUpload:false,automatedSubmit:false,automatedCollection:false};
 const history={handoffId,engineId,tabId:7,targetOrigin:origin,status:'RESULTS_PAGE_CONFIRMED',documentId:'doc-1',grantExpiresAt:grant.expiresAt};
 const saved={manualResultPageGrants:[grant],manualHandoffHistory:[history],manualResultPageSnapshots:[]};
 if(captured){
  Object.assign(grant,{status:'READ_ONLY_STRUCTURE_CAPTURED',snapshotId:'323e4567-e89b-42d3-a456-426614174000',capturedAt:NOW-500});
  saved.manualResultPageSnapshots.push({grantToken:token,snapshot:{schema:'jingsou-manual-page-structure-1',status:'UNVERIFIED_STRUCTURE_ONLY',engineId,handoffId,origin,pagePath:pageUrl,capturedAt:grant.capturedAt,snapshotId:grant.snapshotId,counts:{images:5,loadedImages:4,laidOutImages:4,imageScanCount:5,links:8,videos:0,sources:0,pictures:3,articles:0,figures:2,listItems:0,buttons:1,fileInputs:0,scannedNodes:12},signatures:[{tag:'div',classes:['photo-card'],count:3,samples:[{childCount:4,imageDescendants:1,linkDescendants:1}]}],truncated:false,readOnly:true,automatedUpload:false,automatedSubmit:false,automatedCollection:false}});
 }
 const f={saved,grant,history,tab,now:()=>now,permission:true,onPermission:()=>{},setNow:v=>{now=v}};
 f.deps={target,documentId:'doc-1',now:f.now,chrome:{storage:{local:{get:async()=>structuredClone(saved)}},tabs:{get:async()=>structuredClone(f.tab)},permissions:{contains:async()=>{f.onPermission();return f.permission;}}}};
 return f;
}
let pass=0,fail=0;
async function run(name,fn){try{await fn();pass++;console.log('PASS',name)}catch(e){fail++;console.log('FAIL',name,e.message)}}
(async()=>{
 await run('stable manual grant',async()=>{const f=fixture();A.deepEqual(await B.verify(context,f.deps),{engineId,handoffId,grantExpiresAt:f.grant.expiresAt})});
 await run('stable structure grant',async()=>{const f=fixture(true);A.equal((await B.verify(context,f.deps)).structureSnapshotId,f.grant.snapshotId)});
 await run('unrelated records may change',async()=>{const f=fixture();f.onPermission=()=>{f.saved.manualResultPageGrants.push({token:'other'});f.saved.manualHandoffHistory.push({handoffId:'other'});f.saved.manualResultPageSnapshots.push({grantToken:'other'});};A.equal((await B.verify(context,f.deps)).handoffId,handoffId)});
 const cases=[
  ['grant removed while permission pending',f=>{f.saved.manualResultPageGrants=[]}],
  ['grant revoked while permission pending',f=>{f.grant.status='REVOKED'}],
  ['grant duplicated while permission pending',f=>{f.saved.manualResultPageGrants.push({...f.grant})}],
  ['history removed while permission pending',f=>{f.saved.manualHandoffHistory=[]}],
  ['history changed while permission pending',f=>{f.history.documentId='doc-2'}],
  ['history duplicated while permission pending',f=>{f.saved.manualHandoffHistory.push({...f.history})}],
  ['tab navigates while permission pending',f=>{f.tab.url=pageUrl+'?q=changed'}],
  ['tab starts pending navigation while permission pending',f=>{f.tab.pendingUrl=origin+'/other'}],
  ['tab no longer complete while permission pending',f=>{f.tab.status='loading'}],
  ['tab identity changed while permission pending',f=>{f.tab.id=8}],
  ['grant expires while permission pending',f=>{f.setNow(f.grant.expiresAt)}],
  ['origin permission denied',f=>{f.permission=false}]
 ];
 for(const [name,change] of cases)await run(name,async()=>{const f=fixture();f.onPermission=()=>change(f);await A.rejects(()=>B.verify(context,f.deps))});
 await run('duplicate history before permission',async()=>{const f=fixture();f.saved.manualHandoffHistory.push({...f.history});await A.rejects(()=>B.verify(context,f.deps))});
 await run('permission revoked during final verification read',async()=>{const f=fixture();let calls=0;f.deps.chrome.permissions.contains=async()=>++calls===1;await A.rejects(()=>B.verify(context,f.deps),/核验期间已撤销/);A.equal(calls,2);});
 await run('pending navigation before permission',async()=>{const f=fixture();f.tab.pendingUrl=origin+'/other';await A.rejects(()=>B.verify(context,f.deps))});
 for(const [name,change] of [['structure removed',f=>{f.saved.manualResultPageSnapshots=[]}],['structure changed',f=>{f.saved.manualResultPageSnapshots[0].snapshot.counts.images=6}],['structure duplicated',f=>{f.saved.manualResultPageSnapshots.push(structuredClone(f.saved.manualResultPageSnapshots[0]))}]])await run(name+' while permission pending',async()=>{const f=fixture(true);f.onPermission=()=>change(f);await A.rejects(()=>B.verify(context,f.deps))});
 console.log('TOTAL '+pass+'/'+(pass+fail)+' PASS ('+process.version+')');process.exitCode=fail?1:0;
})().catch(e=>{console.error(e);process.exitCode=1});
