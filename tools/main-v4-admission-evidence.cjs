'use strict';
// Structural admission only. Hashes authenticate the recorded bytes, not the truth
// or independence of observations. A human must review the real host and license evidence.
const IDS=Array.from({length:12},(_,i)=>'I'+String(i+1).padStart(2,'0'));
const KINDS=new Set(['source-review','host-review','independent-review','rollback-review','license-review','archive-review']);
const REQUIRED={I02:['rollback-review'],I06:['host-review'],I10:['host-review'],I11:['independent-review'],I12:['host-review','independent-review','rollback-review','license-review','archive-review']};
function checkAdmission(ledger,verify){
 const rows=ledger?.rows;
 if(!Array.isArray(rows)||rows.length!==IDS.length||new Set(rows.map(r=>r?.id)).size!==IDS.length||IDS.some(id=>!rows.some(r=>r?.id===id)))return {structuralPass:false,blocked:['INVALID_GROUP_IDENTITIES']};
 const blocked=[];
 const paths=new Set(),digests=new Set();
 for(const row of rows){
  const fail=reason=>blocked.push(row.id+':'+reason);
  if(row.status!=='PASS'){fail('STATUS_NOT_PASS');continue;}
  const entries=row.review_evidence;
  if(!Array.isArray(entries)||!entries.length){fail('MISSING_REVIEW_EVIDENCE');continue;}
  const kinds=new Set();
  for(const e of entries){
   if(!e||typeof e!=='object'||Array.isArray(e)||Object.keys(e).sort().join(',')!=='kind,path,sha256'||!KINDS.has(e.kind)||typeof e.path!=='string'||!/^docs\/evidence\/[A-Za-z0-9_.\/-]+$/.test(e.path)||e.path.split('/').some(x=>!x||x==='.'||x==='..')||typeof e.sha256!=='string'||!(/^[a-f0-9]{64}$/).test(e.sha256)){fail('INVALID_EVIDENCE_REFERENCE');continue;}
   if(paths.has(e.path)||digests.has(e.sha256)){fail('DUPLICATE_REVIEW_EVIDENCE');continue;}
   paths.add(e.path);digests.add(e.sha256);
   try{if(verify(e.path,e.sha256)!==true){fail('EVIDENCE_FILE_UNVERIFIED');continue;}}
   catch{fail('EVIDENCE_FILE_UNVERIFIED');continue;}
   kinds.add(e.kind);
  }
  for(const kind of REQUIRED[row.id]||['source-review'])if(!kinds.has(kind))fail('MISSING_'+kind.toUpperCase().replaceAll('-','_'));
 }
 return {structuralPass:blocked.length===0,blocked};
}
function fileVerifier(root,fs,path,crypto){
 const base=path.resolve(root),evidenceRoot=fs.realpathSync(path.join(base,'docs','evidence'));
 const expected=path.join(base,'docs','evidence');
 if(evidenceRoot!==expected)throw Error('EVIDENCE_ROOT_REDIRECTED');
 return (relative,digest)=>{
  const resolved=path.resolve(base,relative),real=fs.realpathSync(resolved);
  if(real!==resolved||!real.startsWith(evidenceRoot+path.sep)||!fs.statSync(real).isFile())return false;
  const bytes=fs.readFileSync(real);
  return bytes.length>0&&crypto.createHash('sha256').update(bytes).digest('hex')===digest;
 };
}
// Source paths must be resolvable even for OPEN/PARTIAL groups; a status
// blocker must not conceal an independently broken source-evidence link.
function checkSourcePaths(ledger,verifyPath){
 const blocked=[];
 if(!Array.isArray(ledger?.rows))return {structuralPass:false,blocked:['INVALID_SOURCE_LEDGER']};
 for(const row of ledger.rows){
  const fail=reason=>blocked.push(String(row?.id||'UNKNOWN')+':'+reason);
  if(!Array.isArray(row?.paths)||!row.paths.length){fail('MISSING_SOURCE_PATHS');continue;}
  const seen=new Set();
  for(const p of row.paths){
   if(typeof p!=='string'||!/^[A-Za-z0-9_.\/-]+$/.test(p)||p.split('/').some(s=>!s||s==='.'||s==='..')){fail('INVALID_SOURCE_PATH');continue;}
   if(seen.has(p)){fail('DUPLICATE_SOURCE_PATH:'+p);continue;}
   seen.add(p);
   try{if(verifyPath(p)!==true)fail('SOURCE_PATH_UNVERIFIED:'+p);}
   catch{fail('SOURCE_PATH_UNVERIFIED:'+p);}
  }
 }
 return {structuralPass:blocked.length===0,blocked};
}
function sourcePathVerifier(root,fs,path){
 const base=fs.realpathSync(root);
 return relative=>{
  const resolved=path.resolve(base,relative);
  if(!resolved.startsWith(base+path.sep))return false;
  const actual=fs.realpathSync(resolved);
  return actual===resolved&&fs.statSync(actual).isFile();
 };
}
module.exports={checkAdmission,fileVerifier,checkSourcePaths,sourcePathVerifier};
if(require.main===module){
 const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),root=process.cwd();
 try{
  const ledger=JSON.parse(fs.readFileSync(path.join(root,'docs/source-audit/V4-FUNCTION-INHERITANCE-GATE.json'),'utf8'));
  // Lazy file verification: an absent evidence directory cannot mask pending groups.
  let verify;
  const sources=checkSourcePaths(ledger,sourcePathVerifier(root,fs,path));
  const result=checkAdmission(ledger,(p,h)=>{verify??=fileVerifier(root,fs,path,crypto);return verify(p,h);});
  if(!sources.structuralPass){console.error('Source evidence reference integrity BLOCKED: '+sources.blocked.join(', '));process.exitCode=1;}
  else{
   console.log('Source evidence references structurally verified.');
   if(!result.structuralPass)console.log('I01-I12 functional inheritance remains separately recorded; it is not a CI/package prerequisite. Current status: '+result.blocked.join(', '));
   else console.log('Recorded I01-I12 evidence references and digests structurally verified; human review is not established by hashes.');
  }
 }catch(e){console.error('Functional admission BLOCKED: '+e.message);process.exitCode=1;}
}
