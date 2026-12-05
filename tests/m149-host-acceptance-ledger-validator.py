"""Synthetic receipt contracts only. Nothing here is a real host observation."""
import csv, hashlib, importlib.util, itertools, json, sys, tempfile
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('hostledger',ROOT/'tools/host_acceptance_ledger.py')
mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
expected={'commitSha':'a'*40,'extensionVersion':'4.0.0.28','archiveSha256':'b'*64}
count=0

def check(ok,label):
    global count
    assert ok,label
    count+=1
    print('PASS',label,flush=True)

with tempfile.TemporaryDirectory() as tmp:
    root=Path(tmp);receipts=root/'receipts';receipts.mkdir();out=root/'report.json'
    ledger=ROOT/'docs/M148D-104-ENGINE-AND-BUG22-HOST-ACCEPTANCE.csv'
    with ledger.open(encoding='utf-8-sig',newline='') as f: rows=list(csv.DictReader(f))
    engines=[r for r in rows if r['domain']=='engine'];bugs=[r for r in rows if r['domain']=='bug']
    check(len(engines)==104 and len(bugs)==22,'all 126 original identities retained')
    def proof(name,kind,data):
        (receipts/name).write_bytes(data)
        return {'kind':kind,'path':name,'sha256':hashlib.sha256(data).hexdigest()}
    ev=[proof('fixture-screen.png','screenshot',b'screen'),proof('fixture-trace.json','trace',b'trace')]
    check(mod.evidence_ok(ev,receipts),'two distinct proof kinds and bytes')
    check(not mod.evidence_ok([dict(ev[0],kind='diagnostic'),ev[1]],receipts),'no screenshot')
    check(not mod.evidence_ok([ev[0],dict(ev[0],kind='trace')],receipts),'same path and bytes')
    clone=proof('clone.png','trace',b'screen')
    check(not mod.evidence_ok([ev[0],clone],receipts),'renamed identical bytes')
    check(not mod.evidence_ok([dict(ev[0],path='../outside'),ev[1]],receipts),'path traversal')
    check(not mod.parse_time('2026-12-04'),'date without timezone rejected')
    check(mod.parse_time('2026-12-04T10:00:00+08:00'),'timezone-aware time accepted')
    def write(scope,ident,checks=None):
        prefix=f'{scope}-{ident}'
        row={'format':mod.FORMAT,'version':1,'scope':scope,'id':ident,**expected,
             'browserVersion':'Chrome 158','os':'Windows','browser':'Chrome','observedAt':'2026-12-04T10:00:00Z',
             'evidence':[proof(prefix+'.png','screenshot',(prefix+' screen').encode()),proof(prefix+'.json.trace','trace',(prefix+' trace').encode())],
             'checks':checks or {k:'PASS' for k in (mod.ENGINE_CHECKS if scope=='engine' else mod.BUG_CHECKS)}}
        if scope=='engine': row.update(engineHost='example.test',taskId='task-'+ident,galleryTaskId='task-'+ident,capabilities={'imageUpload':True,'keywordSearch':True})
        else: row.update(reproductionInput='fixture',expectedBehavior='expected',observedBehavior='observed')
        path=receipts/(prefix+'.json');path.write_text(json.dumps(row),encoding='utf-8');return path,row
    for row in rows: write(row['domain'],row['id'])
    def run():
        sys.argv=['host_acceptance_ledger.py','--ledger',str(ledger),'--receipts',str(receipts),'--output',str(out),'--expected-commit',expected['commitSha'],'--expected-extension-version',expected['extensionVersion'],'--expected-archive-sha256',expected['archiveSha256']]
        rc=mod.main();return rc,json.loads(out.read_text(encoding='utf-8'))
    rc,result=run();check(rc==0 and result['structural_pass'] and not result['accepted'] and result['counts']=={'PASS':126,'FAIL':0,'BLOCKED':0},'126 synthetic structures pass but cannot approve host')
    ident=engines[0]['id'];path,good=write('engine',ident)
    def put(row): path.write_text(json.dumps(row),encoding='utf-8')
    def bad(row,label):
        put(row);rc,result=run();check(rc==2 and result['counts']['FAIL']==1 and not result['structural_pass'] and not result['accepted'],label);put(good)
    path.unlink();rc,result=run();check(rc==2 and result['counts']['BLOCKED']==1 and not result['accepted'],'missing receipt blocked and exit nonzero');put(good)
    for bits in itertools.product((False,True),repeat=3):
        wrong={k:v for k,v,bit in zip(expected,('c'*40,'4.0.0.25','d'*64),bits) if bit}
        if wrong: bad(dict(good,**wrong),'candidate mismatch '+','.join(wrong))
    bad(dict(good,observedAt='2026-12-04'),'timezone missing')
    bad(dict(good,evidence=[dict(good['evidence'][0],sha256='0'*64),good['evidence'][1]]),'tampered proof digest')
    bad(dict(good,taskId=True,galleryTaskId=True),'boolean task identities rejected')
    bad(dict(good,checks=dict(good['checks'],upload=[])),'malformed check isolated to receipt')
    bad(dict(good,evidence=[dict(ev[0],kind={}),ev[1]]),'malformed evidence kind isolated to receipt')
    bad(dict(good,galleryTaskId='wrong'),'wrong gallery task')
    other=json.loads((receipts/('engine-'+engines[1]['id']+'.json')).read_text())
    copied=proof('copied-from-other.png','screenshot',(receipts/other['evidence'][0]['path']).read_bytes())
    put(dict(good,evidence=[copied,good['evidence'][1]]));rc,result=run();check(rc==2 and result['counts']['FAIL']==2 and all(x.get('reason')=='HOST_EVIDENCE_REUSED_ACROSS_RECEIPTS' for x in result['results'] if x['status']=='FAIL'),'cross-receipt reuse rejects both, including copied proof');put(good)
    checks=dict(good['checks'],upload='NOT_APPLICABLE',duplicateUpload='NOT_APPLICABLE')
    put(dict(good,checks=checks,capabilities={'imageUpload':False,'keywordSearch':True}));rc,result=run();check(rc==0 and result['structural_pass'] and not result['accepted'],'explicit no-upload capability remains compatible');put(good)
    bad(dict(good,checks=checks),'false N/A claim')
    bugpath,bug=write('bug',bugs[0]['id']);bugpath.write_text(json.dumps(dict(bug,checks=dict(bug['checks'],adjacentRegression='NOT_APPLICABLE'))),encoding='utf-8')
    rc,result=run();check(rc==2 and result['counts']['FAIL']==1 and not result['accepted'],'bug adjacent regression cannot be N/A');write('bug',bugs[0]['id'])
    rc,result=run();check(rc==0 and result['structural_pass'] and not result['accepted'],'clean repeat and review still pending')
print('TOTAL',count,'PASS; synthetic structural evidence contracts, not host acceptance')
