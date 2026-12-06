"""Static candidate audit negative tests; no host execution."""
import sys, tempfile, zipfile, json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from rc3_audit import audit
source=Path(sys.argv[1]);commit=sys.argv[2]
assert audit(source,commit)['releaseApproved'] is False
print('PASS actual candidate remains blocked')
with zipfile.ZipFile(source) as z: files={n:z.read(n) for n in z.namelist()}
with tempfile.TemporaryDirectory() as tmp:
    for name,modify,reason in [
        ('missing file',lambda f:f.pop('background.js'),'ZIP_FILE_SET'),
        ('extra file',lambda f:f.update({'unexpected.js':b''}),'ZIP_FILE_SET'),
        ('modified runtime',lambda f:f.update({'gallery.js':f['gallery.js']+b'\n// changed'}),'SOURCE_MISMATCH'),
        ('false host success',lambda f:f.update({'BUILD-IDENTITY.json':json.dumps({**json.loads(f['BUILD-IDENTITY.json']),'host_acceptance':'PASS'}).encode()}),'FALSE_RELEASE_IDENTITY'),
        ('wrong tree identity',lambda f:f.update({'BUILD-IDENTITY.json':json.dumps({**json.loads(f['BUILD-IDENTITY.json']),'source_tree':'0'*40}).encode()}),'IDENTITY_MISMATCH'),
        ('false remote sync',lambda f:f.update({'BUILD-IDENTITY.json':json.dumps({**json.loads(f['BUILD-IDENTITY.json']),'remote_sync':'PASS'}).encode()}),'FALSE_RELEASE_IDENTITY'),
        ('wrong project',lambda f:f.update({'BUILD-IDENTITY.json':json.dumps({**json.loads(f['BUILD-IDENTITY.json']),'project':'Other'}).encode()}),'FALSE_RELEASE_IDENTITY'),
        ('wrong baseline',lambda f:f.update({'BUILD-IDENTITY.json':json.dumps({**json.loads(f['BUILD-IDENTITY.json']),'baseline_commit':'0'*40}).encode()}),'FALSE_RELEASE_IDENTITY'),
        ('unrecognized approval field',lambda f:f.update({'BUILD-IDENTITY.json':json.dumps({**json.loads(f['BUILD-IDENTITY.json']),'releaseApproved':True}).encode()}),'FALSE_RELEASE_IDENTITY'),
        ('duplicate identity key',lambda f:f.update({'BUILD-IDENTITY.json':f['BUILD-IDENTITY.json'].replace(b'{',b'{"remote_sync":"PASS",',1)}),'DUPLICATE_JSON_KEY'),
        ('wrong runtime count',lambda f:f.update({'BUILD-IDENTITY.json':json.dumps({**json.loads(f['BUILD-IDENTITY.json']),'runtime_files':1}).encode()}),'IDENTITY_MISMATCH'),
    ]:
        copy=files.copy();modify(copy);p=Path(tmp)/'altered.zip'
        with zipfile.ZipFile(p,'w',zipfile.ZIP_STORED) as z:
            for k,v in copy.items():z.writestr(k,v)
        try:audit(p,commit)
        except ValueError as e:assert reason in str(e),str(e)
        else:raise AssertionError('false pass: '+name)
        print('PASS '+name)
print('TOTAL 12')
