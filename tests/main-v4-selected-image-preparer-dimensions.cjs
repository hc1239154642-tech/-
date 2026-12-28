'use strict';
const A=require('node:assert/strict');
const P=require('../selected-image-preparer');
const D=require('../diagnostic-bugchain');
const png=(size=1024,width=1920,height=1080)=>{const bytes=new Uint8Array(size);bytes.set([137,80,78,71,13,10,26,10]);bytes.set([0,0,0,13,73,72,68,82],8);const put=(at,n)=>{bytes[at]=(n>>>24)&255;bytes[at+1]=(n>>>16)&255;bytes[at+2]=(n>>>8)&255;bytes[at+3]=n&255;};put(16,width);put(20,height);return new Blob([bytes],{type:'image/png'});};
const jpeg=(width,height)=>new Blob([Uint8Array.from([0xff,0xd8,0xff,0xc0,0x00,0x11,0x08,(height>>8)&255,height&255,(width>>8)&255,width&255,0x03,0x01,0x11,0x00,0x02,0x11,0x00,0x03,0x11,0x00,0xff,0xd9])],{type:'image/jpeg'});
const decodeValid=async blob=>{const bytes=new Uint8Array(await blob.arrayBuffer()); const dims=bytes[0]===255?{width:(bytes[9]<<8)|bytes[10],height:(bytes[7]<<8)|bytes[8]}:{width:new DataView(bytes.buffer).getUint32(16),height:new DataView(bytes.buffer).getUint32(20)};return {...dims,close(){}}};
const dataUrl=async blob=>blob.type==='image/jpeg'?'data:image/jpeg;base64,AA==':'data:image/png;base64,AA==';
const canvas=class{constructor(width,height){this.width=width;this.height=height;}getContext(){return {fillRect(){},drawImage(){}};}async convertToBlob({type}){return new Blob([new Uint8Array(128)],{type});}};
async function inlineSmall(){
 const source=png(2048,1920,1080);
 const result=await P.prepareInline('data:image/png;base64,AA==',{
  fetch:async()=>({blob:async()=>source}),toDataUrl:dataUrl,createImageBitmap:decodeValid
 });
 A.equal(result.normalized,false);A.equal(result.dimensionsVerified,true);
 A.equal(result.sourceWidth,1920);A.equal(result.sourceHeight,1080);
 A.equal(result.uploadWidth,1920);A.equal(result.uploadHeight,1080);
 A.equal(result.sourceBytes,2048);A.equal(result.uploadBytes,2048);A.equal(result.size,2048);

}
async function inlineResized(){
 let closed=0;const source=png(P.SEARCH_INLINE_BYTES+1);
 const result=await P.prepareInline('data:image/png;base64,AA==',{
  fetch:async()=>({blob:async()=>source}),createImageBitmap:async()=>({width:4000,height:3000,close(){closed++;}}),
  OffscreenCanvas:canvas,toDataUrl:dataUrl
 });
 A.equal(result.normalized,true);A.equal(result.dimensionsVerified,true);
 A.equal(result.sourceWidth,4000);A.equal(result.sourceHeight,3000);
 A.equal(result.uploadWidth,2048);A.equal(result.uploadHeight,1536);
 A.equal(result.sourceBytes,P.SEARCH_INLINE_BYTES+1);A.equal(result.uploadBytes,128);
 A.equal(result.mime,'image/jpeg');A.equal(closed,1);
}
async function remoteSmall(){
 const source=png(4096,1600,900);
 const response={ok:true,headers:{get:key=>key==='content-length'?String(source.size):key==='content-type'?'image/png':null},body:null,blob:async()=>source};
 const result=await P.prepare('https://images.example/preview.png',{
  createImageBitmap:decodeValid,permissionContains:async origins=>origins[0]==='https://images.example/*',fetch:async()=>response,toDataUrl:dataUrl,
  setTimeout:()=>1,clearTimeout:()=>{}
 });
 A.equal(result.dimensionsVerified,true);A.equal(result.sourceMime,'image/png');
 A.equal(result.sourceWidth,1600);A.equal(result.sourceHeight,900);
 A.equal(result.uploadWidth,1600);A.equal(result.uploadHeight,900);
 A.equal(result.sourceBytes,4096);A.equal(result.uploadBytes,4096);
}
async function jpegMetadata(){
 const source=jpeg(1280,720);
 const result=await P.prepareInline('data:image/jpeg;base64,AA==',{
  fetch:async()=>({blob:async()=>source}),toDataUrl:dataUrl,createImageBitmap:decodeValid
 });
 A.equal(result.sourceWidth,1280);A.equal(result.sourceHeight,720);
 A.equal(result.uploadWidth,1280);A.equal(result.uploadHeight,720);
 A.equal(result.dimensionsVerified,true);
}
async function rejectOversizeDecode(){
 const source=png(1024,10000,10000);
 await A.rejects(P.prepareInline('data:image/png;base64,AA==',{
  fetch:async()=>({blob:async()=>source}),toDataUrl:dataUrl
 }),/SELECTED_IMAGE_DECODE_TOO_LARGE/);
}
async function rejectOversizeBeforeNormalizedDecode(){
 const bmp=(w,h)=>{const b=new Uint8Array(54),v=new DataView(b.buffer);b.set([66,77]);v.setUint32(14,40,true);v.setInt32(18,w,true);v.setInt32(22,h,true);return new Blob([b],{type:'image/bmp'});};
 let checks=0;
 for(const source of [png(P.SEARCH_INLINE_BYTES+1,10000,10000),bmp(10000,10000),bmp(0,1000)])for(const mode of ['inline','remote','direct']){
  let decoded=0;const opts={fetch:async()=>({ok:true,headers:{get:key=>key==='content-type'?source.type:String(source.size)},blob:async()=>source}),permissionContains:async()=>true,toDataUrl:dataUrl,createImageBitmap:async()=>{decoded++;return {width:100,height:100,close(){}}},OffscreenCanvas:canvas};
  await A.rejects(mode==='inline'?P.prepareInline('data:'+source.type+';base64,AA==',opts):mode==='remote'?P.prepare('https://images.example/image',opts):P.uploadCopy(source,opts),/SELECTED_IMAGE_(?:DECODE_TOO_LARGE|DIMENSIONS_UNAVAILABLE)/);
  A.equal(decoded,0);checks++;
 }
 A.equal(checks,9);
}
async function rejectMissingDecoder(){
 const source=new Blob([new Uint8Array([137,80,78,71,13,10,26,10])],{type:'image/png'});
 await A.rejects(P.prepareInline('data:image/png;base64,AA==',{
  fetch:async()=>({blob:async()=>source}),toDataUrl:dataUrl
 }),/SELECTED_IMAGE_DIMENSIONS_UNAVAILABLE/);
}
(async()=>{
 await inlineSmall();console.log('PASS inline small image records source and upload dimensions');
 await inlineResized();console.log('PASS normalized image records original and upload-copy dimensions');
 await remoteSmall();console.log('PASS remote preview records source and upload dimensions');
 await jpegMetadata();console.log('PASS JPEG image records decoded source and upload dimensions');
 await rejectOversizeDecode();console.log('PASS decompression-size guard applies before unnormalized upload');
 await rejectOversizeBeforeNormalizedDecode();console.log('PASS 9 normalized upload paths reject invalid/oversize headers before decode');
 await rejectMissingDecoder();console.log('PASS missing pixel decoder fails closed without fabricated dimensions');
 await A.rejects(P.prepareInline('data:image/png;base64,AA==',{fetch:async()=>({blob:async()=>png()}),toDataUrl:dataUrl,createImageBitmap:async()=>{throw Error('corrupt')}}),/SELECTED_IMAGE_DECODE_FAILED/);
 console.log('PASS plausible image header with corrupt payload fails decode');
 const metrics=D.metrics({sourceWidth:1920,sourceHeight:1080,uploadWidth:1920,uploadHeight:1080,dimensionsVerified:1});
 A.equal(metrics.sourceWidth,1920);A.equal(metrics.sourceHeight,1080);A.equal(metrics.dimensionsVerified,1);
 console.log('PASS diagnostic allowlist retains source and upload dimension evidence');
 console.log('TOTAL 9 PASS (including 9 normalized path assertions)');
})().catch(error=>{console.error(error);process.exitCode=1;});


