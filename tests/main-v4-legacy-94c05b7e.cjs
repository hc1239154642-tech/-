const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const quality=require("../gallery-quality.js");
const byteProof=url=>({byteLength:12345,finalUrl:url,mimeType:"image/jpeg",method:"fetched-bytes-sha256-v1",sha256:"a".repeat(64)});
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
     originalVerified:true,verifiedOriginalUrl:image.originalCandidateUrl,originalByteEvidence:byteProof(image.originalCandidateUrl),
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
 originalVerified:true,verifiedOriginalUrl:images[0].originalCandidateUrl,originalByteEvidence:byteProof(images[0].originalCandidateUrl)};
 const dimensions=quality.effectiveDimensions(image);
 assert.deepEqual(dimensions,{width:4000,height:3000,source:"verified-original"});
 const untrusted={...image,verifiedOriginalUrl:"https://example.org/other.jpg"};
 assert.equal(quality.effectiveDimensions(untrusted).source,"preview");
});
test("verification patch only promotes images after real measured pixels",()=>{
 const image={...images[0],originalVerified:false};
 const patch=quality.verificationPatch(image,{status:"verified-large",url:image.originalCandidateUrl,width:4096,height:2048,byteEvidence:byteProof(image.originalCandidateUrl)});
 assert.equal(patch.originalVerified,true);
 assert.equal(patch.originalWidth,4096);
 assert.equal(patch.originalHeight,2048);
 const failed=quality.verificationPatch(image,{status:"unverified",reason:"blocked"});
 assert.equal(failed.originalVerified,false);
});
test("gallery actually saves audited pixels, calls render and leaves pending candidates",()=>{
 const html=fs.readFileSync("gallery.html","utf8");
 const js=fs.readFileSync("gallery.js","utf8");
 assert.match(html,/id="verifyHighResolution"[^>]*>(?:核验原图尺寸|高清核验)<\/button>/);
 assert.match(js,/selectAuditBatch\(/);
 assert.match(js,/const committed=await JingSouGalleryQuality\.commitGalleryEvidence\(chrome\.storage\.local,navigator\.locks,\{taskId,createdAt,current:[^\n]*transform:rows=>rows\.map\(update\),photoEvidenceRecords\}\)/);
 assert.match(js,/const images=committed\.images;[\s\S]*?state\.images=images;render\(\)/);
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
