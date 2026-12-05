import assert from "node:assert/strict";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const q=require("../quality-core.js");
const audit={
 "11":{id:11,taskId:"t1",resultId:"bing:1",requestedQuality:"original-retry",retryMode:"original",status:"interrupted",failureCategory:"ACCESS_DENIED",updatedAt:100},
 "12":{id:12,taskId:"t1",resultId:"bing:1",requestedQuality:"explicit-preview-fallback",retryMode:"preview",status:"completed",previewWidth:1200,previewHeight:800,bytesReceived:160000,totalBytes:160000,reportedMime:"image/jpeg",updatedAt:200},
 "13":{id:13,taskId:"t2",resultId:"yandex:2",status:"completed",previewWidth:3840,previewHeight:2160,updatedAt:300}
};
const groups=q.summarize(audit);
assert.equal(groups.length,2,"one image should have a single combined history");
const first=groups.find(g=>g.taskId==="t1");
assert.equal(first.downloadAttempts,2);
assert.equal(first.manualRetries,2);
assert.equal(first.completed,true);
assert.equal(first.verified,false,"Chrome completion must not equal quality success");
const check=q.checkFile({format:"JPEG",width:1200,height:800,size:160000},first.attempts[1]);
assert.equal(check.status,"verified-pass");
assert.equal(check.reason,"PIXELS_AND_TRANSFER_BYTES_MATCH");
assert.equal(q.checkFile({format:"JPEG",width:1200,height:800,size:160000},
  {...first.attempts[1],bytesReceived:0,totalBytes:0}).status,"verification-inconclusive",
  "browser finished without received bytes must not count as complete-file proof");
assert.equal(check.originalAuthenticity,"not-established");
const withChecks=q.summarize(audit,{"12":check});
assert.equal(withChecks.find(g=>g.taskId==="t1").verified,true);
assert.equal(q.checkFile({format:"JPEG",width:400,height:300,size:20000},first.attempts[1]).status,"verification-inconclusive");
assert.equal(q.checkFile({format:"",width:0,height:0,size:0},first.attempts[1]).status,"verified-fail");
assert.equal(q.summarize({"99":{id:99,status:"completed",resultId:"other",taskId:"t3"}}).length,1);
const report=q.json(withChecks);
assert.ok(report.includes('"downloadId": 12'));
assert.ok(!report.includes("http://"));
assert.ok(!report.includes("https://"));
const csv=q.csv(withChecks);
assert.ok(csv.includes("verificationStatus"));
assert.ok(csv.includes("verified-pass"));
const malicious=q.csv(q.summarize({"20":{id:20,resultId:"=HYPERLINK",taskId:"t9",status:"interrupted"}}));
assert.ok(malicious.includes("'=HYPERLINK"),"CSV spreadsheet formula injection must be escaped");
console.log("PASS v1.19.28 audit grouping, terminal status, user checks, report and CSV safety");
