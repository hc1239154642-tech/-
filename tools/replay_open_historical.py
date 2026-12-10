#!/usr/bin/env python3
"""Replay every unresolved exact test blob; no product restoration or semantic closure."""
import argparse
import concurrent.futures
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import subprocess
import tarfile
import tempfile
import time

LEDGER = 'docs/source-audit/V4-FUNCTION-INHERITANCE-GATE.json'
PRIORITY = ('I09', 'I05', 'I06')

def git(root, *args):
    return subprocess.check_output(['git', '-C', str(root), *args])

def workset(ledger):
    w = ledger['historical_test_replay_workset']
    rows = w['records']
    assert len(rows) == w['latest_local_replay']['counts']['historical_versions']
    keys = set()
    pending = []
    for row in rows:
        p, sha = row['path'], row['legacy_blob']
        assert isinstance(p, str) and re.fullmatch(r'(?:tests|scripts)/[A-Za-z0-9_. /-]+\.cjs', p)
        assert all(x not in ('', '.', '..') for x in p.split('/'))
        assert re.fullmatch(r'[0-9a-f]{40}', sha)
        assert (p, sha) not in keys, 'duplicate historical identity'
        keys.add((p, sha))
        if row['replay_status'] == 'NONZERO_OPEN' and not row.get('local_replay'):
            pending.append({'path': p, 'legacy_blob': sha, 'group': row['group']})
    counts = w['latest_local_replay']['counts']
    assert len(pending) == counts['remaining_without_equivalent_local_replay']
    assert sum(r['group'] in PRIORITY for r in pending) == counts['remaining_priority_versions']
    return sorted(pending, key=lambda r: (PRIORITY.index(r['group']) if r['group'] in PRIORITY else len(PRIORITY), r['path'], r['legacy_blob']))

def sha_blob(data):
    return hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest()

# Exact companion fixtures required by specific archived historical test blobs.
# These are restored only into the isolated replay case, never into active tests or runtime.
HISTORICAL_DEPENDENCIES = {
    ('tests/104-engine-keyword-result-probe-round4-contract.cjs', 'c569d85de353ae19639ed1bb8d17f87e3acc177b'): (
        (
            'tests/104-engine-keyword-result-probe-round4-targets.cjs',
            'docs/legacy/branch-assets-b01/3be45acf6634be13cc45013f205a1b5bdd48b699/tests/104-engine-keyword-result-probe-round4-targets.cjs',
            '3be45acf6634be13cc45013f205a1b5bdd48b699',
        ),
    ),
}

