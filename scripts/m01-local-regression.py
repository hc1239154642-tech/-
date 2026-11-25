#!/usr/bin/env python3
"""Local evidence runner. Never approves a release or claims real-host validation."""
import argparse, hashlib, json, pathlib, re, subprocess, sys, shutil

def main():
    p = argparse.ArgumentParser()
    p.add_argument('--commit', required=True)
    p.add_argument('--output', required=True, type=pathlib.Path)
    p.add_argument('--timeout', type=int, default=120)
    a = p.parse_args()
    root = pathlib.Path(__file__).resolve().parents[1]
    def git(*args):
        return subprocess.check_output(['git', *args], cwd=root, text=True).strip()
    if not re.fullmatch('[0-9a-f]{40}', a.commit) or git('rev-parse', 'HEAD') != a.commit:
        raise SystemExit('BLOCKED: wrong source commit')
    if git('status', '--porcelain', '--untracked-files=all', '--ignored'):
        raise SystemExit('BLOCKED: use a clean disposable checkout, including ignored files')
    out = a.output.resolve()
    if out == root or root in out.parents or out.exists():
        raise SystemExit('BLOCKED: output must be a new directory outside checkout')
    if a.timeout < 1 or not shutil.which('node'):
        raise SystemExit('BLOCKED: invalid timeout or missing Node')
    workflow = (root / '.github/workflows/v1.21-m01-source-regression.yml').read_text(encoding='utf-8')
    scripts = re.findall(r'^\s*node --test (scripts/[\w.\-]+\.cjs)\s*$', workflow, re.M)
    if len(scripts) < 35 or len(set(scripts)) != len(scripts):
        raise SystemExit('BLOCKED: incomplete or duplicate CI inventory')
    python_test = 'scripts/r3-build-provenance-test.py'
    if not re.search(r'^\s*python scripts/r3-build-provenance-test\.py\s*$', workflow, re.M):
        raise SystemExit('BLOCKED: missing Python provenance gate')
    for name in scripts + [python_test]:
        if not (root / name).is_file() or not git('ls-files', '--', name):
            raise SystemExit('BLOCKED: missing tracked test ' + name)
    out.mkdir(parents=True)
    tracked = git('ls-files').splitlines()
    syntax = [(['node', '--check', x], x) for x in tracked if x.endswith('.js') and x.split('/')[0] not in {'dist', 'vendor', 'node_modules'}]
    jobs = [([sys.executable, '-m', 'json.tool', 'manifest.json'], 'manifest.json')] + syntax + [(['node', '--test', x], x) for x in scripts] + [([sys.executable, python_test], python_test)]
    report = {'source_commit': a.commit, 'source_tree': git('rev-parse', 'HEAD^{tree}'), 'node': subprocess.check_output(['node', '--version'], text=True).strip(), 'python': sys.version, 'node_script_count': len(scripts), 'results': [], 'status': 'INCOMPLETE', 'releaseApproved': False, 'hostValidation': 'NOT_RUN', 'independentReview': 'NOT_RUN'}
    def save():
        (out / 'REGRESSION-REPORT.json').write_text(json.dumps(report, indent=2), encoding='utf-8')
    save()
    for i, (cmd, name) in enumerate(jobs):
        status, code = 'FAIL', None
        try:
            r = subprocess.run(cmd, cwd=root, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=a.timeout)
            log, code = r.stdout, r.returncode
            status = 'PASS' if code == 0 else 'FAIL'
        except subprocess.TimeoutExpired as e:
            log, status = (e.stdout or b'') + b'\nTIMEOUT\n', 'TIMEOUT'
        except OSError as e:
            log, status = str(e).encode(), 'NOT_RUN'
        filename = f'{i:03d}.log'
        (out / filename).write_bytes(log)
        report['results'].append({'test': name, 'command': cmd, 'status': status, 'exit_code': code, 'log': filename, 'sha256': hashlib.sha256(log).hexdigest()})
        save()
    report['source_unchanged'] = git('rev-parse', 'HEAD') == a.commit and not git('status', '--porcelain', '--untracked-files=all', '--ignored')
    report['status'] = 'PASS_LOCAL' if report['source_unchanged'] and all(x['status'] == 'PASS' for x in report['results']) else 'BLOCKED'
    save()
    return 0 if report['status'] == 'PASS_LOCAL' else 1

if __name__ == '__main__':
    sys.exit(main())
