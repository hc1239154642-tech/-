'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('background.js', 'utf8');
const Q=require('../gallery-quality.js');
const JingSouTaskRuntime=require('../multi-engine-task-runtime.js');
const JingSouIdentity=require('../resource/identity.js');
const section = (start, end) => source.slice(source.indexOf(start), source.indexOf(end, source.indexOf(start)));
const data = {};
const ledger = new Map();
let downloadCalls=[], downloadSearchResult = [], downloadSearchCalls=[], downloadSearchImpl=null, failLedgerPutCount = 0, downloadChangeListener = null, alarmListener=null, startupListener=null, cancelledDownloads = [], legacyMigrationDone=false;
const storage = {
  async get(keys) {
    if (typeof keys === 'string') keys = [keys];
    return Object.fromEntries(keys.map(key => [key, data[key]]));
  },
  async set(values) { Object.assign(data, values); },
  async remove(key) { delete data[key]; }
};
const context = vm.createContext({
  chrome: {storage: {local: storage}, downloads: {
    async download(options) { downloadCalls.push(options); return 3; }, async search({id}={}) { downloadSearchCalls.push(id);return downloadSearchImpl?downloadSearchImpl(id):downloadSearchResult.filter(item=>item.id===id); }, async cancel(id) { cancelledDownloads.push(id); }, onChanged: { addListener(fn) { downloadChangeListener=fn; } }
  }, alarms:{created:[],cleared:[],async create(name,options){this.created.push({name,options});},async clear(name){this.cleared.push(name);},onAlarm:{addListener(fn){alarmListener=fn;}}},runtime:{onStartup:{addListener(fn){startupListener=fn;}}}},
  JingSouF4: {ensureDefaultEnabled: async () => true, activateIfPermitted: async () => false},
  navigator: {locks: {}},
  JingSouGalleryQuality: {
    withGalleryStorage: (_locks, fn) => fn(),
    preserveGalleryEvidence: (next, old) => ({...old, ...next}),
    validOriginalByteEvidence:Q.validOriginalByteEvidence,
    verifiedOriginalMatches:Q.verifiedOriginalMatches
  },
  JingSouTaskRuntime,
  JingSouIdentity,
  JingSouSearchContinuation:require("../search-continuation"),
  JingSouDownloadLedger: {
    async withLock(fn) { return fn(); },
    async migrate(snapshot) { if(legacyMigrationDone)return 0;legacyMigrationDone=true;let imported=0;for(const row of Object.values(snapshot||{})){if(row&&Number.isInteger(row.id)&&!ledger.has(row.id)){ledger.set(row.id,row);imported++;}}return imported; }, async get(id) { return ledger.get(id); },
    async put(row) { if(failLedgerPutCount>0){failLedgerPutCount--;throw Error('SIMULATED_TRANSIENT_LEDGER_WRITE');} ledger.set(row.id, row); }, async list() { return [...ledger.values()]; }
  },
  ensureOffscreenDocument: async () => {},
  JingSouHDBackground:{ALARM:'hd-recovery'}, recoveryStartup:Promise.resolve(), cleanupExpiredBatchTasks:async()=>{}, refreshSearchClipboardRules:()=>{},
  console, URL, Date, Promise, Set, String, Number, Object, Math, Uint8Array,
  TextEncoder, setTimeout, clearTimeout, crypto:require('node:crypto').webcrypto
});
vm.runInContext(section('function galleryStorageKey(', 'if(chrome.tabs?.onUpdated)'), context);
// These pure generation guards are declared later in background.js. Production
// function declarations are hoisted across the full script; load their exact
// source here because this regression intentionally evaluates bounded sections.
vm.runInContext(section('function isGalleryRetryGeneration(', 'function galleryRetryGeneration('), context);
vm.runInContext(section('function galleryGenerationMatches(', 'async function retryGalleryEngineOnce('), context);
vm.runInContext(section('let downloadAuditQueue=', 'const DOWNLOAD_AUDIT_SEARCH_TIMEOUT_MS='), context);
vm.runInContext(section('const DOWNLOAD_AUDIT_SEARCH_TIMEOUT_MS=', 'function downloadFailureCategory('), context);
assert.match(section('async function reconcileDownloadAuditItem(', 'async function reconcilePendingDownloadAudits('),/searchDownloadAuditItem\(downloadId\)/,'Worker reconciliation must use the bounded browser query');
assert.match(section('chrome.downloads.onChanged.addListener(', '// Serialize admission per image identity'),/searchDownloadAuditItem\(delta\.id\)/,'download events must use the same bounded browser query');

