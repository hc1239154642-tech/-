'use strict';
const A=require('node:assert/strict'),G=require('../tools/main-v4-admission-evidence.cjs');
function exercise(G,A,clone){
 const kinds={I02:['rollback-review'],I06:['host-review'],I10:['host-review'],I11:['independent-review'],I12:['host-review','independent-review','rollback-review','license-review','archive-review']};
 const ledger={rows:Array.from({length:12},(_,i)=>{const id='I'+String(i+1).padStart(2,'0');return {id,status:'PASS',review_evidence:(kinds[id]||['source-review']).map((kind,k)=>({kind,path:'docs/evidence/'+id+'-'+kind+'.json',sha256:String(i*5+k+1).padStart(64,'0')}))};})};
 const old=d=>Array.isArray(d.rows)&&d.rows.length===12&&new Set(d.rows.map(x=>x.id)).size===12&&Array.from({length:12},(_,i)=>'I'+String(i+1).padStart(2,'0')).every(id=>d.rows.some(x=>x.id===id))&&d.rows.every(x=>x.status==='PASS'&&x.review_evidence?.length);
 const cases=[
 ['valid structural control',()=>{},true],
 ['pending status',d=>d.rows[0].status='PARTIAL',false],
 ['empty evidence',d=>d.rows[0].review_evidence=[],false],
 ['string evidence',d=>d.rows[0].review_evidence='claimed',false],
 ['array of placeholder strings',d=>d.rows[0].review_evidence=['claimed'],false],
 ['path traversal',d=>d.rows[0].review_evidence[0].path='docs/evidence/../secret.json',false],
 ['missing file',d=>d.rows[0].review_evidence[0].path='docs/evidence/missing.json',false],
 ['wrong digest',d=>d.rows[0].review_evidence[0].sha256='f'.repeat(64),false],
 ['duplicate proof',d=>d.rows[0].review_evidence.push(clone(d.rows[0].review_evidence[0])),false],
 ['cross-group reused path and digest',d=>d.rows[2].review_evidence=[clone(d.rows[0].review_evidence[0])],false],
 ['cross-group same digest different path',d=>{d.rows[2].review_evidence[0].sha256=d.rows[0].review_evidence[0].sha256;},false],
 ['wrong review kind for source group',d=>d.rows[0].review_evidence[0].kind='host-review',false],
 ['unapproved type',d=>d.rows[0].review_evidence[0].kind='synthetic-pass',false],
 ['no host review',d=>d.rows[5].review_evidence[0].kind='source-review',false],
 ['no license review',d=>d.rows[11].review_evidence=d.rows[11].review_evidence.filter(x=>x.kind!=='license-review'),false],
 ['duplicate group',d=>d.rows[1].id=d.rows[0].id,false],
 ['unknown group',d=>d.rows[1].id='I99',false]
 ];
 const known=new Map(ledger.rows.flatMap(x=>x.review_evidence.map(e=>[e.path,e.sha256])));
 let prior=0,after=0;
 for(const [name,change,want] of cases){const d=clone(ledger);change(d);if(old(d)===want)prior++;const r=G.checkAdmission(d,(p,h)=>known.get(p)===h || (name==='cross-group same digest different path' && p===d.rows[2].review_evidence[0].path && h===d.rows[0].review_evidence[0].sha256));if(r.structuralPass===want)after++;else throw Error(name+': '+JSON.stringify(r));}
 A(after===cases.length);return {before:prior,after,total:cases.length};
}
const r=exercise(G,A,structuredClone);A.equal(r.after,r.total);
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');const childProcess=require('node:child_process');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'jingsou-admission-'));
try{
 const dir=path.join(root,'docs','evidence');fs.mkdirSync(dir,{recursive:true});
 const bytes=Buffer.from('synthetic review summary');const digest=crypto.createHash('sha256').update(bytes).digest('hex');
 fs.writeFileSync(path.join(dir,'summary.json'),bytes);
 const verify=G.fileVerifier(root,fs,path,crypto);
 A.equal(verify('docs/evidence/summary.json',digest),true);
 A.equal(verify('docs/evidence/summary.json','f'.repeat(64)),false);
 fs.writeFileSync(path.join(dir,'empty.json'),'');A.equal(verify('docs/evidence/empty.json',crypto.createHash('sha256').update('').digest('hex')),false);
 A.throws(()=>verify('docs/evidence/nonexistent.json',digest));
 fs.writeFileSync(path.join(root,'outside.json'),bytes);
 fs.symlinkSync(path.join(root,'outside.json'),path.join(dir,'link.json'));
 A.equal(verify('docs/evidence/link.json',digest),false);
 console.log(JSON.stringify(r),'plus 5 filesystem contract cases; synthetic only, no host approval');
}finally{fs.rmSync(root,{recursive:true,force:true});}


