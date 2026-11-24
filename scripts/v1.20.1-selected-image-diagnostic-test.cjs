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
