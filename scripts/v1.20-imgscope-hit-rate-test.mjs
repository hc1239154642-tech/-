import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const bg=readFileSync(new URL("../background.js",import.meta.url),"utf8");
const bugs=require("../diagnostic-bugchain.js");
const start=bg.indexOf("function recordEngineDiagnostic(entry) {");
const end=bg.indexOf("chrome.runtime.onConnect.addListener(",start);
assert.ok(start>0&&end>start);
const store={diagnosticLogs:[],engineHealth:{}};
const chrome={storage:{local:{
 get:async keys=>Object.fromEntries(keys.map(key=>[key,store[key]])),
 set:async update=>Object.assign(store,update)
}}};
const recorder=vm.runInNewContext(bg.slice(start,end)+"\nrecordEngineDiagnostic",{
 chrome,console,Promise,Date,Math,Number,String,JSON,
 navigator:{userAgent:"Chrome/135.0.0.0"},
 crypto:{randomUUID:()=>String(store.diagnosticLogs.length+1)},
 diagnosticQueue:Promise.resolve()
});
const entry=(status,count,diagnosis)=>({
 taskId:"task-fixture",engineId:"bing-visual",engineName:"Bing Visual",
 stage:"MERGED",status,count,diagnosis,durationMs:150,
 searchStrategy:"adaptive-direct",metrics:{parsed:count+2,merged:count}
});
await recorder(entry("success",0,"RESULT_PARSE_EMPTY"));
assert.equal(store.diagnosticLogs[0].status,"no-results");
assert.equal(store.engineHealth["bing-visual"].successes,0);
await recorder(entry("success",4,"OK"));
assert.equal(store.diagnosticLogs[0].status,"success");
assert.equal(store.engineHealth["bing-visual"].successes,1);
await recorder(entry("partial",2,"OK"));
assert.equal(store.diagnosticLogs[0].status,"partial");
assert.equal(store.engineHealth["bing-visual"].successes,1);
await recorder(entry("failed",0,"RESULT_PARSE_EMPTY"));
assert.equal(store.diagnosticLogs[0].status,"failed");
assert.equal(store.engineHealth["bing-visual"].attempts,4);
assert.equal(store.engineHealth["bing-visual"].successes,1);
assert.equal(store.engineHealth["bing-visual"].totalResults,6);
assert.deepEqual(store.diagnosticLogs.slice(0,4).map(x=>x.status),
 ["failed","partial","success","no-results"]);
console.log("PASS hit-rate semantics: 0 new images is not success; partial photo results remain distinct");

const all=bugs.buildReport({logs:store.diagnosticLogs,events:[],
 taskId:"task-fixture",version:"1.19.32"});
assert.equal(all.summary.engineChains,1);
assert.equal(all.summary.diagnosticLogs,4);
assert.ok(all.chains[0].timeline.some(e=>e.status==="no-results"));
assert.equal(all.healthScope,"omitted-for-task");
assert.deepEqual(all.health,{});
console.log("PASS hit-rate semantics: no-results status survives privacy-safe bug-chain export");

assert.ok(bg.includes('stage,status:added>0?(engineStatuses[engine.id].status==="partial"?"partial":"success"):"no-results"'));
assert.ok(bg.includes('status:added>0?(statuses[engine.id].status==="partial"?"partial":"success"):"no-results"'));
assert.ok(bg.includes('status:recoveredAdded>0?"success":"no-results"'));
assert.ok(bg.includes('durationMs:Date.now()-startedAt,count:added,'));
assert.ok(!bg.includes('stage:"batch-search",status:"success",durationMs:Date.now()-startedAt,count:parsed'));
console.log("PASS hit-rate semantics: main, batch, Yandex recovery and diagnostics use new-image count");
store.engineHealth["google-lens"]={
 engineName:"Google Lens",attempts:8,successes:8,totalResults:0,
 totalDurationMs:8000,firstResultSamples:0,totalFirstResultMs:0,
 lastSuccessAt:Date.now()-1000
};
await recorder({...entry("no-results",0,"RESULT_PARSE_EMPTY"),engineId:"google-lens",engineName:"Google Lens"});
const legacy=store.engineHealth["google-lens"];
assert.equal(legacy.legacyBeforeHitPolicy.attempts,8);
assert.equal(legacy.legacyBeforeHitPolicy.successes,8);
assert.equal(legacy.attempts,1);
assert.equal(legacy.successes,0);
assert.equal(legacy.hitPolicyVersion,"actual-added-v1");
assert.equal(store.diagnosticLogs[0].hitPolicyVersion,"actual-added-v1");
console.log("PASS hit-rate migration: preserve legacy counters but restart accurate image-hit denominator");

const scheduler=require("../adaptive-search-scheduler.js");
assert.equal(scheduler.normalize({status:"no-results",count:0}),"neutral");
assert.equal(scheduler.normalize({status:"partial",count:2}),"neutral");
assert.equal(scheduler.normalize({status:"success",count:0}),"neutral");
assert.equal(scheduler.normalize({status:"success",count:5}),"positive");
console.log("PASS adaptive scheduling: failed/partial/empty page loads cannot inflate positive engine evidence");

const diagnostics=readFileSync(new URL("../diagnostics.js",import.meta.url),"utf8");
const diagHtml=readFileSync(new URL("../diagnostics.html",import.meta.url),"utf8");
assert.ok(diagnostics.includes("实际图片命中率"));
assert.ok(diagnostics.includes("旧口径统计已分离"));
assert.ok(diagnostics.includes("执行完成 · 无图片命中"));
assert.ok(diagHtml.includes('value="no-results"')&&diagHtml.includes('value="partial"'));
console.log("PASS diagnostics UI: current-hit percentage and past inflated statistics separately labeled");

