import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const background=readFileSync(new URL("../background.js",import.meta.url),"utf8");
const liveStart=background.indexOf("const continuation=await JingSouSearchContinuation.collect(workerTab.id");
const callbackStart=background.indexOf("onPage:async info=>{",liveStart);
const callbackEnd=background.indexOf("\n        }\n      });",callbackStart);
assert.ok(liveStart>0&&callbackStart>liveStart&&callbackEnd>callbackStart);
const callbackSource=background.slice(callbackStart,callbackEnd+"\n        }".length);
const prefix=[
 'let parsed=0,added=0,firstResultMs=0,firstBatchParsed=0,firstBatchAdded=0;',
 'let firstBatchCollectionMs=0,lastBatchDurationMs=0;',
 'const startedAt=Date.now()-1000,engine={id:"bing-visual"},taskId="offline";',
 'const recordBugTraceBatch=async()=>{};',
 'const collected=new Map(),engineStatuses={"bing-visual":{}};',
 'let publications=0;',
 'const appendUnmergedResult=(map,item,engineId)=>{if(map.has(item.url))return false;map.set(item.url,{...item,engineId});return true;};',
 'const publish=async()=>{publications++;};',
 'const callback=({'
].join("\n");
const suffix=[
 '}).onPage;',
 '({callback,inspect:()=>({parsed,added,firstResultMs,firstBatchParsed,firstBatchAdded,',
 'firstBatchCollectionMs,lastBatchDurationMs,publications,status:engineStatuses["bing-visual"]})});'
].join("\n");
const state=vm.runInNewContext(prefix+callbackSource+suffix,{Date,Map,Number});
await state.callback({page:1,parsed:0,newImages:[],maxPages:5,mode:"first",elapsedMs:5,pageDurationMs:5});
assert.equal(state.inspect().firstResultMs,0,"empty first page must not count as first result");
assert.equal(state.inspect().firstBatchAdded,0);
await state.callback({page:2,parsed:1,newImages:[{url:"https://img.example/a.jpg"}],
 maxPages:5,mode:"next-link",elapsedMs:25,pageDurationMs:10});
const first=state.inspect();
assert.ok(first.firstResultMs>=1000,"first actual merged image must set the stopwatch metric");
assert.equal(first.firstBatchParsed,1);
assert.equal(first.firstBatchAdded,1);
await state.callback({page:3,parsed:2,newImages:[{url:"https://img.example/a.jpg"}],
 maxPages:5,mode:"next-link",elapsedMs:40,pageDurationMs:8});
assert.equal(state.inspect().firstResultMs,first.firstResultMs,
 "a duplicate later page cannot reset first-result latency");
assert.equal(state.inspect().firstBatchAdded,1);
assert.equal(state.inspect().added,1);
assert.equal(state.inspect().publications,3);
console.log("PASS live callback: empty-first, nonempty-next, repeated-original boundary");

const writerStart=background.indexOf("function recordEngineDiagnostic(entry) {");
const writerEnd=background.indexOf("\nchrome.runtime.onConnect",writerStart);
assert.ok(writerStart>0&&writerEnd>writerStart);
const writer=background.slice(writerStart,writerEnd);
const store={diagnosticLogs:[],engineHealth:{}};
const chrome={storage:{local:{
 get:async keys=>Object.fromEntries(keys.map(key=>[key,store[key]])),
 set:async values=>Object.assign(store,values)
}}};
const runtime=vm.runInNewContext(
 "let diagnosticQueue=Promise.resolve();\n"+writer+"\nrecordEngineDiagnostic",
 {chrome,Date,URL,Number,String,Math,console,
  navigator:{userAgent:"Mozilla/5.0 Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0"},
  crypto:{randomUUID:()=>"offline-diagnostic-001"}}
);
await runtime({taskId:"fixture",engineId:"bing-visual",engineName:"Bing",stage:"MERGED",
 status:"success",durationMs:1200,count:0,searchStrategy:"adaptive-direct",
 metrics:{firstResultMs:0,firstBatchAdded:0,parsed:17,merged:0},
 error:"image https://secret.example.com/private/a.jpg?token=sensitive#hash was blocked"});
assert.equal(store.diagnosticLogs.length,1);
const empty=store.diagnosticLogs[0];
assert.equal(empty.browserFamily,"Edge");
assert.equal(empty.searchStrategy,"adaptive-direct");
assert.equal(empty.count,0);
assert.equal(store.engineHealth["bing-visual"].firstResultSamples,0);
assert.ok(!empty.error.includes("secret.example.com")&&!empty.error.includes("sensitive")&&
 !empty.error.includes("/private/"),"diagnostic logs must redact image URLs and private paths");
await runtime({taskId:"fixture",engineId:"bing-visual",engineName:"Bing",stage:"MERGED",
 status:"success",durationMs:1500,count:8,searchStrategy:"upload-serial",
 metrics:{firstResultMs:950,firstBatchAdded:5,parsed:12,merged:8}});
assert.equal(store.engineHealth["bing-visual"].firstResultSamples,1);
assert.equal(store.engineHealth["bing-visual"].totalFirstResultMs,950);
assert.equal(store.diagnosticLogs[0].searchStrategy,"upload-serial");
assert.equal(store.engineHealth["bing-visual"].totalResults,8);
console.log("PASS diagnostics: no-result exclusion, Chrome/Edge context and URL redaction");

// Production download selector must NOT reuse previously verified stale URLs.
const quality=(await import("../gallery-quality.js")).default;
const gallery=readFileSync(new URL("../gallery.js",import.meta.url),"utf8");
const chooseStart=gallery.indexOf("function chooseQualityDownload(image, preferOriginal) {");
const chooseEnd=gallery.indexOf("\nasync function downloadSingleImage(",chooseStart);
assert.ok(chooseStart>=0&&chooseEnd>chooseStart);
const selectDownload=vm.runInNewContext(
  gallery.slice(chooseStart,chooseEnd)+"\nchooseQualityDownload",
  {JingSouGalleryQuality:quality,Number,Boolean}
);
const image={
  url:"https://cdn.example/preview.jpg",width:600,height:400,
  originalCandidateUrl:"https://cdn.example/old-full.jpg",
  originalWidth:4000,originalHeight:3000,originalVerified:true,
  verifiedOriginalUrl:"https://cdn.example/old-full.jpg"
};
const confirmed=selectDownload(image,true);
assert.equal(confirmed.quality,"verified-original");
assert.equal(confirmed.confirmed,true);
assert.equal(confirmed.url,image.originalCandidateUrl);
const changed={...image,originalCandidateUrl:"https://cdn.example/new-full.jpg",
  originalCandidateUrls:["https://cdn.example/old-full.jpg"]};
const staleDownload=selectDownload(changed,true);
assert.equal(staleDownload.quality,"original-candidate-unverified");
assert.equal(staleDownload.confirmed,false);
assert.equal(staleDownload.url,"https://cdn.example/new-full.jpg");
assert.ok(gallery.includes("JingSouGalleryQuality.verifiedOriginalMatches(image) &&"),
  "gallery size badge must use the same current URL evidence as sorting/filtering");
assert.equal(selectDownload(changed,false).url,image.url);
console.log("PASS download evidence: stale original URLs are neither confirmed nor selected");

