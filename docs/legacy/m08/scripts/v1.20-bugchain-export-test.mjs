import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const require=createRequire(import.meta.url);
const bug=require("../diagnostic-bugchain.js");
const secret="sensitive-query-token";
const taskA="task-a-20261124",taskB="task-b-20261124";
const now=Date.now();
const events=[
 {taskId:taskA,engineId:"bing-visual",createdAt:now-8000,stage:"INIT",status:"pending",count:0},
 {taskId:taskA,engineId:"bing-visual",createdAt:now-7000,stage:"PAGE_LOADED",status:"searching",count:0},
 {taskId:taskA,engineId:"bing-visual",createdAt:now-6000,stage:"PAGE_COLLECTION_FAILED",
  status:"failed",error:"https://img.example/private.png?key="+secret,count:0},
 {taskId:taskA,engineId:"yandex",createdAt:now-5500,stage:"INIT",status:"pending",count:0},
 {taskId:taskA,engineId:"yandex",createdAt:now-4900,stage:"MERGED",status:"done",count:8},
 {taskId:taskB,engineId:"bing-visual",createdAt:now-4500,stage:"MERGED",status:"done",count:15},
 {taskId:taskA,engineId:"bing-visual",createdAt:now-4400,
  stage:"https://secret.example/private/path?token="+secret,
  status:"danger-status-"+secret,errorCode:"AUTH "+secret}
];
const logs=[
 {taskId:taskA,engineId:"bing-visual",createdAt:now-5900,stage:"PAGE_COLLECTION_FAILED",
  status:"failed",durationMs:2500,count:0,error:"https://private.example/x.jpg?query="+secret,
  metrics:{parsed:0,merged:0,rawImages:10,firstResultMs:0,
   sourceUrl:"https://private.example",uploadedImage:"data:image/png;base64,SECRET"}},
 {taskId:taskA,engineId:"yandex",createdAt:now-4800,stage:"MERGED",
  status:"success",durationMs:3200,count:8,metrics:{parsed:8,merged:8}},
 {taskId:taskB,engineId:"bing-visual",createdAt:now-4200,stage:"MERGED",status:"success",count:15}
];
const health={"bing-visual":{engineName:"Bing Visual",attempts:3,successes:2,
 totalResults:12,lastError:"https://private.example/secret?search="+secret,
 cookies:"data:image/png;base64,SECRET"}};
const all=bug.buildReport({events,logs,health,version:"1.19.32"});
assert.equal(all.schema,"jingsou-bugchain-v1");
assert.equal(all.summary.tasks,2);
assert.equal(all.summary.engineChains,3);
assert.equal(all.summary.failures,1);
assert.equal(all.chains.length,3);
const filtered=bug.buildReport({events,logs,health,taskId:taskA,version:"1.19.32"});
assert.equal(filtered.summary.tasks,1);
assert.equal(filtered.summary.engineChains,2);
assert.equal(filtered.healthScope,"omitted-for-task");
assert.deepEqual(filtered.health,{});
assert.equal(all.healthScope,"all-time-aggregate");
const failed=filtered.chains.find(x=>x.engineId==="bing-visual");
assert.ok(failed);
assert.equal(failed.failureStage,"PAGE_COLLECTION_FAILED");
assert.equal(failed.errorCode,"PAGE_COLLECTION_FAILED");
assert.ok(failed.timeline.every((entry,i,arr)=>!i||entry.createdAt>=arr[i-1].createdAt));
assert.ok(failed.fingerprint.includes("bing-visual_PAGE_COLLECTION_FAILED"));
assert.equal(bug.normalizeEvent(events[6]).stage,"UNKNOWN_STAGE");
assert.equal(bug.normalizeEvent(events[6]).status,"unknown");
assert.equal(bug.normalizeEvent(events[6]).errorCode,"ERROR_MESSAGE_REDACTED");
assert.equal(filtered.version,"1.19.32");
const payload=JSON.stringify(filtered);
for(const forbidden of [secret,"https://","private.example","data:image","sourceUrl","uploadedImage","cookies","lastError"]){
 assert.ok(!payload.includes(forbidden),"Bug chain JSON leaked sensitive data: "+forbidden);
}
assert.deepEqual(bug.metrics({parsed:7,url:"https://private",query:"private"}),
 {parsed:7});
console.log("PASS v1.20 bug-chain exporter: grouping, stage order, fingerprint and strict privacy");

