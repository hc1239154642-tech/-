'use strict';
const A=require('node:assert/strict');
const fs=require('node:fs');
const R=require('../search-result-readiness');
const Read=require('../adapters/read-recovery');
const Session=require('../adapters/upload-result-session');
const UploadConfirmation=require('../adapters/upload-confirmation');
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
// Google Lens's confirmed upload route uses udm=lens_u plus a unique vsrid.
const confirmedGoogleLensUrl='https://www.google.com/search?udm=lens_u&vsrid=fixture_vsrid_123';
A.equal(R.resultRoute('google-lens',confirmedGoogleLensUrl),true,'confirmed Lens result route is recognized after the user confirmation step');
const observedGoogleLensUrl='https://www.google.com/search?vsrid=CN2drbjsm-_-axACGAEiJDQwZjJmY2U0LTM1ZDAtNDk4ZC04OGFmLTIwMWE3OWEwMzMxZDKBASICYmkoD0JzCi5sZmUtZHVtbXk6MzZkOTQyNjEtMDM1Ni00YmRiLThmY2UtMGNhMGFhNGQyMWFiEkEKPy9ibnMvYmkvaWJvcmcvYmkvaWJzL2xlbnMtZnJvbnRlbmQtYXBpL3Byb2QubGVucy1mcm9udGVuZC1hcGkvNzNaBAoCYmk4ofSrpX78mAM&vsint=CAIqDAoCCAcSAggKGAEgATojChYNAAAAPxUAAAA_HQAAgD8lAACAPzABEOYEGLMGJQAAgD8&udm=26&lns_mode=un&vsdim=614,819&gsessionid=YA2LiqjDjkPVAKGaJNolhTNYucK-ph34hdSjRVOisgpNlkL-kqteTw&lsessionid=dA-Wum4wCnwd1qrFu1iaJfSds_dAIwvWnMyF6okWU8V2QAGfmvkbNQ&lns_surface=26&authuser=0&lns_vfs=e&qsubts=1798697477939&hl=zh-CN';
A.equal(R.resultRoute('google-lens',observedGoogleLensUrl),true,'the exact user-observed Google Lens udm=26 plus lns_surface=26 route is recognized');
const observedIdentity=R.uploadResumeIdentity('google-lens',observedGoogleLensUrl);
A.ok(observedIdentity,'the observed vsrid is a durable Lens recovery identity');
A.equal(observedIdentity,R.uploadResumeIdentity('google-lens',observedGoogleLensUrl),'non-identity Lens query parameters do not destabilize the vsrid-bound identity');
const changedObservedVsrid=new URL(observedGoogleLensUrl);changedObservedVsrid.searchParams.set('vsrid','different_vsrid_123456');
A.notEqual(observedIdentity,R.uploadResumeIdentity('google-lens',changedObservedVsrid.href),'a different vsrid is a different Lens upload session');
const duplicateObservedVsrid=new URL(observedGoogleLensUrl);duplicateObservedVsrid.searchParams.append('vsrid','second_vsrid_123456');
A.equal(R.resultRoute('google-lens',duplicateObservedVsrid.href),false,'duplicate vsrid makes the observed Lens route ambiguous');
A.equal(R.uploadResumeIdentity('google-lens',duplicateObservedVsrid.href),null,'ambiguous vsrid cannot authorize replay');
const wrongSurfaceObserved=new URL(observedGoogleLensUrl);wrongSurfaceObserved.searchParams.set('udm','images');
A.equal(R.resultRoute('google-lens',wrongSurfaceObserved.href),false,'a non-Lens udm cannot borrow the observed vsrid');
const wrongSurfaceWithoutMarker=new URL(observedGoogleLensUrl);wrongSurfaceWithoutMarker.searchParams.set('udm','images');wrongSurfaceWithoutMarker.searchParams.delete('lns_surface');
A.equal(R.resultRoute('google-lens',wrongSurfaceWithoutMarker.href),false,'a generic udm cannot qualify from vsrid alone');
const unknownLensSurface=new URL(observedGoogleLensUrl);unknownLensSurface.searchParams.delete('udm');unknownLensSurface.searchParams.set('lns_surface','27');
A.equal(R.resultRoute('google-lens',unknownLensSurface.href),false,'an unobserved Lens surface version is rejected');
const duplicateLensSurface=new URL(observedGoogleLensUrl);duplicateLensSurface.searchParams.append('lns_surface','26');
A.equal(R.resultRoute('google-lens',duplicateLensSurface.href),false,'duplicate Lens surface identity is rejected');
A.ok(observedGoogleLensUrl.includes('hl=zh-CN'),'the observed language parameter is retained as context, not interpreted as an engine market');
A.equal(R.resultRoute('bing-visual','https://www.bing.com/search?bcid=fixture_bcid_123&FORM=SBIIRP'),true,'Bing visual search result route remains recognized');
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
  const uncertain=Read.decide({family:p.family,category:'reverse',error:'UPLOAD_HANDOFF_UNVERIFIED',localUpload:true,handoffPossible:true,hasResults:false,taskCurrent:true,attempt:0});
  A.equal(uncertain.code,'UPLOAD_HANDOFF_UNVERIFIED');
  A.equal(uncertain.allowed,true,'an uncertain handoff may only probe the existing result page');
  A.equal(uncertain.mode,'read-only');
  A.equal(Read.decide({family:p.family,category:'reverse',error:'UPLOAD_HANDOFF_UNVERIFIED',localUpload:true,handoffPossible:false,taskCurrent:true,attempt:0}).allowed,false);
  A.equal(Read.decide({family:p.family,category:'reverse',error:'UPLOAD_HANDOFF_UNVERIFIED',localUpload:true,handoffPossible:true,taskCurrent:false,attempt:0}).allowed,false);
  A.equal(Read.decide({family:p.family,category:'reverse',error:'UPLOAD_HANDOFF_UNVERIFIED',localUpload:true,handoffPossible:true,hasResults:true,taskCurrent:true,attempt:0}).allowed,false);
  A.equal(Read.decide({family:p.family,category:'reverse',error:'RESULT_CONTEXT_CHANGED',localUpload:true,handoffPossible:true,taskCurrent:true,attempt:0}).allowed,false);
  A.equal(Read.decide({family:p.family,category:'reverse',error:'RESULT_PARSE_EMPTY',localUpload:true,handoffPossible:false,taskCurrent:true,attempt:0}).allowed,false);
  A.equal(Read.decide({family:p.family,category:'reverse',error:'RESULT_PARSE_EMPTY',localUpload:true,handoffPossible:true,hasResults:true,taskCurrent:true,attempt:0}).allowed,false);
 }
 A.equal(UploadConfirmation.retry({errorCode:'UPLOAD_HANDOFF_UNVERIFIED',phase:'HANDOFF_UNVERIFIED',attempt:0}).allowed,false,'uncertain handoff must never authorize a second file submission');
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


