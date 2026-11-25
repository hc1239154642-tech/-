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
 const to=gallery.indexOf("\nfunction updateSummary()",from);
 assert.ok(from>=0&&to>from);
 const body=gallery.slice(from,to);
 assert.doesNotMatch(body,/popup\.html|chrome\.tabs\.create/);
 assert.match(body,/JingSouGalleryKeywordSecond\.open/);
 assert.match(body,/readGalleryImage\(url,"关键词二搜"\)/);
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
