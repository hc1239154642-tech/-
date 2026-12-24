'use strict';
const A=require('node:assert/strict'),fs=require('node:fs');
function csv(text){const rows=[];let row=[],cell='',q=false;for(let i=0;i<text.length;i++){const c=text[i];if(q){if(c==='"'&&text[i+1]==='"'){cell+='"';i++;}else if(c==='"')q=false;else cell+=c;}else if(c==='"')q=true;else if(c===','){row.push(cell);cell='';}else if(c==='\n'){row.push(cell);if(row.some(x=>x!==''))rows.push(row);row=[];cell='';}else if(c!=='\r')cell+=c;}if(cell||row.length){row.push(cell);rows.push(row);}return rows;}
const rows=csv(fs.readFileSync('docs/M148D-105-ENGINE-EXECUTION-MATRIX.csv','utf8'));
const header=rows[0],ix=k=>header.indexOf(k),data=rows.slice(1);
A.equal(data.length,105,'stage matrix includes every formal engine');
require('../engines.js');
const engineById=new Map(globalThis.ENGINE_CATALOG.map(engine=>[engine.id,engine]));
const Cap=require('../search-engine-capabilities.js');
for(const row of data){const engine=engineById.get(row[ix('engineId')]);A.ok(engine,'missing production engine '+row[ix('engineId')]);const expected=engine.category==='keyword'?'keyword':engine.category==='design'?'design':Cap.describe(engine).family;A.equal(row[ix('family')],expected,'adapter family drift: '+engine.id);}
A.ok(data.every(row=>row[ix('family')]),'all 105 rows require an explicit adapter family');
A.deepEqual(data.reduce((o,row)=>(o[row[ix('family')]]=(o[row[ix('family')]]||0)+1,o),{}),{google:8,bing:9,yandex:10,pinterest:6,sogou:1,lenso:1,generic:10,keyword:54,design:6});
A.equal(new Set(data.map(r=>r[ix('engineId')])).size,105,'engine IDs are unique');
A.equal(data.filter(r=>r[ix('publicEntryProbe')]==='ENTRY_REACHABLE').length,47,'only 47 read-only entry probe records are marked reachable');
A.equal(data.filter(r=>r[ix('publicEntryProbe')]==='NOT_PROBED').length,57,'remaining 57 engines remain unprobed; one row is a legacy alias');
A.ok(data.every(r=>r[ix('publicEntryProbe')]==='LEGACY_ALIAS'?r[ix('hostAcceptance')]==='NOT_APPLICABLE':r[ix('hostAcceptance')]==='OPEN'),'104 executable host gates remain open; legacy alias is not applicable');
for(const gate of ['windowsChromeUpload','uploadTriggerInput','serverAcceptance','resultRoute','resultParser','pagination','originalImage','galleryOwnership','duplicateUpload','duplicateCards','failureCounterexamples','recovery'])
 A.ok(data.every(r=>r[ix('publicEntryProbe')]==='LEGACY_ALIAS'?(['resultRoute','resultParser'].includes(gate)?r[ix(gate)]==='CANONICAL_ALIAS':r[ix(gate)]==='NOT_APPLICABLE'):r[ix(gate)]==='NOT_RUN'),gate+' must not be falsely promoted from a GET probe or alias mapping');
const tr=data.find(r=>r[ix('engineId')]==='yandex-tr');
A.ok(tr,'Yandex TR record exists');
A.equal(tr[ix('publicEntryProbe')],'ENTRY_REACHABLE');
A.equal(tr[ix('windowsChromeUpload')],'NOT_RUN');
const report=fs.readFileSync('docs/M148D-47-ENTRY-PROBE-RESULTS-2026-12-01.md','utf8');
A.match(report,/47 records inspected; 47 returned/);
A.match(report,/windowsChromeAcceptance=false/);
A.match(report,/zero visible file inputs/);
const source=csv(fs.readFileSync('docs/EF-G-105-engine-rule-matrix.csv','utf8'));
A.equal(source.length-1,105);