const reconcilePassSource=section('async function reconcilePendingDownloadAuditsPass()', 'async function reconcilePendingDownloadAudits(){');
const reconcileOwnerSource=section('async function reconcilePendingDownloadAudits(){', 'async function persistQueuedDownloadAudit(');
assert.doesNotMatch(reconcilePassSource,/downloadAuditReconcilePromise|downloadAuditReconcileRequested/,
  'a bounded pass must not own or clear the outer single-flight promise');
assert.match(reconcileOwnerSource,/const running=\(async\(\)=>/,'the outer coordinator alone owns the reconciliation promise');
assert.match(reconcileOwnerSource,/if\(downloadAuditReconcilePromise===running\)downloadAuditReconcilePromise=null/,
  'an old finalizer must not clear a newer reconciliation owner');
assert.match(reconcileOwnerSource,/if\(downloadAuditReconcileRequested\)[\s\S]*scheduleDownloadAuditReconciliation/,
  'late coalesced requests must retain an alarm wake-up after the owner loop');

vm.runInContext(section('function downloadFailureCategory(', '// Serialize admission per image identity'), context);
const resultContextStart=source.indexOf('function imageVariants('),resultContextEnd=source.indexOf('function applyContinuationProvenance(',resultContextStart);
assert.ok(resultContextStart>=0&&resultContextEnd>resultContextStart,'Engine Run context/manifest helpers are available in download test');
vm.runInContext(source.slice(resultContextStart,resultContextEnd),context);
vm.runInContext(section('const activeDownloadKeys=', 'let fluxDownBatchActive'), context);
vm.runInContext(section('chrome.alarms.onAlarm.addListener', 'function hdGallerySender'), context);
vm.runInContext(section('chrome.runtime.onStartup.addListener', 'async function getSettings()'), context);
(async () => {
  data['galleryTask:a'] = {taskId:'b', images:['wrong']};
  data.extractedImages = {taskId:'a', images:['correct']};
  assert.equal((await context.readGalleryTask('a')).images[0], 'correct');
  await assert.rejects(context.writeGalleryTask({taskId:'a',createdAt:100,images:[]}), /GALLERY_TASK_ID_MISMATCH/);
  assert.equal(data['galleryTask:a'].taskId, 'b');
  await assert.rejects(context.writeGalleryTask({images:[]}), /GALLERY_TASK_ID_REQUIRED/);
  await assert.rejects(context.rollbackPendingGallery('a',null), /GALLERY_TASK_ID_MISMATCH/);
  assert.equal(data['galleryTask:a'].taskId, 'b');
  data['galleryTask:a'] = {taskId:'a'};
  data['galleryTask:previous'] = {taskId:'other'};
  await assert.rejects(context.rollbackPendingGallery('a',{taskId:'previous'}), /GALLERY_TASK_ID_MISMATCH/);
  assert.equal(data.extractedImages.taskId, 'a');
  assert.equal(data['galleryTask:a'].taskId, 'a');
  data.downloadAudit = {'9':{id:9,taskId:'legacy',resultId:'result',status:'completed'}};
  assert.equal(await context.reserveDownloadIdentity({taskId:'legacy',resultId:'result'}), null);
  ledger.delete(9);
  assert.ok(await context.reserveDownloadIdentity({taskId:'legacy',resultId:'result'}),'stale compatibility cache must not block a new attempt after one-time migration and IDB deletion');
  await vm.runInContext('activeDownloadKeys.clear()',context);
  ledger.clear();data.downloadAudit={};
  const generation=1700000000000;
  ledger.set(77,{id:77,taskId:'hash-corrupt',resultId:'same-result',taskCreatedAt:generation,status:'completed',identityHash:'f'.repeat(64)});
  assert.equal(await context.reserveDownloadIdentity({taskId:'hash-corrupt',resultId:'same-result',taskCreatedAt:generation}),null,
    'a stale or corrupt identity hash must not bypass same-generation task/result de-duplication');
  ledger.clear();data.downloadAudit={};
  ledger.set(78,{id:78,taskId:'hash-reused',resultId:'other-result',taskCreatedAt:generation,status:'completed',identityHash:'a'.repeat(64)});
  assert.ok(await context.reserveDownloadIdentity({taskId:'hash-reused',resultId:'new-result',taskCreatedAt:generation}),
    'a reused hash alone must not block a different task/result identity');
  await vm.runInContext('activeDownloadKeys.clear()',context);

  // Active and successfully completed attempts block duplicate admission;
  // browser-confirmed interrupted attempts remain retryable.
  for (const [index,status] of ['queued','downloading','completed'].entries()) {
    const id=80+index;
    ledger.clear();data.downloadAudit={};
    await vm.runInContext('activeDownloadKeys.clear()',context);
    ledger.set(id,{id,taskId:'status-block',resultId:'result',taskCreatedAt:1700000000000,status});
    assert.equal(await context.reserveDownloadIdentity({taskId:'status-block',resultId:'result',taskCreatedAt:1700000000000}),null,
      status+' attempts must block duplicate admission');
  }
  ledger.clear();data.downloadAudit={};
  await vm.runInContext('activeDownloadKeys.clear()',context);

  data.downloadAudit = {'7':{id:7,taskId:'retry',resultId:'result',status:'queued'}};
  ledger.set(7,{id:7,taskId:'retry',resultId:'result',status:'interrupted'});
  assert.ok(await context.reserveDownloadIdentity({taskId:'retry',resultId:'result'}));
  data.downloadAudit = {'3':{id:3,status:'queued',taskId:'old'}};
  ledger.set(3,{id:3,status:'completed',taskId:'new'});
  await context.updateDownloadAudit(3,{status:'downloading'});
  assert.equal(ledger.get(3).status,'completed');
  assert.equal(ledger.get(3).taskId,'new');
  // A compatibility snapshot may outlive an intentional IDB deletion.
  // Browser events must not re-import that stale row and resurrect it.
  data.downloadAudit={'10':{id:10,taskId:'deleted-task',resultId:'deleted-result',status:'completed'}};
  ledger.delete(10);
  await context.updateDownloadAudit(10,{status:'interrupted',errorCode:'NETWORK_FAILED'});
  assert.equal(ledger.has(10),false,'stale compatibility cache must not resurrect deleted IndexedDB attempts');

  // A delayed interrupted event must reconcile against the browser's current
  // DownloadItem state, not overwrite a later completion.
  ledger.set(5,{id:5,taskId:'race',status:'queued'});
  downloadSearchResult=[{id:5,state:'complete',bytesReceived:100,totalBytes:100,mime:'image/jpeg',exists:true}];
  assert.equal(typeof downloadChangeListener,'function');
  downloadChangeListener({id:5,state:{current:'interrupted'},error:{current:'SERVER_FAILED'}});
  await new Promise(resolve=>setTimeout(resolve,0));
  await vm.runInContext('downloadAuditQueue',context);
  assert.equal(ledger.get(5).status,'completed','event reconciliation must use the current browser state');
  assert.equal(ledger.get(5).bytesReceived,100);
  ledger.set(55,{id:55,status:'completed',taskId:'disk-probe',taskCreatedAt:100,resultId:'r55',sourceEngine:'google',bytesReceived:10,totalBytes:10,diskProbeId:'in-flight'});
  await context.updateDownloadAudit(55,{status:'completed',bytesReceived:10,totalBytes:10});
  assert.equal(ledger.get(55).diskProbeId,undefined,'new authoritative browser audit invalidates an older in-flight disk probe');
  assert.equal(ledger.get(5).fileExists,true,'browser DownloadsItem.exists must be persisted as disk evidence');

  // Two browser searches for the same ID can resolve out of order. The later
  // complete observation must win; the delayed older interrupted event may
  // leave a retry marker but cannot replace the durable terminal state.
  ledger.set(56,{id:56,taskId:'search-order',status:'queued'});
  let resolveOlderSearch,resolveNewerSearch,searchOrdinal=0;
  downloadSearchImpl=()=>new Promise(resolve=>{
    if(searchOrdinal++===0)resolveOlderSearch=resolve;else resolveNewerSearch=resolve;
  });
  downloadChangeListener({id:56,state:{current:'interrupted'},error:{current:'NETWORK_FAILED'}});
  downloadChangeListener({id:56,state:{current:'complete'}});
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(typeof resolveOlderSearch,'function');
  assert.equal(typeof resolveNewerSearch,'function');
  resolveNewerSearch([{id:56,state:'complete',bytesReceived:120,totalBytes:120,mime:'image/jpeg',exists:true}]);
  await new Promise(resolve=>setTimeout(resolve,0));
  await vm.runInContext('downloadAuditQueue',context);
  resolveOlderSearch([{id:56,state:'interrupted',error:'NETWORK_FAILED',bytesReceived:30,totalBytes:120}]);
  await new Promise(resolve=>setTimeout(resolve,0));
  await vm.runInContext('downloadAuditQueue',context);
  downloadSearchImpl=null;
  assert.equal(ledger.get(56).status,'completed','late older browser search must not downgrade a newer completed observation');
  assert.equal(ledger.get(56).bytesReceived,120,'late older browser search must not overwrite current file byte evidence');

  await context.updateDownloadAudit(5,{status:'interrupted',errorCode:'SERVER_FAILED'});
  assert.equal(ledger.get(5).status,'completed','a stale terminal event must not downgrade completed');
  ledger.set(6,{id:6,taskId:'retry',status:'interrupted',errorCode:'NETWORK_FAILED'});
  await context.updateDownloadAudit(6,{status:'completed',bytesReceived:50});
  assert.equal(ledger.get(6).status,'completed','a later confirmed completion may upgrade interrupted');

  // Stale events must not re-open reconciliation for already terminal rows.
  ledger.set(17,{id:17,taskId:'terminal-complete',status:'completed',reconciliationPending:false});
  await context.updateDownloadAudit(17,{status:'interrupted',reconciliationPending:true,errorCode:'SERVER_FAILED'});
  assert.equal(ledger.get(17).status,'completed');
  assert.equal(ledger.get(17).reconciliationPending,false,'a stale event cannot create an endless alarm for a completed row');
  ledger.set(18,{id:18,taskId:'terminal-canceled',status:'canceled',reconciliationPending:false});
  await context.updateDownloadAudit(18,{status:'downloading',reconciliationPending:true});
  assert.equal(ledger.get(18).status,'canceled');
  assert.equal(ledger.get(18).reconciliationPending,false,'a stale event cannot create an endless alarm for a canceled row');
  ledger.set(19,{id:19,taskId:'interrupted-resume-pending',status:'interrupted',reconciliationPending:false});
  await context.updateDownloadAudit(19,{status:'downloading',reconciliationPending:true});
  assert.equal(ledger.get(19).status,'interrupted');
  assert.equal(ledger.get(19).reconciliationPending,true,'interrupted attempts retain pending reconciliation to detect a real browser resume');

  // A browser-confirmed resume must move interrupted back to downloading;
  // stale in_progress events must instead follow the current complete item.
  ledger.set(11,{id:11,taskId:'resume',status:'interrupted',bytesReceived:5,totalBytes:20});
  downloadSearchResult=[{id:11,state:'in_progress',bytesReceived:12,totalBytes:20,mime:'image/png',exists:false}];
  downloadChangeListener({id:11,state:{current:'in_progress'}});
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(ledger.get(11).status,'downloading','a confirmed browser resume must leave interrupted state');
  assert.equal(ledger.get(11).reconciliationPending,false);
  assert.ok(context.chrome.alarms.created.some(row=>row.name==='jingsou-download-audit-reconcile'&&row.options.periodInMinutes===1),'a confirmed in-progress transfer must retain periodic state reconciliation');
  ledger.set(12,{id:12,taskId:'resume-race',status:'interrupted'});
  downloadSearchResult=[{id:12,state:'complete',bytesReceived:30,totalBytes:30,mime:'image/png',exists:true}];
  downloadChangeListener({id:12,state:{current:'in_progress'}});
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(ledger.get(12).status,'completed','a stale resume event must not downgrade the browser current completion');

  // A hung Chrome Downloads API query must time out instead of pinning
  // the MV3 reconciliation promise forever.
  const originalSearch=context.chrome.downloads.search;
  context.chrome.downloads.search=()=>new Promise(()=>{});
  await assert.rejects(context.searchDownloadAuditItem(999,5),/DOWNLOAD_AUDIT_SEARCH_TIMEOUT/);
  context.chrome.downloads.search=originalSearch;

  // MV3 worker restart reconciliation repairs a missed terminal event.
  ledger.set(13,{id:13,taskId:'worker-restart',status:'queued',reconciliationPending:true});
  downloadSearchResult=[{id:13,state:'complete',bytesReceived:41,totalBytes:41,mime:'image/png',exists:true}];
  assert.equal(await context.reconcileDownloadAuditItem(13),true);
  assert.equal(ledger.get(13).status,'completed');
  assert.equal(ledger.get(13).reconciliationPending,false);
  ledger.set(14,{id:14,taskId:'worker-restart-missing',status:'queued',reconciliationPending:true});
  downloadSearchResult=[];
  assert.equal(await context.reconcileDownloadAuditItem(14),false,'a missing browser history item must remain unresolved, not be guessed complete or failed');
  assert.equal(ledger.get(14).reconciliationPending,true);
  await context.reconcilePendingDownloadAudits();
  assert.ok(context.chrome.alarms.created.some(row=>row.name==='jingsou-download-audit-reconcile'),'unresolved durable attempts must schedule another reconciliation');


  // The registered MV3 alarm must actually dispatch the durable reconciliation,
  // and browser startup must restore the alarm after a worker/browser restart.
  ledger.clear();data.downloadAudit={};downloadSearchResult=[{id:15,state:'complete',bytesReceived:61,totalBytes:61,mime:'image/png',exists:true}];
  ledger.set(15,{id:15,taskId:'alarm-dispatch',status:'queued',reconciliationPending:true});
  assert.equal(typeof alarmListener,'function','MV3 alarm callback is registered');
  alarmListener({name:'jingsou-download-audit-reconcile'});
  await new Promise(resolve=>setTimeout(resolve,0));
  await context.reconcilePendingDownloadAudits();
  assert.equal(ledger.get(15).status,'completed','alarm dispatch reconciles the current Chrome item');
  assert.equal(typeof startupListener,'function','startup callback is registered');
  ledger.set(16,{id:16,taskId:'startup-recovery',status:'queued',reconciliationPending:true});
  downloadSearchResult=[];
  await startupListener();
  // Startup dispatch is intentionally fire-and-forget in the MV3 event handler.
  // Join its coalesced reconciliation before replacing the ledger fixture below.
  await context.reconcilePendingDownloadAudits();
  assert.ok(context.chrome.alarms.created.some(row=>row.name==='jingsou-download-audit-reconcile'&&row.options.periodInMinutes===1),'startup restores recurring reconciliation');
  // The 100-item recovery batch is processed with bounded parallelism;
  // one failed browser lookup must not serialize or abort its peers.
  ledger.clear();data.downloadAudit={};delete data.downloadAuditReconcileCursor;
  let concurrentActive=0,concurrentMax=0;
  context.chrome.downloads.search=async({id})=>{
    concurrentActive++;concurrentMax=Math.max(concurrentMax,concurrentActive);
    await new Promise(resolve=>setTimeout(resolve,1));
    concurrentActive--;
    if(id===2005)throw Error('SIMULATED_ONE_ITEM_LOOKUP_FAILURE');
    return [{id,state:'complete',bytesReceived:20,totalBytes:20,mime:'image/png',exists:true}];
  };
  for(let id=2001;id<=2020;id++)ledger.set(id,{id,taskId:'parallel-recovery',status:'queued',reconciliationPending:true});
  const parallelSummary=await context.reconcilePendingDownloadAudits();
  assert.equal(parallelSummary.checked,20);
  assert.ok(concurrentMax>1&&concurrentMax<=6,'reconciliation concurrency must be bounded at six');
  assert.equal(ledger.get(2005).reconciliationPending,true,'one lookup failure remains pending');
  assert.equal([...ledger.values()].filter(row=>row.taskId==='parallel-recovery'&&row.status==='completed').length,19,'other attempts progress despite one lookup failure');
  assert.ok(context.chrome.alarms.created.some(row=>row.name==='jingsou-download-audit-reconcile'),'the failed item retains recurring recovery');

  // A permanently missing first batch must not starve later active attempts.
  context.chrome.downloads.search=async({id}={})=>{downloadSearchCalls.push(id);return downloadSearchResult.filter(item=>item.id===id);};
  ledger.clear();data.downloadAudit={};delete data.downloadAuditReconcileCursor;downloadSearchResult=[];downloadSearchCalls=[];
  for(let id=100;id<205;id++)ledger.set(id,{id,status:'queued',reconciliationPending:true,taskId:'fairness'});
  await context.reconcilePendingDownloadAudits();
  const firstBatch=downloadSearchCalls.slice();
  await context.reconcilePendingDownloadAudits();
  const secondBatch=downloadSearchCalls.slice(firstBatch.length);
  assert.equal(firstBatch.length,100);
  assert.equal(secondBatch.length,100);
  assert.ok(secondBatch.includes(200)&&secondBatch.includes(204),'rotating cursor reaches records after the first 100');
  assert.ok(secondBatch.includes(100),'cursor wraps after checking later IDs');

  // A concurrent admission after the worker snapshots its queue must request
  // a bounded follow-up pass instead of joining an already-stale empty scan.
  ledger.clear();data.downloadAudit={};delete data.downloadAuditReconcileCursor;downloadSearchCalls=[];
  let releaseSnapshot,signalSnapshot;
  const snapshotGate=new Promise(resolve=>{releaseSnapshot=resolve;});
  const snapshotStarted=new Promise(resolve=>{signalSnapshot=resolve;});
  const originalLedgerList=context.JingSouDownloadLedger.list;
  const originalDownloadSearch=context.chrome.downloads.search;
  let snapshotCalls=0;
  context.JingSouDownloadLedger.list=async()=>{
    snapshotCalls++;
    if(snapshotCalls===1){
      const snapshot=[...ledger.values()];
      signalSnapshot();
      await snapshotGate;
      return snapshot;
    }
    return [...ledger.values()];
  };
  context.chrome.downloads.search=async({id}={})=>{
    downloadSearchCalls.push(id);
    return [{id,state:'complete',bytesReceived:100,totalBytes:100,mime:'image/png',exists:true}];
  };
  const initialScan=context.reconcilePendingDownloadAudits();
  await snapshotStarted;
  ledger.set(3001,{id:3001,status:'queued',reconciliationPending:true,taskId:'arrived-during-scan'});
  const joinedScan=context.reconcilePendingDownloadAudits();
  releaseSnapshot();
  await Promise.all([initialScan,joinedScan]);
  context.JingSouDownloadLedger.list=originalLedgerList;
  context.chrome.downloads.search=originalDownloadSearch;
  assert.ok(downloadSearchCalls.includes(3001),'a coalesced request must trigger a fresh snapshot for newly queued rows');
  assert.equal(ledger.get(3001).status,'completed','the row inserted during the first scan is reconciled in the follow-up pass');
  assert.ok(snapshotCalls>=3,'the worker must take a second queue snapshot after the coalesced request');

  // A final coalesced request can arrive after the bounded pass loop has
  // decided to return but before its single-flight owner is released.
  const savedPass=context.reconcilePendingDownloadAuditsPass;
  const savedSchedule=context.scheduleDownloadAuditReconciliation;
  let latePassCount=0,lateScheduleCount=0,lateJoin=null;
  context.reconcilePendingDownloadAuditsPass=async()=>{
    latePassCount++;
    queueMicrotask(()=>{lateJoin=context.reconcilePendingDownloadAudits();});
    return {checked:1,pending:0};
  };
  context.scheduleDownloadAuditReconciliation=async()=>{
    lateScheduleCount++;
    if(lateScheduleCount===1)queueMicrotask(()=>{lateJoin=context.reconcilePendingDownloadAudits();});
    return true;
  };
  await context.reconcilePendingDownloadAudits();
  if(lateJoin)await lateJoin;
  context.reconcilePendingDownloadAuditsPass=savedPass;
  context.scheduleDownloadAuditReconciliation=savedSchedule;
  assert.equal(latePassCount,3,'the coordinator retains its bounded three-pass limit');
  assert.equal(lateScheduleCount,2,'a wake-up arriving during finalization must schedule one additional alarm');
  console.log('PASS reconciliation single-flight owner preserves late wake-ups without nested promise ownership');
  console.log('PASS coalesced reconciliation drains rows committed after the active snapshot');
  console.log('PASS MV3 alarm dispatch, startup recovery and fair bounded download reconciliation');

  // The shared admission helper is also used by resource-file downloads.
  ledger.clear();data.downloadAudit={};failLedgerPutCount=1;
  downloadSearchResult=[{id:7,state:'complete',bytesReceived:77,totalBytes:77,mime:'application/pdf',exists:true}];
  assert.equal(await context.persistQueuedDownloadAudit(7,{status:'queued',quality:'resource-file'}),true);
  assert.equal(ledger.get(7).status,'completed','resource-file admission must reconcile fast completion after a transient ledger write');
  assert.equal(ledger.get(7).bytesReceived,77);
  assert.equal(ledger.get(7).fileExists,true);
  failLedgerPutCount=3;downloadSearchResult=[];
  await assert.rejects(context.persistQueuedDownloadAudit(8,{status:'queued',quality:'resource-file'}),/DOWNLOAD_AUDIT_PERSIST_FAILED/);
  assert.ok(cancelledDownloads.includes(8),'a browser download without a durable audit row must be canceled');
  const resourceSource=section('async function downloadResourceFile(', 'let fluxDownBatchActive');
  assert.match(resourceSource,/persistQueuedDownloadAudit\(id/,'resource-file path must use the shared durable admission helper');
  ledger.set(4,{id:4,taskId:'task',resultId:'result',status:'completed'});
  assert.equal(await context.reserveDownloadIdentity({taskId:'task',resultId:'result'}), null);
  ledger.clear(); data.downloadAudit = {};
  const longItem={taskId:'long-task',resultId:'x'.repeat(160)};
  const identityHash=await context.downloadIdentityHash(longItem);
  ledger.set(8,{id:8,identityHash,taskId:'long-task',resultId:'x'.repeat(140),status:'completed'});
  assert.equal(await context.reserveDownloadIdentity(longItem),null);
  const different={taskId:'long-task',resultId:'x'.repeat(159)+'y'};
  assert.ok(await context.reserveDownloadIdentity(different));
  ledger.clear(); data.downloadAudit = {};
  const sharedHashForDifferentIdentity=await context.downloadIdentityHash({taskId:'reused-task-id',resultId:'same-result'});
  ledger.set(22,{id:22,identityHash:sharedHashForDifferentIdentity,taskId:'different-task',resultId:'different-result',taskCreatedAt:100,status:'completed'});
  assert.ok(await context.reserveDownloadIdentity({taskId:'reused-task-id',resultId:'same-result',taskCreatedAt:100}),'a reused/corrupt digest with a different bounded tuple must not block another identity');
  await vm.runInContext('activeDownloadKeys.clear()',context);
  ledger.clear(); data.downloadAudit = {};
  const generation100={taskId:'reused-task-id',resultId:'same-result',taskCreatedAt:100};
  const generation200={...generation100,taskCreatedAt:200};
  const legacyHash=await context.downloadIdentityHash(generation100);
  ledger.set(20,{id:20,identityHash:legacyHash,taskId:'reused-task-id',resultId:'same-result',taskCreatedAt:100,status:'completed'});
  assert.equal(await context.reserveDownloadIdentity(generation100),null,'same task generation must remain deduplicated');
  assert.equal(await context.reserveDownloadIdentity({...generation100,taskCreatedAt:'100'}),null,'numeric-string generation must match the same numeric generation');
  assert.ok(await context.reserveDownloadIdentity(generation200),'a completed download from an older task generation must not block the new generation');
  await vm.runInContext('activeDownloadKeys.clear()',context);
  ledger.clear();
  ledger.set(21,{id:21,taskId:'reused-task-id',resultId:'same-result',status:'completed'});
  assert.equal(await context.reserveDownloadIdentity(generation200),null,'generation-less legacy records remain conservatively ambiguous');
  await vm.runInContext('activeDownloadKeys.clear()',context);
  ledger.clear(); data.downloadAudit = {};
  let image = {taskId:'fixture-task',taskCreatedAt:100,resultId:'fixture-result',sourceEngine:'google',engineId:'google',url:'https://example.com/preview.jpg', originalUrl:'https://example.com/original.jpg',verifiedOriginalUrl:'https://example.com/original.jpg',
    originalVerified:true, originalByteEvidence:{sha256:'a'.repeat(64),byteLength:100,finalUrl:'https://example.com/original.jpg',mimeType:'image/jpeg',method:'fetched-bytes-sha256-v1'}, originalWidth:1000, originalHeight:1000,photoEvidenceSyncStatus:'synced',photoEvidenceId:'fixture-evidence-id'};
  const runContext={taskId:'fixture-task',taskCreatedAt:100,itemIndex:null,engineId:'google',region:null,
    attemptId:'fixture-engine-attempt',managerTaskId:'gallery-retry-fixture',managerGeneration:100,
    engineRunId:JingSouIdentity.engineRunId('fixture-task','google')};
  image={...image,engineRunContexts:[runContext]};
  const committedManifest=await context.digestEngineResultManifest('google',[image],runContext,'committed-image-set');
  let engineRun=JingSouTaskRuntime.createEngineRun({...runContext,evidenceRefs:[]},100);
  engineRun=JingSouTaskRuntime.transitionRun(engineRun,'preparing',{now:101,phase:'prepare'});
  engineRun=JingSouTaskRuntime.transitionRun(engineRun,'uploading',{now:102,phase:'upload-handoff'});
  engineRun=JingSouTaskRuntime.transitionRun(engineRun,'waiting-result',{now:103,phase:'upload-result-confirmed'});
  engineRun=JingSouTaskRuntime.transitionRun(engineRun,'collecting',{now:104,phase:'page-collecting'});
  engineRun=JingSouTaskRuntime.transitionRun(engineRun,'succeeded',{now:105,phase:'page-committed',evidenceRefs:[committedManifest]});
  data['galleryTask:fixture-task']={taskId:'fixture-task',createdAt:100,images:[image],engineStatuses:{google:{
    status:'done',managerJob:{version:1,managerTaskId:runContext.managerTaskId,managerGeneration:runContext.managerGeneration,
     galleryTaskId:'fixture-task',galleryGeneration:100,engineId:'google',itemIndex:null,state:'done',
     attemptId:runContext.attemptId,engineRunId:runContext.engineRunId,region:null,runtimeVersion:2,runtime:engineRun,updatedAt:105}
  }}};
  await context.downloadImages([{...image,downloadUrl:image.url}]);
  assert.equal(ledger.get(3).quality,'preview-only');
  assert.equal(ledger.get(3).verifiedOriginalWidth,0);
  ledger.clear(); data.downloadAudit = {};
  await context.downloadImages([{...image,downloadUrl:image.verifiedOriginalUrl,photoEvidenceSyncStatus:'pending'}]);
  assert.equal(ledger.get(3).quality,'unverified-candidate');
  ledger.clear();data.downloadAudit={};
  await context.downloadImages([{...image,downloadUrl:image.verifiedOriginalUrl}]);
  assert.equal(ledger.get(3).quality,'verified-original',
    'the current result card and committed manifest are bound to the same confirmed Engine Run attempt');
  assert.equal(ledger.get(3).sourceRunContextStatus,'engine-run-verified',
    'download admission revalidates the exact persisted Engine Run and committed image manifest');
  assert.equal(ledger.get(3).sourceAttemptId,runContext.attemptId,
    'the download ledger retains the exact originating Engine Run attempt');
  assert.equal(ledger.get(3).sourceEngineRunId,runContext.engineRunId,
    'the download ledger retains the stable originating Engine Run identity');
  ledger.clear();data.downloadAudit={};
  const legacyImage={...image,taskId:'legacy-task',engineRunContexts:[]};
  await context.downloadImages([{...legacyImage,downloadUrl:legacyImage.verifiedOriginalUrl}]);
  assert.equal(ledger.get(3).quality,'unverified-candidate',
    'legacy images without an Engine Run context cannot inherit a verified-original label');
  assert.equal(ledger.get(3).sourceRunContextStatus,'legacy-unbound',
    'legacy download provenance remains explicitly unbound');
  ledger.clear();data.downloadAudit={};
  const invalidGeneration=await context.downloadImages([{...image,taskCreatedAt:0,downloadUrl:image.verifiedOriginalUrl}]);
  assert.equal(invalidGeneration.queued,0,'an explicitly invalid gallery generation must fail closed before Chrome accepts a download');
  assert.equal(invalidGeneration.failed,1);
  assert.equal(ledger.get(3),undefined,'invalid generation must not create a download ledger row');
  assert.equal(downloadCalls.length,4,'invalid generation must not call chrome.downloads.download');

  ledger.clear();data.downloadAudit={};failLedgerPutCount=1;
  downloadSearchResult=[{id:3,state:'complete',bytesReceived:100,totalBytes:100,mime:'image/jpeg',exists:true}];
  const recovered=await context.downloadImages([{...image,downloadUrl:image.verifiedOriginalUrl}]);
  assert.equal(recovered.queued,1,'transient first audit write must recover before reporting queued');
  assert.equal(ledger.get(3).status,'completed','fast completion must be reconciled after the queued audit retry');
  assert.equal(ledger.get(3).verifiedOriginalSha256,'a'.repeat(64));
  assert.equal(ledger.get(3).verifiedOriginalByteLength,100,'the source byte-length receipt must survive download admission');
  assert.equal(ledger.get(3).bytesReceived,100);
  assert.equal(ledger.get(3).fileExists,true);
  downloadSearchResult=[];ledger.clear();data.downloadAudit={};
  await context.downloadImages([{...image,taskId:'generation-task',resultId:'generation-result',taskCreatedAt:'100',engineRunContexts:[],downloadUrl:image.verifiedOriginalUrl}]);
  assert.equal(ledger.get(3).taskCreatedAt,100,'numeric-string task generation must be persisted as canonical integer');
  console.log('PASS gallery task identity, generation-scoped deduplication, canonical generation persistence and fast-completion reconciliation');
})().catch(error => { console.error(error); process.exitCode=1; });
