#!/usr/bin/env python3
"""Run all tracked root CJS tests independently, preserve exact failures and timeouts."""
import concurrent.futures, json, os, subprocess, time
from pathlib import Path
root=Path(__file__).resolve().parents[1]
files=sorted((root/'tests').glob('*.cjs'))
def run(p):
    start=time.monotonic()
    try:
        x=subprocess.run(['node',str(p.relative_to(root))],cwd=root,capture_output=True,text=True,timeout=25,errors='replace')
        return {'file':p.name,'code':x.returncode,'seconds':round(time.monotonic()-start,2),'output':(x.stdout+'\n'+x.stderr)[-7000:]}
    except subprocess.TimeoutExpired:
        return {'file':p.name,'code':124,'seconds':25,'output':'TIMEOUT'}
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
    results=list(ex.map(run,files))
bad=[x for x in results if x['code']!=0]
out=Path(os.environ.get('RUNNER_TEMP','/tmp'))/'jingsou-original-regression.json'
out.write_text(json.dumps({'total':len(results),'passed':len(results)-len(bad),'failed':len(bad),'results':results},ensure_ascii=False,indent=2),encoding='utf8')
print(f'ORIGINAL REGRESSION: {len(results)-len(bad)}/{len(results)}; failures={len(bad)}',flush=True)
for x in bad:
    lines=x['output'].splitlines()
    print(x['file'],x['code'],next((s[:400] for s in lines if 'Error' in s or 'Assertion' in s),lines[-1][:400] if lines else ''),flush=True)
