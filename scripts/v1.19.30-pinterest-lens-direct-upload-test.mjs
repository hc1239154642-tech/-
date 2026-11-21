import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const engines=fs.readFileSync("engines.js","utf8");
const rules=fs.readFileSync("adapters/upload-rules.js","utf8");
const runtime=fs.readFileSync("adapters/upload-runtime.js","utf8");
const bg=fs.readFileSync("background.js","utf8");
assert.match(engines,/id: "pinterest-lens"[^}\n]*home: "https:\/\/in\.pinterest\.com\/lens-search\/"/);
assert.match(rules,/#lens-file-upload\[data-test-id='lens-file-upload'\]\[type='file'\]/);
assert.match(bg,/if\(\["auth-required","input-not-found","input-rejected"\]\.includes\(pinterestLensUploadState.stage\)\)/);
const statuses=[];
let uploadInput=null;
let createPinTouched=false;
let attached=0,removed=false;
let newImageButton;
const fakeFile={
  id:"lens-file-upload",type:"file",accept:"image/bmp,image/gif,image/jpeg,image/png,image/tiff,image/webp",
  style:{opacity:"0",height:"100%"},files:[],dispatchEvent(){return true;}
};
const selectors={
  "#lens-file-upload[data-test-id='lens-file-upload'][type='file']":fakeFile,
  "input[data-test-id='lens-file-upload'][type='file']":fakeFile,
  "input[type='file'][accept*='image']":fakeFile,
  "input[type='file']":{id:"create-pin-file",files:[]}
};
const document={
 querySelector(sel){if(sel==="#jingsou-upload-status")return null;return selectors[sel]??null;},
 querySelectorAll(selector){return selector.startsWith("button,") && newImageButton ? [newImageButton] : [];},
 createElement(){return {id:"",style:{},remove(){removed=true},set textContent(v){}};},
 documentElement:{append(){attached++}}
};
const ctx=vm.createContext({
 globalThis:{},
 document,location:{hostname:"in.pinterest.com",pathname:"/lens-search/"},
 chrome:{storage:{local:{
  async get(key){return {[key]:{dataUrl:"data:image/png;base64,AAA",fileName:"sample.png",createdAt:1000}};},
  async set(data){statuses.push(data.pinterestLensUploadState);},
  async remove(key){if(key==="pendingUpload_pinterest-lens")uploadInput="removed";}
 }}},
 Date:{now:()=>1001},
 Promise,Error,Uint8Array,
 File:class{constructor(blobs,name,opts){this.blobs=blobs;this.name=name;this.type=opts.type;}},
 DataTransfer:class{constructor(){this.items={add:file=>{this.files=[file];}};this.files=[];}},
 Event:class{constructor(type,options){this.type=type;this.options=options;}},
 fetch:async()=>({blob:async()=>({type:"image/png"})}),
 setTimeout(callback, timeout){if(timeout===500)queueMicrotask(callback);return 1;},clearTimeout(){}
});
ctx.globalThis.JingSouUploadRules=undefined;
vm.runInContext(rules+"\n"+runtime,ctx);
const result=await ctx.globalThis.JingSouUploadRuntime.start();
assert.equal(fakeFile.files.length,1,"transparent exact Pinterest Lens file input accepts image");
assert.equal(fakeFile.files[0].name,"sample.png");
assert.equal(fakeFile.style.opacity,"0","hidden-by-opacity Lens control is valid");
assert.equal(uploadInput,"removed","successful handoff clears pending entry");
assert.equal(statuses.at(-1).stage,"input-set");
assert.equal(createPinTouched,false);
assert.match(runtime,/const input=pinterest\?directLensInput:find\(document,rule\.selectors\)/,
 "Pinterest may only upload to exact Lens file input");
assert.match(runtime,/pinterest&&!directLensInput&&!lensActivated/,
 "Lens button click is unnecessary when the upload input already exists");
assert.equal(attached>0,true);
console.log("PASS Pinterest logged-in /lens-search/ transparent #lens-file-upload receives data:image; no Lens-button gate or Create Pin fallback");

let clicks = 0;
const previousInput = {...fakeFile, files: []};
const replacementInput = {...fakeFile, files: []};
const lensInputSelector = "#lens-file-upload[data-test-id='lens-file-upload'][type='file']";
selectors[lensInputSelector] = previousInput;
newImageButton = {
  textContent: " 搜索新图片 ",
  getAttribute: () => null,
  getBoundingClientRect: () => ({width: 100, height: 30}),
  click() {
    clicks++;
    selectors[lensInputSelector] = replacementInput;
  }
};
await ctx.globalThis.JingSouUploadRuntime.start();
assert.equal(clicks, 1);
assert.equal(previousInput.files.length, 0);
assert.equal(replacementInput.files[0].name, "sample.png");
console.log("PASS Pinterest Search new image is clicked once before filling the refreshed Lens input");

const gallery = fs.readFileSync("gallery.js", "utf8");
const gallerySource = gallery.slice(
  gallery.indexOf("async function galleryEngineValue("),
  gallery.indexOf("const engineResultCollecting")
);
const retrySource = gallery.slice(
  gallery.indexOf("async function retryEngine("),
  gallery.indexOf("\n}", gallery.indexOf("async function retryEngine(")) + 2
);
const imageUrl = "https://images.example.test/photo.jpg";
const imageData = "data:image/jpeg;base64,AQID";
const messages = [];
let granted = true;
const summary = {};
const galleryContext = vm.createContext({
  isCustomReverseEngine: () => false,
  URL,
  $: selector => selector === "#summary" ? summary : { checked: false },
  state: { engineCategory: "reverse", images: [], sourceImage: imageUrl, taskId: "gallery-task" },
  chrome: {
    permissions: { request: async ({ origins }) => {
      assert.equal(origins[0], "https://images.example.test/*");
      return granted;
    } },
    runtime: { sendMessage: async message => {
      messages.push(message);
      return { ok: true, dataUrl: imageData, count: 1 };
    } }
  }
});
vm.runInContext(gallerySource + retrySource, galleryContext);
const lens = { id: "pinterest-lens", mode: "assist", name: "Pinterest Lens" };
for (const [entry, messageType] of [["openEnginePage", "openSearches"], ["retryEngine", "retryLiveEngine"]]) {
  messages.length = 0;
  await galleryContext[entry](lens);
  assert.equal(messages[0].type, "prepareSelectedImageForUpload");
  assert.equal(messages[0].url, imageUrl);
  assert.equal(messages[1].type, messageType);
  assert.equal(messages[1].value, imageData);
}
messages.length = 0;
granted = false;
await galleryContext.openEnginePage(lens);
assert.equal(messages.length, 0);
assert.match(summary.textContent, /未授权/);
galleryContext.state.sourceImage = imageData;
await galleryContext.openEnginePage(lens);
assert.equal(messages.length, 1);
assert.equal(messages[0].value, imageData);
console.log("PASS Gallery Pinterest open and retry upload selected image bytes");
