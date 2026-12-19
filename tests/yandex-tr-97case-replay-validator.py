import hashlib,importlib.util,json,tempfile,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
spec=importlib.util.spec_from_file_location('yandex97',ROOT/'tools/yandex_tr_97case_replay.py')
mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
def check(ok,label):
    if not ok:raise AssertionError(label)
    print('PASS',label,flush=True)
baseline_log=json.loads((ROOT/'docs/YANDEX-TR-2026-11-26-HISTORICAL-BASELINE.json').read_text(encoding='utf-8'))
check(baseline_log['historicalRun']['retainedCount']==97 and baseline_log['historicalRun']['uploadFileInputAcceptedEvents']==4,'immutable historical log preserved')
check(baseline_log['historicalRun']['resultRouteUrlCaptured'] is False and baseline_log['historicalRun']['galleryCardIdentitiesCaptured'] is False,'historical evidence not overstated')
with tempfile.TemporaryDirectory() as temp:
    root=Path(temp);images=root/'images';images.mkdir()
    raw_input=b'i'*418330;(images/'input.bin').write_bytes(raw_input)
    cards=[]
    for i in range(97):
        raw=('result-image-%d'%i).encode();name='result-%03d.bin'%i;(images/name).write_bytes(raw)
        cards.append({'cardKey':hashlib.sha256(('card-%d'%i).encode()).hexdigest(),'imageFile':name,'imageSha256':hashlib.sha256(raw).hexdigest()})
    hist={'taskId':mod.HISTORICAL_TASK,'sourceLogSha256':mod.HISTORICAL_LOG_SHA256,'retainedCount':97,'failureCount':4,'eventCount':29,'inputBytes':418330,'uploadFileInputAcceptedEvents':4,'finalStatus':'done'}
    manifest={'format':mod.FORMAT,'version':1,'region':'yandex-tr','historicalRun':hist,'inputImage':{'imageFile':'input.bin','sha256':hashlib.sha256(raw_input).hexdigest()},'resultCards':cards}
    mp=root/'manifest.json';mp.write_text(json.dumps(manifest),encoding='utf-8')
    loaded,base=mod.load_manifest(mp,images)
    check(base['retainedCount']==97 and len(base['sourcePaths'])==98,'all 97 images and input path are contained')
    ev=root/'evidence';ev.mkdir();shot=ev/'shot.png';shot.write_bytes(b'screenshot bytes');trace=ev/'trace.log';trace.write_bytes(b'diagnostic bytes')
    row={'status':'completed','uploadHandoffCount':1,'controlledRecoveryCount':0,'resultRoute':'https://yandex.com.tr/images/search?cbir_id=fixture','resultRouteConfirmed':True,'tabId':10,'documentId':'document-live-1','taskId':'new-task-1','engineId':'yandex-tr','galleryTaskId':'new-task-1','retainedCount':97,'uniqueCardCount':97,'duplicateUploadCount':0,'duplicateCardCount':0,'galleryCards':[{'cardKey':x['cardKey'],'imageSha256':x['imageSha256']} for x in cards],'evidenceRef':'evidence/','uploadInputSha256':manifest['inputImage']['sha256'],'evidence':[{'kind':'screenshot','path':'evidence/shot.png','sha256':hashlib.sha256(shot.read_bytes()).hexdigest()},{'kind':'diagnostic','path':'evidence/trace.log','sha256':hashlib.sha256(trace.read_bytes()).hexdigest()}]}
    archive=root/'candidate.zip';archive.write_bytes(b'synthetic candidate archive');archive_sha=hashlib.sha256(archive.read_bytes()).hexdigest()
    receipt=root/'receipt.json';expected_commit='a'*40
    payload={'format':mod.REPLAY_FORMAT,'version':2,'region':'yandex-tr','commitSha':expected_commit,'archiveSha256':archive_sha,'hostPlatform':'Windows','browserName':'Chrome','browserVersion':'Chrome 142','extensionVersion':'4.0.0.28','runAt':'2026-12-12T09:00:00+08:00','case':row}
    def write():receipt.write_text(json.dumps(payload),encoding='utf-8')
    def validate():return mod.validate_replay(loaded,base,receipt,archive,expected_commit,'4.0.0.28',archive_sha,'Chrome 142')
    write();report=validate()
    check(report['status']=='PASS' and report['accepted'] is False and report['manualReviewRequired'],'structure PASS never auto-accepts real host replay')
    payload['case']['uploadInputSha256']='0'*64;write();check('UPLOAD_INPUT_SHA256_MISMATCH' in validate()['reasons'],'uploaded input SHA is bound to original input')
    payload['case']['uploadInputSha256']=manifest['inputImage']['sha256'];payload['commitSha']='b'*40;write()
    try:validate();raise AssertionError('wrong commit accepted')
    except ValueError as exc:check('REPLAY_CANDIDATE_COMMIT_MISMATCH' in str(exc),'candidate commit exact binding')
    payload['commitSha']=expected_commit;payload['archiveSha256']='0'*64;write()
    try:validate();raise AssertionError('wrong archive accepted')
    except ValueError as exc:check('REPLAY_CANDIDATE_ARCHIVE_SHA256_MISMATCH' in str(exc),'archive SHA exact binding')
    payload['archiveSha256']=archive_sha;payload['hostPlatform']='Linux';write()
    try:validate();raise AssertionError('wrong host accepted')
    except ValueError as exc:check('REPLAY_HOST_PLATFORM_OR_BROWSER_MISMATCH' in str(exc),'Windows Chrome category required')
    payload['hostPlatform']='Windows';payload['runAt']='2026-12-12T09:00:00';write()
    try:validate();raise AssertionError('naive timestamp accepted')
    except ValueError as exc:check('REPLAY_RUN_AT_MUST_BE_TIMEZONE_AWARE' in str(exc),'runAt timezone required')
    payload['runAt']='2026-12-12T09:00:00+08:00';payload['case']['evidence'][0]['sha256']='0'*64;write()
    try:validate();raise AssertionError('tampered evidence accepted')
    except ValueError as exc:check('HOST_EVIDENCE_SHA256_MISMATCH' in str(exc),'evidence file digest verified')
    payload['case']['evidence'][0]['sha256']=hashlib.sha256(shot.read_bytes()).hexdigest();payload['case']['evidence'][0]['path']='missing.png';write()
    try:validate();raise AssertionError('missing evidence accepted')
    except mod.BlockedInput as exc:check('HOST_EVIDENCE_FILE_MISSING' in str(exc),'missing evidence BLOCKED')
    payload['case']['evidence'][0]['path']='evidence/shot.png';payload['case']['resultRouteConfirmed']=False;write()
    check('RESULT_ROUTE_UNCONFIRMED_OR_WRONG_REGION' in validate()['reasons'],'TR route requires runtime confirmation')
    payload['case']['resultRouteConfirmed']=True;payload['case']['uploadHandoffCount']=2;payload['case']['controlledRecoveryCount']=1;write()
    check(validate()['status']=='PASS','one controlled recovery remains allowed')
    payload['case']['uploadHandoffCount']=1;payload['case']['controlledRecoveryCount']=0
    payload['case']['duplicateUploadCount']=1;write()
    check('DUPLICATE_UPLOAD' in validate()['reasons'],'duplicate upload is rejected');payload['case']['duplicateUploadCount']=0
    payload['case']['galleryCards'][0]['imageSha256']='0'*64;write()
    check('HISTORICAL_GALLERY_IMAGE_HASH_MISMATCH' in validate()['reasons'],'wrong gallery image bytes are rejected')
    payload['case']['galleryCards'][0]['imageSha256']=cards[0]['imageSha256']
    payload['case']['resultRoute']='https://yandex.com/images/search';write()
    check('RESULT_ROUTE_UNCONFIRMED_OR_WRONG_REGION' in validate()['reasons'],'non-TR result route is rejected')
    payload['case']['resultRoute']='https://yandex.com.tr/images/search?cbir_id=fixture'
    payload['case']['taskId']=mod.HISTORICAL_TASK;payload['case']['galleryTaskId']=mod.HISTORICAL_TASK;write()
    check('NEW_REPLAY_TASK_ID_INVALID' in validate()['reasons'],'historical task cannot be reused for a replay')
    payload['case']['taskId']='new-task-1';payload['case']['galleryTaskId']='new-task-1'
    payload['case']['tabId']=0;write()
    check('TAB_DOCUMENT_ID_MISSING' in validate()['reasons'],'invalid tab/document identity is rejected')
    payload['case']['tabId']=10;payload['case']['uniqueCardCount']=96;write()
    check('UNIQUE_CARD_COUNT_MISMATCH' in validate()['reasons'],'unique card count is exact')
    payload['case']['uniqueCardCount']=97;payload['case']['duplicateCardCount']=1;write()
    check('DUPLICATE_CARD_COUNT_MISMATCH' in validate()['reasons'],'duplicate card count is exact')
    payload['case']['duplicateCardCount']=0
    payload['case']['uploadHandoffCount']=3;payload['case']['controlledRecoveryCount']=2;write()
    check('UPLOAD_HANDOFF_COUNT_OUT_OF_BOUNDS' in validate()['reasons'],'excess recovery rejected')
    payload['case']['uploadHandoffCount']=1;payload['case']['controlledRecoveryCount']=0;payload['case']['galleryTaskId']='other-task';write()
    check('GALLERY_TASK_OWNERSHIP_MISMATCH' in validate()['reasons'],'wrong gallery task rejected')
    inputs=[mp,receipt,archive,images/'input.bin']+[(images/x['imageFile']) for x in cards]+[shot,trace]
    for protected_path in inputs:
        before=protected_path.read_bytes()
        saved_argv=sys.argv[:]
        try:
            sys.argv=['replay','--manifest',str(mp),'--images-root',str(images),'--receipt',str(receipt),'--archive',str(archive),
              '--expected-commit',expected_commit,'--expected-extension-version','4.0.0.28','--expected-archive-sha256',archive_sha,
              '--browser-version','Chrome 142','--output',str(protected_path)]
            try:mod.main();raise AssertionError('CLI must refuse output over input '+protected_path.name)
            except ValueError as exc:check('OUTPUT_OVERLAPS_INPUT' in str(exc),'replay CLI rejects output/input collision: '+protected_path.name)
        finally:sys.argv=saved_argv
        check(protected_path.read_bytes()==before,'source bytes preserved after replay CLI collision: '+protected_path.name)
    outside=root/'outside.bin';outside.write_bytes(b'outside');link=images/'escape.bin'
    try:
        link.symlink_to(outside);manifest['resultCards'][0]['imageFile']='escape.bin';mp.write_text(json.dumps(manifest),encoding='utf-8')
        try:mod.load_manifest(mp,images);raise AssertionError('outside symlink accepted')
        except ValueError as exc:check('INPUT_PATH_ESCAPES_ROOT' in str(exc),'result symlink escape rejected')
    except (OSError,NotImplementedError):check(True,'symlink test unavailable on runner')
    try:mod.load_manifest(root/'missing.json',images);raise AssertionError('missing manifest accepted')
    except mod.BlockedInput as exc:check(str(exc)=='ORIGINAL_97_RESULT_MANIFEST_MISSING','missing original manifest remains BLOCKED')
print('PASS; synthetic receipt only; original 97-card corpus and Windows Chrome remain NOT_RUN')
