'use strict';
const A=require('node:assert/strict'),fs=require('node:fs');
const py=fs.readFileSync('tests/104-engine-entry-probe.py','utf8');
A.match(py,/EXPECTED = \{"google": 8, "bing": 9, "yandex": 20, "pinterest": 6, "specialized": 4\}/);
A.match(py,/page\.goto\(target\["url"\]/);
A.match(py,/timeout_ms = 45000 if target\["id"\] == "znzmo-visual" else TIMEOUT_MS/);
A.match(py,/page\.goto\(target\["url"\], wait_until="domcontentloaded", timeout=timeout_ms\)/);
A.match(py,/"navigationTimeoutMs": timeout_ms/);
A.match(py,/liveVerifiedChanged": False/);
A.match(py,/siteAdapterAcceptance": False/);
A.match(py,/windowsChromeAcceptance": False/);
for(const forbidden of [/\.set_input_files\s*\(/,/\.click\s*\(/,/\.fill\s*\(/,/\.check\s*\(/,/\.screenshot\s*\(/,/\.evaluate\([^\n]*fetch\s*\(/]){
 A.doesNotMatch(py,forbidden,'read-only entry probe must not interact with providers: '+forbidden);
}
A.match(py,/bodyTextLength/);
A.match(py,/uploadControlLabels/);
A.match(py,/visualEntryCandidates/);
A.match(py,/svgPaths/);
A.match(py,/data-test-id/);
A.match(py,/fileInputDetails/);
A.match(py,/formRoutes/);
A.match(py,/accept: el.getAttribute\('accept'\)/);
A.match(py,/template-path-without-search-payload/);
A.match(py,/parse_qsl/);
A.match(py,/if \"{\" not in value and \"}\" not in value/);
A.match(py,/CHALLENGE_OR_BLOCKED/);
A.match(py,/NETWORK_OR_NAVIGATION_BLOCKED/);
A.match(py,/SPECIALIZED_IDS = \{"lianty", "3d66-image", "znzmo-visual", "jjkjnet-visual"\}/);
console.log('PASS read-only public entry probe contract; 47 targets; no upload, click, submit or liveVerified promotion');
