"""Version-aware provenance audit; private asset integrity is not public licensing."""
import hashlib, json, subprocess, tempfile, sys, math
from pathlib import Path
from PIL import Image
root=Path(__file__).resolve().parents[1]
sha=lambda b:hashlib.sha256(b).hexdigest()
git=lambda *a:subprocess.check_output(['git','-C',str(root),*a])
# Preserve every original assertion by executing the unchanged historical test
# on its actual historical source tree, rather than weakening its assumptions.
with tempfile.TemporaryDirectory(prefix='jingsou-rc3-provenance-') as tmp:
    subprocess.run(['git','clone','--quiet','--shared','--no-checkout',str(root),tmp],check=True)
    subprocess.run(['git','-C',tmp,'checkout','--quiet','cb3f7ec'],check=True)
    subprocess.run([sys.executable,'tests/license_provenance.py'],cwd=tmp,check=True)
rows=json.loads((root/'LICENSES/ENGINE-ICON-PROVENANCE.json').read_text())
assert len(rows)==32 and len({r['runtime_path'] for r in rows})==32
assert {r['runtime_path'] for r in rows}=={str(p.relative_to(root)) for p in (root/'icons/engines').glob('*.png')}
# Pin the previously accepted asset identity independently of mutable current metadata.
prior=json.loads(git('show','f48ef1b70cf15669a4ee9f05561e82f74da6f338:LICENSES/ENGINE-ICON-PROVENANCE.json'))
assert rows==prior, 'asset provenance changed; require explicit asset review and update of audit baseline'
for r in rows:
    p=root/r['runtime_path']; b=p.read_bytes()
    assert sha(b)==r['new_sha256'],r['engine']
    assert b==git('show','f48ef1b70cf15669a4ee9f05561e82f74da6f338:'+r['runtime_path']),r['engine']
    with Image.open(p) as im: im.verify()
    assert 'private-host-test' in r['status'] and 'unverified' in r['license'].lower(),r['engine']
    if r['status']=='restored-r312-private-host-test':
        assert sha(git('show','dfd3c1b:'+r['runtime_path']))==r['old_sha256']==r['new_sha256']
    elif r['status'] in ('user-supplied-brand-private-host-test','user-provided-private-host-test'):
        assert r['source_sha256']==r['new_sha256']
    else:
        assert r['status']=='brand-representation-private-host-test'
assert sum(r['status']=='restored-r312-private-host-test' for r in rows)==9
print('PASS current 32 PNGs: byte identity and recorded provenance; NOT public license approval')
a=json.loads((root/'manifest.json').read_text());old=json.loads(git('show','00b5a51:manifest.json'));allow={'version','version_name','description','permissions','optional_permissions'}
# D batch explicitly introduced alarms for user-authorized HD queue wakeups.
expected=list(old['permissions']);expected.insert(expected.index('debugger'),'alarms');expected.remove('debugger')
assert a['permissions']==expected, 'only the documented alarms addition and retired CDP debugger removal are admitted'
assert a['optional_permissions']==old['optional_permissions']+['webNavigation','webRequest'], 'only scoped learning optional permissions are admitted'
assert {k:v for k,v in a.items() if k not in allow}=={k:v for k,v in old.items() if k not in allow}
d=json.loads((root/'LICENSES/DEPENDENCY-PROVENANCE.json').read_text());assert d['public_license_gate']=='BLOCKED'
for r in d['components']:
    b=(root/r['path']).read_bytes();assert sha(b)==r['local_sha256'] and b==git('show','dfd3c1b:'+r['path']) and r['upstream_binary_match']=='NOT_RUN'
assert sum(not r['previous_notice_match'] for r in d['components'])==1
m=json.loads((root/'models/mobilenet/model.json').read_text());assert sum(math.prod(w['shape'])*4 for g in m['weightsManifest'] for w in g['weights'])==sum((root/'models/mobilenet'/p).stat().st_size for g in m['weightsManifest'] for p in g['paths'])
print('PASS current manifest and dependency integrity; public license gate BLOCKED')