// Rebuild the R09/R11/R12 source audit from the same production metadata used by the exporter.
require('../engines.js');
require('../adapters/result-rules.js');
require('../adapters/upload-rules.js');
require('../adapters/visual-entry.js');
require('../adapters/upload-confirmation.js');
const Seeds=require('../resource/engine-rule-seeds.js');
const Extractor=require('../resource/reverse-rule-extractor.js');
const ruleAudit=Extractor.build(Seeds.current());
const ruleById=new Map(ruleAudit.rows.map(row=>[row.id,row]));
const auditRows=csv(fs.readFileSync('docs/R09-R11-R12-105-engine-audit.csv','utf8'));
const auditHeader=auditRows[0],ai=k=>auditHeader.indexOf(k),auditById=new Map(auditRows.slice(1).map(row=>[row[ai('engine_id')],row]));
A.equal(auditRows.length-1,105,'R09/R11/R12 audit covers all 105 engines');
const j=v=>v==null?'':JSON.stringify(v);
for(const row of ruleAudit.rows){
 const a=auditById.get(row.id);A.ok(a,'missing audit row '+row.id);
 const limits=row.facets.limits,result=row.facets.result,pagination=row.facets.pagination,lv=limits.value,rv=result.value,pv=pagination.value;
 const r09=row.category!=='reverse'?'not-applicable':lv?.status||(lv?.maxBytes?'documented-executable':'unknown');
 A.equal(a[ai('R09_status')],r09,'R09 status drift '+row.id);
 A.equal(a[ai('R09_executable_limits')],j(lv?.maxBytes?lv:null),'R09 limits drift '+row.id);
 A.equal(a[ai('R09_evidence')],j({sources:limits.source,advisory:lv?.status?lv:null}),'R09 evidence drift '+row.id);
 A.equal(a[ai('R09_scope')],limits.scope||'','R09 scope drift '+row.id);
 A.equal(a[ai('R11_status')],result.state,'R11 status drift '+row.id);
 A.equal(a[ai('R11_parser')],rv?.parser||'','R11 parser drift '+row.id);
 A.equal(a[ai('R11_item_selector')],rv?.itemSelector||'','R11 selector drift '+row.id);
 A.equal(a[ai('R11_reference_type')],rv?.parserReferenceType||'','R11 reference type drift '+row.id);
 A.equal(a[ai('R11_reference')],rv?.parserReference||'','R11 reference drift '+row.id);
 A.equal(a[ai('R11_scope')],result.scope||'','R11 scope drift '+row.id);
 A.equal(a[ai('R12_status')],pagination.state,'R12 status drift '+row.id);
 A.equal(a[ai('R12_policy')],pv?.siteSpecificMechanism||'','R12 policy drift '+row.id);
 A.equal(a[ai('R12_evidence')],pv?.evidence||'','R12 evidence drift '+row.id);
 A.equal(a[ai('R12_note')],pv?.note||'','R12 note drift '+row.id);
 A.equal(a[ai('R12_scope')],pagination.scope||'','R12 scope drift '+row.id);
 A.equal(a[ai('live_verified')],'false','source reference must not be promoted to live verification '+row.id);
}
A.equal(ruleAudit.rows.filter(row=>row.facets.result.state==='source-reference').length,77,'77 result rules have source references');
A.equal(ruleAudit.rows.filter(row=>row.facets.result.state==='unknown').length,28,'28 result rules remain unknown');
for(const id of ['google-hk-images','google-jp-images','yandex-images','yandex-ru-images','bing-images','bing-images-us','pinterest','pinterest-us','google-lens-fr'])A.equal(ruleById.get(id)?.facets.result.scope,'adapter-family','regional result rule scope '+id);
A.equal(ruleById.get('google-images')?.facets.result.scope,'engine-id','base Google Images parser remains engine-specific');
A.equal(ruleAudit.liveVerified,false,'source audit is not live acceptance');
console.log('PASS R09/R11/R12 audit parity: 105/105; 77 source references, 28 unknown, 0 live-verified');

console.log('TOTAL 15 PASS; 105-engine stage matrix preserves 47 GET-only and 58 unprobed gates');
