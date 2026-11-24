#!/usr/bin/env python3
"""Check a full or dist-free source ZIP against the pinned Git blob inventory."""
import argparse
import hashlib
import json
from pathlib import Path
import zipfile

COMMIT = '3bcf8fe9375a5419b61d15b510b2eccc13ee4be7'
TREE = '9a6c3f64a30839701a428924ade4abd93267c000'


def verify(archive, inventory, compact=False):
    if inventory.get('schema') != 'jingsou-pinned-source-v1' or inventory.get('commit') != COMMIT or inventory.get('tree') != TREE:
        raise ValueError('Wrong pinned inventory identity')
    entries = inventory['files']
    if len(entries) != 413 or len({e['path'] for e in entries}) != 413:
        raise ValueError('Incomplete or duplicate inventory')
    expected = {e['path']: e for e in entries if not (compact and e['path'].startswith('dist/'))}
    errors = []
    with zipfile.ZipFile(archive) as z:
        names = [i for i in z.infolist() if not i.is_dir()]
        paths = [i.filename for i in names]
        for path in paths:
            if '\\' in path or path.startswith('/') or any(p in ('', '.', '..') for p in path.split('/')):
                raise ValueError('Unsafe archive path: ' + path)
        if len(paths) != len(set(paths)):
            raise ValueError('Duplicate ZIP entry')
        # GitHub archive adds one common root directory; git archive may not.
        roots = {p.split('/')[0] for p in paths}
        prefix = ''
        if len(roots) == 1 and all('/' in p for p in paths):
            candidate = next(iter(roots)) + '/'
            if sum(p[len(candidate):] in expected for p in paths) > sum(p in expected for p in paths):
                prefix = candidate
        actual = {i.filename[len(prefix):]: i for i in names}
        for path in sorted(expected.keys() - actual.keys()):
            errors.append('MISSING: ' + path)
        for path in sorted(actual.keys() - expected.keys()):
            errors.append('EXTRA: ' + path)
        for path in sorted(expected.keys() & actual.keys()):
            item, info = expected[path], actual[path]
            if info.file_size != item['size']:
                errors.append('SIZE: ' + path)
                continue
            h = hashlib.sha1(('blob %d\0' % info.file_size).encode('ascii'))
            with z.open(info) as stream:
                for chunk in iter(lambda: stream.read(1 << 20), b''):
                    h.update(chunk)
            if h.hexdigest() != item['sha']:
                errors.append('BLOB: ' + path)
    return {'commit': COMMIT, 'tree': TREE, 'scope': 'NO_DIST' if compact else 'FULL', 'expected_files': len(expected), 'actual_files': len(actual), 'errors': errors, 'status': 'SOURCE_BLOBS_MATCH' if not errors else 'SOURCE_MISMATCH', 'installable': False, 'product_tests': 'NOT_RUN', 'independent_review': 'NOT_RUN'}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('archive', type=Path)
    p.add_argument('inventory', type=Path)
    p.add_argument('--no-dist', action='store_true', help='Expect exactly the pinned tree minus historical dist/ files')
    args = p.parse_args()
    report = verify(args.archive, json.loads(args.inventory.read_text(encoding='utf-8')), args.no_dist)
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 1 if report['errors'] else 0


if __name__ == '__main__':
    raise SystemExit(main())
