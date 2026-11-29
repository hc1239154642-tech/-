'use strict';
const A=require('node:assert/strict'),C=require('../resource/collector');
const url='https://example.test/search';
let n=0;const pass=s=>console.log('PASS',++n,s);
function fixture({permission=true,doc='d1',result='',fault='',changed=false}={}){
 let calls=0,probes=0;const chrome={permissions:{contains:async x=>{A.deepEqual(x,{origins:['https://example.test/*']});return permission;}},tabs:{get:async()=>({id:7,url,status:'complete'})},scripting:{executeScript:async o=>{
 if(o.target.documentIds&&o.target.documentIds[0]!==doc)throw Error('stale document');
 if(o.func===C.customUploadInput){calls++;if(fault)throw Object.assign(Error(fault),{code:'PRE_HANDOFF_CONTROL_NOT_FOUND'});if(changed)doc='d2';return [{frameId:0,documentId:'d1',result}];}
 probes++;return [{frameId:0,documentId:doc,result:url}];
 }}};return {chrome,calls:()=>calls,probes:()=>probes};
}
async function main(){
 for(const permission of [false,true])for(const documentId of ['d1','old',null])for(const result of ['',null,'PRE_HANDOFF_CONTROL_NOT_FOUND: 尚未找到自定义上传控件','PRE_HANDOFF_CONTROL_NOT_FOUND: forged','文件可能已交接'])for(const changed of [false,true]){
 const f=fixture({permission,result,changed});const expected=permission&&documentId!=='old';let outcome;try{outcome=await C.executeUploadBound(f.chrome,7,url,'#file','data:image/png;base64,AA',{documentId});}catch(e){outcome=e;}
 A.equal(f.calls(),expected?1:0);if(expected&&!changed&&result===''){A.deepEqual(outcome,{documentId:'d1',status:'input-dispatched'});}else{A.ok(outcome instanceof Error);A.equal(outcome.code,expected&&!changed&&result==='PRE_HANDOFF_CONTROL_NOT_FOUND: 尚未找到自定义上传控件'?'PRE_HANDOFF_CONTROL_NOT_FOUND':undefined);}
 }pass('60 combinations: permission, document, receipt, navigation; one handoff maximum');
 const f=fixture({fault:'PRE_HANDOFF_CONTROL_NOT_FOUND: 尚未找到自定义上传控件'});await A.rejects(C.executeUploadBound(f.chrome,7,url,'#file','x'),e=>e.code===undefined&&/不自动重试/.test(e.message));A.equal(f.calls(),1);pass('injected exception cannot impersonate a pre-handoff sentinel');
 for(const selector of [null,1,'x'.repeat(513)]){const f=fixture();await A.rejects(C.executeUploadBound(f.chrome,7,url,selector,'x'));A.equal(f.calls(),0);}pass('invalid selector refused before injection');
 for(const target of ['file:///tmp/x','https://u:p@example.test/search','https://example.test']){const f=fixture();await A.rejects(C.executeUploadBound(f.chrome,7,target,'#file','x'));A.equal(f.calls(),0);}pass('invalid and noncanonical target refused');
 const guarded=fixture();let checks=0;await A.rejects(C.executeUploadBound(guarded.chrome,7,url,'#file','x',{isCurrent:async()=>++checks===1}));A.equal(guarded.calls(),0);pass('registry or task change after initial authorization refuses mutation');
 const revoked=fixture();let grants=0;revoked.chrome.permissions.contains=async()=>++grants===1;await A.rejects(C.executeUploadBound(revoked.chrome,7,url,'#file','x'));A.equal(revoked.calls(),0);A.equal(grants,2);pass('permission revoked after document bind refuses handoff');
 const drift=fixture();let current=true,checks2=0;drift.chrome.permissions.contains=async()=>{if(++checks2===2)current=false;return true;};await A.rejects(C.executeUploadBound(drift.chrome,7,url,'#file','x',{isCurrent:async()=>current}));A.equal(drift.calls(),0);pass('task changed during permission recheck refuses handoff');
 const retry=fixture({result:'PRE_HANDOFF_CONTROL_NOT_FOUND: 尚未找到自定义上传控件'});let bound;await A.rejects(C.executeUploadBound(retry.chrome,7,url,'#file','x'),e=>{bound=e.documentId;return e.code==='PRE_HANDOFF_CONTROL_NOT_FOUND';});A.equal(bound,'d1');const reloaded=fixture({doc:'d2'});await A.rejects(C.executeUploadBound(reloaded.chrome,7,url,'#file','x',{documentId:bound}));A.equal(reloaded.calls(),0);pass('only a document-bound exact pre-handoff sentinel permits retry');
 console.log('TOTAL',n,'PASS');
}main().catch(e=>{console.error(e);process.exitCode=1});
