'use strict';
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
globalThis.JingSouIdentity=require('../resource/identity.js');
const Q=require('../gallery-quality.js');
(async()=>{
 const image={resultId:'result-1',engineId:'example',url:'https://preview.example.test/thumb.jpg',
   originalCandidateUrl:'https://cdn.example.test/original.png'};
 const dimsOnly=await Q.verifyCandidates(image,async()=>({width:2400,height:1800}));
 assert.equal(dimsOnly.status,'unverified','dimensions without image bytes cannot certify original');
 assert.equal(dimsOnly.failureCategories.BYTE_EVIDENCE_MISSING,1);
 assert.deepEqual(Q.verificationPatch(image,{status:'verified-large',url:image.originalCandidateUrl,width:2400,height:1800}),{},
   'legacy dimension-only result cannot write verified state');
 const bytes=Buffer.from('fixture image bytes');
 const sha256=crypto.createHash('sha256').update(bytes).digest('hex');
 const checked=await Q.verifyCandidates(image,async url=>({width:2400,height:1800,byteEvidence:{byteLength:bytes.length,mimeType:'image/png',method:'fetched-bytes-sha256-v1',sha256,finalUrl:url}}));
 assert.equal(checked.status,'verified-large');
 assert.equal(checked.byteEvidence.byteLength,bytes.length);
 const context={taskId:'test-task',createdAt:100};
 const patch=Q.verificationPatch(image,checked,context);
 assert.equal(patch.originalVerified,true);
 assert.equal(patch.originalByteEvidence.sha256,sha256);
 assert.equal(patch.assetId,'asset:sha256:'+sha256);
 assert.equal(patch.originalByteEvidence.finalUrl,image.originalCandidateUrl);
 assert.equal(patch.evidenceId,patch.photoEvidenceId);
 assert.equal(patch.verificationId,"verification:"+patch.evidenceId);
 assert.match(patch.verificationId,/^verification:/);
 const receipt=Q.photoEvidenceRecord(image,checked,context);
 assert.equal(receipt.evidenceId,patch.evidenceId);assert.equal(receipt.sha256,sha256);assert.equal(receipt.method,"fetched-bytes-sha256-v1");
 assert.equal(Q.verifiedOriginalMatches({...image,...patch}),true);
 const retained=Q.retainAudit({...image},{...image,...patch},context);
 assert.equal(retained.verificationId,patch.verificationId);
 assert.equal(retained.photoEvidenceId,receipt.evidenceId,'refresh retains canonical evidence identity');
 assert.deepEqual(retained.originalByteEvidence,patch.originalByteEvidence);
 assert.equal(Q.verifiedOriginalMatches({...image,...patch,originalByteEvidence:{...patch.originalByteEvidence,sha256:'0'.repeat(64)}}),false);
 assert.deepEqual(Q.verificationPatch(image,{...checked,assetId:'asset:sha256:'+'0'.repeat(64)}),{},
   'mismatched asset digest cannot be committed');
 const noResolved=await Q.verifyCandidates(image,async url=>({width:2400,height:1800,byteEvidence:{byteLength:bytes.length,mimeType:'image/png',method:'fetched-bytes-sha256-v1',sha256}}));
 assert.equal(noResolved.status,'unverified','missing final response URL cannot be certified');
 console.log('M148 P0-02 gallery byte evidence: 11 assertions PASS');
})().catch(error=>{console.error(error);process.exitCode=1;});
