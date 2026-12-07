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
    # Independently check the exact archive members and source bytes, including
    # known research-only exclusions; arbitrary developer files must not ship.
    research_runtime = {"research/history.html","research/history-store.js","research/history-ui.js","research/v4-visual-lab/index.html","research/v4-visual-lab/lab.css","research/v4-visual-lab/catalog.js","research/v4-visual-lab/adapter.js","research/v4-visual-lab/expansion.js","research/v4-visual-lab/lab.js"}
    # Independently assert the development calculators are retained in source,
    # absent from ZIP, and not referenced by any packaged executable entry.
    excluded = {"release-gate.js": "JingSouReleaseGate", "metrics/ab-comparison.js": "JingSouABMetrics"}
    assert set(excluded) <= set(source_paths), "historical dev calculator disappeared from source"
    assert not (names & set(excluded)), "development calculators leaked into runtime archive"
    for p in names:
        if p.endswith((".js", ".html", ".css", ".json")) and not p.startswith(("vendor/", "models/", "LICENSES/")):
            payload = z.read(p)
            for dev, symbol in excluded.items():
                assert Path(dev).name.encode() not in payload and symbol.encode() not in payload, f"{p} requires excluded {dev}"
    def runtime_path(p):
        if p in excluded:
            return False
        if p.startswith("research/"):
            return p in research_runtime
        if p in ("manifest.json","THIRD_PARTY_NOTICES.md"):
            return True
        if p.startswith(("LICENSES/","icons/","models/","vendor/")):
            return True
        return p.endswith((".js",".html",".css")) and ("/" not in p or p.startswith(("adapters/","resource/","visual-v4/","metrics/")))
    expected = {p for p in source_paths if runtime_path(p)} | {"BUILD-IDENTITY.json"}
    assert names == expected, (sorted(names-expected),sorted(expected-names))
    assert len(z.namelist()) == len(names), "duplicate ZIP members"
    for p in names-{"BUILD-IDENTITY.json"}:
        assert z.read(p) == subprocess.check_output(["git","show",expected_commit+":"+p]), "source bytes mismatch: "+p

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
