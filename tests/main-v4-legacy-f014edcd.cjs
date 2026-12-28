const assert=require("node:assert/strict");
const {test}=require("node:test");
const fs=require("node:fs");
const evidence=require("../gallery-evidence-status.js");
test("missing scores are explicitly unverified and insufficient",()=>{
 const result=evidence.status({},"");
 assert.equal(result.visual,"未核验");
 assert.equal(result.text,"未核验／无文字证据");
 assert.equal(result.combined,"证据不足");
 assert.equal(result.source,"无可核验来源");
 assert.equal(result.canCheckSource,false);
});
test("source link alone is not proof of successful source inspection",()=>{
 const result=evidence.status({sourcePage:"https://example.org/story"},"https://example.org/story");
 assert.equal(result.source,"来源待检验");
 assert.equal(result.indexed,false);
 assert.equal(result.canCheckSource,true);
});
test("only a matching successfully indexed URL is marked indexed",()=>{
 const image={sourcePageIndexedUrls:["https://example.org/a"],sourceText:"design park"};
 assert.equal(evidence.status(image,"https://example.org/b").source,"来源待检验");
 assert.equal(evidence.status(image,"https://example.org/a").source,"已读取来源网页");
 assert.match(evidence.status(image,"https://example.org/a").sourceDetail,/不代表已证实/);
});
test("measured pixel and matching text scores are displayed, not invented",()=>{
 const result=evidence.status({visualSimilarity:87,textMatchScore:63,combinedRelevance:78},"");
 assert.match(result.visual,/87分/);assert.match(result.text,/63分/);
 assert.equal(result.combined,"78分");
});
test("gallery only marks sourced URLs after actual successful HTML indexing",()=>{
 const js=fs.readFileSync("gallery.js","utf8");
 const html=fs.readFileSync("gallery.html","utf8");
 assert.match(js,/sourcePageIndexedUrls:\[\.\.\.new Set\(/);
 assert.match(js,/records\.set\(url,\{title,sourceText/);
 assert.match(js,/indexPublisherPages\(\[sourceUrl\],\[image\]\)/);
 assert.match(js,/JingSouEvidenceStatus\.status\(\{\.\.\.image,visualSimilarity:activeVisual\},sourceUrl\)/);
 assert.match(html,/script src="gallery-evidence-status\.js"/);
});
