import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
const require=createRequire(import.meta.url);
const triage=require("../diagnostic-rc6.js");
const gate=require("../release-gate.js");
const bug=require("../diagnostic-bugchain.js");
const empty=gate.evaluateEvidence({});
assert.equal(empty.decision,"test-only-not-releasable");
assert.equal(empty.releaseApproved,false);
assert.ok(empty.missing.includes("REAL_CHROME_TESTS"));
assert.ok(empty.missing.includes("REAL_EDGE_TESTS"));
assert.ok(empty.missing.includes("IMGSCOPE_PAIRED_AB"));
assert.ok(empty.missing.includes("VERIFIED_BUILD_SHA"));
const sha="a".repeat(40);
const all={
 sourceCommit:sha,verifiedBuildCommit:sha,
 ciSucceeded:true,chromiumMV3Succeeded:true,sourceIdentitiesMatch:true,
 rollbackChecksumVerified:true,privacyTestsSucceeded:true,noOpenP0Bugs:true,
 chromeManualTrials:5,edgeManualTrials:5,googleUploadTrials:5,bingUploadTrials:5,
 yandexUploadTrials:5,pinterestUploadTrials:5,
 realDownloadedFileChecks:5,imgScopePairedComparisons:5,
 imgScopeSourceAudit:"unavailable-disclosed"
};
const ready=gate.evaluateEvidence(all);
assert.equal(ready.decision,"manual-release-review-required");
assert.equal(ready.releaseApproved,false,"no script can self-approve release");
assert.deepEqual(ready.missing,[]);
assert.equal(ready.sourceComparisonClaim,"no-source-code-comparison-claim");
assert.equal(gate.evaluateEvidence({...all,imgScopePairedComparisons:4}).decision,
 "test-only-not-releasable");
assert.equal(gate.evaluateEvidence({...all,verifiedBuildCommit:"b".repeat(40)}).decision,
 "test-only-not-releasable");
console.log("PASS RC6: genuine A/B and Windows Chrome+Edge acceptance missing => fail-closed TEST-ONLY; CI alone cannot self-approve");

const trace=[
 {taskId:"task",engineId:"yandex-kz",stage:"UPLOAD_FILE_INPUT_SET",status:"searching",createdAt:1},
 {taskId:"task",engineId:"yandex-kz",stage:"WAIT_YANDEX_CBIR",status:"failed",
  errorCode:"YANDEX_UPLOAD_NOT_CONFIRMED",createdAt:2},
 {taskId:"task",engineId:"yandex-kz",stage:"RESULT_IMAGES_CONFIRMED",status:"done",
  count:12,createdAt:3}
];
const chain=bug.buildReport({events:trace,taskId:"task",version:"1.20.0"}).chains[0];
const recovered=triage.triage(chain);
assert.equal(recovered.category,"upload-entry");
assert.equal(recovered.recovered,true);
assert.equal(recovered.level,"recovered");
assert.ok(!recovered.fingerprint.includes("http"));
const blocked=triage.triage({engineId:"pinterest-lens",timeline:[
 {stage:"AUTH",status:"verification-required",errorCode:"SITE_REQUIRES_VERIFICATION"}]});
assert.equal(blocked.level,"manual-required");
assert.ok(blocked.diagnosticHint.includes("不得自动绕过"));
const unknown=triage.triage({engineId:"bing-visual",timeline:[
 {stage:"PAGE_COLLECTION_FAILED",status:"failed",errorCode:"https://secret.test/?token=PRIVATE"}]});
assert.ok(!JSON.stringify(unknown).includes("secret.test"));
assert.ok(!JSON.stringify(unknown).includes("PRIVATE"));
const html=readFileSync(new URL("../diagnostics.html",import.meta.url),"utf8");
const js=readFileSync(new URL("../diagnostics.js",import.meta.url),"utf8");
assert.ok(html.includes('<script src="diagnostic-rc6.js"></script>'));
assert.ok(js.includes("JingSouRC6Triage?.triage(chain)"));
assert.ok(js.includes("diagnostic-rc6-guidance"));
console.log("PASS RC6: sanitized engine/stage error fingerprint, recovered outcome, CAPTCHA manual handling and diagnostic UI");
