const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
async function runtimeCases(entry,runtime,rules,confirm){
 const check=(ok,msg)=>{if(!ok)throw Error(msg);};
 const samples=[
 ["google-lens-hk",{name:"encoded_image",accept:"image/png"},"www.google.com.hk","/"],
 ["bing-visual",{id:"sb_fileinput",multiple:""},"www.bing.com","/images"],
 ["pinterest-lens-jp",{id:"lens-file-upload",style:"opacity:0"},"jp.pinterest.com","/lens-search/"],
 ["yandex-tr",{class:"CbirCore-FileInput",hidden:""},"yandex.com.tr","/gorsel/search"],
 ["yandex-kz",{id:"image-search",class:"image-search__picker"},"yandex.kz","/"],
 ["lenso",{class:"upload-input"},"lenso.ai","/zh"],
 ["3d66-image",{id:"newNavUploaderInput"},"www.3d66.com","/sotu/search_result/index/1-2"]];
 let count=0;
 for(const [id,attrs,host,path] of samples)for(const mode of ["success","duplicate","event-error","disabled","wrong-origin","source-invalid"]){
  let now=0,assign=0,events=[],closed=0,decoded=0;
  const loc={origin:"https://"+host,hostname:host,pathname:path};
  class Transfer{constructor(){const arr=[];this.files=arr;this.items={add:x=>arr.push(x)};}}
  class Ev{constructor(type){this.type=type;}}
  class FileFixture{constructor(parts,name,opts){this.parts=parts;this.name=name;this.type=opts.type;}}
  const mk=(a,disabled=false)=>{
   const node={disabled,getAttribute:k=>a[k]??null,hasAttribute:k=>Object.hasOwn(a,k),parentElement:{id:"",className:"",getAttribute:()=>null},textContent:"",matches:()=>false,closest:()=>null,getBoundingClientRect:()=>({width:0,height:0}),ownerDocument:{defaultView:{DataTransfer:Transfer,Event:Ev}},dispatchEvent:e=>{events.push(e.type);if(mode==="event-error")throw Error("fixture");}};
   let current=[];Object.defineProperty(node,"files",{get:()=>current,set:v=>{assign++;current=v}});return node;
  };
  const input=mk(attrs,mode==="disabled"),files=mode==="duplicate"?[input,mk(attrs)]:[input];
  const banner={style:{},remove(){},textContent:""};
  const doc={location:loc,body:{innerText:"fixture"},documentElement:{append(){}},querySelector:()=>banner,createElement:()=>banner,querySelectorAll:s=>s==="input[type='file']"?files:[]};
  const ctx={};
  const deps={globalThis:ctx,location:loc,document:doc,Date:{now:()=>now},setTimeout:(f,ms)=>{now+=ms;f();return 0},fetch:async()=>({blob:async()=>({size:mode==="source-invalid"?0:1000,type:"image/png"})}),File:FileFixture,DataTransfer:Transfer,Event:Ev,createImageBitmap:async()=>{decoded++;return{width:250,height:250,close(){closed++}}}};
  for(const src of [entry,rules,confirm,runtime])new Function(...Object.keys(deps),src)(...Object.values(deps));
  const result=await ctx.JingSouUploadRuntime.start({engineId:id,origin:mode==="wrong-origin"?"https://wrong.invalid":loc.origin,dataUrl:"data:image/png;base64,AA=="});
  check(result===(mode==="success"),id+" "+mode+" result");
  check(assign===(["success","event-error"].includes(mode)?1:0),id+" "+mode+" single assignment");
  const evidence=ctx.JingSouUploadRuntime.lastEvidence;
  if(mode==="success"){check(events.join(",")==="input,change",id+" dispatch");check(evidence.fileInputAccepted===true&&!evidence.confirmed,id+" evidence");}
  if(mode==="duplicate")check(evidence.errorCode==="UPLOAD_CONTROL_AMBIGUOUS",id+" duplicate evidence "+evidence.errorCode);
  if(mode==="event-error")check(evidence.handoffAttempted&&!evidence.fileInputAccepted,id+" no retry");
  if(id==="lenso"&&mode==="success")check(decoded===1&&closed===1,"Lenso bitmap released");
  count++;
 }
 return count;
}
test("R3.8 in-memory upload runtime handoff and fail-closed paths",async()=>assert.equal(await runtimeCases(...["adapters/visual-entry.js","adapters/upload-runtime.js","adapters/upload-rules.js","adapters/upload-confirmation.js"].map(p=>fs.readFileSync(p,"utf8"))),42));
