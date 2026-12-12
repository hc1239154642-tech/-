'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),H=require('../visual-v4/manual-handoff.js'),U=require('../adapters/upload-confirmation.js');
function exercise(H,U,A){
 const row={id:'v4-stocksy',name:'Stocksy',category:'design',registryClass:'candidate',registryStatus:'pending-review',mode:'manual',enabled:false,executable:false,home:'https://www.stocksy.com/',source:'https://support.stocksy.com/visual'};
 const h=H.create({pendingCandidates:[row],get:()=>row},{handoff:()=>({id:row.id,home:row.home,source:row.source,instruction:'manual',status:'MANUAL_ONLY'})},row.id);
 const m={mode:'MANUAL_ONLY',engineId:row.id,handoffId:'opened-1',startedAt:100,handoff:h,evidence:{status:'OFFICIAL_PAGE_OPENED',tabId:7}};
 const good=H.uploadHandoffReceipt(m);
 A.ok(good&&good.schema==='jingsou-upload-handoff-v1'&&good.status==='OFFICIAL_PAGE_OPENED'&&!good.automatedUpload&&!good.siteAccepted&&!good.resultImages);
 A.ok(!JSON.stringify(good).includes('https://'));
 A.equal(H.uploadHandoffReceipt({...m,handoff:{...h,formalExecutorEligible:true}}),null);
 A.equal(H.uploadHandoffReceipt({...m,handoff:{...h,automatedUpload:true}}),null);
 A.equal(H.uploadHandoffReceipt({...m,evidence:{status:'FILE_SET',tabId:7}}),null);
 A.equal(H.uploadHandoffReceipt({...m,evidence:{status:'OFFICIAL_PAGE_OPENED',tabId:-1}}),null);
 A.equal(H.uploadHandoffReceipt({...m,taskId:'invented-task'}),null);
 const u=U.make({engineId:'bing-visual',startedAt:100,clock:()=>101});
 const f={mode:'FORMAL_EXECUTOR',engineId:'bing-visual',handoffId:'formal-1',taskId:'task-1',startedAt:100};
 const project=evidence=>H.uploadHandoffReceipt({...f,evidence});
 A.equal(project(u.snapshot()).status,'STARTED');
 u.mark('ENTRY_FOUND');u.mark('INPUT_READY');u.mark('HANDOFF_ATTEMPTED');
 const set=u.mark('FILE_SET'),p=project(set);
 A.ok(p&&p.fileInputAccepted&&p.handoffAttempted&&!p.siteAccepted&&!p.siteResultRoute&&!p.resultImages&&p.automatedUpload&&!p.automatedSubmit&&!p.automatedCollection);
 A.equal(project({...set,engineId:'yandex'}),null);
 A.equal(project({...set,handoffAttempted:false}),null);
 A.equal(project({...set,images:1}),null);
 A.equal(project({...set,errorCode:'https://private.example/token'}),null);
 const accepted=u.mark('SITE_ACCEPTED',{siteAcknowledged:true});A.ok(project(accepted).siteAccepted&&!project(accepted).siteResultRoute);
 const route=u.mark('RESULT_ROUTE');A.ok(project(route).siteResultRoute&&project(route).resultImages===0);
 const results=u.mark('RESULT_IMAGES',{count:3});A.equal(project(results).resultImages,3);
 const failed=U.make({engineId:'bing-visual',startedAt:100,clock:()=>101}).mark('FAILED',{code:'LOGIN_REQUIRED'});
 A.equal(project(failed).errorCode,'LOGIN_REQUIRED');
 A.equal(project({...failed,failed:false}),null);
 A.equal(H.uploadHandoffReceipt({...f,mode:'MANUAL_ONLY',evidence:set}),null);
 A.equal(H.uploadHandoffReceipt({...f,taskId:'https://private.example',evidence:set}),null);
 const extensionId='abcdefghijklmnop',base='chrome-extension://'+extensionId+'/';
 A.equal(H.senderAllowed({id:extensionId,url:base+'options.html'},extensionId,base),true);
 A.equal(H.senderAllowed({id:extensionId,url:'chrome-extension://otherextension/options.html'},extensionId,base),false);
 A.equal(H.senderAllowed({id:extensionId,url:'file:///options.html'},extensionId,base),false);
 A.equal(H.senderAllowed({id:extensionId,url:base+'options.html'},extensionId,'chrome-extension://otherextension/'),false);
 A.throws(()=>H.normalizeLimits({formats:['jpg',,]}),/文件格式限制无效/);
 A.deepEqual(H.normalizeLimits({formats:['jpg','png']}).formats,['jpg','png']);
 return 25;
}
async function exerciseContinuation(H,U,S,background,A){
 const taskId='task-1',engineId='bing-visual',url='https://www.bing.com/images/searchbyimage',handoffId='formal-1';
 function receipt(){const u=U.make({engineId,startedAt:100,clock:()=>101});u.mark('INPUT_READY');u.mark('HANDOFF_ATTEMPTED');const evidence=u.mark('FILE_SET');return {...evidence,handoffContract:H.uploadHandoffReceipt({mode:'FORMAL_EXECUTOR',engineId,taskId,handoffId,startedAt:100,evidence})};}
 const image={engineId,url:'https://img.example/a.jpg'};
 function fixture(mutator=x=>x){let doc='d1',live=true;const evidence=mutator(receipt());const s=S.make({taskId,engineId,tabId:7,entryUrl:url,baseline:[],identity:x=>x.url,validImage:x=>!!x.url,resultRoute:(_e,u)=>u===url,isCurrent:async()=>live,readTab:async()=>({id:7,url,status:'complete'}),readDocument:async(_t,_u,expected)=>{if(expected&&expected!==doc)throw Error('RESULT_CONTEXT_CHANGED');return doc},projectReceipt:H.continueFormalReceipt});s.observe({status:'input-set',evidence});return {s,replace:()=>{doc='d2'},cancel:()=>{live=false}};}
 let f=fixture();A.equal(f.s.snapshot().handoffContract.status,'FILE_SET');
 await f.s.accept([],url,{url,documentId:'d1'});A.equal(f.s.snapshot().handoffContract.status,'RESULT_ROUTE');
 await f.s.accept([image,image],url,{url,documentId:'d1'});const final=f.s.snapshot();A.equal(final.handoffContract.resultImages,1);A.equal(final.handoffContract.handoffId,handoffId);A.equal(final.handoffContract.siteAccepted,false);A.equal(final.siteAcknowledged,null);A.equal(final.handoffContract.automatedCollection,false);
 await f.s.assertPublish();f.replace();await A.rejects(()=>f.s.assertPublish(),/RESULT_CONTEXT_CHANGED/);
 f=fixture(e=>({...e,handoffContract:{...e.handoffContract,taskId:'other'}}));A.equal(f.s.snapshot().handoffContract,undefined);
 f=fixture(e=>({...e,handoffContract:{...e.handoffContract,engineId:'yandex'}}));A.equal(f.s.snapshot().handoffContract,undefined);
 f=fixture(e=>({...e,handoffContract:{...e.handoffContract,targetUrl:'https://private.example'}}));A.equal(f.s.snapshot().handoffContract,undefined);
 f=fixture(e=>({...e,handoffContract:{...e.handoffContract,automatedSubmit:true}}));A.equal(f.s.snapshot().handoffContract,undefined);
 f=fixture(e=>({...e,handoffAttempted:false}));A.equal(f.s.snapshot().handoffContract,undefined);
 f=fixture(e=>({...e,handoffContract:undefined}));await f.s.accept([image],url,{url,documentId:'d1'});A.equal(f.s.snapshot().handoffContract,undefined);A.equal(f.s.snapshot().validUniqueImages,1);
 f=fixture();f.replace();await A.rejects(()=>f.s.accept([image],url,{url,documentId:'d1'}),/RESULT_CONTEXT_CHANGED/);A.equal(f.s.snapshot().handoffContract.status,'FILE_SET');
 // Replay retired disk/CDP code from its immutable ancestor, not from the shipping worker.
 const historical=require('node:child_process').execFileSync('git',['show','fbc965ad19035f0da3fbe9c0285ec309e5fbde54:background.js'],{encoding:'utf8',maxBuffer:4*1024*1024});
 const a=historical.indexOf('async function setTrustedFileInput('),b=historical.indexOf('\nfunction inspectVisualSearchResults',a);
 A.ok(a>=0&&b>a);
 async function trusted(mode){
  let detach=0,write=0;
  const chrome={debugger:{attach:async()=>{},detach:async()=>{detach++},sendCommand:async(_t,method)=>{
    if(method==='Runtime.evaluate')return {result:{objectId:'object'}};
    if(method==='DOM.setFileInputFiles'){write++;if(mode==='reject')throw Error('ambiguous');return {};}
    if(method==='Runtime.callFunctionOn')return {result:{value:mode==='replace'?{connected:false,count:0}:{connected:true,count:1}}};
    throw Error('unexpected '+method);
  }}};
  const fn=new Function('JingSouUploadConfirmation','JingSouManualHandoff','chrome','crypto','setTimeout','clearTimeout','recordBugTraceBatch','console',historical.slice(a,b)+'\nreturn setTrustedFileInput')(U,H,chrome,{randomUUID:()=>handoffId},()=>0,()=>{},async()=>{}, {info(){},warn(){}});
  let out,error;try{out=await fn(7,'local-file-not-in-receipt',engineId,taskId)}catch(e){error=e}
  A.equal(write,1);A.equal(detach,1);
  const result=out?.evidence?.handoffContract||error?.evidence?.handoffContract;
  A.ok(result);A.equal(result.taskId,taskId);A.equal(result.handoffId,handoffId);A.ok(!JSON.stringify(result).includes('local-file'));
  return result;
 }
 A.equal((await trusted('ok')).status,'FILE_SET');A.equal((await trusted('replace')).status,'INPUT_REPLACED');const rejected=await trusted('reject');A.equal(rejected.status,'FAILED');A.equal(rejected.errorCode,'UPLOAD_HANDOFF_UNVERIFIED');A.equal(rejected.handoffAttempted,true);
 return {sessionScenarios:8,debuggerScenarios:3};
}
const count=exercise(H,U,A);const s=fs.readFileSync('background.js','utf8');A.ok(s.includes("handoffReceipt,learningOpened")&&s.includes("const evidence=handoffContract?{...rawEvidence,handoffContract}:rawEvidence")&&s.includes("if(!receipt||receipt.frameId!==0||receipt.documentId!==documentId)"));console.log('PASS '+count+' shared upload receipt cases and worker wiring');

