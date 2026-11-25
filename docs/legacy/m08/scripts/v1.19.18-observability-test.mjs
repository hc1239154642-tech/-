import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const bg=fs.readFileSync("background.js","utf8");
const gallery=fs.readFileSync("gallery.js","utf8");
const diagnostics=fs.readFileSync("diagnostics.js","utf8");
const version=JSON.parse(fs.readFileSync("manifest.json","utf8")).version;
assert.match(version,/^1\.19\.(?:18|19|[2-9][0-9]+)$/);

// Examine the same classification used for production task statuses.
const start=bg.indexOf("function identifyCollectionFailure(");
const end=bg.indexOf("\nasync function collectImagesWithStability(",start);
assert.ok(start>=0 && end>start);
const ctx=vm.createContext({});
vm.runInContext(bg.slice(start,end),ctx);
assert.equal(ctx.identifyCollectionFailure(null,0,0,0),"SNAPSHOT_UNAVAILABLE");
assert.equal(ctx.identifyCollectionFailure({inspectionError:"failed"},0,0,0),"PAGE_INSPECTION_FAILED");
assert.equal(ctx.identifyCollectionFailure({visibleImages:0,mediaCards:0,cssMedia:0,embeddedYandex:0},0,0,0),"RESULT_PAGE_NO_MEDIA");
assert.equal(ctx.identifyCollectionFailure({visibleImages:5,mediaCards:10},0,0,0),"RESULT_PARSE_EMPTY");
assert.equal(ctx.identifyCollectionFailure({visibleImages:5},5,0,0),"DEDUP_ALL");
assert.equal(ctx.identifyCollectionFailure({visibleImages:5},5,4,0),"FILTERED_ALL");
assert.equal(ctx.identifyCollectionFailure({visibleImages:5},5,4,2),"OK");
console.log("PASS diagnostics distinguish empty DOM, parser, dedup, filter");

assert.match(bg,/snapshot = await inspectCollectorSnapshot\(workerTab\.id, engine\)/);
assert.match(bg,/stage = "UPLOAD_ACCEPTED"/);
assert.match(bg,/stage = "RESULT_READY"/);
assert.match(bg,/stage = "COLLECTING"/);
assert.match(bg,/stage = "MERGED"/);
assert.match(bg,/diagnosis:added\?"OK":"DEDUP_ALL"/);
assert.match(gallery,/state\.images\.length && !state\.visible\.length/);
assert.match(gallery,/采集诊断/);
assert.match(diagnostics,/m\.rawImages|rawImages","visibleImages"/);
console.log("PASS observable phases reach gallery and diagnostics");

// Real diagnostic records are numeric only; user images and URL query strings
// must not end up in diagnostic exports.
const rstart=bg.indexOf("function recordEngineDiagnostic(");
const rend=bg.indexOf("\nchrome.runtime.onConnect.addListener(",rstart);
assert.ok(rstart>=0&&rend>rstart);
const local={diagnosticLogs:[],engineHealth:{}};
const chrome={storage:{local:{
  async get(){return local;},
  async set(updates){Object.assign(local,updates);}
}}};
const recordContext=vm.createContext({chrome,crypto:{randomUUID:()=> "test"},Date,Number,String,Math,URL,Promise,console});
vm.runInContext("let diagnosticQueue=Promise.resolve();\n"+bg.slice(rstart,rend),recordContext);
await recordContext.recordEngineDiagnostic({
  taskId:"job",engineId:"bing-visual",engineName:"Bing",stage:"COLLECTING",
  status:"failed",durationMs:120,count:0,diagnosis:"RESULT_PARSE_EMPTY",
  error:"Failed https://example.com/path?token=secret",
  metrics:{rawImages:20,mediaCards:9,parsed:0,merged:0,
    sourceImage:"data:image/png;base64,SUPERPRIVATE",searchValue:"secret",pageHost:"private.example"}
});
const logged=local.diagnosticLogs[0];
assert.equal(logged.diagnosis,"RESULT_PARSE_EMPTY");
assert.equal(logged.metrics.mediaCards,9);
assert.ok(!("sourceImage" in logged.metrics));
assert.ok(!("searchValue" in logged.metrics));
assert.ok(!("pageHost" in logged.metrics));
assert.ok(!JSON.stringify(logged).includes("token=secret"));
assert.ok(!JSON.stringify(logged).includes("SUPERPRIVATE"));
console.log("PASS diagnostics export numeric counters only, no private query/image data");
console.log("JINGSOU_1_19_18_DIAGNOSTICS_OK");
