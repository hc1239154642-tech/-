#!/usr/bin/env python3
"""Run the pinned JingSou R3 CI locally; no product installation or release approval.
Requires Python 3.10+, Git, Node 22 and npm; Git authentication is handled by Git.
--snapshot-only requires only Python and Git. It exports SOURCE, not an extension.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import time
import zipfile

REPO = 'https://github.com/hc1239154642-tech/-.git'
BRANCH = 'fix/v1.20.4-keyword-second-search-gallery'
# Product baseline before the diagnostic-only runner probe was added.
COMMIT = '3bcf8fe9375a5419b61d15b510b2eccc13ee4be7'
WORKFLOW = '.github/workflows/v1.20.4-five-issues-regression.yml'
WORKFLOW_BLOB = '1c2682518e2af9b4a46743f732d5201dc3b903c5'
PACKAGE = 'jingsou-1.20.4-R3-test-source.zip'
REQUIRED = {'manifest.json', 'background.js', 'group-management.html',
            'group-settings-transfer.js', 'gallery-evidence-popover.js',
            'gallery-evidence-status.js', 'selected-image-preparer.js',
            'diagnostic-bugchain.js', 'gallery-sidebar-tooltip.js',
            'keyword-result-route-guard.js', 'gallery-keyword-engine-selection.js',
            'gallery-keyword-second-search.js', 'reverse-engine-order.js'}


def demand(condition, message):
    if not condition:
        raise RuntimeError(message)


def sha256(path):
    with Path(path).open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest() if hasattr(hashlib, 'file_digest') else hashlib.sha256(f.read()).hexdigest()


def git_blob(data):
    return hashlib.sha1(b'blob ' + str(len(data)).encode('ascii') + b'\0' + data).hexdigest()


def run(args, cwd, log, env=None):
    args = [str(arg) for arg in args]
    print('> ' + ' '.join(args), flush=True)
    # Never put a PAT in arguments, environment overrides or this script.
    with log.open('ab') as stream:
        stream.write(('\n> ' + ' '.join(args) + '\n').encode('utf-8'))
        stream.flush()
        with subprocess.Popen(args, cwd=str(cwd), env=env, stdout=subprocess.PIPE,
                              stderr=subprocess.STDOUT) as proc:
            for line in iter(proc.stdout.readline, b''):
                stream.write(line)
                stream.flush()
                print(line.decode('utf-8', errors='replace').rstrip(), flush=True)
            rc = proc.wait()
        stream.write(f'\nexit={rc}\n'.encode('ascii'))
    demand(rc == 0, f'Command failed ({rc}): {args[0]}')


def git(cwd, *args):
    return subprocess.check_output(['git', *args], cwd=str(cwd))


def verify_package(root, archive, report_path):
    report = json.loads(report_path.read_text(encoding='utf-8'))
    tree = git(root, 'rev-parse', 'HEAD^{tree}').decode().strip()
    demand(report['source_commit'] == COMMIT, 'Build report commit mismatch')
    demand(report['source_tree'] == tree, 'Build report tree mismatch')
    demand(report['release_channel'] == 'r3' and report['status'] == 'TEST-ONLY', 'Build channel mismatch')
    demand(sha256(archive) == report['sha256'], 'ZIP SHA256 mismatch')
    tracked = {}
    for record in git(root, 'ls-tree', '-r', '-z', '--full-tree', COMMIT).split(b'\0'):
        if record:
            metadata, raw_path = record.split(b'\t', 1)
            mode, kind, blob = metadata.decode('ascii').split()
            if kind == 'blob' and mode in {'100644', '100755'}:
                tracked[raw_path.decode('utf-8')] = blob
    # Use the exact packager's runtime file inclusion policy for completeness.
    import runpy
    policy = runpy.run_path(str(root / 'scripts/build-test-package.py'))
    expected = {p for p in tracked if policy['is_runtime_file'](root / p)} | {'BUILD-IDENTITY.json'}
    with zipfile.ZipFile(archive) as z:
        names = z.namelist()
        demand(len(names) == len(set(names)), 'Duplicate ZIP path')
        demand(set(names) == expected, 'Missing or extraneous runtime files')
        demand(REQUIRED <= set(names), 'Required runtime resources missing')
        demand(z.testzip() is None, 'ZIP CRC check failed')
        identity = json.loads(z.read('BUILD-IDENTITY.json'))
        demand(identity['source_commit'] == COMMIT and identity['source_tree'] == tree and identity['test_only'] is True, 'ZIP source identity mismatch')
        manifest = json.loads(z.read('manifest.json'))
        original = json.loads(git(root, 'show', COMMIT + ':manifest.json'))
        demand(manifest['version'] == '1.20.4' and manifest['name'] == '\u955c\u641c', 'Manifest product mismatch')
        demand(manifest['version_name'] == '1.20.4-r3+test.' + COMMIT[:12], 'Manifest build identity mismatch')
        original['version_name'] = manifest['version_name']
        demand(original == manifest, 'Unexpected manifest changes')
        for name in names:
            if name not in {'manifest.json', 'BUILD-IDENTITY.json'}:
                demand(git_blob(z.read(name)) == tracked.get(name), 'Git blob mismatch: ' + name)
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--repo', default=REPO, help='Existing local Git checkout or the private GitHub clone URL; no changes to original checkout.')
    parser.add_argument('--output', type=Path, default=Path.cwd() / 'JingSou-R3-local-results')
    parser.add_argument('--snapshot-only', action='store_true', help='Export pinned complete SOURCE archive for review; do not build or test.')
    args = parser.parse_args()
    out = args.output.resolve() / ('run-' + time.strftime('%Y%m%d-%H%M%S') + '-' + str(os.getpid()))
    out.mkdir(parents=True, exist_ok=False)
    log = out / 'gate.log'
    state = {'source_commit': COMMIT, 'workflow_blob': WORKFLOW_BLOB,
             'execution': 'LOCAL_NOT_GITHUB_ACTIONS', 'stages': {},
             'independent_review': 'NOT_RUN', 'real_site_acceptance': 'NOT_RUN',
             'release_approval': 'NOT_GRANTED', 'status': 'INCOMPLETE'}
    env = {**os.environ, 'EXPECTED_SOURCE_COMMIT': COMMIT, 'GITHUB_SHA': COMMIT,
           'EXPECTED_SOURCE_REF': BRANCH, 'JINGSOU_RELEASE_CHANNEL': 'r3'}
    try:
        demand(shutil.which('git'), 'Git is required')
        with tempfile.TemporaryDirectory(prefix='jingsou-r3-') as temp:
            temp = Path(temp)
            root = temp / 'source'
            # Local checkout also works; don't modify original working directory.
            local_repo = Path(args.repo)
            demand(local_repo.exists() or args.repo == REPO, 'Use the known GitHub URL or an existing local repository; never pass a token in a URL')
            repo = str(local_repo.resolve()) if local_repo.exists() else REPO
            run(['git', 'clone', '-c', 'core.autocrlf=false', '--no-checkout', repo, root], temp, log, env)
            run(['git', 'checkout', '--detach', COMMIT], root, log, env)
            demand(git(root, 'rev-parse', 'HEAD').decode().strip() == COMMIT, 'Unexpected checkout')
            demand(git_blob((root / WORKFLOW).read_bytes()) == WORKFLOW_BLOB or git(root, 'rev-parse', COMMIT + ':' + WORKFLOW).decode().strip() == WORKFLOW_BLOB, 'CI workflow identity mismatch')
            workflow = git(root, 'show', COMMIT + ':' + WORKFLOW).decode('utf-8')
            state['source_tree'] = git(root, 'rev-parse', 'HEAD^{tree}').decode().strip()
            state['stages']['source_checkout'] = 'PASS'
            if args.snapshot_only:
                snapshot = out / ('JingSou-R3-SOURCE-' + COMMIT[:12] + '.zip')
                run(['git', 'archive', '--format=zip', '--output=' + str(snapshot), COMMIT], root, log, env)
                state['source_archive'] = {'name': snapshot.name, 'sha256': sha256(snapshot)}
                state['status'] = 'SOURCE_ONLY_NOT_INSTALLABLE'
                return 0
            demand(shutil.which('node'), 'Node.js 22 is required')
            npm = shutil.which('npm.cmd') if os.name == 'nt' else shutil.which('npm')
            demand(npm, 'npm is required')
            node_version = subprocess.check_output(['node', '--version'], text=True).strip()
            demand(node_version.startswith('v22.'), 'The pinned CI uses Node 22; found ' + node_version)
            state['node_version'] = node_version
            state['python_version'] = sys.version.split()[0]
            run([sys.executable, '-m', 'json.tool', 'manifest.json'], root, log, env)
            js = [p for p in root.rglob('*.js') if not {'dist', 'vendor', 'node_modules', '.git'}.intersection(p.relative_to(root).parts)]
            for p in sorted(js):
                run(['node', '--check', str(p.relative_to(root))], root, log, env)
            state['stages']['syntax'] = {'status': 'PASS', 'files': len(js)}
            tests = re.findall(r'^\s*node --test (scripts/[A-Za-z0-9_.-]+\.cjs)\s*$', workflow, re.M)
            demand(len(tests) == 26 and len(set(tests)) == 26, f'Unexpected pinned CI test inventory: {len(tests)}')
            state['stages']['node_regression'] = {'status': 'RUNNING', 'passed_scripts': [], 'expected': tests}
            for test in tests:
                run(['node', '--test', test], root, log, env)
                state['stages']['node_regression']['passed_scripts'].append(test)
            state['stages']['node_regression']['status'] = 'PASS'
            run([sys.executable, 'scripts/r3-build-provenance-test.py'], root, log, env)
            state['stages']['packager_provenance_fixture'] = 'PASS'
            build = temp / 'build'
            run([sys.executable, 'scripts/build-test-package.py', '--output', build, '--name', 'jingsou'], root, log, env)
            archive = build / PACKAGE
            report = verify_package(root, archive, build / 'BUILD-REPORT.json')
            state['stages']['package_integrity'] = 'PASS'
            # Independently verify repeat builds are deterministic before smoke.
            second = temp / 'build-repeat'
            run([sys.executable, 'scripts/build-test-package.py', '--output', second, '--name', 'jingsou'], root, log, env)
            demand(sha256(second / PACKAGE) == sha256(archive), 'Repeat build hash differs')
            state['stages']['repeat_build'] = 'PASS'
            playwright = temp / 'playwright'
            run([npm, 'install', '--prefix', playwright, 'playwright@1.57.0'], root, log, env)
            cli = playwright / 'node_modules' / 'playwright' / 'cli.js'
            run(['node', cli, 'install', 'chromium'], root, log, env)
            unpacked = temp / 'unpacked'
            with zipfile.ZipFile(archive) as z:
                z.extractall(unpacked)
            smoke_env = {**env, 'PLAYWRIGHT_ENTRY': (playwright / 'node_modules' / 'playwright' / 'index.mjs').as_uri(),
                         'JINGSOU_UNPACKED_PATH': str(unpacked)}
            run(['node', 'scripts/v1.20.4-five-issues-browser-smoke.mjs'], root, log, smoke_env)
            state['stages']['chromium_mv3_smoke'] = 'PASS'
            # The build remains quarantined for independent review and host tests.
            candidate = out / 'TEST-CANDIDATE-REVIEW-PENDING'
            candidate.mkdir()
            shutil.copy2(archive, candidate / PACKAGE)
            shutil.copy2(build / 'BUILD-REPORT.json', candidate / 'BUILD-REPORT.json')
            state['candidate'] = {'path': str((candidate / PACKAGE).relative_to(out)), 'sha256': report['sha256']}
            state['status'] = 'LOCAL_CI_PASS_INDEPENDENT_REVIEW_PENDING'
            return 0
    except Exception as exc:
        state['status'] = 'BLOCKED'
        state['error'] = str(exc)
        print('BLOCKED: ' + str(exc), file=sys.stderr, flush=True)
        return 1
    finally:
        (out / 'LOCAL-GATE-REPORT.json').write_text(json.dumps(state, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        print('Report: ' + str(out / 'LOCAL-GATE-REPORT.json'), flush=True)


if __name__ == '__main__':
    raise SystemExit(main())
