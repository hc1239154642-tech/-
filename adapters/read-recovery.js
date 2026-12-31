/* M01.4B: bounded automatic read-only recovery; no upload or navigation API. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;if(root)root.JingSouReadRecovery=api;})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const families=["google","bing","pinterest","yandex"];
const transient=new Set(["UPLOAD_HANDOFF_UNVERIFIED","RESULT_ROUTE_UNCONFIRMED","RESULT_PARSE_EMPTY","PAGE_COLLECTION_FAILED","PAGE_LOAD_TIMEOUT","YANDEX_FIRST_RESULTS_TIMEOUT","YANDEX_RESULT_MEDIA_TIMEOUT","PINTEREST_LENS_RESULT_TIMEOUT","NO_RESULTS"]);
function classify(error){
 const raw=String(error?.message||error||"").slice(0,2000).replace(/https?:\/\/[^\s"'<>]+/gi," ").replace(/data:image\/[^\s"'<>]+/gi," ").toUpperCase();
 if(/CONTEXT_LOST|TASK_CHANGED|SEARCH_TASK_CHANGED|SEARCH_TAB_REMOVED|SEARCH_TAB_CLOSED|RESULT_CONTEXT_CHANGED|USER_STOPPED|UPLOAD_CANCELLED/.test(raw))return "CONTEXT_LOST";
 if(/ACCESS_BLOCKED|LOGIN_REQUIRED|SIGN.IN|请先.{0,10}登录|请登录|CAPTCHA|RECAPTCHA|VERIFY YOU ARE HUMAN|人机验证|验证码|PERMISSION_REQUIRED|SITE_REQUIRES_VERIFICATION|ACCESS_DENIED/.test(raw))return "ACCESS_BLOCKED";
 if(/UPLOAD_HANDOFF_UNVERIFIED/.test(raw))return "UPLOAD_HANDOFF_UNVERIFIED";
 if(/UPLOAD_FAILURE|UPLOAD_BASELINE_READ_FAILED|UPLOAD_SCRIPT_INJECTION_FAILED|UPLOAD_TARGET_CHANGED|YANDEX_UPLOAD_NOT_CONFIRMED|UPLOAD_NOT_CONFIRMED|UPLOAD_INPUT_EMPTY|UPLOAD_CONTROL_NOT_FOUND|UPLOAD_FAILED|SITE_REJECTED_UPLOAD|PINTEREST_UPLOAD_IN_PROGRESS|PINTEREST_SITE_RESULT_ERROR/.test(raw))return "UPLOAD_FAILURE";
 return [...transient].find(code=>new RegExp("(^|[^A-Z0-9_])"+code+"(?=$|[^A-Z0-9_])").test(raw))||(/AUTO_RECOVERY_EMPTY/.test(raw)?"AUTO_RECOVERY_EMPTY":"UNKNOWN");
}
function decide({family,category,error,hasResults=false,taskCurrent=false,attempt=0,localUpload=false,handoffPossible=false}={}){
 const code=classify(error);
 const handoffUncertain=code==="UPLOAD_HANDOFF_UNVERIFIED";
 const allowed=families.includes(family)&&category==="reverse"&&taskCurrent===true&&hasResults===false&&attempt===0&&(!localUpload||handoffPossible===true)&&(!handoffUncertain||localUpload===true&&handoffPossible===true)&&transient.has(code);
 return {allowed,mode:allowed?"read-only":"none",code};
}
async function read({tabId,engine,session=null,bindDocument=null,isCurrent,readTab,route,collect,validImage,blocked,clock=()=>Date.now(),delay=ms=>new Promise(r=>setTimeout(r,ms)),maxAttempts=7,budgetMs=10000,schedule=(fn,ms)=>setTimeout(fn,ms),unschedule=id=>clearTimeout(id)}){
 const deadline=clock()+budgetMs;
 let expired=false;
 const checkBudget=()=>{if(expired||clock()>=deadline)throw Error("AUTO_RECOVERY_EMPTY");};
 // Race only read-only operations. A losing browser promise may still settle,
 // but cannot resume this recovery or publish its result.
 const bounded=async action=>{
  checkBudget();
  let timer;
  try{
   return await Promise.race([
    new Promise((_,reject)=>{timer=schedule(()=>{expired=true;reject(Error("AUTO_RECOVERY_EMPTY"));},Math.max(0,deadline-clock()));}),
    Promise.resolve().then(()=>{checkBudget();return action();})
   ]);
  }finally{if(timer!==undefined)unschedule(timer);}
 };
 const current=async()=>{
  checkBudget();
  if(!await bounded(isCurrent))throw Error("TASK_CHANGED");
  checkBudget();
  let t=await bounded(()=>readTab(tabId));
  if(t?.id!==tabId||!t.url)throw Error("SEARCH_TAB_REMOVED");
  // Bing's visual upload may commit its recognized result route before the
  // main Document finishes loading. Wait for that exact provider route only;
  // never adopt a keyword/home/foreign pending URL or relax later Document fences.
  if((t.pendingUrl||t.status&&t.status!=="complete")&&/^bing-visual(?:-(?:us|uk|de|fr|jp|ca|au|hk))?$/.test(engine?.id||"")){
   const target=t.pendingUrl||t.url;
   if(!route(engine.id,target))throw Error("RESULT_CONTEXT_CHANGED");
   let settled=false;
   for(let step=0;step<20;step++){
    await bounded(()=>delay(250));
    t=await bounded(()=>readTab(tabId));
    if(t?.id!==tabId||!t.url)throw Error("SEARCH_TAB_REMOVED");
    if(t.pendingUrl&&!route(engine.id,t.pendingUrl))throw Error("RESULT_CONTEXT_CHANGED");
    if(t.status==="complete"&&!t.pendingUrl&&route(engine.id,t.url)){settled=true;break;}
   }
   if(!settled)throw Error("RESULT_CONTEXT_CHANGED: BING_RESULT_NAVIGATION_TIMEOUT");
  }else if(t.pendingUrl||t.status&&t.status!=="complete")throw Error("RESULT_CONTEXT_CHANGED");
  checkBudget();
  if(!await bounded(isCurrent))throw Error("TASK_CHANGED");
  checkBudget();
  return t.url;
 };
 for(let i=0;i<Math.min(7,maxAttempts)&&clock()<deadline;i++){
  const expected=await current();
  const denied=await bounded(()=>blocked(tabId,expected));
  checkBudget();
  if(await current()!==expected)throw Error("RESULT_CONTEXT_CHANGED");
  if(denied)throw Error("ACCESS_BLOCKED");
  if(route(engine.id,expected)){
   checkBudget();
   const receipt=await bounded(async()=>{
    if(session)return session.capture?.(expected);
    if(!bindDocument)return undefined;
    const documentId=await bindDocument(tabId,expected);
    if(typeof documentId!=="string"||!documentId)throw Error("RESULT_CONTEXT_CHANGED");
    return {url:expected,documentId};
   });
   let images;
   try{images=await bounded(()=>collect(tabId,engine,receipt));}
   catch(e){if(["CONTEXT_LOST","ACCESS_BLOCKED","UPLOAD_FAILURE","AUTO_RECOVERY_EMPTY"].includes(classify(e)))throw e;images=[];}
   if(await current()!==expected)throw Error("RESULT_CONTEXT_CHANGED");
   checkBudget();
   let verified=(Array.isArray(images)?images:[]).filter(x=>validImage(x)&&(!x.engineId||x.engineId===engine.id));
   checkBudget();
   if(verified.length){
    const deniedAfterCollect=await bounded(()=>blocked(tabId,expected));
    if(await current()!==expected)throw Error("RESULT_CONTEXT_CHANGED");
    if(deniedAfterCollect)throw Error("ACCESS_BLOCKED");
   }
   if(session)verified=await bounded(()=>session.accept(verified,expected,receipt,checkBudget));
   checkBudget();
   if(verified.length){
    if(await current()!==expected)throw Error("RESULT_CONTEXT_CHANGED");
    // The same URL can be reloaded into a different document after collection.
    // Require the upload session's exact document receipt at the publication boundary.
    if(session){
     if(typeof session.assertPublish!=="function")throw Error("RESULT_CONTEXT_CHANGED");
     await bounded(()=>session.assertPublish());
    }
    if(await current()!==expected)throw Error("RESULT_CONTEXT_CHANGED");
    if(!session&&bindDocument){
     const actual=await bounded(()=>bindDocument(tabId,expected,receipt.documentId));
     if(actual!==receipt.documentId||await current()!==expected)throw Error("RESULT_CONTEXT_CHANGED");
     if(!await bounded(isCurrent))throw Error("TASK_CHANGED");
    }
    checkBudget();
    return {images:verified,resultUrl:expected,...(!session&&bindDocument?{documentId:receipt.documentId}:{})};
   }
  }
  if(i+1<Math.min(7,maxAttempts)&&clock()<deadline)await bounded(()=>delay(Math.min(850,deadline-clock())));
 }
 throw Error("AUTO_RECOVERY_EMPTY");
}
return {classify,decide,read};
});
