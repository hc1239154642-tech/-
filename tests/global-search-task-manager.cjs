'use strict';
const A=require('node:assert/strict');
const S=require('../adaptive-search-scheduler.js');
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const job=(id,kind,run,priority=0)=>({engine:{id},kind,priority,run});
(async()=>{
 const manager=S.createGlobalManager({maxConcurrency:1,kindMaxConcurrency:{keyword:1,upload:1}});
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
 console.log('TOTAL 5/5 PASS (test source; native Node execution NOT_RUN)');
})().catch(error=>{console.error(error);process.exitCode=1;});
