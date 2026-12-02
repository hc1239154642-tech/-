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
    check(mod.parse_time("2026-12-01T10:00:00Z") and mod.parse_time("2026-12-01T18:00:00+08:00"),"UTC and offset-aware host timestamps are accepted")
    check(not mod.parse_time("2026-12-01T10:00:00"),"timezone-naive host timestamps are rejected")
    duplicate_path=[{"kind":"screenshot","path":"screen.png","sha256":ev[0]["sha256"]},{"kind":"trace","path":"screen.png","sha256":ev[0]["sha256"]}]
    check(not mod.evidence_ok(duplicate_path,receipts),"one file cannot be relabelled as two evidence kinds")
    (receipts/"screen-copy.png").write_bytes(b"screen")
    duplicate_bytes=[{"kind":"screenshot","path":"screen.png","sha256":ev[0]["sha256"]},{"kind":"trace","path":"screen-copy.png","sha256":ev[0]["sha256"]}]
    check(not mod.evidence_ok(duplicate_bytes,receipts),"copied identical bytes cannot masquerade as independent evidence")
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
    row["checks"]["upload"]="NOT_APPLICABLE";row["checks"]["keyword"]="PASS";row["capabilities"]["imageUpload"]=False;row["capabilities"]["keywordSearch"]=True
    (receipts/("engine-"+engines[0]["id"]+".json")).write_text(json.dumps(row))
    sys.argv=["host_acceptance_ledger.py","--ledger",str(ledger),"--receipts",str(receipts),"--output",str(out)]
    mod.main();report=json.loads(out.read_text(encoding="utf-8"))
    check(report["counts"]["FAIL"]==0,"not-applicable upload requires explicit no-upload capability evidence")
    row["capabilities"]["imageUpload"]=True;row["capabilities"]["keywordSearch"]=True
    (receipts/("engine-"+engines[0]["id"]+".json")).write_text(json.dumps(row))
    sys.argv=["host_acceptance_ledger.py","--ledger",str(ledger),"--receipts",str(receipts),"--output",str(out)]
    mod.main();report=json.loads(out.read_text(encoding="utf-8"))
    check(report["counts"]["FAIL"]==1,"upload N/A cannot contradict declared upload capability")
print("TOTAL 10 PASS; strict host receipt evidence, unique artifact identity, timezone-aware timestamps, capability declarations and BLOCKED fences")
