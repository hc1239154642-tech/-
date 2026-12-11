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
  for(const file of ['engines.js','adapters/upload-rules.js','adapters/result-rules.js','search-continuation.js'])
    vm.runInContext(fs.readFileSync(file,'utf8'),context,{filename:file});
  return context;
}
const context=loadScripts();
const catalog=vm.runInContext('ENGINE_CATALOG',context);
const matrix=parseCSV(fs.readFileSync('docs/EF-G-105-engine-rule-matrix.csv','utf8'));
const header=matrix.shift();
const rows=matrix.map((values,index)=>{
  assert.equal(values.length,header.length,'matrix column mismatch at line '+(index+2));
  return Object.fromEntries(header.map((key,i)=>[key,values[i]]));
});
assert.equal(catalog.length,105,'production catalog must contain 105 engines');
assert.equal(rows.length,105,'evidence matrix must contain 105 rows');
const byId=new Map(catalog.map(row=>[row.id,row]));
assert.equal(byId.size,105,'production catalog IDs must be unique');
assert.equal(new Set(rows.map(row=>row.id)).size,105,'matrix IDs must be unique');
for(const row of rows)assert.ok(byId.has(row.id),'matrix ID missing from production catalog: '+row.id);
for(const engine of catalog)assert.ok(rows.some(row=>row.id===engine.id),'production engine missing from evidence matrix: '+engine.id);

const upload=context.JingSouUploadRules;
const resultRules=context.JingSouResultRules;
const resolveResult=context.JingSouResolveResultRule;
const continuation=context.JingSouSearchContinuation;
assert.ok(upload&&resultRules&&typeof resolveResult==='function'&&continuation&&typeof continuation.continuationPolicy==='function','production adapter rules failed to load');

