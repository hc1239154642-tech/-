const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
test("sidebar overflow tooltip shows all five dynamic status outputs",()=>{
 const html=fs.readFileSync("gallery.html","utf8");
 const js=fs.readFileSync("gallery-sidebar-tooltip.js","utf8");
 const css=fs.readFileSync("gallery-sidebar-layout.css","utf8");
 for(const id of ["pageInfo","publisherIndexStatus","visualScoreStatus",
   "highResolutionStatus","highResolutionProgressDetails"]){
   assert.match(html,new RegExp('id="'+id+'"'));
   assert.ok(js.includes('"'+id+'"'),"tooltip must cover "+id);
 }
 assert.match(html,/src="gallery-sidebar-tooltip\.js"/);
 assert.match(js,/node\.textContent/);
 assert.match(js,/MutationObserver/);
 assert.match(js,/focusin/);
 assert.match(js,/mouseover/);
 assert.match(js,/Escape/);
 assert.match(css,/\.sidebar-status-tooltip\{/);
 assert.match(css,/position:fixed/);
 assert.match(css,/overflow-wrap:anywhere/);
 assert.match(css,/max-height:/);
 assert.match(css,/sidebar-status-tooltip\[hidden\]/);
});
