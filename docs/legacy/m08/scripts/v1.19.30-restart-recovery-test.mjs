import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const bg=fs.readFileSync("background.js","utf8");
const start=bg.indexOf("async function reconcileInterruptedLiveSearch()");
const end=bg.indexOf("\nchrome.runtime.onStartup.addListener(",start);
assert.ok(start>=0&&end>start,"startup recovery function must exist");
const images=[{resultId:"bing-visual:0",url:"https://source.example/a.jpg",searchPageNumber:1}];
let record={taskId:"search-123",running:true,sourceImage:"data:image/png;base64,KEEPTHEUPLOAD",images,engineStatuses:{
 "bing-visual":{name:"Bing",status:"searching",page:2,count:1},
 "yandex":{name:"Yandex",status:"done",count:10},
 "sogou-visual":{name:"Sogou",status:"pending"}
}};
let writes=0;
const chrome={storage:{local:{
 async get(){return {extractedImages:record};},
 async set(value){writes++;record=value.extractedImages;}
}}};
const context=vm.createContext({chrome,Date,Object,console,writeGalleryTask: async value => chrome.storage.local.set({extractedImages:value})});
vm.runInContext(bg.slice(start,end),context);
assert.equal(await context.reconcileInterruptedLiveSearch(),true);
assert.equal(writes,1);
assert.equal(record.running,false);
assert.equal(record.sourceImage,"data:image/png;base64,KEEPTHEUPLOAD");
assert.equal(record.images.length,1);
assert.equal(record.images[0].resultId,"bing-visual:0");
assert.equal(record.engineStatuses["bing-visual"].status,"interrupted");
assert.equal(record.engineStatuses["sogou-visual"].status,"interrupted");
assert.equal(record.engineStatuses.yandex.status,"done");
assert.equal(await context.reconcileInterruptedLiveSearch(),false);
assert.equal(writes,1,"recovery is idempotent");
const gallery=fs.readFileSync("gallery.js","utf8");
assert.ok(gallery.includes('status.status === "interrupted"'));
console.log("PASS search startup recovery retains images/upload, marks unfinished engines, is idempotent");
