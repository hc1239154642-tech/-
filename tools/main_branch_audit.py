#!/usr/bin/env python3
"""Read-only branch inventory audit. Ancestry/blob equivalence is not feature acceptance."""
import argparse, json, subprocess
from pathlib import Path

INVENTORY = 'docs/source-audit/BRANCH-HEAD-INVENTORY-2026-12-04.json'
SOURCE = '958b006b004d6ff05dde6dcc06ba3e6295ca626b'
RETENTION_REF = 'archive/all-recorded-heads-20261204'
RETENTION_TIP = '4ecdd09ecea8a3846f52a4fe2a79f368accf2bf4'

def git(*args):
    return subprocess.check_output(['git', *args], stderr=subprocess.PIPE)

def tree(ref):
    rows = {}
    for entry in git('ls-tree', '-r', '-z', ref).split(b'\0'):
        if not entry:
            continue
        meta, path = entry.split(b'\t', 1)
        mode, kind, sha = meta.decode('ascii').split()
        rows[path.decode('utf-8')] = [mode, kind, sha]
    return rows

def classify(branch, canonical, archived, bases, candidate=None):
    if candidate is None:
        candidate = canonical
    changed = set(branch) | set().union(*(set(x) for x in bases)) if bases else set(branch)
    if bases:
        changed = {p for p in changed if any(branch.get(p) != base.get(p) for base in bases)}
    rows = []
    for p in sorted(changed):
        b, c = branch.get(p), canonical.get(p)
        if b is None:
            state = 'BRANCH_DELETION_NOT_APPROVED'
        elif b == c:
            state = 'CANONICAL_IDENTICAL'
        elif (p, tuple(b)) in archived:
            state = 'ARCHIVED_NOT_ACTIVE'
        elif c is None:
            state = 'BRANCH_ONLY_UNREVIEWED'
        else:
            state = 'DIFFERENT_UNREVIEWED'
        active = candidate.get(p)
        if b is None:
            active_state = 'BRANCH_DELETION_NOT_APPROVED'
        elif b == active:
            active_state = 'CANDIDATE_IDENTICAL'
        elif (p, tuple(b)) in archived:
            active_state = 'ARCHIVED_NOT_ACTIVE'
        elif active is None:
            active_state = 'BRANCH_ONLY_UNREVIEWED'
        else:
            active_state = 'DIFFERENT_UNREVIEWED'
        rows.append({'path':p, 'branch':b, 'canonical':c, 'state':state,
                     'candidate':active, 'candidate_state':active_state})
    return rows

def validate_retention(pins, current, ancestors, retained):
    if current.get(RETENTION_REF) != RETENTION_TIP:
        raise ValueError('history retention archive pin missing or moved')
    if RETENTION_TIP in ancestors:
        raise ValueError('archive-only retention commit must never enter product history')
    missing = set(pins.values()) - retained
    if missing:
        raise ValueError('history retention archive missing recorded heads: '+', '.join(sorted(missing)))
    return {'ref':RETENTION_REF,'tip':RETENTION_TIP,'recorded_unique_heads':len(set(pins.values())),
            'retained_recorded_heads':len(set(pins.values())), 'archive_only':True}


def path_kind(path):
    if path.startswith('docs/') or path.endswith(('.md', '.txt', '.log')):
        return 'documentation'
    if path.startswith('tests/'):
        return 'test'
    if path.startswith(('.github/', 'tools/')):
        return 'tool_or_workflow'
    return 'product_or_asset'


def pending_path_queue(results):
    # One immutable blob/path pair can occur in many branches. Review it once,
    # while retaining every affected HEAD and both current and legacy identity.
    queue = {}
    for sha, row in results.items():
        for path in row.get('paths', []):
            state = path['candidate_state']
            if state == 'CANDIDATE_IDENTICAL':
                continue
            key = (path['path'], tuple(path['branch'] or ()), tuple(path['candidate'] or ()), state)
            entry = queue.setdefault(key, {
                'path': path['path'], 'branch': path['branch'], 'candidate': path['candidate'],
                'state': state, 'kind': path_kind(path['path']), 'heads': []})
            entry['heads'].append(sha)
    return sorted(queue.values(), key=lambda row:(row['kind'] != 'product_or_asset', row['kind'], row['path'], str(row['branch'])))