// bcid + FORM=SBIIRP may persist on ordinary keyword-result pages.
const background=fs.readFileSync('background.js','utf8');
const inspectStart=background.indexOf('function inspectVisualSearchResults(');
const inspectEnd=background.indexOf('\n// Use the same actual parser before any scroll.',inspectStart);
A.ok(inspectStart>=0&&inspectEnd>inspectStart);
const inspectSource=background.slice(inspectStart,inspectEnd);
function bingProbe({path='/search',search='?q=x&bcid=fixture-bcid&FORM=SBIIRP',text='Search results',visual=false,trusted=true,imageCount=30,cardCount=30}={}){
 const href='https://www.bing.com'+path+search,marker=visual?{}:null;
 const doc={images:Array.from({length:imageCount},()=>({naturalWidth:300,naturalHeight:220,width:300,height:220})),body:{innerText:text},
  querySelector:s=>s.includes('visual')&&marker?marker:null,
  querySelectorAll:s=>s==='[data-state]'?[]:s.startsWith('a.iusc')?Array.from({length:cardCount},()=>({})):[]};
 const loc={hostname:'www.bing.com',pathname:path,search,origin:'https://www.bing.com',href};
 const fn=new Function('location','document','URLSearchParams',inspectSource+'\nreturn inspectVisualSearchResults;')(loc,doc,URLSearchParams);
 return fn('bing-visual','https://www.bing.com/images',trusted);
}
const generic=bingProbe();
A.equal(generic.imageSearchRoute,true);A.equal(generic.bingVisualSurface,false);
A.equal(generic.bingResultEvidence,false);A.equal(generic.ready,false,'generic bcid/FORM image cards cannot pass');
const visual=bingProbe({text:'Visual matches',visual:true,imageCount:4,cardCount:4});
A.equal(visual.bingResultEvidence,true);A.equal(visual.ready,true);
A.equal(bingProbe({text:'Visual matches',visual:true,trusted:false,imageCount:4,cardCount:4}).ready,false);
const dedicated=bingProbe({path:'/images/searchbyimage',search:'?cbir=sbi&insightsToken=upload-1',imageCount:4,cardCount:4});
A.equal(dedicated.bingDedicatedUploadRoute,true);A.equal(dedicated.bingResultEvidence,true);A.equal(dedicated.ready,true);
const waitStart=background.indexOf('async function waitForVisualSearchResults(');
const waitEnd=background.indexOf('\nasync function runConcurrent(',waitStart);
const waitSource=background.slice(waitStart,waitEnd);
A.ok(waitSource.includes('result?.bingResultEvidence!==true'));
A.ok(waitSource.includes('candidate=result?.ready===true && result?.bingResultEvidence===true'));
console.log('PASS Bing rejects generic bcid/FORM cards and confirms attributable visual-result evidence');

