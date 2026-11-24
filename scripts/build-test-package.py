#!/usr/bin/env python3
"""Create a TEST-ONLY Chrome/Edge extension source ZIP from the checked-out tree."""
import argparse, hashlib, json, pathlib, zipfile, os, subprocess

ROOT = pathlib.Path(__file__).resolve().parents[1]
SKIP_DIRS = {".git", ".github", "dist", "scripts", "docs", "__pycache__", ".venv", "node_modules"}
SKIP_FILES = {"ROLLBACK.md", "SHA256SUMS", "README.md", "README.en.md", ".DS_Store"}
EXTENSIONS = {".js", ".css", ".html", ".json", ".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp", ".bin", ".txt", ".wasm"}

def is_runtime_file(path):
    relative = path.relative_to(ROOT)
    if set(relative.parts[:-1]) & SKIP_DIRS or path.name in SKIP_FILES:
        return False
    if relative.parts[0].startswith("."):
        return False
    return path.suffix.lower() in EXTENSIONS or path.name in {"THIRD_PARTY_NOTICES.md"}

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
    args = ap.parse_args()
    manifest = json.loads((ROOT / "manifest.json").read_text("utf-8"))
    assert manifest["manifest_version"] == 3
    version = manifest["version"]
    out = pathlib.Path(args.output).resolve()
    out.mkdir(parents=True, exist_ok=True)
    included = sorted((p for p in ROOT.rglob("*") if p.is_file() and is_runtime_file(p)), key=lambda p: p.relative_to(ROOT).as_posix())
    required = ["manifest.json", manifest["background"]["service_worker"]]
    for entry in manifest.get("content_scripts", []):
        required += entry.get("js", [])
    for entry in required:
        if not (ROOT / entry).is_file():
            raise RuntimeError("missing manifest resource: " + entry)
    try:
        commit = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
    except (OSError, subprocess.CalledProcessError):
        commit = os.getenv("GITHUB_SHA", "unknown")
    if not (len(commit) == 40 and all(c in "0123456789abcdef" for c in commit.lower())):
        raise RuntimeError("build commit SHA missing; refuse ambiguous TEST-ONLY artifact")
    channel = os.getenv("JINGSOU_RELEASE_CHANNEL", "test")
    if channel not in {"test", "rc1", "rc2", "rc3", "rc4", "rc5", "rc6"}:
        raise RuntimeError("unknown release channel: " + channel)
    manifest["version_name"] = version + ("-rc.6+test." if channel == "rc6" else "-rc.5+test." if channel == "rc5" else "-rc.4+test." if channel == "rc4" else "-rc.3+test." if channel == "rc3" else "-rc.2+test." if channel == "rc2" else "-rc.1+test." if channel == "rc1" else "+test.") + commit[:12]
    build_id = {
        "version": version, "source_commit": commit,
        "version_name": manifest["version_name"], "release_channel": channel,
        "test_only": True
    }
    release_name = f"{args.name}-{version}-test"
    zip_path = out / (release_name + "-source.zip")
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as bundle:
        for path in included:
            rel = path.relative_to(ROOT).as_posix()
            info = zipfile.ZipInfo(rel, (2026, 11, 20, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            content = (json.dumps(manifest, ensure_ascii=False, indent=2) + "\n").encode("utf-8") if rel == "manifest.json" else path.read_bytes()
            bundle.writestr(info, content, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
        info=zipfile.ZipInfo("BUILD-IDENTITY.json", (2026, 11, 20, 0, 0, 0))
        info.compress_type=zipfile.ZIP_DEFLATED
        info.external_attr=0o644 << 16
        bundle.writestr(info, json.dumps(build_id, ensure_ascii=False, indent=2).encode("utf-8"), compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    with zipfile.ZipFile(zip_path) as bundle:
        actual = set(bundle.namelist())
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
        "source_ref": os.getenv("EXPECTED_SOURCE_REF", os.getenv("GITHUB_REF_NAME", "local")),
        "github_run_id": os.getenv("GITHUB_RUN_ID", ""),
        "build_identity": version + "+" + commit[:12],
        "status": "TEST-ONLY", "release_channel": channel, "version": version, "archive": zip_path.name,
        "sha256": digest(zip_path), "included_files": len(included) + 1,
        "manifest_verified": True,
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
