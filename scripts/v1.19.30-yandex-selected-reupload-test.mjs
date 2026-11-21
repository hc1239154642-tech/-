import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const bg=fs.readFileSync("background.js","utf8"),gallery=fs.readFileSync("gallery.js","utf8");
const start=bg.indexOf("async function prepareSelectedImageForUpload(");
const end=bg.indexOf("\nasync function preparePendingUpload(",start);
assert.ok(start>0&&end>start);
const source=bg.slice(start,end);
let fetchCalls=0,permitted=true,respType="image/jpeg",length=5,code=200;
const payload=new Blob([new Uint8Array([1,2,3,4,5])],{type:"image/jpeg"});
const context=vm.createContext({URL,Error,Number,String,AbortController,
 setTimeout:()=>1,clearTimeout:()=>{},chrome:{permissions:{contains:async()=>permitted}},
 fetch:async()=>{fetchCalls++;return {ok:code===200,status:code,headers:{get:key=>
  key==="content-type"?respType:key==="content-length"?String(length):""},
  blob:async()=>payload};},
 blobToDataUrl:async blob=>"data:"+blob.type+";base64,AQIDBAU="});
vm.runInContext(source,context);
const ok=await context.prepareSelectedImageForUpload("https://publisher.example.org/assets/photo.jpg");
assert.equal(ok.dataUrl,"data:image/jpeg;base64,AQIDBAU=");
assert.equal(ok.size,5);
permitted=false;
await assert.rejects(context.prepareSelectedImageForUpload("https://publisher.example.org/assets/photo.jpg"),/PERMISSION_REQUIRED/);
permitted=true;respType="text/html";
await assert.rejects(context.prepareSelectedImageForUpload("https://publisher.example.org/assets/photo.jpg"),/NOT_SUPPORTED/);
respType="image/jpeg";length=20*1024*1024;
await assert.rejects(context.prepareSelectedImageForUpload("https://publisher.example.org/assets/photo.jpg"),/TOO_LARGE/);
await assert.rejects(context.prepareSelectedImageForUpload("file:///C:/private.png"),/URL_INVALID/);
assert.ok(fetchCalls>0);
assert.match(bg,/if \(message.type === "prepareSelectedImageForUpload"\)/);
const selStart=gallery.indexOf("async function searchSelected() {"),selEnd=gallery.indexOf("\nfunction isImageHttpUrl(",selStart);
assert.ok(selStart>0&&selEnd>selStart);
const selected=gallery.slice(selStart,selEnd);
assert.ok(selected.indexOf("chrome.permissions.request")<selected.indexOf("await chrome.storage.local.get"),
 "permission prompt must occur before first await in user gesture");
assert.match(selected,/const needsBytes=availableEngines\.some\(id=>id\.startsWith\("yandex"\)\)/);
assert.match(selected,/type:"prepareSelectedImageForUpload"/);
assert.match(selected,/value=prepared\.dataUrl/);
assert.match(selected,/if\(!prepared\?\.ok\|\|!prepared\.dataUrl\)/);
assert.match(gallery,/state\.enabledReverse=\[\.\.\.enabled\]/);
console.log("PASS selected gallery image → authorized bytes → Yandex local upload; reject hotlink/auth/unsupported/oversize safely");
