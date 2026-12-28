"""Offline review index. No domain is contacted or approved by this script."""
import argparse, ctypes, ctypes.util, csv, hashlib, json, re
from pathlib import Path
from build_gate_checks import require
p=argparse.ArgumentParser();p.add_argument('source',type=Path);p.add_argument('inventory',type=Path);p.add_argument('output',type=Path);a=p.parse_args()
source=a.source.read_bytes();inv=json.loads(a.inventory.read_text());require(hashlib.sha256(source).hexdigest()==inv['sha256'], 'source SHA-256 mismatch');lines=source.decode().split('\n')
lib=ctypes.CDLL(ctypes.util.find_library('psl'));lib.psl_builtin.restype=ctypes.c_void_p;lib.psl_registrable_domain.argtypes=[ctypes.c_void_p,ctypes.c_char_p];lib.psl_registrable_domain.restype=ctypes.c_char_p;lib.psl_get_version.restype=ctypes.c_char_p;ctx=lib.psl_builtin()
# Runtime catalogue explicitly maps known aliases; registrable-domain grouping alone is not a brand relation.
import subprocess
curated=json.loads(subprocess.check_output(['node','-e','console.log(JSON.stringify(require("./imu-discovery").catalog))'],cwd=Path(__file__).resolve().parents[1]));known={r['sourceHost']:r for r in curated};seen=set();counts={};groups=set();a.output.mkdir(parents=True,exist_ok=True)
with (a.output/'imu-classified-hosts.csv').open('w',encoding='utf-8-sig',newline='') as f:
 w=csv.writer(f);w.writerow(['literal_host','registrable_domain_hint','review_class','platform_candidate','source_lines','network_verified'])
 for r in inv['hosts']:
  h=r['host'].lower().rstrip('.');require(h not in seen, 'duplicate inventory host: '+h);seen.add(h);refs=r['line_references'];require(bool(refs) and all(1<=i<=len(lines) and h in lines[i-1].lower() for i in refs), 'invalid inventory line references: '+h)
  domain=lib.psl_registrable_domain(ctx,h.encode());domain=domain.decode() if domain else '';groups.add(domain or h)
  label=h.split('.')[0];kind='unclassified';name=''
  if h in known:kind='curated-platform-lead';name=known[h]['name']
  elif re.match(r'^(?:cdn|static|assets?|images?|imgs?|media|thumbs?|photos?|i|api)[-0-9]*$',label) and h!=domain:kind='infrastructure-hint'
  elif not domain:kind='unresolved-suffix'
  counts[kind]=counts.get(kind,0)+1;w.writerow([h,domain,kind,name,';'.join(map(str,refs)),'NOT_RUN'])
for r in curated:require(r['sourceHost'] in seen and isinstance(r['line'],int) and 1<=r['line']<=len(lines) and ('"'+r['sourceHost']+'"') in lines[r['line']-1], 'curated source reference mismatch: '+r['sourceHost'])
summary={'source_sha256':inv['sha256'],'literal_count':len(seen),'registrable_domain_hints':len(groups),'libpsl_version':lib.psl_get_version().decode(),'review_classes':counts,'verified_search_sites':0,'note':'Heuristic labels only. Grouping is not ownership, safety, availability or search capability. All unreviewed domains stay isolated.'}
(a.output/'imu-classified-summary.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n');print(json.dumps(summary,ensure_ascii=False))