def replay(root, snapshot, row, image, output, index, timeout):
    p, sha = row['path'], row['legacy_blob']
    log = output / f'{index:03d}-{sha}.log'
    result = dict(row, status='NOT_RUN', exit=None, semantic_acceptance='NOT_INFERRED', host_acceptance='NOT_RUN')
    started = time.monotonic()
    try:
        data = git(root, 'cat-file', 'blob', sha)
        if sha_blob(data) != sha:
            raise ValueError('historical blob identity mismatch')
        result['test_sha256'] = hashlib.sha256(data).hexdigest()
        with tempfile.TemporaryDirectory(prefix='jingsou-case-') as folder:
            case = Path(folder) / 'source'
            shutil.copytree(snapshot, case)
            target = case.joinpath(*PurePosixPath(p).parts)
            target.parent.mkdir(parents=True, exist_ok=True)
            if target.is_symlink() or not target.resolve().is_relative_to(case.resolve()):
                raise ValueError('historical path escapes fixture')
            target.write_bytes(data)
            restored_dependencies = []
            for dependency_path, archive_path, dependency_blob in HISTORICAL_DEPENDENCIES.get((p, sha), ()):
                archived = case.joinpath(*PurePosixPath(archive_path).parts)
                destination = case.joinpath(*PurePosixPath(dependency_path).parts)
                if archived.is_symlink() or not archived.resolve().is_relative_to(case.resolve()):
                    raise ValueError('historical dependency archive path escapes fixture')
                if destination.is_symlink() or not destination.resolve().is_relative_to(case.resolve()):
                    raise ValueError('historical dependency destination escapes fixture')
                dependency_data = archived.read_bytes()
                if sha_blob(dependency_data) != dependency_blob:
                    raise ValueError('historical dependency blob identity mismatch: ' + archive_path)
                if destination.exists():
                    raise ValueError('historical dependency destination already exists: ' + dependency_path)
                destination.parent.mkdir(parents=True, exist_ok=True)
                destination.write_bytes(dependency_data)
                restored_dependencies.append({'path': dependency_path, 'blob': dependency_blob})
            result['restored_dependencies'] = restored_dependencies
            # Only the original test and its explicitly pinned historical companions change;
            # other production/fixture files are current. No legacy runtime is restored.
            name = f'jingsou-historical-{os.getpid()}-{index}'
            cmd = ['docker', 'run', '--rm', '--name', name, '--network', 'none', '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges', '--read-only', '--pids-limit', '128', '--memory', '1g', '--cpus', '1', '--user', f'{os.getuid()}:{os.getgid()}', '--tmpfs', '/tmp:rw,nosuid,nodev,size=128m', '--mount', f'type=bind,source={case},target=/work', '-w', '/work', image, 'node', p]
            with log.open('wb') as stream:
                try:
                    proc = subprocess.run(cmd, stdout=stream, stderr=subprocess.STDOUT, timeout=timeout, check=False)
                    result['exit'] = proc.returncode
                    result['status'] = 'RAW_PASS' if proc.returncode == 0 else ('RUNNER_ERROR' if proc.returncode in (125, 126, 127) else 'RAW_NONZERO')
                except subprocess.TimeoutExpired:
                    result['status'] = 'TIMEOUT'
                finally:
                    subprocess.run(['docker', 'rm', '-f', name], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=20, check=False)
    except (OSError, ValueError, subprocess.SubprocessError) as exc:
        result['status'] = 'INFRA_BLOCKED'
        with log.open('ab') as stream:
            stream.write((str(exc)+'\n').encode('utf8', errors='replace'))
    if log.is_file():
        result['log_sha256'] = hashlib.sha256(log.read_bytes()).hexdigest()
        result['log'] = log.name
    result['seconds'] = round(time.monotonic()-started, 3)
    return result

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--image', required=True, help='immutable docker image ID')
    parser.add_argument('--workers', type=int, default=3, choices=(1, 2, 3, 4))
    parser.add_argument('--timeout', type=int, default=60)
    args = parser.parse_args()
    assert re.fullmatch(r'sha256:[0-9a-f]{64}', args.image)
    assert 1 <= args.timeout <= 120
    root = Path(__file__).resolve().parents[1]
    head = git(root, 'rev-parse', 'HEAD').decode().strip()
    tree = git(root, 'rev-parse', 'HEAD^{tree}').decode().strip()
    ledger_bytes = git(root, 'show', f'HEAD:{LEDGER}')
    rows = workset(json.loads(ledger_bytes))
    output = args.output.resolve()
    output.mkdir(parents=True, exist_ok=False)
    results = []
    with tempfile.TemporaryDirectory(prefix='jingsou-current-') as folder:
        snapshot = Path(folder) / 'snapshot'
        snapshot.mkdir()
        archive = Path(folder) / 'source.tar'
        with archive.open('wb') as stream:
            subprocess.run(['git', '-C', str(root), 'archive', head], stdout=stream, check=True)
        with tarfile.open(archive) as tar:
            tar.extractall(snapshot, filter='data')
        indexed = list(enumerate(rows, 1))
        with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as pool:
            # All priority work completes before the remaining domains are started.
            for batch in ([x for x in indexed if x[1]['group'] in PRIORITY], [x for x in indexed if x[1]['group'] not in PRIORITY]):
                for result in pool.map(lambda x: replay(root, snapshot, x[1], args.image, output, x[0], args.timeout), batch):
                    results.append(result)
                    print(result['group'], result['path'], result['legacy_blob'], result['status'], flush=True)
    assert len(results) == len(rows) and {(r['path'], r['legacy_blob']) for r in results} == {(r['path'], r['legacy_blob']) for r in rows}
    summary = {status: sum(r['status'] == status for r in results) for status in sorted({r['status'] for r in results})}
    report = {'schema': 1, 'head': head, 'tree': tree, 'pr_head': os.environ.get('JINGSOU_PR_HEAD'), 'ledger_sha256': hashlib.sha256(ledger_bytes).hexdigest(), 'image': args.image, 'scope': 'exact original tests against current archived tree in isolated no-network containers; no old production/fixture restoration, no semantic or host admission', 'expected': len(rows), 'summary': summary, 'results': results}
    (output / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2)+'\n', encoding='utf8')
    print(json.dumps(summary), flush=True)
    # A raw test failure is evidence, not an infrastructure failure or closure.
    return 1 if any(r['status'] in ('RUNNER_ERROR', 'INFRA_BLOCKED', 'NOT_RUN') for r in results) else 0

if __name__ == '__main__':
    raise SystemExit(main())
