import hashlib, importlib.util, json, sys, tempfile
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("hostledger",ROOT/"tools/host_acceptance_ledger.py")
mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)

def check(ok,label):
    assert ok,label
    print("PASS",label,flush=True)

with tempfile.TemporaryDirectory() as tmp:
    root=Path(tmp);receipts=root/"receipts";receipts.mkdir()
    ev=[]
    for name,kind,data in (("screen.png","screenshot",b"screen"),("trace.json","trace",b"trace")):
        (receipts/name).write_bytes(data)
        ev.append({"kind":kind,"path":name,"sha256":hashlib.sha256(data).hexdigest()})
    ledger=ROOT/"docs/M148D-104-ENGINE-AND-BUG22-HOST-ACCEPTANCE.csv"
    import csv
    with ledger.open(encoding="utf-8-sig",newline="") as f: rows=list(csv.DictReader(f))
    engines=[r for r in rows if r["domain"]=="engine"];bugs=[r for r in rows if r["domain"]=="bug"]
    check(len(engines)==104 and len(bugs)==22,"source ledger contains exactly 104 engine and 22 original bug identities")
    check(mod.evidence_ok(ev,receipts),"valid host evidence requires a screenshot plus a distinct second evidence kind")
    diag_data=b"diagnostic";log_data=b"log"
    (receipts/"diagnostic.json").write_bytes(diag_data);(receipts/"log.json").write_bytes(log_data)
    no_screenshot=[{"kind":"diagnostic","path":"diagnostic.json","sha256":hashlib.sha256(diag_data).hexdigest()},{"kind":"log","path":"log.json","sha256":hashlib.sha256(log_data).hexdigest()}]
    check(not mod.evidence_ok(no_screenshot,receipts),"two non-image evidence files cannot replace a host screenshot")
    duplicate_path=[ev[0],{"kind":"trace","path":"screen.png","sha256":ev[0]["sha256"]}]
    check(not mod.evidence_ok(duplicate_path,receipts),"one file cannot be relabelled as two evidence kinds")
    engine_checks={k:"PASS" for k in mod.ENGINE_CHECKS}
    bug_checks={k:"PASS" for k in mod.BUG_CHECKS}
    def write(scope,ident,checks):
        row={"format":mod.FORMAT,"version":1,"scope":scope,"id":ident,"commitSha":"a"*40,
             "browserVersion":"Chrome 158","extensionVersion":"4.0.0.25","os":"Windows","browser":"Chrome",
             "observedAt":"2026-12-01T10:00:00Z","evidence":ev,"checks":checks}
        if scope=="engine":row.update({"engineHost":"example.test","taskId":"task-"+ident,"galleryTaskId":"task-"+ident,"capabilities":{"imageUpload":True,"keywordSearch":True}})
        else:row.update({"reproductionInput":"original fixture ref","expectedBehavior":"expected","observedBehavior":"observed"})
        (receipts/f"{scope}-{ident}.json").write_text(json.dumps(row),encoding="utf-8")
    for row in engines:write("engine",row["id"],engine_checks)
    for row in bugs:write("bug",row["id"],bug_checks)
    out=root/"report.json"
    sys.argv=["host_acceptance_ledger.py","--ledger",str(ledger),"--receipts",str(receipts),"--output",str(out)]
    rc=mod.main();report=json.loads(out.read_text(encoding="utf-8"))
    check(rc==0 and report["accepted"] and report["counts"]=={"PASS":126,"FAIL":0,"BLOCKED":0},"126 complete receipts with hashed evidence pass")
    (receipts/("engine-"+engines[0]["id"]+".json")).unlink()
    sys.argv=["host_acceptance_ledger.py","--ledger",str(ledger),"--receipts",str(receipts),"--output",str(out)]
    mod.main();report=json.loads(out.read_text(encoding="utf-8"))
    check(report["counts"]["BLOCKED"]==1 and not report["accepted"],"missing receipt remains BLOCKED, never PASS")
    write("engine",engines[0]["id"],engine_checks)
    row=json.loads((receipts/("engine-"+engines[0]["id"]+".json")).read_text())
    row["evidence"][0]["sha256"]="0"*64
    (receipts/("engine-"+engines[0]["id"]+".json")).write_text(json.dumps(row))
    sys.argv=["host_acceptance_ledger.py","--ledger",str(ledger),"--receipts",str(receipts),"--output",str(out)]
    mod.main();report=json.loads(out.read_text(encoding="utf-8"))
    check(report["counts"]["FAIL"]==1,"tampered evidence SHA-256 is FAIL")
    row["evidence"][0]["sha256"]=ev[0]["sha256"]
    row["checks"]["upload"]="NOT_APPLICABLE";row["checks"]["duplicateUpload"]="NOT_APPLICABLE";row["checks"]["keyword"]="PASS";row["capabilities"]["imageUpload"]=False;row["capabilities"]["keywordSearch"]=True
    (receipts/("engine-"+engines[0]["id"]+".json")).write_text(json.dumps(row))
    sys.argv=["host_acceptance_ledger.py","--ledger",str(ledger),"--receipts",str(receipts),"--output",str(out)]
    mod.main();report=json.loads(out.read_text(encoding="utf-8"))
    check(report["counts"]["FAIL"]==0,"not-applicable upload requires explicit no-upload capability evidence")
    row["capabilities"]["imageUpload"]=True;row["capabilities"]["keywordSearch"]=True
    (receipts/("engine-"+engines[0]["id"]+".json")).write_text(json.dumps(row))
    sys.argv=["host_acceptance_ledger.py","--ledger",str(ledger),"--receipts",str(receipts),"--output",str(out)]
    mod.main();report=json.loads(out.read_text(encoding="utf-8"))
    check(report["counts"]["FAIL"]==1,"upload N/A cannot contradict declared upload capability")
    write("engine",engines[0]["id"],engine_checks)
    bug_path=receipts/(f"bug-{bugs[0]['id']}.json")
    bug_row=json.loads(bug_path.read_text(encoding="utf-8"))
    bug_row["checks"]["adjacentRegression"]="NOT_APPLICABLE"
    bug_path.write_text(json.dumps(bug_row),encoding="utf-8")
    sys.argv=["host_acceptance_ledger.py","--ledger",str(ledger),"--receipts",str(receipts),"--output",str(out)]
    mod.main();report=json.loads(out.read_text(encoding="utf-8"))
    failed=next(x for x in report["results"] if x["scope"]=="bug" and x["id"]==bugs[0]["id"])
    check(report["counts"]["FAIL"]==1 and failed["status"]=="FAIL" and "BUG_CHECKS_CANNOT_BE_NOT_APPLICABLE" in failed["reason"],"BUG host receipt cannot claim PASS with an N/A regression check")
print("TOTAL 10 PASS; strict host receipt evidence, SHA-256, capability declarations and BLOCKED fences")
