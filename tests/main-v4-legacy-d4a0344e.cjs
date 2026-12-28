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

test("M03 only valid measured integer pixels from an existing candidate can be promoted",()=>{
 const image={url:"https://example.org/thumb.jpg",originalCandidateUrl:"https://example.org/a.jpg",originalCandidateUrls:["https://example.org/b.jpg"]};
 for(const [w,h] of [[0,2000],[2500.2,2000],[Infinity,2000],[Number.MAX_VALUE,2],["2500",2000],[true,2000],[Number.MAX_SAFE_INTEGER,2]]){
  assert.equal(quality.verifiedDecision(w,h).status,"unverified");
  assert.deepEqual(quality.verificationPatch(image,{status:"verified-large",url:image.originalCandidateUrl,width:w,height:h}),{});
 }
 assert.deepEqual(quality.verificationPatch(image,{status:"verified-large",url:"https://example.org/unrelated.jpg",width:4000,height:3000}),{});
 const valid=quality.verificationPatch(image,{status:"verified-large",url:image.originalCandidateUrls[0],width:4000,height:3000,byteEvidence:byteProof(image.originalCandidateUrls[0])});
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
 assert.ok(js.includes("guardedVerificationPatch(current,auditIdentity,checked,{taskId,createdAt})"));
 assert.ok(js.includes("guardedVerificationPatch(image,shot.auditIdentity,checked,{taskId,createdAt})"));
 assert.ok(js.includes('if(!committed||state.taskId!==taskId'));
 assert.deepEqual(quality.guardedVerificationPatch(a,quality.originalAuditIdentity(b),{status:"no-original"}),{});
});

test("M03 reopens no-original records when a new safe candidate appears",()=>{
 const old={id:"a",url:"https://example.org/thumb.jpg",originalVerificationStatus:"no-original"};
 assert.equal(quality.selectAuditBatch([old],[],id).targets.length,0);
 const changed={...old,originalCandidateUrl:"https://example.org/full.jpg"};
 assert.equal(quality.selectAuditBatch([changed],[],id).targets.length,1);
 const failed={...changed,...quality.verificationPatch(changed,{status:"unverified",reason:"fixture"})};
 assert.equal(quality.selectAuditBatch([failed],[],id).targets.length,0);
 assert.equal(quality.selectAuditBatch([{...failed,variants:["https://example.org/another.jpg"]}],[],id).targets.length,1);
});
test("M03 pool never exceeds three reads even with hostile or oversized limits",async()=>{
 for(const limit of [Infinity,-Infinity,NaN,0,-1,1,2,3,10,100,"100"]){
  let active=0,peak=0;const inputs=Array.from({length:12},(_,i)=>i);
  const result=await quality.mapLimit(inputs,limit,async i=>{peak=Math.max(peak,++active);await Promise.resolve();active--;return i;});
  assert.ok(peak>=1&&peak<=3);assert.deepEqual(result,inputs);
 }
});
test("M03 fallback reads are bounded and cancelled work never loads candidates",async()=>{
 const image={url:"https://example.org/t.jpg",originalCandidateUrls:Array.from({length:6},(_,i)=>"https://example.org/"+i+".jpg")};
 let reads=0;const checked=await quality.verifyCandidates(image,async url=>{reads++;if(reads===1)throw Error("HTTP_403");return {width:reads===2?1000:3000,height:2000,byteEvidence:byteProof(url)};},{maxCandidates:99});
 assert.equal(reads,3);assert.equal(checked.status,"verified-large");assert.equal(checked.failed,1);
 assert.equal(checked.failureCategories.ACCESS_DENIED,1);
 const cancelled=await quality.verifyCandidates(image,async()=>{throw Error("must not load");},{isCancelled:()=>true});
 assert.equal(cancelled.status,"cancelled");assert.equal(cancelled.attempted,0);
 const empty=await quality.verifyCandidates({},async()=>{}, {isCancelled:()=>true});assert.equal(empty.status,"cancelled");
});
test("M03 single no-original follows persistent audit path and progress is bounded",()=>{
 const js=fs.readFileSync("gallery.js","utf8");
 assert.ok(!js.includes('if(before.status!=="candidate"){'));
 assert.ok(js.includes('已写入 "+totalApplied+" 张'));
 const P=require("../gallery-hd-progress.js");
 const bad=P.normalize({phase:"done",total:10,completed:3,large:12,recovered:20});
 assert.equal(bad.phase,"error");assert.equal(bad.large,3);assert.equal(bad.recovered,3);
 assert.equal(P.normalize({phase:"done",total:0}).phase,"empty");
 const good=P.normalize({phase:"done",total:4,completed:4,large:1,below:1,noOriginal:1,failed:1,attempted:7,recovered:2});
 assert.equal(good.phase,"done");assert.equal(good.percent,100);assert.equal(good.attempted,7);assert.equal(good.recovered,2);
});

