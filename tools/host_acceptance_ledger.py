#!/usr/bin/env python3
"""Validate Windows Chrome host receipts for the 104-engine / BUG22 acceptance ledger.

This tool does not infer a PASS from source coverage, CI, a page-open event, or an
unverified screenshot. It never mutates the source ledger. Missing host material
is BLOCKED; explicit failed checks remain FAIL.
"""
from __future__ import annotations
import argparse, csv, json, re, hashlib
from datetime import datetime
from pathlib import Path

FORMAT = "jingsou-host-acceptance"
SHA = re.compile(r"^[a-f0-9]{40}$")
HASH = re.compile(r"^[a-fA-F0-9]{64}$")
ENGINE_CHECKS = ("entry", "keyword", "upload", "siteAccepted", "resultRoute", "collection", "pagination", "negative", "recovery", "duplicateUpload", "galleryOwnership")
BUG_CHECKS = ("reproduction", "fixedBehavior", "regression", "adjacentRegression")

class Blocked(Exception): pass

def parse_time(value):
    if not isinstance(value, str) or not value:
        return False
    try:
        stamp=datetime.fromisoformat(value.replace("Z", "+00:00"))
        return stamp.tzinfo is not None and stamp.utcoffset() is not None
    except ValueError:
        return False

def evidence_ok(rows, root: Path):
    if not isinstance(rows, list) or len(rows) < 2:
        return False
    seen_paths=set(); seen_digests=set(); kinds=set()
    for item in rows:
        if not isinstance(item, dict) or set(item) != {"kind", "path", "sha256"}:
            return False
        if not isinstance(item["kind"], str) or item["kind"] not in {"screenshot", "diagnostic", "trace", "export", "log"}:
            return False
        if not isinstance(item["path"], str) or not item["path"] or "\\" in item["path"] or Path(item["path"]).is_absolute() or ".." in Path(item["path"]).parts:
            return False
        if not isinstance(item["sha256"], str) or not HASH.fullmatch(item["sha256"]):
            return False
        target=(root/item["path"]).resolve()
        try:
            target.relative_to(root.resolve())
        except ValueError:
            return False
        if not target.is_file():
            return False
        digest=hashlib.sha256(target.read_bytes()).hexdigest()
        if digest!=item["sha256"].lower():
            return False
        if target in seen_paths or digest in seen_digests: return False
        seen_paths.add(target);seen_digests.add(digest);kinds.add(item["kind"])
    return "screenshot" in kinds and len(kinds)>=2