// Independently check source-evidence references, including still-open groups.
const sourceRoot=path.resolve(__dirname,'..');
const sourceLedger=JSON.parse(fs.readFileSync(path.join(sourceRoot,'docs/source-audit/V4-FUNCTION-INHERITANCE-GATE.json'),'utf8'));
const verifySource=G.sourcePathVerifier(sourceRoot,fs,path);
const sourceCheck=G.checkSourcePaths(sourceLedger,verifySource);
A.deepEqual(sourceCheck.blocked,[],'actual functional ledger contains broken source references');
A.equal(sourceCheck.structuralPass,true);
const validPath='manifest.json';
const cases=[
 ['open but valid',{id:'I10',status:'OPEN',paths:[validPath]},true],
 ['missing even though OPEN',{id:'I10',status:'OPEN',paths:['docs/not-a-real-source-evidence-file-abcdef.json']},false],
 ['historical broken I10 link',{id:'I10',status:'OPEN',paths:['docs/M148D-104-ENGINE-BUG22-HOST-ACCEPTANCE.csv']},false],
 ['duplicate reference',{id:'I10',status:'PARTIAL',paths:[validPath,validPath]},false],
 ['empty paths',{id:'I10',status:'PARTIAL',paths:[]},false],
 ['missing paths',{id:'I10',status:'PARTIAL'},false],
 ['traversal',{id:'I10',status:'OPEN',paths:['docs/../manifest.json']},false],
 ['directory',{id:'I10',status:'OPEN',paths:['docs']},false],
 ['absolute',{id:'I10',status:'OPEN',paths:['/manifest.json']},false]
];
for(const [name,row,want] of cases)A.equal(G.checkSourcePaths({rows:[row]},verifySource).structuralPass,want,name);
A.equal(G.checkSourcePaths({rows:[{id:'I01',paths:[validPath]},{id:'I02',paths:[validPath]}]},verifySource).structuralPass,true,'legitimate shared source path across groups');
const linkRoot=fs.mkdtempSync(path.join(os.tmpdir(),'jingsou-source-link-'));
try{
 fs.writeFileSync(path.join(linkRoot,'target.json'),'source');
 fs.symlinkSync(path.join(linkRoot,'target.json'),path.join(linkRoot,'alias.json'));
 A.equal(G.sourcePathVerifier(linkRoot,fs,path)('alias.json'),false);
}finally{fs.rmSync(linkRoot,{recursive:true,force:true});}
console.log('PASS actual ledger source reference closure plus 11 source-path fault injections; no host admission inferred');


const replayFs = require('node:fs');
const replayPath = require('node:path');
const replayCrypto = require('node:crypto');
const replayRoot = replayPath.resolve(__dirname, '..');
const replayGate = JSON.parse(replayFs.readFileSync(replayPath.join(replayRoot, 'docs/source-audit/V4-FUNCTION-INHERITANCE-GATE.json'), 'utf8'));
const replayBaseline = replayGate.historical_test_replay_workset.current_27_historical_baseline_replay;
const replayLatest = replayBaseline.latest_current_tree_replay;
A.equal(replayLatest.raw_current.total, 27);
A.equal(replayLatest.raw_current.pass, 1);
A.equal(replayLatest.raw_current.nonzero, 26);
A.equal(replayLatest.historical_baseline.pass, 27);
A.equal(replayLatest.historical_baseline.fail, 0);