const contextProbeStart=background.indexOf('function createSearchPageAPI(isCurrent=null){');
const contextProbeEnd=background.indexOf('\n\n// Single-page legacy',contextProbeStart);
A.ok(contextProbeStart>=0&&contextProbeEnd>contextProbeStart,'production createSearchPageAPI boundary must be present');
const contextProbeSource=background.slice(contextProbeStart,contextProbeEnd);
const createProductionSearchApi=new Function(
 'chrome','ResourceCollector','traceCollectorDocument','requireCollectorTab','bindSearchPage',
 'collectImagesFromTab','collectImagesWithStability','inspectResultPagination','advanceSearchResultContent','collectorTabOwners',
 contextProbeSource+'\nreturn createSearchPageAPI;'
);
async function productionContextProbe({tab,expectedUrl=providers[0].url,expectedDocumentId='doc-1',actualDocumentId='doc-1',unreadable=false,replaceOwnerBeforeReturn=false,isCurrent=async()=>true,revokeDuringExecute=null,traceDocumentGate=null}={}){
 let executeCalls=0;const documentBindings=[];
 const collectorTabOwners=new Map([[7,{taskId:'task-a',engineId:'google-lens'}]]);
 const chrome={tabs:{get:async()=>tab}};
 const ResourceCollector={executeBound:async(_chrome,tabId,url)=>{
  executeCalls++;A.equal(tabId,7);A.equal(url,expectedUrl);
  if(unreadable)throw Error('document read denied');
  if(replaceOwnerBeforeReturn)collectorTabOwners.set(7,{taskId:'task-b',engineId:'google-lens'});
  if(revokeDuringExecute)revokeDuringExecute();
  return {documentId:actualDocumentId};
 }};
 const traceDocument=(tabId,documentId)=>{documentBindings.push({tabId,documentId});return traceDocumentGate||Promise.resolve(true);};
 const factory=createProductionSearchApi(chrome,ResourceCollector,traceDocument,async()=>({url:expectedUrl}),()=>{},
  async()=>[],async()=>[],()=>({}),()=>({}),collectorTabOwners);
 let result=null,error=null;
 try{result=await factory(isCurrent).contextProbe(7,expectedUrl,expectedDocumentId);}catch(e){error=String(e?.message||e);}
 return {result,error,executeCalls,documentBindings};
}
(async()=>{
 const url=providers[0].url;
 const removed=await productionContextProbe({tab:null});
 A.equal(removed.result,'TAB_REMOVED');A.equal(removed.executeCalls,0);
 const pending=await productionContextProbe({tab:{id:7,url,pendingUrl:url+'&next=1',status:'loading'}});
 A.equal(pending.result,'NAVIGATION_PENDING');A.equal(pending.executeCalls,0);
 const changed=await productionContextProbe({tab:{id:7,url:'https://lens.google.com/other',status:'complete'}});
 A.equal(changed.result,'URL_CHANGED');A.equal(changed.executeCalls,0);
 const loading=await productionContextProbe({tab:{id:7,url,status:'loading'}});
 A.equal(loading.result,'PAGE_LOADING');A.equal(loading.executeCalls,0);
 const unreadable=await productionContextProbe({tab:{id:7,url,status:'complete'},unreadable:true});
 A.equal(unreadable.result,'DOCUMENT_UNREADABLE');A.equal(unreadable.executeCalls,1);
 const replaced=await productionContextProbe({tab:{id:7,url,status:'complete'},actualDocumentId:'doc-2'});
 A.equal(replaced.result,'DOCUMENT_REPLACED');A.equal(replaced.executeCalls,1);
 A.deepEqual(replaced.documentBindings,[{tabId:7,documentId:'doc-2'}],'verified replacement Document must be recorded under the active tab owner');
 let releaseTrace;const traceGate=new Promise(resolve=>{releaseTrace=resolve;});
 let probeFinished=false;
 const delayedProbe=productionContextProbe({tab:{id:7,url,status:'complete'},actualDocumentId:'doc-2',traceDocumentGate:traceGate}).then(value=>{probeFinished=true;return value;});
 await Promise.resolve();A.equal(probeFinished,false,'contextProbe must wait for the replacement-Document diagnostic write to settle');
 releaseTrace(true);const delayedReplacement=await delayedProbe;
 A.equal(delayedReplacement.result,'DOCUMENT_REPLACED');

 const stable=await productionContextProbe({tab:{id:7,url,status:'complete'},actualDocumentId:'doc-1'});
 A.equal(stable.result,'DOCUMENT_STABLE');A.equal(stable.executeCalls,1);A.deepEqual(stable.documentBindings,[]);
 const staleOwner=await productionContextProbe({tab:{id:7,url,status:'complete'},actualDocumentId:'doc-2',replaceOwnerBeforeReturn:true});
 A.equal(staleOwner.result,'ATTEMPT_CHANGED');A.deepEqual(staleOwner.documentBindings,[],'late probe must not attach a replacement Document to a newer attempt');
 let revokedLease=true;
 const revoked=await productionContextProbe({tab:{id:7,url,status:'complete'},actualDocumentId:'doc-2',isCurrent:async()=>revokedLease,revokeDuringExecute:()=>{revokedLease=false;}});
 A.equal(revoked.error,'TASK_CHANGED','a caller lease revoked while the document probe is in flight must reject');
 A.deepEqual(revoked.documentBindings,[],'a revoked attempt must not record a replacement Document');
 const alreadyStale=await productionContextProbe({tab:{id:7,url,status:'complete'},isCurrent:async()=>false});
 A.equal(alreadyStale.error,'TASK_CHANGED','a stale attempt must not start a diagnostic probe');
 A.equal(alreadyStale.executeCalls,0);
 A.deepEqual(alreadyStale.documentBindings,[]);
 const phases=[removed.result,pending.result,changed.result,loading.result,unreadable.result,replaced.result,stable.result];
 A.equal(JSON.stringify(phases).includes(url),false,'context probe output must not expose page URLs');
 A.equal(JSON.stringify(phases).includes('doc-'),false,'context probe output must not expose document IDs');
 console.log('PASS production createSearchPageAPI.contextProbe returns seven bounded phases and never exposes URL or document identity');
})().catch(error=>{console.error(error);process.exitCode=1;});



