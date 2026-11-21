import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const bg=fs.readFileSync("background.js","utf8");
const gallery=fs.readFileSync("gallery.js","utf8");
const html=fs.readFileSync("gallery.html","utf8");
const css=fs.readFileSync("gallery.css","utf8");
assert.ok(/^1\\.19\\.(?:27|28)$/.test(JSON.parse(fs.readFileSync("manifest.json","utf8")).version),"v1.19.27 recovery behavior must remain compatible with v1.19.28");

const s=bg.indexOf("function downloadFailureCategory(");
const e=bg.indexOf("async function downloadImages(",s);
assert.ok(s>=0&&e>s);
let handler=null,store={downloadAudit:{"91":{id:91,status:"queued",resultId:"bing-visual:1",taskId:"job1"}}};
const chrome={downloads:{onChanged:{addListener(fn){handler=fn;}}},
  storage:{local:{
    async get(){return {downloadAudit:store.downloadAudit}},
    async set(v){Object.assign(store,v)}
  }}};
const host=vm.createContext({chrome,Number,Math,String,Array,Object,Date,Promise,console});
vm.runInContext(bg.slice(bg.indexOf("let downloadAuditQueue="),e),host);
assert.equal(host.downloadFailureCategory("SERVER_FORBIDDEN"),"ACCESS_DENIED");
assert.equal(host.downloadFailureCategory("SERVER_UNAUTHORIZED"),"ACCESS_DENIED");
assert.equal(host.downloadFailureCategory("SERVER_FAILED"),"REMOTE_UNAVAILABLE");
assert.equal(host.downloadFailureCategory("NETWORK_FAILED"),"NETWORK_ERROR");
assert.equal(host.downloadFailureCategory("FILE_NO_SPACE"),"LOCAL_FILE_ERROR");
assert.equal(host.downloadFailureCategory("USER_CANCELED"),"CANCELED");
assert.equal(host.downloadFailureCategory("UNKNOWN"),"DOWNLOAD_INTERRUPTED");
handler({id:91,state:{current:"interrupted"},error:{current:"SERVER_FORBIDDEN"}});
await host.updateDownloadAudit(91,{bytesReceived:0});
assert.equal(store.downloadAudit["91"].status,"interrupted");
assert.equal(store.downloadAudit["91"].failureCategory,"ACCESS_DENIED");
assert.ok(!JSON.stringify(store.downloadAudit).includes("http"));
handler({id:99,state:{current:"interrupted"},error:{current:"NETWORK_FAILED"}});
await host.updateDownloadAudit(99,{bytesReceived:20});
assert.equal(store.downloadAudit["99"],undefined);
console.log("PASS download failure codes, privacy, and foreign download exclusion");

// Recovery applies only to an interrupted download belonging to THIS task and
// to the exact result ID, never stale IDs from previous gallery sessions.
const a=gallery.indexOf("function recoveryOptionsFor(");
const b=gallery.indexOf("function describeRecoveryFailure(",a);
assert.ok(a>=0&&b>a);
const context=vm.createContext({resultSelectionId:image=>image.resultId,
  isImageHttpUrl:url=>/^https?:\/\//.test(url)});
vm.runInContext(gallery.slice(a,b),context);
const image={resultId:"bing-visual:1",url:"https://thumb.example/preview.jpg",
  originalUrl:"https://publisher.example/full.jpg"};
const broken={status:"interrupted",taskId:"job1",resultId:"bing-visual:1",
  failureCategory:"ACCESS_DENIED"};
const opt=context.recoveryOptionsFor(broken,"job1",[image]);
assert.equal(opt.original,image.originalUrl);
assert.equal(opt.preview,image.url);
assert.equal(opt.failureCategory,"ACCESS_DENIED");
assert.equal(context.recoveryOptionsFor(broken,"job2",[image]),null);
assert.equal(context.recoveryOptionsFor({...broken,status:"completed"},"job1",[image]),null);
assert.equal(context.recoveryOptionsFor({...broken,resultId:"other"},"job1",[image]),null);
console.log("PASS retry is limited to matching interrupted task/result");

const retryStart=gallery.indexOf("async function retryFailedImage(");
const retryEnd=gallery.indexOf("\nfunction handleStorageUpdate(",retryStart);
assert.ok(retryStart>=0&&retryEnd>retryStart);
let approved=false,requests=[];
const notices={textContent:""};
const client=vm.createContext({
 confirm:()=>approved,
 chrome:{runtime:{async sendMessage(request){requests.push(request);return {ok:true,queued:1}}}},
 state:{taskId:"job1"},
 $:()=>notices,
 String
});
vm.runInContext(gallery.slice(retryStart,retryEnd),client);
const button={disabled:false};
await client.retryFailedImage(image,image.url,"preview",button);
assert.equal(requests.length,0,"fallback without consent is forbidden");
approved=true;
await client.retryFailedImage(image,image.url,"preview",button);
assert.equal(requests.length,1);
assert.equal(requests[0].images[0].downloadUrl,image.url);
assert.equal(requests[0].images[0].retryMode,"preview");
assert.equal(requests[0].images[0].requestedQuality,"explicit-preview-fallback");
await client.retryFailedImage(image,image.originalUrl,"original",button);
assert.equal(requests.length,2);
assert.equal(requests[1].images[0].downloadUrl,image.originalUrl);
assert.equal(requests[1].images[0].retryMode,"original");
assert.equal(requests[1].images[0].taskId,"job1");
console.log("PASS explicit preview confirmation and independent original retry");

assert.match(bg,/taskId:String\(item\.taskId\|\|""\)/);
assert.match(gallery,/renderRecoveryActions\(all\)/);
assert.match(gallery,/改用预览图（可能降低画质）/);
assert.match(html,/id="downloadRecovery"/);
assert.match(css,/\.download-recovery\[hidden\]/);
console.log("JINGSOU_1_19_27_RECOVERY_OK");
