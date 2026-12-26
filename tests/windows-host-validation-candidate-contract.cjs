'use strict';
const A=require('node:assert/strict');
const fs=require('node:fs');
const workflow=fs.readFileSync('.github/workflows/windows-host-validation-candidate.yml','utf8');
const replay=fs.readFileSync('docs/YANDEX-TR-WINDOWS-CHROME-REPLAY.md','utf8');
const build=fs.readFileSync('tools/build_alpha.py','utf8');
const manifest=JSON.parse(fs.readFileSync('manifest.json','utf8'));

const trigger=workflow.match(/^on:\n([\s\S]*?)^permissions:/m)?.[1]||'';
A.match(trigger,/^  workflow_dispatch:/m,'only explicit manual dispatch is defined');
A.doesNotMatch(trigger,/^  (?:push|pull_request|schedule|workflow_run):/m,'no automatic trigger may build a host candidate');

const permissions=workflow.match(/^permissions:\n([\s\S]*?)^\nconcurrency:/m)?.[1]||'';
A.ok(permissions.length>0,'workflow permissions are explicit');
A.match(permissions,/^  contents: read$/m);
A.match(permissions,/^  actions: read$/m);
A.match(permissions,/^  pull-requests: read$/m);
A.doesNotMatch(permissions,/write/i,'workflow token has no write permission');

A.match(workflow,/sha = os\.environ\["SOURCE_COMMIT"\]\.strip\(\)\.lower\(\)/);
A.match(workflow,/re\.fullmatch\(r"\[0-9a-f\]\{40\}", sha\)/,'input is a full commit SHA');
A.match(workflow,/pr\.get\("state"\) != "open"/,'closed PRs are blocked');
A.match(workflow,/pr\.get\("head", \{\}\)\.get\("sha"\) != sha/,'candidate SHA must equal current PR head');
for(const name of [
 'Main V4 initial integration admission',
 'Download evidence consistency regression',
 'Workflow syntax audit'
]) A.ok(workflow.includes(name),'required exact-HEAD admission: '+name);
A.match(workflow,/selected\.get\("status"\) != "completed"/);
A.match(workflow,/selected\.get\("conclusion"\) != "success"/);
A.match(workflow,/j\.get\("status"\) != "completed" or j\.get\("conclusion"\) != "success/,'every required job must succeed');
A.match(workflow,/test "\$\(git rev-parse HEAD\)" = "\$SOURCE_COMMIT"/,'checkout is locked to admitted source');
A.match(workflow,/python tools\/build_alpha\.py "\$SOURCE_COMMIT"/,'build uses exact admitted source');
A.match(build,/p\.add_argument\('commit'\);p\.add_argument\('output',type=Path\)/,'build_alpha CLI accepts commit and output');
A.match(build,/p\.add_argument\('--baseline'/,'build_alpha supports baseline option');
A.equal(manifest.version,'4.0.0.28','candidate version comes from manifest');
A.match(workflow,/identity\["source_commit"\] == os\.environ\["SOURCE_COMMIT"\]/);
A.match(workflow,/"distributable": False/);
A.match(workflow,/"release": False/);
A.match(workflow,/"real_host_acceptance": "NOT_RUN"/);
A.match(workflow,/retention-days: 1/);
A.doesNotMatch(workflow,/softprops\/action-gh-release|gh release create|upload-release-asset/i,'no release path exists');
A.ok(replay.includes('.github/workflows/windows-host-validation-candidate.yml'),'manual candidate flow is documented');
A.ok(replay.includes('PENDING_MANUAL_REVIEW'),'structural replay cannot auto-accept host evidence');

const packageWorkflow=fs.readFileSync('.github/workflows/browser-test-package.yml','utf8');
const packagePermissions=packageWorkflow.match(/^permissions:\n([\s\S]*?)^\nconcurrency:/m)?.[1]||'';
A.match(packagePermissions,/^  checks: read$/m,'exact-commit check runs are read-only');
A.match(packageWorkflow,/required_checks = \(/,'package gate names required check runs');
A.match(packageWorkflow,/\/commits\/" \+ sha \+ "\/check-runs\?per_page=100/,'package gate queries checks for the exact source SHA');
for(const name of ['initial-v4-admission','download-evidence-regression','Seven-page V4 UI and offline DOM regression','actionlint'])
 A.ok(packageWorkflow.includes(name),'required exact-commit check: '+name);
A.match(packageWorkflow,/selected\.get\("status"\) != "completed"/);
A.match(packageWorkflow,/selected\.get\("conclusion"\) != "success"/);
A.doesNotMatch(packageWorkflow,/\/actions\/runs\/.*\/jobs\?per_page=100/,'package gate avoids the unreliable workflow-run jobs endpoint');
A.match(packageWorkflow,/pr\.get\("head", \{\}\)\.get\("sha"\) != sha/,'package gate still requires the open PR exact head');
console.log('PASS Windows host candidate and browser package gates require exact-head successful checks without API jobs-list false negatives');
