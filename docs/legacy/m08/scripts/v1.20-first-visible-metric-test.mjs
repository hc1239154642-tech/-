import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const background=readFileSync(new URL("../background.js",import.meta.url),"utf8");
const gallery=readFileSync(new URL("../gallery.js",import.meta.url),"utf8");
const html=readFileSync(new URL("../gallery.html",import.meta.url),"utf8");
const start=background.indexOf("let firstGalleryVisualQueue=Promise.resolve();");
const end=background.indexOf("let bugTraceQueue=Promise.resolve();",start);
assert.ok(start>0&&end>start,"production first-visible metric writer boundaries changed");
const now=Date.now(),taskId="task-visual-test-001";
let current={taskId,createdAt:now-1800};
const events=[];
const chrome={storage:{local:{
 get:async()=>({diagnosticTraceEvents:[...events]})
}}};
const readGalleryTask=async id=>id===taskId?current:null;
const recordBugTraceBatch=async entries=>{events.push(...entries);};
const recorder=vm.runInNewContext(
 background.slice(start,end)+"\nrecordGalleryFirstVisible",
 {chrome,readGalleryTask,recordBugTraceBatch,Date,Promise,String,Number}
);
const data={taskId,engineId:"bing-visual",
 sourceImage:"data:image/png;base64,SECRET-IMAGE",
 searchQuery:"sensitive keywords",
 originalUrl:"https://img.secret/filename.png?token=abc"};
const results=await Promise.all(Array.from({length:6},()=>recorder(data)));
assert.equal(events.length,1,"concurrent galleries may log first visible image once per task");
assert.equal(events[0].stage,"GALLERY_FIRST_VISIBLE_READY");
assert.equal(events[0].engineId,"bing-visual");
assert.equal(events[0].count,1);
assert.ok(events[0].durationMs>=1700&&events[0].durationMs<30000);
assert.ok(results.some(x=>x.duplicate===true));
assert.equal(results[0].ok,true);
const exported=JSON.stringify(events);
for(const secret of ["SECRET-IMAGE","sensitive keywords","https://","abc","filename"]){
 assert.ok(!exported.includes(secret),"first-visible metric must not log query, image, URL or secrets");
}
console.log("PASS first-visible timing: concurrent event isolated, task-linked and privacy-safe");

const invalid=await recorder({taskId:"https://evil.local?token=abc",engineId:"bing-visual"});
assert.equal(invalid.ok,false);
assert.equal(invalid.error,"INVALID_VISUAL_METRIC_ID");
current={taskId,createdAt:Date.now()-600000};
const old=await recorder({taskId,engineId:"bing-visual"});
assert.equal(old.ok,false);
assert.equal(old.error,"VISUAL_METRIC_TASK_TOO_OLD");
assert.equal(events.length,1);
current={taskId:"other-task",createdAt:Date.now()-3000};
const changed=await recorder({taskId,engineId:"bing-visual"});
assert.equal(changed.ok,false);
assert.equal(changed.error,"VISUAL_METRIC_TASK_CHANGED");
console.log("PASS first-visible timing: stale tasks, invalid IDs and changed tasks rejected");

assert.ok(background.includes('message.type === "galleryFirstVisibleReady"'));
assert.ok(background.includes('_sender.url?.startsWith(chrome.runtime.getURL("gallery.html"))'));
assert.ok(gallery.includes('type:"galleryFirstVisibleReady",taskId:state.taskId'));
assert.ok(gallery.includes('document.visibilityState!=="visible"'));
assert.ok(gallery.includes('requestAnimationFrame(()=>requestAnimationFrame(async()=>'));
assert.ok(gallery.includes('!img.naturalWidth||!img.naturalHeight'));
assert.ok(html.includes('id="visualReadyStatus"'));
assert.ok(gallery.includes('非严格绘制耗时'));
const diagnostics=readFileSync(new URL("../diagnostics.js",import.meta.url),"utf8");
assert.ok(diagnostics.includes('item.durationMs+"ms"'),
 "bug-chain stage timeline must display elapsed duration");
console.log("PASS first-visible timing: only visible loaded image is eligible; measure is not claimed as exact paint");
