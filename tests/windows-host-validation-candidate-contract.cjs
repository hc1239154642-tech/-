'use strict';
const A=require('node:assert/strict');
const fs=require('node:fs');
const workflow=fs.readFileSync('.github/workflows/windows-host-validation-candidate.yml','utf8');
const mainAdmission=fs.readFileSync('.github/workflows/main-v4-initial-admission.yml','utf8');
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
A.match(permissions,/^  checks: read$/m);
A.match(permissions,/^  pull-requests: read$/m);
A.doesNotMatch(permissions,/write/i,'workflow token has no write permission');

A.match(workflow,/sha = os\.environ\["SOURCE_COMMIT"\]\.strip\(\)\.lower\(\)/);
A.match(workflow,/re\.fullmatch\(r"\[0-9a-f\]\{40\}", sha\)/,'input is a full commit SHA');
A.ok(workflow.includes('source_pr:'),'candidate requires an explicit merged PR number');
A.ok(workflow.includes('type: number'),'PR number input is numeric');
A.ok(workflow.includes('SOURCE_PR: ${{ inputs.source_pr }}'),'workflow passes the PR number to admission');
A.ok(workflow.includes('pr_number = int(os.environ["SOURCE_PR"])'),'PR number is parsed as an integer');
A.ok(workflow.includes('pr = get("/pulls/" + str(pr_number))'),'candidate reads the selected PR');
A.ok(workflow.includes('pr.get("base", {}).get("ref") != "main"'),'only PRs merged into main are eligible');
A.ok(workflow.includes('out.write("source_pr=" + str(pr_number) + "\\n")'),'selected PR identity is retained in workflow outputs');
A.ok(workflow.includes('"source_pr": int(os.environ["SOURCE_PR"])'),'candidate identity records the source PR');
A.ok(workflow.includes('WINDOWS-HOST-CANDIDATE-PR'),'artifact name binds the source PR and commit');
A.match(workflow,/pr\.get\("state"\) != "closed" or not pr\.get\("merged_at"\)/,'only a merged PR is eligible');
A.match(workflow,/pr\.get\("head", \{\}\)\.get\("sha"\) != sha/,'candidate SHA must equal the immutable merged PR source head');
A.match(workflow,/source_tree != merge_tree/,'source and merge commit trees must match');
A.match(workflow,/get\("\/compare\/" \+ merge_sha \+ "\.\.\." \+ main_sha\)/,'merged commit must be contained in current main');
for(const name of [
 'initial-v4-admission',
 'download-evidence-regression',
 'Seven-page V4 UI and offline DOM regression',
 'actionlint'
]) A.ok(workflow.includes(name),'required exact-HEAD check run: '+name);
A.match(workflow,/selected\.get\("status"\) != "completed"/);
A.match(workflow,/selected\.get\("conclusion"\) != "success"/);
A.match(workflow,/\/commits\/" \+ sha \+ "\/check-runs\?per_page=100/,'required checks are queried for the exact source commit');
A.match(workflow,/c\.get\("head_sha"\) == sha/,'check-run SHA must match candidate source');
A.match(workflow,/c\.get\("app", \{\}\)\.get\("slug"\) == "github-actions"/,'only GitHub Actions checks are trusted');
A.doesNotMatch(workflow,/\/actions\/runs\/.*\/jobs\?per_page=100/,'candidate gate avoids unreliable jobs-list endpoint');
A.match(workflow,/git merge-base --is-ancestor "\$MERGE_COMMIT" "\$MAIN_SHA"/,'merged commit must remain in main history');
A.match(workflow,/git merge-base --is-ancestor "\$ADMITTED_MAIN_SHA" "\$MAIN_SHA"/,'main must not rewind between admission and build');
A.match(workflow,/git diff --quiet "\$MERGE_COMMIT" "\$MAIN_SHA"/,'runtime code must remain unchanged after tested merge');
A.ok(!workflow.includes('/pulls/102')&&!workflow.includes('/pulls/109'),'candidate source is not hardcoded to a historical PR');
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
A.match(mainAdmission,/run: node tests\/windows-host-validation-candidate-contract\.cjs/,'Main V4 must execute this exact candidate-gate contract');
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
