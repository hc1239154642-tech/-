import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
const require=createRequire(import.meta.url);
const scheduler=require("../adaptive-search-scheduler.js");
const started=[],releases=new Map(),completed=[];
let active=0,maxActive=0;
const jobs=["slow","fast","third","fourth"].map(id=>({id}));
const work=scheduler.runProgressive(jobs,{
 initialLimit:2,
 onWave:async engine=>{
  active++;maxActive=Math.max(maxActive,active);
  started.push(engine.id);
  const res=await new Promise(resolve=>releases.set(engine.id,resolve));
  active--;return res;
 },
 onProgress:async event=>completed.push({finished:event.results[0].engineId,
  count:event.completed,limit:event.nextLimit})
});
const tick=async()=>{for(let i=0;i<6;i++)await new Promise(setImmediate)};
await tick();
assert.deepEqual(started,["slow","fast"]);
releases.get("fast")({outcome:"positive"});
await tick();
assert.ok(started.includes("third"),"third direct engine must start before slow first engine ends");
assert.equal(started.includes("fourth"),false);
releases.get("third")({outcome:"congestion"});
await tick();
assert.ok(maxActive<=2,"never exceed initial direct-engine cap");
releases.get("slow")({outcome:"neutral"});
await tick();
assert.ok(started.includes("fourth"));
releases.get("fourth")({outcome:"positive"});
const result=await work;
assert.equal(result.completed.length,4);
assert.ok(result.maxObservedConcurrency<=3);
assert.ok(maxActive<=2);
assert.equal(completed.length,4);
assert.deepEqual(new Set(result.completed.map(x=>x.engineId)),new Set(jobs.map(x=>x.id)));
console.log("PASS RC5.1: first slow engine does not stall third engine when fast second slot finishes");
console.log("PASS RC5.1: 1–3 bounded direct concurrency, all engines returned once, uploads unaffected");

const empty=await scheduler.runProgressive([],{onWave:async()=>({outcome:"positive"})});
assert.equal(empty.completed.length,0);
const errors=await scheduler.runProgressive([{id:"bad"},{id:"ok"}],{
 initialLimit:1,
 onWave:async e=>{if(e.id==="bad")throw Error("private https://secret.test/token");return {outcome:"positive"}}
});
assert.equal(errors.completed.length,2);
assert.equal(errors.completed[0].outcome,"other-failure");
assert.equal(errors.completed[1].outcome,"positive");
const bg=readFileSync(new URL("../background.js",import.meta.url),"utf8");
assert.ok(bg.includes("await JingSouAdaptiveSearch.runProgressive(ordered,{"));
assert.ok(bg.includes("await runConcurrent(uploadEngines,1,searchEngine);"),
 "site upload must remain serial and separate from direct-engine schedule");
console.log("PASS RC5.1: engine failure isolated, no upload parallelism regression");
