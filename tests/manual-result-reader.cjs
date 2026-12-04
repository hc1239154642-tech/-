'use strict';
const A=require('node:assert/strict');
const vm=require('node:vm');
const H=require('../visual-v4/manual-handoff.js');
const B=require('../visual-v4/formal-bridge.js');
const R=require('../visual-v4/manual-result-reader.js');
const NOW=1796271000000,base='chrome-extension://abcdefghijklmnop/',engineId='v4-stocksy';
const grantToken='123e4567-e89b-42d3-a456-426614174000';
const row={id:engineId,name:'Stocksy',category:'design',registryClass:'candidate',registryStatus:'pending-review',
 mode:'manual',enabled:false,executable:false,home:'https://www.stocksy.com/',
 source:'https://support.stocksy.com/hc/en-us/articles/38721202824340-Can-I-do-a-Visual-Search'};
const registry={pendingCandidates:[row],get:id=>id===engineId?row:null};
const expansion={handoff:(_rows,id)=>id===engineId?{id,home:row.home,source:row.source,
 instruction:'人工上传；仅限站内视觉相似结果。',status:'MANUAL_ONLY',limits:{}}:null};
const message={type:'readManualVisualResultsPage',mode:'manual',action:'read-only-structure',
 engineId,tabId:7,grantToken,consent:true};
const sender={id:'abcdefghijklmnop',url:base+'research/v4-visual-lab/index.html'};
const raw={schema:'jingsou-manual-page-structure-probe-1',origin:'https://www.stocksy.com',
 pathname:'/search',readyState:'complete',
 counts:{images:5,loadedImages:4,laidOutImages:4,imageScanCount:5,links:8,videos:0,sources:0,
  pictures:3,articles:0,figures:2,listItems:0,buttons:1,fileInputs:0,scannedNodes:12},
 signatures:[{tag:'div',classes:['photo-card'],count:3,
  samples:[{childCount:4,imageDescendants:1,linkDescendants:1}]}],
 truncated:false,secretText:'private-query-secret',href:'https://www.stocksy.com/search?q=private-query-secret',
 imageUrl:'https://cdn.example/private-image.jpg'};

A.deepEqual(B.manualReadRequest(registry,expansion,message),{
 type:'readManualVisualResultsPage',mode:'manual',action:'read-only-structure',
 engineId,tabId:7,grantToken,consent:true
});
A.throws(()=>B.manualReadRequest(registry,expansion,{...message,consent:false}),/请求无效/);
A.throws(()=>B.manualReadRequest(registry,expansion,{...message,grantToken:'bad'}),/请求无效/);
A.throws(()=>B.manualReadRequest(registry,expansion,{...message,extra:'page text'}),/请求无效/);
A.throws(()=>B.manualReadRequest(registry,expansion,{...message,tabId:-1}),/请求无效/);
A.throws(()=>B.manualReadRequest({get:()=>({...row,enabled:true}),pendingCandidates:[row]},expansion,message),/待核验记录/);
const handoffId='223e4567-e89b-42d3-a456-426614174000';
A.deepEqual(B.manualConfirmationRequest(registry,expansion,{type:'confirmManualVisualResultsPage',mode:'manual',
 action:'confirm-results-page',engineId,tabId:7,handoffId,consent:true}),
 {type:'confirmManualVisualResultsPage',mode:'manual',action:'confirm-results-page',engineId,tabId:7,handoffId,consent:true});
A.throws(()=>B.manualConfirmationRequest(registry,expansion,{type:'confirmManualVisualResultsPage',mode:'manual',
 action:'confirm-results-page',engineId,tabId:7,consent:true}),/确认请求无效/);
A.throws(()=>B.manualConfirmationRequest(registry,expansion,{type:'confirmManualVisualResultsPage',mode:'manual',
 action:'confirm-results-page',engineId,tabId:7,handoffId:'forged',consent:true}),/确认请求无效/);
console.log('PASS read request is explicit, minimal, token-bound and manual-candidate-only');

