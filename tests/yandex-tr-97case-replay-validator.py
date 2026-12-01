import hashlib
import importlib.util
import json
import tempfile
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('yandex97',ROOT/'tools/yandex_tr_97case_replay.py')
mod=importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)

def check(ok,label):
    assert ok,label
    print('PASS',label,flush=True)

with tempfile.TemporaryDirectory() as temp:
    root=Path(temp)
    image_root=root/'images';image_root.mkdir()
    cases=[]
    for i in range(97):
        data=('unit-test-only-image-'+str(i)).encode()
        name=f'case-{i:03}.bin'
        (image_root/name).write_bytes(data)
        cases.append({
            'caseId':f'unit-only-{i:03}',
            'imageFile':name,
            'sha256':hashlib.sha256(data).hexdigest(),
            'region':'yandex-tr',
            'expectedRoute':'https://yandex.com.tr/gorsel/search?rpt=imageview',
            'expectedResultCount':2,
            'expectedGalleryTaskId':f'task-{i}',
            'expectedEngineId':'yandex-tr',
            'historicalOutcome':'unit test only; not a historical case'
        })
    manifest={'format':mod.FORMAT,'version':1,'region':'yandex-tr','cases':cases}
    manifest_path=root/'manifest.json'
    manifest_path.write_text(json.dumps(manifest),encoding='utf-8')
    loaded,checks=mod.load_manifest(manifest_path,image_root)
    check(len(checks)==97 and all(x['status']=='READY' for x in checks),'97-row validator accepts complete test-only fixture corpus')
    receipts=[]
    for i,row in enumerate(cases):
        receipts.append({'caseId':row['caseId'],'status':'completed','uploadAttempts':1,
          'resultRoute':row['expectedRoute'],'tabId':i+1,'documentId':f'doc-{i}',
          'taskId':f'task-{i}','engineId':'yandex-tr','galleryTaskId':f'task-{i}',
          'uniqueCardCount':2,'duplicateUploadCount':0,'duplicateCardCount':0,
          'evidenceRef':f'host-evidence/{i}.json'})
    replay=root/'replay.json'
    replay.write_text(json.dumps({'format':mod.REPLAY_FORMAT,'version':1,'region':'yandex-tr',
      'commitSha':'a'*40,'browserVersion':'Chrome 158','extensionVersion':'4.0.0.25','cases':receipts}),encoding='utf-8')
    report=mod.validate_replay(loaded,checks,replay)
    check(report['counts']=={'PASS':97,'FAIL':0,'BLOCKED':0} and report['accepted'],'all 97 receipt records must pass all identity and duplicate fences')
    receipts[0]['uploadAttempts']=2
    replay.write_text(json.dumps({'format':mod.REPLAY_FORMAT,'version':1,'region':'yandex-tr',
      'commitSha':'a'*40,'browserVersion':'Chrome 158','extensionVersion':'4.0.0.25','cases':receipts}),encoding='utf-8')
    report=mod.validate_replay(loaded,checks,replay)
    check(report['counts']['FAIL']==1 and not report['accepted'],'duplicate upload attempt is a hard failure')
    receipts[0]['uploadAttempts']=True
    replay.write_text(json.dumps({'format':mod.REPLAY_FORMAT,'version':1,'region':'yandex-tr','commitSha':'a'*40,'browserVersion':'Chrome 158','extensionVersion':'4.0.0.25','cases':receipts}),encoding='utf-8')
    report=mod.validate_replay(loaded,checks,replay)
    check(report['counts']['FAIL']==1,'boolean upload counter cannot masquerade as one upload')
    receipts[0]['uploadAttempts']=1
    receipts[0]['uploadAttempts']=1;receipts[0]['resultRoute']='https://yandex.com.tr/wrong'
    replay.write_text(json.dumps({'format':mod.REPLAY_FORMAT,'version':1,'region':'yandex-tr',
      'commitSha':'a'*40,'browserVersion':'Chrome 158','extensionVersion':'4.0.0.25','cases':receipts}),encoding='utf-8')
    report=mod.validate_replay(loaded,checks,replay)
    check(report['counts']['FAIL']==1,'wrong CBIR result route is a hard failure')
    replay.unlink()
    report=mod.validate_replay(loaded,checks,replay)
    check(report['counts']['BLOCKED']==97,'missing Windows Chrome receipts block all cases, never pass')
    (image_root/'case-000.bin').write_bytes(b'tampered')
    loaded,checks=mod.load_manifest(manifest_path,image_root)
    check(checks[0]['status']=='FAIL' and checks[0]['reason']=='ORIGINAL_IMAGE_HASH_MISMATCH','original image byte tampering is detected')
    cases[1]['imageFile']='../escape.bin'
    manifest_path.write_text(json.dumps(manifest),encoding='utf-8')
    try:
        mod.load_manifest(manifest_path,image_root)
        raise AssertionError('path traversal must be rejected')
    except ValueError:
        pass
    check(True,'image path traversal is rejected')
    cases[1]['imageFile']='case-001.bin';cases[2]['caseId']=cases[1]['caseId']
    manifest_path.write_text(json.dumps(manifest),encoding='utf-8')
    try:
        mod.load_manifest(manifest_path,image_root)
        raise AssertionError('duplicate case identity must be rejected')
    except ValueError:
        pass
    check(True,'duplicate historical case identity is rejected')
print('TOTAL 9 PASS; test-only fixtures do not replace the missing original 97-image history pack')
