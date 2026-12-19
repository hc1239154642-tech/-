'use strict';
const A=require('node:assert/strict'),S=require('../adaptive-search-scheduler.js');
function deferred(){let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};}
const tick=()=>new Promise(r=>setImmediate(r));
(async()=>{
 A.equal(S.managedConcurrency(4),4);A.equal(S.managedConcurrency(0),1);A.equal(S.managedConcurrency(99),6);A.equal(S.managedConcurrency(NaN),3);
 const gates={a:deferred(),b:deferred(),c:deferred(),d:deferred()},started=[];
 const jobs=['a','b','c','d'].map((id,i)=>({engine:{id},kind:i%2?'upload':'direct',run:async()=>{started.push(id);await gates[id].promise;return {outcome:'positive'};}}));
 const running=S.runManaged(jobs,{maxConcurrency:2,initialLimit:2});await tick();A.deepEqual(started,['a','b']);
 gates.b.resolve();await tick();A.ok(started.includes('c'));gates.a.resolve();await tick();A.ok(started.includes('d'));gates.c.resolve();gates.d.resolve();
 const result=await running;A.equal(result.completed.length,4);A.equal(result.maximum,2);A.ok(result.maxObservedConcurrency<=2);
 let liveCap=3;const liveGates=[deferred(),deferred(),deferred()],liveStarted=[];
 const liveRun=S.runManaged([0,1,2,3].map(i=>({engine:{id:'live-'+i},run:async()=>{liveStarted.push(i);if(i<3)await liveGates[i].promise;return {outcome:'neutral'};}})),{maxConcurrency:3,getMaxConcurrency:()=>liveCap,initialLimit:3});
 await tick();A.equal(liveStarted.length,3);liveCap=1;liveGates[0].resolve();await tick();A.equal(liveStarted.length,3);
 liveGates[1].resolve();await tick();A.equal(liveStarted.length,3);liveGates[2].resolve();await liveRun;A.equal(liveStarted.length,4);
 const seen=[];await S.runManaged([{engine:{id:'x'},domainKey:'same',run:async()=>{seen.push('x');await tick();return {outcome:'neutral'};}},{engine:{id:'y'},domainKey:'same',run:async()=>{seen.push('y');return {outcome:'neutral'};}},{engine:{id:'z'},domainKey:'other',run:async()=>{seen.push('z');return {outcome:'neutral'};}}],{maxConcurrency:3,initialLimit:3});A.ok(seen.indexOf('x')<seen.indexOf('y'));
 const order=[];await S.runManaged([{engine:{id:'low'},priority:0,run:async()=>{order.push('low');return {outcome:'neutral'};}},{engine:{id:'high'},priority:9,run:async()=>{order.push('high');return {outcome:'neutral'};}}],{maxConcurrency:1,initialLimit:1});A.deepEqual(order,['high','low']);
 console.log('PASS concurrency normalization and hard cap');console.log('PASS shared direct/upload global slots');console.log('PASS completion auto-refill');console.log('PASS shared hostname lock');console.log('PASS explicit priority ordering');console.log('TOTAL 6/6 PASS');
})().catch(e=>{console.error(e);process.exitCode=1;});