const normalized=R.normalizeSnapshot(raw,{
 engineId,handoffId:'handoff-1',origin:'https://www.stocksy.com',pageUrl:'https://www.stocksy.com/search'
},NOW);
A.equal(normalized.status,'UNVERIFIED_STRUCTURE_ONLY');
A.equal(normalized.pagePath,'https://www.stocksy.com/search');
A.equal(normalized.counts.images,5);
A.equal(normalized.signatures[0].classes[0],'photo-card');
A.equal(normalized.readOnly,true);
A.equal(normalized.automatedUpload,false);
A.equal(normalized.automatedSubmit,false);
A.equal(normalized.automatedCollection,false);
A.ok(!JSON.stringify(normalized).includes('private-query-secret'));
A.ok(!JSON.stringify(normalized).includes('cdn.example'));
A.throws(()=>R.normalizeSnapshot({...raw,origin:'https://evil.example'},{
 engineId,handoffId:'handoff-1',origin:'https://www.stocksy.com',pageUrl:'https://www.stocksy.com/search'
},NOW),/身份不一致/);
A.throws(()=>R.normalizeSnapshot({...raw,readyState:'loading'},{
 engineId,handoffId:'handoff-1',origin:'https://www.stocksy.com',pageUrl:'https://www.stocksy.com/search'
},NOW),/身份不一致/);
A.throws(()=>R.normalizeSnapshot({...raw,counts:{...raw.counts,images:-1}},{
 engineId,handoffId:'handoff-1',origin:'https://www.stocksy.com',pageUrl:'https://www.stocksy.com/search'
},NOW),/计数越界/);
A.throws(()=>R.normalizeSnapshot({...raw,signatures:[{tag:'div',classes:['bad class'],count:2,samples:[]}]},{
 engineId,handoffId:'handoff-1',origin:'https://www.stocksy.com',pageUrl:'https://www.stocksy.com/search'
},NOW),/签名无效/);
console.log('PASS normalized structure evidence strips URLs/text and rejects cross-page or malformed samples');

const imgLoaded={complete:true,naturalWidth:640,getClientRects:()=>[{width:200,height:120}]};
const imgEmpty={complete:false,naturalWidth:0,getClientRects:()=>[]};
const card=()=>({tagName:'DIV',classList:['photo-card'],children:[{},{}],
 getElementsByTagName:tag=>tag==='img'?[imgLoaded]:tag==='a'?[{}]:[]});
const nodes=[card(),card()];
const selectors={
 'a[href]':[{},{}],'video':[],'source':[],'picture':[{}],'article':[],'figure':[{}],
 'li':[],'button,[role="button"]':[{}],'input[type="file"]':[],
 'article,li,figure,[role="listitem"],div[class],section[class]':nodes
};
const mockDocument={readyState:'complete',images:[imgLoaded,imgEmpty],
 querySelectorAll:selector=>selectors[selector]||[]};
const probe=vm.runInNewContext('('+R.probeDocument.toString()+')()',{
 document:mockDocument,location:{origin:'https://www.stocksy.com',pathname:'/search'}
});
A.equal(probe.counts.images,2);
A.equal(probe.counts.loadedImages,1);
A.equal(probe.counts.laidOutImages,1);
A.equal(probe.counts.links,2);
A.equal(probe.signatures[0].count,2);
A.equal(probe.signatures[0].classes[0],'photo-card');
A.ok(!JSON.stringify(probe).includes('cdn.example'));
console.log('PASS browser probe reports bounded DOM counts and repeated class signatures without reading page text or URLs');

const expectedGrant=()=>({token:grantToken,handoffId:'handoff-1',engineId,tabId:7,
 documentId:'doc-1',origin:'https://www.stocksy.com',pageUrl:'https://www.stocksy.com/search',
 authorizedAt:NOW-1000,expiresAt:NOW+299000,status:'READ_ONLY_PAGE_CONFIRMED',
 readOnly:true,automatedUpload:false,automatedSubmit:false,automatedCollection:false});
const expectedHistory=()=>({handoffId:'handoff-1',engineId,tabId:7,targetOrigin:'https://www.stocksy.com',
 status:'RESULTS_PAGE_CONFIRMED',documentId:'doc-1',grantExpiresAt:NOW+299000});