async function exerciseOpaqueContext(src,D,A){
 const i=src.indexOf('const collectorTabOwners=new Map()'),j=src.indexOf('function traceCollectorClose(',i);A.ok(i>=0&&j>i);
 const uuid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
 let sequence=0;const events=[],tabs=new Map([[1,{id:1,groupId:7,windowId:3}],[2,{id:2,groupId:7,windowId:3}],[3,{id:3,groupId:-1,windowId:3}]]);
 const env={crypto:{randomUUID:()=>uuid(++sequence)},chrome:{tabs:{get:async id=>tabs.get(id)},tabGroups:{get:async id=>({id,windowId:3})}},recordBugTraceBatch:async rows=>events.push(...rows.map(D.normalizeEvent))};
 const api=new Function(...Object.keys(env),src.slice(i,j)+'\nreturn {traceCollectorTab,traceCollectorDocument,collectorTraceContext};')(...Object.values(env));
 await api.traceCollectorTab(1,'task-a','lens');await api.traceCollectorTab(2,'task-a','lens');await api.traceCollectorTab(3,'task-b','lens');await api.traceCollectorDocument(1,'private-document-id');await api.traceCollectorDocument(1,'private-document-id');await api.traceCollectorDocument(1,'different-private-document');
 for(let i=0;i<10;i++)await Promise.resolve();
 const groups=events.filter(x=>x.stage==='COLLECTOR_GROUP_OBSERVED'),docs=events.filter(x=>x.stage==='COLLECTOR_DOCUMENT_BOUND');
 A.equal(groups.length,2);A.equal(groups[0].groupRef,groups[1].groupRef);A.ok(groups[0].attemptRef!==groups[1].attemptRef);
 A.equal(docs.length,2);A.ok(docs[0].documentRef!==docs[1].documentRef);A.equal(docs[0].tabRef,docs[1].tabRef);
 const report=D.buildReport({events:[...events,{taskId:'task-a',engineId:'lens',stage:'MERGED',status:'done',createdAt:1},{taskId:'task-a',engineId:'lens',stage:'COLLECTOR_GROUP_OBSERVED',status:'searching',createdAt:2,groupRef:uuid(99)}]});
 const chain=report.chains.find(x=>x.taskId==='task-a');A.equal(chain.finalStatus,'done');A.equal(chain.observedContexts.length,2);A.ok(!JSON.stringify(report).includes('private-document'));
 A.ok(!('tabRef' in D.normalizeEvent({tabRef:'https://private.test/'})));A.ok(!('groupRef' in D.normalizeEvent({groupRef:'7'})));
 const context=api.collectorTraceContext(1,'task-a','lens'),other=api.collectorTraceContext(2,'task-a','lens');
 A.equal(context.tabRef,docs[1].tabRef);A.equal(context.documentRef,docs[1].documentRef);A.equal(context.groupRef,other.groupRef);A.notEqual(context.attemptRef,other.attemptRef);
 for(const [id,task,engine] of [[1,'task-b','lens'],[1,'task-a','bing'],[99,'task-a','lens'],[null,'task-a','lens']])A.deepEqual(api.collectorTraceContext(id,task,engine),{});
 const phases=[{...context,taskId:'task-a',engineId:'lens',stage:'UPLOAD_FAILED',status:'failed',createdAt:3,errorCode:'UPLOAD_CONTROL_NOT_FOUND'},{...other,taskId:'task-a',engineId:'lens',stage:'RETRY_REPLACED',status:'done',createdAt:4,count:2}];
 const linked=D.buildReport({events:[...events,...phases]}).chains.find(x=>x.taskId==='task-a');
 A.equal(linked.contextEvidence,'explicit-tab-bound-events');A.equal(linked.observedContexts.find(x=>x.attemptRef===context.attemptRef).linkedFailureRecords,1);
 A.equal(linked.observedContexts.find(x=>x.attemptRef===other.attemptRef).lastLinkedStatus,'done');
 A.ok(!JSON.stringify(linked).includes('private-document'));A.ok(!('collectorTabId' in D.normalizeEvent({...phases[0],collectorTabId:1})));
 return 24;
}

