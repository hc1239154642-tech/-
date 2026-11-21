import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const src=fs.readFileSync("background.js","utf8");
const a=src.indexOf("function isTransientFrameRemoved(");
const b=src.indexOf("\nasync function openVisualUploadPicker(",a);
assert.ok(a>0&&b>a);
let checks=0;
const ctx=vm.createContext({
 Date,Promise,Error,String,
 chrome:{tabs:{get:async()=>{checks++;return{id:51,status:"loading"}}}},
 setTimeout(fn){fn();}
});
vm.runInContext(src.slice(a,b),ctx);
assert.equal(ctx.isTransientFrameRemoved(new Error("Frame with ID 0 was removed.")),true);
assert.equal(ctx.isTransientFrameRemoved(new Error("Execution context was destroyed")),true);
assert.equal(ctx.isTransientFrameRemoved(new Error("permission denied")),false);
let attempts=0;
const good=await ctx.executeReadAfterNavigation(51,async()=>{
 attempts++;
 if(attempts<3)throw new Error("Frame with ID 0 was removed.");
 return ["loaded-new-document"];
},{attempts:5,delayMs:1});
assert.deepEqual(Array.from(good),["loaded-new-document"]);
assert.equal(attempts,3);
assert.equal(checks,2);
let ordinaryCalls=0;
await assert.rejects(ctx.executeReadAfterNavigation(51,async()=>{
 ordinaryCalls++;throw Error("Permission denied");
}),/Permission denied/);
assert.equal(ordinaryCalls,1,"unrelated failures must not be retried");
let missingTab=vm.createContext({
 Date,Promise,Error,String,
 chrome:{tabs:{get:async()=>null}},
 setTimeout(fn){fn();}
});
vm.runInContext(src.slice(a,b),missingTab);
await assert.rejects(missingTab.executeReadAfterNavigation(51,async()=>{
 throw Error("Frame with ID 0 was removed.");
}),/SEARCH_TAB_CLOSED_DURING_NAVIGATION/);
assert.match(src,/await executeReadAfterNavigation\(tabId,\(\)=>chrome\.scripting\.executeScript\(/,
 "readiness and image extraction must use frame recovery");
assert.match(src,/if\(!isTransientFrameRemoved\(error\)\)throw error;/,
 "camera picker only retries transient removed frame");
console.log("PASS frame 0 removed: recover latest main frame; bounded retry, unrelated failures fail, missing tab fails");
