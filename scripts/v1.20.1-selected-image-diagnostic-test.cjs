/* JingSou v1.20.1 regression: privacy-safe selected-image failure classification. */
const assert = require("node:assert/strict");
const {test}=require("node:test");
const bug=require("../diagnostic-bugchain.js");
const triage=require("../diagnostic-rc6.js");

test("14MB site error remains distinguishable from empty image",()=>{
 assert.equal(bug.code("SELECTEDIMAGE TOO LARGE:图片为空或超过 14MB"),"SELECTED_IMAGE_TOO_LARGE");
 assert.equal(bug.code("SELECTED_IMAGE_EMPTY: empty response"),"SELECTED_IMAGE_EMPTY");
 assert.equal(bug.code("SELECTED_IMAGE_SOURCE_TOO_LARGE: >40MiB"),"SELECTED_IMAGE_SOURCE_TOO_LARGE");
});
test("bug-chain keeps only safe code, not raw potentially sensitive error",()=>{
 const record=bug.normalizeEvent({taskId:"test1234",engineId:"gallery-selected",stage:"SELECTED_IMAGE_PREPARE_FAILED",
 status:"failed",error:"SELECTEDIMAGE TOO LARGE:图片为空或超过 14MB https://example.com/?token=private"});
 assert.equal(record.errorCode,"SELECTED_IMAGE_TOO_LARGE");
 assert.equal(JSON.stringify(record).includes("example.com"),false);
 assert.equal(JSON.stringify(record).includes("token=private"),false);
});
test("oversize classification is not misreported as empty image",()=>{
 const chain=bug.buildReport({taskId:"test1234",events:[{taskId:"test1234",engineId:"gallery-selected",stage:"SELECTED_IMAGE_PREPARE_FAILED",status:"failed",
 errorCode:"SELECTEDIMAGE TOO LARGE:图片为空或超过 14MB",createdAt:1700000000000}]});
 assert.equal(chain.summary.failures,1);
 assert.equal(chain.chains[0].errorCode,"SELECTED_IMAGE_TOO_LARGE");
 const result=triage.triage(chain.chains[0]);
 assert.equal(result.category,"image-upload-size");
 assert.equal(result.level,"action-needed");
});

const preparer=require("../selected-image-preparer.js");
const validPng=Buffer.from([137,80,78,71,13,10,26,10,0,0,0,0]);
const inline=(bytes,mime="image/png")=>"data:"+mime+";base64,"+bytes.toString("base64");
const toDataUrl=async blob=>"data:"+blob.type+";base64,"+Buffer.from(await blob.arrayBuffer()).toString("base64");

test("local PNG smaller than 5MiB is kept without resizing",async()=>{
 const result=await preparer.prepareInline(inline(validPng),{toDataUrl});
 assert.equal(result.normalized,false);
 assert.equal(result.sourceBytes,validPng.length);
 assert.equal(result.dataUrl,inline(validPng));
});
test("empty local data URL is reported as empty not oversize",async()=>{
 await assert.rejects(preparer.prepareInline("data:image/png;base64,",{toDataUrl}),/SELECTED_IMAGE_EMPTY/);
});
test("invalid payload signature cannot be silently sent as an image",async()=>{
 await assert.rejects(preparer.prepareInline(inline(Buffer.from("not-image")),{toDataUrl}),/SELECTED_IMAGE_INVALID_FORMAT/);
});
test("oversized local data URL is rejected before decoding",async()=>{
 const value="data:image/png;base64,"+"A".repeat(Math.ceil(40*1024*1024/3)*4+10);
 await assert.rejects(preparer.prepareInline(value,{toDataUrl}),/SELECTED_IMAGE_SOURCE_TOO_LARGE/);
});
test("larger local image is converted to upload copy with no source persistence",async()=>{
 const bytes=Buffer.concat([validPng,Buffer.alloc(6*1024*1024)]);
 let called=false;
 const output=Buffer.from([255,216,255,0]);
 const result=await preparer.prepareInline(inline(bytes),{
  toDataUrl,createImageBitmap:async()=>({width:4000,height:2000,close(){}}),
  OffscreenCanvas:class{
    constructor(w,h){this.w=w;this.h=h;}
    getContext(){return {fillRect(){},drawImage(){},set fillStyle(v){}};}
    async convertToBlob(){called=true;return new Blob([output],{type:"image/jpeg"});}
  }
 });
 assert.equal(called,true);
 assert.equal(result.normalized,true);
 assert.equal(result.sourceBytes,bytes.length);
 assert.equal(result.uploadWidth,2048);
 assert.equal(result.uploadHeight,1024);
 assert.equal(result.size,4);
 assert.equal(result.dataUrl,inline(output,"image/jpeg"));
});
test("privacy-safe export retains sizes but drops raw data URLs",()=>{
 const event=bug.normalizeEvent({taskId:"test1234",engineId:"gallery-selected",
 stage:"SELECTED_IMAGE_PREPARED_INLINE",status:"done",metrics:{
 sourceBytes:15728640,uploadBytes:234567,uploadWidth:2048,uploadHeight:1024,
 normalized:1,privateImage:"data:image/png;base64,secret"
 }});
 assert.equal(event.metrics.sourceBytes,15728640);
 assert.equal(event.metrics.uploadBytes,234567);
 assert.equal(event.metrics.privateImage,undefined);
 assert.equal(JSON.stringify(event).includes("secret"),false);
});
