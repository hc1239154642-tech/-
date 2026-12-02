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
 assert.equal(dimsOnly.failureCategories.BYTE_EVIDENCE_MISSING_OR_INVALID,1);
 assert.deepEqual(Q.verificationPatch(image,{status:'verified-large',url:image.originalCandidateUrl,width:2400,height:1800}),{},
   'legacy dimension-only result cannot write verified state');
 const bytes=Buffer.from('fixture image bytes');
 const sha256=crypto.createHash('sha256').update(bytes).digest('hex');
 const checked=await Q.verifyCandidates(image,async url=>({width:2400,height:1800,byteLength:bytes.length,
   format:'PNG',sha256,assetId:'asset:sha256:'+sha256,resolvedUrl:url}));
 assert.equal(checked.status,'verified-large');
 assert.equal(checked.byteLength,bytes.length);
 const patch=Q.verificationPatch(image,checked);
 assert.equal(patch.originalVerified,true);
 assert.equal(patch.originalSha256,sha256);
 assert.equal(patch.assetId,'asset:sha256:'+sha256);
 assert.equal(patch.originalResolvedUrl,image.originalCandidateUrl);
 assert.match(patch.evidenceId,/^evidence:/);
 assert.match(patch.verificationId,/^verification:/);
 assert.equal(patch.verificationHistory.length,1);
 assert.equal(patch.verificationHistory[0].sha256,sha256);
 assert.equal(patch.verificationHistory[0].method,'fetch+magic-bytes+decode+sha256');
 assert.equal(Q.verifiedOriginalMatches({...image,...patch}),true);
 const retained=Q.retainAudit({...image},{...image,...patch});
 assert.equal(retained.verificationId,patch.verificationId);
 assert.equal(retained.verificationHistory.length,1,'refresh retains the original evidence record without duplicating it');
 assert.equal(Q.verifiedOriginalMatches({...image,...patch,originalSha256:'0'.repeat(64)}),false);
 assert.deepEqual(Q.verificationPatch(image,{...checked,assetId:'asset:sha256:'+'0'.repeat(64)}),{},
   'mismatched asset digest cannot be committed');
 const noResolved=await Q.verifyCandidates(image,async url=>({width:2400,height:1800,byteLength:bytes.length,
   format:'PNG',sha256,assetId:'asset:sha256:'+sha256}));
 assert.equal(noResolved.status,'unverified','missing final response URL cannot be certified');
 console.log('M148 P0-02 gallery byte evidence: 11 assertions PASS');
})().catch(error=>{console.error(error);process.exitCode=1;});