def source_review_overlay(queue, reviews, candidate, read_tree):
    """Reuse exact source comparison decisions, NEVER infer functional acceptance."""
    import re
    def blob(value):
        return (isinstance(value, list) and len(value) == 3
                and value[0] in ('100644','100755') and value[1] == 'blob'
                and isinstance(value[2], str) and re.fullmatch(r'[0-9a-f]{40}', value[2]))
    if not isinstance(reviews, list):
        raise ValueError('invalid source comparison ledger')
    required = {'group','path','legacy','target','reviewed_commit','dependencies',
                'decision','basis','evidence_level','behavior_acceptance','host_acceptance'}
    pairs, anchors, known = {}, {}, set()
    for row in reviews:
        if (not isinstance(row, dict) or set(row) != required
            or row['group'] not in {f'I{i:02}' for i in range(1,13)}
            or not isinstance(row['path'], str) or not row['path']
            or not blob(row['legacy']) or not blob(row['target']) or row['legacy'] == row['target']
            or not isinstance(row['reviewed_commit'], str) or not re.fullmatch(r'[0-9a-f]{40}', row['reviewed_commit'])
            or not isinstance(row['dependencies'], dict) or not row['dependencies']
            or any(not isinstance(p,str) or not p or p == row['path'] or not blob(b) for p,b in row['dependencies'].items())
            or row['decision'] != 'RETAIN_CURRENT_SOURCE'
            or not isinstance(row['basis'],str) or not row['basis'].strip()
            or row['evidence_level'] != 'SOURCE_DIFF_SELF_REVIEW'
            or row['behavior_acceptance'] != 'NOT_INFERRED' or row['host_acceptance'] != 'NOT_RUN'):
            raise ValueError('invalid source comparison record')
        # Never mutate the caller's evidence ledger: this overlay is reused by
        # multiple candidate comparisons and may receive the same row repeatedly.
        row = dict(row)
        key = (row['path'], tuple(row['legacy']), tuple(row['target']))
        if key in pairs:
            raise ValueError('duplicate source comparison pair: '+row['path'])
        revision = row['reviewed_commit']
        if revision not in anchors:
            anchors[revision] = read_tree(revision)
        expected = {row['path']: row['target'], **row['dependencies']}
        # A stale review anchor is evidence debt, not a reason to abort the
        # entire branch inventory. Preserve the row, but never let it mark a
        # candidate as reviewed-current.
        row['_anchor_valid'] = all(anchors[revision].get(p) == b for p,b in expected.items())
        pairs[key] = row
        known.add(key[:2])
    counts = {'REVIEWED_CURRENT':0,'STALE':0,'NEEDS_REVIEW':0}
    used = set()
    invalid_anchors = sum(not row['_anchor_valid'] for row in pairs.values())
    for entry in queue:
        key = (entry['path'], tuple(entry['branch'] or ()), tuple(entry['candidate'] or ()))
        row = pairs.get(key)
        if row is not None and entry['state'] == 'DIFFERENT_UNREVIEWED':
            used.add(key)
            current = row['_anchor_valid'] and all(candidate.get(p) == b for p,b in {row['path']:row['target'],**row['dependencies']}.items())
            state = 'REVIEWED_CURRENT' if current else 'STALE'
        else:
            state = 'STALE' if key[:2] in known else 'NEEDS_REVIEW'
        counts[state] += 1
        entry['source_review'] = {'state':state,'behavior_acceptance':'NOT_INFERRED',
                                  'host_acceptance':'NOT_RUN','delete_authorized':False}
        if row is not None:
            entry['source_review'].update({'group':row['group'],'reviewed_commit':row['reviewed_commit'],
                                           'decision':row['decision'],'evidence_level':row['evidence_level']})
    return {'counts':counts,'recorded_pairs':len(pairs),'matched_pairs':len(used),
            'unmatched_pairs':len(pairs)-len(used),'invalid_anchor_records':invalid_anchors,
            'remaining_source_review':counts['STALE']+counts['NEEDS_REVIEW'],
            'scope':'Source comparison only; raw queue, I01-I12, host and deletion gates unchanged.'}


