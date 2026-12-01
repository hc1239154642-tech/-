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

baseline=json.loads((ROOT/'docs/YANDEX-TR-2026-11-26-HISTORICAL-BASELINE.json').read_text(encoding='utf-8'))
check(baseline['historicalRun']['retainedCount']==97 and baseline['historicalRun']['uploadFileInputAcceptedEvents']==4,'immutable historical log records 97 retained results and four upload acceptance events')
check(baseline['historicalRun']['resultRouteUrlCaptured'] is False and baseline['historicalRun']['galleryCardIdentitiesCaptured'] is False,'historical log does not falsely claim exact route or gallery identity evidence')
timeline=baseline.get('historicalTimeline',[])
stages=[x['stage'] for x in timeline]
check(stages.count('UPLOAD_FILE_INPUT_SET')==4 and stages.index('YANDEX_RESULT_ROUTE_OBSERVED')<stages.index('RETRY_ROLLED_BACK') and stages.index('CONTINUATION_PAGE')<stages.index('CONTINUATION_DONE'),'historical timeline preserves four accepted input events, late result-route observation before rollback, and 97-result continuation')
check(next(x for x in timeline if x['stage']=='CONTINUATION_PAGE')['count']==97 and next(x for x in timeline if x['stage']=='CONTINUATION_DONE')['count']==97,'97 results are retained only by the later continuation, not the upload landing');
check(next(x for x in timeline if x['stage']=='UPLOAD_FILE_INPUT_SET' and x.get('attempt')==3)['offsetMs']==552498 and next(x for x in timeline if x['stage']=='YANDEX_RESULT_ROUTE_OBSERVED')['offsetMs']==586606 and next(x for x in timeline if x['stage']=='CONTINUATION_DONE')['offsetMs']==698787,'historical event offsets match the original millisecond timestamps');

