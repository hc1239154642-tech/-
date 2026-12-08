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


def audit(candidate, source, pins, current, archived_rows):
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
    aliases = duplicate_ref_candidates(current,retained,lambda name:tracked_ref_references(candidate,name))
    counts = {}
    for entry in queue:
        key = entry['kind']+':'+entry['state']
        counts[key] = counts.get(key,0)+1
    return {'candidate':candidate,'source':source,'recorded_refs':len(pins),'current_refs':len(current),
            'pending_unique_path_blob_counts':counts,'pending_path_queue':queue,'duplicate_ref_candidates':aliases,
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
    print('PASS branch path classification, current-candidate comparison, multiple-base union, archive pin and reachability fences')

def main():
    p=argparse.ArgumentParser();p.add_argument('--candidate',default='HEAD');p.add_argument('--output',type=Path);p.add_argument('--self-test',action='store_true');a=p.parse_args()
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
    report=audit(candidate,SOURCE,pins,current,archive['rows'])
    a.output.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    print(json.dumps({k:v for k,v in report.items() if k not in ('refs','heads','pending_path_queue','duplicate_ref_candidates')},ensure_ascii=False))
    counts={}
    for row in report['heads'].values():counts[row['relation']]=counts.get(row['relation'],0)+1
    print(counts)
    if counts.get('BLOCKED'):
        raise SystemExit('branch graph incomplete; no cleanup')
if __name__=='__main__':main()