// Keyword image routes must resolve to their actual provider parser rather
// than being reported as missing merely because they are separate catalog IDs.
for (const id of ["google-images","google-hk-images","google-jp-images","google-uk-images","google-de-images","google-fr-images","google-ca-images","google-au-images"]) {
  assert.equal(resolveResult(id)?.parser,"google-images","Google Images parser alias missing: "+id);
}
for (const id of ["yandex-images","yandex-ru-images","yandex-tr-images","yandex-kz-images","yandex-kz-reverse-images","yandex-by-images","yandex-uz-images","yandex-az-images","yandex-md-images","yandex-am-images"]) {
  assert.equal(resolveResult(id)?.parser,"yandex","Yandex Images parser alias missing: "+id);
}
assert.equal(resolveResult("yandex-ge-images"),null,"Yandex Georgia manual entry must not inherit an executable result parser");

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
  else if(engine.mode==='keyword')execution='KEYWORD_SUBMISSION';
  else execution='UNKNOWN_MODE';
  const effectiveContinuation=continuation.continuationPolicy(engine);
  return {
    id:engine.id,name:engine.name,category:engine.category,mode:engine.mode||'unknown',
    execution,
    uploadRule:directUpload?'DIRECT':inheritedUpload?'FAMILY_INHERITED':'NONE',
    uploadCanonical:uploadRule?canonical:null,
    uploadSelectors:uploadRule?.selectors||[],
    resultRule:directResult?'DIRECT':familyResult?'FAMILY_INHERITED':execution==='KEYWORD_SUBMISSION'?'GENERIC_FALLBACK':'NONE',
    resultParser:resolvedResult?.parser||(execution==='KEYWORD_SUBMISSION'?'legacy-generic':'')||null,
    resultSelector:resolvedResult?.itemSelector||null,
    resultContinuation:resolvedResult?.continuation||'UNSPECIFIED',
    paginationEvidenceStatus:resolvedResult?.continuation?'DECLARED_RULE':'SAFE_LEGACY_GUARD_ONLY',
    effectiveContinuation,
    resultContinuationEvidence:resolvedResult?.continuationEvidence||null,
    matrixLiveVerified:evidence.liveVerified==='true',
    matrixResult:evidence.result,
    matrixPagination:evidence.pagination,
    matrixEvidence:evidence.evidence
  };
});
const counts={};
for(const row of report){
  const key=row.execution+'|upload:'+row.uploadRule+'|result:'+row.resultRule+'|continuation:'+row.effectiveContinuation;
  counts[key]=(counts[key]||0)+1;
}
const summary={
  schema:'jingsou-105-runtime-coverage-audit-v1',
  generatedAt:new Date().toISOString(),
  source:'current checked-out production catalog and runtime adapter files',
  scope:'static runtime wiring audit only; no provider page navigation, upload, submit, result collection or Windows host acceptance',
  total:report.length,
  liveVerified:report.filter(x=>x.matrixLiveVerified).length,
  uploadRule:{direct:report.filter(x=>x.uploadRule==='DIRECT').length,inherited:report.filter(x=>x.uploadRule==='FAMILY_INHERITED').length,none:report.filter(x=>x.uploadRule==='NONE').length,
    reverseApplicable:{direct:report.filter(x=>x.category==='reverse'&&x.uploadRule==='DIRECT').length,inherited:report.filter(x=>x.category==='reverse'&&x.uploadRule==='FAMILY_INHERITED').length,none:report.filter(x=>x.category==='reverse'&&x.uploadRule==='NONE').length},
    nonReverseNotApplicable:report.filter(x=>x.category!=='reverse').length},
  resultRule:{direct:report.filter(x=>x.resultRule==='DIRECT').length,inherited:report.filter(x=>x.resultRule==='FAMILY_INHERITED').length,genericFallback:report.filter(x=>x.resultRule==='GENERIC_FALLBACK').length,none:report.filter(x=>x.resultRule==='NONE').length},
  executionMode:{url:report.filter(x=>x.execution==='URL_SUBMISSION').length,assist:report.filter(x=>x.execution==='MANUAL_OR_ASSIST').length,keyword:report.filter(x=>x.execution==='KEYWORD_SUBMISSION').length,unknown:report.filter(x=>x.execution==='UNKNOWN_MODE').length},
  paginationContract:{explicit:report.filter(x=>x.effectiveContinuation==='explicit-link-only').length,expandOnly:report.filter(x=>x.effectiveContinuation==='expand-only').length,scrollOnly:report.filter(x=>x.effectiveContinuation==='scroll-only').length,expandThenScroll:report.filter(x=>x.effectiveContinuation==='expand-then-scroll').length,legacyGuarded:report.filter(x=>x.effectiveContinuation==='legacy-guarded').length,unspecified:report.filter(x=>!x.effectiveContinuation||x.effectiveContinuation==='UNSPECIFIED').length},
  counts,records:report,
  gaps:{
    reverseUploadRuleMissing:report.filter(x=>x.category==='reverse'&&x.mode==='url'&&x.uploadRule==='NONE').map(x=>({id:x.id,name:x.name,mode:x.mode})),
    reverseAssistWithoutUploadRule:report.filter(x=>x.category==='reverse'&&x.mode==='assist'&&x.uploadRule==='NONE').map(x=>({id:x.id,name:x.name,mode:x.mode})),
    executableResultRuleMissing:report.filter(x=>x.execution==='URL_SUBMISSION'&&x.resultRule==='NONE').map(x=>({id:x.id,name:x.name,execution:x.execution})),
    genericResultFallbackOnly:report.filter(x=>x.resultRule==='GENERIC_FALLBACK').map(x=>({id:x.id,name:x.name,execution:x.execution})),
    paginationEvidenceMissing:report.filter(x=>x.resultContinuation==='UNSPECIFIED').map(x=>x.id),
    paginationRuleEvidenceMissing:report.filter(x=>x.resultContinuation!=='UNSPECIFIED'&&!(typeof x.resultContinuationEvidence==='string'&&/^https:\/\//.test(x.resultContinuationEvidence))).map(x=>x.id),
    paginationSiteEvidenceMissing:report.filter(x=>!(typeof x.resultContinuationEvidence==='string'&&/^https:\/\//.test(x.resultContinuationEvidence))).map(x=>x.id),
    paginationSourceEvidenceCount:report.filter(x=>typeof x.resultContinuationEvidence==='string'&&/^https:\/\//.test(x.resultContinuationEvidence)).length
  },
  acceptance:{siteAdaptationVerified:false,liveVerifiedChanged:false,windowsChromeAcceptance:false}
};
const out=process.env.JING_SOU_RUNTIME_AUDIT_OUT||'/tmp/jingsou-105-runtime-coverage.json';
fs.writeFileSync(out,JSON.stringify(summary,null,2)+'\n');
console.log(JSON.stringify({
  report:out,total:summary.total,liveVerified:summary.liveVerified,
  uploadRule:summary.uploadRule,resultRule:summary.resultRule,
  gaps:summary.gaps,counts
},null,2));
assert.equal(report.length,105,'runtime audit must cover all 105 formal engines');
assert.equal(report.filter(x=>x.execution==='UNKNOWN_MODE').length,0,'all production catalog modes must be classified');
assert.equal(report.filter(x=>x.execution==='KEYWORD_SUBMISSION').length,report.filter(x=>x.mode==='keyword').length,'all keyword-mode engines must be classified as keyword submission');
assert.equal(report.filter(x=>x.category==='reverse').length,summary.uploadRule.reverseApplicable.direct+summary.uploadRule.reverseApplicable.inherited+summary.uploadRule.reverseApplicable.none,'reverse upload applicability must be counted explicitly');
assert.deepEqual(summary.gaps.reverseUploadRuleMissing,[],'every URL-mode reverse engine must have an upload rule or be explicitly blocked');
assert.deepEqual(summary.gaps.reverseAssistWithoutUploadRule.map(x=>x.id).sort(),['jjkjnet-visual','yandex-ge','yandex-kz','znzmo-visual'].sort(),'manual-assist entries must remain separate from executable upload gaps');
assert.ok(summary.gaps.genericResultFallbackOnly.length>0,'generic keyword fallback must remain visible as a non-site-specific parser risk');
assert.ok(summary.gaps.paginationEvidenceMissing.length>0,'unspecified continuation must remain visible despite the legacy guarded fallback');
assert.equal(summary.gaps.paginationRuleEvidenceMissing.length,12,'declared continuation rules without a source reference must remain explicit');
const expectedPaginationEvidenceMissingIds=[
  'google-au-images','google-ca-images','google-de-images','google-fr-images',
  'google-hk-images','google-images','google-jp-images','google-uk-images',
  'jjkjnet-visual','saucenao','sogou-visual','znzmo-visual'
].sort();
assert.deepEqual(summary.gaps.paginationRuleEvidenceMissing.slice().sort(),expectedPaginationEvidenceMissingIds,
  'pagination declarations without a site-specific evidence URL must remain explicitly identified');
assert.equal(summary.gaps.paginationSiteEvidenceMissing.length,101,'site-specific pagination source coverage must not be inferred from shared legacy guards');
assert.equal(summary.gaps.paginationSourceEvidenceCount,4,'only source-backed continuation rules count as sourced evidence');
const expectedGenericFallbackIds=[
  'duckduckgo-images','flickr','mungfali','xiaohongshu','huaban','wechat-search','yahoo-web',
  'startpage','dogpile','qwant','oscobo','gibiru','swisscows','yahoo-tw','searxng-leptons',
  'paulgo','naver','yahoo-hk','3d66','jjkjnet','znzmo-3d','znzmo-su','znzmo-cad','znzmo-picture'
].sort();
assert.deepEqual(summary.gaps.genericResultFallbackOnly.map(x=>x.id).sort(),expectedGenericFallbackIds,'generic parser fallback identity list must remain explicit; do not silently change its count or IDs');
assert.equal(summary.gaps.paginationEvidenceMissing.length,89,'pagination behavior without a site-specific declaration remains visible');
assert.equal(summary.gaps.genericResultFallbackOnly.length,24,'generic keyword parser fallbacks remain visible as site-specific parser gaps');
assert.equal(summary.gaps.reverseAssistWithoutUploadRule.length,4,'manual-only reverse assist entries must not silently gain upload execution');

console.log('NOTE: static runtime wiring coverage is not live site adaptation acceptance.');
