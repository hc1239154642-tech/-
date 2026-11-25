const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const quality=require("../gallery-quality.js");
const images=Array.from({length:65},(_,index)=>({
 id:"test-"+index,url:"https://example.org/thumb-"+index+".jpg",
 originalCandidateUrl:"https://example.org/original-"+index+".jpg",
 width:220,height:140
}));
const id=image=>image.id;
test("unselected audit works in bounded batches and skips completed probes",()=>{
 const batch=quality.selectAuditBatch(images,new Set(),id,{limit:30});
 assert.equal(batch.targets.length,30);
 assert.equal(batch.remaining,35);
 assert.equal(batch.selected,false);
 images.slice(0,30).forEach((image,index)=>{
   Object.assign(image,{originalWidth:4500,originalHeight:3000,
     originalVerified:true,verifiedOriginalUrl:image.originalCandidateUrl,
     originalVerificationStatus:"verified-large"});
 });
 const second=quality.selectAuditBatch(images,new Set(),id);
 assert.equal(second.targets[0].id,"test-30");
 assert.equal(second.remaining,5);
});
test("failed images remain retryable by explicit selection, not looped forever",()=>{
 images[31].originalVerificationStatus="unverified";
 const batch=quality.selectAuditBatch(images,new Set(),id);
 assert.equal(batch.targets.some(x=>x.id==="test-31"),false);
 const selected=quality.selectAuditBatch(images,new Set(["test-31"]),id);
 assert.deepEqual(selected.targets.map(x=>x.id),["test-31"]);
});
test("verified original dimensions override thumbnails for sortable effective pixel count",()=>{
 const image={...images[0],width:220,height:140,originalWidth:4000,originalHeight:3000,
 originalVerified:true,verifiedOriginalUrl:images[0].originalCandidateUrl};
 const dimensions=quality.effectiveDimensions(image);
 assert.deepEqual(dimensions,{width:4000,height:3000,source:"verified-original"});
 const untrusted={...image,verifiedOriginalUrl:"https://example.org/other.jpg"};
 assert.equal(quality.effectiveDimensions(untrusted).source,"preview");
});
test("verification patch only promotes images after real measured pixels",()=>{
 const image={...images[0],originalVerified:false};
 const patch=quality.verificationPatch(image,{status:"verified-large",url:image.originalCandidateUrl,width:4096,height:2048});
 assert.equal(patch.originalVerified,true);
 assert.equal(patch.originalWidth,4096);
 assert.equal(patch.originalHeight,2048);
 const failed=quality.verificationPatch(image,{status:"unverified",reason:"blocked"});
 assert.equal(failed.originalVerified,false);
});
test("gallery actually saves audited pixels, calls render and leaves pending candidates",()=>{
 const html=fs.readFileSync("gallery.html","utf8");
 const js=fs.readFileSync("gallery.js","utf8");
 assert.match(html,/id="verifyHighResolution"[^>]*>核验原图尺寸<\/button>/);
 assert.match(js,/selectAuditBatch\(/);
 assert.match(js,/chrome\.storage\.local\.set\(\{\[key\]:\{\.\.\.latest,images,updatedAt:Date\.now\(\)\}\}\)/);
 assert.match(js,/state\.images=images;render\(\)/);
 assert.match(js,/measureOriginalImage\(url,8000\)/);
});

test("more than 30 explicitly selected cards advance to remaining untested cards",()=>{
 const samples=Array.from({length:65},(_,index)=>({
  id:"selected-"+index,width:200,height:100,
  url:"https://example.org/preview-"+index+".jpg",
  originalCandidateUrl:"https://example.org/full-"+index+".jpg"
 }));
 const selected=new Set(samples.map(item=>item.id));
 const first=quality.selectAuditBatch(samples,selected,id);
 assert.equal(first.targets.length,30);
 first.targets.forEach(image=>{image.originalVerificationStatus="unverified";});
 const second=quality.selectAuditBatch(samples,selected,id);
 assert.equal(second.targets.length,30);
 assert.ok(second.targets.every(x=>x.originalVerificationStatus!=="unverified"));
 assert.equal(second.targets[0].id,"selected-30");
});

test("M03 only valid measured integer pixels from an existing candidate can be promoted",()=>{
 const image={url:"https://example.org/thumb.jpg",originalCandidateUrl:"https://example.org/a.jpg",originalCandidateUrls:["https://example.org/b.jpg"]};
 for(const [w,h] of [[0,2000],[2500.2,2000],[Infinity,2000],[Number.MAX_VALUE,2],["2500",2000],[true,2000],[Number.MAX_SAFE_INTEGER,2]]){
  assert.equal(quality.verifiedDecision(w,h).status,"unverified");
  assert.deepEqual(quality.verificationPatch(image,{status:"verified-large",url:image.originalCandidateUrl,width:w,height:h}),{});
 }
 assert.deepEqual(quality.verificationPatch(image,{status:"verified-large",url:"https://example.org/unrelated.jpg",width:4000,height:3000}),{});
 const valid=quality.verificationPatch(image,{status:"verified-large",url:image.originalCandidateUrls[0],width:4000,height:3000});
 assert.equal(valid.originalVerified,true);
 assert.equal(quality.verifiedOriginalMatches({...image,...valid}),true);
});
test("M03 full candidate identity detects changed fallback even with unchanged preferred URL",()=>{
 const a={url:"https://example.org/t.jpg",originalCandidateUrl:"https://example.org/a.jpg",originalCandidateUrls:["https://example.org/b.jpg"]};
 const b={...a,originalCandidateUrls:["https://example.org/c.jpg"]};
 assert.equal(quality.chooseOriginalCandidate(a).url,quality.chooseOriginalCandidate(b).url);
 assert.ok(quality.candidateKey(a)!==quality.candidateKey(b));
 assert.equal(quality.candidateKey(a),quality.candidateKey({...a,title:"unrelated"}));
 assert.equal(quality.chooseOriginalCandidate({url:a.url,variants:["http://example.org/old"]}).status,"unsupported-url");
 const js=fs.readFileSync("gallery.js","utf8");
 assert.ok(js.includes("candidateKey(current)!==beforeKey"));
 assert.ok(js.includes("candidateKey(image)!==shot.candidateKey"));
 assert.ok(js.includes('if(!applied){show("cancelled"'));
});
