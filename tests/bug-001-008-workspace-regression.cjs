'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {webcrypto}=require('node:crypto');
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const parseFiles=[
 'background.js','gallery.js','popup.js','tasks.js','resource/hub.js','resource/learner.js',
 'visual-v4/ui.js','visual-v4/live-ui.js','visual-v4/live-api.js','visual-v4/api-review.js',
 'visual-v4/image-candidate-handoff.js','embedded-workspace.js'
];
for(const file of parseFiles)new vm.Script(read(file),{filename:file});

function fakeStorage(seed={}){
 const data={...seed};
 return {data,get:async key=>typeof key==='string'?{[key]:data[key]}:Object.fromEntries((Array.isArray(key)?key:Object.keys(key||{})).map(k=>[k,data[k]])),set:async value=>Object.assign(data,value)};
}
const locks={request:async(_name,fn)=>fn()};
const H=require('../visual-v4/image-candidate-handoff.js');
const R=require('../visual-v4/api-review.js');
(async()=>{
 // BUG-003/008: learner entry, independent page and one-time image handoff.
 const popup=read('popup.html'),embed=read('embedded-workspace.js'),learner=read('resource/learner.html'),learnerJs=read('resource/learner.js');
 assert.match(popup,/resourceLearnerFrame/);
 assert.match(popup,/resource\/learner\.html\?embed=learner/);
 assert.match(embed,/learner/);
 assert.match(learner,/openLearnerStandalone/);
 assert.match(learner,/handoffMarkedImage/);
 assert.match(learnerJs,/JingSouImageCandidateHandoff\.make/);
 const now=Date.now();
 const pending=H.make({sourcePage:'https://example.com/search?q=private-term',sourceTabId:42,sourceDocumentId:'doc-42',imageUrl:'https://cdn.example.com/ref.jpg',width:1200,height:800},now);
 assert.equal(pending.sourcePage,'https://example.com/search');
 assert.equal(pending.status,'pending-handoff');
 assert.equal(H.validPending(pending,now+1),true);
 assert.throws(()=>H.make({sourcePage:'https://example.com/search',sourceTabId:42,sourceDocumentId:'doc-42',imageUrl:'https://cdn.example.com/ref.jpg?token=secret',width:1200,height:800},now),/图片地址/);
 const session=fakeStorage(),local=fakeStorage();
 await H.put(session,locks,pending);
 assert.equal((await H.receive(session,pending.token,now+10)).candidateId,pending.candidateId);
 await assert.rejects(H.receive(session,pending.token,pending.expiresAt+1),/过期/);
 const saved=await H.accept(session,local,locks,pending.token,now+20);
 assert.equal(saved.status,'received-unverified');
 assert.equal(saved.verification,'UNVERIFIED');
 assert.equal(saved.originalVerified,false);
 assert.equal((await H.list(local)).length,1);
 assert.equal(H.exportRecord(saved).productionImport,false);
 assert.equal(Object.hasOwn(saved,'token'),false);
 await assert.rejects(H.receive(session,pending.token,now+30),/不存在/);

 const galleryImage={engineId:'pinterest',resultId:'pinterest:0',url:'https://cdn.example.com/preview.jpg',
  sourcePage:'https://example.com/detail',width:320,height:240};
 const provenance=H.gallerySelection('task-1',now,galleryImage);
 const snapshot={taskId:'task-1',createdAt:now,images:[galleryImage]};
 assert.equal(H.matchesGallerySelection(provenance,snapshot),true);
 assert.equal(H.matchesGallerySelection(provenance,{...snapshot,createdAt:now+1}),false);
 assert.equal(H.matchesGallerySelection(provenance,{...snapshot,images:[{...galleryImage,engineId:'other'}]}),false);
 await assert.rejects(H.storeGallerySelection(session,locks,provenance,()=>false),/变化/);
 const selectionToken=await H.storeGallerySelection(session,locks,provenance,()=>true);
 assert.deepEqual(await H.readGallerySelection(session,selectionToken),provenance);
 const candidate={sourcePage:provenance.sourceUrl,sourceTabId:43,sourceDocumentId:'doc-43',
  imageUrl:'https://cdn.example.com/large.jpg',width:1200,height:800,provenance};
 assert.throws(()=>H.make({...candidate,sourcePage:'https://other.example.com/detail'}),/不一致/);
 const linked=H.make(candidate);
 await H.put(session,locks,linked);
 const receipt=await H.accept(session,local,locks,linked.token);
 assert.equal(receipt.candidateId,linked.candidateId);
 assert.deepEqual(receipt.provenance,provenance);
 assert.deepEqual(H.exportRecord(receipt).candidate.provenance,provenance);

 // BUG-008: independent authorization review cannot be approved without every evidence gate.
 const draft=R.emptyReview('adobe',now);
 assert.throws(()=>R.validateReview({...draft,decision:'approved'}),/EVIDENCE_INCOMPLETE/);
 const approved={...draft,decision:'approved',reviewer:'QA reviewer',
  termsUrl:'https://provider.example/terms',privacyUrl:'https://provider.example/privacy',
  retention:'已从官方政策页核实并记录期限',licenseDownload:'已区分缩略图、许可与下载权限',
  pricingQuota:'已核实账号配额与计费方式',rateLimit:'已核实请求速率与并发限制',
  automationPolicy:'已核实自动化和第三方集成许可',
  evidenceUrls:['https://provider.example/terms','https://provider.example/privacy'],
  checks:Object.fromEntries(R.checkKeys.map(k=>[k,true]))};
 assert.equal(R.validateReview(approved).decision,'approved');
 assert.throws(()=>R.validateReview({...approved,notes:'Bearer abcdefghijklmnop'}),/INVALID/);
 const reviewStore=fakeStorage(),auditStore=fakeStorage();
 const savedReview=await R.saveReview(reviewStore,locks,{...draft,termsUrl:'https://provider.example/terms',privacyUrl:'https://provider.example/privacy',evidenceUrls:['https://provider.example/terms','https://provider.example/privacy']},now+50);
 assert.equal(savedReview.revision,1);
 assert.equal((await R.listReviews(reviewStore)).length,1);
 const event={eventId:crypto.randomUUID(),taskId:crypto.randomUUID(),provider:R.providers.adobe.id,at:now+60,sequence:1,
  stage:'RESPONSE_RECEIVED',method:'POST',origin:R.providers.adobe.origin,path:'/Rest/Media/1/Search/Files',
  httpStatus:200,contentType:'application/json',responseBytes:512,resultCount:null,errorCode:null,admission:'acquired'};
 await R.appendAudit(auditStore,locks,event);
 assert.equal((await R.listAudit(auditStore)).length,1);
 assert.equal(R.kindForId(event.provider),'adobe');
 assert.throws(()=>R.auditEvent({...event,origin:R.providers.vision.origin}),/INVALID/);
 assert.throws(()=>R.auditEvent({...event,credential:'do-not-store'}),/INVALID/);
 assert.throws(()=>R.auditEvent({...event,path:'/Rest/Media/1/Search/Files?api_key=secret'}),/INVALID/);
 assert.equal(R.exportBundle(await R.listReviews(reviewStore),await R.listAudit(auditStore)).productionApproval,false);

 // BUG-001/002/004/005: the actual shipped pages contain the new workspaces and controls.
 const hub=read('resource/hub.html'),hubCss=read('resource/hub.css');
 const lab=read('visual-v4/index.html'),labUi=read('visual-v4/ui.js'),labCss=read('research/v4-visual-lab/lab.css');
 const popupJs=read('popup.js'),popupCss=read('popup.css'),tasksHtml=read('tasks.html'),tasksJs=read('tasks.js'),tasksCss=read('tasks.css');
 assert.match(hub,/resource-workspace-nav/);assert.match(hub,/resource-workspace/);assert.match(hub,/historyArchivePanel/);
 assert.match(hubCss,/resource-bookmarks/);assert.match(hubCss,/resource-content #resources/);
 assert.match(lab,/catalogKind/);assert.match(lab,/catalogEvidence/);assert.match(lab,/catalogOnlyPending/);
 assert.match(lab,/学习器图片候选交接/);assert.match(lab,/live\.html\?embed=api/);
 assert.match(labUi,/catalogKind/);assert.match(labUi,/collectionVerified/);assert.match(labUi,/openManualCandidate/);
 assert.match(labCss,/candidate-grid/);assert.match(labCss,/api-review-grid/);
 assert.match(popupJs,/historyFilteredRows/);assert.match(popupJs,/historyVisibleCount/);
 assert.match(popupCss,/height:calc\(100vh - 218px\)/);assert.match(popupCss,/history-filterbar/);
 assert.match(tasksHtml,/taskStatus/);assert.match(tasksHtml,/taskSort/);assert.match(tasksHtml,/refreshTasks/);
 assert.match(tasksJs,/task-progress/);assert.match(tasksJs,/taskVisibleCount/);assert.match(tasksJs,/resultCount/);
 assert.match(tasksCss,/summary-card/);assert.match(tasksCss,/task-progress/);

 const taskCardSource=tasksJs.slice(tasksJs.indexOf('function hasTaskIssue'),tasksJs.indexOf('async function cleanOldTasks'));
 function fakeElement(tag){
  return {tag,children:[],style:{},textContent:'',append(...children){this.children.push(...children);},
   setAttribute(){},addEventListener(){},get childElementCount(){return this.children.length;}};
 }
 const renderTask=vm.runInNewContext(taskCardSource+'\nrenderTask',{
  document:{createElement:fakeElement},text:value=>({...fakeElement('span'),textContent:value}),statusText:value=>value
 });
 const taskCard=renderTask({status:'done',total:1,results:[{status:'done',images:[],
  engineStatuses:{a:{name:'引擎 A',status:'failed',diagnosis:'TIMEOUT'}}}]});
 const issue=taskCard.children.find(element=>element.className==='task-issues');
 assert.match(issue.children[1].textContent,/引擎 A · TIMEOUT/);
 assert.ok(taskCard.children.some(element=>element.children.some(child=>child.textContent==='需核对 1 项')));

 // History deletion must share the worker queue with new searches.
 const worker=read('background.js');
 let records=[{id:'old'}],beginWrite,releaseWrite;
 const writeStarted=new Promise(resolve=>{beginWrite=resolve;});
 const writeFence=new Promise(resolve=>{releaseWrite=resolve;});
 const historyStore={get:async()=>({searchHistory:structuredClone(records)}),set:async ({searchHistory})=>{
  if(searchHistory[0]?.id==='new'&&searchHistory.length===2){beginWrite();await writeFence;}
  records=structuredClone(searchHistory);
 }};
 const historySource=worker.slice(worker.indexOf('let searchHistoryQueue'),worker.indexOf('let diagnosticQueue'));
 const historyApi=vm.runInNewContext(historySource+'\n({saveSearchHistory,removeSearchHistory,updateBookmarkSearchHistory})',{chrome:{storage:{local:historyStore}},JingSouIdentity:require('../resource/identity.js'),URL});
 const saving=historyApi.saveSearchHistory('new',[],'test','keyword');
 await writeStarted;
 const deleting=historyApi.removeSearchHistory(['old']);
 releaseWrite();
 await saving;
 assert.equal(await deleting,1);
 assert.deepEqual(records.map(record=>record.id),['new']);
 const bookmarkTask='bookmark-task-000000000000000000000000',bookmarkId='bookmark-node-1',Identity=require('../resource/identity.js'),targetRunId=Identity.bookmarkTargetRunId(bookmarkTask,bookmarkId);
 const recorded=await historyApi.saveSearchHistory(bookmarkTask,[],'landscape','keyword',{bookmarkSearch:true,bookmarkTargets:[{id:bookmarkId,targetRunId,title:'Site A',url:'https://a.example.com/search',searchMode:'native'}]});
 assert.equal(recorded,true);let bookmarkRecord=records.find(record=>record.taskId===bookmarkTask);assert.equal(bookmarkRecord.searchTaskId,bookmarkTask);assert.equal(bookmarkRecord.bookmarkSearch,true);assert.equal(bookmarkRecord.bookmarkTargets[0].host,'a.example.com');assert.equal(JSON.stringify(bookmarkRecord).includes('https://'),false);
 const historyReceipt={id:bookmarkId,targetRunId,searchMode:'native',status:'completed',errorCode:''};
 assert.equal(await historyApi.updateBookmarkSearchHistory(bookmarkTask,'partial',[historyReceipt]),false,'all-success receipt must not accept false partial aggregate');
 const updated=await historyApi.updateBookmarkSearchHistory(bookmarkTask,'completed',[historyReceipt]);assert.equal(updated,true);bookmarkRecord=records.find(record=>record.taskId===bookmarkTask);assert.equal(bookmarkRecord.status,'completed');assert.equal(bookmarkRecord.count,1);assert.equal(bookmarkRecord.bookmarkTargets[0].status,'completed');


 // BUG-006: persisted engine counts and terminal-state summaries use actual committed cards.
 const bg=read('background.js'),gallery=read('gallery.js');
 assert.match(bg,/const mergedImages=\[\.\.\.merged\.values\(\)\]/);
 assert.match(bg,/const actualCount=mergedImages\.filter/);
 assert.match(gallery,/reconcileEngineStatuses/);
 assert.match(gallery,/isTerminalEngineStatus/);
 const reconcile=vm.runInNewContext(gallery.slice(gallery.indexOf('function reconcileEngineStatuses'),gallery.indexOf('function isTerminalEngineStatus'))+'\nreconcileEngineStatuses');
 const view=reconcile([{engineId:'a'},{engineId:'legacy'}],{a:{status:'searching',count:3,stagedCount:4},b:{status:'failed',count:0}});
 assert.equal(view.a.count,1);
 assert.equal(view.a.stagedCount,4);
 assert.equal(view.b.status,'failed');
 assert.equal(view.legacy.status,'saved-results');
 assert.equal(view.legacy.count,1);
 assert.doesNotMatch(gallery,/progress\.filter\(\(item\) => item\.status === "done" \|\| item\.status === "failed"\)/);

 // BUG-007: recover from a closed task group by rebuilding only document-verified task tabs.
 assert.match(bg,/ORIGINAL_TASK_GROUP_AMBIGUOUS/);
 assert.match(bg,/TASK_GROUP_REBUILD_FAILED/);
 assert.match(bg,/collectorGroups\.set\(taskId,groupId\)/);
 assert.match(bg,/if\(!original\|\|!Number\.isInteger\(original\.windowId\)\)/);
 assert.match(bg,/if\(groups\.size===0&&knownGroup\)[\s\S]*return \{groupId:null,windowId:Number\.isInteger\(windowId\)\?windowId:null\}/);
 assert.match(bg,/chrome\.tabs\.group\(\{tabIds:\[tab\.id\],groupId\}\)/);
 assert.match(bg,/groupId=await chrome\.tabs\.group\(\{tabIds:\[tab\.id\]\}\)/);\n assert.doesNotMatch(bg,/windowId:Number\.isInteger\(windowId\)\?windowId:knownGroup\.windowId/);
 assert.doesNotMatch(bg,/原搜索群组已关闭，未创建新群组/);

 // BUG-008: API calls carry request/response events into the independent ledger.
 const liveApi=read('visual-v4/live-api.js'),liveUi=read('visual-v4/live-ui.js'),liveHtml=read('visual-v4/live.html');
 assert.match(liveApi,/onAudit/);assert.match(liveApi,/RESPONSE_RECEIVED/);assert.match(liveApi,/RESPONSE_VALIDATED/);assert.match(liveApi,/RESULTS_PARSED/);
 assert.match(liveUi,/appendAudit/);assert.match(liveUi,/saveReview/);assert.match(liveUi,/NETWORK_SLOT_ACQUIRED/);
 assert.match(liveHtml,/apiReviewSection/);assert.match(liveHtml,/reviewDecision/);assert.match(liveHtml,/apiAuditRows/);
 console.log('BUG-001—008 workspace, learner handoff, task/status, group recovery and independent API evidence: PASS');
})().catch(error=>{console.error(error);process.exitCode=1;});
