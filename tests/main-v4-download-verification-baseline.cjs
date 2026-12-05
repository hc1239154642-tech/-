'use strict';
const fs=require('node:fs');
async function exercise(src){
 const rows=[],eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error(JSON.stringify([a,b]))};
 const module={exports:{}};new Function("module","globalThis",src)(module,{});const Q=module.exports;
 const original={id:11,taskId:"T",resultId:"R",status:"completed",bytesReceived:512,totalBytes:512,reportedMime:"image/png",verifiedOriginalWidth:2000,verifiedOriginalHeight:1000,previewWidth:400,previewHeight:200,quality:"verified-original",verifiedOriginalSha256:"a".repeat(64),photoEvidenceId:"photo-a"};
 const file={format:"PNG",width:2000,height:1000,size:512,sha256:"a".repeat(64)};
 const match=Q.checkFile(file,{...original,expectedWidth:2000,expectedHeight:1000});
 const mismatch=Q.checkFile({...file,sha256:"b".repeat(64)},{...original,expectedWidth:2000,expectedHeight:1000});
 const plain={...original,quality:"preview-only",verifiedOriginalSha256:"",photoEvidenceId:"",verifiedOriginalWidth:0,verifiedOriginalHeight:0};
 const plainProof=Q.checkFile(file,plain);
 for(const [name,record,proof,expected] of [
  ["stable",original,match,"match"],["timestamp-only",{...original,updatedAt:9},match,"match"],["stable-mismatch",original,mismatch,"mismatch"],
  ["plain",plain,plainProof,"plain"],["byte-count",{...original,bytesReceived:513,totalBytes:513},match,"stale"],["total-bytes",{...original,totalBytes:999},match,"stale"],
  ["mime",{...original,reportedMime:"image/jpeg"},match,"stale"],["width",{...original,verifiedOriginalWidth:3000},match,"stale"],["height",{...original,verifiedOriginalHeight:2000},match,"stale"],
  ["hash",{...original,verifiedOriginalSha256:"b".repeat(64)},match,"stale"],["evidence-id",{...original,photoEvidenceId:"photo-b"},match,"stale"],
  ["missing-hash",{...original,verifiedOriginalSha256:""},match,"stale"],["missing-evidence",{...original,photoEvidenceId:""},match,"stale"],
  ["active",{...original,status:"downloading"},match,"stale"],["mismatch-becomes-match",{...original,verifiedOriginalSha256:"b".repeat(64)},mismatch,"stale"],
  ["wrong-download-id",original,{...match,downloadId:12},"stale"],["missing-local-proof",original,{...match,sha256:""},"stale"],
  ["preview-now-original",original,plainProof,"stale"],["legacy-pass",original,{status:"verified-pass",reason:"LEGACY_PIXELS_ONLY"},"legacy"],
  ["missing-check",original,null,"none"]
 ]){
  try{
   const saved=JSON.stringify(proof),group=Q.summarize({11:record},{11:proof})[0],v=group.latest.verification;
   eq(group.verified,["match","plain"].includes(expected));eq(group.originalHashMatched,expected==="match");eq(group.originalHashMismatch,expected==="mismatch");
   if(expected==="stale"){eq(v.status,"verification-inconclusive");eq(v.reason,"DOWNLOAD_VERIFICATION_BASELINE_CHANGED");eq(v.originalAuthenticity,"not-established");eq(Q.rows([group])[0].verificationStatus,"verification-inconclusive");}
   else eq(v,proof);
   eq(JSON.stringify(proof),saved);rows.push({name,pass:true});
  }catch(e){rows.push({name,pass:false,error:String(e.message||e)})}
 }
 return rows;
}
exercise(fs.readFileSync('quality-core.js','utf8')).then(rows=>{for(const r of rows)console.log(r.pass?'PASS':'FAIL',r.name,r.error||'');console.log('TOTAL',rows.filter(r=>r.pass).length+'/'+rows.length,'PASS');if(rows.some(r=>!r.pass))process.exitCode=1;},e=>{console.error(e);process.exitCode=1;});
