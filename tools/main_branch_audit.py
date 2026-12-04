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


def audit(candidate, source, pins, current, archived_rows):
    canonical = tree(source)
    merged = tree(candidate)
    archived = {(r['original'], tuple(merged[r['archive']])) for r in archived_rows
                if r['archive'] in merged and merged[r['archive']][2] == r['blob']}
    ancestors = set(git('rev-list', candidate).decode().splitlines())
    retention = validate_retention(pins,current,ancestors,set(git('rev-list',RETENTION_TIP).decode().splitlines()))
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
    return {'candidate':candidate,'source':source,'recorded_refs':len(pins),'current_refs':len(current),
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
    print('PASS branch path classification, current-candidate comparison, multiple-base union, archive pin and reachability fences')

def main():
    p=argparse.ArgumentParser();p.add_argument('--candidate',default='HEAD');p.add_argument('--output',type=Path);p.add_argument('--self-test',action='store_true');a=p.parse_args()
    if a.self_test:
        self_test();return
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
    print(json.dumps({k:v for k,v in report.items() if k not in ('refs','heads')},ensure_ascii=False))
    counts={}
    for row in report['heads'].values():counts[row['relation']]=counts.get(row['relation'],0)+1
    print(counts)
    if counts.get('BLOCKED'):
        raise SystemExit('branch graph incomplete; no cleanup')
if __name__=='__main__':main()
