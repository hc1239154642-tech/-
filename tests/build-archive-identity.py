#!/usr/bin/env python3
"""Verify an ephemeral TEST ZIP is built from the requested source commit."""
import hashlib
import json
import sys
import subprocess
import zipfile
from pathlib import Path

archive = Path(sys.argv[1])
expected_commit = subprocess.check_output(["git", "rev-parse", sys.argv[2] + "^{commit}"], text=True).strip()
assert archive.is_file(), f"archive missing: {archive}"
with zipfile.ZipFile(archive) as z:
    assert z.testzip() is None, "ZIP CRC failure"
    names = set(z.namelist())
    source_paths = subprocess.check_output(["git", "ls-tree", "-r", "--name-only", expected_commit], text=True).splitlines()
    assert "CURRENT-BASELINE.md" in source_paths, "test must exercise the tracked root handoff document"
    assert "CURRENT-BASELINE.md" not in names, "root handoff document leaked into runtime archive"
    assert "manifest.json" in names
    assert "BUILD-IDENTITY.json" in names
    manifest = json.loads(z.read("manifest.json"))
    identity = json.loads(z.read("BUILD-IDENTITY.json"))
    assert identity["source_commit"] == expected_commit, (identity.get("source_commit"), expected_commit)
    assert identity["version"] == manifest["version"], (identity.get("version"), manifest["version"])
    source_manifest = json.loads(subprocess.check_output(["git", "show", expected_commit + ":manifest.json"]))
    assert manifest == source_manifest, "packaged manifest does not match pinned source"
    assert identity["runtime_files"] == len(names), "runtime file count mismatch"
    for path in ("popup.html", "popup.js", "options.html", "options.js",
                 "engine-registry.js", "workspace-registry-status.js",
                 "visual-v4/index.html", "resource/hub.html"):
        assert path in names, f"missing runtime file: {path}"
    popup = z.read("popup.html").decode("utf-8")
    options = z.read("options.html").decode("utf-8")
    assert 'data-engine-registry-status' in popup, "popup does not expose shared registry status"
    assert 'id="builtinEngineManager"' in options, "Options unified manager entry missing"
    print(json.dumps({
        "result": "PASS",
        "version": manifest["version"],
        "source_commit": identity["source_commit"],
        "runtime_files": len(names),
        "sha256": hashlib.sha256(archive.read_bytes()).hexdigest(),
        "publish": "NOT_PUBLISHED"
    }, ensure_ascii=False))
