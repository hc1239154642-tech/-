import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
const background=read("background.js");
const gallery=read("gallery.js");
const galleryHtml=read("gallery.html");
const galleryCss=read("gallery.css");
const popupHtml=read("popup.html");
const popupCss=read("popup.css");

// S1: the + button stays INSIDE the reference title row, before the file input.
const label=popupHtml.match(/<div class="keyword-upload-bar">([\s\S]*?)<\/div>/)?.[1]||"";
assert.match(label,/<span>二次搜索参考图片<\/span>/);
assert.match(label,/id="keywordAddImage"/);
assert.ok(label.indexOf('id="keywordAddImage"')>label.indexOf("二次搜索参考图片"));
assert.match(popupCss,/#keywordPanel \.keyword-upload-bar\{display:flex;flex-flow:row nowrap/);
assert.match(popupCss,/#keywordPanel \.keyword-add-image\{flex:0 0 32px/);

// S2: text filter inside sticky header, not between header and result-meta.
const header=galleryHtml.match(/<header class="results-header">([\s\S]*?)<\/header>/)?.[1]||"";
assert.match(header,/id="galleryTextToolbar"/);
assert.match(header,/id="toggleGalleryText"/);
assert.ok(galleryHtml.indexOf('id="galleryTextToolbar"')<galleryHtml.indexOf('class="result-meta"'));
assert.equal((galleryHtml.match(/id="galleryTextToolbar"/g)||[]).length,1);
assert.match(galleryCss,/\.results-header \.gallery-text-toolbar/);

// S3: descending sorting uses actual area and row-major layout.
const quality=requireFromFile("gallery-quality.js");
function requireFromFile(p){
 const context={module:{exports:{}},globalThis:{},URL};
 vm.runInNewContext(read(p),context,{filename:p});
 return context.module.exports;
}
const images=[
 {url:"https://example.com/one",width:658,height:990},
 {url:"https://example.com/two",width:2048,height:1365},
 {url:"https://example.com/unknown"},
 {url:"https://example.com/three",width:1600,height:1066},
 {url:"https://example.com/original",width:200,height:200,originalVerified:true,originalWidth:4096,originalHeight:3000,originalCandidateUrl:"https://example.com/original-full",verifiedOriginalUrl:"https://example.com/original-full"}
];
const score=i=>{const d=quality.effectiveDimensions(i);return d.width*d.height;};
assert.deepEqual(images.map((image,index)=>({image,index})).sort((a,b)=>{
 const av=score(a.image),bv=score(b.image);
 if(!av&&bv)return 1;if(av&&!bv)return -1;
 return bv-av||a.index-b.index;
}).map(x=>x.image.url),[
 "https://example.com/original","https://example.com/two",
 "https://example.com/three","https://example.com/one","https://example.com/unknown"
]);
assert.match(gallery,/grid"\)\.classList\.toggle\("sorted-order",sort!=="default"\)/);
assert.match(galleryCss,/#grid\.sorted-order\{display:grid;columns:auto/);

// S4: use saved tab identifiers; old page only closes on committed replacement.
const start=background.indexOf("async function recoverCollectorGroup(");
const end=background.indexOf("async function retryLiveEngine(",start);
assert.ok(start>=0&&end>start);
const tabs=new Map([[101,{id:101,groupId:71,windowId:5}],[102,{id:102,groupId:71,windowId:5}]]);
const groupMap=new Map(),windowMap=new Map(),updates=[];
const chrome={
 tabs:{get:async id=>tabs.get(id)||Promise.reject(Error("TAB_NOT_FOUND"))},
 tabGroups:{get:async id=>id===71?{id}:Promise.reject(Error("GROUP_NOT_FOUND")),
   update:async(id,arg)=>{updates.push([id,arg]);return{id}}}
};
const context=vm.createContext({chrome,collectorGroups:groupMap,collectorWindows:windowMap,Number,Object,Set,Promise});
const recover=vm.runInContext(background.slice(start,end)+"\nrecoverCollectorGroup",context);
const restored=await recover("task-existing",{"google":101,"bing":102},"google");
assert.equal(restored.groupId,71);
assert.equal(groupMap.get("task-existing"),71);
assert.equal(windowMap.get("task-existing"),5);
assert.equal(updates.length,1);
assert.equal(updates[0][0],71);
assert.equal((await recover("task-none",{"google":999},"google")),null);
assert.match(background,/const oldTabId=data\.engineTabs\?\.\[engine\.id\]/);
assert.match(background,/const recovered=await recoverCollectorGroup\(taskId,data\.engineTabs,engine\.id\)/);
const commit=background.indexOf('engineTabs:{...latest.engineTabs,[engine.id]:tab.id}',end);
const remove=background.indexOf('await chrome.tabs.remove(oldTabId)',commit);
assert.ok(commit>0&&remove>commit,"do not delete the old tab before new result commit");
assert.match(background,/if\(!accepted\)await chrome\.tabs\.remove\(tab\.id\)/);
assert.match(background,/await chrome\.tabGroups\.update\(groupId,\{collapsed:true\}\)/);
// S5: engine-level results replace on success and rollback on failure.
assert.match(background,/const staged=new Map\(\)/);
assert.match(background,/if\(!staged\.size\)throw Error\("RETRY_NO_NEW_RESULTS_OLD_ENGINE_PRESERVED"\)/);
assert.match(background,/images:\[\.\.\.\(latest\.images\|\|\[\]\)\.filter\(image=>image\.engineId!==engine\.id\),\s*\.\.\.staged\.values\(\)\]/);
assert.match(background,/images:\[\.\.\.\(latest\.images\|\|\[\]\)\.filter\(image=>image\.engineId!==engine\.id\),\s*\.\.\.\(data\.images\|\|\[\]\)\.filter\(image=>image\.engineId===engine\.id\)\]/);
console.log("PASS v1.19.32 screenshot regressions: reference +, inline text filter, row-major resolution sort, recover/replace old engine tab in original task group.");
