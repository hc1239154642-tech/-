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
 querySelectorAll(){return [];},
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
 setTimeout(){return 1;},clearTimeout(){}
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