exerciseOpaqueContext(require('node:fs').readFileSync('background.js','utf8'),D,A).then(n=>console.log('PASS opaque context evidence',n)).catch(e=>{console.error(e);process.exitCode=1});


function exerciseAttemptFailurePairing(D,A){
 const uuid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
 const row={taskId:'task-a',engineId:'lens',stage:'UPLOAD_FAILED',status:'failed',createdAt:1000,errorCode:'UPLOAD_CONTROL_NOT_FOUND',durationMs:400};
 for(const [left,right,expected] of [[uuid(1),uuid(1),1],[uuid(1),uuid(2),2],[uuid(1),undefined,2],[undefined,undefined,1]]){
  const chain=D.buildReport({events:[{...row,attemptRef:left}],logs:[{...row,attemptRef:right}]}).chains[0];
  A.equal(chain.estimatedDistinctFailureRecords,expected);A.equal(chain.estimatedLatestDistinctFailureRecords,expected);A.equal(chain.failureCount,2);
 }
 for(const name of ['ORIGINAL_TASK_GROUP_CHANGED','ORIGINAL_TASK_GROUP_AMBIGUOUS','ORIGINAL_TASK_GROUP_UNAVAILABLE'])A.equal(D.code(name+': 原任务身份已变化'),name);
 return 7;
}
console.log('PASS attempt-separated failure pairing and group error codes',exerciseAttemptFailurePairing(D,A));

