"""Classify all R9 literal-host single-line rules; compile only reviewed fixed path prefixes.
No JS execution, regex execution from upstream, network, or automatic enablement.
"""
import argparse,csv,hashlib,json,re
from pathlib import Path
SOURCE_SHA='b520b9e4304c6f126419800233cf47dcd1e23e565bd01f23bc80d0ab104ebf2c'
# Explicit, locally reviewed line+host pins. Matching a grammar alone is not approval.
APPROVED={31485:'cdn.imgchest.com',33526:'wallpaperpulse.com',36199:'www.cartoonmovement.com',38658:'tokkoro.com',42993:'kartinnay-galerey.ru',43789:'pre.aichi.jp',46163:'games.renpy.org',48810:'media.tio.ch',51956:'s3.dexerto.com',55423:'wallpapername.com',64687:'assets.fanart.tv',65626:'coloringhome.com'}
APPROVED.update({41611:'thefamouspeople.com',42660:'images.alwatanvoice.com',42703:'egehaber.com',43119:'analisadaily.com',45155:'nosolocine.es',48574:'lebanonfiles.com'})
HEAD=re.compile(r'^\s*if \((domain(?:_nowww|_nosub)?) === "([a-z0-9.-]+)"\) return src\.replace\(')
LITERAL=re.compile(r'^((?:\\/\+?[a-zA-Z0-9_-]+)+\\/\+?)/, "(/[a-zA-Z0-9_/-]*)"\);\s*$')

def compile_source(raw):
    if hashlib.sha256(raw).hexdigest()!=SOURCE_SHA: raise ValueError('source hash mismatch: review required')
    rows=[]; rules=[]
    for n,line in enumerate(raw.decode('utf-8-sig').splitlines(),1):
        m=HEAD.match(line)
        if not m: continue
        field,host=m.groups(); rhs=line[m.end():]
        lit=LITERAL.fullmatch(rhs[1:]) if rhs.startswith('/') else None
        status='complex-review-only'; src=dst=''
        if lit:
            src=lit[1].replace(r'\/+','/').replace(r'\/','/');dst=lit[2]
            status='literal-path-review-only'
            if re.search(r'(?:thumb|small|medium|preview)',src,re.I): status='size-path-review-only'
        digest=hashlib.sha256(line.encode()).hexdigest()
        if n in APPROVED:
            if host!=APPROVED[n] or status!='size-path-review-only' or field=='domain_nosub' or src==dst or not dst.endswith('/') or dst.startswith(src):raise ValueError(f'approval mismatch {n}')
            # The runtime narrows the upstream rule to an exact root path, known host(s), and a raster filename.
            hosts=[host]+(['www.'+host] if field=='domain_nowww' else [])
            rules.append(dict(id='imu-prefix-'+str(n),sourceLine=n,hosts=hosts,sourcePrefix=src,targetPrefix=dst,lineSha256=digest))
            status='approved-narrow-prefix'
        rows.append(dict(line=n,host=host,host_field=field,classification=status,source_prefix=src,target_prefix=dst,source_line_sha256=digest))
    if set(x['sourceLine'] for x in rules)!=set(APPROVED): raise ValueError('missing approvals')
    return rows,rules

def main():
    p=argparse.ArgumentParser();p.add_argument('source',type=Path);p.add_argument('output',type=Path);a=p.parse_args();a.output.mkdir(parents=True,exist_ok=True)
    rows,rules=compile_source(a.source.read_bytes())
    with (a.output/'imu-rule-classification.csv').open('w',encoding='utf-8-sig',newline='') as f:
        w=csv.DictWriter(f,fieldnames=list(rows[0]));w.writeheader();w.writerows(rows)
    (a.output/'imu-reviewed-prefix-rules.json').write_text(json.dumps(rules,indent=2)+'\n')
    from collections import Counter
    print(json.dumps(dict(source_sha256=SOURCE_SHA,total=len(rows),classes=Counter(x['classification'] for x in rows),compiled=len(rules)),indent=2))
if __name__=='__main__':main()
