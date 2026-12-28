'use strict';
const A=require('node:assert/strict'),S=require('../adaptive-search-scheduler.js');
function deferred(){let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};}
const tick=()=>new Promise(r=>setImmediate(r));
const job=(id,kind,run,extra={})=>({engine:{id},kind,run,...extra});
(async()=>{
 A.equal(S.managedConcurrency(4),4);A.equal(S.managedConcurrency(0),1);A.equal(S.managedConcurrency(99),6);
 const gates=Array.from({length:6},deferred),started=[];
 const capJobs=[...Array.from({length:4},(_,i)=>job('k'+i,'keyword',async()=>{started.push('k'+i);await gates[i].promise;return {outcome:'neutral'};})),
  ...Array.from({length:2},(_,i)=>job('u'+i,'upload',async()=>{started.push('u'+i);await gates[i+4].promise;return {outcome:'neutral'};}))];
 const capRun=S.runManaged(capJobs,{maxConcurrency:4,kindMaxConcurrency:{keyword:3,upload:1},initialLimit:4});
 await tick();A.equal(started.length,4);A.equal(started.filter(x=>x[0]==='k').length,3);A.equal(started.filter(x=>x[0]==='u').length,1);
 gates.forEach(x=>x.resolve());const capResult=await capRun;A.equal(capResult.completed.length,6);A.ok(capResult.maxObservedConcurrency<=4);
 console.log('PASS independent keyword/upload caps under shared global cap');
 const upGate=deferred(),hol=[];const holRun=S.runManaged([
  job('upload-1','upload',async()=>{hol.push('upload-1');await upGate.promise;return {outcome:'neutral'};}),
  job('upload-2','upload',async()=>{hol.push('upload-2');return {outcome:'neutral'};}),
  job('keyword-1','keyword',async()=>{hol.push('keyword-1');return {outcome:'neutral'};})
 ],{maxConcurrency:2,kindMaxConcurrency:{keyword:1,upload:1},initialLimit:2});
 await tick();A.ok(hol.includes('upload-1'));A.ok(hol.includes('keyword-1'));A.ok(!hol.includes('upload-2'));upGate.resolve();await holRun;
 console.log('PASS saturated upload lane does not block queued keyword work');
 const fair=[];await S.runManaged([...Array.from({length:12},(_,i)=>job('kw'+i,'keyword',async()=>{fair.push('keyword');return {outcome:'neutral'};})),job('up','upload',async()=>{fair.push('upload');return {outcome:'neutral'};})],{maxConcurrency:1,kindMaxConcurrency:{keyword:3,upload:1},initialLimit:1});
 A.ok(fair.indexOf('upload')<=1);console.log('PASS round-robin fairness prevents upload starvation');
 const priority=[];await S.runManaged([job('low-upload','upload',async()=>{priority.push('upload');return {outcome:'neutral'};},{priority:0}),job('high-keyword','keyword',async()=>{priority.push('keyword');return {outcome:'neutral'};},{priority:9})],{maxConcurrency:1,initialLimit:1});
 A.deepEqual(priority,['keyword','upload']);console.log('PASS explicit priority outranks fairness tie-break');
 let live={global:4,keyword:3,upload:2},reduced=false,liveActive=0,maxRefillActive=0;
 const liveGates=[deferred(),deferred(),deferred(),deferred()],liveStarted=[];
 const liveWork=(label,gate)=>async()=>{liveStarted.push(label);liveActive++;if(reduced)maxRefillActive=Math.max(maxRefillActive,liveActive);await gate.promise;liveActive--;return {outcome:'neutral'};};
 const liveRun=S.runManaged([...Array.from({length:4},(_,i)=>job('live-k'+i,'keyword',liveWork('k'+i,liveGates[i]))),
  ...Array.from({length:3},(_,i)=>job('live-u'+i,'upload',liveWork('u'+i,liveGates[(i+1)%4])))],
  {maxConcurrency:4,getMaxConcurrency:()=>live.global,kindMaxConcurrency:{keyword:3,upload:2},getKindMaxConcurrency:()=>({keyword:live.keyword,upload:live.upload}),initialLimit:4});
 await tick();A.equal(liveStarted.length,4);A.equal(liveActive,4);
 live={global:2,keyword:1,upload:1};reduced=true;liveGates[0].resolve();await tick();A.equal(liveStarted.length,4);A.equal(liveActive,3);
 liveGates[1].resolve();await tick();A.equal(liveStarted.length,5);A.equal(liveActive,2);
 liveGates[2].resolve();await tick();A.equal(liveStarted.length,7);A.equal(liveActive,2);A.equal(maxRefillActive,2);
 liveGates[3].resolve();const liveResult=await liveRun;A.ok(liveResult.maxObservedConcurrency<=4);
 console.log('PASS runtime per-kind and global cap reductions do not cancel active work');
 const wakeCaps=deferred(),wakeStarted=[];let wakeNow=()=>{},wakeKindCaps={keyword:1,upload:1};
 const wakeRun=S.runManaged([job('wake-1','keyword',async()=>{wakeStarted.push(1);await wakeCaps.promise;return {outcome:'neutral'};}),job('wake-2','keyword',async()=>{wakeStarted.push(2);await wakeCaps.promise;return {outcome:'neutral'};})],
  {maxConcurrency:3,kindMaxConcurrency:wakeKindCaps,getKindMaxConcurrency:()=>wakeKindCaps,initialLimit:3,registerWake:fn=>{wakeNow=fn;}});
 await tick();A.equal(wakeStarted.length,1);wakeKindCaps={keyword:2,upload:1};wakeNow();await tick();A.equal(wakeStarted.length,2);wakeCaps.resolve();await wakeRun;
 console.log('PASS live settings wake scheduler immediately when a lane cap increases');
 const congestionGate=deferred(),uploadGate=deferred(),progress=[];
 const congestionRun=S.runManaged([
  job('bad-k','keyword',async()=>({outcome:'congestion'})),
  job('hold-k1','keyword',async()=>{await congestionGate.promise;return {outcome:'neutral'};}),
  job('hold-k2','keyword',async()=>{await congestionGate.promise;return {outcome:'neutral'};}),
  job('hold-u','upload',async()=>{await uploadGate.promise;return {outcome:'neutral'};}),
  job('next-u','upload',async()=>({outcome:'neutral'}))
 ],{maxConcurrency:4,kindMaxConcurrency:{keyword:3,upload:2},initialLimit:4,onProgress:x=>progress.push(x)});
 await tick();await tick();A.ok(progress.some(x=>x.kindLimits.keyword===2&&x.kindLimits.upload===2));
 uploadGate.resolve();congestionGate.resolve();const congestionResult=await congestionRun;A.equal(congestionResult.kindLimits.upload,2);
 console.log('PASS keyword congestion reduces keyword lane without reducing upload cap');
 const globalResult=await S.runManaged([job('global','keyword',async()=>({outcome:'neutral',globalCongestion:true}))],{maxConcurrency:4,initialLimit:4});
 A.equal(globalResult.finalLimit,3);console.log('PASS explicit global congestion lowers shared capacity');
 const domain=[];await S.runManaged([job('same-a','keyword',async()=>{domain.push('a');await tick();return {outcome:'neutral'};},{domainKey:'host'}),
  job('same-b','upload',async()=>{domain.push('b');return {outcome:'neutral'};},{domainKey:'host'}),
  job('other','keyword',async()=>{domain.push('other');return {outcome:'neutral'};},{domainKey:'other'})],{maxConcurrency:3,initialLimit:3});
 A.ok(domain.indexOf('a')<domain.indexOf('b'));console.log('PASS same-host lock spans both task kinds');
 let current=true;const staleGate=deferred(),staleStarted=[];
 const staleRun=S.runManaged([job('active','keyword',async()=>{staleStarted.push('active');await staleGate.promise;return {outcome:'positive'};}),job('stale','upload',async()=>{staleStarted.push('stale');return {outcome:'positive'};})],{maxConcurrency:2,initialLimit:1,isCurrent:()=>current});
 await tick();current=false;staleGate.resolve();const staleResult=await staleRun;A.deepEqual(staleStarted,['active']);A.deepEqual(staleResult.skipped,['stale']);
 console.log('PASS stale task fence prevents queued cross-kind starts');
 A.equal(staleResult.completed.length,1);A.equal(staleResult.completed[0].engineId,'active');
 console.log('PASS completed outcomes remain preserved');
 const diagnosticManager=S.createGlobalManager({maxConcurrency:1,kindMaxConcurrency:{keyword:1,upload:1}});
 const diagnosticGroup=diagnosticManager.openTaskGroup({taskId:'readback-diagnostic',generation:1,isCurrent:()=>true});
 A.equal(diagnosticGroup.accepted,true);
 const diagnosticJob=diagnosticManager.addTaskGroupJob('readback-diagnostic',1,job('bing-visual','upload',async()=>{
  const error=Error('ENGINE_RUN_COMMIT_READBACK_MISMATCH: run-id,manager-identity');
  error.code='ENGINE_RUN_COMMIT_READBACK_MISMATCH';
  error.details=['run-id','manager-identity','evidence-refs','attempt-history','private-url'];
  throw error;
 }));
 const diagnosticOutcome=await diagnosticJob.jobPromise;
 A.equal(diagnosticOutcome.outcome,'other-failure');
 A.equal(diagnosticOutcome.errorCode,'ENGINE_RUN_COMMIT_READBACK_MISMATCH');
 A.deepEqual(diagnosticOutcome.errorDetails,['run-id','manager-identity','evidence-refs','attempt-history']);
 const diagnosticClosed=diagnosticManager.closeTaskGroup('readback-diagnostic',1);
 if(diagnosticClosed.taskPromise)await diagnosticClosed.taskPromise;
 console.log('PASS task-group scheduler preserves only allowlisted error code and readback fields');
 console.log('TOTAL 12/12 PASS (executed by Node.js in the current regression suite)');
})().catch(e=>{console.error(e);process.exitCode=1;});
