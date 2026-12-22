'use strict';
const A=require('node:assert/strict');
const R=require('../search-result-readiness');
const Read=require('../adapters/read-recovery');
const Session=require('../adapters/upload-result-session');
const providers=[
 {id:'google-lens',family:'google',url:'https://lens.google.com/search?vsrid=google_12345678',key:'vsrid',token:'google_12345678'},
 {id:'bing-visual',family:'bing',url:'https://www.bing.com/search?bcid=bing_12345678&FORM=SBIIRP',key:'bcid',token:'bing_12345678'}
];
function makeSession(engine,url,documentAtRead){
 let reads=0;
 const session=Session.make({
  taskId:'task-context-1',engineId:engine.id,tabId:7,entryUrl:'https://upload.example/entry',
  baseline:[],identity:image=>image.url,validImage:image=>!!image?.url,
  resultRoute:R.resultRoute,isCurrent:async()=>true,
  readTab:async()=>({id:7,url,status:'complete'}),
  readDocument:async(_tab,_url,expected)=>{
   const actual=documentAtRead(reads++);
   if(expected&&actual!==expected)throw Error('RESULT_CONTEXT_CHANGED');
   return actual;
  }
 });
 session.observe({status:'input-set',evidence:{handoffAttempted:true}});
 return {session,reads:()=>reads};
}
async function read(engine,url,session){
 return Read.read({
  tabId:7,engine,isCurrent:async()=>true,
  readTab:async()=>({id:7,url,status:'complete'}),
  route:R.resultRoute,session,
  collect:async()=>[{engineId:engine.id,url:'https://images.example/result.jpg'}],
  validImage:image=>!!image?.url,blocked:async()=>false,
  maxAttempts:1,budgetMs:5000
 });
}
(async()=>{
 for(const p of providers){
  const identity=R.uploadResumeIdentity(p.id,p.url);
  A.ok(identity);A.equal(identity,R.uploadResumeIdentity(p.id,p.url));
  const changed=new URL(p.url);changed.searchParams.set(p.key,p.token+'_changed');
  A.notEqual(identity,R.uploadResumeIdentity(p.id,changed.href));
  const duplicate=new URL(p.url);duplicate.searchParams.append(p.key,p.token+'_second');
  A.equal(R.uploadResumeIdentity(p.id,duplicate.href),null);
  const noId=new URL(p.url);noId.searchParams.delete(p.key);
  A.equal(R.uploadResumeIdentity(p.id,noId.href),null);
  A.equal(R.uploadResumeIdentity(p.id,p.url.replace(new URL(p.url).hostname,'evil.example')),null);
  const policy=Read.decide({family:p.family,category:'reverse',error:'RESULT_PARSE_EMPTY',localUpload:true,handoffPossible:true,hasResults:false,taskCurrent:true,attempt:0});
  A.equal(policy.allowed,true);A.equal(policy.mode,'read-only');
  A.equal(Read.decide({family:p.family,category:'reverse',error:'RESULT_CONTEXT_CHANGED',localUpload:true,handoffPossible:true,taskCurrent:true,attempt:0}).allowed,false);
  A.equal(Read.decide({family:p.family,category:'reverse',error:'RESULT_PARSE_EMPTY',localUpload:true,handoffPossible:false,taskCurrent:true,attempt:0}).allowed,false);
  A.equal(Read.decide({family:p.family,category:'reverse',error:'RESULT_PARSE_EMPTY',localUpload:true,handoffPossible:true,hasResults:true,taskCurrent:true,attempt:0}).allowed,false);
 }
 console.log('PASS Bing and Google Lens require unique provider result identity before automatic replay');
 for(const p of providers){
  const engine={id:p.id,category:'reverse'};
  const stable=makeSession(engine,p.url,()=> 'doc-1');
  const result=await read(engine,p.url,stable.session);
  A.equal(result.resultUrl,p.url);A.equal(result.images.length,1);A.equal(stable.reads(),3);
  const changed=makeSession(engine,p.url,index=>index<2?'doc-1':'doc-2');
  await A.rejects(read(engine,p.url,changed.session),/RESULT_CONTEXT_CHANGED/);
  A.equal(changed.reads(),3);
 }
 console.log('PASS same-URL document replacement between collect and publish is rejected for both providers');
 const missing={capture:async()=>({url:providers[0].url,documentId:'doc-1'}),accept:async images=>images};
 await A.rejects(read({id:'google-lens',category:'reverse'},providers[0].url,missing),/RESULT_CONTEXT_CHANGED/);
 console.log('PASS recovery fails closed when a session lacks final publication validation');

 const Continuation=require('../search-continuation');
 for(const [observed,expected] of [
  ['DOCUMENT_REPLACED','DOCUMENT_REPLACED'],
  ['URL_CHANGED','URL_CHANGED'],
  ['NAVIGATION_PENDING','NAVIGATION_PENDING'],
  ['DOCUMENT_STABLE','COLLECT_CONTEXT_CHANGED']
 ]){
  const outcome=await Continuation.collect(7,{id:'google-lens',category:'reverse'},{
   currentUrl:async()=>providers[0].url,
   bindPage:async()=> 'doc-1',
   collect:async()=>{throw Error('RESULT_CONTEXT_CHANGED')},
   contextProbe:async()=>observed
  },{maxPages:1});
  A.equal(outcome.stoppedReason,'RESULT_CONTEXT_CHANGED');
  A.equal(outcome.contextPhase,expected);
 }
 console.log('PASS Google Lens context failures report URL/document/navigation phase without rebinding');

 // Reproduce the reported 50/100 partial path: the first visible batch belongs
 // to document-1, then the same result URL is replaced before the final read.
 // Preserve the already accepted first batch, but never bind the second
 // document implicitly or count its cards as part of the original attempt.
 const firstDocumentImages=Array.from({length:50},(_,i)=>({
  engineId:'google-lens',url:'https://images.example/doc-1-'+i+'.jpg'
 }));
 const replacementDocumentImages=Array.from({length:50},(_,i)=>({
  engineId:'google-lens',url:'https://images.example/doc-2-'+i+'.jpg'
 }));
 let liveDocument='doc-google-1';
 const strictSession=Session.make({
  taskId:'task-google-partial',engineId:'google-lens',tabId:7,
  entryUrl:'https://lens.google.com/',baseline:[],
  identity:image=>image.url,validImage:image=>!!image?.url,
  resultRoute:R.resultRoute,isCurrent:async()=>true,
  readTab:async()=>({id:7,url:providers[0].url,status:'complete'}),
  readDocument:async(_tab,_url,expected)=>{
   if(expected&&expected!==liveDocument)throw Error('RESULT_CONTEXT_CHANGED');
   return liveDocument;
  }
 });
 strictSession.observe({status:'input-set',evidence:{handoffAttempted:true}});
 const published=[];
 const strictApi=Session.wrap({
  currentUrl:async()=>providers[0].url,
  bindPage:async(_tab,_url,expected)=>{
   if(expected&&expected!==liveDocument)throw Error('RESULT_CONTEXT_CHANGED');
   return liveDocument;
  },
  collect:async(_tab,_engine,context)=>{
   A.equal(context.documentId,'doc-google-1');
   await context.onIntermediate(firstDocumentImages);
   liveDocument='doc-google-2';
   return [...firstDocumentImages,...replacementDocumentImages];
  },
  contextProbe:async()=>liveDocument==='doc-google-2'?'DOCUMENT_REPLACED':'DOCUMENT_STABLE'
 },strictSession);
 const partial=await Continuation.collect(7,{id:'google-lens',category:'reverse'},strictApi,{
  maxPages:1,onPage:async info=>published.push(info)
 });
 A.equal(partial.stoppedReason,'RESULT_CONTEXT_CHANGED');
 A.equal(partial.contextPhase,'DOCUMENT_REPLACED');
 A.equal(partial.images.length,50);
 A.equal(partial.images.every(image=>image.url.includes('/doc-1-')),true);
 A.equal(partial.images.some(image=>image.url.includes('/doc-2-')),false);
 A.equal(partial.pages.length,1);
 A.equal(partial.pages[0].partial,true);
 A.equal(published.reduce((sum,info)=>sum+info.added,0),50);
 A.equal(strictSession.snapshot().validUniqueImages,50);
 console.log('PASS Google Lens first 50 visible images are preserved as partial; replacement document is not rebound or merged');

 console.log('TOTAL 5 provider groups PASS');
})().catch(error=>{console.error(error);process.exitCode=1;});
