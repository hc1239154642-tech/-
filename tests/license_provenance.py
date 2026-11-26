"""Static/source audit, never substitutes for licensing or native approval."""
import hashlib,json,subprocess,math
from pathlib import Path
from PIL import Image
sha=lambda b:hashlib.sha256(b).hexdigest()
blob=lambda b:hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
git=lambda *a:subprocess.check_output(['git',*a])
base='dfd3c1b79a360e993437306750735b60df3b7eb8'
assert blob(Path('LICENSES/Tabler-MIT.txt').read_bytes())=='974db1ac4bf441b79b9d7004206ce934f934d5e0'
rows=json.loads(Path('LICENSES/ENGINE-ICON-PROVENANCE.json').read_text());assert len(rows)==9
assert {r['runtime_path'] for r in rows}=={str(p) for p in Path('icons/engines').glob('*.png')}
for r in rows:
 src=Path(r['source_file']).read_bytes();p=Path(r['runtime_path']);b=p.read_bytes();old=git('show',base+':'+str(p));assert blob(src)==r['source_git_blob'] and sha(src)==r['source_sha256'] and sha(b)==r['new_sha256'] and sha(old)==r['old_sha256'] and b!=old
 with Image.open(p) as im: im.verify()
 import io
 assert Image.open(p).size==Image.open(io.BytesIO(old)).size
 assert r['license']=='MIT'
print('PASS nine source blobs, nine replacements, source/output hashes, dimensions, license text')
a=json.loads(Path('manifest.json').read_text());old=json.loads(git('show',base+':manifest.json'));allow={'version','version_name','description'};assert {k:v for k,v in a.items() if k not in allow}=={k:v for k,v in old.items() if k not in allow}
assert Path('engines.js').read_bytes()==git('show',base+':engines.js')
print('PASS engine mapping and manifest permissions unchanged')
d=json.loads(Path('LICENSES/DEPENDENCY-PROVENANCE.json').read_text());assert d['public_license_gate']=='BLOCKED'
for r in d['components']:
 b=Path(r['path']).read_bytes();assert sha(b)==r['local_sha256'] and b==git('show',base+':'+r['path']) and r['upstream_binary_match']=='NOT_RUN'
assert sum(not r['previous_notice_match'] for r in d['components'])==1
m=json.loads(Path('models/mobilenet/model.json').read_text());assert sum(math.prod(w['shape'])*4 for g in m['weightsManifest'] for w in g['weights'])==sum((Path('models/mobilenet')/p).stat().st_size for g in m['weightsManifest'] for p in g['paths'])
print('PASS five local binaries unchanged, model shard size and unresolved provenance status')