def duplicate_ref_candidates(current, retained, find_references):
    groups = {}
    for name, sha in current.items():
        groups.setdefault(sha, []).append(name)
    plan = []
    for sha, names in sorted(groups.items()):
        if len(names) < 2:
            continue
        def priority(name):
            return (0 if name.startswith('archive/') else
                    1 if name in ('main', 'fix/v4-host-feedback-20261207', 'integration/v4-convergence') else
                    3 if name.startswith(('test-package/', 'review/', 'test/')) else 2, name)
        ordered = sorted(names, key=priority)
        keeper = ordered[0]
        for name in ordered[1:]:
            if name.startswith('archive/') or name in ('main', 'fix/v4-host-feedback-20261207', 'integration/v4-convergence'):
                continue
            refs = find_references(name)
            plan.append({'name': name, 'expected_sha': sha, 'keep_ref': keeper,
                         'restore_sha': sha, 'history_retained': sha in retained,
                         'tracked_references': refs,
                         'state': 'BLOCKED_TRACKED_REFERENCE' if refs else
                                  'REVIEW_OPEN_PRS_AND_EXTERNAL_REFERENCES' if sha in retained else
                                  'BLOCKED_RETENTION',
                         'semantic_inheritance': 'NOT_INFERRED_FROM_ALIAS',
                         'delete_authorized': False})
    return plan


def tracked_ref_references(candidate, name):
    refs = []
    for revision in (candidate, 'origin/main'):
        proc = subprocess.run(['git', 'grep', '-I', '-l', '-F', '-e', name, revision, '--'],
                              capture_output=True, text=True)
        if proc.returncode not in (0, 1):
            raise ValueError('reference scan failed: '+proc.stderr)
        for line in proc.stdout.splitlines():
            path = line.split(':', 1)[-1]
            # The frozen inventory records past names, not a live dependency.
            if path == INVENTORY:
                continue
            refs.append({'revision': revision, 'path': path})
    return refs


def audit(candidate, source, pins, current, archived_rows, source_reviews):
    canonical = tree(source)
    merged = tree(candidate)
    archived = {(r['original'], tuple(merged[r['archive']])) for r in archived_rows
                if r['archive'] in merged and merged[r['archive']][2] == r['blob']}
    ancestors = set(git('rev-list', candidate).decode().splitlines())
    retained = set(git('rev-list',RETENTION_TIP).decode().splitlines())
    retention = validate_retention(pins,current,ancestors,retained)
    heads = set(pins.values()) | set(current.values())
    results = {}
    for sha in sorted(heads):
        try:
            git('cat-file', '-e', sha+'^{commit}')
            if sha == RETENTION_TIP:
                results[sha] = {'relation':'ARCHIVE_RETENTION_ONLY', 'paths':[]}
                continue
            if sha in ancestors:
                results[sha] = {'relation':'ANCESTOR', 'paths':[]}
                continue
            proc = subprocess.run(['git','merge-base','--all',candidate,sha],capture_output=True,text=True)
            if proc.returncode not in (0,1):
                raise ValueError('merge-base failed: '+proc.stderr)
            bases = proc.stdout.splitlines()
            results[sha] = {'relation':'DIVERGED' if bases else 'UNRELATED', 'merge_bases':bases,
                            'paths':classify(tree(sha),canonical,archived,[tree(b) for b in bases],merged)}
        except (ValueError, OSError, subprocess.CalledProcessError) as e:
            results[sha] = {'relation':'BLOCKED','error':str(e),'paths':[]}
    refs = [{'name':n,'recorded':pins.get(n),'current':current.get(n),
             'state':'UNCHANGED' if pins.get(n)==current.get(n) else 'MOVED_OR_NEW_OR_MISSING',
             'cleanup':'BLOCKED'} for n in sorted(set(pins)|set(current))]
    queue = pending_path_queue(results)
    source_review = source_review_overlay(queue, source_reviews, merged, tree)
    aliases = duplicate_ref_candidates(current,retained,lambda name:tracked_ref_references(candidate,name))
    counts = {}
    for entry in queue:
        key = entry['kind']+':'+entry['state']
        counts[key] = counts.get(key,0)+1
    return {'candidate':candidate,'source':source,'recorded_refs':len(pins),'current_refs':len(current),
            'pending_unique_path_blob_counts':counts,'pending_path_queue':queue,'source_review_summary':source_review,'duplicate_ref_candidates':aliases,
            'unique_heads':len(heads),'refs':refs,'heads':results,'history_retention':retention,'cleanup':'BLOCKED',
            'scope':'Graph and blob audit only; no semantic retirement authorized.'}

