"""Build private TEST-only ZIP from immutable local Git commit, not workspace."""
import argparse, subprocess, json, hashlib, zipfile, posixpath, re
from pathlib import Path
from html.parser import HTMLParser
p=argparse.ArgumentParser();p.add_argument('commit');p.add_argument('output',type=Path);p.add_argument('--baseline',default='baseline/r313',help='Git baseline recorded in the TEST archive');p.add_argument('--recovery',action='store_true',help='Identify a reconstructed R15 development candidate; not the original S56 source');args=p.parse_args()
def git(*a):return subprocess.check_output(['git',*a])
sha=git('rev-parse',args.commit+'^{commit}').decode().strip();tree=git('rev-parse',sha+'^{tree}').decode().strip()
# Historical evidence calculators remain available to development regression tests,
# but are not browser entry points and must not ship with the extension.
DEV_ONLY={'release-gate.js':'JingSouReleaseGate','metrics/ab-comparison.js':'JingSouABMetrics'}
files={}
for name in git('ls-tree','-r','--name-only','-z',sha).decode().split('\0'):
 if name.startswith('research/') and name not in ('research/history.html','research/history-store.js','research/history-ui.js','research/v4-visual-lab/index.html','research/v4-visual-lab/lab.css','research/v4-visual-lab/catalog.js','research/v4-visual-lab/adapter.js','research/v4-visual-lab/expansion.js','research/v4-visual-lab/lab.js'):continue
 if name in DEV_ONLY:continue
 if not name or name.startswith(('docs/','tests/','tools/','.github/',)) or name in ('BUILD-IDENTITY.json','CURRENT-BASELINE.md','AGENTS.md'):continue
 # Ship only recognized runtime assets; repository notes/logs and arbitrary
 # future root files are not implicitly included in the product archive.
 if not (name in ('manifest.json','THIRD_PARTY_NOTICES.md') or name.startswith(('LICENSES/','icons/','models/','vendor/')) or (name.endswith(('.js','.html','.css')) and ('/' not in name or name.startswith(('adapters/','resource/','visual-v4/','metrics/','research/'))))):continue
 files[name]=git('show',sha+':'+name)
assert 'CURRENT-BASELINE.md' not in files, 'session handoff documentation must never ship in the extension ZIP'
# Fail closed if a future browser entry point begins depending on a dev-only module.
for name,data in files.items():
 if name.endswith(('.js','.html','.css','.json')) and not name.startswith(('vendor/','models/','LICENSES/')):
  for path,symbol in DEV_ONLY.items():
   assert posixpath.basename(path).encode() not in data and symbol.encode() not in data, f'{name} references excluded development module {path}'
m=json.loads(files['manifest.json']);assert re.fullmatch(r'\d+(\.\d+){0,3}',m['version']) and all(0<=int(x)<=65535 for x in m['version'].split('.'))
# V4 user-facing version must use the actual manifest version, never a stale label.
from version_identity import validate_display_version
validate_display_version(m)
required=[m['background']['service_worker'],m['action']['default_popup'],m['options_page'],*m['icons'].values(),*m['action']['default_icon'].values(),'THIRD_PARTY_NOTICES.md','LICENSES/Apache-2.0.txt','LICENSES/GPL-3.0.txt','LICENSES/Tabler-MIT.txt','LICENSES/ENGINE-ICON-PROVENANCE.json','LICENSES/DEPENDENCY-PROVENANCE.json','resource/hub.html','research/history.html','research/history-store.js','research/history-ui.js','resource/history-bridge.js']
for c in m.get('content_scripts',[]):required+=c.get('js',[])+c.get('css',[])
class Refs(HTMLParser):
 def __init__(self,name):super().__init__();self.name=name
 def handle_starttag(self,tag,attrs):
  a=dict(attrs);v=(a.get('src') or a.get('data-src')) if tag in ('script','img','iframe') else a.get('href') if tag in ('link','a') else None
  if v and not re.match(r'^(?:[a-zA-Z][a-zA-Z0-9+.-]*:|//|#)',v):required.append(posixpath.normpath(posixpath.join(posixpath.dirname(self.name),v.split('?')[0].split('#')[0])))
for name,data in files.items():
 if name==m['background']['service_worker']:
  # Literal classic worker dependencies, not just the manifest entry point.
  for match in re.finditer(r'\bimportScripts\s*\(([^)]*)\)',data.decode()):
   parts=re.findall(r'["\']([^"\']+)["\']',match.group(1))
   assert parts, 'Unresolved worker importScripts'
   required.extend(posixpath.normpath(posixpath.join(posixpath.dirname(name),v)) for v in parts)
 if name.endswith('.html'):Refs(name).feed(data.decode())
 if name.startswith('models/') and name.endswith('.json'):
  for group in json.loads(data).get('weightsManifest',[]):
   for path in group['paths']:required.append(posixpath.join(posixpath.dirname(name),path))
assert not set(required)-files.keys(),sorted(set(required)-files.keys())
identity={'project':'JingSou','channel':'TEST-ONLY (private development candidate, not host accepted)','version':m['version'],'source_commit':sha,'source_tree':tree,'remote_sync':'NOT_RUN','baseline_commit':git('rev-parse',args.baseline+'^{commit}').decode().strip(),'runtime_files':len(files)+1,'host_acceptance':'NOT_RUN','independent_review':'NOT_RUN','license_review':'BLOCKED for public distribution'}
if args.recovery:
 recovery_base=git('rev-parse','00b5a5112a0e697ced2dc1306d85b01e81eecb7e^{commit}').decode().strip()
 subprocess.check_call(['git','merge-base','--is-ancestor',recovery_base,sha])
 identity.update(channel='R15-Recovery TEST-ONLY (reconstructed source; not original S56 or completed S63)',recovery_base=recovery_base,original_target='17205a938096f6c949713aee1bc80b3e2696c25a',original_target_recovered=False)
files['BUILD-IDENTITY.json']=(json.dumps(identity,ensure_ascii=False,indent=2)+'\n').encode()
with zipfile.ZipFile(args.output,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
 for name,data in sorted(files.items()):
  zi=zipfile.ZipInfo(name,(2026,11,25,0,0,0));zi.compress_type=zipfile.ZIP_DEFLATED;z.writestr(zi,data)
with zipfile.ZipFile(args.output) as z:
 assert z.testzip() is None and set(z.namelist())==set(files)
 assert all(z.read(k)==v for k,v in files.items())
result={**identity,'archive':args.output.name,'bytes':args.output.stat().st_size,'sha256':hashlib.sha256(args.output.read_bytes()).hexdigest(),'reference_checks':len(set(required)),'zip_crc_and_exact_readback':'PASS'}
print(json.dumps(result,ensure_ascii=False,indent=2));args.output.with_suffix('.zip.sha256').write_text(result['sha256']+'  '+args.output.name+'\n')