def load_receipt(path, scope, ident, evidence_root, expected):
    if not path.is_file():
        raise Blocked(f"HOST_RECEIPT_MISSING:{scope}:{ident}")
    row=json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(row,dict) or row.get("format")!=FORMAT or row.get("version")!=1 or row.get("scope")!=scope or row.get("id")!=ident:
        raise ValueError(f"RECEIPT_IDENTITY_MISMATCH:{scope}:{ident}")
    if not SHA.fullmatch(str(row.get("commitSha",""))) or not row.get("browserVersion") or not row.get("extensionVersion") or row.get("os")!="Windows" or row.get("browser")!="Chrome" or not parse_time(row.get("observedAt")):
        raise ValueError(f"HOST_ENVIRONMENT_OR_COMMIT_MISSING:{scope}:{ident}")
    if any(row.get(k)!=v for k,v in expected.items()):
        raise ValueError(f"HOST_CANDIDATE_MISMATCH:{scope}:{ident}")
    if not evidence_ok(row.get("evidence"), evidence_root):
        raise ValueError(f"HOST_EVIDENCE_INCOMPLETE:{scope}:{ident}")
    checks=row.get("checks")
    required=ENGINE_CHECKS if scope=="engine" else BUG_CHECKS
    if not isinstance(checks,dict) or set(checks)!=set(required) or any(not isinstance(v,str) or v not in {"PASS","FAIL","BLOCKED","NOT_APPLICABLE"} for v in checks.values()):
        raise ValueError(f"HOST_CHECK_MATRIX_INVALID:{scope}:{ident}")
    if scope=="engine":
        caps=row.get("capabilities")
        if not isinstance(caps,dict) or set(caps)!={"imageUpload","keywordSearch"} or type(caps.get("imageUpload")) is not bool or type(caps.get("keywordSearch")) is not bool or not any(caps.values()):
            raise ValueError(f"ENGINE_CAPABILITIES_MISSING:{ident}")
        if checks["upload"]=="NOT_APPLICABLE" and caps["imageUpload"] is not False:
            raise ValueError(f"UPLOAD_NA_WITHOUT_CAPABILITY_EVIDENCE:{ident}")
        if checks["upload"]!="NOT_APPLICABLE" and caps["imageUpload"] is False:
            raise ValueError(f"UPLOAD_CHECK_CONTRADICTS_CAPABILITY:{ident}")
        if checks["duplicateUpload"]=="NOT_APPLICABLE" and caps["imageUpload"] is not False:
            raise ValueError(f"DUPLICATE_UPLOAD_NA_WITHOUT_CAPABILITY_EVIDENCE:{ident}")
        if checks["duplicateUpload"]!="NOT_APPLICABLE" and caps["imageUpload"] is False:
            raise ValueError(f"DUPLICATE_UPLOAD_CHECK_CONTRADICTS_CAPABILITY:{ident}")
        if checks["keyword"]=="NOT_APPLICABLE" and caps["keywordSearch"] is not False:
            raise ValueError(f"KEYWORD_NA_WITHOUT_CAPABILITY_EVIDENCE:{ident}")
        if checks["keyword"]!="NOT_APPLICABLE" and caps["keywordSearch"] is False:
            raise ValueError(f"KEYWORD_CHECK_CONTRADICTS_CAPABILITY:{ident}")
        if any(v=="NOT_APPLICABLE" for k,v in checks.items() if k not in {"keyword","upload","duplicateUpload"}):
            raise ValueError(f"UNSUPPORTED_NOT_APPLICABLE_CHECK:{ident}")
        if any(not isinstance(row.get(key), str) or not row[key].strip()
               for key in ("engineHost", "taskId", "galleryTaskId")):
            raise ValueError(f"ENGINE_HOST_IDENTITY_MISSING:{ident}")
    else:
        if any(v=="NOT_APPLICABLE" for v in checks.values()):
            raise ValueError(f"BUG_CHECKS_CANNOT_BE_NOT_APPLICABLE:{ident}")
        for key in ("reproductionInput","expectedBehavior","observedBehavior"):
            if not isinstance(row.get(key),str) or not row[key].strip():
                raise ValueError(f"BUG_REPRODUCTION_EVIDENCE_MISSING:{ident}")
    return row

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--ledger",type=Path,default=Path("docs/M148D-104-ENGINE-AND-BUG22-HOST-ACCEPTANCE.csv"))
    ap.add_argument("--receipts",type=Path,required=True,help="directory containing engine-<id>.json and bug-<id>.json")
    ap.add_argument("--output",type=Path,required=True)
    ap.add_argument("--expected-commit",required=True,help="exact installed source commit from trusted build record")
    ap.add_argument("--expected-extension-version",required=True)
    ap.add_argument("--expected-archive-sha256",required=True,help="exact installed ZIP digest from trusted build record")
    args=ap.parse_args()
    if not SHA.fullmatch(args.expected_commit) or not re.fullmatch(r"[0-9]+(?:\.[0-9]+){1,3}",args.expected_extension_version) or not HASH.fullmatch(args.expected_archive_sha256):
        ap.error("invalid expected candidate identity")
    expected={"commitSha":args.expected_commit,"extensionVersion":args.expected_extension_version,"archiveSha256":args.expected_archive_sha256.lower()}
    with args.ledger.open(encoding="utf-8-sig",newline="") as f: rows=list(csv.DictReader(f))
    engines=[r for r in rows if r["domain"]=="engine"]; bugs=[r for r in rows if r["domain"]=="bug"]
    if len(rows)!=126 or len(engines)!=104 or len(bugs)!=22 or len({r["id"] for r in engines})!=104 or len({r["id"] for r in bugs})!=22 or any(not re.fullmatch(r"[A-Za-z0-9_-]+",r["id"]) for r in rows):
        raise ValueError("SOURCE_LEDGER_IDENTITY_OR_COUNT_MISMATCH")
    report={"format":FORMAT,"version":2,"candidate":expected,"sourceLedger":{"engines":104,"bugs":22,"sha256":hashlib.sha256(args.ledger.read_bytes()).hexdigest()},"counts":{"PASS":0,"FAIL":0,"BLOCKED":0},"results":[]}
    evidence_owners={}
    for scope,items in (("engine",engines),("bug",bugs)):
        for item in items:
            ident=item["id"];path=args.receipts/f"{scope}-{ident}.json"
            try:
                r=load_receipt(path,scope,ident,args.receipts,expected)
                vals=list(r["checks"].values())
                status="FAIL" if "FAIL" in vals else "BLOCKED" if "BLOCKED" in vals else "PASS"
                if scope=="engine" and status=="PASS" and (r["checks"]["upload"] not in {"PASS","NOT_APPLICABLE"} or r["checks"]["siteAccepted"]!="PASS" or r["checks"]["resultRoute"]!="PASS" or r["checks"]["collection"]!="PASS" or r["checks"]["duplicateUpload"] not in {"PASS","NOT_APPLICABLE"} or r["checks"]["galleryOwnership"]!="PASS" or r.get("taskId")!=r.get("galleryTaskId")):
                    status="FAIL"
                index=len(report["results"])
                for proof in r["evidence"]:
                    evidence_owners.setdefault(proof["sha256"].lower(),set()).add(index)
                report["counts"][status]+=1
                report["results"].append({"scope":scope,"id":ident,"status":status,"commitSha":r["commitSha"],"evidenceCount":len(r["evidence"]),"checks":r["checks"]})
            except Blocked as exc:
                report["counts"]["BLOCKED"]+=1
                report["results"].append({"scope":scope,"id":ident,"status":"BLOCKED","reason":str(exc)})
            except (ValueError, OSError, RuntimeError, UnicodeError) as exc:
                report["counts"]["FAIL"]+=1
                report["results"].append({"scope":scope,"id":ident,"status":"FAIL","reason":str(exc)})
    # Order independent: every receipt sharing the same proof bytes is invalid.
    reused=set().union(*(owners for owners in evidence_owners.values() if len(owners)>1))
    for index in sorted(reused):
        row=report["results"][index];report["counts"][row["status"]]-=1
        row["status"]="FAIL";row["reason"]="HOST_EVIDENCE_REUSED_ACROSS_RECEIPTS";report["counts"]["FAIL"]+=1
    report["structural_pass"]=report["counts"]=={"PASS":126,"FAIL":0,"BLOCKED":0}
    # Hashes bind bytes, not the truth of screenshots or host observations.
    # Human review of actual source/host evidence is a separate release gate.
    report["accepted"]=False
    report["review_status"]="PENDING_MANUAL_HOST_REVIEW" if report["structural_pass"] else "BLOCKED"
    args.output.parent.mkdir(parents=True,exist_ok=True)
    args.output.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(json.dumps({"counts":report["counts"],"accepted":report["accepted"],"output":str(args.output)},ensure_ascii=False))
    return 0 if report["structural_pass"] else 2

if __name__=="__main__":
    raise SystemExit(main())