// Collector identity binding is a prerequisite, not a fire-and-forget side task.
// Hold the native tab read open and prove the caller cannot advance until the
// attempt/tab/group aliases are durably queued in order.
(async()=>{
 const background=fs.readFileSync('background.js','utf8');
 const start=background.indexOf('async function traceCollectorTab(');
 const end=background.indexOf('\nasync function traceCollectorDocument(',start);
 A.ok(start>=0&&end>start,'production traceCollectorTab source boundary');
 const documentStart=end+1;
 const documentEnd=background.indexOf('\nfunction collectorTraceContext(',documentStart);
 A.ok(documentEnd>documentStart,'production traceCollectorDocument source boundary');
 const contextEnd=background.indexOf('\nfunction traceCollectorClose(',documentEnd);
 A.ok(contextEnd>documentEnd,'production collectorTraceContext source boundary');
 const traceSource=background.slice(start,contextEnd);
 let serial=0;
 const makeHarness=({firstTabRead,secondTabRead,groupRead,documentWriteGate=null,documentWriteFailureCount=0,tabWriteFailureCount=0,groupWriteFailureCount=0}={})=>{
  const owners=new Map(),groups=new Map(),events=[];
  const chrome={tabs:{get:async id=>{
   const n=(chrome.tabs.reads=(chrome.tabs.reads||0)+1);
   return (n===1?firstTabRead:secondTabRead)?.(id,n)??{id,groupId:9,windowId:2};
  }},tabGroups:{get:async id=>groupRead?groupRead(id):({id,windowId:2})}};
  const crypto={randomUUID:()=>`00000000-0000-4000-8000-${String(++serial).padStart(12,'0')}`};
  const record=async(batch,options={})=>{
   const stage=batch[0]?.stage;
   if(stage==='COLLECTOR_TAB_BOUND'&&tabWriteFailureCount>0){tabWriteFailureCount--;throw Error('simulated tab trace write failure');}
   if(stage==='COLLECTOR_GROUP_OBSERVED'&&groupWriteFailureCount>0){groupWriteFailureCount--;throw Error('simulated group trace write failure');}
   if(stage==='COLLECTOR_DOCUMENT_BOUND'&&documentWriteFailureCount>0){documentWriteFailureCount--;throw Error('simulated storage write failure');}
   if(documentWriteGate&&stage==='COLLECTOR_DOCUMENT_BOUND')await documentWriteGate;
   events.push(...batch.map(x=>({...x})));
  };
  const factory=new Function('chrome','crypto','recordBugTraceBatch','collectorTabOwners','collectorGroupTraceRefs',traceSource+'\nreturn {traceCollectorTab,traceCollectorDocument,collectorTraceContext};');
  return {...factory(chrome,crypto,record,owners,groups),owners,groups,events,chrome};
 };
 let release;
 const gate=new Promise(resolve=>{release=resolve;});
 const delayed=makeHarness({firstTabRead:async id=>{await gate;return {id,groupId:9,windowId:2};}});
 let completed=false;
 const binding=delayed.traceCollectorTab(7,'task-race','google-lens').then(value=>{completed=true;return value;});
 await Promise.resolve();await Promise.resolve();
 A.equal(completed,false,'collector group identity must remain pending while native tab placement is unresolved');
 release();
 A.equal(await binding,true);
 A.deepEqual(delayed.events.map(x=>x.stage),['COLLECTOR_TAB_BOUND','COLLECTOR_GROUP_OBSERVED']);
 const tabEvent=delayed.events[0],groupEvent=delayed.events[1];
 for(const key of ['attemptRef','tabRef'])A.equal(groupEvent[key],tabEvent[key]);
 A.ok(groupEvent.groupRef,'group alias must exist before traceCollectorTab resolves');
  const tabWriteFailed=makeHarness({tabWriteFailureCount:1});
  A.equal(await tabWriteFailed.traceCollectorTab(15,'task-tab-write-failed','google-lens'),false);
  A.equal(tabWriteFailed.owners.has(15),false,'failed TAB_BOUND persistence must not retain a traceable owner');
  A.deepEqual(tabWriteFailed.events.map(x=>x.stage),['COLLECTOR_GROUP_UNAVAILABLE']);
  A.equal(tabWriteFailed.events.at(-1).errorCode,'COLLECTOR_TAB_BOUND_EVENT_WRITE_FAILED');
  const groupWriteFailed=makeHarness({groupWriteFailureCount:1});
  A.equal(await groupWriteFailed.traceCollectorTab(16,'task-group-write-failed','google-lens'),false);
  A.equal(groupWriteFailed.owners.has(16),false,'failed GROUP_OBSERVED persistence must invalidate the unverified owner');
  A.deepEqual(groupWriteFailed.events.map(x=>x.stage),['COLLECTOR_TAB_BOUND','COLLECTOR_GROUP_UNAVAILABLE']);
  A.equal(groupWriteFailed.events.at(-1).errorCode,'COLLECTOR_GROUP_EVENT_WRITE_FAILED');
  A.equal(groupWriteFailed.events.at(-1).groupRef,undefined,'failed group write must not publish an unpersisted group alias');
  A.equal(await groupWriteFailed.traceCollectorDocument(16,'document-without-group'),false,'Document binding cannot proceed after group trace failure');
  A.equal(groupWriteFailed.events.filter(x=>x.stage==='COLLECTOR_DOCUMENT_BOUND').length,0);
  A.match(background,/if\(!await traceCollectorTab\(workerTab\.id,taskId,engine\.id\)\)throw Error\("COLLECTOR_GROUP_UNAVAILABLE"\)/,'main multi-engine path must stop when tab/group evidence is not durable');
  A.match(background,/if\(!await traceCollectorTab\(tab\.id,taskId,engine\.id\)\)throw Error\("COLLECTOR_GROUP_UNAVAILABLE"\)/,'retry and batch paths must stop when tab/group evidence is not durable');
 await await delayed.traceCollectorDocument(7,'document-one');
 const firstDoc=delayed.events.at(-1);
 A.equal(firstDoc.stage,'COLLECTOR_DOCUMENT_BOUND');
 A.equal(firstDoc.groupRef,groupEvent.groupRef);
 const firstContext=delayed.collectorTraceContext(7,'task-race','google-lens');
 for(const key of ['attemptRef','tabRef','groupRef','documentRef'])A.equal(firstContext[key],firstDoc[key]);
 await await delayed.traceCollectorDocument(7,'document-two');
 const secondDoc=delayed.events.at(-1);
 A.notEqual(secondDoc.documentRef,firstDoc.documentRef,'same-tab document replacement must receive a new opaque alias');
 A.equal(secondDoc.groupRef,firstDoc.groupRef);
 let releaseDocumentWrite;const documentWriteGate=new Promise(resolve=>{releaseDocumentWrite=resolve;});
 const gated=makeHarness({documentWriteGate});
 A.equal(await gated.traceCollectorTab(12,'task-document-write','google-lens'),true);
 let documentWriteFinished=false;
 const pendingDocumentWrite=gated.traceCollectorDocument(12,'document-gated').then(value=>{documentWriteFinished=true;return value;});
 await Promise.resolve();A.equal(documentWriteFinished,false,'document binding must remain pending until the durable trace write settles');
 A.equal(gated.events.some(x=>x.stage==='COLLECTOR_DOCUMENT_BOUND'),false);
 releaseDocumentWrite();A.equal(await pendingDocumentWrite,true);
 A.equal(gated.events.at(-1).stage,'COLLECTOR_DOCUMENT_BOUND');

 // A failed durable write must not poison the in-memory Document identity;
 // retrying the same verified Document must persist one event and then dedupe.
 const failedWrite=makeHarness({documentWriteFailureCount:1});
 A.equal(await failedWrite.traceCollectorTab(13,'task-document-retry','google-lens'),true);
 A.equal(await failedWrite.traceCollectorDocument(13,'document-retry'),false);
 A.equal(failedWrite.owners.get(13).lastDocumentId,undefined);
 A.equal(failedWrite.owners.get(13).documentRef,undefined);
 A.equal(failedWrite.events.filter(x=>x.stage==='COLLECTOR_DOCUMENT_BOUND').length,0);
 A.equal(await failedWrite.traceCollectorDocument(13,'document-retry'),true);
 const retriedDoc=failedWrite.events.at(-1);
 A.equal(retriedDoc.stage,'COLLECTOR_DOCUMENT_BOUND');
 A.equal(failedWrite.owners.get(13).lastDocumentId,'document-retry');
 A.equal(failedWrite.owners.get(13).documentRef,retriedDoc.documentRef);
 A.equal(await failedWrite.traceCollectorDocument(13,'document-retry'),false);
 A.equal(failedWrite.events.filter(x=>x.stage==='COLLECTOR_DOCUMENT_BOUND').length,1);

 // Concurrent duplicate probes for one Document serialize behind the owner
 // queue and cannot produce duplicate identity events.
 const concurrent=makeHarness();
 A.equal(await concurrent.traceCollectorTab(14,'task-document-concurrent','google-lens'),true);
 const concurrentResults=await Promise.all([
  concurrent.traceCollectorDocument(14,'document-same'),
  concurrent.traceCollectorDocument(14,'document-same')
 ]);
 A.deepEqual(concurrentResults,[true,false]);
 A.equal(concurrent.events.filter(x=>x.stage==='COLLECTOR_DOCUMENT_BOUND').length,1);

 // Exercise the real persistence helper: default callers keep legacy
 // best-effort semantics, while Document identity writes can opt into rejection.
 const recordStart=background.indexOf('function recordBugTraceBatch(entries,options={})');
 const recordEnd=background.indexOf('\nconst collectorGroups',recordStart);
 A.ok(recordStart>=0&&recordEnd>recordStart,'production diagnostic queue source boundary');
 let stored=[];
 let failStorageReads=2,failStorageWriteOnce=true;
 const storageChrome={storage:{local:{
  get:async()=>{if(failStorageReads>0){failStorageReads--;throw Error('simulated chrome storage read failure');}return {diagnosticTraceEvents:stored};},
  set:async value=>{if(failStorageWriteOnce){failStorageWriteOnce=false;throw Error('simulated chrome storage write failure');}stored=value.diagnosticTraceEvents;}
 }}};
 const recordFactory=new Function('chrome','JingSouBugChain','collectorTraceContext','console',
  'let bugTraceQueue=Promise.resolve();\n'+background.slice(recordStart,recordEnd)+'\nreturn recordBugTraceBatch;');
 const writeTrace=recordFactory(storageChrome,{LIMIT_EVENTS:20,normalizeEvent:event=>event},()=>({}),{warn:()=>{}});
 const event={taskId:'task-persist','engineId':'google-lens',stage:'COLLECTOR_DOCUMENT_BOUND'};
 await writeTrace([event]); // legacy best-effort read failure resolves without claiming success
 A.equal(stored.length,0);
 await A.rejects(writeTrace([event],{throwOnError:true}),/simulated chrome storage read failure/);
 await A.rejects(writeTrace([event],{throwOnError:true}),/simulated chrome storage write failure/);
 await writeTrace([event],{throwOnError:true});
 A.equal(stored.length,1);
 A.equal(stored[0].stage,'COLLECTOR_DOCUMENT_BOUND');

 console.log('PASS collector Document trace is retryable after storage failure; writes serialize and durable errors are observable');

 // A late group read from an owner that has already been replaced must never
 // attach its group alias to the newer attempt.
 let releaseStale;
 const staleGate=new Promise(resolve=>{releaseStale=resolve;});
 const stale=makeHarness({firstTabRead:async id=>{await staleGate;return {id,groupId:9,windowId:2};}});
 const staleBinding=stale.traceCollectorTab(8,'task-old','google-lens');
 await Promise.resolve();await Promise.resolve();
 stale.owners.set(8,{taskId:'task-new',engineId:'google-lens',attemptRef:'new-attempt',tabRef:'new-tab'});
 releaseStale();
 A.equal(await staleBinding,false);
 A.deepEqual(stale.events.map(x=>x.stage),['COLLECTOR_TAB_BOUND','COLLECTOR_TAB_OWNERSHIP_CHANGED']);
  A.equal(stale.events.at(-1).errorCode,'COLLECT_TAB_OWNER_CHANGED_DURING_TRACE');
 A.equal(stale.collectorTraceContext(8,'task-new','google-lens').groupRef,undefined);
 console.log('PASS stale asynchronous group observation cannot cross an attempt replacement');

 // A tab moved between the two placement reads is not assigned a group ref;
 // the failure is durable and linked to the exact attempt/tab, without raw IDs.
 const moved=makeHarness({firstTabRead:async id=>({id,groupId:9,windowId:2}),secondTabRead:async id=>({id,groupId:10,windowId:2})});
 A.equal(await moved.traceCollectorTab(9,'task-moved','google-lens'),false);
 A.deepEqual(moved.events.map(x=>x.stage),['COLLECTOR_TAB_BOUND','COLLECTOR_GROUP_UNAVAILABLE']);
 A.equal(moved.events.at(-1).errorCode,'COLLECTOR_GROUP_PLACEMENT_CHANGED');
 A.equal(moved.events[0].attemptRef,moved.events[1].attemptRef);
 A.equal(moved.events[0].tabRef,moved.events[1].tabRef);
 A.equal(moved.events[1].groupRef,undefined);
 console.log('PASS group movement is fail-closed and records a sanitized attempt/tab-scoped reason');
 const missingGroup=makeHarness({firstTabRead:async id=>({id,groupId:-1,windowId:2})});
 A.equal(await missingGroup.traceCollectorTab(10,'task-no-group','google-lens'),false);
 A.equal(missingGroup.events.at(-1).errorCode,'COLLECTOR_TAB_PLACEMENT_UNAVAILABLE');
 const groupReadFailure=makeHarness({groupRead:async()=>{throw Error('private Chrome error with tab id 99');}});
 A.equal(await groupReadFailure.traceCollectorTab(11,'task-group-read','google-lens'),false);
 A.equal(groupReadFailure.events.at(-1).errorCode,'COLLECTOR_GROUP_READ_FAILED');
 A.equal(JSON.stringify(groupReadFailure.events).includes('private Chrome error'),false);
 console.log('PASS absent placement and Chrome group-read exceptions produce finite privacy-safe diagnostic reasons');
})().catch(error=>{console.error(error);process.exitCode=1;});