def self_test():
    a=['100644','blob','a'];b=['100644','blob','b'];c=['100644','blob','c']
    rows=classify({'same':a,'archive':b,'different':b,'only':c},{'same':a,'different':a,'removed':a},
                  {('archive',tuple(b))},[{'removed':a,'different':a}])
    assert {r['path']:r['state'] for r in rows}=={'same':'CANONICAL_IDENTICAL','archive':'ARCHIVED_NOT_ACTIVE','different':'DIFFERENT_UNREVIEWED','only':'BRANCH_ONLY_UNREVIEWED','removed':'BRANCH_DELETION_NOT_APPROVED'}
    assert classify({'a':a},{'a':b},set(),[{'a':a}])==[]
    assert classify({'a':a},{'a':b},set(),[{'a':a},{'a':b}])[0]['state']=='DIFFERENT_UNREVIEWED'
    assert validate_retention({'a':'x','b':'y'},{RETENTION_REF:RETENTION_TIP},set(),{'x','y'})['retained_recorded_heads']==2
    for current, ancestors, retained in [({},set(),{'x','y'}),({RETENTION_REF:'wrong'},set(),{'x','y'}),({RETENTION_REF:RETENTION_TIP},{RETENTION_TIP},{'x','y'}),({RETENTION_REF:RETENTION_TIP},set(),{'x'})]:
        try:
            validate_retention({'a':'x','b':'y'},current,ancestors,retained)
        except ValueError:
            pass
        else:
            raise AssertionError('unverified archive retention accepted')
    rows=classify({'a':b,'lost':a},{'a':a,'lost':a},set(),[],{'a':b})
    by_path={r['path']:r for r in rows}
    assert by_path['a']['state']=='DIFFERENT_UNREVIEWED' and by_path['a']['candidate_state']=='CANDIDATE_IDENTICAL'
    assert by_path['lost']['state']=='CANONICAL_IDENTICAL' and by_path['lost']['candidate_state']=='BRANCH_ONLY_UNREVIEWED'
    sample = {'one':{'paths':[{'path':'a.js','branch':b,'candidate':a,'candidate_state':'DIFFERENT_UNREVIEWED'}, {'path':'docs/x.md','branch':a,'candidate':a,'candidate_state':'CANDIDATE_IDENTICAL'}]},
              'two':{'paths':[{'path':'a.js','branch':b,'candidate':a,'candidate_state':'DIFFERENT_UNREVIEWED'}]}}
    pending = pending_path_queue(sample)
    assert len(pending)==1 and pending[0]['heads']==['one','two'] and pending[0]['kind']=='product_or_asset'
    aliases = duplicate_ref_candidates({'archive/frozen':'a','fix/old':'a','test-package/old':'a','feat/unretained':'b','test/old':'b'}, {'a'}, lambda n: [{'path':'build.py'}] if n=='fix/old' else [])
    by_name = {row['name']:row for row in aliases}
    assert by_name['fix/old']['state']=='BLOCKED_TRACKED_REFERENCE'
    assert by_name['test-package/old']['keep_ref']=='archive/frozen'
    assert by_name['test-package/old']['state']=='REVIEW_OPEN_PRS_AND_EXTERNAL_REFERENCES'
    assert by_name['test/old']['state']=='BLOCKED_RETENTION'
    assert all(not row['delete_authorized'] and row['restore_sha']==row['expected_sha'] for row in aliases)
    # Independent source review layer: preserve raw queue and never authorize deletion.
    from copy import deepcopy
    aa=['100644','blob','a'*40]; bb=['100644','blob','b'*40]; cc=['100644','blob','c'*40]
    proof={'group':'I06','path':'a.js','legacy':aa,'target':bb,'reviewed_commit':'d'*40,
           'dependencies':{'dep.js':cc},'decision':'RETAIN_CURRENT_SOURCE','basis':'exact diff',
           'evidence_level':'SOURCE_DIFF_SELF_REVIEW','behavior_acceptance':'NOT_INFERRED','host_acceptance':'NOT_RUN'}
    base={'a.js':bb,'dep.js':cc}
    read=lambda ref:base
    q=[{'path':'a.js','branch':aa,'candidate':bb,'state':'DIFFERENT_UNREVIEWED','heads':['one','two']},
       {'path':'other.js','branch':aa,'candidate':None,'state':'BRANCH_ONLY_UNREVIEWED','heads':['one']}]
    fresh=deepcopy(q)
    stats=source_review_overlay(fresh,[proof],base,read)
    assert stats['counts']=={'REVIEWED_CURRENT':1,'STALE':0,'NEEDS_REVIEW':1}
    assert fresh[0]['heads']==['one','two'] and fresh[0]['state']==q[0]['state']
    assert fresh[0]['source_review']['behavior_acceptance']=='NOT_INFERRED'
    assert fresh[0]['source_review']['host_acceptance']=='NOT_RUN' and not fresh[0]['source_review']['delete_authorized']
    assert source_review_overlay(deepcopy(q),[proof],{'a.js':bb,'dep.js':aa},read)['counts']['STALE']==1
    changed=deepcopy(q);changed[0]['candidate']=cc
    assert source_review_overlay(changed,[proof],{'a.js':cc,'dep.js':cc},read)['counts']['STALE']==1
    assert source_review_overlay([], [proof],base,read)['unmatched_pairs']==1
    assert source_review_overlay(deepcopy(q),[],base,read)['remaining_source_review']==2
    invalid_anchor=source_review_overlay(deepcopy(q),[proof],base,lambda _revision:{})
    assert invalid_anchor['counts']['STALE']==1 and invalid_anchor['invalid_anchor_records']==1
    stale_target = source_review_overlay(deepcopy(q),[dict(proof,target=cc)],base,read)
    assert stale_target['counts']['STALE']==1 and stale_target['invalid_anchor_records']==1
    stale_dependency = source_review_overlay(deepcopy(q),[dict(proof,dependencies={'dep.js':aa})],base,read)
    assert stale_dependency['counts']['STALE']==1 and stale_dependency['invalid_anchor_records']==1
    for bad in [[proof,proof],[dict(proof,behavior_acceptance='PASS')],[dict(proof,dependencies={})],
                [dict(proof,basis='')]]:
        try:
            source_review_overlay(deepcopy(q),bad,base,read)
        except ValueError:
            pass
        else:
            raise AssertionError('invalid source comparison accepted')

    # A retained ancestor can still contain a now-removed runtime feature.
    x='1'*40;y='2'*40;z='3'*40
    snapshots, objects, variants=source_corpus_index_for_test(x,y,z)
    assert set(snapshots)=={x,y,z}
    assert set(objects)=={'a'*40,'b'*40,'c'*40}
    assert len(variants)==2 and any(v['path']=='old.js' and v['target'] is None and v['heads']==[y,z] for v in variants)
    print('PASS branch path classification, current-candidate comparison, multiple-base union, archive pin and reachability fences')

