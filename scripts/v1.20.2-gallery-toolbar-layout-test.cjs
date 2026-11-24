const assert=require("node:assert/strict");const {test}=require("node:test");const fs=require("node:fs");
test("display controls are inside gallery sticky header, not results summary",()=>{
 const html=fs.readFileSync("gallery.html","utf8");
 const header=html.slice(html.indexOf('<header class="results-header">'),html.indexOf("</header>",html.indexOf('<header class="results-header">'))+9);
 const meta=html.slice(html.indexOf('<div class="result-meta">'),html.indexOf('<p id="sameSourceStatus"'));
 for(const id of ["sameSourceView","resultSort","layout","thumbSize"]){
  assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1);
  assert.ok(header.includes('id="'+id+'"'),id+" must be in top toolbar");
  assert.ok(!meta.includes('id="'+id+'"'),id+" must not remain in second row");
 }
 assert.ok(header.indexOf('id="toggleGalleryText"')<header.indexOf('id="resultSort"'));
});
