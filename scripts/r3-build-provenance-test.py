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

    # Compact runtime package retains legal notices and every model weight shard.
    model_dir=root/"models"/"mobilenet"
    model_dir.mkdir(parents=True)
    (model_dir/"model.json").write_text(json.dumps({"weightsManifest":[{"paths":["weights-1.bin","weights-2.bin"]}]}),encoding="utf-8")
    (model_dir/"weights-1.bin").write_bytes(b"model-weight-one")
    (model_dir/"weights-2.bin").write_bytes(b"model-weight-two")
    (root/"THIRD_PARTY_NOTICES.md").write_text("Example license notice",encoding="utf-8")
    (root/"LICENSE.md").write_text("Example plugin license",encoding="utf-8")
    git("add","models","THIRD_PARTY_NOTICES.md","LICENSE.md")
    git("commit","-qm","compact runtime fixture with model and legal files")
    good=build({**env,"EXPECTED_SOURCE_COMMIT":git("rev-parse","HEAD")})
    assert good.returncode==0,good.stderr
    with zipfile.ZipFile(path) as bundle:
        for asset in ("THIRD_PARTY_NOTICES.md","LICENSE.md","models/mobilenet/model.json",
                      "models/mobilenet/weights-1.bin","models/mobilenet/weights-2.bin"):
            assert asset in bundle.namelist(),asset
        assert not any(x.startswith(("scripts/","docs/","dist/")) for x in bundle.namelist())
    # M-node identity must agree with the runtime ZIP name and inside identity.
    current=git("rev-parse","HEAD")
    module_cmd=[sys.executable,str(root/"scripts/build-test-package.py"),"--output",
                str(root/"build"),"--name","jingsou-m08","--module","M08"]
    module_env={**env,"EXPECTED_SOURCE_COMMIT":current}
    module_ok=subprocess.run(module_cmd,cwd=root,env=module_env,capture_output=True,text=True)
    assert module_ok.returncode==0,module_ok.stderr
    module_zip=root/"build"/"jingsou-m08-1.20.4-R3-test-source.zip"
    with zipfile.ZipFile(module_zip) as bundle:
        identity=json.loads(bundle.read("BUILD-IDENTITY.json"))
        assert identity["module"]=="M08"
        assert identity["source_commit"]==current
    mismatch=subprocess.run(module_cmd[:-1]+["M07"],cwd=root,env=module_env,capture_output=True,text=True)
    assert mismatch.returncode!=0 and "module identity does not match" in mismatch.stderr
    invalid=subprocess.run(module_cmd[:-1]+["M09"],cwd=root,env=module_env,capture_output=True,text=True)
    assert invalid.returncode!=0 and "invalid M module" in invalid.stderr
    print("PASS: module-scoped TEST identity, source SHA, mismatch and unknown module rejection")
    (model_dir/"weights-2.bin").unlink()
    git("add","-u","models")
    git("commit","-qm","remove required model shard")
    rejected=build({**env,"EXPECTED_SOURCE_COMMIT":git("rev-parse","HEAD")})
    assert rejected.returncode!=0 and "missing committed manifest resource: models/mobilenet/weights-2.bin" in rejected.stderr
    print("PASS: compact legal notices and model shards preserved; missing shard rejects build")


    # Manifest references beyond popup/options must also survive compact packaging.
    (model_dir/"weights-2.bin").write_bytes(b"model-weight-two")
    git("add","models");git("commit","-qm","restore model shard for runtime closure fixtures")
    declared=[
      ("side_panel",{"default_path":"missing-sidepanel.html"},"missing-sidepanel.html"),
      ("devtools_page","missing-devtools.html","missing-devtools.html"),
      ("chrome_url_overrides",{"newtab":"missing-newtab.html"},"missing-newtab.html"),
      ("sandbox",{"pages":["missing-sandbox.html"]},"missing-sandbox.html"),
      ("web_accessible_resources",[{"resources":["missing-injected.js"],"matches":["https://example.test/*"]}],"missing-injected.js"),
    ]
    for field,value,resource in declared:
        local_manifest=json.loads((root/"manifest.json").read_text(encoding="utf-8"))
        local_manifest[field]=value
        (root/"manifest.json").write_text(json.dumps(local_manifest),encoding="utf-8")
        git("add","manifest.json");git("commit","-qm","missing extra entrypoint fixture")
        failure=build({**env,"EXPECTED_SOURCE_COMMIT":git("rev-parse","HEAD")})
        assert failure.returncode!=0 and resource in failure.stderr,(field,failure.stderr)
        (root/resource).write_text("runtime resource",encoding="utf-8")
        git("add",resource);git("commit","-qm","restore extra entrypoint fixture")
        passed=build({**env,"EXPECTED_SOURCE_COMMIT":git("rev-parse","HEAD")})
        assert passed.returncode==0,(field,passed.stderr)
        with zipfile.ZipFile(path) as bundle:
            assert resource in bundle.namelist()
        local_manifest.pop(field,None)
        (root/"manifest.json").write_text(json.dumps(local_manifest),encoding="utf-8")
        git("add","manifest.json");git("commit","-qm","remove extra entrypoint fixture")
    print("PASS: side panel, devtools, new tab, sandbox and web accessible resources")

    # Literal HTML/CSS links and local model fonts may not be silently stripped.
    popup=root/"popup.html"
    popup.write_text('<html><link href="theme.css"><script src="missing-ui.js"></script></html>',encoding="utf-8")
    (root/"theme.css").write_text('body{font-family:url("fonts/brand.woff2")}',encoding="utf-8")
    git("add","popup.html","theme.css");git("commit","-qm","missing HTML runtime dependency")
    failed_html=build({**env,"EXPECTED_SOURCE_COMMIT":git("rev-parse","HEAD")})
    assert failed_html.returncode!=0 and "missing-ui.js" in failed_html.stderr,failed_html.stderr
    (root/"missing-ui.js").write_text("/* required runtime */",encoding="utf-8")
    git("add","missing-ui.js");git("commit","-qm","restore HTML runtime dependency")
    failed_css=build({**env,"EXPECTED_SOURCE_COMMIT":git("rev-parse","HEAD")})
    assert failed_css.returncode!=0 and "fonts/brand.woff2" in failed_css.stderr,failed_css.stderr
    (root/"fonts").mkdir(exist_ok=True)
    (root/"fonts"/"brand.woff2").write_bytes(b"test-font-data")
    git("add","fonts");git("commit","-qm","restore CSS font dependency")
    good=build({**env,"EXPECTED_SOURCE_COMMIT":git("rev-parse","HEAD")})
    assert good.returncode==0,good.stderr
    with zipfile.ZipFile(path) as bundle:
        assert bundle.testzip() is None
        assert "missing-ui.js" in bundle.namelist()
        assert "fonts/brand.woff2" in bundle.namelist()
    print("PASS: HTML scripts, CSS font URLs and ZIP runtime closure")

    # Keep third-party license files nested in a legal directory, as well as
    # common standalone model formats, without bundling developer assets.
    (root/"licenses").mkdir(exist_ok=True)
    (root/"licenses"/"vendor-gpl.md").write_text("Fixture third-party legal notice",encoding="utf-8")
    (root/"models"/"mobilenet"/"classifier.onnx").write_bytes(b"fixture-onnx")
    git("add","licenses","models")
    git("commit","-qm","additional legal and model formats")
    good=build({**env,"EXPECTED_SOURCE_COMMIT":git("rev-parse","HEAD")})
    assert good.returncode==0,good.stderr
    with zipfile.ZipFile(path) as bundle:
        assert "licenses/vendor-gpl.md" in bundle.namelist()
        assert "models/mobilenet/classifier.onnx" in bundle.namelist()
    print("PASS: nested third-party license and ONNX model assets included")