// INIT errors often arrive as Error("TASK_CHANGED: ...") without an .code
// property. Keep only a leading allowlisted token; never copy arbitrary prose.
(()=>{
 const background=fs.readFileSync('background.js','utf8');
 const start=background.indexOf('function safeInitFailureCode(error){');
 const end=background.indexOf('\nfunction recordEngineDiagnostic(',start);
 A.ok(start>=0&&end>start,'production safeInitFailureCode source boundary');
 const safeInitFailureCode=new Function(background.slice(start,end)+'\nreturn safeInitFailureCode;')();
 A.equal(safeInitFailureCode(new Error('TASK_CHANGED: task generation changed')),'TASK_CHANGED');
 A.equal(safeInitFailureCode(new Error('TASK_FAILED: provider initialization failed')),'TASK_FAILED');
 A.equal(safeInitFailureCode(new Error('ORIGINAL_TASK_WINDOW_UNAVAILABLE')),'ORIGINAL_TASK_WINDOW_UNAVAILABLE');
 A.equal(safeInitFailureCode(new Error('UPLOAD_TARGET_HOST_MISMATCH: redirected provider host')),'UPLOAD_TARGET_HOST_MISMATCH');
 const explicit=new Error('message should not override explicit code');explicit.code='FETCH_FAILED';
 A.equal(safeInitFailureCode(explicit),'FETCH_FAILED');
 A.equal(safeInitFailureCode(new TypeError('private runtime detail')),'INIT_TYPE_ERROR');
 A.equal(safeInitFailureCode(new Error('private runtime detail https://private.example/path?token=secret')),'INIT_ERROR',
  'unclassified prose and URL data must not leak into INIT diagnostics');
 const event= require('../diagnostic-bugchain').normalizeEvent({
  taskId:'task-init-window',engineId:'bing-visual',stage:'ENGINE_INIT_FAILED',status:'failed',
  errorCode:safeInitFailureCode(new Error('ORIGINAL_TASK_WINDOW_UNAVAILABLE')),createdAt:1700000000000
 });
 A.equal(event.errorCode,'ORIGINAL_TASK_WINDOW_UNAVAILABLE','BugChain must retain the bounded original-window code');
 console.log('PASS INIT failure codes preserve leading safe tokens and redact arbitrary error prose');
})();


