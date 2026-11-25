import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const bug=require("../diagnostic-bugchain.js");
const background=readFileSync(new URL("../background.js",import.meta.url),"utf8");
for(const [raw,expected] of [
 ["YANDEX_UPLOAD_NOT_CONFIRMED: https://secret.test/?token=private","YANDEX_UPLOAD_NOT_CONFIRMED"],
 ["VISUAL_ENTRY_NOT_FOUND: desktop input hidden","VISUAL_ENTRY_NOT_FOUND"],
 ["UPLOAD_CONTROL_NOT_FOUND","UPLOAD_CONTROL_NOT_FOUND"],
 ["UPLOAD_INPUT_EMPTY","UPLOAD_INPUT_EMPTY"],
 ["RESULT_ROUTE_UNCONFIRMED","RESULT_ROUTE_UNCONFIRMED"],
 ["RESULT_PARSE_EMPTY","RESULT_PARSE_EMPTY"],
 ["PINTEREST_SITE_RESULT_ERROR","PINTEREST_SITE_RESULT_ERROR"]
])assert.equal(bug.code(raw),expected);
const events=[
 {taskId:"task-rc3",engineId:"yandex-tr",stage:"UPLOAD_FILE_INPUT_SET",status:"searching",
 count:0,durationMs:800,error:"https://secret.test/search?token=SUPERSECRET"},
 {taskId:"task-rc3",engineId:"yandex-tr",stage:"RESULT_IMAGES_CONFIRMED",status:"done",
 count:3,durationMs:1600},
 {taskId:"task-rc3",engineId:"pinterest-lens",stage:"AUTO_RETRY_SKIPPED",status:"failed",
 count:0,durationMs:12000,errorCode:"UPLOAD_CONTROL_NOT_FOUND",
 url:"https://secret.test/?q=personal",image:"data:image/png;base64,PRIVATE"}
];
const report=bug.buildReport({logs:[],events,taskId:"task-rc3",version:"1.20.0"});
const serialized=JSON.stringify(report);
for(const secret of ["SUPERSECRET","secret.test","data:image/png","PRIVATE","personal"])
 assert.ok(!serialized.includes(secret),"bug chain leaked "+secret);
assert.ok(serialized.includes("UPLOAD_FILE_INPUT_SET"));
assert.ok(serialized.includes("RESULT_IMAGES_CONFIRMED"));
assert.ok(serialized.includes("AUTO_RETRY_SKIPPED"));
assert.ok(serialized.includes("UPLOAD_CONTROL_NOT_FOUND"));
assert.ok(background.includes('stage:"RESULT_IMAGES_CONFIRMED"'));
assert.ok(background.includes('stage:"AUTO_RETRY_SKIPPED"'));
assert.ok(background.includes('stage:evidence.phase==="FILE_SET"?"UPLOAD_FILE_INPUT_SET"'));
console.log("PASS RC3.5: upload stages, safe retry skips and actual results in sanitized task/engine Bug chain");
console.log("PASS RC3.5: explicit codes retained, no images, query, URLs or tokens exported");
