const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
test("card evidence collapses into one trigger, not inline four lines",()=>{
 const js=fs.readFileSync("gallery.js","utf8");
 const area=js.slice(js.indexOf('const sourceUrl=getImageSourcePage(image);',js.indexOf("function makeCard(")),js.indexOf('  const topLeft = createCornerActions("corner-tl")',js.indexOf("function makeCard(")));
 assert.match(area,/evidence-popover-trigger/);
 assert.match(area,/evidenceCurrent\(\)/);
 assert.doesNotMatch(area,/visualRanking/);
 assert.match(area,/JingSouEvidencePopover\.show\(trigger,trigger\.jingsouEvidence,trigger\.jingsouInspect/);
 assert.doesNotMatch(area,/info\.append\(row\)/);
});
test("popover renders exactly four evidence fields in a two-column grid",()=>{
 const js=fs.readFileSync("gallery-evidence-popover.js","utf8");
 const css=fs.readFileSync("gallery.css","utf8");
 const html=fs.readFileSync("gallery.html","utf8");
 assert.match(js,/\["视觉",evidence\.visual\]/);
 assert.match(js,/\["文字",evidence\.text\]/);
 assert.match(js,/\["综合",evidence\.combined\]/);
 assert.match(js,/\["来源",evidence\.source\]/);
 assert.match(css,/\.evidence-popover-grid\{display:grid;grid-template-columns:minmax\(0,1fr\) minmax\(0,1fr\)/);
 assert.match(js,/document\.body\.append\(panel\)/);
 assert.match(html,/src="gallery-evidence-popover\.js"/);
});
test("hidden by default and dismissible through Escape, outside click and close button",()=>{
 const js=fs.readFileSync("gallery-evidence-popover.js","utf8");
 assert.match(js,/panel\.hidden=true/);
 assert.match(js,/event\.key==="Escape"/);
 assert.match(js,/pointerdown/);
 assert.match(js,/aria-expanded","false"/);
 assert.match(js,/close\.addEventListener\("click",\(\)=>hide\(true\)\)/);
});
test("source verification remains an explicit user action, with no false provenance",()=>{
 const js=fs.readFileSync("gallery-evidence-popover.js","utf8");
 const gallery=fs.readFileSync("gallery.js","utf8");
 assert.match(js,/typeof inspect==="function"/);
 assert.match(gallery,/indexPublisherPages\(\[sourceUrl\],\[image\]\)/);
 assert.match(js,/action\.hidden=!evidence\.canCheckSource/);
});
