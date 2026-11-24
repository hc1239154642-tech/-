import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const source=readFileSync(new URL("../background.js",import.meta.url),"utf8");
const start=source.indexOf("async function runConcurrent(items, limit, worker) {");
const end=source.indexOf("// Serialize writes per active task",start);
assert.ok(start>=0&&end>start,"concurrency executor must be present");
const runner=vm.runInNewContext(source.slice(start,end)+"\nrunConcurrent");
let active=0,max=0,completed=[];
await runner([1,2,3,4,5,6],2,async item=>{
 active++;max=Math.max(max,active);
 await new Promise(resolve=>setTimeout(resolve,3));
 completed.push(item);active--;
});
assert.equal(max,2,"direct search cap must be two simultaneous engines");
assert.deepEqual(completed.sort((a,b)=>a-b),[1,2,3,4,5,6]);
active=0;max=0;
await runner([1,2,3],1,async()=>{active++;max=Math.max(max,active);await Promise.resolve();active--;});
assert.equal(max,1,"upload lane must be serial");
let succeeded=0;
await runner([1,2,3],2,async item=>{if(item===2)throw Error("SIMULATED_ENGINE_FAILURE");succeeded++;}).then(
 ()=>assert.fail("runner should surface unexpected uncaught worker exceptions"),
 ()=>{});
assert.ok(succeeded>=1,"worker failures should not undo successful engines");
assert.ok(source.includes("JingSouAdaptiveSearch.runProgressive(ordered"),"direct search must use adaptive bounded slot scheduler");
assert.ok(source.includes("JingSouAdaptiveSearch.evidence(diagnosticLogs"),"schedule must derive from local diagnostics");
assert.ok(source.includes("await runConcurrent(uploadEngines,1,searchEngine)"));
assert.ok(source.indexOf("JingSouAdaptiveSearch.runProgressive(ordered")<
  source.indexOf("await runConcurrent(uploadEngines,1,searchEngine)"),
  "uploads must run after adaptive direct slots");
assert.doesNotMatch(source,/runConcurrent\(uploadEngines,\s*3/);
assert.ok(source.includes("const runCustomSearch = () =>"),"custom website workflow should be deferred");
assert.ok(source.indexOf("const customResult=await runCustomSearch()")>
 source.indexOf("await runConcurrent(uploadEngines,1,searchEngine)"),
 "custom reverse sites must wait for built-in lane");
assert.ok(source.indexOf("const customResult=await runCustomSearch()")<
 source.indexOf("await chrome.tabGroups.update(completedGroupId,{collapsed:true})"),
 "tab groups should collapse only after all engines finish");
assert.ok(source.includes("collapsed: false"),"new working search tabs should not immediately collapse");
assert.ok(source.includes("queueSearchUpload(() => handoffTrustedUpload("),"trusted upload must stay in serial queue");
assert.ok(source.includes("await publish(true);"),"partial results need incremental publication");
assert.ok(source.includes('pageLoadWarning:"PAGE_LOAD_TIMEOUT"'),"timeouts must remain visible instead of being silently accepted as loaded");
assert.ok(source.includes('const pageLoadCompleted=await waitForTabReady('),"readiness checks need a timeout/ready distinction");
console.log("PASS v1.19.32 multi-engine: adaptive direct slots, serial uploads, deferred custom engines and no early group collapse.");
