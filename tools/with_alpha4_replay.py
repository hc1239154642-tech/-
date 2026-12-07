#!/usr/bin/env python3
"""Expose only the original Alpha4 replay objects to a child process.

This is a verified five-object replay fixture, NOT a full historical repository,
not a replacement commit, and not a remote history restoration. No refs or
objects in the checked-out repository are written.
"""
import hashlib
import os
from pathlib import Path
import subprocess
import sys
import tempfile

BASE = 'b8cb5d63cfb4fffa0b25586135d30163c065e736'
ROOT = 'f3c537639245caf643ed3ca0d9e0bcfab1f7bd45'
RESOURCE = 'dc113f32afd05251809778ec5316bfdd031759fa'
CORE = '8c72b7207ea8467cf443253569ba4dc07226dd58'
COLLECTOR = '5ad9e30ebaaabb9faf9b54398c74c18027cd233f'
PACK_SHA256 = 'f4d7d293fe43b107d0b50a50997ef7036d6490c37aba33681aa8f416bcba37f3'
EXPECTED = {BASE:'commit', ROOT:'tree', RESOURCE:'tree', CORE:'blob', COLLECTOR:'blob'}
FIXTURE = Path(__file__).resolve().parents[1] / 'tests/fixtures/alpha4-exact-replay.pack'


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def main(command):
    require(command, 'a replay command is required')
    raw = FIXTURE.read_bytes()
    require(len(raw) == 6965 and hashlib.sha256(raw).hexdigest() == PACK_SHA256,
            'original Alpha4 fixture bytes mismatch')
    # Isolate Git config and object writes from the actual integration checkout.
    env = {k:v for k,v in os.environ.items() if not k.startswith('GIT_')}
    with tempfile.TemporaryDirectory(prefix='jingsou-alpha4-replay-') as tmp:
        repo = Path(tmp) / 'proof.git'
        subprocess.run(['git','init','--bare','--object-format=sha1','-q',str(repo)],env=env,check=True)
        def git(*args, data=None):
            return subprocess.check_output(['git','--git-dir='+str(repo),*args],input=data,env=env)
        git('index-pack','--stdin',data=raw)
        indexes = list((repo/'objects/pack').glob('*.idx'))
        require(len(indexes)==1,'unexpected fixture pack count')
        records = {}
        for line in git('verify-pack','-v',str(indexes[0])).decode('ascii').splitlines():
            parts=line.split()
            if len(parts)>=5 and len(parts[0])==40 and parts[1] in ('commit','tree','blob','tag'):
                records[parts[0]]=parts[1]
        require(records==EXPECTED,'fixture object identities differ')
        for name, oid in [(BASE+'^{tree}',ROOT),(BASE+':resource',RESOURCE),
                          (BASE+':resource/core.js',CORE),(BASE+':resource/collector.js',COLLECTOR)]:
            require(git('rev-parse',name).decode().strip()==oid,'historical path identity mismatch: '+name)
        # Only the child sees these disconnected original objects, without a ref.
        # They intentionally do not contain the entire historical commit graph.
        child = dict(os.environ)
        require(not child.get('GIT_ALTERNATE_OBJECT_DIRECTORIES'), 'refuse nested alternate object stores')
        child['GIT_ALTERNATE_OBJECT_DIRECTORIES'] = str(repo/'objects')
        print('ALPHA4_EXACT_REPLAY_FIXTURE_VERIFIED (5 objects; full history not restored)',flush=True)
        return subprocess.call(command,env=child)


if __name__=='__main__':
    try:
        sys.exit(main(sys.argv[1:]))
    except (OSError,ValueError,subprocess.SubprocessError) as e:
        print('ALPHA4_REPLAY_BLOCKED: '+str(e),file=sys.stderr)
        sys.exit(1)
