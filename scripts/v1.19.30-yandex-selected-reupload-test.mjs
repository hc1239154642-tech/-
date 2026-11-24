import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const bg=fs.readFileSync("background.js","utf8"),gallery=fs.readFileSync("gallery.js","utf8");
const start=bg.indexOf("async function prepareSelectedImageForUpload(");
const end=bg.indexOf("\nasync function uploadSearchImage(",start);
assert.ok(start>0&&end>start);
const source=bg.slice(start,end);
const prep=(await import("../selected-image-preparer.js")).default;
let fetchCalls=0,permitted=true,respType="image/jpeg",length=5,code=200;
const jpeg=new Uint8Array([0xff,0xd8,0xff,0xe0,0,0,0xff,0xd9]);
const payload=new Blob([jpeg],{type:"image/jpeg"});
const context=vm.createContext({URL,Error,Number,String,AbortController,
 setTimeout:()=>1,clearTimeout:()=>{},JingSouSelectedImageUpload:prep,
 chrome:{permissions:{contains:async()=>permitted}},
 fetch:async()=>{fetchCalls++;return {ok:code===200,status:code,headers:{get:key=>
  key==="content-type"?respType:key==="content-length"?String(length):""},
  blob:async()=>payload};},
 blobToDataUrl:async blob=>"data:"+blob.type+";base64,"+Buffer.from(await blob.arrayBuffer()).toString("base64")});
vm.runInContext(source,context);
const ok=await context.prepareSelectedImageForUpload("https://publisher.example.org/assets/photo.jpg");
assert.equal(ok.dataUrl,"data:image/jpeg;base64,"+Buffer.from(jpeg).toString("base64"));
assert.equal(ok.size,jpeg.length);
permitted=false;
await assert.rejects(context.prepareSelectedImageForUpload("https://publisher.example.org/assets/photo.jpg"),/PERMISSION_REQUIRED/);
permitted=true;respType="text/html";
await assert.rejects(context.prepareSelectedImageForUpload("https://publisher.example.org/assets/photo.jpg"),/NOT_SUPPORTED/);
respType="image/jpeg";length=50*1024*1024;
await assert.rejects(context.prepareSelectedImageForUpload("https://publisher.example.org/assets/photo.jpg"),/SOURCE_TOO_LARGE/);
await assert.rejects(context.prepareSelectedImageForUpload("file:///C:/private.png"),/URL_INVALID/);
assert.ok(fetchCalls>0);
assert.match(bg,/if \(message.type === "prepareSelectedImageForUpload"\)/);
const selStart=gallery.indexOf("async function searchSelected() {");
const selEnd=gallery.indexOf("\nfunction isImageHttpUrl(",selStart);
const selected=gallery.slice(selStart,selEnd);
assert.ok(selStart>0&&selEnd>selStart);
assert.match(selected,/needsUpload \? await readGalleryImage\(value\)/);
assert.match(selected,/uploadValue:upload/);
assert.match(bg,/engine.mode === "assist" \|\| engine.id.startsWith\("yandex"\)/);
assert.match(selected,/type: "liveCollectSearches"/);
assert.match(bg,/if\(engineId==="bing-visual"\|\|engineId\.startsWith\("yandex"\)\)handoff="input-empty-unverified"/);
assert.match(bg,/if\(id\.startsWith\('yandex'\)\)/);
console.log("PASS Selected search prepares shared bytes for assist/Yandex and preserves URL modes; large originals have a bounded 40MiB source ceiling");

const sent = [];
const picked = {url:"https://cdn.example/result.png",resultId:"picked"};
const buttons = {"#searchSelected":{},"#preferOriginal":{checked:true},"#summary":{}};
const bytes="data:image/png;base64,AAE=";
const fixture = vm.createContext({
  $:value => buttons[value],
  state:{selected:new Set(["picked"]),images:[picked],enabledReverse:["google-lens","pinterest-lens","yandex-kz"]},
  ENGINE_CATALOG:["google-lens","pinterest-lens","yandex-kz","bing-visual"].map(id=>({
    id,category:"reverse",mode:id==="pinterest-lens"?"assist":"url"
  })),
  isCustomReverseEngine:()=>false,
  resultSelectionId:image=>image.resultId,
  chooseQualityDownload:image=>({url:image.url,quality:"preview-only",confirmed:false}),
  readGalleryImage:async url => {assert.equal(url,picked.url); return bytes;},
  chrome:{storage:{local:{get:async()=>({})}},runtime:{sendMessage:async message=>{
    sent.push(message);
    return {ok:true,count:2};
  }}}
});
vm.runInContext(selected,fixture);
await fixture.searchSelected();
assert.equal(sent.length,1);
assert.equal(sent[0].value,picked.url);
assert.equal(sent[0].uploadValue,bytes);
assert.deepEqual(Array.from(sent[0].engines,entry=>entry.id),["google-lens","pinterest-lens","yandex-kz"]);
assert.equal(buttons["#searchSelected"].disabled,false);
