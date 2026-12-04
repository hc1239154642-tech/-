#!/usr/bin/env python3
"""Keep TEST ZIP build, identity verification and uploaded artifact paths identical."""
import re
from pathlib import Path

workflow = Path(".github/workflows/jingsou-m144-regression.yml").read_text(encoding="utf-8")
build = re.search(r'(?m)^\s*python tools/build_alpha\.py "\$GITHUB_SHA" "\$RUNNER_TEMP/([^"]+)"', workflow)
verify = re.search(r'(?m)^\s*python tests/build-archive-identity\.py "\$RUNNER_TEMP/([^"]+)" "\$GITHUB_SHA"', workflow)
assert build and verify, "build and exact-commit identity verification commands must both exist"
assert build.group(1) == verify.group(1), (build.group(1), verify.group(1))

block = re.search(r'(?ms)^\s*- name: Upload verified Windows Chrome TEST package \(not a release\)\s*\n(.*?)(?=^\s*- name:|\Z)', workflow)
assert block, "Windows Chrome TEST artifact upload step missing"
artifact = re.search(r'(?m)^\s*name:\s*(jingsou-m151-windows-chrome-test-\$\{\{ github\.sha \}\})\s*$', block.group(1))
paths = re.findall(r'(?m)^\s*\$\{\{ runner\.temp \}\}/([^\s]+)\s*$', block.group(1))
assert artifact, "artifact name must carry the M151 label and exact commit"
assert paths == [build.group(1), build.group(1) + ".sha256"], (build.group(1), paths)
assert "name: JingSou M151 Integrated Regression" in workflow
print("PASS M151 build path, exact-commit verifier path, artifact ZIP and SHA-256 sidecar are identical")
