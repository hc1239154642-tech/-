#!/usr/bin/env python3
"""M144 offline Python/DOM checks plus current focused regression checks, independent of CJS failures.
Explicit allowlist from the original workflow. No live provider calls, private
uploads, or fabricated host receipts. All process outputs and timeouts retained.
"""
import concurrent.futures, hashlib, json, os, subprocess, sys, time
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
TESTS=[
 'm149-host-acceptance-ledger-validator.py',
 'yandex-tr-97case-replay-validator.py',
 'm149-yandex-97-manifest-preparation.py',
 'v4-version-identity.py',
 '104-engine-keyword-result-probe-classification.py',
 '104-engine-keyword-card-detail-classification.py',
 '104-engine-keyword-result-probe-next-classification.py',
 'm147-bookmark-site-search-selection-dom.py',
 'm148-upload-trigger-input-dom.py',
 'm148-trigger-association-evidence-dom.py',
 'r15-s57-s63-learned-upload-dom.py',
 'm146-visual-upload-picker-dom.py',
 'bml-learner-image-bridge-dom.py',
 'bml-custom-upload-form-fence-dom.py',
 'r15-s62-executable-upload-rules.py',
 'r15-s63-site-result-parsers-dom.py',
 'v4-builtin-management-dom.py',
 'main-v4-learner-stage-layout-dom.py',
 'learner-attachments-dom.py',
 'main-v4-batch-product-dom.py',
]
def run(name):
    start=time.monotonic()
    path=ROOT/'tests'/name
    if not path.is_file(): return {'file':name,'code':1,'output':'MISSING_TEST'}
    row={'file':name,'sha256':hashlib.sha256(path.read_bytes()).hexdigest()}
    try:
        p=subprocess.run([sys.executable,str(path)],cwd=ROOT,timeout=120,capture_output=True,text=True,errors='replace')
        row.update(code=p.returncode,output=p.stdout+'\n'+p.stderr)
    except subprocess.TimeoutExpired as e:
        def decode(x): return x.decode('utf-8','replace') if isinstance(x,bytes) else (x or '')
        row.update(code=124,output=decode(e.stdout)+'\n'+decode(e.stderr)+'\nTIMEOUT')
    row['seconds']=round(time.monotonic()-start,2)
    return row
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as ex:
    results=list(ex.map(run,TESTS))
failed=[r for r in results if r['code']]
report={'head':subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip(),'total':len(results),'passed':len(results)-len(failed),'failed':len(failed),'results':results,'scope':'existing M144 offline Python/DOM allowlist; no live website or Windows acceptance'}
out=Path(os.environ.get('RUNNER_TEMP','/tmp'))/'jingsou-original-python-dom.json'
out.write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
for row in results: print('PASS' if not row['code'] else 'FAIL',row['file'],row['code'],flush=True)
print('PYTHON_DOM',report['passed'],'/',report['total'],flush=True)
sys.exit(bool(failed))
