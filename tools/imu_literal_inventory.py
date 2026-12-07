"""Offline inventory of exact-host, single-line src.replace rules; NEVER executes JS.
Candidate research only: regex semantics, legal access and site roles are not certified.
"""
import argparse,csv,hashlib,json,re
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('source',type=Path);p.add_argument('output',type=Path);args=p.parse_args()
raw=args.source.read_bytes();lines=raw.decode('utf-8-sig').splitlines();pattern=re.compile(r'^\s*if \((domain(?:_nowww|_nosub)?) === "([a-z0-9.-]+)"\) return src\.replace\(')
rows=[]
for n,line in enumerate(lines,1):
 m=pattern.match(line)
 if m:rows.append({'line':n,'host_field':m[1],'host_literal':m[2],'status':'REVIEW_ONLY','source_line_sha256':hashlib.sha256(line.encode()).hexdigest()})
with args.output.open('w',encoding='utf-8',newline='') as f:
 w=csv.DictWriter(f,fieldnames=['line','host_field','host_literal','status','source_line_sha256']);w.writeheader();w.writerows(rows)
print(json.dumps({'source_sha256':hashlib.sha256(raw).hexdigest(),'matching_source_lines':len(rows),'distinct_host_literals':len(set(r['host_literal'] for r in rows)),'status':'REVIEW_ONLY; no network or executable conversion'},indent=2))
