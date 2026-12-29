'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),cp=require('node:child_process');
const src=fs.readFileSync('background.js','utf8'),old=cp.execFileSync('git',['show','86e8c324f33c45f5d2a85c687bc0ccb59c2d1427:background.js'],{encoding:'utf8',maxBuffer:4*1024*1024});
const declarations=s=>[...s.matchAll(/^(?:async\s+)?function\s+(\w+)\s*\(|^(?:const|let|var)\s+(\w+)\s*=/gm)].map(m=>m[1]||m[2]);
const current=new Set(declarations(src));
const exactBlock=s=>s.slice(s.indexOf('let diagnosticQueue = Promise.resolve();'),s.indexOf('async function addToCollectorGroup'));
// The three authorized changes are the visual metric generation fence, R2-14 awaited opaque attempt/tab/group binding evidence, and retry-group cleanup when an owned gallery tab closes. All other bytes remain exact.
const before="if(task?.taskId!==taskId)return {ok:false,error:\"VISUAL_METRIC_TASK_CHANGED\"};",after="if(task?.taskId!==taskId||message.createdAt!==undefined&&message.createdAt!==Number(task.createdAt))return {ok:false,error:\"VISUAL_METRIC_TASK_CHANGED\"};",currentBlock=exactBlock(src);
A.equal(currentBlock.split(after).length,2,'exactly one authorized metric generation fence');
const originalTrace="const collectorTabOwners=new Map();\nfunction traceCollectorTab(tabId,taskId,engineId){\n if(!Number.isInteger(tabId)||!taskId||!engineId)return;\n if(collectorTabOwners.size>=1000)collectorTabOwners.delete(collectorTabOwners.keys().next().value);\n collectorTabOwners.set(tabId,{taskId,engineId});\n void recordBugTraceBatch([{taskId,engineId,stage:\"COLLECTOR_TAB_BOUND\",status:\"searching\"}]);\n}\n";
const authorizedTrace="const collectorTabOwners=new Map(),collectorGroupTraceRefs=new Map();\nasync function traceCollectorTab(tabId,taskId,engineId){\n if(!Number.isInteger(tabId)||!taskId||!engineId)return false;\n if(collectorTabOwners.size>=1000)collectorTabOwners.delete(collectorTabOwners.keys().next().value);\n const owner={taskId,engineId,attemptRef:crypto.randomUUID(),tabRef:crypto.randomUUID()};\n collectorTabOwners.set(tabId,owner);\n const ownerChanged=async()=>{\n  try{await recordBugTraceBatch([{...owner,stage:\"COLLECTOR_TAB_OWNERSHIP_CHANGED\",status:\"searching\",errorCode:\"COLLECT_TAB_OWNER_CHANGED_DURING_TRACE\"}]);}catch{}\n  return false;\n };\n const groupUnavailable=async errorCode=>{\n  if(collectorTabOwners.get(tabId)!==owner)return ownerChanged();\n  try{await recordBugTraceBatch([{...owner,stage:\"COLLECTOR_GROUP_UNAVAILABLE\",status:\"searching\",errorCode}]);}catch{}\n  return false;\n };\n let failureCode=\"COLLECTOR_TAB_BOUND_EVENT_WRITE_FAILED\";\n try{\n  const tabBoundWrite=await recordBugTraceBatch([{...owner,stage:\"COLLECTOR_TAB_BOUND\",status:\"searching\"}]);\n  if(tabBoundWrite?.persisted===false){\n   if(collectorTabOwners.get(tabId)===owner)collectorTabOwners.delete(tabId);\n   return false;\n  }\n  failureCode=\"COLLECTOR_TAB_READ_FAILED\";\n  const tab=await chrome.tabs.get(tabId);\n  if(collectorTabOwners.get(tabId)!==owner)return ownerChanged();\n  if(tab?.id!==tabId||!Number.isInteger(tab.windowId)||!Number.isInteger(tab.groupId)||tab.groupId<0)\n   return groupUnavailable(\"COLLECTOR_TAB_PLACEMENT_UNAVAILABLE\");\n  failureCode=\"COLLECTOR_GROUP_READ_FAILED\";\n  const group=await chrome.tabGroups.get(tab.groupId);\n  failureCode=\"COLLECTOR_TAB_RECHECK_FAILED\";\n  const after=await chrome.tabs.get(tabId);\n  if(collectorTabOwners.get(tabId)!==owner)return ownerChanged();\n  if(!group||!Number.isInteger(group.windowId)||group.windowId!==tab.windowId||\n     after?.id!==tabId||after?.groupId!==tab.groupId||after?.windowId!==tab.windowId)\n   return groupUnavailable(\"COLLECTOR_GROUP_PLACEMENT_CHANGED\");\n  const key=JSON.stringify([taskId,tab.windowId,tab.groupId]);\n  if(!collectorGroupTraceRefs.has(key)){\n   if(collectorGroupTraceRefs.size>=1000)collectorGroupTraceRefs.delete(collectorGroupTraceRefs.keys().next().value);\n   collectorGroupTraceRefs.set(key,crypto.randomUUID());\n  }\n  const groupRef=collectorGroupTraceRefs.get(key);\n  failureCode=\"COLLECTOR_GROUP_EVENT_WRITE_FAILED\";\n  const groupWrite=await recordBugTraceBatch([{...owner,groupRef,stage:\"COLLECTOR_GROUP_OBSERVED\",status:\"searching\"}]);\n  if(groupWrite?.persisted===false)return groupUnavailable(failureCode);\n  if(collectorTabOwners.get(tabId)!==owner)return ownerChanged();\n  owner.groupRef=groupRef;\n  return true;\n }catch(error){\n  return groupUnavailable(failureCode);\n }\n}\nasync function traceCollectorDocument(tabId,documentId){\n const owner=collectorTabOwners.get(tabId);\n if(!owner||typeof documentId!==\"string\"||!documentId)return false;\n const queueKey=Symbol.for(\"jingsou.collectorDocumentTraceQueue\");\n const previous=owner[queueKey]||Promise.resolve();\n const pending=previous.catch(()=>false).then(async()=>{\n  if(collectorTabOwners.get(tabId)!==owner||owner.lastDocumentId===documentId)return false;\n  const documentRef=crypto.randomUUID();\n  const ownerSnapshot={...owner,lastDocumentId:documentId,documentRef};\n  const write=await recordBugTraceBatch([{...ownerSnapshot,stage:\"COLLECTOR_DOCUMENT_BOUND\",status:\"searching\"}]);\n  if(write?.persisted===false)return false;\n  if(collectorTabOwners.get(tabId)!==owner)return false;\n  owner.lastDocumentId=documentId;owner.documentRef=documentRef;\n  return true;\n });\n Object.defineProperty(owner,queueKey,{value:pending,writable:true,configurable:true});\n // Keep the MV3 worker alive until the replacement-Document event has been\n // durably written; failed writes leave the owner unchanged and retryable.\n try{return await pending;}\n catch{return false;}\n finally{if(owner[queueKey]===pending)delete owner[queueKey];}\n}\n// Link only an explicitly named, currently owned tab. No guessing by engine\n// or by latest event; snapshot aliases synchronously before any queued write.";
A.equal(currentBlock.split(authorizedTrace).length,2,'exactly one explicitly authorized opaque context trace block');
A.equal(exactBlock(old).split(originalTrace).length,2,'exact ancestor trace block');
const oldWrite="function recordBugTraceBatch(entries) {\n const now=Date.now(),cutoff=now-30*24*60*60*1000;\n const safe=(Array.isArray(entries)?entries:[]).slice(0,150).map(entry=>\n   JingSouBugChain.normalizeEvent({...entry,createdAt:entry.createdAt||now})\n ).filter(entry=>entry.taskId&&entry.engineId);\n if(!safe.length)return bugTraceQueue;\n bugTraceQueue=bugTraceQueue.catch(()=>{}).then(async()=>{\n   const {diagnosticTraceEvents}=await chrome.storage.local.get(\"diagnosticTraceEvents\");\n   const existing=Array.isArray(diagnosticTraceEvents)?diagnosticTraceEvents:[];\n   await chrome.storage.local.set({diagnosticTraceEvents:[\n     ...safe,...existing.filter(item=>Number(item?.createdAt)>=cutoff)\n   ].slice(0,JingSouBugChain.LIMIT_EVENTS)});\n }).catch(error=>console.warn(\"诊断阶段日志写入失败\",error));\n return bugTraceQueue;\n}",newWrite="function recordBugTraceBatch(entries) {\n const now=Date.now(),cutoff=now-30*24*60*60*1000;\n const safe=(Array.isArray(entries)?entries:[]).slice(0,150).map(entry=>{\n   const {collectorTabId,...clean}=entry;\n   return JingSouBugChain.normalizeEvent({...collectorTraceContext(collectorTabId,entry.taskId,entry.engineId),...clean,createdAt:entry.createdAt||now});\n }).filter(entry=>entry.taskId&&entry.engineId);\n if(!safe.length)return Promise.resolve({ok:true,persisted:false,skipped:true,count:0});\n bugTraceQueue=bugTraceQueue.catch(()=>{}).then(async()=>{\n   const {diagnosticTraceEvents}=await chrome.storage.local.get(\"diagnosticTraceEvents\");\n   const existing=Array.isArray(diagnosticTraceEvents)?diagnosticTraceEvents:[];\n   await chrome.storage.local.set({diagnosticTraceEvents:[\n     ...safe,...existing.filter(item=>Number(item?.createdAt)>=cutoff)\n   ].slice(0,JingSouBugChain.LIMIT_EVENTS)});\n   return {ok:true,persisted:true,count:safe.length};\n }).catch(error=>{\n   console.warn(\"诊断阶段日志写入失败\",error);\n   return {ok:false,persisted:false,errorCode:\"BUG_TRACE_STORAGE_WRITE_FAILED\"};\n });\n return bugTraceQueue;\n}";
const oldMap=" const safe=(Array.isArray(entries)?entries:[]).slice(0,150).map(entry=>\n   JingSouBugChain.normalizeEvent({...entry,createdAt:entry.createdAt||now})\n ).filter(entry=>entry.taskId&&entry.engineId);",newMap=" const safe=(Array.isArray(entries)?entries:[]).slice(0,150).map(entry=>{\n   const {collectorTabId,...clean}=entry;\n   return JingSouBugChain.normalizeEvent({...collectorTraceContext(collectorTabId,entry.taskId,entry.engineId),...clean,createdAt:entry.createdAt||now});\n }).filter(entry=>entry.taskId&&entry.engineId);",contextHelper="// Link only an explicitly named, currently owned tab. No guessing by engine\n// or by latest event; snapshot aliases synchronously before any queued write.\nfunction collectorTraceContext(tabId,taskId,engineId){\n if(!Number.isInteger(tabId))return {};\n const owner=collectorTabOwners.get(tabId);\n if(!owner||owner.taskId!==taskId||owner.engineId!==engineId)return {};\n return Object.fromEntries([\"attemptRef\",\"tabRef\",\"groupRef\",\"documentRef\"].filter(k=>typeof owner[k]===\"string\").map(k=>[k,owner[k]]));\n}\n";
A.equal(currentBlock.split(newMap).length,2,'exactly one authorized phase-context projection');
A.equal(currentBlock.split(contextHelper).length,2,'exactly one explicit ownership alias helper');
const currentCloseStart=currentBlock.indexOf('function cancelGalleryRetryGroupsForTask('),currentCloseEnd=currentBlock.indexOf('const collectorGroupQueue = new Map();',currentCloseStart),currentClose=currentBlock.slice(currentCloseStart,currentCloseEnd);
const oldBlock=exactBlock(old),originalCloseStart=oldBlock.indexOf('if(chrome.tabs?.onRemoved)'),originalCloseEnd=oldBlock.indexOf('const collectorGroupQueue = new Map();',originalCloseStart),originalClose=oldBlock.slice(originalCloseStart,originalCloseEnd);
A.ok(currentCloseStart>=0&&currentCloseEnd>currentCloseStart&&originalCloseStart>=0&&originalCloseEnd>originalCloseStart,'retry-group close cleanup is isolated as the third authorized delta');
A.equal(currentBlock.replace(after,before).replace(authorizedTrace,originalTrace).replace(newWrite,oldWrite).replace(newMap,oldMap).replace(currentClose,originalClose).replace(contextHelper,''),exactBlock(old),'all other bytes of the latest intact ancestor public block must remain exact');
// A legacy wire message name is not a JavaScript global reference. Keep
// both exact compatibility labels, but never exempt a real call or bare symbol.
const legacyWire='"collectExistingBingResults"';
A.equal(src.split(legacyWire).length-1,2,'legacy Bing wire label count');
A.ok(!current.has('collectExistingBingResults'),'retired wrapper unexpectedly restored');
const references=src.replaceAll(legacyWire,'""');
A.doesNotMatch(references,/\bcollectExistingBingResults\b/,'actual reference to retired Bing wrapper');
const missing=declarations(old).filter(k=>!current.has(k)&&new RegExp('\\b'+k+'\\b').test(references));
A.deepEqual(missing,[],'referenced baseline globals must not disappear during integration');
const from=src.indexOf('let diagnosticQueue = Promise.resolve();'),to=src.indexOf('async function releaseCollectorTab',from);
A.ok(from>=0&&to>from);
const data={},tabs=new Map(),groups=new Map(),removed=[],calls=[];let id=10,group=50;
let failNextStage=null,failNextGet=false;
const storage={get:async k=>{if(failNextGet){failNextGet=false;throw Error('simulated local read failure');}return {[k]:data[k]};},set:async v=>{const first=v.diagnosticTraceEvents?.[0];if(failNextStage&&first?.stage===failNextStage){failNextStage=null;throw Error('simulated local write failure');}Object.assign(data,structuredClone(v));}};
const C={URL,Date,console,structuredClone,galleryTabs:new Map(),crypto:require('node:crypto').webcrypto,chrome:{storage:{local:storage},tabs:{get:async id=>tabs.get(id),onRemoved:{addListener:fn=>removed.push(fn)},create:async o=>{const tab={id:++id,windowId:o.windowId??1,url:o.url,groupId:-1};tabs.set(tab.id,tab);return tab;},group:async o=>{const gid=o.groupId??++group;groups.set(gid,{id:gid,windowId:tabs.get(o.tabIds).windowId});tabs.get(o.tabIds).groupId=gid;calls.push(gid);return gid;}},tabGroups:{get:async n=>{if(!groups.has(n))throw Error('group deleted');return groups.get(n);},update:async(n,v)=>Object.assign(groups.get(n),v)}},JingSouBugChain:{normalizeEvent:x=>x,LIMIT_EVENTS:100}};
vm.createContext(C);
vm.runInContext(src.slice(from,to)+'\nthis.api={collectorWindows,collectorGroups,collectorTabOwners,collectorGroupQueue,withCollectorGroup,createCollectorTab,traceCollectorTab,traceCollectorDocument,traceCollectorClose,recordBugTraceBatch,safeRotationMetrics};',C);
(async()=>{
 const x=C.api;x.collectorWindows.set('task-a',2);
 const [a,b]=await Promise.all([x.createCollectorTab('https://example.com/a','task-a'),x.createCollectorTab('https://example.com/b','task-a')]);
 A.equal(a.tab.windowId,2);A.equal(b.tab.windowId,2);A.equal(a.tab.groupId,b.tab.groupId);A.equal(x.collectorGroupQueue.size,0);
 const seq=[];
 await Promise.all([x.withCollectorGroup('task-a',async()=>{seq.push('start');await Promise.resolve();seq.push('finish');}),x.withCollectorGroup('task-a',async()=>{seq.push('retry');})]);
 A.deepEqual(seq,['start','finish','retry']);A.equal(x.collectorGroupQueue.size,0);
 await A.rejects(x.withCollectorGroup('task-a',async()=>{throw Error('injected group failure');}),/injected group failure/);
 await x.withCollectorGroup('task-a',async()=>seq.push('recovered'));A.equal(seq.at(-1),'recovered');
 const c=await x.createCollectorTab('https://example.com/c','task-b');A.notEqual(c.tab.groupId,a.tab.groupId);
 groups.delete(a.tab.groupId);const d=await x.createCollectorTab('https://example.com/d','task-a');A.notEqual(d.tab.groupId,a.tab.groupId);
 A.equal(await x.traceCollectorTab(d.tab.id,'task-a','bing-visual'),true);
 x.traceCollectorClose(d.tab.id);removed.forEach(fn=>fn(d.tab.id));await x.recordBugTraceBatch([]);
 A.equal(x.collectorTabOwners.size,0);A.equal(data.diagnosticTraceEvents.length,4);
 // The durable diagnostic ring prepends each newly observed event.
 A.deepEqual(data.diagnosticTraceEvents.map(e=>e.stage),['COLLECTOR_TAB_REMOVED','COLLECTOR_CLOSE_REQUESTED','COLLECTOR_GROUP_OBSERVED','COLLECTOR_TAB_BOUND']);
 A.ok(data.diagnosticTraceEvents.every(e=>typeof e.attemptRef==='string'&&typeof e.tabRef==='string'));
 A.equal(new Set(data.diagnosticTraceEvents.map(e=>e.attemptRef)).size,1);
 A.ok(data.diagnosticTraceEvents.filter(e=>e.stage!=='COLLECTOR_TAB_BOUND').every(e=>typeof e.groupRef==='string'),'group alias must survive group/close/removal diagnostics');

 // Storage failures must be reported, not converted into successful awaits.
 // The per-tab owner is committed only after the matching event is durable.
 const retryTab=await x.createCollectorTab('https://example.com/retry','task-retry');
 A.equal(await x.traceCollectorTab(retryTab.tab.id,'task-retry','google-lens'),true);
 const retryOwner=x.collectorTabOwners.get(retryTab.tab.id);
 failNextStage='COLLECTOR_DOCUMENT_BOUND';
 const failedDocumentWrite=await x.traceCollectorDocument(retryTab.tab.id,'private-document-one');
 A.equal(failedDocumentWrite,false);
 A.equal(retryOwner.lastDocumentId,undefined);
 A.equal(retryOwner.documentRef,undefined);
 A.equal(await x.traceCollectorDocument(retryTab.tab.id,'private-document-one'),true);
 A.equal(retryOwner.lastDocumentId,'private-document-one');
 A.ok(data.diagnosticTraceEvents.some(e=>e.stage==='COLLECTOR_DOCUMENT_BOUND'&&e.documentRef===retryOwner.documentRef));

 const tabWriteFailure=await x.createCollectorTab('https://example.com/tab-write-failure','task-tab-failure');
 failNextStage='COLLECTOR_TAB_BOUND';
 A.equal(await x.traceCollectorTab(tabWriteFailure.tab.id,'task-tab-failure','google-lens'),false);
 A.equal(x.collectorTabOwners.has(tabWriteFailure.tab.id),false);

 const groupWriteFailure=await x.createCollectorTab('https://example.com/group-write-failure','task-group-failure');
 failNextStage='COLLECTOR_GROUP_OBSERVED';
 A.equal(await x.traceCollectorTab(groupWriteFailure.tab.id,'task-group-failure','google-lens'),false);
 A.equal(x.collectorTabOwners.get(groupWriteFailure.tab.id).groupRef,undefined);
 A.ok(data.diagnosticTraceEvents.some(e=>e.stage==='COLLECTOR_GROUP_UNAVAILABLE'&&e.errorCode==='COLLECTOR_GROUP_EVENT_WRITE_FAILED'));

 failNextGet=true;
 const failedRead=await x.recordBugTraceBatch([{taskId:'task-read-failure',engineId:'google-lens',stage:'READ_FAILURE'}]);
 A.equal(failedRead.persisted,false);
 const recoveredWrite=await x.recordBugTraceBatch([{taskId:'task-read-failure',engineId:'google-lens',stage:'READ_RECOVERED'}]);
 A.equal(recoveredWrite.persisted,true);
 A.ok(data.diagnosticTraceEvents.some(e=>e.stage==='READ_RECOVERED'));
 console.log('PASS BugChain storage get/set failures are explicit; tab/group/document owners never claim unwritten evidence and retry after recovery');

 A.equal(x.safeRotationMetrics(null),null);A.equal(x.safeRotationMetrics({rotationAngle:90,originalWidth:20,originalHeight:10,rotatedWidth:10,rotatedHeight:20}).rotationAngle,90);
 A.ok(src.indexOf('const collectorWindows = new Map();')<src.indexOf('async function runLiveSearch('));
 console.log('PASS baseline symbol continuity; real collector grouping functions, concurrency, separate tasks, group recovery and trace removal (mock Chrome APIs)');
})().catch(e=>{console.error(e);process.exitCode=1;});
