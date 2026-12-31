// Historical gallery second-search (both V1.20.4 variants) and live keyword edit: current generation and selection contracts.
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const gallery=fs.readFileSync("gallery.js","utf8");
const html=fs.readFileSync("gallery.html","utf8");
const popup=fs.readFileSync("popup.js","utf8");
const dialog=fs.readFileSync("gallery-keyword-second-search.js","utf8");
const background=fs.readFileSync("background.js","utf8");
test("gallery keyword second search does not open narrow popup.html",()=>{
 const from=gallery.indexOf("async function sendToKeywordSearch() {");
 const to=gallery.indexOf("\nfunction startSlideshow()",from);
 assert.ok(from>=0&&to>from);
 const body=gallery.slice(from,to);
 assert.doesNotMatch(body,/popup\.html|chrome\.tabs\.create/);
 assert.match(body,/JingSouGalleryKeywordSecond\.open/);
 assert.match(body,/readGalleryImage\(url,"关键词二搜",\{requestPermission:index===0,signal,preferCached:index===0\}\)/);
 assert.match(body,/image\.originalUrl/);
});
test("gallery-native workspace has visible preview, search field and selected engines",()=>{
 for(const id of ["galleryKeywordDialog","galleryKeywordImage","galleryKeywordQuery",
   "galleryKeywordEngines","galleryKeywordSubmit","galleryKeywordStatus","galleryKeywordCancel"])
   assert.ok(html.includes('id="'+id+'"'),"missing "+id);
 assert.ok(html.includes('src="gallery-keyword-second-search.js"'));
 assert.ok(html.includes('href="gallery-keyword-second-search.css"'));
 assert.match(dialog,/await probe\.decode\(\)/);
 assert.match(dialog,/view\.src=reference;view\.hidden=false/);
 assert.match(dialog,/JingSouKeywordEngineSelection\.prepareCatalog\(engines,saved\.customEngines\)/);
 const M=require('../gallery-keyword-engine-selection.js');
 const rows=M.prepareCatalog([{id:'r',name:'R',category:'reverse'},{id:'k',name:'K',category:'keyword'}],[{id:'d',name:'D',category:'design'}]);
 assert.deepEqual(rows.map(e=>e.id),['k','d']);
 assert.deepEqual(rows.map(e=>e.category),['keyword','keyword'],'legacy design entries normalize to keyword in the second-search catalog');
 assert.deepEqual([...M.enabledForCatalog(rows,{keyword:['k'],design:['d']},{keyword:[],design:[]})],['k'],'canonical keyword enabled state is authoritative over stale legacy design flags');
 assert.deepEqual([...M.enabledForCatalog(rows,{design:['d']},{keyword:[],design:[]})],['d'],'legacy design enabled state is read only when keyword state is absent');
 assert.deepEqual([...M.enabledForCatalog(rows,{keyword:[],design:['d']},{keyword:['k'],design:['d']})],[],'explicit empty canonical selection blocks stale legacy state and defaults');
 assert.deepEqual([...M.enabledForCatalog(rows,{}, {keyword:[],design:['d']})],[],'empty canonical defaults do not reactivate design defaults');
 assert.deepEqual(rows.filter(e=>e.category==='reverse'),[],'keyword second search never includes reverse engines by default');
 assert.match(dialog,/type:"liveCollectSearches"/);
 assert.match(dialog,/sourceImage:reference/);
});
test("image fetch failure does not show broken preview or silently replace original",()=>{
 assert.match(dialog,/view\.hidden=true/);
 assert.match(dialog,/if\(!\/\^data:image/);
 assert.match(dialog,/参考图载入失败/);
 assert.match(gallery,/selected\.has\(resultSelectionId\(item\)\)/);
});
test("ordinary popup keyword search remains functional and independent",()=>{
 assert.match(popup,/async function loadKeywordReference\(/);
 assert.match(popup,/async function submitSearch\(/);
 assert.match(popup,/function switchTab\(/);
 assert.match(popup,/if\(requestedTab==="keyword"\|\|requestedTab==="design"\)/);
});
test("keyword second search preserves original source separately from search text",()=>{
 assert.match(dialog,/value:q,\s*groupTitle:reference\?"关键词找图 · 上传参考图片":"关键词找图 · 纯关键词"/);
 assert.match(dialog,/textConstraints:\{manual:q,ai:""\}/);
 assert.match(background,/sourceImage:\s*sourceImage\s*\|\|\s*""/);
});

test("live keyword search bar is not the separate source-text filter",()=>{
 for(const id of ["galleryLiveKeywordBar","galleryLiveKeyword","galleryLiveSubmit",
  "galleryLiveRemoveImage","galleryLiveKeywordStatus"]){
  assert.ok(html.includes('id="'+id+'"'),"missing "+id);
 }
 assert.ok(html.includes('id="keywordFilter"'));
 assert.doesNotMatch(gallery,/if\(state\.textConstraints\?\.manual\)\$\("#keywordFilter"\)\.value=/);
 assert.match(gallery,/setupGalleryKeywordBar\(state\.taskId,state\.searchValue,state\.engineCategory,state\.taskCreatedAt\)/);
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
  const normalizerStart=gallery.indexOf("function normalizeGalleryTaskCategory("),normalizerEnd=gallery.indexOf("\\nfunction inferEngineCategory(",normalizerStart);
  assert.ok(normalizerStart>=0&&normalizerEnd>normalizerStart);
 const env=new Function("$","state","function galleryGenerationValue(value){\n  if(typeof value===\"number\"&&Number.isSafeInteger(value)&&value>=0)return value;\n  if(typeof value===\"string\"&&value.trim()!==\"\"&&Number.isSafeInteger(Number(value))&&Number(value)>=0)return Number(value);\n  return null;\n}\nfunction captureGalleryGeneration(){\n const createdAt=galleryGenerationValue(state.taskCreatedAt);\n return typeof state.taskId===\"string\"&&state.taskId&&createdAt!==null&&createdAt>0\n  ?{taskId:state.taskId,createdAt}:null;\n}\nfunction galleryGenerationIsCurrent(generation){\n return !!generation&&generation.taskId===state.taskId&&\n  galleryGenerationValue(state.taskCreatedAt)===generation.createdAt;\n}\n"+"\nlet galleryKeywordCurrentTask=\"\";let galleryKeywordOmitReference=false;const clearSearchFeedback=()=>{};const refreshSearchFeedback=()=>{};\n"+gallery.slice(normalizerStart,normalizerEnd)+"\\n"+gallery.slice(begin,end)+
  "\nreturn setupGalleryKeywordBar;")($,{sourceImage:"data:image/png;base64,AA"});
 env("task-1","砾石 汀步","keyword");
 assert.equal(elems.get("#galleryLiveKeyword").value,"砾石 汀步");
 elems.get("#galleryLiveKeyword").value="更新后的庭院景观";
 env("task-1","旧任务实时刷新","keyword");
 assert.equal(elems.get("#galleryLiveKeyword").value,"更新后的庭院景观");
 env("task-2","新搜索词","keyword");
 assert.equal(elems.get("#galleryLiveKeyword").value,"新搜索词");
 env("task-2","同任务新一代","keyword",2);
 assert.equal(elems.get("#galleryLiveKeyword").value,"同任务新一代");
 env("reverse","reverse","reverse");
 assert.equal(elems.get("#galleryLiveKeywordBar").hidden,true);
});
test("gallery keyword retry uses previous task sites, selected query and non-destructive new task",()=>{
 const a=gallery.indexOf("async function submitGalleryLiveKeyword(");
 const b=gallery.indexOf("async function sendToKeywordSearch()",a);
 const body=gallery.slice(a,b);
 assert.match(body,/const query=input\.value\.trim\(\)/);
 assert.match(body,/previous\.has\(engine\.id\)/);
 assert.match(body,/const source=omit\?"":String\(reference\|\|""\)/);
 assert.match(body,/omit=galleryKeywordOmitReference/);
 assert.match(body,/reference=state\.sourceImage/);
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
