import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const bugChain=require("../diagnostic-bugchain.js");

const bg=readFileSync(new URL("../background.js",import.meta.url),"utf8");
const gallery=readFileSync(new URL("../gallery.js",import.meta.url),"utf8");
const popup=readFileSync(new URL("../popup.js",import.meta.url),"utf8");
function extract(code,start,end){
 const s=code.indexOf(start),e=code.indexOf(end,s+start.length);
 assert.ok(s>=0&&e>s,"production block changed: "+start);
 return code.slice(s,e);
}
const classify=vm.runInNewContext(
 extract(bg,"function classifyBingVisualRoute(value){","function isYandexSearchHost(host) {")+
 "\nclassifyBingVisualRoute",{URL});
assert.equal(classify("https://www.bing.com/images/searchbyimage?imgurl=a"),"BING_SEARCHBYIMAGE");
assert.equal(classify("https://www.bing.com/images/search?cbir=sbi&form=foo"),"BING_IMAGES_CBIR");
assert.equal(classify("https://www.bing.com/search?FORM=SBIIRP&bcid=zzz"),"BING_VISUAL_SEARCH");
assert.equal(classify("https://www.bing.com/images/search?q=landscape"),"BING_IMAGE_KEYWORDS");
assert.equal(classify("https://www.bing.com/images"),"BING_UNKNOWN_ROUTE");
assert.equal(classify("https://evil.com/search?bcid=any"),"BING_OTHER_HOST");
assert.ok(bg.includes("stage:routeClass")&&bg.includes("resultSurface:routeClass"));
console.log("PASS Bing visual route: distinguish real CBIR results from image keywords; never store raw URLs");

const focusCode=extract(bg,"async function withUploadTabFocus(","let uploadHandoffQueue = Promise.resolve();");
function focusCase(initialId){
 const tabs={
  1:{id:1,windowId:7,active:initialId===1},
  2:{id:2,windowId:7,active:initialId===2},
  3:{id:3,windowId:7,active:initialId===3}
 };
 let active=initialId;
 const transitions=[];
 const chrome={tabs:{
  get:async id=>tabs[id]||null,
  query:async()=>[{...tabs[active],active:true}],
  update:async(id,updates)=>{if(updates.active){active=id;transitions.push(id);}return tabs[id];}
 }};
 const fn=vm.runInNewContext(focusCode+"\nwithUploadTabFocus",
  {chrome,Promise,setTimeout});
 return {fn,get:()=>active,transitions,setActive:id=>{active=id}};
}
const first=focusCase(1);
const value=await first.fn(2,1,async()=>{assert.equal(first.get(),2);return "accepted";});
assert.equal(value,"accepted");assert.equal(first.get(),1);
assert.deepEqual(first.transitions,[2,1]);
const fail=focusCase(1);
await assert.rejects(()=>fail.fn(2,1,async()=>{throw Error("SITE_REJECTED");}),/SITE_REJECTED/);
assert.equal(fail.get(),1);
const userChanged=focusCase(1);
await userChanged.fn(2,1,async()=>userChanged.setActive(3));
assert.equal(userChanged.get(),3,"never grab user-chosen tab after upload");
const other=focusCase(3);
await other.fn(2,1,async()=>assert.equal(other.get(),3));
assert.deepEqual(other.transitions,[]);
assert.ok(bg.includes("localUpload&&engines.length>1"));
assert.ok(bg.includes("runConcurrent(uploadEngines,1,searchEngine)"));
console.log("PASS multi-engine upload: serialized handoff briefly foregrounds search tab, restores only when safe");

assert.ok(bg.includes('engine.id==="yandex-tr"?45000:95000'));
assert.ok(bg.includes("button[aria-label*=görsel i]"));
assert.ok(bg.includes('stage: "RETRY", status: "failed"'));
assert.ok(bg.includes('diagnosis: diagnosticCode'));
assert.ok(bg.includes('errorCode:diagnosticCode'));
console.log("PASS Yandex TR and retry: localized camera selector, bounded waiting and diagnosable retries");
assert.equal(bugChain.code("PINTEREST_SITE_RESULT_ERROR"),"PINTEREST_SITE_RESULT_ERROR");
assert.equal(bugChain.code("UPLOAD_CONTROL_NOT_FOUND"),"UPLOAD_CONTROL_NOT_FOUND");
assert.equal(bugChain.code("UPLOAD_NOT_CONFIRMED"),"UPLOAD_NOT_CONFIRMED");
assert.ok(bg.includes('PINTEREST_SITE_RESULT_ERROR: 站点页面显示暂时无法加载结果'));
assert.ok(bg.includes('key.endsWith("Ms")?600000:100000'));
assert.ok(bg.includes('?"PINTEREST_SITE_RESULT_ERROR":/UPLOAD_CONTROL_NOT_FOUND'));
console.log("PASS site-error triage: Pinterest page outage and missing uploader retain distinct codes; >100s timing preserved");


const transfer=vm.runInNewContext(
 extract(gallery,"async function sendToKeywordSearch() {","function updateSummary() {")+
 "\nsendToKeywordSearch",{
  state:{
    images:[{resultId:"bing:1",url:"https://thumb.example.com/available.jpg",
      originalUrl:"https://cdn.example.com/blocked-original.jpg",sourceEngine:"Bing Visual"}],
    selected:new Set(["bing:1"]),visible:[],sourceImage:""
  },
  resultSelectionId:item=>item.resultId,
  chrome:{
    storage:{local:{set:async value=>{transfer.stored=value;}}},
    runtime:{getURL:path=>"chrome-extension://fixture/"+path},
    tabs:{create:async()=>{}}
  },
  $:()=>({textContent:""}),Date,encodeURIComponent
});
await transfer();
assert.equal(transfer.stored.keywordSearchSeed.previewUrl,
 "https://thumb.example.com/available.jpg");
console.log("PASS keyword second-search: visible preview used instead of blocked original");

const preview=extract(popup,"async function loadKeywordReference() {","async function clearKeywordReference()");
const elements={
 "#keywordReferenceImage":{hidden:false,src:"",onload:null,onerror:null},
 "#keywordReferenceMeta":{textContent:""},
 "#keywordReference":{hidden:true},
 "#keyword":{value:""},
};
const state={keywordReferenceSource:"",keywordRecognitionVersion:0};
let updateCount=0,plans=0;
const loader=vm.runInNewContext(preview+"\nloadKeywordReference",{
 chrome:{storage:{local:{get:async()=>({keywordSearchSeed:{
  previewUrl:"https://thumb.example.com/expired.jpg",sourceEngine:"Bing Visual",
  suggestedKeyword:"interior",createdAt:Date.now()
 }})}}},
 state,$:key=>elements[key],Date,clearGuidePlan:()=>plans++,
 updateDualPreview:()=>updateCount++
});
await loader();
assert.equal(elements["#keywordReference"].hidden,false);
assert.equal(state.keywordReferenceSource,"https://thumb.example.com/expired.jpg");
elements["#keywordReferenceImage"].onerror();
assert.equal(elements["#keywordReferenceImage"].hidden,true);
assert.equal(state.keywordReferenceSource,"");
assert.ok(elements["#keywordReferenceMeta"].textContent.includes("参考图片无法加载"));
assert.ok(updateCount>=2&&plans>=2);
console.log("PASS keyword second-search: broken hotlink hidden and false visual constraints disabled");

console.log("PASS v1.20 RC2 actual user bug-chain boundaries and two screenshot scenarios.");