# Export exact tracked source/test/doc blobs once per SHA, instead of per-file
# API calls in subsequent semantic review. This is audit evidence, not an installer.
SOURCE_SUFFIXES = {'.js','.mjs','.cjs','.ts','.tsx','.jsx','.css','.html','.htm',
                   '.json','.jsonl','.py','.ps1','.sh','.cmd','.bat','.md','.txt',
                   '.yaml','.yml','.svg','.toml','.ini','.rb','.lsp','.xml','.csv','.tsv'}
MAX_CORPUS_BLOB = 4 * 1024 * 1024
MAX_CORPUS_TOTAL = 512 * 1024 * 1024

def source_corpus_index(candidate, heads, read_tree=tree):
    from pathlib import PurePosixPath
    import re
    snapshots, objects, excluded_paths = {}, {}, []
    for ref in sorted(set(heads) | {candidate}):
        if ref == RETENTION_TIP:
            continue
        if not re.fullmatch(r'[0-9a-f]{40}', ref):
            raise ValueError('invalid corpus commit identity')
        snapshot = read_tree(ref)
        snapshots[ref] = snapshot
        for path, (mode, kind, sha) in snapshot.items():
            if kind != 'blob' or mode not in ('100644','100755'):
                continue
            if not re.fullmatch(r'[0-9a-f]{40}', sha):
                raise ValueError('invalid corpus blob identity')
            # Exact tree metadata is retained even for binary/generated files.
            if PurePosixPath(path).suffix.lower() not in SOURCE_SUFFIXES:
                continue
            objects.setdefault(sha, set()).add(path)
    active = snapshots[candidate]
    # Include ancestor tip differences; ancestry proves retention, not behavior.
    variants = {}
    for ref, snapshot in snapshots.items():
        if ref == candidate:
            continue
        for path in sorted(set(snapshot) | set(active)):
            old, new = snapshot.get(path), active.get(path)
            if old == new or not any(x and x[2] in objects for x in (old,new)):
                continue
            key = (path, tuple(old or ()), tuple(new or ()))
            row = variants.setdefault(key, {'path':path,'legacy':old,'target':new,'heads':[]})
            row['heads'].append(ref)
    return snapshots, objects, sorted(variants.values(),key=lambda x:(x['path'],str(x['legacy']),str(x['target'])))


