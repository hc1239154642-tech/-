import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const bg=fs.readFileSync("background.js","utf8");
const gallery=fs.readFileSync("gallery.js","utf8");
const start=bg.indexOf("async function collectExistingBingResults(taskId) {");
const end=bg.indexOf("\nasync function retryLiveEngine(",start);
assert.ok(start>0&&end>start);
const functionCode=bg.slice(start,end);
const bing="https://www.bing.com/search?q=%E4%BF%9D%E5%88%A9%E7%86%99%E5%9B%AD&bcid=T8fk9TOFT54KAJS9B2OqatUKYqrwYjhrkzU&FORM=SBIIRP&hq=1";
const seed={taskId:"task-1",images:[],engineStatuses:{},running:false};
let saved=seed,uploadCalls=0,primeScroll=null, tabs=[{id:4,url:bing}];
const sourceImages=[{url:"https://static.example/a.jpg",originalUrl:"https://static.example/a.jpg"},
 {url:"https://static.example/b.jpg",originalUrl:"https://static.example/b.jpg"}];
const ctx=vm.createContext({
 URL,Error,Date,Promise,Map,Set,console,
 ENGINE_CATALOG:[{id:"bing-visual",name:"Bing 视觉搜索"}],
 JingSouSearchContinuation:{identity:x=>x.originalUrl||x.url},
 chrome:{
  tabs:{query:async()=>tabs},
  storage:{local:{get:async()=>({extractedImages:saved}),
   set:async data=>{saved=data.extractedImages;}}}
 },
 readGalleryTask:async id => id === saved.taskId ? saved : null,
 writeGalleryTask:async data => {saved=data;},
 requireCollectorTab:async id=>({id}),
 collectImagesWithStability:async(_id,_engine,options)=>{primeScroll=options.primeScroll;return sourceImages;},
 appendUnmergedResult(map,image,engineId,index){
   map.set(engineId+":"+index,{...image,resultId:engineId+":"+index,engineId});
   return true;
 },
 setTrustedFileInput:()=>{uploadCalls++;throw Error("MUST NOT UPLOAD")}
});
vm.runInContext(functionCode,ctx);
let result=await ctx.collectExistingBingResults("task-1");
assert.equal(result.added,2);
assert.equal(saved.images.length,2);
assert.equal(saved.engineStatuses["bing-visual"].status,"done");
assert.equal(primeScroll,true,"existing result page must perform finite first-page scroll");
assert.equal(uploadCalls,0,"must never re-upload on manual collection");
result=await ctx.collectExistingBingResults("task-1");
assert.equal(result.added,0,"second right click must not duplicate saved cards");
assert.equal(saved.images.length,2);
tabs=[{id:4,url:bing},{id:9,url:bing}];
await assert.rejects(ctx.collectExistingBingResults("task-1"),/BING_MULTIPLE_RESULT_TABS/);
tabs=[{id:3,url:"https://www.bing.com/images"}];
await assert.rejects(ctx.collectExistingBingResults("task-1"),/BING_RESULT_TAB_NOT_FOUND/);
tabs=[{id:4,url:bing}];
await assert.rejects(ctx.collectExistingBingResults("other-task"),/SEARCH_TASK_CHANGED/);
assert.match(gallery,/collectExistingEngineFromGallery\(engine, true\)/);
assert.match(gallery,/engineResultCollecting\.has\(engine\.id\)/);
console.log("PASS Bing: right click existing result page saves to gallery, dedupes, refuses ambiguous tabs, does not reupload");
