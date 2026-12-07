/* RC6: never equate GitHub CI green to shipping approval.
 * This module evaluates only the submitted evidence summary; it does not
 * access a user's browser, ImgScope, source files or local disk.
 */
(function(root,factory){
 const api=factory();
 if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.JingSouReleaseGate=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const SHA=/^[0-9a-f]{40}$/i;
const checks=[
 ["CI_PASS","ciSucceeded"],
 ["CHROMIUM_MV3_PASS","chromiumMV3Succeeded"],
 ["SOURCE_IDENTITY","sourceIdentitiesMatch"],
 ["ROLLBACK_PACKAGE","rollbackChecksumVerified"],
 ["PRIVACY_REGRESSION","privacyTestsSucceeded"],
 ["NO_OPEN_P0","noOpenP0Bugs"],
 ["REAL_CHROME_TESTS","chromeManualTrials"],
 ["REAL_EDGE_TESTS","edgeManualTrials"],
 ["GOOGLE_REAL_UPLOAD","googleUploadTrials"],
 ["BING_REAL_UPLOAD","bingUploadTrials"],
 ["YANDEX_REAL_UPLOAD","yandexUploadTrials"],
 ["PINTEREST_REAL_UPLOAD","pinterestUploadTrials"],
 ["REAL_DOWNLOAD_READBACK","realDownloadedFileChecks"],
 ["IMGSCOPE_PAIRED_AB","imgScopePairedComparisons"]
];
function safeInt(n){return Number.isSafeInteger(n)&&n>=0?n:0;}
function evaluateEvidence(raw={}){
 const data=raw&&typeof raw==="object"?raw:{};
 const missing=[];
 for(const [name,key] of checks){
   const value=data[key];
   if(key.endsWith("Trials")||key==="realDownloadedFileChecks"||key==="imgScopePairedComparisons"){
     if(safeInt(value)<5)missing.push(name);
   }else if(value!==true)missing.push(name);
 }
 if(!SHA.test(String(data.sourceCommit||""))||
    String(data.sourceCommit)!==String(data.verifiedBuildCommit||""))
   missing.push("VERIFIED_BUILD_SHA");
 if(!["verified","unavailable-disclosed"].includes(data.imgScopeSourceAudit))
   missing.push("IMGSCOPE_SOURCE_STATUS_DISCLOSED");
 const ready=!missing.length;
 return {
  schema:"jingsou-release-gate-v1",
  decision:ready?"manual-release-review-required":"test-only-not-releasable",
  releaseApproved:false,
  reason:ready?"所有提交的证据字段满足最低数量要求；仍须人工核验真实性并最终批准发布":
    "缺失实机、对照、源码身份或回退证据，不可发布正式版",
  missing,requiredChecklist:checks.map(([name])=>name),
  sourceEvidence:"user-supplied-attestation-not-independently-verified",
  sourceComparisonClaim:data.imgScopeSourceAudit==="verified"?
    "claimed-reviewed-needs-independent-review":"no-source-code-comparison-claim"
 };
}
return {evaluateEvidence};
});
