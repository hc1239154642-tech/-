/* Verifies the REAL sorting block from gallery.js against numeric fixtures.
 * This is a source-level regression, not Chrome UI acceptance.
 */
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const gallery=fs.readFileSync("gallery.js","utf8");
const css=fs.readFileSync("gallery.css","utf8");
const start=gallery.indexOf('  const sort = $("#resultSort").value;');
const end=gallery.indexOf('  if(!state.selectedOnly&&state.pixelView)',start);
assert.ok(start>=0&&end>start,"gallery numeric sorting code missing");
const sortBlock=gallery.slice(start,end);
function sortImages(items,sort){
 const state={visible:items.slice()};
 const $=()=>({value:sort});
 const JingSouGalleryQuality=require('../gallery-quality.js');
 const runner=new Function("state","$","JingSouGalleryQuality",sortBlock);
 runner(state,$,JingSouGalleryQuality);
 return state.visible.map(item=>item.id);
}
const images=[
 {id:"previewLarge",width:4000,height:3000,bytes:2_000_000},
 {id:"previewSmall",width:800,height:600,bytes:4_000_000},
 {id:"verifiedOriginal",width:200,height:200,originalWidth:6000,originalHeight:4000,
  originalVerified:true,verifiedOriginalUrl:"https://example.org/x.jpg",originalCandidateUrl:"https://example.org/x.jpg",
  originalByteEvidence:{byteLength:8_000_000,mimeType:"image/jpeg",method:"fetched-bytes-sha256-v1",sha256:"a".repeat(64),finalUrl:"https://example.org/x.jpg"}},
 {id:"unknown",width:0,height:0},
 {id:"equalArea",width:3000,height:4000,bytes:500_000}
];
test("resolution-desc reorders actual cards by pixel area, verified original first",()=>{
 assert.deepEqual(sortImages(images,"resolution-desc"),["verifiedOriginal","previewLarge","equalArea","previewSmall","unknown"]);
});
test("resolution-asc sorts available sizes ascending with unknown last",()=>{
 assert.deepEqual(sortImages(images,"resolution-asc"),["previewSmall","previewLarge","equalArea","verifiedOriginal","unknown"]);
});
test("bytes-desc uses known file sizes and unknown values last",()=>{
 assert.deepEqual(sortImages(images,"bytes-desc"),["verifiedOriginal","previewSmall","previewLarge","equalArea","unknown"]);
});
test("bytes-asc uses known file sizes and unknown values last",()=>{
 assert.deepEqual(sortImages(images,"bytes-asc"),["equalArea","previewLarge","previewSmall","verifiedOriginal","unknown"]);
});
test("stable original order on equal numeric metrics",()=>{
 assert.deepEqual(sortImages(images,"resolution-desc").slice(1,3),["previewLarge","equalArea"]);
});
test("sort dropdown connects to render and sorted-order CSS switches to row-major grid",()=>{
 assert.match(gallery,/\$\("#resultSort"\)\.addEventListener\("change", render\)/);
 assert.match(gallery,/JingSouGridReconcile\.render\(\s*grid,\s*budget\.items,[\s\S]*?galleryCardRenderContext\(/);
 assert.match(gallery,/#grid.*classList\.toggle\("sorted-order",sort!=="default"\)/);
 assert.match(css,/#grid\.sorted-order\{display:grid;columns:auto/);
});
