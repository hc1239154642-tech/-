'use strict';
const fs=require('node:fs');
require('../engines');
require('../adapters/result-rules');
require('../adapters/upload-rules');
require('../adapters/visual-entry');
require('../adapters/upload-confirmation');
require('../search-result-readiness');
require('../search-engine-capabilities');
global.JingSouEngineRuleSeeds=require('../resource/engine-rule-seeds');
const Extractor=require('../resource/reverse-rule-extractor');
const db=Extractor.build(global.JingSouEngineRuleSeeds.current());
const quote=value=>'"'+String(value??'').replace(/"/g,'""')+'"';
const json=value=>value==null?'':JSON.stringify(value);
const headers=['engine_id','engine_name','category','R09_status','R09_executable_limits','R09_evidence','R09_scope','R11_status','R11_parser','R11_item_selector','R11_reference_type','R11_reference','R11_scope','R12_status','R12_policy','R12_evidence','R12_note','R12_scope','live_verified'];
const rows=[headers.map(quote).join(',')];
for(const row of db.rows){
 const limits=row.facets.limits, result=row.facets.result, pagination=row.facets.pagination;
 const limitValue=limits?.value;
 const r09Status=row.category!=='reverse'?'not-applicable':limitValue?.status||(limitValue?.maxBytes?'documented-executable':'unknown');
 const resultValue=result?.value;
 const paginationValue=pagination?.value;
 rows.push([
  row.id,row.name,row.category,r09Status,json(limitValue?.maxBytes?limitValue:null),json({sources:limits?.source,advisory:limitValue?.status?limitValue:null}),limits?.scope||'',
  result?.state||'unknown',resultValue?.parser||'',resultValue?.itemSelector||'',resultValue?.parserReferenceType||'',resultValue?.parserReference||'',result?.scope||'',
  pagination?.state||'unknown',paginationValue?.siteSpecificMechanism||'',paginationValue?.evidence||'',paginationValue?.note||'',pagination?.scope||'',
  row.liveVerified===true?'true':'false'
 ].map(quote).join(','));
}
const output='docs/R09-R11-R12-104-engine-audit.csv';
fs.writeFileSync(output,rows.join('\n')+'\n');
console.log(JSON.stringify({output,engines:db.rows.length,rows:rows.length-1,liveVerified:db.rows.filter(r=>r.liveVerified).length},null,2));