test("M03 resolution and byte sort leave invalid values last and preserve legitimate fallbacks",()=>{
 const js=fs.readFileSync("gallery.js","utf8");
 const a=js.indexOf('  const sort = $("#resultSort").value;'),z=js.indexOf('  const diagnosis = Object.entries',a);
 const run=new Function("state","$","JingSouGalleryQuality",js.slice(a,z));
 const values=[{id:"bad",width:1e30,height:100,bytes:-1},{id:"good",width:4000,height:3000,bytes:300},{id:"fallback",width:1000,height:1000,originalBytes:Infinity,bytes:100},{id:"unknown",width:true,height:200,bytes:Infinity}];
 for(const sort of ["resolution-desc","bytes-desc","resolution-asc","bytes-asc"]){
  const state={visible:values.slice()};run(state,()=>({value:sort}),quality);
  assert.deepEqual(state.visible.map(x=>x.id),sort.endsWith("desc")?["good","fallback","bad","unknown"]:["fallback","good","bad","unknown"]);
 }
});
test("M03 file proof rejects unknown formats and non-integer pixels or byte counts",()=>{
 const core=require("../quality-core.js"),base={status:"completed",fileExists:true,bytesReceived:100,totalBytes:100,previewWidth:1,previewHeight:1};
 const file={format:"JPEG",width:10,height:10,size:100};
 assert.equal(core.checkFile(file,base).status,"verified-pass");
 for(const delta of [{format:"INVALID"},{width:10.1},{height:Infinity},{size:100.5},{width:Number.MAX_SAFE_INTEGER,height:2}]){
  assert.equal(core.checkFile({...file,...delta},base).status,"verified-fail");
 }
 for(const totalBytes of [-5,Infinity,100.5,"100"]){
  assert.equal(core.transferProof({...base,totalBytes},100).matched,false);
 }
 assert.equal(core.transferProof({...base,totalBytes:0},100).matched,true);
});

test("M03 exhaustive fallback and cancellation matrix",{timeout:10000},async()=>{
 for(const size of [0,1,2,3,4,6])for(const maxCandidates of [1,2,3,99])for(const scenario of ["all-fail","all-small","first-large","last-large"])for(const cancelAfter of [0,1,2,99]){
  const image={url:"https://example.org/thumb.jpg",originalCandidateUrls:Array.from({length:size},(_,i)=>"https://example.org/"+i+".jpg")};
  let reads=0;
  const cap=Math.min(size,maxCandidates,3);
  const result=await quality.verifyCandidates(image,async url=>{
   reads++;
   if(scenario==="all-fail")throw Error("HTTP_403");
   return {width:scenario==="first-large"||(scenario==="last-large"&&reads===cap)?3000:1000,height:2000,byteEvidence:byteProof(url)};
  },{maxCandidates,isCancelled:()=>reads>=cancelAfter});
  assert.ok(reads<=cap&&reads<=cancelAfter);
  if(cancelAfter===0||reads>=cancelAfter)assert.equal(result.status,"cancelled");
  else if(!size)assert.equal(result.status,"no-original");
  else if(scenario==="all-fail")assert.equal(result.status,"unverified");
  else if(scenario==="all-small")assert.equal(result.status,"verified-below-threshold");
  else assert.equal(result.status,"verified-large");
  if(result.status.startsWith("verified-"))assert.ok(quality.candidates(image).includes(result.url));
 }
});
