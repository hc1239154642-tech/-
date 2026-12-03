'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),cp=require('node:child_process');
const payload=JSON.parse(cp.execFileSync('node',['tests/104-engine-keyword-result-probe-next-targets.cjs'],{encoding:'utf8'}));
A.equal(payload.schema,1);
A.deepEqual(payload.targets.map(x=>x.id),['swisscows','yahoo-tw','searxng-leptons','paulgo','naver','duckduckgo-images','flickr','yahoo-hk']);
A.ok(payload.targets.every(x=>x.url.startsWith('https://')&&x.origin.startsWith('https://')&&!x.url.includes('#')));
const py=fs.readFileSync('tests/104-engine-keyword-result-probe-next.py','utf8');
A.ok(py.includes('page.goto(target["url"],wait_until="domcontentloaded",timeout=TIMEOUT_MS)'));
A.ok(py.includes('page.wait_for_timeout(1200)'));
A.ok(py.includes('PLAYWRIGHT_CHROMIUM_EXECUTABLE'),'local Chromium override must be optional and explicit');
A.ok(py.includes('p.scheme not in ("http","https")')&&py.includes('p.username or p.password'),'final URL logging must reject unsafe schemes and embedded credentials');
for(const token of ['classCandidates','resultCardCandidates','paginationCandidates','classify_probe_status','valid_target_payload','allowed_final_host','EXPECTED_TARGETS','EXPECTED_QUERY','parse_qs','UNEXPECTED_REDIRECT',
 'ACCESS_BLOCKED','HTTP_ERROR','HOME_OR_SHELL_ONLY','NO_RESULT_STRUCTURE','STRUCTURAL_CANDIDATES_UNVERIFIED','DOM_INSPECTION_FAILED','ENVIRONMENT_BLOCKED','NAVIGATION_TIMEOUT','NAVIGATION_ERROR',
 'liveVerified":False','siteAdapterAcceptance":False','paginationEvidenceVerified":False','safe_origin_path','URL and query redacted','classify_navigation_error','ERR_BLOCKED_BY_ADMINISTRATOR','errorCode'])
 A.ok(py.includes(token),'missing probe contract token: '+token);
const redirectGuard=py.indexOf('if not allowed_final_host(target["id"],page.url):');
const redirectReturn=py.indexOf('return row',redirectGuard);
const domRead=py.indexOf('dom=await page.evaluate',redirectGuard);
A.ok(redirectGuard>=0&&redirectReturn>redirectGuard&&domRead>redirectReturn,'off-origin redirects must be rejected before DOM inspection');
A.ok(py.includes('set(x)!={"id","name","url","origin","path"}'),'probe payload must reject unreviewed target fields');
for(const forbidden of ['.click(','.fill(','.press(','.set_input_files(','.screenshot(','.scroll_into_view_if_needed(','networkidle','page.content(','document.cookie','localStorage','sessionStorage'])
 A.equal(py.includes(forbidden),false,'probe must remain read-only: '+forbidden);
console.log('PASS fourth-batch keyword probe contract; eight exact production engines, public GET and visible DOM only');
