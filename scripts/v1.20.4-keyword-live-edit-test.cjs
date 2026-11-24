const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const gallery=fs.readFileSync("gallery.js","utf8");
const dialog=fs.readFileSync("gallery-keyword-second-search.js","utf8");
const html=fs.readFileSync("gallery.html","utf8");
test("live keyword search bar is not the separate source-text filter",()=>{
 for(const id of ["galleryLiveKeywordBar","galleryLiveKeyword","galleryLiveSubmit",
  "galleryLiveRemoveImage","galleryLiveKeywordStatus"]){
  assert.ok(html.includes('id="'+id+'"'),"missing "+id);
 }
 assert.ok(html.includes('id="keywordFilter"'));
 assert.doesNotMatch(gallery,/if\(state\.textConstraints\?\.manual\)\$\("#keywordFilter"\)\.value=/);
 assert.match(gallery,/setupGalleryKeywordBar\(state\.taskId,state\.searchValue,state\.engineCategory\)/);
});
test("progressive updates cannot overwrite a user's edited query",()=>{
 const begin=gallery.indexOf("function setupGalleryKeywordBar(");
 const end=gallery.indexOf("async function submitGalleryLiveKeyword(",begin);
 assert.ok(begin>=0&&end>begin);
 const elems=new Map([
  ["#galleryLiveKeywordBar",{hidden:true}],
  ["#galleryLiveKeyword",{value:""}],
  ["#galleryLiveRemoveImage",{disabled:false}],
  ["#galleryLiveKeywordStatus",{textContent:""}]
 ]);
 const $=id=>elems.get(id);
 const env=new Function("$","state","let galleryKeywordCurrentTask=\"\";let galleryKeywordOmitReference=false;\n"+gallery.slice(begin,end)+
  "\nreturn setupGalleryKeywordBar;")($,{sourceImage:"data:image/png;base64,AA"});
 env("task-1","砾石 汀步","keyword");
 assert.equal(elems.get("#galleryLiveKeyword").value,"砾石 汀步");
 elems.get("#galleryLiveKeyword").value="更新后的庭院景观";
 env("task-1","旧任务实时刷新","keyword");
 assert.equal(elems.get("#galleryLiveKeyword").value,"更新后的庭院景观");
 env("task-2","新搜索词","keyword");
 assert.equal(elems.get("#galleryLiveKeyword").value,"新搜索词");
 env("reverse","reverse","reverse");
 assert.equal(elems.get("#galleryLiveKeywordBar").hidden,true);
});
test("gallery keyword retry uses previous task sites, selected query and non-destructive new task",()=>{
 const a=gallery.indexOf("async function submitGalleryLiveKeyword(");
 const b=gallery.indexOf("async function sendToKeywordSearch()",a);
 const body=gallery.slice(a,b);
 assert.match(body,/const query=input\.value\.trim\(\)/);
 assert.match(body,/previous\.has\(engine\.id\)/);
 assert.match(body,/galleryKeywordOmitReference\?"":String\(state\.sourceImage\|\|""\)/);
 assert.match(body,/type:"liveCollectSearches"/);
 assert.match(body,/textConstraints:\{manual:query,ai:""\}/);
 assert.doesNotMatch(body,/state\.images\s*=/);
 assert.doesNotMatch(body,/state\.sourceImage\s*=/);
});
test("remove reference allows keyword-only submit without deleting gallery data",()=>{
 assert.match(dialog,/function removeReference\(\)/);
 assert.match(dialog,/reference="";sourceMeta=null/);
 assert.match(dialog,/removeAttribute\("src"\)/);
 assert.match(dialog,/sourceImage:reference\|\|""/);
 assert.match(dialog,/groupTitle:reference\?"关键词找图 · 上传参考图片":"关键词找图 · 纯关键词"/);
 assert.doesNotMatch(dialog,/if\(!reference\)return void/);
 assert.match(dialog,/loadVersion\+\+/);
 assert.ok(html.includes('id="galleryKeywordRemoveImage"'));
});
