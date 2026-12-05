#!/usr/bin/env bash
# GitHub Codespaces online compact runtime builder for immutable JingSou R3.
set -Eeuo pipefail
SHA=118f83ccf66aec8593a7fe555a523efabe763625
TAG=v1.21-m01-m08-r3-dev
REPO=hc1239154642-tech/-
REGRESS=0; PUBLISH=0
for arg in "$@"; do
 case "$arg" in
 --run-regression) REGRESS=1;;
 --publish) PUBLISH=1;;
 --help|-h) echo 'Usage: bash scripts/online-build-r3.sh [--run-regression] [--publish]'; exit 0;;
 *) echo "Invalid argument: $arg" >&2; exit 2;;
 esac
done
for cmd in git python3; do command -v "$cmd" >/dev/null || { echo "Missing $cmd" >&2; exit 2; }; done
if ((REGRESS)); then command -v node >/dev/null || { echo 'Missing node' >&2; exit 2; }; fi
if ((PUBLISH)); then
 ((REGRESS)) || { echo 'Publishing requires --run-regression' >&2; exit 2; }
 command -v gh >/dev/null || { echo 'Missing gh CLI' >&2; exit 2; }
 gh auth status >/dev/null || { echo 'gh auth is unavailable' >&2; exit 2; }
fi
ROOT="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
OUT="$ROOT/r3-runtime-out"; mkdir -p "$OUT"
WORK="$(mktemp -d)"
cleanup() { git -C "$ROOT" worktree remove --force "$WORK/source" >/dev/null 2>&1 || :; rm -rf "$WORK"; }
trap cleanup EXIT
if ! git -C "$ROOT" cat-file -e "$SHA^{commit}" 2>/dev/null; then
 git -C "$ROOT" fetch --no-tags origin "$SHA"
fi
git -C "$ROOT" cat-file -e "$SHA^{commit}"
git -C "$ROOT" worktree add --detach "$WORK/source" "$SHA"
test "$(git -C "$WORK/source" rev-parse HEAD)" = "$SHA" || { echo 'Source SHA mismatch' >&2; exit 1; }
TREE="$(git -C "$WORK/source" rev-parse 'HEAD^{tree}')"
export EXPECTED_SOURCE_COMMIT="$SHA" JINGSOU_RELEASE_CHANNEL=r3
export JINGSOU_TEST_REPORT_DIR="$OUT/regression-evidence"
REGRESSION=NOT_RUN
if ((REGRESS)); then
 (cd "$WORK/source"; node scripts/run-v1.21-full-regression.cjs)
 (cd "$WORK/source"; python3 scripts/r3-build-provenance-test.py)
 REGRESSION=PASS_LOCAL
fi
python3 "$WORK/source/scripts/build-test-package.py" --output "$WORK/build" --name jingsou-m08 --module M08
python3 - "$WORK/build" "$OUT" "$SHA" "$TREE" "$REGRESSION" <<'PY'
import sys, pathlib, json, hashlib, zipfile, shutil
build,out,sha,tree,regression=pathlib.Path(sys.argv[1]),pathlib.Path(sys.argv[2]),*sys.argv[3:]
report=json.loads((build/'BUILD-REPORT.json').read_text(encoding='utf8'))
assert report['source_commit']==sha and report['source_tree']==tree
assert report['module']=='M08' and report['release_channel']=='r3' and report['status']=='TEST-ONLY'
source=build/report['archive']
digest=hashlib.sha256(source.read_bytes()).hexdigest()
assert digest==report['sha256']
with zipfile.ZipFile(source) as z:
 paths=z.namelist()
 assert z.testzip() is None and len(paths)==len(set(paths))
 for f in ('manifest.json','background.js','popup.html','options.html','gallery.html','vendor/tf.min.js','models/mobilenet/model.json','models/mobilenet/group1-shard1of2.bin','models/mobilenet/group1-shard2of2.bin','BUILD-IDENTITY.json'):
  assert f in paths, 'missing runtime file: '+f
 assert not any(x.startswith(('scripts/','dist/','docs/','.github/')) for x in paths)
 m=json.loads(z.read('manifest.json')); identity=json.loads(z.read('BUILD-IDENTITY.json'))
 assert m['manifest_version']==3 and identity['source_commit']==sha
 assert len(paths)==report['included_files']
name='JingSou-v1.21-M01-M08-R3-TEST-ONLY.zip'
shutil.copy2(source,out/name)
result={'source_commit':sha,'source_tree':tree,'status':'TEST_ONLY','manifest_version':report['version'],'file_count':len(paths),'sha256':digest,'local_regression':regression,'host_browser_acceptance':'NOT_TESTED','zip_name':name}
(out/'BUILD-REPORT-R3.json').write_text(json.dumps(result,indent=2,ensure_ascii=False)+'\n',encoding='utf8')
(out/'SHA256SUMS.txt').write_text(digest+' *'+name+'\n',encoding='ascii')
print(json.dumps(result,indent=2,ensure_ascii=False))
PY
if ((PUBLISH)); then
 if gh release view "$TAG" --repo "$REPO" >/dev/null 2>&1; then
  echo 'Refusing to overwrite an existing release tag' >&2; exit 3
 fi
 gh release create "$TAG" "$OUT/JingSou-v1.21-M01-M08-R3-TEST-ONLY.zip" "$OUT/BUILD-REPORT-R3.json" "$OUT/SHA256SUMS.txt" --repo "$REPO" --target "$SHA" --title 'JingSou M01-M08 R3 DEV TEST-ONLY ZIP' --notes "Source $SHA. Local source regression PASS; Chrome/Edge real-host and real-site tests NOT_RUN. Not stable. Manifest version is 1.20.4." --prerelease
 echo "GitHub Pre-release: https://github.com/$REPO/releases/tag/$TAG"
fi
echo "Verified ZIP: $OUT/JingSou-v1.21-M01-M08-R3-TEST-ONLY.zip"
echo "Report: $OUT/BUILD-REPORT-R3.json"
echo "SHA256: $OUT/SHA256SUMS.txt"
