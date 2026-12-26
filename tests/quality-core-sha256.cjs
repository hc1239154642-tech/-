'use strict';
const A=require('node:assert/strict');
const Q=require('../quality-core');
const {webcrypto,createHash}=require('node:crypto');
(async()=>{
 const bytes=Buffer.from([1,2,3,4,5]);
 const sha=await Q.sha256Bytes(bytes,webcrypto);
 A.equal(sha,createHash('sha256').update(bytes).digest('hex'));
 const record={id:11,taskId:'quality-test-task',resultId:'quality-test-result',status:'completed',bytesReceived:5,totalBytes:5,fileExists:true,diskCheckedAt:1,taskCreatedAt:1700000000000,reportedMime:'image/png',
  expectedWidth:2400,expectedHeight:1800,previewWidth:400,previewHeight:300,
  quality:'verified-original',verifiedOriginalByteLength:5,verifiedOriginalSha256:sha,photoEvidenceId:'photo-evidence-001'};
 const diskAttempt={id:11,status:'completed',bytesReceived:5,totalBytes:5};
 const diskItem={id:11,state:'complete',exists:true,filename:'C:\\Users\\test\\image.png',bytesReceived:5,totalBytes:5};
 A.equal(Q.browserFileProof(diskItem,{name:'image.png',size:5},diskAttempt).matched,true);
 A.equal(Q.browserFileProof(diskItem,{name:'wrong.png',size:5},diskAttempt).reason,'BROWSER_FILENAME_MISMATCH');
 A.equal(Q.browserFileProof({...diskItem,exists:false},{name:'image.png',size:5},diskAttempt).reason,'DISK_FILE_MISSING');
 A.equal(Q.browserFileProof(diskItem,{name:'image.png',size:4},diskAttempt).reason,'BROWSER_FILE_BYTES_MISMATCH');
 A.equal(Q.browserFileProof({...diskItem,totalBytes:6},{name:'image.png',size:5},diskAttempt).reason,'BROWSER_TOTAL_BYTES_MISMATCH');
 const base={format:'PNG',width:2400,height:1800,size:5};
 const match=Q.checkFile({...base,sha256:sha},record);
 A.equal(match.status,'verified-pass');A.equal(match.reason,'PIXELS_TRANSFER_BYTES_AND_ORIGINAL_SHA256_MATCH');
 A.equal(match.originalAuthenticity,'sha256-match');A.equal(match.contentHashStatus,'matched');
 const sealedMatch={...match,verificationReceipt:Q.verificationReceipt(match)};
 A.equal(sealedMatch.verificationReceipt,Q.verificationReceipt(sealedMatch));
 for(const [field,value] of [['width',2401],['height',1801],['format','png']]){
  const tampered=Q.summarize({'11':record},{'11':{...sealedMatch,[field]:value}});
  A.equal(tampered[0].attempts[0].verification.status,'verification-inconclusive',field+' drift must invalidate the historical verification receipt');
  A.equal(tampered[0].attempts[0].verification.reason,'DOWNLOAD_VERIFICATION_BASELINE_CHANGED');
 }
 const byteLengthMismatch=Q.checkFile({...base,size:4,sha256:sha},{...record,bytesReceived:4,totalBytes:4});
 A.equal(byteLengthMismatch.status,'verification-inconclusive');A.equal(byteLengthMismatch.reason,'ORIGINAL_BYTE_LENGTH_MISMATCH');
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
 const mismatchGroups=Q.summarize({'11':record},{'11':mismatch});
 A.equal(mismatchGroups[0].verified,false);A.equal(mismatchGroups[0].originalHashMismatch,true);
 const missingDiskGroups=Q.summarize({'11':{...record,fileExists:false}},{'11':match});
 A.equal(missingDiskGroups[0].verified,false,'a missing current file cannot count as currently verified');
 A.equal(missingDiskGroups[0].originalHashMatched,false,'a historical SHA match cannot imply a file remains on disk');
 A.equal(missingDiskGroups[0].attempts[0].verification.status,'verified-pass','historical byte receipt must remain intact');
 A.equal(missingDiskGroups[0].attempts[0].verification.currentDiskStatus,'missing');
 const unknownDiskGroups=Q.summarize({'11':{...record,fileExists:null}},{'11':match});
 A.equal(unknownDiskGroups[0].verified,false,'unknown current disk state is not current verification');
 A.equal(unknownDiskGroups[0].attempts[0].verification.status,'verified-pass','unknown disk state must not erase historical verification');
 A.equal(unknownDiskGroups[0].attempts[0].verification.currentDiskStatus,'unknown');
 A.equal(Q.rows(missingDiskGroups)[0].currentDiskStatus,'missing');
 A.equal(Q.rows(unknownDiskGroups)[0].currentDiskStatus,'unknown');
 const sharedHash='c'.repeat(64);
 const sameGenerationA={...record,id:21,taskCreatedAt:1700000000100,identityHash:sharedHash,updatedAt:1};
 const sameGenerationB={...record,id:22,taskCreatedAt:1700000000100,identityHash:sharedHash,updatedAt:2};
 const sameGenerationString={...record,id:24,taskCreatedAt:'1700000000100',identityHash:sharedHash,updatedAt:2.5};
 const nextGeneration={...record,id:23,taskCreatedAt:1700000000200,identityHash:sharedHash,updatedAt:3};
 const generationGroups=Q.summarize({'21':sameGenerationA,'22':sameGenerationB,'23':nextGeneration,'24':sameGenerationString});
 A.equal(generationGroups.length,2,'reused task ID/result ID across generations must produce separate quality groups');
 A.equal(generationGroups.find(g=>g.attempts.length===3)?.attempts.length,3,'numeric and numeric-string values for one generation must remain grouped');
 A.equal(generationGroups.find(g=>g.attempts.length===1)?.attempts[0].taskCreatedAt,1700000000200);
 const crossResultGroup=Q.summarize({
  '28':{...record,id:28,resultId:'result-A',taskCreatedAt:1700000000100,identityHash:sharedHash,updatedAt:4},
  '29':{...record,id:29,resultId:'result-B',taskCreatedAt:1700000000100,identityHash:sharedHash,updatedAt:5}
 })[0];
 A.deepEqual(crossResultGroup.resultIds,['result-A','result-B'],'same-byte grouping must retain every result identity');
 A.equal(crossResultGroup.attempts[1].resultId,'result-B');
 A.equal(Q.rows([crossResultGroup])[1].resultId,'result-B');
 A.equal(Q.rows([crossResultGroup])[1].resultIds,'result-A|result-B');

 const noncanonicalGenerationGroups=Q.summarize({'27':{...record,id:27,taskCreatedAt:' 1700000000100',identityHash:sharedHash,updatedAt:4}});
 A.equal(noncanonicalGenerationGroups.length,1);
 A.equal(noncanonicalGenerationGroups[0].attempts[0].taskCreatedAt,null,'whitespace generation is exposed as unknown and isolated');
 const hashCollisionGroups=Q.summarize({
  '25':{...record,id:25,taskId:'other-task',resultId:'other-result',taskCreatedAt:1700000000100,identityHash:sharedHash,updatedAt:1},
  '26':{...record,id:26,taskId:'quality-test-task',resultId:'quality-test-result',taskCreatedAt:1700000000100,identityHash:sharedHash,updatedAt:2}
 });
 A.equal(hashCollisionGroups.length,2,'a reused/corrupt digest cannot merge different bounded task/result identities');
 const legacyGenerationGroups=Q.summarize({
  '31':{...record,id:31,taskCreatedAt:1700000000100,updatedAt:1},
  '32':{...record,id:32,taskCreatedAt:1700000000200,updatedAt:2}
 });
 A.equal(legacyGenerationGroups.length,2,'legacy unhashed rows must also remain generation isolated');
 const legacyMissingA={...record,id:60,identityHash:sharedHash,updatedAt:1};
 const legacyMissingB={...record,id:61,identityHash:sharedHash,updatedAt:2};
 delete legacyMissingA.taskCreatedAt;delete legacyMissingB.taskCreatedAt;
 const malformedValues=[null,undefined,'',' ',false,true,0,-1,1.5,NaN,Infinity,-Infinity,Number.MAX_SAFE_INTEGER+1,'not-a-time'];
 const malformedRows=Object.fromEntries(malformedValues.map((value,index)=>[String(70+index),{
  ...record,id:70+index,taskCreatedAt:value,identityHash:sharedHash,updatedAt:index+1
 }]));
 const malformedGenerationGroups=Q.summarize({
  '60':legacyMissingA,'61':legacyMissingB,...malformedRows
 });
 A.equal(malformedGenerationGroups.length,malformedValues.length+1,
  'explicit malformed generations must be isolated per attempt and never merge into legacy generation zero');
 A.equal(malformedGenerationGroups.find(g=>g.attempts.length===2)?.attempts.length,2,
  'records with genuinely absent legacy generations remain grouped for compatibility');

 require('../download-ledger');
 const ledger=globalThis.JingSouDownloadLedger;
 const sealedWithDownloadId={...match,downloadId:11},receiptWithDownloadId=Q.verificationReceipt(sealedWithDownloadId);
 A.equal(ledger.clean({...sealedWithDownloadId,verificationReceipt:receiptWithDownloadId},true).verificationReceipt,receiptWithDownloadId,
  'download ledger must retain the canonical verification receipt without truncation');
 const legacyReceipt=Q.verificationReceipt(match);
 A.equal(ledger.clean({...match,downloadId:11,verificationReceipt:legacyReceipt},true).verificationReceipt,receiptWithDownloadId,
  'a valid pre-downloadId receipt is upgraded to the exact canonical download identity');
 A.throws(()=>ledger.clean({...sealedWithDownloadId,verificationReceipt:'{}'},true),/INVALID_VERIFICATION_RECEIPT/,
  'a tampered verification receipt is rejected instead of silently resealed');
 A.equal(ledger.clean({...record,verifiedOriginalSha256:sha,photoEvidenceId:'photo-evidence-001'}).verifiedOriginalSha256,sha);
 A.equal(ledger.clean(record).verifiedOriginalByteLength,5);
 A.equal(ledger.clean({...match,downloadId:11},true).expectedOriginalBytes,5);
 A.throws(()=>ledger.clean({...record,verifiedOriginalSha256:'bad-hash'}),/INVALID_SHA256/);
 A.equal(ledger.clean({...match,downloadId:11},true).sha256,sha);
 A.throws(()=>ledger.clean({...match,downloadId:11,sha256:'bad-hash'},true),/INVALID_SHA256/);
 const row=Q.rows(groups)[0];
 A.equal(row.sourceSha256,sha);A.equal(row.actualSha256,sha);A.equal(row.expectedSha256,sha);A.equal(row.expectedOriginalBytes,5);
 A.equal(row.contentHashStatus,'matched');A.equal(row.photoEvidenceId,'photo-evidence-001');
 A.ok(Q.json(groups).includes(sha));A.ok(Q.csv(groups).includes(sha));
 console.log('PASS SHA-256 helper hashes exact local bytes');
 console.log('PASS original download is accepted only when local SHA-256 matches its verified source evidence');
 console.log('PASS missing baseline, missing local hash and hash mismatch fail closed');
 console.log('PASS preview-only file never claims source authenticity');
 console.log('PASS quality JSON/CSV preserve source and local SHA-256 evidence');
 console.log('PASS reused task IDs remain isolated by task generation');
 console.log('TOTAL 6 PASS');
})().catch(error=>{console.error(error);process.exitCode=1;});