def write_source_corpus(candidate, heads, output):
    import hashlib, tempfile, zipfile
    snapshots, objects, variants = source_corpus_index(candidate, heads)
    omitted, included, total = {}, [], 0
    request = ''.join(sha+'\n' for sha in sorted(objects)).encode('ascii')
    check = subprocess.check_output(['git','cat-file','--batch-check'],input=request).decode('ascii').splitlines()
    if len(check) != len(objects):
        raise ValueError('incomplete corpus object inventory')
    eligible = []
    for sha, line in zip(sorted(objects), check):
        parts = line.split()
        if len(parts)!=3 or parts[0]!=sha or parts[1]!='blob':
            raise ValueError('corpus object unavailable: '+sha)
        size=int(parts[2])
        if size>MAX_CORPUS_BLOB or total+size>MAX_CORPUS_TOTAL:
            omitted[sha]={'reason':'SOURCE_CORPUS_SIZE_LIMIT','size':size,'paths':sorted(objects[sha])}
        else:
            eligible.append((sha,size));total+=size
    with tempfile.TemporaryFile() as inp, zipfile.ZipFile(output,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=6) as archive:
        inp.write(''.join(sha+'\n' for sha,_ in eligible).encode('ascii'));inp.seek(0)
        proc=subprocess.Popen(['git','cat-file','--batch'],stdin=inp,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL)
        try:
            for sha,size in eligible:
                header=proc.stdout.readline().decode('ascii').strip().split()
                if header!=[sha,'blob',str(size)]:
                    raise ValueError('corpus object header mismatch: '+sha)
                data=proc.stdout.read(size)
                if len(data)!=size or proc.stdout.read(1)!=b'\n' or hashlib.sha1(b'blob '+str(size).encode()+b'\0'+data).hexdigest()!=sha:
                    raise ValueError('corpus blob integrity mismatch: '+sha)
                archive.writestr('blobs/'+sha,data)
                included.append(sha)
            if proc.stdout.read(1) or proc.wait():
                raise ValueError('unexpected corpus stream termination')
        finally:
            if proc.poll() is None:
                proc.kill();proc.wait()
            proc.stdout.close()
        index={'schema':1,'candidate':candidate,'scope':'Exact tracked text-source tip snapshots; not all intermediate commits, not semantic acceptance.',
               'snapshots':snapshots,'variants':variants,'included_blobs':included,'omitted_source_blobs':omitted,
               'retention_only_tip':RETENTION_TIP,'delete_authorized':False}
        archive.writestr('index.json',json.dumps(index,ensure_ascii=False,separators=(',',':')).encode('utf8'))
    return {'tip_snapshots':len(snapshots),'unique_text_source_variants':len(variants),'exported_blobs':len(included),
            'omitted_source_blobs':len(omitted),'uncompressed_blob_bytes':total,
            'scope':'Read-only full-tip source evidence; all non-text objects remain indexed, no function or deletion acceptance.'}