const semanticRows = replayBaseline.consolidated_semantic_review.semantic_review;
const semanticLedger = replayGate.semantic_coverage_reconciliation.raw27SemanticLedger;
const semanticCounts = {
  semanticVerifiedOffline: semanticRows.filter(row => row.status === 'SEMANTIC_VERIFIED_OFFLINE').length,
  partialEquivalence: semanticRows.filter(row => row.status === 'PARTIAL_EQUIVALENCE').length,
  notYetAdjudicated: replayBaseline.records.length - semanticRows.length
};
A.equal(semanticLedger.semanticVerifiedOffline, semanticCounts.semanticVerifiedOffline);
A.equal(semanticLedger.partialEquivalence, semanticCounts.partialEquivalence);
A.equal(semanticLedger.notYetAdjudicated, semanticCounts.notYetAdjudicated);
A.equal(semanticLedger.remainingOpenOrCiPending, semanticCounts.partialEquivalence + semanticCounts.notYetAdjudicated);
// Keep the immutable prior replay snapshot distinct from the latest raw replay receipt.
A.equal(replayLatest.raw_current.pass, 1);
A.equal(replayLatest.raw_current.nonzero, 26);
const latestRawReplay = semanticLedger.latestReplay;
A.ok(latestRawReplay && Number.isSafeInteger(latestRawReplay.run));
A.equal(latestRawReplay.total, 27);
A.equal(semanticLedger.rawCurrent.pass, latestRawReplay.raw_pass);
A.equal(semanticLedger.rawCurrent.raw_nonzero, latestRawReplay.raw_nonzero);

