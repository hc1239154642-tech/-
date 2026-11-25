import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
const require=createRequire(import.meta.url);
const dual=require("../dual-search.js");
assert.equal(dual.normalized("现代园林\n庭院；秋色|乔木"),"现代园林 庭院 秋色 乔木");
assert.deepEqual(dual.combine({manual:"秋季道路 景观",ai:"红色 乔木",hasImage:true}),{
 query:"秋季道路 景观 红色 乔木",manual:"秋季道路 景观",ai:"红色 乔木",
 mode:"image-derived-text-plus-manual",nativeImageText:false
});
assert.equal(dual.combine({manual:"庭院",hasImage:true}).mode,"image-reference-plus-page-text-index");
assert.throws(()=>dual.combine({ai:"自然光",hasImage:true}),/人工关键词/);
assert.equal(dual.combine({ai:"自然光",hasImage:true,requireBoth:false}).query,"自然光");
assert.equal(dual.combine({manual:"私人花园"}).mode,"manual-keyword");
assert.throws(()=>dual.combine({manual:"a".repeat(351)}),/350/);
const html=readFileSync(new URL("../popup.html",import.meta.url),"utf8");
const js=readFileSync(new URL("../popup.js",import.meta.url),"utf8");
for(const id of ["keywordImageFile","dualAiKeywords","dualRequireBoth","dualPreview"]){
 assert.match(html,new RegExp('id="'+id+'"'));
 assert.ok(js.includes(id),id+" must have a handler");
}
assert.match(html,/dual-search\.js/);
assert.match(js,/sourceImage: state\.tab === "reverse" \?/);
assert.match(js,/const found=await recognizeImage/);
assert.match(js,/JingSouDualSearch\.planBatch/);
console.log("PASS dual keyword planner: edits, combined constraints, missing terms, query caps, UI wiring; real browser AI/site results still require acceptance.");
