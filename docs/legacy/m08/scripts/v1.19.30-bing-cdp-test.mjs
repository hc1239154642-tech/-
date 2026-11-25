import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const bg=fs.readFileSync("background.js","utf8");
const start=bg.indexOf("async function setTrustedFileInput(");
const end=bg.indexOf("\nfunction inspectVisualSearchResults(",start);
assert.ok(start>0&&end>start);
let selected=null,attached=0,detached=0;
const unrelated={
 id:"accountAvatar",name:"account",className:"profile",
 parentElement:{id:"accountSettings",className:"avatar"},
 getAttribute(key){return {accept:"image/png","aria-label":"Change profile photo"}[key]||"";},
 hasAttribute(){return false;}
};
const visual={
 id:"newNavUploaderInput",name:"bingVisual",className:"sbi-image-upload",
 parentElement:{id:"sbi",className:"visual"},
 getAttribute(key){return {accept:"image/png,image/jpeg","aria-label":"visual search upload"}[key]||"";},
 hasAttribute(){return false;}
};
const document={
 querySelectorAll(selector){return selector==="input[type=file]"?[unrelated,visual]:[];}
};
const chrome={debugger:{
 async attach(){attached++},async detach(){detached++},
 async sendCommand(_target,method,args){
  if(method==="Runtime.evaluate"){
    const picked=vm.runInNewContext(args.expression,{document});
    selected=picked;
    return {result:{objectId:picked===visual?"visual-obj":"other-obj"}};
  }
  if(method==="DOM.setFileInputFiles"){
    assert.equal(args.objectId,"visual-obj");
    assert.deepEqual(Array.from(args.files),["C:/test/source-image.jpg"]);
    return {};
  }
  if(method==="Runtime.callFunctionOn")return {result:{value:{connected:true,count:1}}};
  throw Error("unexpected CDP command "+method);
 }
}};
const context=vm.createContext({chrome,Date,Promise,Error,console,setTimeout,clearTimeout});
vm.runInContext(bg.slice(start,end),context);
await context.setTrustedFileInput(4,"C:/test/source-image.jpg","bing-visual");
assert.equal(selected,visual,"must prefer Bing visual uploader over account/profile upload");
assert.equal(attached,1);
assert.equal(detached,1);
// No visual uploader => no unrelated input should be selected.
let blocked=false,removed=false;
const noVisualChrome={debugger:{
 attach:async()=>{},
 detach:async()=>{removed=true},
 async sendCommand(_t,method,args){
  if(method==="Runtime.evaluate"){
    const chosen=vm.runInNewContext(args.expression,{document:{querySelectorAll:s=>s==="input[type=file]"?[unrelated]:[]}});
    assert.equal(chosen,null);
    blocked=true;
    throw Error("BING_VISUAL_UPLOAD_INPUT_NOT_FOUND");
  }
  throw Error("unexpected "+method);
 }
}};
const ctx=vm.createContext({chrome:noVisualChrome,Date,Promise,Error,console,setTimeout,clearTimeout});
vm.runInContext(bg.slice(start,end),ctx);
await assert.rejects(ctx.setTrustedFileInput(1,"C:/test/source-image.jpg","bing-visual"),/BING_VISUAL_UPLOAD_INPUT_NOT_FOUND/);
assert.equal(blocked,true);assert.equal(removed,true);

async function verifyHandoff(observed){
 let removed=false;
 const testChrome={debugger:{
  attach:async()=>{},detach:async()=>{removed=true},
  async sendCommand(_t,method,args){
   if(method==="Runtime.evaluate")return {result:{objectId:"visual-obj"}};
   if(method==="DOM.setFileInputFiles")return {};
   if(method==="Runtime.callFunctionOn")return {result:{value:observed}};
   throw Error("unexpected "+method);
  }
 }};
 const t=vm.createContext({chrome:testChrome,Date,Promise,Error,console,setTimeout,clearTimeout});
 vm.runInContext(bg.slice(start,end),t);
 let error=null;
 try{await t.setTrustedFileInput(1,"C:/test/source-image.jpg","bing-visual");}catch(e){error=e;}
 assert.equal(removed,true,"debugger must detach even on error");
 return error;
}
assert.equal(await verifyHandoff({connected:false,count:0}),null,
 "replaced input must continue to result readiness rather than falsely claim upload failed");
assert.equal(await verifyHandoff({connected:true,count:1}),null);
assert.equal(await verifyHandoff({connected:true,count:0}),null,
 "Bing zero-file input remains unverified; result-page inspection decides actual success");
console.log("PASS Bing CDP visual image file input selected over unrelated profile image input, fails closed");