def source_corpus_index_for_test(x,y,z):
    aa=['100644','blob','a'*40];bb=['100644','blob','b'*40];cc=['100644','blob','c'*40];bin=['100644','blob','f'*40]
    snapshots={x:{'main.js':aa,'old.zip':bin},y:{'main.js':bb,'old.js':cc,'old.zip':bin},z:{'main.js':aa,'old.js':cc}}
    return source_corpus_index(x,[y,z,RETENTION_TIP],lambda ref:snapshots[ref])


def main():
    p=argparse.ArgumentParser();p.add_argument('--candidate',default='HEAD');p.add_argument('--output',type=Path);p.add_argument('--self-test',action='store_true');p.add_argument('--source-corpus',type=Path);a=p.parse_args()
    self_test()
    if a.self_test:
        return
    if not a.output:
        p.error('--output required')
    candidate=git('rev-parse',a.candidate+'^{commit}').decode().strip()
    inv=json.loads(git('show',candidate+':'+INVENTORY))
    pins={x['name']:x['sha'] for x in inv['branches']}
    if len(pins)!=len(inv['branches']):
        raise ValueError('duplicate recorded refs')
    current={}
    prefix='refs/remotes/origin/'
    for line in git('for-each-ref','--format=%(refname) %(objectname)',prefix).decode().splitlines():
        name,sha=line.split();name=name[len(prefix):]
        if name!='HEAD':current[name]=sha
    if not current:
        raise ValueError('full origin refs missing')
    archive=json.loads(git('show',candidate+':docs/source-audit/V4-BRANCH-ONLY-ASSET-ARCHIVE-B01.json'))
    ledger=json.loads(git('show',candidate+':docs/source-audit/V4-FUNCTION-INHERITANCE-GATE.json'))
    report=audit(candidate,SOURCE,pins,current,archive['rows'],ledger.get('source_comparisons',[]))
    if a.source_corpus:
        report['source_corpus_summary']=write_source_corpus(candidate, report['heads'], a.source_corpus)
    a.output.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    print(json.dumps({k:v for k,v in report.items() if k not in ('refs','heads','pending_path_queue','duplicate_ref_candidates')},ensure_ascii=False))
    counts={}
    for row in report['heads'].values():counts[row['relation']]=counts.get(row['relation'],0)+1
    print(counts)
    if counts.get('BLOCKED'):
        raise SystemExit('branch graph incomplete; no cleanup')
if __name__=='__main__':main()