exerciseContinuation(H,U,require('../adapters/upload-result-session.js'),s,A).then(r=>console.log('PASS current continuation and immutable historical debugger scenarios',JSON.stringify(r)),e=>{console.error(e);process.exitCode=1;});

function exerciseDisplay(source,A){
 const a=source.indexOf('function uploadEvidenceLabel('),b=source.indexOf('function applyEngineStatuses()',a);A.ok(a>=0&&b>a);
 const label=new Function(source.slice(a,b)+'\nreturn uploadEvidenceLabel')();
 const e={handoffMayHaveOccurred:true,writeAttemptEvidence:true,handoffStatus:'input-set',resultRouteObserved:true,resultEvidenceConfirmed:true,validUniqueImages:3,handoffContract:{schema:'jingsou-upload-handoff-v1',taskId:'t',engineId:'e',mode:'FORMAL_EXECUTOR',operation:'UPLOAD_LOCAL_IMAGE',automatedUpload:true,automatedSubmit:false,automatedCollection:false,requiresUserGesture:true,handoffAttempted:true,fileInputAccepted:true}};
 const run=x=>label({uploadResultEvidence:x},'t','e');
 A.ok(run(e).includes('有效独立结果 3 张')&&run(e).includes('非服务器接受证明')&&run(e).includes('共享文件回执'));
 A.ok(!run({...e,handoffContract:{...e.handoffContract,taskId:'old'}}).includes('共享文件回执'));
 A.ok(!run({...e,writeAttemptEvidence:false}).includes('控件已接收'));
 A.ok(!run({...e,resultRouteObserved:false}).includes('有效独立结果'));
 A.ok(!run({...e,validUniqueImages:'https://secret'}).includes('https://'));
 A.equal(label({},'t','e'),'');return 6;
}
console.log('PASS '+exerciseDisplay(fs.readFileSync('gallery.js','utf8'),A)+' upload evidence display cases');
