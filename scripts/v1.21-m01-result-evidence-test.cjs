const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const R=require("../search-result-readiness.js"),S=require("../adapters/upload-result-session.js"),C=require("../adapters/result-confirmation.js");
const bg=fs.readFileSync("background.js","utf8");
test("recognized visual routes require exact catalog IDs, secure host and nonempty markers",()=>{
 const checks=[
 ["bing-visual-fr","https://www.bing.com/images/searchbyimage",false],
 ["bing-visual-fr","https://www.bing.com/images/search?insightsToken=",false],
 ["bing-visual-fr","https://www.bing.com/images/search?imgurl=%20",false],
 ["bing-visual-fr","https://www.bing.com/images/search?iss=sbi",true],
 ["bing-visual-fr","https://www.bing.com/images/searchbyimage?cbir=sbi&imgurl=fixture",true],
 ["bing-visual-fr","https://www.bing.com/search?bcid=&FORM=SBIIRP",false],
 ["bing-visual-fr","https://www.bing.com/search?bcid=token&FORM=SBIIRP",true],
 ["bing-visual-fr","https://evil.bing.com/images/search?iss=sbi",false],
 ["bing-visual-fr","https://name:password@www.bing.com/images/search?iss=sbi",false],
 ["bing-visual-fr","https://www.bing.com:8443/images/search?iss=sbi",false],
 ["google-lens-fake","https://lens.google.com/v3/search?x=1",false],
 ["google-lens-fr","https://www.google.fr/search?vsrid=%20",false],
 ["google-lens-fr","https://www.google.fr/search?vsrid=token",true],
 ["yandex-images","https://yandex.com/images/search?cbir_id=token",false],
 ["yandex-tr","https://yandex.com.tr/gorsel/search?cbir_id=%20",false],
 ["yandex-tr","https://yandex.com.tr/gorsel/search?cbir_id=token",true],
 ["pinterest-lens-fr","https://fr.pinterest.com/search/pins/?visual_search=",false],
 ["pinterest-lens-fr","https://fr.pinterest.com/search/pins/?visual_search=1",true],
 ["pinterest-lens-fr","https://fr.pinterest.com/lens-search/",true],
 [null,"https://www.bing.com/images/search?iss=sbi",false]
 ];
 for(const [id,u,expected] of checks)assert.equal(R.resultRoute(id,u),expected,id+" "+u);
});
test("DOM visual hints do not authorize ordinary Bing keyword pages; recognized token still accepted",()=>{
 const a=bg.indexOf("function inspectVisualSearchResults("),b=bg.indexOf("\nasync function waitForVisualSearchResults",a);
 const fn=bg.slice(a,b);
 function probe(raw,id="bing-visual-fr"){
  const loc=new URL(raw),document={images:[{naturalWidth:400,naturalHeight:300},{naturalWidth:400,naturalHeight:300}],body:{innerText:"Visual matches similar images"},querySelector:()=>true,querySelectorAll:q=>q==="[data-state]"?[]:[{},{}]};
  return new Function("location","document","URLSearchParams",fn+"\nreturn inspectVisualSearchResults;")(loc,document,URLSearchParams)(id,"https://www.bing.com/images",true);
 }
 for(const u of ["https://www.bing.com/images/search?q=cat","https://www.bing.com/images/search?insightsToken=","https://evil.bing.com/images/search?iss=sbi"])assert.equal(probe(u).ready,false);
 assert.equal(probe("https://www.bing.com/images/search?iss=sbi").ready,true);
});
test("image evidence excludes foreign engine, decorative cards and duplicate original identity",()=>{
 const base={url:"https://cdn.test/a.jpg",engineId:"bing-visual"};
 const r=C.check({engineId:"bing-visual",route:true,images:[base,{...base},{...base,url:"https://cdn.test/b.jpg",engineId:"other"},{...base,url:"https://cdn.test/avatar.jpg",isAvatar:true},{url:"https://u:p@cdn.test/x.jpg"}]});
 assert.equal(r.confirmed,true);assert.equal(r.count,1);
 assert.equal(C.check({route:true,images:[base],uploadInputAccepted:false}).confirmed,false);
});
const entry="https://fr.pinterest.com/lens-search/",next=entry+"?task=2",old={url:"https://cdn.test/old.jpg",engineId:"pinterest-lens-fr"},fresh={url:"https://cdn.test/new.jpg",engineId:old.engineId};
function fixture(){
 let url=entry,calls=0;
 const s=S.make({taskId:"fixture",engineId:old.engineId,tabId:7,entryUrl:entry,baseline:[old],identity:x=>x.url,validImage:C.validImage,resultRoute:R.resultRoute,isCurrent:()=>true,readTab:async()=>({id:7,url})});
 s.observe({status:"input-set",evidence:{handoffAttempted:true}});
 const api=S.wrap({collect:async()=>{calls++;return [fresh];},pagination:async()=>{calls++;return [];},advanceDynamic:async()=>{calls++;return {advanced:false};},navigate:async()=>{calls++;},ready:async()=>{calls++;}},s);
 return {s,api,change:u=>{url=u;},calls:()=>calls};
}
test("upload baseline excludes old cards even after query-address change",async()=>{
 const f=fixture();f.change(next);
 assert.deepEqual(await f.s.accept([old,fresh,null,{...fresh,engineId:"other"}],next),[fresh]);
 assert.equal(f.s.snapshot().validUniqueImages,1);assert.equal(f.s.snapshot().siteAcknowledged,null);
});
test("session wrapper refuses wrong tab, wrong engine and cross-path navigation before any I/O",async()=>{
 const f=fixture();
 await assert.rejects(()=>f.api.currentUrl(8),/UPLOAD_SESSION_BINDING_MISMATCH/);
 await assert.rejects(()=>f.api.collect(8,{id:old.engineId},{}),/UPLOAD_SESSION_BINDING_MISMATCH/);
 await assert.rejects(()=>f.api.collect(7,{id:"other"},{}),/UPLOAD_SESSION_BINDING_MISMATCH/);
 await assert.rejects(()=>f.api.pagination(8),/UPLOAD_SESSION_BINDING_MISMATCH/);
 await assert.rejects(()=>f.api.advanceDynamic(7,{id:"other"}),/UPLOAD_SESSION_BINDING_MISMATCH/);
 await assert.rejects(()=>f.api.ready(8),/UPLOAD_SESSION_BINDING_MISMATCH/);
 await assert.rejects(()=>f.api.navigate(7,"https://fr.pinterest.com/login/"),/RESULT_CONTEXT_CHANGED/);
 assert.equal(f.calls(),0);
 assert.deepEqual(await f.api.collect(7,{id:old.engineId},{}),[fresh]);assert.equal(f.calls(),1);
});
test("readiness fallback verifies actual tab route and parsed evidence before reporting ready",()=>{
 assert.ok(bg.includes('if(JingSouResultReadiness.resultRoute(engine.id,current.url||""))return result;'));
 assert.ok(bg.includes("verified.confirmed&&after.url===tab.url"));
 assert.ok(bg.includes("confirmed.confirmed&&(await requireCollectorTab(tabId)).url===tab.url"));
});
