#!/usr/bin/env python3
"""Create a TEST-ONLY Chrome/Edge extension source ZIP from the checked-out tree."""
import argparse, hashlib, json, pathlib, zipfile, os, subprocess, re, fnmatch, posixpath

ROOT = pathlib.Path(__file__).resolve().parents[1]
SKIP_DIRS = {".git", ".github", "dist", "build", "scripts", "tests", "test", "docs", "fixtures", "__pycache__", ".venv", "node_modules"}
SKIP_FILES = {"ROLLBACK.md", "SHA256SUMS", "README.md", "README.en.md", ".DS_Store", "BUILD-IDENTITY.json", "BUILD-REPORT.json"}
EXTENSIONS = {".js", ".css", ".html", ".json", ".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp", ".ico", ".woff", ".woff2", ".ttf", ".otf", ".bin", ".txt", ".wasm", ".onnx", ".tflite", ".safetensors", ".model", ".weights", ".data", ".pb"}
LEGAL_BASENAMES = {"license", "license.md", "license.txt", "licence", "licence.md",
                   "copying", "copying.md", "notice", "notice.md", "third_party_notices.md"}

def is_runtime_file(path):
    relative = path.relative_to(ROOT)
    if set(relative.parts[:-1]) & SKIP_DIRS or path.name in SKIP_FILES:
        return False
    if relative.parts[0].startswith("."):
        return False
    in_legal_dir = any(part.lower() in {"licenses", "license", "legal"} for part in relative.parts[:-1])
    return (path.suffix.lower() in EXTENSIONS or path.name.lower() in LEGAL_BASENAMES
            or (in_legal_dir and path.suffix.lower() in {".md", ".markdown", ".rst"}))

