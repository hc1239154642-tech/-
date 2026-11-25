const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
async function run(files){
 let count=0;
 const check=(v,m)=>{if(!v)throw Error(m);count++;};
 const load=p=>{const mod={exports:{}};new Function("module","globalThis",files[p])(mod,{});return mod.exports;};
 const bug=load("diagnostic-bugchain.js"),confirm=load("adapters/upload-confirmation.js"),P=load("adapters/provider-readiness.js"),R=load("adapters/read-recovery.js");
 const bg=files["background.js"];
 const extract=(src,a,b,name,deps={})=>{let i=src.indexOf(a),j=src.indexOf(b,i);if(i<0||j<=i)throw Error("source bounds "+name);return new Function(...Object.keys(deps),src.slice(i,j)+"\nreturn "+name)(...Object.values(deps));};
 const optionStamp=new Function(files["options.js"].slice(0,files["options.js"].indexOf("\n}")+2)+"\nreturn localMinuteStamp;")();
 for(const [y,m,d,h,mm,expected] of [[2026,1,1,0,0,"2026-01-01-00-00"],[2026,11,25,6,5,"2026-11-25-06-05"],[2026,12,31,23,59,"2026-12-31-23-59"],[2024,2,29,9,1,"2024-02-29-09-01"]]){
  const fake={getFullYear:()=>y,getMonth:()=>m-1,getDate:()=>d,getHours:()=>h,getMinutes:()=>mm,toISOString:()=>{throw Error("UTC not permitted")}};
  check(bug.exportFilename(fake)===expected+".json","bug filename");check(optionStamp(fake)===expected,"config timestamp");
 }
 check(files["gallery.js"].includes("filename=JingSouBugChain.exportFilename()"),"gallery wired");
 check(files["diagnostics.js"].includes("name=JingSouBugChain.exportFilename()"),"diagnostics wired");
 check(files["options.js"].includes('"镜搜-完整网站配置-"+localMinuteStamp()+".json"'),"config wired");
 for(const p of ["gallery.js","diagnostics.js","options.js"])check(files[p].includes('conflictAction:"uniquify"'),"collision policy "+p);
 for(const code of ["PINTEREST_NAVIGATION_TIMEOUT","PINTEREST_LENS_RESULT_TIMEOUT","PINTEREST_UPLOAD_IN_PROGRESS","YANDEX_RESULT_MEDIA_TIMEOUT","RETRY_FAILED","UPLOAD_CONTROL_NOT_FOUND"]){
   check(bug.code(code)===code,"export "+code);check(confirm.classify(Error(code))===code,"confirmation "+code);
 }
 check(confirm.classify(Object.assign(Error("x"),{code:"PRE_HANDOFF_CONTROL_NOT_FOUND"}))==="UPLOAD_CONTROL_NOT_FOUND","pre-handoff code");
 check(bug.code("OK")==="OK","success code is not redacted");
 check(bug.code("https://private.invalid/token my search")==="ERROR_MESSAGE_REDACTED","privacy");
 const event=(stage,status,errorCode,createdAt)=>({taskId:"t",engineId:"pinterest-lens",stage,status,errorCode,createdAt});
 const chain=bug.buildReport({events:[event("AUTO_RETRY_SKIPPED","failed","UNKNOWN",1),event("PAGE_LOAD_TIMEOUT_CONTINUED","failed","PINTEREST_NAVIGATION_TIMEOUT",2),event("CONTINUATION_DONE","done","",3)]});
 check(chain.chains[0].errorCode==="PINTEREST_NAVIGATION_TIMEOUT","root failure");check(chain.summary.failures===1&&chain.summary.finalFailures===0,"historical vs final");
 for(const mode of ["live","retry","batch"]){check(P.plan({engine:{id:"pinterest-lens",category:"reverse"},capability:{family:"pinterest"},local:true,mode}).timeoutMs===60000,"Pinterest timeout "+mode);}
 check(R.decide({family:"yandex",category:"reverse",error:Error("YANDEX_RESULT_MEDIA_TIMEOUT"),localUpload:true,handoffPossible:true,taskCurrent:true}).allowed,"Yandex media retry");
 check(!R.decide({family:"pinterest",category:"reverse",error:Error("PINTEREST_UPLOAD_IN_PROGRESS"),localUpload:true,handoffPossible:true,taskCurrent:true}).allowed,"no unrelated upload recovery");
 class FakeURL{constructor(s){const m=/^(https?):\/\/([^/]+)(\/.*)$/.exec(s);if(!m)throw Error("invalid");this.protocol=m[1]+":";this.hostname=m[2];this.pathname=m[3].split("?")[0];}}
 for(const mode of ["old-error-busy-new","old-error-new","old-error-timeout","busy-timeout","blocked","unreadable","login","wrong-host","old-baseline","tab-removed","task-changed"]){
   let now=0,reads=0,polls=0,sessionChecks=0,err="",result;
   const url=mode==="login"?"https://in.pinterest.com/login/":mode==="wrong-host"?"https://evil.invalid/lens-search/":"https://in.pinterest.com/lens-search/";
   const deps={Date:{now:()=>now},setTimeout:(f,ms)=>{now+=ms;f()},URL:FakeURL,
    requireCollectorTab:async()=>{if(mode==="tab-removed")throw Error("SEARCH_TAB_REMOVED");return{id:1,url};},
    pinterestSiteErrorVisible:async()=>mode.startsWith("old-error"),
    chrome:{scripting:{executeScript:async()=>{polls++;if(mode==="unreadable")throw Error("not ready");return[{result:{busy:mode==="busy-timeout"||mode==="old-error-busy-new"&&polls===1,blocked:mode==="blocked"}}];}}},
    JingSouResultReadiness:{resultRoute:()=>true},collectImagesFromTab:async()=>{reads++;return mode==="old-error-timeout"?[]:[{url:"new"}];},
    JingSouResultConfirmation:{check:o=>({confirmed:o.images.length>0,count:o.images.length})}};
   const session={current:async()=>{sessionChecks++;if(mode==="task-changed")throw Error("TASK_CHANGED");},accept:async images=>mode==="old-baseline"?[]:images};
   const fn=extract(bg,"async function waitForPinterestLensResults(","const activeLiveSearches","waitForPinterestLensResults",deps);
   try{result=await fn(1,3000,{id:"pinterest-lens",name:"Pinterest"},session)}catch(e){err=e.message}
   const success=["old-error-busy-new","old-error-new"].includes(mode);
   check(Boolean(result?.media)===success,mode+" outcome "+err);
   if(["busy-timeout","blocked","unreadable","login","wrong-host","tab-removed","task-changed"].includes(mode))check(reads===0,mode+" never collect");
   if(mode==="old-error-busy-new")check(polls===2&&reads===1,"busy before collection");
   if(mode==="old-error-timeout")check(err.includes("PINTEREST_SITE_RESULT_ERROR"),"bounded terminal outage");
   if(mode==="busy-timeout"||mode==="old-baseline")check(err.includes("PINTEREST_LENS_RESULT_TIMEOUT"),mode+" timeout");
 }
 for(const mode of ["route-empty","route-late-media","no-route","removed","task-changed"]){
   let now=0,read=0,err="",result,events=[];
   const deps={Date:{now:()=>now},setTimeout:(f,ms)=>{now+=ms;f()},chrome:{tabs:{get:async()=>mode==="removed"?null:{id:1,url:"https://yandex.com.tr/gorsel/search?rpt=imageview&url=fixture"}}},
   JingSouResultReadiness:{resultRoute:()=>mode!=="no-route"},
   collectImagesFromTab:async()=>{read++;return mode==="route-late-media"&&read>=2?[{url:"valid"}]:[]},
   JingSouResultConfirmation:{check:o=>({confirmed:o.images.length>0,count:o.images.length}),validImage:()=>true},
   requireCollectorTab:async()=>({id:1,url:"https://yandex.com.tr/gorsel/search?rpt=imageview&url=fixture"}),
   inspectCollectorSnapshot:async()=>({rawImages:10,visibleImages:0})};
   const fn=extract(bg,"async function waitForYandexFirstResults(","// Read-only retry on a late-rendered","waitForYandexFirstResults",deps);
   try{result=await fn(1,{id:"yandex-tr",category:"reverse"},2200,{session:{current:async()=>{if(mode==="task-changed")throw Error("TASK_CHANGED")},accept:async a=>a},onEvidence:(stage,metrics)=>events.push({stage,metrics})})}catch(e){err=e.message}
   check(Boolean(result?.ready)===(mode==="route-late-media"),mode+" Yandex outcome "+err);
   if(mode==="route-empty")check(err.includes("YANDEX_RESULT_MEDIA_TIMEOUT")&&events.length===2&&events[1].metrics.visibleImages===0,"media pending evidence");
   if(mode==="no-route")check(err.includes("YANDEX_FIRST_RESULTS_TIMEOUT")&&events.length===0,"no route timeout");
   if(mode==="removed"||mode==="task-changed")check(read===0,mode+" fail closed");
 }
 check(!/if\([^\n]*pinterest[^\n]*!page(?:LoadCompleted|Ready)\)/.test(bg),"no hard Pinterest complete gate");
 check(bg.includes("const uploadWorkerLimit=3")&&bg.includes("uploadHandoffLimit:1"),"bounded concurrency declaration");
 // Actual runtime pre-handoff guard, including old-error + exact input and an already-running upload.
 for(const mode of ["old-error-exact","busy","old-error-busy"]){
  let now=0,assign=0,events=[];
  class Transfer{constructor(){const list=[];this.files=list;this.items={add:x=>list.push(x)}}}
  class E{constructor(type){this.type=type;}}
  class File{constructor(){}}
  const attrs={id:"lens-file-upload","data-test-id":"lens-file-upload",accept:"image/png"};
  const node={disabled:false,getAttribute:k=>attrs[k]??null,hasAttribute:k=>Object.hasOwn(attrs,k),parentElement:{id:"",className:"",getAttribute:()=>null},textContent:"",matches:()=>false,closest:()=>null,getBoundingClientRect:()=>({width:0,height:0}),ownerDocument:{defaultView:{DataTransfer:Transfer,Event:E}},dispatchEvent:e=>events.push(e.type)};
  let list=[];Object.defineProperty(node,"files",{get:()=>list,set:v=>{assign++;list=v}});
  const loc={origin:"https://in.pinterest.com",hostname:"in.pinterest.com",pathname:"/lens-search/"};
  const banner={style:{},remove(){},textContent:""};
  const ctx={};const bodyText=mode==="old-error-exact"?"出了点问题":mode==="busy"?"正在上传图片":"出了点问题 正在上传图片";
  const doc={location:loc,body:{innerText:bodyText},documentElement:{append(){}},querySelector:()=>banner,createElement:()=>banner,querySelectorAll:s=>s==="input[type='file']"?[node]:[]};
  const deps={globalThis:ctx,location:loc,document:doc,Date:{now:()=>now},setTimeout:(f,ms)=>{now+=ms;f();return 0},fetch:async()=>({blob:async()=>({size:1000,type:"image/png"})}),File,DataTransfer:Transfer,Event:E};
  for(const p of ["adapters/visual-entry.js","adapters/upload-rules.js","adapters/upload-confirmation.js","adapters/upload-runtime.js"])new Function(...Object.keys(deps),files[p])(...Object.values(deps));
  const ok=await ctx.JingSouUploadRuntime.start({engineId:"pinterest-lens",origin:loc.origin,dataUrl:"data:image/png;base64,AA=="});
  check(ok===(mode==="old-error-exact")&&assign===(ok?1:0),mode+" write count");
  if(!ok)check(ctx.JingSouUploadRuntime.lastEvidence.errorCode==="PINTEREST_UPLOAD_IN_PROGRESS",mode+" code");
 }
 return count;
}
test("R3.9 exact local export names and bounded read/upload state fixtures",async()=>{
 const paths=["background.js","diagnostic-bugchain.js","adapters/upload-runtime.js","adapters/upload-confirmation.js","adapters/provider-readiness.js","adapters/read-recovery.js","options.js","gallery.js","diagnostics.js","adapters/visual-entry.js","adapters/upload-rules.js"];
 assert.ok(await run(Object.fromEntries(paths.map(p=>[p,fs.readFileSync(p,"utf8")])))===74);
});
