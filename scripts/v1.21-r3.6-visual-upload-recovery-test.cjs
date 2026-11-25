const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const files=Object.fromEntries(["adapters/visual-entry.js","adapters/upload-runtime.js","adapters/upload-confirmation.js","adapters/upload-rules.js","background.js","search-result-readiness.js","adapters/provider-readiness.js"].map(path=>[path,fs.readFileSync(path,"utf8")]));
function testEntry(files){
 let n=0;const check=(x,m)=>{if(!x)throw Error(m)};
 const build=()=>{const m={exports:{}};new Function("module",files["adapters/visual-entry.js"])(m);return m.exports};
 const api=build();
 const fake=(o={})=>({disabled:!!o.disabled,parentElement:{id:o.parentId||"",className:o.parentClass||"",getAttribute:()=>null},
  getAttribute:k=>({id:o.id,name:o.name,class:o.className,accept:o.accept,"aria-label":o.label}[k]||""),hasAttribute:k=>k==="capture"&&o.capture===true,
  matches:()=>!!o.explicit,closest:()=>o.scoped?{}:null,getBoundingClientRect:()=>({width:40,height:30}),textContent:o.label||"",click(){o.clicked=true;}});
 const root=(inputs,buttons=[])=>({querySelectorAll:s=>s==="input[type='file']"?inputs:s==="*"?[]:buttons});
 const ids=["google-lens","google-lens-hk","google-lens-jp","google-lens-uk","google-lens-de","google-lens-fr","google-lens-ca","google-lens-au","bing-visual","bing-visual-us","bing-visual-uk","bing-visual-de","bing-visual-fr","bing-visual-jp","bing-visual-ca","bing-visual-au","bing-visual-hk","baidu","sogou-visual"];
 for(const id of ids){
  const good=fake({id:id.startsWith("google")?"encoded_image":id.startsWith("bing")?"newNavUploaderInput":"upload-image",accept:"image/*",explicit:true});
  const bad=fake({id:"account-avatar-upload",accept:"image/*",explicit:true});
  check(api.scan(id,root([bad,good])).input===good,id+" correct input");n++;
  check(api.scan(id,root([bad])).status!=="input-ready",id+" avatar");n++;
  check(api.scan(id,root([good,fake({id:good.getAttribute("id"),accept:"image/*",explicit:true})])).status==="ambiguous",id+" ambiguous");n++;
  const btn=fake({label:"visual search",explicit:true});check(api.scan(id,root([], [btn])).button===btn,id+" button");n++;
 }
 return n;
}
function makeRuntime(files,{id="google-lens-hk",mode="normal"}={}){
 let tick=0,clicks=0,writes=0,changes=0,ready=mode!=="blank"&&mode!=="pinterest-error",bannerNode=null;
 const text=mode==="pinterest-error"?"出了点问题 我们暂时无法显示任何结果":"";
 const doc={body:{innerText:text},documentElement:{append(n){bannerNode=n}},createElement(){return {style:{},remove(){bannerNode=null}}},querySelector(s){return s==="#jingsou-upload-status"?bannerNode:null;},querySelectorAll(s){if(mode==="pinterest-error"&&s.includes("lens-file-upload")&&s.startsWith("button"))return [button];return ready?[input]:[];}};
 const button={disabled:false,getAttribute:k=>k==="aria-label"?"搜索新图片":"",textContent:"搜索新图片",getBoundingClientRect:()=>({width:40,height:25}),click(){clicks++;ready=true;doc.body.innerText="";}};
 const input={_files:[],get files(){return this._files},set files(v){writes++;this._files=v;},dispatchEvent(e){if(e.type==="change"){changes++;if(mode==="sogou-error")doc.body.innerText="上传失败，请检查网络后重试";}}};
 const location={origin:"https://site.test",hostname:"site.test",pathname:mode==="pinterest-error"?"/lens-search/":"/"};
 const realm={};new Function("globalThis",files["adapters/upload-confirmation.js"])(realm);new Function("globalThis",files["adapters/upload-rules.js"])(realm);
 realm.JingSouVisualEntry={scan:()=>ready?{status:"input-ready",input}:{status:"not-found"},open:()=>{clicks++;ready=true;return {opened:true}}};
 class FileMock{constructor(parts,name,opts){this.parts=parts;this.name=name;this.type=opts.type;}}
 class Transfer{constructor(){this.files=[];this.items={add:x=>this.files.push(x)};}}
 class Ev{constructor(type){this.type=type}}
 const clock={now:()=>tick};const timeout=(f,ms)=>{tick+=ms;f();};
 new Function("globalThis","document","location","Date","setTimeout","fetch","File","DataTransfer","Event",files["adapters/upload-runtime.js"])(realm,doc,location,clock,timeout,async()=>({blob:async()=>({type:"image/png"})}),FileMock,Transfer,Ev);
 return {run:()=>realm.JingSouUploadRuntime.start({engineId:id,origin:location.origin,dataUrl:"data:image/png;base64,AA=="}),result:()=>({writes,changes,clicks,evidence:realm.JingSouUploadRuntime.lastEvidence})};
}
async function testRuntime(files){
 let n=0;const check=(x,m)=>{if(!x)throw Error(m)};
 for(const id of ["google-lens-hk","bing-visual-fr","yandex-tr","baidu","sogou-visual","pinterest-lens-fr"]){
  const f=makeRuntime(files,{id});check(await f.run(),id+" no success");const r=f.result();check(r.writes===1&&r.changes===1&&r.evidence.phase==="FILE_SET",id+" duplicate or missing input");n++;
 }
 const s=makeRuntime(files,{id:"sogou-visual",mode:"sogou-error"});check(!await s.run(),"Sogou rejected not detected");check(s.result().writes===1&&s.result().evidence.errorCode==="SITE_REJECTED_UPLOAD"&&s.result().evidence.handoffAttempted,"Sogou evidence");n++;
 const p=makeRuntime(files,{id:"pinterest-lens-fr",mode:"pinterest-error"});check(await p.run(),"Pinterest new image path");check(p.result().clicks===1&&p.result().writes===1,"Pinterest repeated click");n++;
 const b=makeRuntime(files,{id:"baidu",mode:"blank"});check(!await b.run(),"blank success");check(b.result().writes===0&&b.result().evidence.errorCode==="UPLOAD_PAGE_BLANK"&&!b.result().evidence.handoffAttempted,"blank evidence");n++;
 return n;
}
test("R3.6 scoped visual entries reject unrelated or ambiguous uploads",()=>assert.equal(testEntry(files),76));
test("R3.6 runtime distinguishes file handoff, site rejection, blank page and explicit Pinterest new image",async()=>assert.equal(await testRuntime(files),9));
