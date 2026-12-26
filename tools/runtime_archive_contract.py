"""One source of truth for runtime ZIP membership, shared by builder and RC3 audit."""
RUNTIME_EXTENSIONS=(".js",".html",".css")
RESEARCH_RUNTIME=frozenset(["research/history.html","research/history-store.js","research/history-ui.js","research/v4-visual-lab/index.html","research/v4-visual-lab/lab.css","research/v4-visual-lab/catalog.js","research/v4-visual-lab/adapter.js","research/v4-visual-lab/expansion.js","research/v4-visual-lab/lab.js"])
DEV_ONLY_SYMBOLS={"release-gate.js":"JingSouReleaseGate","metrics/ab-comparison.js":"JingSouABMetrics"}
DEV_ONLY_FILES=frozenset(DEV_ONLY_SYMBOLS)
def is_runtime_file(name):
 if not name or name in DEV_ONLY_FILES or name.startswith(("docs/","tests/","tools/",".github/")):return False
 if name in ("BUILD-IDENTITY.json","CURRENT-BASELINE.md","AGENTS.md"):return False
 if name.startswith("research/") and name not in RESEARCH_RUNTIME:return False
 return (name in ("manifest.json","THIRD_PARTY_NOTICES.md")
  or name.startswith(("LICENSES/","icons/","models/","vendor/"))
  or (name.endswith(RUNTIME_EXTENSIONS) and ("/" not in name or name.startswith(("adapters/","resource/","visual-v4/","metrics/","research/")))))
def expected_archive_paths(tracked_paths):
 return {name for name in tracked_paths if is_runtime_file(name)}|{"BUILD-IDENTITY.json"}