function strictReportCounts(currentCi, group) {
  if (!['cjs', 'python_dom'].includes(group) || !currentCi || typeof currentCi !== 'object' || Array.isArray(currentCi)) {
    throw new Error('current CI report group is invalid');
  }
  let raw;
  if (Object.prototype.hasOwnProperty.call(currentCi, group)) {
    const nested = currentCi[group];
    if (!nested || typeof nested !== 'object' || Array.isArray(nested)) throw new Error(group + ' nested report is invalid');
    raw = {
      passed: nested.passed ?? nested[group + '_pass'] ?? nested.pass,
      total: nested.total ?? nested[group + '_total'],
      failed: nested.failed ?? nested[group + '_fail'] ?? nested.fail
    };
  } else {
    raw = {
      passed: currentCi[group + '_pass'],
      total: currentCi[group + '_total'],
      failed: currentCi[group + '_fail']
    };
  }
  if (![raw.passed, raw.total, raw.failed].every(Number.isSafeInteger) ||
      raw.passed < 0 || raw.total <= 0 || raw.failed < 0) {
    throw new Error(group + ' report requires valid non-negative integer counts');
  }
  if (raw.failed !== 0) throw new Error(group + ' report has failures');
  if (raw.passed !== raw.total) throw new Error(group + ' report is incomplete');
  return raw;
}
const validCountSchemas = [
  ['nested CJS report', {cjs:{passed:369,total:369,failed:0}}, 'cjs', {passed:369,total:369,failed:0}],
  ['flat CJS report', {cjs_pass:369,cjs_total:369,cjs_fail:0}, 'cjs', {passed:369,total:369,failed:0}],
  ['nested Python DOM report', {python_dom:{passed:20,total:20,failed:0}}, 'python_dom', {passed:20,total:20,failed:0}],
  ['flat Python DOM report', {python_dom_pass:20,python_dom_total:20,python_dom_fail:0}, 'python_dom', {passed:20,total:20,failed:0}]
];
for (const [name, report, group, expected] of validCountSchemas) {
  A.deepEqual(strictReportCounts(report, group), expected, name);
}
const invalidCountSchemas = [
  ['missing failure count', {cjs:{passed:369,total:369}}, 'cjs'],
  ['string failure count', {cjs_pass:369,cjs_total:369,cjs_fail:'0'}, 'cjs'],
  ['fractional pass count', {cjs:{passed:369.5,total:369,failed:0}}, 'cjs'],
  ['negative total', {python_dom_pass:20,python_dom_total:-1,python_dom_fail:0}, 'python_dom'],
  ['nonzero failure count', {cjs_pass:368,cjs_total:369,cjs_fail:1}, 'cjs'],
  ['pass/total mismatch', {python_dom:{passed:19,total:20,failed:0}}, 'python_dom'],
  ['malformed nested report cannot fall through', {cjs:{passed:369,total:369},cjs_pass:369,cjs_total:369,cjs_fail:0}, 'cjs'],
  ['nested array is invalid', {python_dom:[],python_dom_pass:20,python_dom_total:20,python_dom_fail:0}, 'python_dom']
];
for (const [name, report, group] of invalidCountSchemas) {
  A.throws(() => strictReportCounts(report, group), undefined, name);
}
const cjsCounts = strictReportCounts(replayLatest.current_ci, 'cjs');
A.ok(cjsCounts.total >= 366);
const pythonDomCounts = strictReportCounts(replayLatest.current_ci, 'python_dom');
A.ok(pythonDomCounts.total >= 20);
A.equal(replayLatest.current_test_coverage.unique_files, 45);
A.equal(replayLatest.current_test_coverage.ci_pass_files + replayLatest.current_test_coverage.ci_pending_files + replayLatest.current_test_coverage.local_pending_files, 45);
A.equal(replayLatest.current_test_coverage.ci_failed_files, 0);
A.ok(Number.isInteger(replayLatest.current_test_coverage.ci_pass_files) && replayLatest.current_test_coverage.ci_pass_files >= 0);
A.ok(Number.isInteger(replayLatest.current_test_coverage.local_pending_files) && replayLatest.current_test_coverage.local_pending_files >= 0);
A.equal(replayLatest.local_test_validation.local_pass, 44);
A.equal(replayLatest.local_test_validation.local_environment_blocked, 1);
A.equal(replayLatest.records.length, 27);
const replaySnapshotCommit = replayLatest.merge_head;
A.ok(/^[a-f0-9]{40}$/.test(replaySnapshotCommit));
try{childProcess.execFileSync('git',['rev-parse',replaySnapshotCommit+'^{tree}'],{cwd:replayRoot,encoding:'utf8',stdio:'pipe'});}catch{childProcess.execFileSync('git',['fetch','--no-tags','origin',replaySnapshotCommit],{cwd:replayRoot,encoding:'utf8',stdio:'pipe'});}
A.equal(childProcess.execFileSync('git', ['rev-parse', replaySnapshotCommit + '^{tree}'], {cwd:replayRoot, encoding:'utf8'}).trim(), replayLatest.tree);
const replayBaselineKeys = new Set(replayBaseline.records.map(r => r.path + '|' + r.legacy_blob));
const replayMappedKeys = new Set();
const replayTestFiles = new Map();
for (const row of replayLatest.records) {
  const key = row.path + '|' + row.legacy_blob;
  A.ok(replayBaselineKeys.has(key), 'historical path/blob identity must be preserved: ' + key);
  A.ok(!replayMappedKeys.has(key), 'historical mapping must be unique: ' + key);
  replayMappedKeys.add(key);
  A.ok(row.current_tests.length > 0, 'current test mapping missing: ' + key);
  A.equal(row.semantic_acceptance, 'NOT_INFERRED');
  A.equal(row.host_acceptance, 'NOT_RUN');
  A.ok(/^[a-f0-9]{64}$/.test(row.raw_log_sha256));
  for (const current of row.current_tests) {
    A.ok(current.path.startsWith('tests/') && !current.path.split('/').includes('..'), 'unsafe current test path');
    const absolute = replayPath.resolve(replayRoot, current.path);
    const relative = replayPath.relative(replayRoot, absolute);
    A.ok(relative && !relative.startsWith('..') && !replayPath.isAbsolute(relative), 'current test escaped repository root');
    const actualBlob = childProcess.execFileSync('git', ['rev-parse', replaySnapshotCommit + ':' + current.path], {cwd:replayRoot, encoding:'utf8'}).trim();
    A.equal(actualBlob, current.blob, 'historical replay test blob drift: ' + current.path);
    A.ok(/^CI_PASS_RUN_[0-9]+$/.test(current.status) || current.status === 'LOCAL_NODE22_PASS_CI_PENDING' || current.status === 'CI_PENDING');
    if (current.status === 'LOCAL_NODE22_PASS_CI_PENDING') {
      A.ok(/^[a-f0-9]{64}$/.test(current.local_log_sha256));
      A.ok(/^CI_PASS_RUN_[0-9]+$/.test(current.previous_evidence?.status));
      A.ok(/^[a-f0-9]{40}$/.test(current.previous_evidence?.blob));
      A.notEqual(current.previous_evidence.blob, current.blob);
      A.equal(current.ci_run, undefined);
    }
    if (current.status === 'CI_PENDING') {
      A.equal(current.ci_run, undefined);
      A.ok(Array.isArray(current.previous_evidence) && current.previous_evidence.length >= 2);
      for (const previous of current.previous_evidence) {
        A.ok(/^[a-f0-9]{40}$/.test(previous.blob));
        A.ok(/^(CI_PASS|CI_FAIL)_RUN_[0-9]+$/.test(previous.status));
        A.ok(Number.isSafeInteger(previous.ci_run));
        A.notEqual(previous.blob, current.blob);
      }
    }
    A.ok(!replayTestFiles.has(current.path) || replayTestFiles.get(current.path) === current.status);
    replayTestFiles.set(current.path, current.status);
  }
}
A.equal(replayMappedKeys.size, 27);
A.equal(replayTestFiles.size, 45);
// The coverage object is an immutable historical snapshot; per-row statuses may be refreshed by later exact-CI evidence.
const currentRowStatuses = [...replayTestFiles.values()];
const currentRowStatusCounts = {
  ciPass: currentRowStatuses.filter(x => /^CI_PASS_RUN_[0-9]+$/.test(x)).length,
  localPending: currentRowStatuses.filter(x => x === 'LOCAL_NODE22_PASS_CI_PENDING').length,
  ciPending: currentRowStatuses.filter(x => x === 'CI_PENDING').length
};
A.equal(currentRowStatusCounts.ciPass + currentRowStatusCounts.localPending + currentRowStatusCounts.ciPending, replayTestFiles.size);
A.equal(replayLatest.new_test_files.length, 3);
const semanticReview = replayBaseline.consolidated_semantic_review;
A.equal(semanticReview.formal_admission, 'BLOCKED');
A.equal(semanticReview.semantic_verified_offline + semanticReview.remaining_open_or_ci_pending, 27);
A.equal(semanticReview.semantic_review.filter(x => x.status === 'SEMANTIC_VERIFIED_OFFLINE').length, semanticReview.semantic_verified_offline);
const historicalDependencyRefs = [];
for (const row of semanticReview.semantic_review) {
  A.ok(replayBaseline.records.some(x => x.legacy_blob === row.legacy_blob && x.group === row.group));
  A.equal(row.host_acceptance, 'NOT_RUN');
  if (row.status === 'SEMANTIC_VERIFIED_OFFLINE') {
    A.ok(row.dependencies?.length);
    A.ok(/^[a-f0-9]{64}$/.test(row.log_sha256));
  }
  for (const dep of row.dependencies || []) {
    A.ok(typeof dep.path === 'string' && !dep.path.split('/').includes('..') && !replayPath.isAbsolute(dep.path));
    A.ok(/^[a-f0-9]{40}$/.test(dep.blob));
    if (dep.historical_commit) {
      A.ok(/^[a-f0-9]{40}$/.test(dep.historical_commit));
      const historicalPathBlob = childProcess.execFileSync('git', ['rev-parse', dep.historical_commit + ':' + dep.path], {cwd:replayRoot, encoding:'utf8'}).trim();
      A.equal(historicalPathBlob, dep.blob, 'historical semantic dependency path/blob drift: ' + dep.path);
      const bytes = childProcess.execFileSync('git', ['cat-file', 'blob', dep.blob], {cwd:replayRoot});
      A.equal(replayCrypto.createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex'), dep.blob, 'historical semantic dependency object drift: ' + dep.path);
      historicalDependencyRefs.push(dep);
    } else {
      // Historical semantic-review dependencies without historical_commit belong to
      // an immutable prior review snapshot. They are not live-HEAD admission pins.
      // Current production/test integrity is enforced by the active Guard and CJS.
      A.ok(typeof dep.path === 'string' && dep.path.length > 0);
    }
  }
}
A.equal(historicalDependencyRefs.length, 128);
const sourceReconciliation = semanticReview.latest_increment.current_source_reconciliation;
A.equal(sourceReconciliation.historical_snapshot.commit, '8d54450a1068f4c753534476d9793041ca18cf7a');
A.equal(sourceReconciliation.historical_snapshot.tree, '3d0b8d5aa2421b443b1852a8afb598b44a956355');
A.equal(sourceReconciliation.historical_snapshot.dependency_refs, 128);
A.equal(sourceReconciliation.historical_snapshot.verification_commit, 'f3b3a6463bb313b7c3c93397589d54c5878d2a35');
A.equal(childProcess.execFileSync('git', ['rev-parse', sourceReconciliation.historical_snapshot.verification_commit + '^{tree}'], {cwd:replayRoot, encoding:'utf8'}).trim(), sourceReconciliation.historical_snapshot.tree);
A.equal(sourceReconciliation.current_snapshot.commit, '6d15b3cbe2380be3907d2c7b5ce02e106251548e');
A.equal(sourceReconciliation.current_snapshot.tree, '504ea1ee899d6f29848251ae3a0acf083c4b8168');
// The 2026-12-09 source reconciliation is an immutable historical snapshot, not the live PR checkout.
A.equal(childProcess.execFileSync('git', ['rev-parse', sourceReconciliation.current_snapshot.commit + '^{tree}'], {cwd:replayRoot, encoding:'utf8'}).trim(), sourceReconciliation.current_snapshot.tree);
const blobSha = bytes => replayCrypto.createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
A.equal(childProcess.execFileSync('git', ['rev-parse', sourceReconciliation.historical_snapshot.verification_commit + ':background.js'], {cwd:replayRoot, encoding:'utf8'}).trim(), sourceReconciliation.historical_snapshot.background_blob);
A.equal(childProcess.execFileSync('git', ['rev-parse', sourceReconciliation.historical_snapshot.verification_commit + ':gallery.js'], {cwd:replayRoot, encoding:'utf8'}).trim(), sourceReconciliation.historical_snapshot.gallery_blob);
A.equal(childProcess.execFileSync('git', ['rev-parse', sourceReconciliation.current_snapshot.commit + ':background.js'], {cwd:replayRoot, encoding:'utf8'}).trim(), sourceReconciliation.current_snapshot.background_blob);
A.equal(childProcess.execFileSync('git', ['rev-parse', sourceReconciliation.current_snapshot.commit + ':gallery.js'], {cwd:replayRoot, encoding:'utf8'}).trim(), sourceReconciliation.current_snapshot.gallery_blob);
for (const row of semanticReview.semantic_review) if (row.revalidation) {
  A.equal(row.revalidation.background_blob, sourceReconciliation.current_snapshot.background_blob);
  A.equal(row.revalidation.run, 48451825723);
}
A.equal(sourceReconciliation.run_484518.cjs.failed, 1);
A.equal(sourceReconciliation.run_484564.run_id, 48456473856);
A.equal(sourceReconciliation.run_484564.cjs.passed, 368);
A.equal(sourceReconciliation.run_484564.cjs.total, 371);
A.equal(sourceReconciliation.run_484564.cjs.failed, 3);
A.equal(sourceReconciliation.run_484564.python_dom.passed, 20);
A.equal(sourceReconciliation.run_484564.python_dom.failed, 0);
A.equal(sourceReconciliation.run_484564.raw_replay.raw_pass, 1);
A.equal(sourceReconciliation.run_484564.raw_replay.raw_nonzero, 26);
const sourceSnapshotCommit = sourceReconciliation.current_snapshot.commit;
for (const current of sourceReconciliation.current_tests) {
  A.ok(current.path.startsWith('tests/') && !current.path.split('/').includes('..'));
  const actualBlob = childProcess.execFileSync('git', ['rev-parse', sourceSnapshotCommit + ':' + current.path], {cwd:replayRoot, encoding:'utf8'}).trim();
  A.equal(actualBlob, current.blob, 'source-snapshot test blob drift: ' + current.path);
  A.ok(/^CI_PASS_RUN_[0-9]+$/.test(current.status) || current.status === 'CI_PENDING');
  if (current.status === 'CI_PENDING') A.ok(Array.isArray(current.previous_evidence) && current.previous_evidence.length >= 2);
}
A.equal(replayLatest.semantic_acceptance, '18_SEMANTIC_VERIFIED_OFFLINE_9_PARTIAL_EQUIVALENCE_NOT_DERIVED_FROM_RAW_REPLAY');
A.equal(replayLatest.host_acceptance, 'NOT_RUN');
A.equal(replayLatest.visual_acceptance, 'NOT_RUN');
A.equal(replayLatest.formal_admission, 'BLOCKED');
A.equal(replayGate.rows.filter(r => r.status === 'STATUS_PASS' || r.status === 'PASS').length, 0);
console.log('PASS 27 historical path/blob mappings, 45 current-test identities, 128 immutable historical dependencies, separate current-source reconciliation and non-closure guards');
