const {test}=require("node:test"),assert=require("node:assert/strict");
const A=require("../adaptive-search-scheduler.js");
test("invalid initial limits never stall or skip engines",{timeout:5000},async()=>{
 for(const value of [NaN,Infinity,-Infinity,undefined,null,"2",0,-1,1,1.5,2,2.9,3,100])for(const method of ["runWaves","runProgressive"]){
  const x=await A[method]([{id:"a"},{id:"b"},{id:"c"}],{initialLimit:value,onWave:async()=>({outcome:"neutral"})});
  assert.equal(x.completed.length,3);assert.ok(Number.isInteger(x.finalLimit)&&x.finalLimit>=1&&x.finalLimit<=3);
 }
});

test("M02 history: duplicate IDs and unrelated prefixes cannot distort evidence",()=>{
 const now=1700000000000,dup={id:"one",engineId:"a",createdAt:now,status:"failed",diagnosis:"PAGE_LOAD_TIMEOUT"};
 assert.equal(A.evidence([dup,dup],["a"],now).directLimit,2);
 const rows=Array.from({length:120},(_,i)=>({id:"x"+i,engineId:"unrelated",createdAt:now,status:"success",count:1}));
 rows.push({id:"target",engineId:"a",createdAt:now-1,status:"success",count:1});
 assert.equal(A.evidence(rows,["a"],now).reports[0].positive,1);
 for(const bad of [null,"1700000000000",Infinity,NaN,now+1,now-15*86400000]){
  assert.equal(A.evidence([{...dup,createdAt:bad}],["a"],now).reports[0].events.length,0);
 }
});
test("M02 evidence classification: finite counts, cancellation, access and URL noise",()=>{
 for(const count of [Infinity,NaN,"5",-1,0])assert.equal(A.normalize({status:"success",count}),"neutral");
 assert.equal(A.normalize({status:"failed",error:"SEARCH_TAB_REMOVED"}),"neutral");
 assert.equal(A.normalize({status:"failed",error:"ACCESS_BLOCKED"}),"site-blocked");
 assert.equal(A.normalize({status:"failed",error:"https://example.test/timeout"}),"other-failure");
});
test("M02 one congestion event lowers concurrency only once",async()=>{
 const limits=[];
 await A.runProgressive(["a","b","c","d"].map(id=>({id})),{initialLimit:3,onWave:async e=>({outcome:e.id==="a"?"congestion":"neutral"}),onProgress:p=>limits.push(p.nextLimit)});
 assert.deepEqual(limits,[2,2,2,2]);
});
test("M02 progress callback cannot hold network slots; notifications remain ordered",async()=>{
 let release;const gate=new Promise(r=>release=r),started=[],notifications=[];
 const job=A.runProgressive(["a","b","c"].map(id=>({id})),{initialLimit:2,onWave:async e=>{started.push(e.id);return {outcome:"neutral"}},onProgress:async p=>{notifications.push(p.completed);await gate;}});
 for(let i=0;i<20;i++)await Promise.resolve();
 try{assert.deepEqual(started,["a","b","c"]);assert.deepEqual(notifications,[1]);}finally{release();}
 const result=await job;assert.equal(result.completed.length,3);assert.deepEqual(notifications,[1,2,3]);
});
test("M02 progressive success credit resets and failures remain isolated",async()=>{
 const limits=[],jobs=Array.from({length:8},(_,i)=>({id:String(i)}));
 const result=await A.runProgressive(jobs,{initialLimit:1,onWave:async e=>{if(e.id==="2")throw Error("fixture");return {outcome:"positive"}},onProgress:p=>limits.push(p.nextLimit)});
 assert.equal(result.completed.length,8);assert.equal(result.completed.filter(x=>x.outcome==="other-failure").length,1);
 assert.deepEqual(limits,[1,2,2,2,3,3,3,3]);assert.ok(result.maxObservedConcurrency<=3);
});

test("M02 same domain is serial while other domains proceed; no engine omitted",async()=>{
 let release;const gate=new Promise(r=>release=r),started=[],active=new Set();
 const jobs=[{id:"a",host:"one"},{id:"b",host:"one"},{id:"c",host:"two"},{id:"d",host:"three"}];
 const job=A.runProgressive(jobs,{initialLimit:3,domainKey:e=>e.host,onWave:async e=>{
  assert.ok(!active.has(e.host));active.add(e.host);started.push(e.id);
  if(e.id==="a")await gate;active.delete(e.host);return {outcome:"neutral"};
 }});
 for(let i=0;i<20;i++)await Promise.resolve();
 try{assert.deepEqual(started,["a","c","d"]);}finally{release();}
 const result=await job;assert.deepEqual(started,["a","c","d","b"]);assert.equal(result.completed.length,4);assert.deepEqual(result.skipped,[]);
});
test("M02 cancel queued work and wait for in-flight worker before completing",async()=>{
 let current=true,release;const gate=new Promise(r=>release=r),started=[];
 const job=A.runProgressive(["a","b","c","d"].map(id=>({id})),{initialLimit:2,isCurrent:()=>current,onWave:async e=>{started.push(e.id);await gate;return {outcome:"neutral"};}});
 current=false;release();const result=await job;
 assert.deepEqual(started,["a","b"]);assert.deepEqual(result.skipped,["c","d"]);assert.equal(result.completed.length,2);assert.equal(result.stopped,true);
 const cancelled=await A.runProgressive([{id:"x"}],{isCurrent:()=>false,onWave:async()=>{throw Error("must not start")}});
 assert.deepEqual(cancelled.skipped,["x"]);assert.equal(cancelled.completed.length,0);
});
test("M02 actual background wires per-task direct domain and both lane cancellation guards",()=>{
 const bg=require("node:fs").readFileSync("background.js","utf8");
 assert.ok(bg.includes("domainKey:directDomain,isCurrent:taskCurrent"));
 assert.ok(bg.includes("if(!taskCurrent())return;\n    try{await searchEngine(engine);}"));
 assert.ok(bg.includes("if(!taskCurrent()){collectorGroups.delete(taskId);return"));
});

test("M02 stress matrix preserves all jobs and domain/global limits",{timeout:10000},async()=>{
 for(const size of [0,1,2,3,5,10,30,66,104])for(const hosts of [1,2,5])for(const limit of [1,2,3])for(const mode of ["neutral","positive","mixed"]){
  const jobs=Array.from({length:size},(_,i)=>({id:String(i),host:String(i%hosts)}));
  let active=0,peak=0;const domains=new Set(),seen=[];
  const result=await A.runProgressive(jobs,{initialLimit:limit,domainKey:e=>e.host,onWave:async e=>{
   assert.ok(!domains.has(e.host));domains.add(e.host);peak=Math.max(peak,++active);seen.push(e.id);await Promise.resolve();domains.delete(e.host);active--;
   return {outcome:mode==="mixed"?(Number(e.id)%5===0?"congestion":"positive"):mode};
  }});
  assert.equal(result.completed.length,size);assert.equal(new Set(seen).size,size);assert.ok(peak<=3);
  assert.ok(result.completed.every(x=>!x.error));
 }
});
