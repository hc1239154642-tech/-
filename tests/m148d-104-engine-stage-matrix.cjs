'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function csv(text){const rows=[];let row=[],cell='',q=false;for(let i=0;i<text.length;i++){const c=text[i];if(q){if(c==='"'&&text[i+1]==='"'){cell+='"';i++;}else if(c==='"')q=false;else cell+=c;}else if(c==='"')q=true;else if(c===','){row.push(cell);cell='';}else if(c==='\n'){row.push(cell);if(row.some(x=>x!==''))rows.push(row);row=[];cell='';}else if(c!=='\r')cell+=c;}if(cell||row.length){row.push(cell);rows.push(row);}return rows;}
const rows=csv(fs.readFileSync('docs/M148D-104-ENGINE-EXECUTION-MATRIX.csv','utf8'));
const header=rows[0],ix=k=>header.indexOf(k),data=rows.slice(1);
A.equal(data.length,104,'stage matrix includes every formal engine');
const sandbox=vm.createContext({});
vm.runInContext(fs.readFileSync('engines.js','utf8')+'\\n;globalThis.__ENGINE_CATALOG=ENGINE_CATALOG;',sandbox);
const engineById=new Map(Array.from(sandbox.__ENGINE_CATALOG).map(engine=>[engine.id,engine]));
const Cap=require('../search-engine-capabilities.js');
for(const row of data){const engine=engineById.get(row[ix('engineId')]);A.ok(engine,'missing production engine '+row[ix('engineId')]);const expected=engine.category==='keyword'?'keyword':engine.category==='design'?'design':Cap.describe(engine).family;A.equal(row[ix('family')],expected,'adapter family drift: '+engine.id);}
A.ok(data.every(row=>row[ix('family')]),'all 104 rows require an explicit adapter family');
A.deepEqual(data.reduce((o,row)=>(o[row[ix('family')]]=(o[row[ix('family')]]||0)+1,o),{}),{google:8,bing:9,yandex:9,pinterest:6,sogou:1,lenso:1,generic:10,keyword:54,design:6});
A.equal(new Set(data.map(r=>r[ix('engineId')])).size,104,'engine IDs are unique');
A.equal(data.filter(r=>r[ix('publicEntryProbe')]==='ENTRY_REACHABLE').length,47,'only 47 read-only entry probe records are marked reachable');
A.equal(data.filter(r=>r[ix('publicEntryProbe')]==='NOT_PROBED').length,57,'remaining 57 engines remain unprobed');
A.ok(data.every(r=>r[ix('hostAcceptance')]==='OPEN'),'all 104 host gates remain open');
for(const gate of ['windowsChromeUpload','uploadTriggerInput','serverAcceptance','resultRoute','resultParser','pagination','originalImage','galleryOwnership','duplicateUpload','duplicateCards','failureCounterexamples','recovery'])
 A.ok(data.every(r=>r[ix(gate)]==='NOT_RUN'),gate+' must not be falsely promoted from a GET probe');
const tr=data.find(r=>r[ix('engineId')]==='yandex-tr');
A.ok(tr,'Yandex TR record exists');
A.equal(tr[ix('publicEntryProbe')],'ENTRY_REACHABLE');
A.equal(tr[ix('windowsChromeUpload')],'NOT_RUN');
const report=fs.readFileSync('docs/M148D-47-ENTRY-PROBE-RESULTS-2026-12-01.md','utf8');
A.match(report,/47 records inspected; 47 returned/);
A.match(report,/windowsChromeAcceptance=false/);
A.match(report,/zero visible file inputs/);
const source=csv(fs.readFileSync('docs/EF-G-104-engine-rule-matrix.csv','utf8'));
A.equal(source.length-1,104);
console.log('TOTAL 15 PASS; 104-engine stage matrix preserves 47 GET-only and 57 unprobed gates');
