import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const bg=fs.readFileSync("background.js","utf8");
const gallery=fs.readFileSync("gallery.js","utf8");
const manifest=JSON.parse(fs.readFileSync("manifest.json","utf8"));
assert.match(manifest.version,/^1\.19\.(?:24|2[5-9]|[3-9][0-9]+)$/);

const a=gallery.indexOf("function chooseQualityDownload(");
const b=gallery.indexOf("\nasync function downloadSingleImage(",a);
assert.ok(a>=0&&b>a,"download decision helper missing");
const client=vm.createContext({Number,Boolean});
vm.runInContext(gallery.slice(a,b),client);

const preview="https://cdn.test/scene-thumb-300.jpg";
const original="https://publisher.test/scene-4000.jpg";
const basic={url:preview,originalUrl:original,originalCandidateUrl:original,
  originalLinkStatus:"candidate",width:300,height:200};
let decision=client.chooseQualityDownload(basic,true);
assert.equal(decision.url,original);
assert.equal(decision.quality,"original-candidate-unverified");
assert.equal(decision.confirmed,false);
decision=client.chooseQualityDownload(basic,false);
assert.equal(decision.url,preview);
assert.equal(decision.quality,"preview-only");
const local={url:"data:image/png;base64,AAAA",originalUrl:"data:image/png;base64,AAAA",
  originalLinkStatus:"preview-only"};
assert.equal(client.chooseQualityDownload(local,true).url,local.url);
assert.equal(client.chooseQualityDownload(local,true).quality,"preview-only");
const checked={...basic,originalWidth:4000,originalHeight:2200,originalVerified:true};
assert.equal(client.chooseQualityDownload(checked,true).quality,"verified-original");
const smaller={...checked,originalWidth:150,originalHeight:100};
decision=client.chooseQualityDownload(smaller,true);
assert.equal(decision.url,preview,"lower-resolution original must not replace larger preview");
assert.equal(decision.quality,"original-smaller-than-preview");
console.log("PASS download quality decision: verified, unverified, preview, smaller original");

// Confirm Chrome acceptance is counted as queueing, never as file completion.
// No URL should appear in failure logs, where signed auth tokens may be present.
const auditStart=bg.indexOf("let downloadAuditQueue=");
const from=bg.indexOf("async function downloadImages(");
const to=bg.indexOf("\nasync function ensureOffscreenDocument(",from);
assert.ok(auditStart>=0&&from>=0&&to>from);
let requested=[],warnings=[],success=true,downloadId=42;
const host=vm.createContext({
  URL,Number,String,Math,Array,Promise,
  chrome:{
    storage:{local:{async get(){return {downloadFormat:"original",downloadConcurrency:1,
      downloadFolder:"镜搜图片",downloadNameTemplate:"{index}-{name}"}}},async set(){}},
    downloads:{onChanged:{addListener(){}},async search(){return [{state:"in_progress"}]},async download(request){requested.push(request);if(!success)throw new Error("HTTP 403");return downloadId;}}
  },
  console:{warn(...args){warnings.push(args.map(String).join(" "))}},
  setTimeout(fn){fn();}
});
vm.runInContext(bg.slice(auditStart,to),host);
const valid=await host.downloadImages([{url:preview,originalUrl:original,downloadUrl:original,
  originalVerified:false,sourceEngine:"Bing"}]);
assert.equal(valid.queued,1);assert.equal(valid.count,1);assert.equal(valid.failed,0);
assert.equal(requested[0].url,original,"submit original candidate, not preview");
assert.ok(!("completed" in valid),"queued is not a completed download");
const unsafe=await host.downloadImages([{url:"javascript:alert(1)"}]);
assert.equal(unsafe.queued,0);assert.equal(unsafe.failed,1);
downloadId=undefined;
const noId=await host.downloadImages([{url:preview}]);
assert.equal(noId.queued,0);assert.equal(noId.failed,1);
assert.ok(warnings.every(x=>!x.includes("https://")),"signed URLs must not leak into diagnostic errors");
console.log("PASS download queue accounting, URL validation, download ID and privacy");

assert.match(gallery,/完成情况请查看浏览器下载记录/);
assert.match(gallery,/仅预览/);
assert.match(gallery,/未核验原图候选/);
assert.match(bg,/const downloadId=await chrome\.downloads\.download/);
console.log("PASS no false claim that download bytes are complete");
console.log("JINGSOU_1_19_24_DOWNLOAD_QUALITY_OK");
