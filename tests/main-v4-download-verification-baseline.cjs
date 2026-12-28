'use strict';
const fs=require('node:fs');
async function exercise(src){
 const rows=[],eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error(JSON.stringify([a,b]))};
 const module={exports:{}};new Function("module","globalThis",src)(module,{});const Q=module.exports;
 const original={id:11,taskId:"T",resultId:"R",status:"completed",bytesReceived:512,totalBytes:512,fileExists:true,diskCheckedAt:10,taskCreatedAt:100,reportedMime:"image/png",verifiedOriginalWidth:2000,verifiedOriginalHeight:1000,previewWidth:400,previewHeight:200,quality:"verified-original",verifiedOriginalSha256:"a".repeat(64),photoEvidenceId:"photo-a"};
 const file={format:"PNG",width:2000,height:1000,size:512,sha256:"a".repeat(64)};
 const match=Q.checkFile(file,{...original,expectedWidth:2000,expectedHeight:1000});
 const mismatch=Q.checkFile({...file,sha256:"b".repeat(64)},{...original,expectedWidth:2000,expectedHeight:1000});
 const plain={...original,quality:"preview-only",verifiedOriginalSha256:"",photoEvidenceId:"",verifiedOriginalWidth:0,verifiedOriginalHeight:0};
 const plainProof=Q.checkFile(file,plain);
 const legacy={...original};delete legacy.taskCreatedAt;const legacyProof=Q.checkFile(file,legacy);
 for(const [name,record,proof,expected] of [
  ["stable",original,match,"match"],["legacy-generation-absent",legacy,legacyProof,"match"],["timestamp-only",{...original,updatedAt:9},match,"match"],["stable-mismatch",original,mismatch,"mismatch"],
  ["plain",plain,plainProof,"plain"],["byte-count",{...original,bytesReceived:513,totalBytes:513},match,"stale"],["disk-file-removed",{...original,fileExists:false},match,"historical"],["disk-existence-unknown",{...original,fileExists:undefined},match,"historical"],["malformed-generation",{...original,taskCreatedAt:"100x"},match,"stale"],["legacy-generation-zero",{...original,taskCreatedAt:0},match,"stale"],["gallery-generation-changed",{...original,taskCreatedAt:101},match,"stale"],["total-bytes",{...original,totalBytes:999},match,"stale"],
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
   else if(expected==="historical"){const disk=record.fileExists===false?"missing":"unknown";eq(v.status,"verified-pass");eq(v.currentDiskStatus,disk);eq(group.verified,false);eq(Q.rows([group])[0].verificationStatus,"verified-pass");eq(Q.rows([group])[0].currentDiskStatus,disk);}
   else eq(v,proof);
   eq(JSON.stringify(proof),saved);rows.push({name,pass:true});
  }catch(e){rows.push({name,pass:false,error:String(e.message||e)})}
 }
 return rows;
}
exercise(fs.readFileSync('quality-core.js','utf8')).then(rows=>{for(const r of rows)console.log(r.pass?'PASS':'FAIL',r.name,r.error||'');console.log('TOTAL',rows.filter(r=>r.pass).length+'/'+rows.length,'PASS');if(rows.some(r=>!r.pass))process.exitCode=1;},e=>{console.error(e);process.exitCode=1;});

function exerciseIdentity(src){
 const module={exports:{}};new Function("module","globalThis",src)(module,{});const Q=module.exports;
 const a={id:1,taskId:'task',resultId:'x'.repeat(140),identityHash:'a'.repeat(64),status:'completed',updatedAt:1},b={...a,id:2,identityHash:'b'.repeat(64),status:'interrupted',updatedAt:2};
 const cases=[
 ['distinct hashes, same displayed IDs',[a,b],2],
 ['same hash, different attempt IDs',[a,{...a,id:2}],1],
 ['same hash, case difference',[a,{...a,id:2,identityHash:a.identityHash.toUpperCase()}],1],
 ['same hash, changed display fields',[a,{...a,id:2,resultId:'changed'}],1],
 ['same hash, different generation',[a,{...a,id:2,taskCreatedAt:2}],2],
 ['numeric-string generation normalizes',[{...a,taskCreatedAt:'1'},{...a,id:2,taskCreatedAt:1}],1],
 ['malformed generation is isolated',[{...a,taskCreatedAt:'1x'},{...a,id:2,taskCreatedAt:1}],2],
 ['legacy retries remain grouped',[{...a,identityHash:undefined},{...a,id:2,identityHash:undefined}],1],
 ['hashed and legacy remain separate',[a,{...a,id:2,identityHash:undefined}],2],
 ['invalid hashes cannot merge distinct attempts',[{...a,identityHash:'broken'},{...a,id:2,identityHash:'broken'}],2],
 ['canonical decimal IDs accepted',[{...a,id:'1'}],1],
 ['invalid ID records excluded',[null,'',false,true,[],[1],' 1','01','1e2',1.5,-1,Number.MAX_SAFE_INTEGER+1].map((id,i)=>({...a,id,resultId:'invalid-'+i})),0],
 ['distinct original success and failed retry never conflated',[a,b],2]
 ];
 return cases.map(([name,records,count])=>{const groups=Q.summarize(records);let pass=groups.length===count;if(name.startsWith('distinct original'))pass=pass&&groups.some(g=>g.completed)&&groups.some(g=>g.failed);return {name,pass}});
}
const identityRows=exerciseIdentity(fs.readFileSync('quality-core.js','utf8'));
const qualityModule={exports:{}};new Function("module","globalThis",fs.readFileSync('quality-core.js','utf8'))(qualityModule,{});
const malformed=qualityModule.exports.summarize({1:{id:1,taskId:"t",resultId:"r",taskCreatedAt:"1x",status:"completed",updatedAt:1}})[0];
identityRows.push({name:"malformed generation is exposed as unknown",pass:malformed?.attempts?.[0]?.taskCreatedAt===null});
const provenance=qualityModule.exports.summarize({1:{id:1,taskId:"t",resultId:"result-a",identityHash:"a".repeat(64),taskCreatedAt:1,status:"completed",updatedAt:1},2:{id:2,taskId:"t",resultId:"result-b",identityHash:"a".repeat(64),taskCreatedAt:1,status:"completed",updatedAt:2}})[0];
const provenanceRows=qualityModule.exports.rows([provenance]);
identityRows.push({name:"same-byte group preserves every result identity",pass:provenance.resultIds?.length===2&&provenance.attempts[1].resultId==="result-b"&&provenanceRows[1].resultId==="result-b"&&provenanceRows[1].resultIds==="result-a|result-b"});
for(const r of identityRows)console.log(r.pass?'PASS':'FAIL',r.name);if(identityRows.some(r=>!r.pass))process.exitCode=1;