with tempfile.TemporaryDirectory() as temp:
    root=Path(temp);images=root/'images';images.mkdir()
    input_bytes=b'i'*418330
    (images/'input.bin').write_bytes(input_bytes)
    cards=[]
    for i in range(97):
        result_bytes=f'result-image-{i}'.encode();result_file=f'result-{i:03}.bin'
        (images/result_file).write_bytes(result_bytes)
        cards.append({'cardKey':hashlib.sha256(f'card-{i}'.encode()).hexdigest(),
                      'imageFile':result_file,'imageSha256':hashlib.sha256(result_bytes).hexdigest()})
    hist={'taskId':mod.HISTORICAL_TASK,'sourceLogSha256':mod.HISTORICAL_LOG_SHA256,
          'retainedCount':97,'failureCount':4,'eventCount':29,'inputBytes':418330,
          'uploadFileInputAcceptedEvents':4,'finalStatus':'done'}
    manifest={'format':mod.FORMAT,'version':1,'region':'yandex-tr','historicalRun':hist,
              'inputImage':{'imageFile':'input.bin','sha256':hashlib.sha256(input_bytes).hexdigest()},
              'resultCards':cards}
    mp=root/'manifest.json';mp.write_text(json.dumps(manifest),encoding='utf-8')
    loaded,baseline=mod.load_manifest(mp,images)
    check(baseline['retainedCount']==97 and baseline['uniqueCardCount']==97,'synthetic fixture manifest represents one input image and 97 fixture result cards')
    row={'status':'completed','uploadHandoffCount':1,'controlledRecoveryCount':0,'resultRoute':'https://yandex.com.tr/images/search?cbir_id=test-only','resultRouteConfirmed':True,
         'tabId':10,'documentId':'document-live-1','taskId':'new-replay-task-1','engineId':'yandex-tr',
         'galleryTaskId':'new-replay-task-1','retainedCount':97,'uniqueCardCount':97,
         'duplicateUploadCount':0,'duplicateCardCount':0,'galleryCards':[{'cardKey':x['cardKey'],'imageSha256':x['imageSha256']} for x in cards],
         'evidenceRef':'windows-chrome/yandex-tr/replay-1.json'}
    rp=root/'receipt.json'
    def write_receipt():
        rp.write_text(json.dumps({'format':mod.REPLAY_FORMAT,'version':1,'region':'yandex-tr',
          'commitSha':'a'*40,'browserVersion':'Chrome 158','extensionVersion':'4.0.0.25','case':row}),encoding='utf-8')
    write_receipt()
    report=mod.validate_replay(loaded,baseline,rp)
    check(report['accepted'] and report['counts']=={'PASS':1,'FAIL':0,'BLOCKED':0},'synthetic receipt fixture matches all 97 fixture card identities and gallery ownership')
    row['resultRouteConfirmed']=False;write_receipt()
    report=mod.validate_replay(loaded,baseline,rp)
    check('RESULT_ROUTE_UNCONFIRMED_OR_WRONG_REGION' in report['reasons'],'result route must be explicitly confirmed by the Yandex TR runtime matcher')
    row['resultRouteConfirmed']=True
    row['uploadHandoffCount']=2;row['controlledRecoveryCount']=1;write_receipt()
    report=mod.validate_replay(loaded,baseline,rp)
    check(report['accepted'],'one explicit controlled recovery is allowed after a stable landing timeout')
    row['uploadHandoffCount']=3;row['controlledRecoveryCount']=2;write_receipt()
    report=mod.validate_replay(loaded,baseline,rp)
    check(report['status']=='FAIL' and 'UPLOAD_HANDOFF_COUNT_OUT_OF_BOUNDS' in report['reasons'],'more than one controlled recovery is rejected')
    row['uploadHandoffCount']=1;row['controlledRecoveryCount']=0;row['galleryTaskId']='other-task';write_receipt()
    report=mod.validate_replay(loaded,baseline,rp)
    check('GALLERY_TASK_OWNERSHIP_MISMATCH' in report['reasons'],'wrong gallery task ownership is rejected')
    row['galleryTaskId']=row['taskId'];row['galleryCards'][0]['imageSha256']='0'*64;write_receipt()
    report=mod.validate_replay(loaded,baseline,rp)
    check('HISTORICAL_GALLERY_IMAGE_HASH_MISMATCH' in report['reasons'],'97 result cards are compared by card identity and image SHA-256, not just count')
    rp.unlink()
    try:
        mod.validate_replay(loaded,baseline,rp)
        raise AssertionError('missing Windows Chrome receipt must block')
    except mod.BlockedInput as exc:
        check(str(exc)=='WINDOWS_CHROME_REPLAY_RECEIPT_MISSING','missing host receipt is BLOCKED')
    missing=root/'missing.json'
    try:
        mod.load_manifest(missing,images)
        raise AssertionError('missing original manifest must block')
    except mod.BlockedInput as exc:
        check(str(exc)=='ORIGINAL_97_RESULT_MANIFEST_MISSING','missing original 97-card identity manifest is BLOCKED')
    manifest['resultCards']=cards[:96];mp.write_text(json.dumps(manifest),encoding='utf-8')
    try:
        mod.load_manifest(mp,images)
        raise AssertionError('missing historical cards must block')
    except mod.BlockedInput as exc:
        check(str(exc)=='HISTORICAL_97_RESULT_CARD_IDENTITIES_MISSING','missing one of the 97 historical result identities is BLOCKED')
    manifest['resultCards']=cards;mp.write_text(json.dumps(manifest),encoding='utf-8')
    missing_result=images/'result-000.bin';saved_result=missing_result.read_bytes();missing_result.unlink()
    try:
        mod.load_manifest(mp,images)
        raise AssertionError('missing original result image must block')
    except mod.BlockedInput as exc:
        check(str(exc).startswith('HISTORICAL_RESULT_IMAGE_MISSING:'),'missing one of the 97 original result images is BLOCKED')
    missing_result.write_bytes(b'tampered-result-image')
    try:
        mod.load_manifest(mp,images)
        raise AssertionError('tampered result image must fail')
    except ValueError as exc:
        check('historical result image SHA-256 mismatch' in str(exc),'historical result image byte tampering is a hard failure')
    missing_result.write_bytes(saved_result)
    (images/'input.bin').write_bytes(b't'*418330);manifest['resultCards']=cards;mp.write_text(json.dumps(manifest),encoding='utf-8')
    try:
        mod.load_manifest(mp,images)
        raise AssertionError('input image hash mismatch must fail')
    except ValueError as exc:
        check('SHA-256 mismatch' in str(exc),'original input image tampering is a hard failure')
print('TOTAL 15 PASS; synthetic validator fixtures only; no original 97-card corpus replay or Windows Chrome acceptance')