def digest(path):
    h = hashlib.sha256()
    with path.open("rb") as src:
        for chunk in iter(lambda: src.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--output", required=True)
    ap.add_argument("--name", default="jingsou")
    ap.add_argument("--module", default="", help="M01-M08 node identity, required for per-module test delivery")
    args = ap.parse_args()
    module = str(args.module or "").upper()
    if module and not re.fullmatch(r"M0[1-8]", module):
        raise RuntimeError("invalid M module identity")
    if module and not re.search(r"(?i)m0[1-8]", args.name):
        raise RuntimeError("module identity must match package name")
    if module and module.lower() not in args.name.lower():
        raise RuntimeError("module identity does not match package name")
    # A TEST package must come from a real commit, not a mutable local tree.
    commit = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
    expected = os.getenv("EXPECTED_SOURCE_COMMIT", os.getenv("GITHUB_SHA", ""))
    if expected and commit != expected:
        raise RuntimeError("checked-out commit does not match expected source commit")
    tree = subprocess.check_output(["git", "rev-parse", "HEAD^{tree}"], cwd=ROOT, text=True).strip()
    if not (len(commit) == 40 and all(c in "0123456789abcdef" for c in commit.lower())):
        raise RuntimeError("build commit SHA missing; refuse ambiguous TEST-ONLY artifact")
    listing = subprocess.check_output(["git", "ls-tree", "-r", "-z", "--full-tree", commit], cwd=ROOT)
    tracked = {}
    for record in listing.split(b"\0"):
        if not record:
            continue
        metadata, raw_path = record.split(b"\t", 1)
        mode, kind, blob = metadata.decode("ascii").split()
        rel = raw_path.decode("utf-8")
        candidate = ROOT / rel
        if not is_runtime_file(candidate):
            continue
        if kind != "blob" or mode not in {"100644", "100755"}:
            raise RuntimeError("non-regular runtime entry: " + rel)
        tracked[rel] = blob
    def committed_bytes(rel):
        if rel not in tracked:
            raise RuntimeError("missing committed runtime resource: " + rel)
        content = subprocess.check_output(["git", "cat-file", "blob", tracked[rel]], cwd=ROOT)
        if content.startswith(b"version https://git-lfs.github.com/spec/v1"):
            raise RuntimeError("unresolved Git LFS runtime object: " + rel)
        return content
    manifest = json.loads(committed_bytes("manifest.json"))
    assert manifest["manifest_version"] == 3
    version = manifest["version"]
    out = pathlib.Path(args.output).resolve()
    out.mkdir(parents=True, exist_ok=True)
    included = sorted(tracked)
    required = ["manifest.json", manifest["background"]["service_worker"]]
    for entry in manifest.get("content_scripts", []):
        required += entry.get("js", [])
        required += entry.get("css", [])
    if manifest.get("options_page"):
        required.append(manifest["options_page"])
    if manifest.get("options_ui", {}).get("page"):
        required.append(manifest["options_ui"]["page"])
    required += list(manifest.get("icons", {}).values())
    action = manifest.get("action", {})
    if action.get("default_popup"):
        required.append(action["default_popup"])
    if isinstance(action.get("default_icon"), dict):
        required += list(action["default_icon"].values())
    elif isinstance(action.get("default_icon"), str):
        required.append(action["default_icon"])
    # All declarative extension entrypoints must exist in the compact package.
    for section, key in (("side_panel", "default_path"), ("chrome_url_overrides", "newtab"),
                         ("chrome_url_overrides", "history"), ("chrome_url_overrides", "bookmarks"),
                         ("devtools_page", None)):
        if key is None:
            value = manifest.get(section)
        else:
            value = manifest.get(section, {}).get(key)
        if value:
            required.append(value)
    required.extend(manifest.get("sandbox", {}).get("pages", []))
    for item in manifest.get("web_accessible_resources", []):
        for pattern in item.get("resources", []):
            if not isinstance(pattern, str) or pattern.startswith(("../", "/")):
                raise RuntimeError("unsafe web accessible resource: " + str(pattern))
            matches = sorted(name for name in included if fnmatch.fnmatchcase(name, pattern))
            if not matches:
                raise RuntimeError("missing web accessible resource: " + pattern)
    # Fail closed on missing literal local HTML and CSS dependencies. Non-literal
    # dynamic imports need a separate host/integration review.
    for rel in included:
        if rel.endswith(".html"):
            source = committed_bytes(rel).decode("utf-8", errors="replace")
            refs = re.findall(r"<(?:script|link)\b[^>]*?\b(?:src|href)\s*=\s*['\"]([^'\"]+)['\"]", source, re.I)
        elif rel.endswith(".css"):
            source = committed_bytes(rel).decode("utf-8", errors="replace")
            refs = re.findall(r"url\(\s*['\"]?([^)'\"\s]+)", source, re.I)
        else:
            continue
        for raw in refs:
            value = raw.strip().split("?", 1)[0].split("#", 1)[0]
            if not value or raw.startswith(("#", "//")) or re.match(r"^[a-z][a-z0-9+.-]*:", raw, re.I):
                continue
            target = posixpath.normpath(posixpath.join(posixpath.dirname(rel), value.lstrip("/"))
                                     if not value.startswith("/") else value.lstrip("/"))
            if target.startswith("../") or target == "..":
                raise RuntimeError("unsafe local runtime reference: " + rel + " -> " + raw)
            if target not in tracked:
                raise RuntimeError("missing local runtime resource: " + rel + " -> " + target)
    # License notices and AI model assets are runtime payload, never development baggage.
    # Include ALL local shards referenced by committed model manifests, or fail closed.
    model_manifests = [name for name in included if name == "model.json" or name.endswith("/model.json")]
    for model_path in model_manifests:
        model_data = json.loads(committed_bytes(model_path))
        for group in model_data.get("weightsManifest", []):
            for shard in group.get("paths", []):
                if not isinstance(shard, str) or shard.startswith(("/", "\\\\")) or ".." in pathlib.PurePosixPath(shard).parts:
                    raise RuntimeError("unsafe AI model shard path: " + str(shard))
                required.append(str(pathlib.PurePosixPath(model_path).parent / shard))
    for entry in required:
        if entry not in tracked:
            raise RuntimeError("missing committed manifest resource: " + entry)
    channel = os.getenv("JINGSOU_RELEASE_CHANNEL", "test")
    if channel not in {"test", "rc1", "rc2", "rc3", "rc4", "rc5", "rc6", "r3"}:
        raise RuntimeError("unknown release channel: " + channel)
    manifest["version_name"] = version + ("-r3+test." if channel == "r3" else "-rc.6+test." if channel == "rc6" else "-rc.5+test." if channel == "rc5" else "-rc.4+test." if channel == "rc4" else "-rc.3+test." if channel == "rc3" else "-rc.2+test." if channel == "rc2" else "-rc.1+test." if channel == "rc1" else "+test.") + commit[:12]
    build_id = {
        "version": version, "source_commit": commit, "source_tree": tree,
        "version_name": manifest["version_name"], "release_channel": channel,
        "test_only": True, "module": module or None
    }
    release_name = f"{args.name}-{version}" + ("-R3-test" if channel == "r3" else "-test")
    zip_path = out / (release_name + "-source.zip")
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as bundle:
        for rel in included:
            info = zipfile.ZipInfo(rel, (2026, 11, 20, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            content = (json.dumps(manifest, ensure_ascii=False, indent=2) + "\n").encode("utf-8") if rel == "manifest.json" else committed_bytes(rel)
            bundle.writestr(info, content, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
        info=zipfile.ZipInfo("BUILD-IDENTITY.json", (2026, 11, 20, 0, 0, 0))
        info.compress_type=zipfile.ZIP_DEFLATED
        info.external_attr=0o644 << 16
        bundle.writestr(info, json.dumps(build_id, ensure_ascii=False, indent=2).encode("utf-8"), compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    with zipfile.ZipFile(zip_path) as bundle:
        actual = set(bundle.namelist())
        if len(actual) != len(bundle.namelist()):
            raise RuntimeError("duplicate paths in ZIP")
        if not set(required).issubset(actual):
            raise RuntimeError("required paths missing from generated ZIP")
        for entry in bundle.namelist():
            if entry.startswith("dist/") or entry.startswith("scripts/") or entry.startswith(".github/"):
                raise RuntimeError("unwanted path packaged: " + entry)
        m = json.loads(bundle.read("manifest.json"))
        if m["version"] != version or m.get("version_name") != build_id["version_name"]:
            raise RuntimeError("manifest mismatch in ZIP")
        if json.loads(bundle.read("BUILD-IDENTITY.json")) != build_id:
            raise RuntimeError("build identity mismatch in ZIP")
        bad = bundle.testzip()
        if bad:
            raise RuntimeError("ZIP checksum error: " + bad)
    report = {
        "source_commit": commit,
        "source_tree": tree,
        "module": module or None,
        "source_policy": "committed Git blobs only; manifest version_name and BUILD-IDENTITY are generated",
        "source_ref": os.getenv("EXPECTED_SOURCE_REF", os.getenv("GITHUB_REF_NAME", "local")),
        "github_run_id": os.getenv("GITHUB_RUN_ID", ""),
        "build_identity": version + "+" + commit[:12],
        "status": "TEST-ONLY", "release_channel": channel, "version": version, "archive": zip_path.name,
        "sha256": digest(zip_path), "included_files": len(included) + 1,
        "manifest_verified": True,
        "ai_model_manifests_checked": len(model_manifests),
        "license_notice_files": [name for name in included if pathlib.PurePosixPath(name).name.lower() in LEGAL_BASENAMES],
        "warnings": [
            "Chrome/Edge real-device compatibility not certified",
            "NooBox GPL-derived logos require license clearance before public release",
            "CRX signed with ephemeral build key may have a different extension ID"
        ],
    }
    (out / "BUILD-REPORT.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))
if __name__ == "__main__":
    main()
