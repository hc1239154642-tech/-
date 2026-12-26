'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),cp=require('node:child_process');
const targets=JSON.parse(cp.execFileSync('node',['tests/104-engine-keyword-result-probe-targets.cjs'],{encoding:'utf8'}));
A.equal(targets.schema,1);
A.deepEqual(targets.targets.map(x=>x.id),['startpage','dogpile','qwant','oscobo','gibiru']);
A.ok(targets.targets.every(x=>x.url.startsWith('https://')&&x.origin.startsWith('https://')&&!x.url.includes('#')));
const py=fs.readFileSync('tests/104-engine-keyword-result-probe.py','utf8');
A.match(py,/DEFAULT_EXPECTED_IDS = \{"startpage", "dogpile", "qwant", "oscobo", "gibiru"\}/);
A.match(py,/JING_SOU_KEYWORD_PROBE_EXPECTED_IDS/);
A.match(py,/invalid JING_SOU_KEYWORD_PROBE_EXPECTED_IDS/);
A.match(py,/ids != EXPECTED/);
A.match(py,/len\(targets\) != 5/);
A.match(py,/len\(set\(_expected_ids_parts\)\) != len\(_expected_ids_parts\)/);
A.match(py,/any\(not item or not re\.fullmatch/);

A.match(py,/page\.goto\(target\["url"\], wait_until="domcontentloaded", timeout=TIMEOUT_MS\)/);
A.match(py,/classCandidates/);A.match(py,/resultCardCandidates/);A.match(py,/paginationCandidates/);A.match(py,/classify_probe_status/);A.match(py,/STRUCTURAL_CANDIDATES_UNVERIFIED/);A.match(py,/HOME_OR_SHELL_ONLY/);A.match(py,/NO_RESULT_STRUCTURE/);A.match(py,/ACCESS_BLOCKED/);A.match(py,/DOM_INSPECTION_FAILED/);A.doesNotMatch(py,/RESULT_SURFACE_REACHED/);
A.match(py,/liveVerified": False/);A.match(py,/siteAdapterAcceptance": False/);A.match(py,/paginationEvidenceVerified": False/);
A.match(py,/safe_origin_path/);A.match(py,/URL and query redacted/);A.match(py,/urlunsplit\(\(parsed\.scheme, parsed\.netloc, parsed\.path, "", ""\)\)/);
for(const forbidden of [/\.click\s*\(/,/\.fill\s*\(/,/\.press\s*\(/,/\.set_input_files\s*\(/,/\.screenshot\s*\(/,/\.scroll_into_view_if_needed\s*\(/,/networkidle/]){
 A.doesNotMatch(py,forbidden,'keyword probe must remain read-only: '+forbidden);
}
A.doesNotMatch(py,/page\.content\s*\(/);A.doesNotMatch(py,/document\.cookie/);A.doesNotMatch(py,/localStorage|sessionStorage/);
console.log('PASS five-engine keyword result probe contract; GET and DOM structure only; no interaction or acceptance promotion');
