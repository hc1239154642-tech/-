#!/usr/bin/env python3
"""Exercise the real committed-source packager using a disposable Git repo."""
import hashlib, json, os, pathlib, shutil, subprocess, sys, tempfile, zipfile
src=pathlib.Path(__file__).resolve().with_name("build-test-package.py")
with tempfile.TemporaryDirectory(prefix="jingsou-build-provenance-") as directory:
    root=pathlib.Path(directory)
    (root/"scripts").mkdir()
    shutil.copyfile(src,root/"scripts/build-test-package.py")
    def git(*args):
        return subprocess.check_output(["git",*args],cwd=root,text=True).strip()
    git("init","-q");git("config","user.name","Fixture");git("config","user.email","fixture@example.test")
    manifest={"manifest_version":3,"name":"fixture","version":"1.20.4","background":{"service_worker":"background.js"},"action":{"default_popup":"popup.html"}}
    (root/"manifest.json").write_text(json.dumps(manifest),encoding="utf-8")
    (root/"background.js").write_bytes(b"/* committed */\n")
    (root/"popup.html").write_text("<html></html>",encoding="utf-8")
    git("add",".");git("commit","-qm","fixture")
    commit=git("rev-parse","HEAD");tree=git("rev-parse","HEAD^{tree}")
    env={**os.environ,"EXPECTED_SOURCE_COMMIT":commit,"JINGSOU_RELEASE_CHANNEL":"r3"}
    cmd=[sys.executable,str(root/"scripts/build-test-package.py"),"--output",str(root/"build")]
    def build(e=env):
        return subprocess.run(cmd,cwd=root,env=e,capture_output=True,text=True)
    first=build()
    assert first.returncode==0,first.stderr
    path=root/"build/jingsou-1.20.4-R3-test-source.zip"
    original=hashlib.sha256(path.read_bytes()).hexdigest()
    (root/"background.js").write_bytes(b"/* uncommitted */\n")
    (root/"stale.json").write_text("untracked",encoding="utf-8")
    second=build()
    assert second.returncode==0,second.stderr
    assert hashlib.sha256(path.read_bytes()).hexdigest()==original
    with zipfile.ZipFile(path) as bundle:
        assert bundle.testzip() is None
        assert bundle.read("background.js")==b"/* committed */\n"
        assert "stale.json" not in bundle.namelist()
        assert "build/BUILD-REPORT.json" not in bundle.namelist()
        assert len(bundle.namelist())==len(set(bundle.namelist()))
        identity=json.loads(bundle.read("BUILD-IDENTITY.json"))
        assert identity["source_commit"]==commit and identity["source_tree"]==tree
        assert identity["version_name"].startswith("1.20.4-r3+test.")
    wrong=build({**env,"EXPECTED_SOURCE_COMMIT":"0"*40})
    assert wrong.returncode!=0 and "does not match expected source commit" in wrong.stderr
    manifest["icons"]={"16":"missing.png"}
    (root/"manifest.json").write_text(json.dumps(manifest),encoding="utf-8")
    git("add","manifest.json");git("commit","-qm","missing resource")
    bad=build({**env,"EXPECTED_SOURCE_COMMIT":git("rev-parse","HEAD")})
    assert bad.returncode!=0 and "missing committed manifest resource" in bad.stderr
    print("PASS: deterministic bytes, source identity, dirty/untracked exclusion, missing resource and mismatched commit rejection")

    # Every explicitly declared options page and content CSS must exist.
    for extra, missing in [
        ({"options_page":"missing.html"}, "missing.html"),
        ({"options_ui":{"page":"missing.html"}}, "missing.html"),
        ({"content_scripts":[{"matches":["https://example.test/*"],"css":["missing.css"]}]}, "missing.css"),
    ]:
        manifest.pop("icons",None)
        for key in ("options_page","options_ui","content_scripts"):
            manifest.pop(key,None)
        manifest.update(extra)
        resource=root/missing
        if resource.exists():
            resource.unlink()
        (root/"manifest.json").write_text(json.dumps(manifest),encoding="utf-8")
        git("add","-A","manifest.json",missing) if subprocess.run(["git","ls-files","--error-unmatch",missing],cwd=root,capture_output=True).returncode==0 else git("add","manifest.json")
        git("commit","-qm","missing declared resource")
        bad=build({**env,"EXPECTED_SOURCE_COMMIT":git("rev-parse","HEAD")})
        assert bad.returncode!=0 and "missing committed manifest resource: "+missing in bad.stderr
        resource.write_text("fixture",encoding="utf-8")
        git("add",missing);git("commit","-qm","restore declared resource")
        good=build({**env,"EXPECTED_SOURCE_COMMIT":git("rev-parse","HEAD")})
        assert good.returncode==0,good.stderr
    print("PASS: options_page, options_ui.page and content CSS missing/present cases")