function fixture(options={}){
 const store={manualHandoffHistory:[options.history||expectedHistory()],
  manualResultPageGrants:[{...expectedGrant(),...(options.grant||{})}],manualResultPageSnapshots:[]};
 let writes=0,scriptCalls=0,permissionCalls=0,tabCalls=0;
 const chrome={
  runtime:{id:'abcdefghijklmnop',getURL:()=>base},
  storage:{local:{
   get:async keys=>{
    const out=Object.fromEntries(keys.map(key=>[key,store[key]]));
    if(options.corruptReadback&&writes>0)out.manualResultPageSnapshots=[];
    return out;
   },
   set:async value=>{writes++;Object.assign(store,value);}
  }},
  tabs:{get:async id=>{
   tabCalls++;
   const chosen=Array.isArray(options.tabSequence)?options.tabSequence[Math.min(tabCalls-1,options.tabSequence.length-1)]:options.tab;
   return chosen||{id,status:'complete',url:options.url||'https://www.stocksy.com/search?q=private-query-secret'};
  }},
  permissions:{contains:async()=>{
   permissionCalls++;
   if(Array.isArray(options.permissionSequence))return options.permissionSequence[Math.min(permissionCalls-1,options.permissionSequence.length-1)];
   return options.permission!==false;
  }},
  scripting:{executeScript:async args=>{
   scriptCalls++;
   A.equal(args.target.tabId,7);
   A.deepEqual(args.target.frameIds,[0]);
   A.equal(args.world,'ISOLATED');
   if(args.func===R.probeDocument)return [{frameId:0,documentId:options.probeDocumentId||'doc-1',result:options.probeResult||raw}];
   if(args.func===R.probeDocumentIdentity)return [{frameId:0,documentId:options.identityDocumentId||'doc-1',
    result:{origin:'https://www.stocksy.com',pathname:'/search',readyState:'complete'}}];
   throw Error('unexpected injected function');
  }}
 };
 const reader=R.createReader({chrome,registry,expansion,bridge:B,handoff:H,
  locks:options.noLock?null:{request:async(_name,fn)=>fn()},now:()=>options.now??NOW,uuid:()=> 'snap-1'});
 return {call:()=>reader.read(options.message||message,options.sender||sender),store,
  setIdentityDocumentId:value=>{options.identityDocumentId=value;},
  setUrl:value=>{options.url=value;},
  get writes(){return writes;},get scriptCalls(){return scriptCalls;},get permissionCalls(){return permissionCalls;},get tabCalls(){return tabCalls;}};
}
(async()=>{
 let f=fixture(),out=await f.call();
 A.equal(out.status,'READ_ONLY_STRUCTURE_CAPTURED');
 A.equal(out.duplicate,false);
 A.equal(out.snapshot.snapshotId,'snap-1');
 A.equal(out.snapshot.status,'UNVERIFIED_STRUCTURE_ONLY');
 A.equal(out.snapshot.pagePath,'https://www.stocksy.com/search');
 A.equal(out.snapshot.automatedCollection,false);
 A.equal(f.store.manualResultPageGrants[0].status,'READ_ONLY_STRUCTURE_CAPTURED');
 A.equal(f.store.manualResultPageSnapshots.length,1);
 A.equal(f.scriptCalls,2,'read must probe structure then recheck document identity');
 A.ok(!JSON.stringify(out.snapshot).includes('private-query-secret'));
 A.ok(!JSON.stringify(out.snapshot).includes('cdn.example'));
 const calls=f.scriptCalls,again=await f.call();
 A.equal(again.duplicate,true);
 A.equal(again.snapshot.snapshotId,'snap-1');
 A.equal(f.scriptCalls,calls+1,'same grant replay performs identity-only probe, never a second structure scan');
 A.equal(f.permissionCalls,5,'initial read checks permission before, after and inside the write lock; replay checks before and after identity probe');
 A.equal(f.writes,1);
 console.log('PASS valid grant reads one top-frame snapshot, rechecks document identity, writes/readbacks once and replays only after live identity verification');

 f=fixture();await f.call();f.setIdentityDocumentId('doc-after-navigation');
 await A.rejects(f.call(),/当前 documentId 与已消费凭证不一致/);
 A.equal(f.writes,1);A.equal(f.scriptCalls,3);
 console.log('PASS consumed grant cannot replay a prior sample into a different documentId');

 f=fixture();await f.call();f.setUrl('https://www.stocksy.com/another-page');
 await A.rejects(f.call(),/结果页已导航/);
 A.equal(f.scriptCalls,2);A.equal(f.writes,1);
 console.log('PASS consumed grant cannot replay after same-origin path navigation');

 f=fixture();await f.call();f.setUrl('https://user:pass@www.stocksy.com/search');
 await A.rejects(f.call(),/结果页已导航/);A.equal(f.writes,1);A.equal(f.scriptCalls,2);
 console.log('PASS consumed grant cannot replay against a credential-bearing result-page URL');

 f=fixture({permissionSequence:[true,true,true,true,false]});await f.call();
 await A.rejects(f.call(),/权限已撤销/);A.equal(f.writes,1);A.equal(f.scriptCalls,3);
 console.log('PASS consumed grant replay is rejected if host permission is revoked after identity probing');

 f=fixture();await f.call();f.store.manualResultPageGrants[0].automatedUpload=true;
 await A.rejects(f.call(),/状态或绑定关系无效/);A.equal(f.scriptCalls,2);
 console.log('PASS duplicate replay rejects a tampered grant with automated-upload permission');

 f=fixture();await f.call();f.store.manualResultPageSnapshots[0].snapshot.counts.images=-1;
 await A.rejects(f.call(),/计数越界/);A.equal(f.scriptCalls,2);
 console.log('PASS duplicate replay rejects a corrupted stored structure snapshot');

 f=fixture({now:NOW+300000});
 await A.rejects(f.call(),/已过期/);A.equal(f.scriptCalls,0);A.equal(f.writes,0);
 console.log('PASS expired five-minute grant is rejected before DOM access');

 f=fixture({permission:false});
 await A.rejects(f.call(),/权限已撤销/);A.equal(f.scriptCalls,0);A.equal(f.writes,0);
 console.log('PASS revoked optional host permission blocks page read');

 f=fixture({permissionSequence:[true,true,false]});
 await A.rejects(f.call(),/写入锁内已变化/);A.equal(f.writes,0);
 console.log('PASS permission revocation while waiting for the storage lock is caught');

 f=fixture({noLock:true});
 await A.rejects(f.call(),/安全写入锁不可用/);A.equal(f.scriptCalls,0);
 console.log('PASS missing storage lock fails before DOM access');

 f=fixture({grant:{authorizedAt:NOW+1,expiresAt:NOW+300001}});
 await A.rejects(f.call(),/状态或绑定关系无效/);A.equal(f.scriptCalls,0);
 console.log('PASS future-dated authorization grant is rejected');

 f=fixture({permissionSequence:[true,false]});
 await A.rejects(f.call(),/只读授权已变化或过期/);A.equal(f.scriptCalls,2);A.equal(f.writes,0);
 console.log('PASS permission revocation during read is caught before persistence');

 f=fixture({url:'https://evil.example/search'});
 await A.rejects(f.call(),/已导航或离开授权路径/);A.equal(f.scriptCalls,0);
 console.log('PASS cross-origin page is rejected before injection');

 f=fixture({url:'https://www.stocksy.com/account'});
 await A.rejects(f.call(),/已导航或离开授权路径/);A.equal(f.scriptCalls,0);
 console.log('PASS same-origin but different route is rejected');

 f=fixture({probeDocumentId:'other-document'});
 await A.rejects(f.call(),/文档身份已变化/);A.equal(f.writes,0);
 console.log('PASS changed documentId is rejected before persistence');

 f=fixture({identityDocumentId:'other-document'});
 await A.rejects(f.call(),/读取后身份复核失败/);A.equal(f.writes,0);
 console.log('PASS document identity is checked again after the structure probe');

 f=fixture({history:{...expectedHistory(),status:'OFFICIAL_PAGE_OPENED'}});
 await A.rejects(f.call(),/确认记录已变化/);A.equal(f.scriptCalls,0);
 console.log('PASS stale handoff history cannot authorize structure read');

 f=fixture({sender:{id:'abcdefghijklmnop',url:base+'popup.html'}});
 await A.rejects(f.call(),/调用来源无效/);A.equal(f.scriptCalls,0);
 console.log('PASS unapproved extension sender cannot invoke structure read');

 f=fixture({corruptReadback:true});
 await A.rejects(f.call(),/写后回读未确认/);A.equal(f.writes,1);
 console.log('PASS storage readback mismatch is not acknowledged as captured');

 console.log('TOTAL 23 CONTRACT / RUNTIME ASSERTION GROUPS; isolated Node harness, not Windows Chrome host acceptance');
})().catch(error=>{console.error(error);process.exitCode=1;});