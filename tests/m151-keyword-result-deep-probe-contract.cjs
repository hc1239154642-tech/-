'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),cp=require('node:child_process');
const targets=JSON.parse(cp.execFileSync('node',['tests/m151-keyword-result-deep-probe-targets.cjs'],{encoding:'utf8'}));
A.equal(targets.schema,1);A.deepEqual(targets.targets.map(x=>x.id),['dogpile']);
A.ok(targets.targets[0].url.startsWith('https://'));
const py=fs.readFileSync('tests/m151-keyword-result-deep-probe.py','utf8');
for(const token of ['page.goto(','structures','childTags','imageCount','linkCount','pagination','liveVerified":False','siteAdapterAcceptance":False','paginationEvidenceVerified":False'])A.ok(py.includes(token),'missing M151 evidence field '+token);
for(const forbidden of [/\.click\s*\(/,/\.fill\s*\(/,/\.press\s*\(/,/\.set_input_files\s*\(/,/\.scroll_into_view_if_needed\s*\(/,/page\.content\s*\(/,/document\.cookie/])A.doesNotMatch(py,forbidden,'probe must remain read-only');
console.log('PASS M151 Dogpile structural probe contract; no interaction and no acceptance promotion');
