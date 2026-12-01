'use strict';
const fs=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');

function parseCSV(text){
  const rows=[];let row=[],field='',quoted=false;
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(quoted){
      if(c==='"'&&text[i+1]==='"'){field+='"';i++;}
      else if(c==='"')quoted=false;
      else field+=c;
    }else if(c==='"')quoted=true;
    else if(c===','){row.push(field);field='';}
    else if(c==='\n'){row.push(field);rows.push(row);row=[];field='';}
    else if(c!=='\r')field+=c;
  }
  if(field.length||row.length){row.push(field);rows.push(row);}
  return rows;
}
function loadScripts(){
  const context={console};
  context.globalThis=context;
  vm.createContext(context);
  for(const file of ['engines.js','adapters/upload-rules.js','adapters/result-rules.js'])
    vm.runInContext(fs.readFileSync(file,'utf8'),context,{filename:file});
  return context;
}
const context=loadScripts();
const catalog=vm.runInContext('ENGINE_CATALOG',context);
const matrix=parseCSV(fs.readFileSync('docs/EF-G-104-engine-rule-matrix.csv','utf8'));
const header=matrix.shift();
const rows=matrix.map((values,index)=>{
  assert.equal(values.length,header.length,'matrix column mismatch at line '+(index+2));
  return Object.fromEntries(header.map((key,i)=>[key,values[i]]));
});
assert.equal(catalog.length,104,'production catalog must contain 104 engines');
assert.equal(rows.length,104,'evidence matrix must contain 104 rows');
const byId=new Map(catalog.map(row=>[row.id,row]));
assert.equal(byId.size,104,'production catalog IDs must be unique');
assert.equal(new Set(rows.map(row=>row.id)).size,104,'matrix IDs must be unique');
for(const row of rows)assert.ok(byId.has(row.id),'matrix ID missing from production catalog: '+row.id);
for(const engine of catalog)assert.ok(rows.some(row=>row.id===engine.id),'production engine missing from evidence matrix: '+engine.id);

const upload=context.JingSouUploadRules;
const resultRules=context.JingSouResultRules;
const resolveResult=context.JingSouResolveResultRule;
assert.ok(upload&&resultRules&&typeof resolveResult==='function','production adapter rules failed to load');
const FAMILY_ALIAS=/^(?:google-lens-(?:hk|jp|uk|de|fr|ca|au)|bing-visual-(?:us|uk|de|fr|jp|ca|au|hk)|pinterest-lens-(?:us|uk|de|fr|jp))$/;
const report=rows.map(evidence=>{
  const engine=byId.get(evidence.id);
  const canonical=upload.canonicalEngineId(engine.id);
  const directUpload=Object.prototype.hasOwnProperty.call(upload.engines,engine.id);
  const inheritedUpload=!directUpload&&Object.prototype.hasOwnProperty.call(upload.engines,canonical);
  const uploadRule=directUpload?upload.engines[engine.id]:inheritedUpload?upload.engines[canonical]:null;
  const resolvedResult=resolveResult(engine.id);
  const directResult=Object.prototype.hasOwnProperty.call(resultRules,engine.id);
  const familyResult=Boolean(resolvedResult)&&!directResult;
  let execution;
  if(engine.mode==='url')execution='URL_SUBMISSION';
  else if(engine.mode==='assist')execution='MANUAL_OR_ASSIST';
  else execution='UNKNOWN_MODE';
  return {
    id:engine.id,name:engine.name,category:engine.category,mode:engine.mode||'unknown',
    execution,
    uploadRule:directUpload?'DIRECT':inheritedUpload?'FAMILY_INHERITED':'NONE',
    uploadCanonical:uploadRule?canonical:null,
    uploadSelectors:uploadRule?.selectors||[],
    resultRule:directResult?'DIRECT':familyResult?'FAMILY_INHERITED':'NONE',
    resultParser:resolvedResult?.parser||null,
    resultSelector:resolvedResult?.itemSelector||null,
    resultContinuation:resolvedResult?.continuation||'UNSPECIFIED',
    resultContinuationEvidence:resolvedResult?.continuationEvidence||null,
    matrixLiveVerified:evidence.liveVerified==='true',
    matrixResult:evidence.result,
    matrixPagination:evidence.pagination,
    matrixEvidence:evidence.evidence
  };
});
const counts={};
for(const row of report){
  const key=row.execution+'|upload:'+row.uploadRule+'|result:'+row.resultRule;
  counts[key]=(counts[key]||0)+1;
}
const summary={
  schema:'jingsou-104-runtime-coverage-audit-v1',
  generatedAt:new Date().toISOString(),
  source:'current checked-out production catalog and runtime adapter files',
  scope:'static runtime wiring audit only; no provider page navigation, upload, submit, result collection or Windows host acceptance',
  total:report.length,
  liveVerified:report.filter(x=>x.matrixLiveVerified).length,
  uploadRule:{direct:report.filter(x=>x.uploadRule==='DIRECT').length,inherited:report.filter(x=>x.uploadRule==='FAMILY_INHERITED').length,none:report.filter(x=>x.uploadRule==='NONE').length},
  resultRule:{direct:report.filter(x=>x.resultRule==='DIRECT').length,inherited:report.filter(x=>x.resultRule==='FAMILY_INHERITED').length,none:report.filter(x=>x.resultRule==='NONE').length},
  paginationContract:{explicit:report.filter(x=>x.resultContinuation==='explicit-link-only').length,expandOnly:report.filter(x=>x.resultContinuation==='expand-only').length,unspecified:report.filter(x=>x.resultContinuation==='UNSPECIFIED').length},
  counts,records:report,
  acceptance:{siteAdaptationVerified:false,liveVerifiedChanged:false,windowsChromeAcceptance:false}
};
const out=process.env.JING_SOU_RUNTIME_AUDIT_OUT||'/tmp/jingsou-104-runtime-coverage.json';
fs.writeFileSync(out,JSON.stringify(summary,null,2)+'\n');
console.log(JSON.stringify({
  report:out,total:summary.total,liveVerified:summary.liveVerified,
  uploadRule:summary.uploadRule,resultRule:summary.resultRule,counts
},null,2));
console.log('NOTE: static runtime wiring coverage is not live site adaptation acceptance.');
