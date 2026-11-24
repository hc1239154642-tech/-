import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
const require=createRequire(import.meta.url);
const selection=require("../gallery-selection.js");
const quality=require("../gallery-quality.js");
const templates=require("../site-template-candidates.js");
// Bounded image verification pool: stable ordering and a strict concurrency cap.
{
 let active=0,maxActive=0;
 const values=await quality.mapLimit([1,2,3,4,5,6,7],3,async value=>{
  active++;maxActive=Math.max(maxActive,active);
  await new Promise(resolve=>setTimeout(resolve,2));
  active--;return value*10;
 });
 assert.deepEqual(values,[10,20,30,40,50,60,70]);
 assert.ok(maxActive<=3&&maxActive>1,"unexpected concurrency "+maxActive);
 assert.deepEqual(await quality.mapLimit([],3,async x=>x),[]);
 await assert.rejects(()=>quality.mapLimit([1,2],2,async value=>{if(value===2)throw Error("worker-failure");return value;}),/worker-failure/);
}
const ids=["a","b","c","d","e"];
let state=selection.apply(new Set(["old"]),ids,null,"b",false);
assert.equal(state.anchorId,"b");
assert.deepEqual([...state.selected].sort(),["b","old"]);
state=selection.apply(state.selected,ids,state.anchorId,"e",true);
assert.equal(state.range,true);
assert.equal(state.count,4);
assert.deepEqual([...state.selected].sort(),["b","c","d","e","old"]);
state=selection.apply(state.selected,ids,state.anchorId,"a",true);
assert.equal(state.count,2);
assert.equal(state.anchorId,"b");
const reordered=selection.apply(new Set(["other"]),["e","d","c","b","a"],"e","b",true);
assert.deepEqual([...reordered.selected].sort(),["b","c","d","e","other"]);
const hidden=selection.apply(new Set(["persist"]),["a","b","c"],"e","c",true);
assert.equal(hidden.range,false);
assert.equal(hidden.anchorId,"c");
assert.equal(selection.intersects({left:20,right:100,top:20,bottom:100},{x1:0,y1:0,x2:45,y2:45}),true);
assert.equal(selection.intersects({left:20,right:100,top:20,bottom:100},{x1:101,y1:0,x2:120,y2:100}),false);
assert.equal(selection.intersects({left:20,right:100,top:20,bottom:100},{x1:150,y1:150,x2:35,y2:35}),true);
assert.equal(quality.classify({width:500,height:500,originalCandidateUrl:"https://example.com/full.png",url:"https://example.com/thumb.jpg"}).status,"unverified-candidate");
// v1.20: original pixels require a verified URL equal to the current preferred candidate.
assert.equal(quality.classify({width:500,height:500,originalWidth:2000,originalHeight:2000,
 originalVerified:true,originalCandidateUrl:"https://example.com/full.jpg",
 verifiedOriginalUrl:"https://example.com/full.jpg"}).status,"verified-large");
assert.equal(quality.classify({width:500,height:500,originalWidth:2000,originalHeight:2000,
 originalVerified:true}).status,"unverified-candidate");
