'use strict';
const A=require('node:assert/strict');
const Q=require('../gallery-retry-queue.js');
const Persistent=require('../persistent-task-queue.js');
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
 const events=[],starts=[],gates={A:deferred(),B:deferred(),C:deferred()};
 const queue=Q.create({onChange:e=>events.push(e)});
 const entry=(engineId,run)=>({taskId:'task-1',generation:17,engineId,engineName:engineId,isCurrent:()=>true,run});
 const a=queue.enqueue(entry('A',async()=>{starts.push('A');await gates.A.promise;throw Error('A failed');}));
 const b=queue.enqueue(entry('B',async()=>{starts.push('B');await gates.B.promise;return {count:2};}));
 const c=queue.enqueue(entry('C',async()=>{starts.push('C');await gates.C.promise;return {count:3};}));
 A.equal(a.position,1);A.equal(b.position,2);A.equal(c.position,3);
 await tick();A.deepEqual(starts,['A','B','C'],'queue submits every engine to the global manager without serially holding admission');
 A.ok(events.some(e=>e.phase==='started'&&e.engineId==='A'),'queue must emit started only after the current-generation fence passes');
 A.equal(queue.enqueue(entry('B',async()=>{})).duplicate,true,'same engine must be suppressed while manager-queued');
 A.deepEqual(queue.snapshot('task-1',17).pending,['A','B','C']);
 gates.B.resolve();await tick();gates.A.resolve();await tick();gates.C.resolve();
 await queue.waitForIdle('task-1',17);
 A.deepEqual(starts,['A','B','C']);
 A.ok(events.some(e=>e.phase==='failed'&&e.engineId==='A'));
 A.ok(events.some(e=>e.phase==='succeeded'&&e.engineId==='B'));
 A.equal(queue.snapshot('task-1',17).running,false);
 const stale=[];
 queue.enqueue({...entry('D',async()=>stale.push('D')),isCurrent:()=>false});
 queue.enqueue(entry('E',async()=>stale.push('E')));
 await queue.waitForIdle('task-1');
 A.deepEqual(stale,['E'],'stale queued item must be skipped without blocking next');
 const predicateQueue=Q.create(),predicateRuns=[],predicateEvents=[];
 const predicate=Q.create({onChange:event=>predicateEvents.push(event)});
 predicate.enqueue({taskId:'predicate-throws',generation:4,engineId:'BROKEN-FENCE',isCurrent:()=>{throw Error('state unavailable');},run:async()=>predicateRuns.push('must-not-run')});
 predicate.enqueue({taskId:'predicate-throws',generation:4,engineId:'NEXT',isCurrent:()=>true,run:async()=>predicateRuns.push('NEXT')});
 await predicate.waitForIdle('predicate-throws',4);
 A.deepEqual(predicateRuns,['NEXT'],'throwing current fence must fail closed and not wedge FIFO');
 A.ok(predicateEvents.some(event=>event.phase==='skipped'&&event.engineId==='BROKEN-FENCE'&&event.reason==='current-check-threw'));
 A.equal(predicate.snapshot('predicate-throws',4).running,false,'queue must become idle after a throwing current fence');
 const launchFenceEvents=[],launchFence=Q.create({onChange:e=>launchFenceEvents.push(e)});let fenceChecks=0;
 launchFence.enqueue({taskId:'launch-fence',generation:1,engineId:'STALE-AFTER-SUBMIT',isCurrent:()=>++fenceChecks===1,run:async()=>{throw Error('stale work must not run');}});
 await launchFence.waitForIdle('launch-fence',1);
 A.ok(launchFenceEvents.some(e=>e.phase==='skipped'&&e.reason==='stale-generation'));
 A.ok(!launchFenceEvents.some(e=>e.phase==='started'),'stale launch must not emit started');
 const nullResultEvents=[],nullResult=Q.create({onChange:e=>nullResultEvents.push(e)});
 nullResult.enqueue({taskId:'null-result',generation:1,engineId:'NULL-RESULT',isCurrent:()=>true,run:async()=>null});
 await nullResult.waitForIdle('null-result',1);
 A.ok(nullResultEvents.some(e=>e.phase==='succeeded'&&e.engineId==='NULL-RESULT'&&e.result===null),
  'a legitimate null result must not be confused with the stale-work sentinel');
 console.log('PASS launch emits started after the live fence and preserves null-valued successful results');
 const paused=Q.create();
 paused.pause('pause-task');
 const p=paused.enqueue({taskId:'pause-task',generation:1,engineId:'P',isCurrent:()=>true,run:async()=>stale.push('P')});
 A.equal(p.position,1);
 A.equal(paused.snapshot('pause-task').paused,true);
 paused.resume('pause-task');
 await paused.waitForIdle('pause-task');
 A.ok(stale.includes('P'));
 const cancelled=Q.create();
 cancelled.pause('cancel-task');
 cancelled.enqueue({taskId:'cancel-task',generation:1,engineId:'X',isCurrent:()=>true,run:async()=>stale.push('X')});
 A.equal(cancelled.cancelPending('cancel-task'),1);
 A.deepEqual(cancelled.snapshot('cancel-task').pending,[]);
 let resumedAfterCancel=false;
 cancelled.enqueue({taskId:'cancel-task',generation:2,engineId:'Y',isCurrent:()=>true,run:async()=>{resumedAfterCancel=true;}});
 await cancelled.waitForIdle('cancel-task');
 A.equal(resumedAfterCancel,true,'cancelling a paused queue must not leave future retries paused');
 console.log('PASS all gallery retries are submitted to the manager; FIFO lane is enforced by the global scheduler');
 console.log('PASS duplicate engine suppression while queued or active');
 console.log('PASS one engine failure does not block other manager-submitted jobs');
 console.log('PASS stale task/input entries skipped; queue remains live');
 console.log('PASS pause/resume and cancel-pending controls');

 const activeCancel=Q.create({onChange:e=>events.push(e)}),activeGate=deferred(),waitingGate=deferred(),activeStarts=[];
 activeCancel.enqueue({taskId:'active-cancel',generation:3,engineId:'RUNNING',isCurrent:()=>true,run:async({isCancelled})=>{activeStarts.push('RUNNING');await activeGate.promise;if(isCancelled())throw Object.assign(Error('cancelled'),{code:'TASK_CANCELLED'});}});
 activeCancel.enqueue({taskId:'active-cancel',generation:3,engineId:'WAITING',isCurrent:()=>true,run:async({isCancelled})=>{activeStarts.push('WAITING');await waitingGate.promise;if(isCancelled())throw Object.assign(Error('cancelled'),{code:'TASK_CANCELLED'});}});
 await tick();
 const cancelResult=activeCancel.cancel('active-cancel');
 A.deepEqual(cancelResult,{accepted:true,pending:2,active:true,engineIds:['RUNNING','WAITING']});
 const late=activeCancel.enqueue({taskId:'active-cancel',generation:3,engineId:'LATE',isCurrent:()=>true,run:async()=>activeStarts.push('LATE')});
 A.equal(late.accepted,false,'cancelled queue must reject late enqueue');A.equal(late.cancelled,true);
 A.deepEqual(activeStarts,['RUNNING','WAITING'],'both requests have been submitted; manager cancellation fences their actual work');
 activeGate.resolve();waitingGate.resolve();await activeCancel.waitForIdle('active-cancel');
 A.deepEqual(activeStarts,['RUNNING','WAITING'],'cancelled queue cannot admit further work');
 A.ok(events.some(e=>e.phase==='cancelling'&&e.active===true));
 A.ok(events.some(e=>e.phase==='cancelled'&&e.engineId==='RUNNING'));
 console.log('PASS cancellation invalidates every submitted manager job and preserves cooperative safe-point behavior');
 const generations=Q.create(),oldGate=deferred(),generationRuns=[];
 generations.enqueue({taskId:'reused-gallery',generation:10,engineId:'OLD',isCurrent:()=>true,run:async()=>{generationRuns.push('OLD-start');await oldGate.promise;generationRuns.push('OLD-end');}});
 await tick();
 generations.enqueue({taskId:'reused-gallery',generation:11,engineId:'NEW',isCurrent:()=>true,run:async()=>generationRuns.push('NEW')});
 await generations.waitForIdle('reused-gallery',11);
 A.deepEqual(generationRuns,['OLD-start','NEW'],'new gallery generation must not wait behind an older generation FIFO');
 A.equal(generations.snapshot('reused-gallery',11).running,false);
 oldGate.resolve();await generations.waitForIdle('reused-gallery',10);
 A.deepEqual(generationRuns,['OLD-start','NEW','OLD-end']);
 const generationPause=Q.create();generationPause.pause('same-id',20);
 generationPause.enqueue({taskId:'same-id',generation:21,engineId:'NEW-GEN',isCurrent:()=>true,run:async()=>generationRuns.push('NEW-GEN')});
 await generationPause.waitForIdle('same-id',21);
 A.ok(generationRuns.includes('NEW-GEN'),'pause state must be scoped to the exact gallery generation');
 for(const invalidScope of [null,'',true,false]){
  const scoped=Q.create(),scopeRuns=[];
  scoped.pause('invalid-scope',invalidScope);
  scoped.enqueue({taskId:'invalid-scope',generation:42,engineId:'FUTURE',isCurrent:()=>true,run:async()=>scopeRuns.push('FUTURE')});
  await tick();
  A.deepEqual(scopeRuns,[],'non-generation pause arguments must establish task-wide pause for future generations');
  scoped.resume('invalid-scope',invalidScope);
  await scoped.waitForIdle('invalid-scope',42);
  A.deepEqual(scopeRuns,['FUTURE'],'resume must use the same task-wide scope interpretation as pause');
 }
 console.log('PASS null, empty and boolean pause/resume scopes consistently apply task-wide across future generations');
 const invalidGenerationQueue=Q.create();
 for(const generation of [null,undefined,'',' ',true,false,NaN,Infinity,1.5]){
  A.throws(()=>invalidGenerationQueue.enqueue({taskId:'invalid-generation',generation,engineId:'BAD',isCurrent:()=>true,run:async()=>{}}),
   /图库重搜队列参数无效/,'malformed generation must be rejected instead of aliasing generation zero');
 }
 A.equal(invalidGenerationQueue.enqueue({taskId:'valid-string-generation',generation:'17',engineId:'OK',isCurrent:()=>true,run:async()=>{}}).accepted,true,
  'canonical numeric generation strings remain compatible');
 console.log('PASS retry queue rejects null, empty, boolean, non-finite and fractional generation identities');

 const collision=Q.create(),collisionRuns=[];
 collision.enqueue({taskId:'collision',generation:12,engineId:'A',isCurrent:()=>true,run:async()=>collisionRuns.push('A')});
 collision.enqueue({taskId:'collision\\\\u00001',generation:2,engineId:'B',isCurrent:()=>true,run:async()=>collisionRuns.push('B')});
 await collision.waitForIdle('collision',12);await collision.waitForIdle('collision\\\\u00001',2);
 A.deepEqual(collisionRuns,['A','B'],'composite queue keys must not collide when task IDs contain delimiter-like text');
 console.log('PASS reused gallery task IDs isolate queue and pause state by generation');

 const taskWide=Q.create(),wideGates={A10:deferred(),A11:deferred(),B10:deferred(),B11:deferred()},wideStarts=[];
 const wideEntry=(generation,engineId)=>({taskId:'task-wide',generation,engineId,isCurrent:()=>true,
  run:async({isCancelled})=>{wideStarts.push(engineId);await wideGates[engineId].promise;if(isCancelled())throw Object.assign(Error('cancelled'),{code:'TASK_CANCELLED'});}});
 taskWide.enqueue(wideEntry(10,'A10'));taskWide.enqueue(wideEntry(11,'A11'));await tick();
 taskWide.pause('task-wide');
 taskWide.enqueue(wideEntry(10,'B10'));taskWide.enqueue(wideEntry(11,'B11'));await tick();
 A.deepEqual(wideStarts,['A10','A11'],'task-wide pause must freeze pending entries in every active generation');
 A.equal(taskWide.snapshot('task-wide').paused,true);
 A.deepEqual(taskWide.snapshot('task-wide').pending,['B10','A10','B11','A11'],'snapshot lists queued entries before active workers within each generation');
 taskWide.resume('task-wide');await tick();
 A.deepEqual(wideStarts,['A10','A11','B10','B11'],'task-wide resume must pump every generation');
 let allIdle=false;const allIdlePromise=taskWide.waitForIdle('task-wide').then(()=>{allIdle=true;});
 const wideCancel=taskWide.cancel('task-wide');
 A.deepEqual(wideCancel,{accepted:true,pending:4,active:true,engineIds:['A10','B10','A11','B11']},
  'task-wide cancel must invalidate every active generation');
 for(const id of ['A11','B11'])wideGates[id].resolve();await tick();
 A.equal(allIdle,false,'task-wide waitForIdle must still wait for older generation work');
 for(const id of ['A10','B10'])wideGates[id].resolve();
 await allIdlePromise;
 A.equal(allIdle,true);
 A.equal(taskWide.snapshot('task-wide').pending.length,0);
 console.log('PASS task-wide pause/resume/cancel/snapshot/waitForIdle cover all generations without orphaning old workers');
 for(const mode of ['cancel','cancelPending']){
  const orphan=Q.create();
  orphan.pause('pre-enqueue-task',7);
  A.equal(orphan.snapshot('pre-enqueue-task',7).paused,false,'pause intent without a queue is retained for future enqueue');
  const result=mode==='cancel'?orphan.cancel('pre-enqueue-task',7):orphan.cancelPending('pre-enqueue-task',7);
  A.equal(mode==='cancel'?result.accepted:false,false,'cancelling an absent queue does not claim active work was cancelled');
  orphan.enqueue({taskId:'pre-enqueue-task',generation:7,engineId:'AFTER-CANCEL',isCurrent:()=>true,run:async()=>{}});
  A.equal(orphan.snapshot('pre-enqueue-task',7).paused,false,'cancel must clear orphaned generation pause intent before future enqueue');
  await orphan.waitForIdle('pre-enqueue-task',7);
 }
 const taskWideOrphan=Q.create();taskWideOrphan.pause('pre-enqueue-wide');
 A.equal(taskWideOrphan.cancel('pre-enqueue-wide').accepted,false);
 taskWideOrphan.enqueue({taskId:'pre-enqueue-wide',generation:8,engineId:'AFTER-WIDE-CANCEL',isCurrent:()=>true,run:async()=>{}});
 A.equal(taskWideOrphan.snapshot('pre-enqueue-wide',8).paused,false,'task-wide cancel clears pause intent even before any generation queue exists');
 await taskWideOrphan.waitForIdle('pre-enqueue-wide',8);
 console.log('PASS cancelling absent queues clears stale generation and task-wide pause intents');
 for(const cancelAt of ['immediate','submitted-callback']){
  const lifecycle=[];let invoked=0,currentChecks=0,guarded;
  guarded=Q.create({onChange:event=>{
   lifecycle.push(event);
   if(cancelAt==='submitted-callback'&&event.phase==='submitted')guarded.cancel('cancel-before-run',4);
  }});
  guarded.enqueue({taskId:'cancel-before-run',generation:4,engineId:'NEVER-START',isCurrent:()=>{currentChecks++;return true;},run:async()=>{invoked++;}});
  if(cancelAt==='immediate')guarded.cancel('cancel-before-run',4);
  await guarded.waitForIdle('cancel-before-run',4);
  A.equal(invoked,0,'cancellation before the launch microtask must prevent invoking worker side effects');
  A.equal(currentChecks,1,'cancelled-before-start work must not repeat the external current-generation check in the launch microtask');
  A.ok(!lifecycle.some(event=>event.phase==='started'),'a cancelled-before-start job must not emit started');
  A.ok(lifecycle.some(event=>event.phase==='cancelled'&&event.notStarted===true),'pre-start cancellation must publish a terminal cancellation');
 }
 console.log('PASS cancellation epoch fences worker invocation before side effects');
 const galleryRunning=Persistent.galleryInput({taskId:'gallery-task-1',createdAt:100,updatedAt:120,running:true,engineStatuses:{one:{status:'searching'},two:{status:'done'}}});
 A.equal(galleryRunning.status,'interrupted','worker-owned running gallery must never be indexed as replayable running work');
 A.equal(galleryRunning.requiresUserAction,true,'interrupted gallery requires explicit user action');
 A.equal(galleryRunning.progress.completed,1);
 A.equal(galleryRunning.progress.total,2);
 const indexed=Persistent.make(galleryRunning,'worker-1',120);
 A.equal(indexed.workerId,null,'interrupted gallery index must not retain a worker lease');
 A.equal(indexed.lastError,'GALLERY_INTERRUPTED:UNKNOWN','missing recovery checkpoint phase is explicitly classified as unknown');
 const queued=Persistent.galleryInput({taskId:'gallery-task-queued',createdAt:101,updatedAt:121,running:false,engineStatuses:{one:{status:'queued'},two:{status:'done'}}});
 A.equal(queued.status,'interrupted','queued engine work cannot be mistaken for a completed gallery');
 A.equal(queued.requiresUserAction,true);
 const unknown=Persistent.galleryInput({taskId:'gallery-task-unknown',createdAt:102,updatedAt:122,running:false,engineStatuses:{one:{status:'future-state'}}});
 A.equal(unknown.status,'interrupted','unknown engine states fail closed');
 const failedTerminal=Persistent.galleryInput({taskId:'gallery-task-failed',createdAt:103,updatedAt:123,running:false,engineStatuses:{one:{status:'failed'}}});
 A.equal(failedTerminal.status,'done','terminal failed engines are not replayed automatically');
 console.log('PASS MV3 gallery restart is indexed as interrupted, never auto-replayed');
 console.log('PASS queued and unknown engine states fail closed; terminal failures do not replay');
 console.log('PASS throwing current-generation fence fails closed without wedging manager submission');
 console.log('TOTAL 13/13 PASS');
})().catch(error=>{console.error(error);process.exitCode=1;});
