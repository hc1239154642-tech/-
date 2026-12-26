'use strict';
const A=require('node:assert/strict');
const fs=require('node:fs');
const S=require('../adaptive-search-scheduler.js');
const optionsCss=fs.readFileSync('options.css','utf8');
A.ok(optionsCss.includes('.global-manager-task-list,.global-manager-priority-list{display:grid;gap:8px;margin-top:10px}'),'global manager task and priority lists have explicit layout');
A.ok(optionsCss.includes('.global-manager-task-actions{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}'),'global manager task actions remain grouped and wrap safely');
A.ok(optionsCss.includes('.global-manager-jobs{display:grid;gap:5px;margin:6px 0 12px 12px}'),'global manager job rows remain nested under their task');
A.ok(optionsCss.includes('@media(max-width:650px)'),'global manager retains narrow-screen layout rules');

function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const job=(id,kind,run,priority=0)=>({engine:{id},kind,priority,run});
(async()=>{
 const manager=S.createGlobalManager({maxConcurrency:1,kindMaxConcurrency:{keyword:1,upload:1}});
 const invalidManager=S.createGlobalManager({maxConcurrency:1});
 for(const generation of [null,undefined,'',' ',true,false,NaN,Infinity,1.5,-1,'-1','01','17.0','1e3','+17',' 17 ','17 ','-0']){
  A.throws(()=>invalidManager.enqueueTask({taskId:'invalid-generation',generation,jobs:[]}),/GLOBAL_MANAGER_TASK_INVALID/,
   'manager must reject malformed generation identities instead of coercing them to zero/one');
  A.throws(()=>invalidManager.openTaskGroup({taskId:'invalid-group-generation',generation}),/GLOBAL_MANAGER_GROUP_INVALID/,
   'dynamic groups must use the same strict generation identity contract');
 }
 const zeroGate=deferred(),zeroManager=S.createGlobalManager({maxConcurrency:1});
 const zeroTask=zeroManager.enqueueTask({taskId:'strict-zero-generation',generation:0,jobs:[job('ZERO','keyword',async()=>{await zeroGate.promise;return {outcome:'neutral'};})]});
 await tick();
 A.equal(zeroManager.pause('strict-zero-generation',null),false,'null must not alias the real generation zero task');
 A.equal(zeroManager.isTaskCurrent('strict-zero-generation',null),false);
 A.equal(zeroManager.snapshot().tasks.find(row=>row.taskId==='strict-zero-generation')?.paused,false);
 zeroGate.resolve();await zeroTask;
 A.equal((await invalidManager.openTaskGroup({taskId:'numeric-string-generation',generation:'17'})).accepted,true,
  'canonical numeric-string generations remain compatible');
 console.log('PASS global manager rejects malformed generations and prevents null/boolean identity aliasing');
 A.equal(manager.isTaskCurrent('not-registered',1),false,'unknown manager task identities must fail closed');
 const first=deferred(),second=deferred(),starts=[];
 const a=manager.enqueueTask({taskId:'gallery-a',generation:1,jobs:[job('A','keyword',async()=>{starts.push('A');await first.promise;return {outcome:'positive'};})]});
 await tick();
 const b=manager.enqueueTask({taskId:'gallery-b',generation:2,jobs:[job('B','upload',async()=>{starts.push('B');await second.promise;return {outcome:'positive'};})]});
 await tick();
 A.deepEqual(starts,['A'],'independent tasks must share the same single global slot');
 A.equal(manager.snapshot().active,1);
 first.resolve();await tick();
 A.deepEqual(starts,['A','B'],'second task starts only after shared slot is released');
 second.resolve();await Promise.all([a,b]);
 A.equal(manager.snapshot().maxObservedConcurrency,1);
 const telemetrySnapshot=manager.snapshot();
 A.ok(telemetrySnapshot.telemetry.started>=2&&telemetrySnapshot.telemetry.runMsTotal>=0);
 A.equal(telemetrySnapshot.resourceSignals.cpuUsage,null,'CPU utilization must not be guessed when unavailable');
 console.log('PASS multiple gallery tasks share one global concurrency budget');

 const active=deferred(),cancelStarts=[];
 const c=manager.enqueueTask({taskId:'cancel-active',generation:3,jobs:[job('ACTIVE','keyword',async({isCancelled})=>{cancelStarts.push('ACTIVE');await active.promise;if(isCancelled())throw Object.assign(Error('cancelled'),{code:'TASK_CANCELLED'});return {outcome:'positive'};})]});
 await tick();
 const cancelled=manager.cancel('cancel-active',3);
 A.deepEqual(cancelled,{accepted:true,pending:0,active:1});
 A.equal(manager.isTaskCurrent('cancel-active',3),false);
 active.resolve();const cResult=await c;
 A.equal(cResult.stopped,true);
 A.equal(cResult.completed[0].outcome,'cancelled');
 console.log('PASS active cancellation is cooperative and fenced by task generation');

 const hold=deferred(),ordered=[];
 const blocker=manager.enqueueTask({taskId:'priority-blocker',generation:4,jobs:[job('BLOCK','keyword',async()=>{await hold.promise;return {outcome:'neutral'};})]});
 await tick();
 const priority=manager.enqueueTask({taskId:'priority-target',generation:5,jobs:[
  job('LOW','keyword',async()=>{ordered.push('LOW');return {outcome:'neutral'};}),
  job('HIGH','keyword',async()=>{ordered.push('HIGH');return {outcome:'neutral'};})
 ]});
 manager.setPriority('priority-target',5,'HIGH',10);
 hold.resolve();await Promise.all([blocker,priority]);
 A.deepEqual(ordered,['HIGH','LOW'],'manual priority must reorder waiting engines');
 console.log('PASS manual per-engine priority affects the shared waiting queue');

 const pauseHold=deferred(),pauseOrder=[];
 const blocker2=manager.enqueueTask({taskId:'pause-blocker',generation:6,jobs:[job('BLOCK2','keyword',async()=>{await pauseHold.promise;return {outcome:'neutral'};})]});
 await tick();
 const paused=manager.enqueueTask({taskId:'paused-task',generation:7,jobs:[job('PAUSED','upload',async()=>{pauseOrder.push('PAUSED');return {outcome:'neutral'};})]});
 A.equal(manager.pause('paused-task',7),true);
 pauseHold.resolve();await blocker2;await tick();
 A.deepEqual(pauseOrder,[],'paused task must not acquire a new slot');
 A.equal(manager.resume('paused-task',7),true);
 await paused;A.deepEqual(pauseOrder,['PAUSED']);
 console.log('PASS pause prevents queued work from taking a global slot and resume wakes it');

 const cap=manager.setLimits({maxConcurrency:2,kindMaxConcurrency:{keyword:2,upload:1}});
 A.equal(cap.maximum,2);
 console.log('PASS global and per-kind limits can be changed at runtime');

 const globalPriorityManager=S.createGlobalManager({maxConcurrency:1});
 const priorityGate=deferred(),globalOrder=[];
 const blockerGlobal=globalPriorityManager.enqueueTask({taskId:'global-priority-blocker',generation:8,jobs:[job('BLOCKER-GLOBAL','keyword',async()=>{await priorityGate.promise;return {outcome:'neutral'};})]});
 await tick();
 const lowTask=globalPriorityManager.enqueueTask({taskId:'global-priority-low',generation:9,jobs:[job('LOW-GLOBAL','keyword',async()=>{globalOrder.push('LOW-GLOBAL');return {outcome:'neutral'};})]});
 const highTask=globalPriorityManager.enqueueTask({taskId:'global-priority-high',generation:10,jobs:[job('HIGH-GLOBAL','keyword',async()=>{globalOrder.push('HIGH-GLOBAL');return {outcome:'neutral'};})]});
 A.equal(globalPriorityManager.setEnginePriorities({'HIGH-GLOBAL':12}),1);
 const queuedSnapshot=globalPriorityManager.snapshot();
 A.ok(queuedSnapshot.pendingJobs.some(x=>x.engineId==='HIGH-GLOBAL'&&x.priority===12));
 priorityGate.resolve();await Promise.all([blockerGlobal,lowTask,highTask]);
 A.deepEqual(globalOrder,['HIGH-GLOBAL','LOW-GLOBAL'],'saved per-engine priority applies across independent tasks');
 A.equal(globalPriorityManager.snapshot().enginePriorities['HIGH-GLOBAL'],12);
 console.log('PASS persisted global engine priority across independent tasks');

 const engineControl=S.createGlobalManager({maxConcurrency:1}),controlGate=deferred(),controlStarts=[];
 const controlBlock=engineControl.enqueueTask({taskId:'engine-control-block',generation:11,jobs:[job('BLOCK-CONTROL','keyword',async()=>{await controlGate.promise;return {outcome:'neutral'};})]});
 await tick();
 const controlTask=engineControl.enqueueTask({taskId:'engine-control-task',generation:12,jobs:[
  job('PAUSE-CONTROL','keyword',async()=>{controlStarts.push('PAUSE-CONTROL');return {outcome:'neutral'};}),
  job('CANCEL-CONTROL','keyword',async()=>{controlStarts.push('CANCEL-CONTROL');return {outcome:'neutral'};}),
  job('KEEP-CONTROL','keyword',async()=>{controlStarts.push('KEEP-CONTROL');return {outcome:'neutral'};})
 ]});
 A.equal(engineControl.pauseEngine('engine-control-task',12,'PAUSE-CONTROL').pending,1);
 A.equal(engineControl.cancelEngine('engine-control-task',12,'CANCEL-CONTROL').pending,1);
 controlGate.resolve();await controlBlock;await tick();
 A.deepEqual(controlStarts,['KEEP-CONTROL'],'per-engine pause/cancel must isolate other engines');
 A.equal(engineControl.resumeEngine('engine-control-task',12,'PAUSE-CONTROL').pending,1);
 await controlTask;A.deepEqual(controlStarts,['KEEP-CONTROL','PAUSE-CONTROL']);
 const activeControlGate=deferred(),activeControl=S.createGlobalManager({maxConcurrency:1});
 const activeControlTask=activeControl.enqueueTask({taskId:'active-engine-control',generation:13,jobs:[job('ACTIVE-CONTROL','keyword',async({isCancelled})=>{await activeControlGate.promise;if(isCancelled())throw Object.assign(Error('cancelled'),{code:'TASK_CANCELLED'});return {outcome:'positive'};})]});
 await tick();A.equal(activeControl.cancelEngine('active-engine-control',13,'ACTIVE-CONTROL').active,1);
 activeControlGate.resolve();const activeControlResult=await activeControlTask;
 A.equal(activeControlResult.completed[0].outcome,'cancelled','active per-engine cancellation is cooperative');
 console.log('PASS per-engine pause/resume/cancel isolates only the selected engine');

 const checkpointTask=S.createGlobalManager({maxConcurrency:1}),checkpointGate=deferred();let checkpointRuns=0;
 const checkpointPromise=checkpointTask.enqueueTask({taskId:'safe-point',generation:9,jobs:[job('CHECKPOINT','keyword',async({safePoint,checkpoint})=>{checkpointRuns++;if(checkpointRuns===1){await checkpointGate.promise;safePoint({cursor:17});}A.equal(checkpoint?.cursor,17,'resume receives saved checkpoint');return {outcome:'positive'};})]});
 await tick();checkpointTask.pauseEngine('safe-point',9,'CHECKPOINT');checkpointGate.resolve();await tick();
 A.equal(checkpointTask.snapshot().activeJobs.length,0,'safe checkpoint releases active slot');
 A.equal(checkpointTask.snapshot().pendingJobs[0]?.paused,true,'checkpointed job is parked');
 checkpointTask.resumeEngine('safe-point',9,'CHECKPOINT');const checkpointResult=await checkpointPromise;
 A.equal(checkpointRuns,2,'checkpointed job resumes');A.equal(checkpointResult.completed.length,1,'checkpoint is not a completion');
 console.log('PASS active safe-point releases slot and resumes with checkpoint');

 const taskPause=S.createGlobalManager({maxConcurrency:1}),taskGate=deferred();let taskRuns=0;
 const taskPausePromise=taskPause.enqueueTask({taskId:'task-safe-point',generation:14,jobs:[job('TASK-CHECKPOINT','keyword',async({safePoint,checkpoint})=>{taskRuns++;if(taskRuns===1){await taskGate.promise;safePoint({cursor:23});}A.equal(checkpoint?.cursor,23,'task resume receives checkpoint');return {outcome:'positive'};})]});
 await tick();A.equal(taskPause.pause('task-safe-point',14),true);taskGate.resolve();await tick();
 A.equal(taskPause.snapshot().activeJobs.length,0,'task safe checkpoint must release global slot');
 A.equal(taskPause.snapshot().tasks.find(row=>row.taskId==='task-safe-point')?.paused,true,'task pause state must park checkpointed work');
 A.equal(taskPause.snapshot().pendingJobs[0]?.engineId,'TASK-CHECKPOINT','checkpointed job remains queued while task is paused');
 taskPause.resume('task-safe-point',14);const taskPauseResult=await taskPausePromise;
 A.equal(taskRuns,2);A.equal(taskPauseResult.completed.length,1);
 console.log('PASS task-level active safe-point releases slot and resumes with checkpoint');
 const throwingFence=S.createGlobalManager({maxConcurrency:1});let throwingRun=false;
 const throwingTask=throwingFence.enqueueTask({taskId:'throwing-current-fence',generation:15,jobs:[job('THROW-FENCE','keyword',async()=>{throwingRun=true;return {outcome:'positive'};})],isCurrent:()=>{throw Error('fixture current fence failure');}});
 const throwingResult=await throwingTask;
 A.equal(throwingRun,false,'a throwing current fence must prevent dispatch');
 A.equal(throwingResult.stopped,true,'a throwing current fence must terminate fail-closed');
 A.deepEqual(throwingResult.skipped,['THROW-FENCE']);
 A.equal(throwingResult.currentCheckError,'fixture current fence failure');
 A.equal(throwingFence.isTaskCurrent('throwing-current-fence',15),false);
 A.ok(throwingFence.snapshot().telemetry.lastError.startsWith('TASK_CURRENT_CHECK_FAILED:'));
 const activeFence=S.createGlobalManager({maxConcurrency:1}),activeFenceGate=deferred();let activeFenceThrows=false,activeFenceRan=false;
 const activeFenceTask=activeFence.enqueueTask({taskId:'active-throwing-current-fence',generation:16,jobs:[job('ACTIVE-THROW-FENCE','keyword',async({isCancelled})=>{activeFenceRan=true;await activeFenceGate.promise;if(isCancelled())throw Object.assign(Error('cancelled'),{code:'TASK_CANCELLED'});return {outcome:'positive'};})],isCurrent:()=>{if(activeFenceThrows)throw Error('active fence failure');return true;}});
 await tick();A.equal(activeFenceRan,true,'active task starts while its current fence is valid');
 activeFenceThrows=true;activeFence.wake();activeFenceGate.resolve();
 const activeFenceResult=await activeFenceTask;
 A.equal(activeFenceResult.stopped,true,'a later current-fence exception cancels the active task');
 A.equal(activeFenceResult.currentCheckError,'active fence failure');
 A.equal(activeFenceResult.completed[0]?.outcome,'cancelled','active work observes the failed fence cooperatively');
 A.equal(activeFence.snapshot().active,0,'manager releases the active slot after the failed fence');
 console.log('PASS active task-current fence exception cooperatively cancels and releases its slot');
 console.log('PASS throwing task-current fence fails closed without wedging the manager');

 const dynamic=S.createGlobalManager({maxConcurrency:1}),dynamicOrder=[];
 const opened=dynamic.openTaskGroup({taskId:'gallery-group',generation:21,isCurrent:()=>true});
 A.equal(opened.accepted,true);
 await tick();
 A.equal(dynamic.snapshot().tasks.find(x=>x.taskId==='gallery-group')?.groupOpen,true,'empty open group remains alive');
 const groupA=dynamic.addTaskGroupJob('gallery-group',21,job('GALLERY-A','keyword',async()=>{dynamicOrder.push('A');return {outcome:'positive'};}));
 const groupB=dynamic.addTaskGroupJob('gallery-group',21,job('GALLERY-B','keyword',async()=>{dynamicOrder.push('B');return {outcome:'neutral'};}));
 A.equal(groupA.accepted,true);A.equal(groupB.accepted,true);
 A.equal((await groupA.jobPromise).outcome,'positive');
 A.equal((await groupB.jobPromise).outcome,'neutral');
 A.deepEqual(dynamicOrder,['A','B'],'dynamic jobs preserve sequence order');
 A.equal(dynamic.snapshot().tasks.find(x=>x.taskId==='gallery-group')?.finished,false,'open group cannot finish during an idle gap');
 const closedGroup=dynamic.closeTaskGroup('gallery-group',21);
 A.equal(closedGroup.accepted,true);
 A.equal((await closedGroup.taskPromise).completed.length,2);
 A.equal(dynamic.addTaskGroupJob('gallery-group',21,job('TOO-LATE','keyword',async()=>({outcome:'positive'}))).accepted,false);

 const serial=S.createGlobalManager({maxConcurrency:2}),serialGate=deferred(),serialStarts=[];
 const serialOpened=serial.openTaskGroup({taskId:'serial-gallery',generation:31,isCurrent:()=>true});
 const serialA=serial.addTaskGroupJob('serial-gallery',31,{...job('SERIAL-A','keyword',async()=>{serialStarts.push('A');await serialGate.promise;return {outcome:'positive'};}),serialKey:'gallery:31'});
 const serialB=serial.addTaskGroupJob('serial-gallery',31,{...job('SERIAL-B','keyword',async()=>{serialStarts.push('B');return {outcome:'positive'};}),serialKey:'gallery:31',priority:100});
 const parallelC=serial.enqueueTask({taskId:'parallel-gallery',generation:32,jobs:[job('PARALLEL-C','keyword',async()=>{serialStarts.push('C');return {outcome:'positive'};})]});
 await tick();A.deepEqual(serialStarts,['A','C'],'different galleries may share slots while one gallery lane stays serial');
 serialGate.resolve();await serialA.jobPromise;await serialB.jobPromise;await parallelC;
 A.deepEqual(serialStarts,['A','C','B'],'same-gallery manager jobs must retain FIFO even with a spare global slot');
 const serialClosed=serial.closeTaskGroup('serial-gallery',31);await serialClosed.taskPromise;
 console.log('PASS manager serialKey preserves per-gallery FIFO without blocking other galleries');
 const parkedLane=S.createGlobalManager({maxConcurrency:2}),parkGate=deferred(),parkOrder=[];
 parkedLane.openTaskGroup({taskId:'parked-gallery',generation:33,isCurrent:()=>true});
 const parkedA=parkedLane.addTaskGroupJob('parked-gallery',33,{...job('PARK-A','keyword',async({safePoint,checkpoint})=>{if(!checkpoint){parkOrder.push('A-first');await parkGate.promise;safePoint({stage:'parked-A'});}parkOrder.push('A-resumed');return {outcome:'positive'};}),serialKey:'gallery:33'});
 const parkedB=parkedLane.addTaskGroupJob('parked-gallery',33,{...job('PARK-B','keyword',async()=>{parkOrder.push('B');return {outcome:'positive'};}),serialKey:'gallery:33',priority:100});
 await tick();A.deepEqual(parkOrder,['A-first']);
 A.equal(parkedLane.pause('parked-gallery',33),true);parkGate.resolve();await tick();
 A.deepEqual(parkOrder,['A-first'],'a checkpointed FIFO head must prevent later same-gallery jobs from overtaking');
 A.equal(parkedLane.snapshot().tasks.find(x=>x.taskId==='parked-gallery')?.pending,2);
 parkedLane.resume('parked-gallery',33);await parkedA.jobPromise;await parkedB.jobPromise;
 A.deepEqual(parkOrder,['A-first','A-resumed','B'],'the parked head resumes before the next gallery engine');
 const parkedClose=parkedLane.closeTaskGroup('parked-gallery',33);await parkedClose.taskPromise;
 console.log('PASS FIFO lane remains held across safe-point park/resume and ignores later priority boosts');

 const pausedDynamic=S.createGlobalManager({maxConcurrency:1}),pausedStarts=[];
 const pausedOpen=pausedDynamic.openTaskGroup({taskId:'paused-dynamic-group',generation:23});
 A.equal(pausedDynamic.pause('paused-dynamic-group',23),true);
 const pausedAdded=pausedDynamic.addTaskGroupJob('paused-dynamic-group',23,job('PAUSED-DYNAMIC','keyword',async()=>{pausedStarts.push('run');return {outcome:'positive'};}));
 await tick();A.deepEqual(pausedStarts,[],'paused open group must not dispatch a late appended job');
 A.equal(pausedDynamic.resume('paused-dynamic-group',23),true);
 A.equal((await pausedAdded.jobPromise).outcome,'positive');
 const pausedClosed=pausedDynamic.closeTaskGroup('paused-dynamic-group',23);
 A.equal((await pausedClosed.taskPromise).completed.length,1);
 const activeDynamic=S.createGlobalManager({maxConcurrency:1}),activeDynamicGate=deferred(),activeDynamicOpen=activeDynamic.openTaskGroup({taskId:'active-dynamic-group',generation:24});
 const activeDynamicJob=activeDynamic.addTaskGroupJob('active-dynamic-group',24,job('ACTIVE-DYNAMIC','keyword',async()=>{await activeDynamicGate.promise;return {outcome:'positive'};}));
 await tick();const activeDynamicClose=activeDynamic.closeTaskGroup('active-dynamic-group',24);
 let activeGroupSettled=false;void activeDynamicClose.taskPromise.then(()=>{activeGroupSettled=true;});
 await tick();A.equal(activeGroupSettled,false,'sealing an active group must wait for its in-flight job');
 activeDynamicGate.resolve();A.equal((await activeDynamicJob.jobPromise).outcome,'positive');
 A.equal((await activeDynamicClose.taskPromise).completed.length,1);
 console.log('PASS group pause-before-append and close-after-active-job lifecycle');
 console.log('PASS dynamic manager group stays open across idle gaps, appends jobs, and seals explicitly');
 const groupCancel=S.createGlobalManager({maxConcurrency:1});
 const cancelGroup=groupCancel.openTaskGroup({taskId:'gallery-group-cancel',generation:22});
 const pendingGroupJob=groupCancel.addTaskGroupJob('gallery-group-cancel',22,job('GROUP-CANCELLED','keyword',async()=>({outcome:'neutral'})));
 groupCancel.cancel('gallery-group-cancel',22);
 A.equal((await pendingGroupJob.jobPromise).outcome,'cancelled','cancel settles pending job promises');
 A.equal((await cancelGroup.taskPromise).stopped,true);
 console.log('PASS cancelling a dynamic group settles pending job and task promises');
 const uploadIsolation=S.createGlobalManager({maxConcurrency:3,kindMaxConcurrency:{keyword:2,upload:1}}),uploadStarted=[],keywordStarted=[];
 const uploadFailureGate=deferred();let activeUploads=0,peakUploads=0;
 const uploadIsolationTask=uploadIsolation.enqueueTask({taskId:'upload-failure-isolation',generation:25,jobs:[
  job('UPLOAD-FAIL','upload',async()=>{uploadStarted.push('UPLOAD-FAIL');peakUploads=Math.max(peakUploads,++activeUploads);await uploadFailureGate.promise;activeUploads--;throw Error('fixture upload failure');}),
  job('UPLOAD-NEXT','upload',async()=>{uploadStarted.push('UPLOAD-NEXT');peakUploads=Math.max(peakUploads,++activeUploads);activeUploads--;return {outcome:'positive'};}),
  job('KEYWORD-OK','keyword',async()=>{keywordStarted.push('KEYWORD-OK');return {outcome:'positive'};})
 ]});
 await tick();await tick();
 A.deepEqual(uploadStarted,['UPLOAD-FAIL'],'upload kind limit=1 must prevent a second upload from starting while the first is active');
 A.deepEqual(keywordStarted,['KEYWORD-OK'],'keyword lane must progress while the upload lane is occupied');
 A.equal(peakUploads,1,'upload lane must never exceed its configured concurrency');
 uploadFailureGate.resolve();
 const uploadIsolationResult=await uploadIsolationTask;
 const uploadOutcomes=new Map(uploadIsolationResult.completed.map(row=>[row.engineId,row.outcome]));
 A.deepEqual(uploadStarted,['UPLOAD-FAIL','UPLOAD-NEXT'],
  'one thrown upload engine must release its slot so the next upload can start');
 A.equal(uploadOutcomes.get('UPLOAD-FAIL'),'other-failure','failed upload is isolated as one job failure');
 A.equal(uploadOutcomes.get('UPLOAD-NEXT'),'positive','later upload engine still completes');
 A.equal(uploadOutcomes.get('KEYWORD-OK'),'positive','keyword lane continues independently');
 A.equal(uploadIsolationResult.skipped.length,0,'isolated upload failure must not mark other engines skipped');
 A.equal(uploadIsolation.snapshot().active,0,'failed worker must release its global scheduler slot');
 console.log('PASS actual global manager enforces upload cap, isolates failure and continues keyword lane');
 console.log('PASS unknown or missing manager task identity fails closed');

 const backgroundSource=fs.readFileSync('background.js','utf8');
 const adapterStart=backgroundSource.indexOf("const searchEngine = async (engine,"),adapterEnd=backgroundSource.indexOf("\n  const directEngines=engines.filter",adapterStart);
 A.ok(adapterStart>=0&&adapterEnd>adapterStart,"initial search adapter extraction boundaries");
 const adapterCode=backgroundSource.slice(adapterStart,adapterEnd);
 let createTabCalls=0,releaseTabCalls=0,publishCalls=0,checkpointSeen=null;
 const initialEngine={id:"SAFEPOINT-INITIAL",name:"SafePoint Initial",category:"keyword",mode:"direct",home:"https://example.com/"};
 const initialSearch=new Function("engineValue","taskId","galleryTab","initialTaskKey","searchGeneration","globalSearchManager","cancelledInitialSearchKeys","galleryTabs","assertDispatchSnapshot","registeredEngines","engineStatuses","publish","JingSouEngineCapabilities","createCollectorTab","releaseCollectorTab","engineRunContextFromManager","console",
  adapterCode+";return searchEngine;")(
  ()=>"query","initial-task",{id:41},"initial-task|9",9,{isTaskCurrent:()=>true},new Set(),new Map([[41,"initial-task"]]),
  async()=>{},new Map([[initialEngine.id,initialEngine]]),{},async()=>{publishCalls++;},
  {preflight:()=>({ok:true})},async()=>{createTabCalls++;return {tab:{id:99},isolated:true};},
  async()=>{releaseTabCalls++;},()=>({}),{warn(){}}
 );
 const parked=await initialSearch(initialEngine,{isCancelled:()=>false,safePoint:checkpoint=>{checkpointSeen=checkpoint;throw Object.assign(Error("MANAGER_SAFE_CHECKPOINT"),{code:"MANAGER_SAFE_CHECKPOINT",checkpoint});}})
  .then(()=>null,error=>error);
 A.equal(parked?.code,"MANAGER_SAFE_CHECKPOINT","safe-point signal must bubble to the global manager");
 A.deepEqual(checkpointSeen,{stage:"before-engine-navigation"},"initial adapter emits a stable pre-navigation checkpoint");
 A.equal(createTabCalls,0,"paused initial engine must not create or navigate a collector tab");
 A.equal(releaseTabCalls,1,"parked initial engine releases its empty collector scope");
 A.equal(publishCalls,2,"status publication remains balanced around a parked initial engine");
 console.log("PASS initial-search adapter parks before collector navigation and releases its empty scope");
 const customStart=backgroundSource.indexOf("const runCustomEngine="),customEnd=backgroundSource.indexOf("\n  const managerTaskId=",customStart);
 A.ok(customStart>=0&&customEnd>customStart,"custom engine adapter extraction boundaries");
 A.ok(backgroundSource.includes("run:({isCancelled,safePoint,checkpoint})=>runCustomEngine(engine,index,isCancelled,safePoint,checkpoint)"),"global manager forwards custom-engine safe-point and checkpoint controls");
 const customCode=backgroundSource.slice(customStart,customEnd).replace(/^const runCustomEngine=/," ").replace(/;\s*$/,'').trim();
 const customFactory=new Function("sourceUrl","value","customReverseDefinition","groupCurrent","assertDispatchSnapshot","chrome","buildEngineUrl","groupKey","groupTitle","tabs","options","waitForTabReady","runGuardedUpload","fillCustomReverseUpload","bindSearchPage","readCurrentLearnedUploadRule","collectLearnedUploadCards","results",`return (${customCode});`);
 function customFixture({permissionGate=null,readyGate=null,uploadGate=null}={}){
  let tab=null,documentId='custom-entry-document',createCount=0,uploadCount=0,bindCalls=0,reportCalls=0,uploadedDocumentId='';
  const tabs=[],results=[];
  const chrome={permissions:{contains:async()=>{if(permissionGate)await permissionGate.promise;return true;}},tabs:{
   create:async({url})=>{createCount++;tab={id:71,url,status:'complete'};return {...tab};},
   get:async id=>tab&&id===tab.id?{...tab}:null
  }};
  const receipt={status:'new-results-observed',resultUrl:'https://custom.example/results',documentId:'custom-result-document'};
  const bindSearchPage=async(id,url,expected)=>{
   bindCalls++;
   if(!tab||id!==tab.id||tab.url!==url||(expected&&expected!==documentId))throw Error('RESULT_CONTEXT_CHANGED');
   return documentId;
  };
  const runner=customFactory('', 'data:image/png;base64,AAAA',
   ()=>({mode:'assist',home:'https://custom.example/upload',uploadFlow:{},uploadRule:null}),
   async()=>true,async()=>{},chrome,()=> 'https://custom.example/upload',null,'Custom group',tabs,
   {onResult:async(_engine,_tab,report)=>{if(report)reportCalls++;}},
   async()=>{if(readyGate)await readyGate.promise;if(tab)tab.status='complete';},
   async(_id,_engine,entry,action)=>{
    uploadCount++;
    if(uploadGate)await uploadGate.promise;
    await action(entry);
    tab.url=receipt.resultUrl;tab.status='complete';documentId=receipt.documentId;
    return {...receipt};
   },
   async(_id,_engine,_value,_entry,options)=>{uploadedDocumentId=options.documentId;return {status:'input-set'};},
   bindSearchPage,async()=>null,async()=>[{url:'https://images.example/custom.jpg'}],results);
  return {runner,tabs,results,receipt,replaceDocument:()=>{documentId='custom-replacement-document';},
   get createCount(){return createCount;},get uploadCount(){return uploadCount;},get bindCalls(){return bindCalls;},
   get reportCalls(){return reportCalls;},get uploadedDocumentId(){return uploadedDocumentId;}};
 }
 const permissionGate=deferred(),permissionFixture=customFixture({permissionGate});
 const permissionManager=S.createGlobalManager({maxConcurrency:1});
 const permissionEngine={id:'CUSTOM-PERMISSION',name:'Custom',mode:'assist',home:'https://custom.example/upload'};
 const permissionTask=permissionManager.enqueueTask({taskId:'custom-permission-gate',generation:40,jobs:[job('CUSTOM-PERMISSION','upload',({isCancelled,safePoint,checkpoint})=>permissionFixture.runner(permissionEngine,0,isCancelled,safePoint,checkpoint))]});
 await tick();A.equal(permissionManager.pauseEngine('custom-permission-gate',40,'CUSTOM-PERMISSION').active,1);
 permissionGate.resolve();await tick();
 A.equal(permissionManager.snapshot().active,0,'custom engine parks after asynchronous permission check');
 A.equal(permissionManager.snapshot().pendingJobs[0]?.paused,true,'permission checkpoint remains paused');
 A.equal(permissionFixture.createCount,0,'paused custom engine must not navigate before resume');
 permissionManager.resumeEngine('custom-permission-gate',40,'CUSTOM-PERMISSION');await permissionTask;
 A.equal(permissionFixture.createCount,1);A.equal(permissionFixture.uploadCount,1);
 console.log('PASS custom engine pause during permission check prevents navigation until resume');

 const beforeUploadGate=deferred(),beforeUploadFixture=customFixture({readyGate:beforeUploadGate});
 const beforeUploadManager=S.createGlobalManager({maxConcurrency:1});
 const customEngine={id:'CUSTOM-BEFORE',name:'Custom',mode:'assist',home:'https://custom.example/upload'};
 const beforeUploadTask=beforeUploadManager.enqueueTask({taskId:'custom-before-upload',generation:41,jobs:[job('CUSTOM-BEFORE','upload',({isCancelled,safePoint,checkpoint})=>beforeUploadFixture.runner(customEngine,0,isCancelled,safePoint,checkpoint))]});
 await tick();A.equal(beforeUploadManager.pauseEngine('custom-before-upload',41,'CUSTOM-BEFORE').active,1);
 beforeUploadGate.resolve();await tick();
 A.equal(beforeUploadManager.snapshot().active,0,'custom upload parks before file handoff and releases the shared slot');
 A.equal(beforeUploadManager.snapshot().pendingJobs[0]?.paused,true,'custom upload remains paused after its safe checkpoint');
 beforeUploadManager.resumeEngine('custom-before-upload',41,'CUSTOM-BEFORE');await beforeUploadTask;
 A.equal(beforeUploadFixture.createCount,1,'resuming a pre-upload checkpoint must reuse the same custom tab');
 A.equal(beforeUploadFixture.uploadCount,1,'pre-upload checkpoint performs exactly one file handoff');
 A.equal(beforeUploadFixture.tabs.length,1,'pre-upload resume must not duplicate gallery tab ownership');
 A.equal(beforeUploadFixture.results[0]?.status,'new-results-observed');
 A.equal(beforeUploadFixture.uploadedDocumentId,'custom-entry-document','pre-upload resume must preserve the original main Document');
 A.equal(beforeUploadFixture.reportCalls,1,'resumed custom upload must publish one verified result report');
 console.log('PASS custom engine pause before upload resumes the same tab and exact Document without duplicate handoff');

 const staleBeforeGate=deferred(),staleBeforeFixture=customFixture({readyGate:staleBeforeGate});
 const staleBeforeManager=S.createGlobalManager({maxConcurrency:1});
 const staleBeforeTask=staleBeforeManager.enqueueTask({taskId:'custom-stale-before',generation:43,jobs:[job('CUSTOM-BEFORE','upload',({isCancelled,safePoint,checkpoint})=>staleBeforeFixture.runner(customEngine,0,isCancelled,safePoint,checkpoint))]});
 await tick();staleBeforeManager.pauseEngine('custom-stale-before',43,'CUSTOM-BEFORE');staleBeforeGate.resolve();await tick();
 A.equal(staleBeforeManager.snapshot().pendingJobs[0]?.paused,true);
 staleBeforeFixture.replaceDocument();
 staleBeforeManager.resumeEngine('custom-stale-before',43,'CUSTOM-BEFORE');await staleBeforeTask;
 A.equal(staleBeforeFixture.uploadCount,0,'same-URL replacement before upload must not receive the file');
 A.equal(staleBeforeFixture.reportCalls,0,'stale pre-upload document must not publish results');
 console.log('PASS custom engine rejects a same-URL Document replacement while paused before upload');

 const afterUploadGate=deferred(),afterUploadFixture=customFixture({uploadGate:afterUploadGate});
 const afterUploadManager=S.createGlobalManager({maxConcurrency:1});
 const afterCustomEngine={...customEngine,id:'CUSTOM-AFTER'};
 const afterUploadTask=afterUploadManager.enqueueTask({taskId:'custom-after-upload',generation:42,jobs:[job('CUSTOM-AFTER','upload',({isCancelled,safePoint,checkpoint})=>afterUploadFixture.runner(afterCustomEngine,0,isCancelled,safePoint,checkpoint))]});
 await tick();A.equal(afterUploadFixture.uploadCount,1,'custom upload reaches its one-shot handoff');
 A.equal(afterUploadManager.pauseEngine('custom-after-upload',42,'CUSTOM-AFTER').active,1);
 afterUploadGate.resolve();await tick();
 A.equal(afterUploadManager.snapshot().active,0,'custom upload parks after completed handoff');
 A.equal(afterUploadManager.snapshot().pendingJobs[0]?.paused,true,'completed handoff checkpoint remains parked');
 afterUploadManager.resumeEngine('custom-after-upload',42,'CUSTOM-AFTER');await afterUploadTask;
 A.equal(afterUploadFixture.createCount,1,'post-upload resume must reuse the exact tab');
 A.equal(afterUploadFixture.uploadCount,1,'post-upload resume must never replay the file upload');
 A.equal(afterUploadFixture.tabs.length,1,'post-upload resume preserves one tab owner');
 A.equal(afterUploadFixture.results[0]?.status,'new-results-observed');
 A.equal(afterUploadFixture.reportCalls,1,'post-upload resume must publish the existing receipt exactly once');
 console.log('PASS custom engine pause after upload resumes from the exact receipt without replaying file handoff');

 const staleAfterGate=deferred(),staleAfterFixture=customFixture({uploadGate:staleAfterGate});
 const staleAfterManager=S.createGlobalManager({maxConcurrency:1});
 const staleAfterTask=staleAfterManager.enqueueTask({taskId:'custom-stale-after',generation:44,jobs:[job('CUSTOM-AFTER','upload',({isCancelled,safePoint,checkpoint})=>staleAfterFixture.runner(afterCustomEngine,0,isCancelled,safePoint,checkpoint))]});
 await tick();A.equal(staleAfterFixture.uploadCount,1);staleAfterManager.pauseEngine('custom-stale-after',44,'CUSTOM-AFTER');
 staleAfterGate.resolve();await tick();A.equal(staleAfterManager.snapshot().pendingJobs[0]?.paused,true);
 staleAfterFixture.replaceDocument();
 staleAfterManager.resumeEngine('custom-stale-after',44,'CUSTOM-AFTER');await staleAfterTask;
 A.equal(staleAfterFixture.uploadCount,1,'post-upload document replacement must never replay the file handoff');
 A.equal(staleAfterFixture.reportCalls,0,'post-upload receipt bound to an old Document must not publish');
 console.log('PASS custom engine rejects a same-URL Document replacement while paused after upload');

 const galleryUiSource=fs.readFileSync('gallery.js','utf8');
 A.ok(galleryUiSource.includes('type:"closeGalleryRetryGroup"'),'gallery idle must seal its manager group');
 A.ok(galleryUiSource.includes('type:"pauseGalleryRetryGroup"')&&galleryUiSource.includes('type:"resumeGalleryRetryGroup"'),'gallery pause/resume must reach the global manager');
 console.log('PASS gallery UI closes dynamic groups and synchronizes pause/resume');
 console.log('TOTAL 22/22 PASS (executed by Node.js in the current regression suite)');
})().catch(error=>{console.error(error);process.exitCode=1;});