function exerciseLatePreviousAttempt(D,A){
 const a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002';
 const base={taskId:'task-a',engineId:'lens'},event=(at,stage,status,ref,errorCode='',count=0)=>({...base,createdAt:at,stage,status,...(ref?{attemptRef:ref}:{}),errorCode,count});
 const events=[event(10,'UPLOAD_FAILED','failed',a,'UPLOAD_CONTROL_NOT_FOUND'),event(20,'RETRY_STARTED','searching'),event(30,'RETRY_REPLACED','done',b,'',3),event(40,'UPLOAD_FAILED','failed',a,'UPLOAD_CONTROL_NOT_FOUND')];
 const chain=D.buildReport({events}).chains[0];A.equal(chain.finalStatus,'done');A.equal(chain.failureCount,2);A.equal(chain.latestOperationFailureRecords,0);A.equal(chain.retainedCount,3);A.equal(chain.timeline.length,4);
 const active=D.buildReport({events:[...events,event(50,'UPLOAD_FAILED','failed',b,'UPLOAD_INPUT_EMPTY')]}).chains[0];A.equal(active.finalStatus,'failed');A.equal(active.latestOperationFailureRecords,1);A.equal(active.errorCode,'UPLOAD_INPUT_EMPTY');
 const continued=D.buildReport({events:[event(10,'MERGED','done',a,'',2),event(20,'CONTINUATION_STARTED','searching'),event(30,'CONTINUATION_FAILED','failed',a,'RESULT_CONTEXT_CHANGED',2)]}).chains[0];A.equal(continued.finalStatus,'partial');A.equal(continued.latestOperationFailureRecords,1);
 const legacy=D.buildReport({events:[event(10,'UPLOAD_FAILED','failed',null,'UPLOAD_CONTROL_NOT_FOUND'),event(20,'RETRY_STARTED','searching'),event(30,'RETRY_REPLACED','done',null,'',2)]}).chains[0];A.equal(legacy.finalStatus,'done');A.equal(legacy.latestOperationFailureRecords,0);
 return 12;
}
console.log('PASS late previous-attempt isolation',exerciseLatePreviousAttempt(D,A));


async function exerciseDiagnosticObservationClock(src,D,A){
 const i=src.indexOf('function recordEngineDiagnostic('),j=src.indexOf('chrome.runtime.onConnect.addListener',i);
 let now=1000,release;const queued=new Promise(r=>release=r),data={diagnosticLogs:[],engineHealth:{}};
 const env={diagnosticQueue:queued,Date:{now:()=>now},navigator:{userAgent:'Chrome/123'},crypto:{randomUUID:()=> '00000000-0000-4000-8000-000000000099'},chrome:{storage:{local:{get:async()=>data,set:async v=>Object.assign(data,v)}}},JingSouEngineHealth:{observation:()=>({})},collectorTraceContext:()=>({}),console:{error:e=>{throw e}}};
 const record=new Function(...Object.keys(env),src.slice(i,j)+'\nreturn recordEngineDiagnostic;')(...Object.values(env));
 const pending=record({taskId:'task-a',engineId:'lens',stage:'UPLOAD_FAILED',status:'failed',diagnosis:'UPLOAD_CONTROL_NOT_FOUND',count:0});
 now=5000;release();await pending;
 A.equal(data.diagnosticLogs[0].createdAt,1000);A.equal(data.engineHealth.lens.lastAttemptAt,1000);
 const chain=D.buildReport({logs:data.diagnosticLogs,events:[{taskId:'task-a',engineId:'lens',stage:'RETRY_STARTED',status:'searching',createdAt:2000},{taskId:'task-a',engineId:'lens',stage:'RETRY_REPLACED',status:'done',createdAt:3000,count:3}]}).chains[0];
 A.equal(chain.finalStatus,'done');A.equal(chain.failureCount,1);A.equal(chain.latestOperationFailureRecords,0);
 return 5;
}
exerciseDiagnosticObservationClock(require('node:fs').readFileSync('background.js','utf8'),D,A).then(n=>console.log('PASS queued diagnostics preserve observation time',n)).catch(e=>{console.error(e);process.exitCode=1});