assert.equal(quality.classify({width:2000,height:2000}).status,"preview-large");
assert.equal(quality.classify({width:600,height:600,originalWidth:500,originalHeight:500,originalVerified:true}).status,"below-threshold");
assert.equal(quality.classify({url:"https://example.com/a.jpg"}).status,"unverified-candidate");
assert.equal(templates.derive("https://example.com/search?q=landscape","keyword").template,"https://example.com/search?q={query}");
assert.equal(templates.derive("https://example.com/","keyword").status,"review");
assert.equal(templates.derive("https://example.com/search?url=https%3A%2F%2Fcdn.example.com%2Fa.jpg","reverse").template,"https://example.com/search?url={imageUrl}");
assert.equal(templates.derive("https://example.com/upload","reverse").status,"review");
assert.equal(templates.derive("http://example.com/search?q=test","keyword"),null);
assert.equal(templates.collect([{url:"https://example.com/search?q=one",title:"A"},{url:"https://example.com/search?q=one",title:"Duplicate"}],"keyword").length,1);
const read=(name)=>readFileSync(new URL("../"+name,import.meta.url),"utf8");
const gallery=read("gallery.js"),galleryHtml=read("gallery.html");
const popup=read("popup.js"),popupHtml=read("popup.html");
const options=read("options.js"),optionsHtml=read("options.html");
const background=read("background.js");
assert.match(gallery,/main\.addEventListener\("pointerdown"/);
assert.match(gallery,/const threshold=6/);
assert.match(gallery,/gesture\.dragging/);
assert.match(gallery,/suppressClick=true/);
assert.match(gallery,/selection\.style\.display="none"/);
assert.match(gallery,/selectImageByClick\(image,event\)/);
assert.match(galleryHtml,/gallery-selection\.js/);
assert.match(galleryHtml,/gallery-quality\.js/);
assert.match(optionsHtml,/site-template-candidates\.js/);
for(const id of ["inferKeywordCurrent","inferKeywordTabs","inferReverseCurrent","inferReverseTabs","saveKeywordCandidates","saveReverseCandidates","builtinReverseList","authorizeF4"])
 assert.ok(optionsHtml.includes('id="'+id+'"'),id);
assert.match(options,/JingSouSiteTemplates\.collect/);
assert.match(options,/JingSouF4\.setEnabled\(true\)/);
assert.match(background,/trustedVisualUpload !== false/);
assert.match(background,/shortcutEnabled!=="boolean"/);
assert.match(background,/hasKeywordReference/);
assert.match(popup,/keyword-image/);
const invalidSingle=/[^\$]\$\("#engineList input:checked"\)\.map/;
assert.equal(invalidSingle.test(popup),false,"single-element selector must not be .map-ed");
assert.match(popup,/\$\$\("#engineList input:checked"\)\.map/);
assert.match(popup,/search\.textContent="搜索本组"/);
assert.match(popupHtml,/id="guideSitePreset"/);
// User round: persisted groups and true horizontal visual Shift selection.
const order=selection.visualOrder([
 {id:"row2-left",top:250,left:10},
 {id:"row1-right",top:105,left:340},
 {id:"row1-left",top:100,left:10},
 {id:"row2-right",top:257,left:340},
 {id:"row1-mid",top:103,left:175}
]);
assert.deepEqual(order,["row1-left","row1-mid","row1-right","row2-left","row2-right"]);
const horizontal=selection.apply(new Set(),order,"row1-left","row1-right",true);
assert.deepEqual([...horizontal.selected],["row1-left","row1-mid","row1-right"],
 "Shift must select LEFT to RIGHT rather than column-major DOM ordering");
assert.deepEqual(selection.visualOrder([
 {id:"first",top:20,left:200},{id:"second",top:20,left:40}
]),["second","first"]);
assert.ok(gallery.includes("JingSouGallerySelection.visualOrder("));
const toolbarIndex=galleryHtml.indexOf('id="galleryTextToolbar"');
const resultMetaIndex=galleryHtml.indexOf('class="result-meta"');
const filterHeaderIndex=galleryHtml.indexOf('id="quickFilters"');
assert.ok(filterHeaderIndex>=0&&toolbarIndex>filterHeaderIndex&&resultMetaIndex>toolbarIndex,
 "text filters must be between quick category filters and result meta");
for(const id of ["keywordFilter","keywordAllTerms","visualRanking","visualWeight"]){
 assert.equal((galleryHtml.match(new RegExp('id="'+id+'"','g'))||[]).length,1,"duplicate gallery control: "+id);
 assert.ok(galleryHtml.indexOf('id="'+id+'"')>toolbarIndex&&galleryHtml.indexOf('id="'+id+'"')<resultMetaIndex);
}
assert.ok(gallery.includes('$("#keywordFilter").addEventListener("input"'));
for(const name of ["createKeywordGroup","renameKeywordGroup","removeKeywordGroup","moveKeywordEngine"]){
 assert.ok(options.includes("function "+name+"("),name);
}
assert.ok(options.includes('navigator.locks.request("jingsou-custom-engines"'));
assert.ok(options.includes("application/x-jingsou-keyword-site"));
assert.match(options,/addKeywordGroup/);
assert.match(options,/keywordGroups/);
assert.match(optionsHtml,/id="addKeywordGroup"/);
assert.match(popupHtml,/id="keywordAddImage"/);
assert.match(popupHtml,/id="keywordImageFile"[^>]*hidden/);
assert.ok(popup.includes('$("#keywordAddImage").addEventListener("click"'));
// New requested collapsed source filter and high-resolution verification.
assert.match(galleryHtml,/id="galleryTextPopover"[^>]*hidden/);
assert.match(galleryHtml,/id="toggleGalleryText"/);
assert.match(galleryHtml,/id="verifyHighResolution"/);
assert.match(galleryHtml,/id="highResolutionStatus"/);
assert.ok(gallery.includes('$("#verifyHighResolution").addEventListener("click",verifyHighResolutionSelection)'));
assert.ok(gallery.includes('async function verifyHighResolutionSelection()'));
assert.ok(gallery.includes('JingSouGalleryQuality.mapLimit(snapshots,3'));
assert.ok(gallery.includes('JingSouGalleryQuality.mapLimit(snapshots,3'));
assert.ok(gallery.includes('最多3张图片并发，每张依次尝试最多3个原图候选'));
assert.ok(gallery.includes('JingSouGalleryQuality.mapLimit(snapshots,3'));
assert.ok(gallery.includes('maxCandidates:3'));
assert.ok(gallery.includes('function refreshGalleryTextFilterState()'));
assert.ok(gallery.includes('$("#closeGalleryText").addEventListener("click"'));
assert.ok(gallery.includes('$("#applyGalleryText").addEventListener("click"'));
assert.ok(gallery.includes('$("#clearGalleryText").addEventListener("click"'));
assert.equal(quality.chooseOriginalCandidate({url:"https://cdn.example/a.jpg",originalUrl:"https://cdn.example/a.jpg"}).status,"no-distinct-original");
assert.equal(quality.chooseOriginalCandidate({url:"https://cdn.example/thumb.jpg",originalUrl:"https://cdn.example/original.jpg"}).status,"candidate");
assert.equal(quality.chooseOriginalCandidate({url:"https://cdn.example/thumb.jpg",originalUrl:"http://cdn.example/original.jpg"}).status,"unsupported-url");
assert.equal(quality.verifiedDecision(1999,2000).status,"verified-below-threshold");
assert.equal(quality.verifiedDecision(2000,2000).status,"verified-large");
assert.equal(quality.verifiedDecision(0,0).status,"unverified");
// Thumbnail size must not hide a source that has an independent original URL.
assert.deepEqual(quality.candidates({
 url:"https://img.example/thumb.jpg",
 originalUrl:"https://img.example/thumb.jpg",
 originalCandidateUrls:["https://img.example/large.jpg","https://img.example/large.jpg"],
 variants:[{url:"https://img.example/alternate.jpg"}]
}),["https://img.example/large.jpg","https://img.example/alternate.jpg"]);
assert.equal(quality.classify({
 url:"https://img.example/thumb.jpg",width:250,height:150,
 originalCandidateUrls:["https://img.example/4000px.jpg"]
}).status,"unverified-candidate");
assert.deepEqual(quality.effectiveDimensions({width:200,height:100,originalWidth:4000,originalHeight:3000,
 originalVerified:true,originalCandidateUrl:"https://img.example/large.jpg",
 verifiedOriginalUrl:"https://img.example/large.jpg"}),
 {width:4000,height:3000,source:"verified-original"});
assert.deepEqual(quality.effectiveDimensions({width:200,height:100,originalWidth:4000,originalHeight:3000,
 originalVerified:true}),
 {width:200,height:100,source:"preview"});
assert.deepEqual(quality.effectiveDimensions({width:200,height:100,originalWidth:4000,originalHeight:3000,originalVerified:false}),
 {width:200,height:100,source:"preview"});
assert.ok(gallery.includes('const dims=JingSouGalleryQuality.effectiveDimensions(image)'));
assert.ok(gallery.includes('const waitingOriginal=state.quickFilter==="large"'));
assert.ok(gallery.includes('!JingSouGalleryQuality.candidates(image).length'));
assert.ok(gallery.includes('const candidate=JingSouGalleryQuality.chooseOriginalCandidate(image)'));
assert.ok(gallery.includes('JingSouGalleryQuality.verificationPatch(current,checked)'));
assert.ok(gallery.includes('JingSouGalleryQuality.verifyCandidates('));
// v1.20: downloads use only the current candidate, not historical verified URL.
assert.ok(gallery.includes('const original=candidate.url;'));
assert.ok(gallery.includes('JingSouGalleryQuality.verifiedOriginalMatches(image)&&originalPixels>0'));

console.log("PASS v1.19.32: range/box selection, quality evidence, site template candidates, guide, F4/upload and history wiring.");

// v1.20: the eight left-sidebar actions stay in DOM order, two columns and four aligned rows.
const sidebarIds=["newSearch","searchSelected","sendToKeyword","searchMaxUrl","continueEngineResults","indexPublisherPages","calculateVisual","verifyHighResolution"];
const sidebarStart=galleryHtml.indexOf('<div class="source-actions">');
const sidebarEnd=galleryHtml.indexOf("</div>",sidebarStart);
assert.ok(sidebarStart>=0&&sidebarEnd>sidebarStart,"left sidebar action container must exist");
const sidebarMarkup=galleryHtml.slice(sidebarStart,sidebarEnd);
const actualSidebarIds=[...sidebarMarkup.matchAll(/id="([^"]+)"/g)].map(match=>match[1]);
assert.deepEqual(actualSidebarIds,sidebarIds,"left sidebar actions must remain in their intended 8-button order");
assert.ok(galleryHtml.indexOf("gallery-sidebar-layout.css")>galleryHtml.indexOf("gallery-fixes.css"),"dedicated layout stylesheet must load after existing gallery styles");
const layoutCss=readFileSync(new URL("../gallery-sidebar-layout.css",import.meta.url),"utf8");
assert.ok(layoutCss.includes("grid-template-columns:repeat(2,minmax(0,1fr))"));
assert.ok(layoutCss.includes("grid-template-rows:repeat(4,44px)"));
assert.ok(layoutCss.includes("height:44px")&&layoutCss.includes("min-height:44px"));
assert.ok(layoutCss.includes("grid-auto-flow:row"));
assert.ok(layoutCss.includes(".source-card .source-actions>button")&&layoutCss.includes("width:100%"));
assert.ok(layoutCss.includes("@media(max-width:650px)")&&layoutCss.includes("grid-template-columns:repeat(2,minmax(0,1fr))"));