// Exercise the actual background writer with a bounded local storage adapter.
const source=readFileSync(new URL("../background.js",import.meta.url),"utf8");
const start=source.indexOf("let bugTraceQueue=Promise.resolve();");
const end=source.indexOf("const collectorGroups =",start);
assert.ok(start>=0&&end>start,"phase trace writer must exist in production service worker");
const store={diagnosticTraceEvents:[]};
const chrome={storage:{local:{
 get:async key=>({[key]:store[key]}),
 set:async next=>Object.assign(store,next)
}}};
const recorder=vm.runInNewContext(source.slice(start,end)+"\nrecordBugTraceBatch",{
 chrome,JingSouBugChain:bug,Date,Promise,Number,console
});
await recorder([{createdAt:now,taskId:taskA,engineId:"bing-visual",
 stage:"PAGE_COLLECTION_FAILED",status:"failed",count:0,
 errorCode:"https://secret.example/"+secret}]);
assert.equal(store.diagnosticTraceEvents.length,1);
assert.equal(store.diagnosticTraceEvents[0].errorCode,"PAGE_COLLECTION_FAILED");
assert.ok(!JSON.stringify(store).includes(secret));
for(let i=0;i<8;i++){
 await recorder(Array.from({length:150},(_,j)=>({
  createdAt:now+i*150+j,taskId:"task-"+i,engineId:"engine-"+j,
  stage:"SEARCHING",status:"searching",count:j
 })));
}
assert.equal(store.diagnosticTraceEvents.length,bug.LIMIT_EVENTS);
const stale=now-31*24*60*60*1000;
store.diagnosticTraceEvents.push({createdAt:stale,taskId:"stale",engineId:"old",stage:"INIT",status:"pending"});
await recorder([{createdAt:now+3000,taskId:taskA,engineId:"bing-visual",stage:"MERGED",status:"done",count:2}]);
assert.ok(store.diagnosticTraceEvents.every(x=>x.createdAt>=now-30*24*60*60*1000));
assert.ok(store.diagnosticTraceEvents.length<=bug.LIMIT_EVENTS);
assert.ok(source.includes("const traceFingerprints=new Map()"));
assert.ok(source.includes("if(changes.length)void recordBugTraceBatch(changes)"));
assert.ok(source.includes('stage:"RETRY_STARTED"'));
assert.ok(source.includes('stage:"RETRY_BATCH_PUBLISHED"'));
assert.ok(source.includes('stage:"RETRY_REPLACED"'));
assert.ok(source.includes('stage:"RETRY_ROLLED_BACK"'));
assert.ok(source.includes('"CONTINUATION_STARTED":"EXISTING_RESULTS_STARTED"'));
assert.ok(source.includes('stage:"CONTINUATION_PAGE"'));
assert.ok(source.includes('stage:"CONTINUATION_DONE"'));
assert.ok(source.includes('stage:"CONTINUATION_FAILED"'));
assert.ok(source.includes('stage:"CONTINUATION_STOPPED"'));

console.log("PASS v1.20 bug-chain writer: 30-day/1000-record bound, no raw URLs and deduplicated stage wiring");

const diag=readFileSync(new URL("../diagnostics.js",import.meta.url),"utf8");
const gallery=readFileSync(new URL("../gallery.js",import.meta.url),"utf8");
const diagHtml=readFileSync(new URL("../diagnostics.html",import.meta.url),"utf8");
const galleryHtml=readFileSync(new URL("../gallery.html",import.meta.url),"utf8");
assert.ok(diag.includes('$("#exportBugChain").addEventListener("click", exportBugChain)'));
assert.ok(diag.includes("JingSouBugChain.buildReport"));
assert.ok(diag.includes("JingSouBugChain.normalizeLog"));
assert.ok(diag.includes("diagnosticTraceEvents:[]"));
assert.ok(gallery.includes('$("#exportCurrentBugChain").addEventListener("click",exportCurrentBugChain)'));
assert.ok(gallery.includes("JingSouBugChain.buildReport"));
assert.ok(diagHtml.includes('id="exportBugChain"')&&diagHtml.includes('id="bugTaskFilter"'));
assert.ok(galleryHtml.includes('id="exportCurrentBugChain"'));
assert.ok(diagHtml.includes('<script src="diagnostic-bugchain.js"></script>'));
assert.ok(galleryHtml.includes('<script src="diagnostic-bugchain.js"></script>'));
assert.ok(!gallery.includes("JSON.stringify(state.images)")&&
 !gallery.includes("JSON.stringify(state.searchValue)"));
console.log("PASS bug-chain UI wiring: diagnostics and gallery export separate from eight sidebar buttons");
