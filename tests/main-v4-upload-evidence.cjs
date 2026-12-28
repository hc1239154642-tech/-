const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
function entryTests(source){
 const mod={exports:{}};new Function("module",source)(mod);const api=mod.exports;
 const check=(x,m)=>{if(!x)throw Error(m)};let n=0;
 const make=({id="",name="",accept="",panel=false,disabled=false,label="",explicit=false}={})=>{
  const node={localName:"input",type:"file",isConnected:true,disabled,parentElement:{id:"",className:"",getAttribute:()=>""},
   getAttribute:k=>({id,name,accept,"aria-label":label}[k]||""),hasAttribute:()=>false,
   matches:s=>(explicit&&s.includes("sbi"))||(!!label&&s.includes("以圖片搜尋")),closest:s=>panel&&s.includes("sbi")?{}:null,
   textContent:label,getBoundingClientRect:()=>({width:25,height:25}),click(){}};
  return node;
 };
 const origin="https://www.bing.com";
 function root({files=[],buttons=[],frames=[],url=origin}={}){
  const location=new URL(url);return {location,querySelectorAll:s=>{
   if(s==="input[type='file']")return files;
   if(s==="iframe")return frames;
   if(s==="*")return [];
   if(s==="button,[role='button']"||s.includes("以圖片搜尋")||s.includes("以图搜图")||s.includes("Google Lens"))return buttons;
   if(s.includes("input"))return files.filter(n=>{
    const id=n.getAttribute("id"),name=n.getAttribute("name");
    return s.includes("encoded_image")?name==="encoded_image":s.includes("sb_fileinput")?id==="sb_fileinput":true;
   });
   return [];
  }};
 }
 const input=make({name:"file",accept:"image/*",panel:true}),generic=make({name:"file",accept:"image/*"}),avatar=make({id:"avatar-upload",panel:true,accept:"image/*"});
 for(const id of ["bing-visual","bing-visual-us","bing-visual-jp","bing-visual-fr"]){
  check(api.scan(id,root({files:[generic,input,avatar]})).input===input,"Bing panel");n++;
  check(api.scan(id,root({files:[generic,avatar]})).status!=="input-ready","unscoped");n++;
  check(api.scan(id,root({frames:[{contentDocument:root({files:[input]})}]})).input===input,"same origin iframe");n++;
  check(api.scan(id,root({frames:[{contentDocument:root({files:[input],url:"https://other.test"})}]})).status!=="input-ready","cross origin");n++;
  check(api.scan(id,root({files:[input,make({name:"file",panel:true,accept:"image/*"})]})).status==="ambiguous","ambiguity");n++;
 }
 const camera=make({label:"以圖片搜尋"});
 check(api.scan("google-lens-hk",root({buttons:[camera],url:"https://www.google.com"})).status==="button-ready","traditional label");n++;
 return n;
}
function diagnosticTests(source){
 const mod={exports:{}};new Function("module",source)(mod);const api=mod.exports;
 let n=0;
 for(const code of ["UPLOAD_CONTROL_AMBIGUOUS","UPLOAD_SOURCE_DECODE_FAILED","UPLOAD_SCRIPT_INJECTION_FAILED","UPLOAD_RUNTIME_EXCEPTION","UPLOAD_TARGET_HOST_MISMATCH","UPLOAD_BASELINE_READ_FAILED","SITE_REJECTED_UPLOAD","SOGOU_SITE_REJECTED_UPLOAD","YANDEX_FIRST_RESULTS_TIMEOUT","AUTO_RECOVERY_EMPTY"]){
  const x=api.normalizeEvent({stage:"UPLOAD_EXECUTION",status:"failed",errorCode:code+": https://private.test/sensitive",searchStrategy:"retry-memory-upload",metrics:{fileInputs:2,eligibleInputs:1,uploadBytes:500,handoffAttempted:0,query:"secret",url:"secret"}});
  if(x.errorCode!==code||x.searchStrategy!=="retry-memory-upload"||x.metrics.fileInputs!==2||JSON.stringify(x).includes("secret")||JSON.stringify(x).includes("private.test"))throw Error("privacy "+code);
  n++;
 }
 return n;
}
async function sogouTests(bg,confirmation){
 const a=bg.indexOf("async function uploadSearchImage("),b=bg.indexOf("// Route categories contain",a);
 if(a<0||b<=a)throw Error("boundaries");
 const C={exports:{}};new Function("module",confirmation)(C);
 const check=(x,m)=>{if(!x)throw Error(m)};
 let n=0;
 for(const first of ["pic.sogou.com","image.sogou.com"])for(const mode of ["recover","persistent","attempted","blocked","cancelled","redirect"]){
  let current="https://"+first+"/",valid=true,changes=0,attempts=0;const traces=[];
  class FixtureURL{constructor(raw){const m=/^(https?):\/\/([^/?#]+)([^?#]*)/.exec(raw);if(!m)throw Error("bad URL");this.protocol=m[1]+":";this.hostname=m[2];this.origin=this.protocol+"//"+this.hostname;this.pathname=m[3]||"/";this.href=raw;}}
  const chrome={tabs:{update:async(_id,p)=>{changes++;current=mode==="redirect"?"https://other.test/":p.url;if(mode==="cancelled")valid=false;}},scripting:{executeScript:async q=>{
   if(q.files)return [];attempts++;
   const success=mode==="recover"&&attempts===2;
   const evidence=success?{phase:"FILE_SET",handoffAttempted:true,fileInputAccepted:true,steps:[]}:{phase:"FAILED",errorCode:"UPLOAD_CONTROL_NOT_FOUND",handoffAttempted:mode==="attempted",fileInputAccepted:false,siteResultRoute:false,steps:[{stage:"FAILED"}]};
   return [{frameId:0,documentId:"doc-1",result:{uploaded:success,evidence}}];
  }}};
  const deps={URL:FixtureURL,chrome,ResourceCollector:{executeBound:async(_chrome,_tabId,expectedUrl,_func,_args,options={})=>({documentId:options.documentId||"doc-1",result:expectedUrl})},injectUploadAdapter:async()=>{},traceCollectorDocument:()=>{},requireCollectorTab:async()=>({id:1,url:current}),uploadHome:()=>"https://pic.sogou.com/",isYandexSearchHost:()=>false,recordBugTraceBatch:r=>traces.push(...r),JingSouUploadConfirmation:C.exports,
   inspectPreHandoffRetry:async()=>({taskCurrent:true,sameEntry:true,blocked:mode==="blocked"}),assertUploadTarget:async(_id,url,isCurrent)=>{if(url!==current||!await isCurrent())throw Error("UPLOAD_CANCELLED");},
   waitForTabReady:async()=>true,isTransientFrameRemoved:()=>false};
  const fn=new Function(...Object.keys(deps),bg.slice(a,b)+"\nreturn uploadSearchImage;")(...Object.values(deps));
  let success=false;try{success=(await fn(1,{id:"sogou-visual",category:"reverse",name:"sogou"},"data:image/png;base64,AA==","task",()=>valid)).status==="input-set"}catch{}
  check(success===(mode==="recover"),"outcome "+mode);
  check(changes===(["attempted","blocked"].includes(mode)?0:1),"navigation "+mode);
  check(attempts===(["recover","persistent"].includes(mode)?2:1),"attempt count "+mode);
  n++;
 }
 return n;
}
test("R3.7 scoped file input, same-origin frames and regional camera",()=>assert.equal(entryTests(fs.readFileSync("adapters/visual-entry.js","utf8")),21));
test("R3.7 structured private diagnostic fields",()=>assert.equal(diagnosticTests(fs.readFileSync("diagnostic-bugchain.js","utf8")),10));
test("R3.7 Sogou alternate entry only before confirmed no handoff",async()=>assert.equal(await sogouTests(fs.readFileSync("background.js","utf8"),fs.readFileSync("adapters/upload-confirmation.js","utf8")),12));

async function baselineCases(bg){
 const a=bg.indexOf("async function createUploadResultSession("),b=bg.indexOf("\nfunction createSearchPageAPI(",a);
 if(a<0||b<=a)throw Error("source bounds");
 let count=0;
 for(const mode of ["error-page","empty-error-page","valid-results","baseline-error","context-changed","home"]){
  let reads=0,checks=0,baseline;
  const deps={recordBugTraceBatch:()=>{},chrome:{scripting:{executeScript:async()=>[{result:["error-page","empty-error-page"].includes(mode)}]}},executeReadAfterNavigation:async(_tab,run)=>run(),JingSouEngineCapabilities:{describe:()=>({family:"pinterest"})},JingSouResultReadiness:{resultRoute:()=>mode!=="home"},
    pinterestSiteErrorVisible:async()=>["error-page","empty-error-page"].includes(mode),collectImagesFromTab:async()=>{reads++;if(["baseline-error","empty-error-page"].includes(mode))throw Error("error page");return [{url:"https://fixture.test/image.jpg"}];},
    assertUploadTarget:async()=>{checks++;if(mode==="context-changed"&&checks>1)throw Error("TASK_CHANGED")},
    JingSouUploadResultSession:{make:o=>{baseline=o.baseline;return {ok:true}}},requireCollectorTab:async()=>{},JingSouSearchContinuation:{identity:x=>x.url},JingSouResultConfirmation:{validImage:()=>true}};
  const fn=new Function(...Object.keys(deps),bg.slice(a,b)+"\nreturn createUploadResultSession;")(...Object.values(deps));
  let ok=false,err="";try{ok=(await fn("task",1,{id:"pinterest-lens-us"},"https://www.pinterest.com/lens-search/",()=>true)).ok}catch(e){err=e.message}
  if(ok!==!["baseline-error","context-changed"].includes(mode))throw Error("outcome "+mode+" "+err);
  const expectedReads=mode==="baseline-error"?3:["error-page","empty-error-page","home","context-changed"].includes(mode)?0:1;if(reads!==expectedReads)throw Error("baseline reads "+mode+" got "+reads);
  if(ok&&baseline.length!==(mode==="valid-results"?1:0))throw Error("baseline data "+mode);
  if(mode==="baseline-error"&&!err.includes("UPLOAD_BASELINE_READ_FAILED"))throw Error("unstructured baseline error");
  count++;
 }
 return count;
}
test("Pinterest explicit error page does not block upload before baseline creation; other baseline errors fail closed",async()=>assert.equal(await baselineCases(fs.readFileSync("background.js","utf8")),6));