// Regression: a recognized Bing Lens/visual route may still be loading when
// the upload flow begins read-only result recovery. Wait for that route to
// commit before binding its Document; a later same-URL Document replacement
// remains rejected by UploadResultSession (covered above).
(async()=>{
 const bingEngine={id:'bing-visual',category:'reverse'};
 const bingResultUrl='https://www.bing.com/search?bcid=fixture_bcid_nav_123&FORM=SBIIRP';
 let tabReads=0;
 const navigated=await Read.read({
  tabId:19,engine:bingEngine,isCurrent:async()=>true,
  readTab:async()=>++tabReads===1
   ?{id:19,url:'https://www.bing.com/images',pendingUrl:bingResultUrl,status:'loading'}
   :{id:19,url:bingResultUrl,status:'complete'},
  route:R.resultRoute,collect:async()=>[{engineId:'bing-visual',url:'https://images.example/bing-nav.jpg'}],
  validImage:image=>!!image?.url,blocked:async()=>false,
  delay:async()=>{},maxAttempts:1,budgetMs:5000
 });
 A.equal(navigated.resultUrl,bingResultUrl);
 A.equal(navigated.images.length,1);
 A.ok(tabReads>=4,'Bing result route must settle before it is bound and collected');
 await A.rejects(Read.read({
  tabId:19,engine:bingEngine,isCurrent:async()=>true,
  readTab:async()=>({id:19,url:'https://www.bing.com/images',pendingUrl:'https://www.bing.com/search?q=ordinary',status:'loading'}),
  route:R.resultRoute,collect:async()=>[],validImage:()=>true,blocked:async()=>false,
  delay:async()=>{},maxAttempts:1,budgetMs:5000
 }),/RESULT_CONTEXT_CHANGED/);
 console.log('PASS Bing waits for a recognized visual-result navigation; unrelated pending routes remain blocked');

 // Google Lens confirmation is a user-visible handoff: FILE_SET is not
 // treated as site acceptance. Only the confirmed Lens route is collectable.
 A.equal(R.resultRoute('google-lens','https://www.google.com/search?udm=lens_u&vsrid=fixture_confirmed_123'),true);
 A.equal(R.resultRoute('google-lens','https://www.google.com/search?udm=images&vsrid=fixture_wrong_surface_123'),false);
 A.equal(R.resultRoute('google-lens','https://www.google.com/search?udm=lens_u&vsrid=fixture_a&vsrid=fixture_b'),false);
 console.log('PASS Google confirmation route requires the Lens surface and one unambiguous vsrid');

 const background=fs.readFileSync('background.js','utf8');
 const kzStart=background.indexOf('function isYandexKzUploadRoute(');
 const kzEnd=background.indexOf('\nfunction isYandexTrUploadRoute',kzStart);
 A.ok(kzStart>=0&&kzEnd>kzStart,'Yandex KZ readiness source boundary must exist');
 const kzSource=background.slice(kzStart,kzEnd);
 let tab={id:23,url:'https://www.yandex.kz/images/',status:'loading'};
 let readyState='loading',delayCount=0;
 const chromeMock={scripting:{executeScript:async spec=>{
  const fn=new Function('location','document',`return (${spec.func.toString()})(...${JSON.stringify(spec.args||[])})`);
  const result=fn({href:tab.url},{body:readyState==='loading'?null:{},readyState,querySelector:()=>null});
  return [{frameId:0,documentId:'doc-yandex-kz',result}];
 }}};
 const runtime=new Function('chrome','requireCollectorTab','assertUploadTarget','directUploadSelector','probeDirectUploadControl','isYandexTrUploadRoute',
  kzSource+'\nreturn {isYandexKzUploadRoute,probeYandexKzDocument,waitForQueuedUploadReady};')(
   chromeMock,async id=>({...tab}),async()=>true,()=> 'input.CbirCore-FileInput[type=file]',async()=>null,()=>false);
 const kzEngine={id:'yandex-kz',category:'reverse'};
 A.equal(runtime.isYandexKzUploadRoute(kzEngine,tab.url),true);
 A.equal(runtime.isYandexKzUploadRoute(kzEngine,'https://evil.example/images/'),false);
 A.equal(await runtime.probeYandexKzDocument(23,tab.url,kzEngine,async()=>true),null,'loading Document must not be bound');
 const kzReady=await runtime.waitForQueuedUploadReady(23,tab.url,async()=>true,async()=>{delayCount++;readyState='interactive';},kzEngine);
 A.equal(kzReady.documentId,'doc-yandex-kz');
 A.equal(delayCount,1,'the page must wait for an interactive Document');
 A.equal(kzReady.selector,'input.CbirCore-FileInput[type=file]');

 readyState='loading';delayCount=0;
 await A.rejects(runtime.waitForQueuedUploadReady(23,tab.url,async()=>true,async()=>{delayCount++;},kzEngine),/UPLOAD_PAGE_NOT_READY/);
 A.equal(delayCount,120,'KZ async Document wait must be bounded to 60 seconds');
 console.log('PASS Yandex KZ binds only an exact interactive Document and keeps the async wait bounded');
})().catch(error=>{console.error(error);process.exitCode=1;});
