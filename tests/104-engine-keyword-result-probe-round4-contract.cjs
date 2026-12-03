'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),cp=require('node:child_process');
const targets=JSON.parse(cp.execFileSync('node',['tests/104-engine-keyword-result-probe-round4-targets.cjs'],{encoding:'utf8'}));
A.equal(targets.schema,1);
A.deepEqual(targets.targets.map(x=>x.id),['swisscows','yahoo-tw','searxng-leptons','paulgo','naver']);
A.ok(targets.targets.every(x=>x.url.startsWith('https://')&&x.origin.startsWith('https://')&&!x.url.includes('#')));
const py=fs.readFileSync('tests/104-engine-keyword-result-probe.py','utf8');
A.match(py,/JING_SOU_KEYWORD_PROBE_EXPECTED_IDS/);
A.match(py,/ids!=EXPECTED|ids != EXPECTED/);
A.match(py,/page\.goto\(target\[\"url\"\], wait_until=\"domcontentloaded\", timeout=TIMEOUT_MS\)/);
A.match(py,/classCandidates/);A.match(py,/resultCardCandidates/);A.match(py,/paginationCandidates/);A.match(py,/classify_probe_status/);
A.match(py,/liveVerified\": False/);A.match(py,/siteAdapterAcceptance\": False/);A.match(py,/paginationEvidenceVerified\": False/);
for(const forbidden of [/\.click\s*\(/,/\.fill\s*\(/,/\.press\s*\(/,/\.set_input_files\s*\(/,/\.screenshot\s*\(/,/\.scroll_into_view_if_needed\s*\(/,/networkidle/]){
 A.doesNotMatch(py,forbidden,'round-four probe must remain read-only: '+forbidden);
}
A.doesNotMatch(py,/page\.content\s*\(/);A.doesNotMatch(py,/document\.cookie/);A.doesNotMatch(py,/localStorage|sessionStorage/);
console.log('PASS M161 fourth-batch target contract; public GET and initial DOM only; no interaction or acceptance promotion');
