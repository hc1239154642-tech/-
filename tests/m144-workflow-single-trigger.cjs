'use strict';
const A=require('node:assert/strict'),fs=require('node:fs');
const y=fs.readFileSync('.github/workflows/jingsou-m144-regression.yml','utf8');
const m=y.match(/^on:\s*\n([\s\S]*?)(?=^permissions:)/m);
A.ok(m,'workflow trigger block exists');
A.match(m[1],/^  push:/m);
A.match(m[1],/^  workflow_dispatch:/m);
A.doesNotMatch(m[1],/^  pull_request:/m,'push and pull_request must not launch duplicate full regression runs');
A.equal((m[1].match(/^  push:/gm)||[]).length,1);
const admission=fs.readFileSync('.github/workflows/main-v4-initial-admission.yml','utf8');
A.ok(admission.includes('node tests/m144-workflow-single-trigger.cjs'),'current PR admission must execute this workflow contract');
A.ok(admission.includes('python tests/bookmark-browser-hub-dom.py'),'current PR admission must retain the Resource Hub DOM regression');
const trigger=admission.match(/^on:\s*\n([\s\S]*?)(?=^permissions:)/m);
A.ok(trigger,'admission workflow trigger block exists');
A.match(trigger[1],/^  push:/m,'branch push must execute admission and Windows host checks');
A.match(trigger[1],/branches: \[fix\/v4-host-feedback-20261207\]/,'push trigger must be restricted to the active PR branch');
A.ok(admission.includes('JINGSOU_PR_HEAD: ${{ github.sha }}'),'push jobs must bind evidence to the pushed commit SHA');
for(const job of ['initial-v4-admission','unresolved-historical-replay','kz-native-host-windows']){
 const start=admission.indexOf('  '+job+':');
 A.ok(start>=0,'missing required job '+job);
 const next=admission.indexOf('\\n  ',start+4);
 const head=admission.slice(start,next<0?undefined:next).split('    steps:')[0];
 A.doesNotMatch(head,/^    if:/m,'push-only workflow must not silently skip '+job);
}

A.equal((admission.match(/kz-native-host-windows:/g)||[]).length,1,'exactly one Windows native-host job remains');
console.log('PASS single CI trigger per branch push; manual dispatch retained; duplicate push+PR runs removed; current admission executes this contract');
