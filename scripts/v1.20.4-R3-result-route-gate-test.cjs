const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const route=require("../search-result-readiness.js");
const policy=require("../adapters/upload-confirmation.js");
const confirm=require("../adapters/result-confirmation.js");
const chain=require("../diagnostic-bugchain.js");
const bg=fs.readFileSync("background.js","utf8");
const routes=[
 ["google-lens","https://www.google.com/search?q=cat",false],
 ["google-lens-hk","https://www.google.com.hk/search?tbm=isch&q=cat",false],
 ["google-lens","https://www.google.com/search?udm=2&q=cat",false],
 ["google-lens-fr","https://www.google.fr/search?vsrid=test",true],
 ["google-lens","https://lens.google.com/v3/search?test=1",true],
 ["google-lens","https://www.google.com.evil.test/search?vsrid=test",false],
 ["bing-visual","https://www.bing.com/images/search?q=cat",false],
 ["bing-visual","https://www.bing.com/images/search?insightsToken=test",true],
 ["bing-visual","https://www.bing.com/search?bcid=test&FORM=SBIIRP",true],
 ["yandex-tr","https://yandex.com.tr/gorsel/search?rpt=imageview",false],
 ["yandex-tr","https://yandex.com.tr/gorsel/search?rpt=imageview&cbir_id=",false],
 ["yandex-tr","https://yandex.com.tr/gorsel/search?cbir_id=test",true],
 ["yandex-ru","https://ya.ru/images/search?rpt=imageview&url=https%3A%2F%2Fexample.test%2Fimage.jpg",true],
 ["yandex-ru","https://yandex.com.evil.test/images/search?cbir_id=test",false],
 ["pinterest-lens","https://in.pinterest.com/search/pins/?q=cat",false],
 ["pinterest-lens","https://www.pinterest.com/lens-search/",true],
 ["pinterest-lens","https://www.pinterest.com/search/pins/?visual_search=1",true],
 ["pinterest-lens","https://in.pinterest.com/login/",false]
];
for(const [id,url,expected] of routes)test("route "+id+" "+url,()=>assert.equal(route.resultRoute(id,url),expected));
const begin=bg.indexOf("function inspectVisualSearchResults(");
const end=bg.indexOf("\nasync function waitForVisualSearchResults",begin);
const inspectSource=bg.slice(begin,end);
function inspect(id,url,visual=false,media=true){
 const location=new URL(url);
 const document={images:media?[{naturalWidth:400,naturalHeight:300},{naturalWidth:400,naturalHeight:300}]:[],
   body:{innerText:visual?"Visual matches":""},
   querySelector:()=>null,querySelectorAll:q=>q==="[data-state]"?[]:media?[{},{}]:[]};
 return new Function("location","document","URLSearchParams",inspectSource+"\nreturn inspectVisualSearchResults;")(location,document,URLSearchParams)(id,"https://example.test/upload",true);
}
test("Google ordinary result with media is not Lens",()=>assert.equal(inspect("google-lens","https://www.google.com/search?q=cat").ready,false));
test("Google Lens with visual route and media",()=>assert.equal(inspect("google-lens","https://www.google.com/search?vsrid=test").ready,true));
test("Bing ordinary image results with cards still not visual",()=>assert.equal(inspect("bing-visual","https://www.bing.com/images/search?q=cat").ready,false));
test("Bing visual result with token and cards",()=>assert.equal(inspect("bing-visual","https://www.bing.com/images/search?insightsToken=test").ready,true));
test("Yandex empty CBIR route with decorative media not ready",()=>assert.equal(inspect("yandex-tr","https://yandex.com.tr/gorsel/search?rpt=imageview").ready,false));
test("Yandex CBIR with actual marker and media",()=>assert.equal(inspect("yandex-tr","https://yandex.com.tr/gorsel/search?cbir_id=test").ready,true));
test("route without any media is not successful",()=>assert.equal(inspect("google-lens","https://www.google.com/search?vsrid=test",false,false).ready,false));
test("Pinterest result route alone cannot confirm upload",()=>{
 assert.equal(confirm.check({route:true,images:[]}).confirmed,false);
 assert.equal(confirm.check({route:true,images:[{url:"https://example.test/a.jpg"}],uploadInputAccepted:false}).confirmed,false);
});
test("retry truth table all flags, four families, at most one pre-file retry",()=>{
 let checked=0;
 for(const id of ["google-lens-fr","bing-visual","pinterest-lens","yandex-tr"])
 for(const localUpload of [false,true])for(const taskCurrent of [false,true])
 for(const sameEntry of [false,true])for(const blocked of [false,true])
 for(const attempt of [0,1])for(const errorCode of ["PRE_HANDOFF_CONTROL_NOT_FOUND","UPLOAD_INPUT_EMPTY","RESULT_ROUTE_UNCONFIRMED"]){
   const expected=localUpload&&taskCurrent&&sameEntry&&!blocked&&attempt===0&&errorCode==="PRE_HANDOFF_CONTROL_NOT_FOUND";
   assert.equal(policy.preHandoffRetry({engine:{id,category:"reverse"},localUpload,taskCurrent,sameEntry,blocked,attempt,errorCode}),expected);
   checked++;
 }
 assert.equal(checked,384);
});
test("distinct privacy-safe diagnosis codes survive export",()=>{
 for(const code of ["PINTEREST_NAVIGATION_TIMEOUT","PINTEREST_LENS_RESULT_TIMEOUT","KEYWORD_QUERY_NOT_SUBMITTED","YANDEX_TR_VISUAL_ENTRY_NOT_READY"])
 assert.equal(chain.normalizeEvent({stage:"FAILED",status:"failed",error:code+": https://example.test/private?token=secret"}).errorCode,code);
});
test("standalone Pinterest navigation and result waits use same finite policy",()=>{
 assert.ok(bg.includes('if(/^pinterest-lens(?:-(?:us|uk|de|fr|jp))?$/.test(engine.id)&&!ready)throw Error("PINTEREST_NAVIGATION_TIMEOUT")'));
 assert.equal((bg.match(/await waitForProviderReadiness\(/g)||[]).length,3);
 assert.equal((bg.match(/waitForPinterestLensResults\([^,\n]+, 25000,engine\)/g)||[]).length,1);
 const P=require("../adapters/provider-readiness.js");
 for(const mode of ["live","retry","batch"])assert.equal(P.plan({engine:{id:"pinterest-lens",category:"reverse"},capability:{family:"pinterest",trustedUpload:false},local:true,mode}).timeoutMs,25000);
});
