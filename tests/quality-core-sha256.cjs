'use strict';
const A=require('node:assert/strict');
const Q=require('../quality-core');
const {webcrypto,createHash}=require('node:crypto');
(async()=>{
 const bytes=Buffer.from([1,2,3,4,5]);
 const sha=await Q.sha256Bytes(bytes,webcrypto);
 A.equal(sha,createHash('sha256').update(bytes).digest('hex'));
 const record={id:11,status:'completed',bytesReceived:5,totalBytes:5,reportedMime:'image/png',
  expectedWidth:2400,expectedHeight:1800,previewWidth:400,previewHeight:300,
  quality:'verified-original',verifiedOriginalSha256:sha,photoEvidenceId:'photo-evidence-001'};
 const base={format:'PNG',width:2400,height:1800,size:5};
 const match=Q.checkFile({...base,sha256:sha},record);
 A.equal(match.status,'verified-pass');A.equal(match.reason,'PIXELS_TRANSFER_BYTES_AND_ORIGINAL_SHA256_MATCH');
 A.equal(match.originalAuthenticity,'sha256-match');A.equal(match.contentHashStatus,'matched');
 const mismatch=Q.checkFile({...base,sha256:'f'.repeat(64)},record);
 A.equal(mismatch.status,'verified-fail');A.equal(mismatch.reason,'ORIGINAL_SHA256_MISMATCH');
 const missingLocal=Q.checkFile(base,record);
 A.equal(missingLocal.status,'verification-inconclusive');A.equal(missingLocal.reason,'LOCAL_SHA256_MISSING');
 const missingBaseline=Q.checkFile({...base,sha256:sha},{...record,verifiedOriginalSha256:''});
 A.equal(missingBaseline.status,'verification-inconclusive');A.equal(missingBaseline.reason,'ORIGINAL_SHA256_BASELINE_MISSING');
 const preview=Q.checkFile({...base,sha256:sha},{...record,quality:'preview-only',verifiedOriginalSha256:'',photoEvidenceId:''});
 A.equal(preview.status,'verified-pass');A.equal(preview.originalAuthenticity,'not-established');
 const groups=Q.summarize({'11':record},{'11':match});
 A.equal(groups[0].verified,true);A.equal(groups[0].originalHashMatched,true);
 const row=Q.rows(groups)[0];
 A.equal(row.sourceSha256,sha);A.equal(row.actualSha256,sha);A.equal(row.expectedSha256,sha);
 A.equal(row.contentHashStatus,'matched');A.equal(row.photoEvidenceId,'photo-evidence-001');
 A.ok(Q.json(groups).includes(sha));A.ok(Q.csv(groups).includes(sha));
 console.log('PASS SHA-256 helper hashes exact local bytes');
 console.log('PASS original download is accepted only when local SHA-256 matches its verified source evidence');
 console.log('PASS missing baseline, missing local hash and hash mismatch fail closed');
 console.log('PASS preview-only file never claims source authenticity');
 console.log('PASS quality JSON/CSV preserve source and local SHA-256 evidence');
 console.log('TOTAL 5 PASS');
})().catch(error=>{console.error(error);process.exitCode=1;});
