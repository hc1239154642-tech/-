import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const bg=fs.readFileSync("background.js","utf8");
const gallery=fs.readFileSync("gallery.js","utf8");
const html=fs.readFileSync("gallery.html","utf8");
const manifest=JSON.parse(fs.readFileSync("manifest.json","utf8"));
assert.match(manifest.version,/^1\.19\.(?:25|2[6-9]|[3-9][0-9]+)$/);

const from=bg.indexOf("let downloadAuditQueue=");
const to=bg.indexOf("\nasync function ensureOffscreenDocument(",from);
assert.ok(from>=0&&to>from);
const local={downloadAudit:{}};
let eventHandler=null;
let stateOnSearch="in_progress";
const chrome={
  storage:{local:{
    async get(key){if(key==="downloadAudit")return {downloadAudit:local.downloadAudit};
      return {downloadFormat:"original",downloadConcurrency:1,downloadFolder:"test",downloadNameTemplate:"{index}-{name}"};},
    async set(update){Object.assign(local,update);}
  }},
  downloads:{
    onChanged:{addListener(fn){eventHandler=fn;}},
    async download(){return 37;},
    async search(){return [{state:stateOnSearch,bytesReceived:1000,totalBytes:1000}];}
  }
};
const ctx=vm.createContext({chrome,URL,Number,String,Math,Date,Object,Array,Promise,console,setTimeout(fn){fn();}});
vm.runInContext(bg.slice(from,to),ctx);
assert.equal(typeof eventHandler,"function","Chrome download lifecycle callback not registered");
const img={url:"https://thumb.example/scene.jpg",originalUrl:"https://cdn.example/full.jpg",
  originalLinkStatus:"candidate",resultId:"bing-visual:0",width:300,height:200};
const output=await ctx.downloadImages([img]);
assert.equal(output.queued,1);
assert.equal(local.downloadAudit["37"].status,"queued");
assert.equal(local.downloadAudit["37"].resultId,"bing-visual:0");
assert.ok(!JSON.stringify(local.downloadAudit).includes("https://"));
eventHandler({id:37,state:{current:"complete"}});
await ctx.updateDownloadAudit(37,{bytesReceived:1000,totalBytes:1000});
assert.equal(local.downloadAudit["37"].status,"completed");
await ctx.updateDownloadAudit(37,{status:"queued"});
assert.equal(local.downloadAudit["37"].status,"completed","late queue must not override completion");

// An unrelated browser download must never enter JingSou's private audit.
eventHandler({id:38,state:{current:"interrupted"},error:{current:"NETWORK_FAILED"}});
await ctx.updateDownloadAudit(38,{bytesReceived:120});
assert.equal(local.downloadAudit["38"],undefined);
await ctx.updateDownloadAudit(38,{status:"queued",resultId:"yandex-az:1"});
eventHandler({id:38,state:{current:"interrupted"},error:{current:"NETWORK_FAILED"}});
await ctx.updateDownloadAudit(38,{bytesReceived:120});
assert.equal(local.downloadAudit["38"].status,"interrupted");
assert.equal(local.downloadAudit["38"].errorCode,"NETWORK_FAILED");
eventHandler({id:38,state:{current:"in_progress"}});
await ctx.updateDownloadAudit(38,{status:"downloading"});
assert.equal(local.downloadAudit["38"].status,"interrupted");
console.log("PASS queued -> completed/interrupted transitions and terminal-state race protection");

stateOnSearch="complete";
const immediate=await ctx.downloadImages([img]);
assert.equal(immediate.queued,1);
assert.equal(local.downloadAudit["37"].status,"completed","already-complete downloads reconciled");
console.log("PASS immediate completion reconciled by chrome.downloads.search");

const ga=gallery.indexOf("function summarizeDownloadAudit(");
const gb=gallery.indexOf("function handleStorageUpdate(",ga);
assert.ok(ga>=0&&gb>ga);
const target={textContent:""};
const galleryCtx=vm.createContext({Object,state:{taskId:"",images:[]},chrome:{storage:{local:{async get(){return {downloadAudit:local.downloadAudit};}}}},
  $:selector=>selector==="#downloadRecovery"?null:target});
vm.runInContext(gallery.slice(ga,gb),galleryCtx);
const stats=galleryCtx.summarizeDownloadAudit(local.downloadAudit);
assert.equal(stats.completed,1);
assert.equal(stats.interrupted,1);
galleryCtx.showDownloadAudit(local.downloadAudit);
assert.match(target.textContent,/已完成 1/);
assert.match(target.textContent,/中断 1/);
assert.match(target.textContent,/已下载文件的实际像素暂无法直接回读/);
assert.match(html,/id="downloadAudit"/);
console.log("PASS gallery displays confirmed Chrome completion separately from pixel verification");
console.log("JINGSOU_1_19_25_DOWNLOAD_LIFECYCLE_OK");
