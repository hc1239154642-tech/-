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
A.match(trigger[1],/^  pull_request:/m,'admission must use the known working PR synchronize event');
A.doesNotMatch(trigger[1],/^  push:/m,'do not use Git Database API push events that produced zero jobs');
A.ok(trigger[1].includes('branches: [main]'),'admission PR trigger must target main');
A.ok(trigger[1].includes('types: [opened, reopened, synchronize, ready_for_review]'),'PR updates must re-run admission on synchronize');
A.ok(admission.includes('JINGSOU_PR_HEAD: ${{ github.event.pull_request.head.sha }}'),'evidence must bind to the PR source HEAD, not the merge SHA');
for(const job of ['initial-v4-admission','unresolved-historical-replay','kz-native-host-windows']){
 const start=admission.indexOf('  '+job+':');
 A.ok(start>=0,'missing required job '+job);
 const nextMatch=admission.slice(start+4).match(/\n  [a-z0-9_-]+:\n/);
 const next=nextMatch?start+4+nextMatch.index:admission.length;
 const head=admission.slice(start,next).split('    steps:')[0];
 A.ok(head.includes('if:')&&head.includes('fix/v4-host-feedback-20261207'),'job must be scoped to the active PR branch');
}
A.equal((admission.match(/kz-native-host-windows:/g)||[]).length,1,'exactly one Windows native-host job remains');
console.log('PASS M144 remains single-trigger; admission is PR-synchronize scoped; Windows host job remains unique');
