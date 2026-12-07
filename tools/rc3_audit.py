"""Verify a local RC candidate against the immutable commit; never authorize release."""
import argparse, hashlib, json, subprocess, zipfile
from pathlib import Path

def git(*args):return subprocess.check_output(['git',*args])
def strict_json(raw):
    def pairs(items):
        result={}
        for key,value in items:
            if key in result:raise ValueError('DUPLICATE_JSON_KEY '+key)
            result[key]=value
        return result
    return json.loads(raw,object_pairs_hook=pairs)

def audit(path, commit, baseline='75b73aa197f38b853a0c6de48d11734cc051b77b'):
    commit=git('rev-parse',commit+'^{commit}').decode().strip()
    with zipfile.ZipFile(path) as z:
        names=z.namelist()
        if len(names)!=len(set(names)) or z.testzip() is not None:raise ValueError('ZIP_INTEGRITY')
        expected={n for n in git('ls-tree','-r','--name-only','-z',commit).decode().split('\0') if n and not n.startswith(('docs/','tests/','tools/','.github/')) and (not n.startswith('research/') or n in ('research/history.html','research/history-store.js','research/history-ui.js','research/v4-visual-lab/index.html','research/v4-visual-lab/lab.css','research/v4-visual-lab/catalog.js','research/v4-visual-lab/adapter.js','research/v4-visual-lab/expansion.js','research/v4-visual-lab/lab.js'))}
        expected.add('BUILD-IDENTITY.json')
        if set(names)!=expected:raise ValueError('ZIP_FILE_SET')
        for n in expected-{'BUILD-IDENTITY.json'}:
            if z.read(n)!=git('show',commit+':'+n):raise ValueError('SOURCE_MISMATCH '+n)
        identity=strict_json(z.read('BUILD-IDENTITY.json'));m=strict_json(z.read('manifest.json'))
        if identity['source_commit']!=commit or identity['source_tree']!=git('rev-parse',commit+'^{tree}').decode().strip() or identity['version']!=m['version'] or identity['runtime_files']!=len(names):raise ValueError('IDENTITY_MISMATCH')
        expected_identity={'project':'JingSou','channel':'TEST-ONLY (private development candidate, not host accepted)','version':m['version'],'source_commit':commit,'source_tree':git('rev-parse',commit+'^{tree}').decode().strip(),'remote_sync':'NOT_RUN','baseline_commit':'fab426951c65114f642a1bd1debf28f1cc00192b','runtime_files':len(names),'host_acceptance':'NOT_RUN','independent_review':'NOT_RUN','license_review':'BLOCKED for public distribution'}
        if identity!=expected_identity:raise ValueError('FALSE_RELEASE_IDENTITY')
        previous=json.loads(git('show',baseline+':manifest.json'))
        allowed={'version','version_name','description'}
        if {k:v for k,v in m.items() if k not in allowed}!={k:v for k,v in previous.items() if k not in allowed}:raise ValueError('MANIFEST_SCOPE_CHANGE')
    return {'candidate_commit':commit,'runtime_files':len(names),'archive_sha256':hashlib.sha256(Path(path).read_bytes()).hexdigest(),'static_source_identity':'PASS','manifest_permissions_and_other_fields':'UNCHANGED','releaseApproved':False,'decision':'TEST_ONLY_BLOCKED','open_gates':['authorized native extension behavior and actual DOM','native IDB and Web Locks concurrency, 10k persistence and performance','real search providers and real downloads','labeled near-image accuracy','independent adversarial review','public distribution license review','authorized remote synchronization and final release approval']}
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('archive');p.add_argument('commit');a=p.parse_args();print(json.dumps(audit(a.archive,a.commit),indent=2))
