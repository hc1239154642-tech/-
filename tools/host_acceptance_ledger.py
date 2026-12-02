#!/usr/bin/env python3
"""Validate Windows Chrome host receipts for the 104-engine / BUG22 acceptance ledger.

This tool does not infer a PASS from source coverage, CI, a page-open event, or an
unverified screenshot. It never mutates the source ledger. Missing host material
is BLOCKED; explicit failed checks remain FAIL.
"""
from __future__ import annotations
import argparse, csv, json, re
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
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
        # Host evidence must identify an unambiguous instant, not a local wall
        # clock whose timezone cannot be reconstructed during later audits.
        return parsed.tzinfo is not None and parsed.utcoffset() is not None
    except ValueError:
        return False

def evidence_ok(rows, root: Path):
    if not isinstance(rows, list) or len(rows) < 2:
        return False
    seen_paths=set(); seen_hashes=set(); kinds=set()
    for item in rows:
        if not isinstance(item, dict) or set(item) != {"kind", "path", "sha256"}:
            return False
        if item["kind"] not in {"screenshot", "diagnostic", "trace", "export", "log"}:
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
        import hashlib
        if hashlib.sha256(target.read_bytes()).hexdigest().lower()!=item["sha256"].lower():
            return False
        # Evidence identity is the resolved file plus its bytes, not the
        # caller-supplied label. Otherwise one screenshot can be relabelled as
        # both a screenshot and a trace to satisfy the two-kind requirement.
        resolved=str(target)
        digest=item["sha256"].lower()
        if resolved in seen_paths or digest in seen_hashes: return False
        seen_paths.add(resolved);seen_hashes.add(digest);kinds.add(item["kind"])
    return len(kinds)>=2

def load_receipt(path, scope, ident, evidence_root, expected_commit, expected_extension_version):
    if not path.is_file():
        raise Blocked(f"HOST_RECEIPT_MISSING:{scope}:{ident}")
    row=json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(row,dict) or row.get("format")!=FORMAT or row.get("version")!=1 or row.get("scope")!=scope or row.get("id")!=ident:
        raise ValueError(f"RECEIPT_IDENTITY_MISMATCH:{scope}:{ident}")
    if not SHA.fullmatch(str(row.get("commitSha",""))) or not row.get("browserVersion") or not row.get("extensionVersion") or row.get("os")!="Windows" or row.get("browser")!="Chrome" or not parse_time(row.get("observedAt")):
        raise ValueError(f"HOST_ENVIRONMENT_OR_COMMIT_MISSING:{scope}:{ident}")
    if row["commitSha"]!=expected_commit or row["extensionVersion"]!=expected_extension_version:
        raise ValueError(f"HOST_RECEIPT_BUILD_IDENTITY_MISMATCH:{scope}:{ident}")
    if not evidence_ok(row.get("evidence"), evidence_root):
        raise ValueError(f"HOST_EVIDENCE_INCOMPLETE:{scope}:{ident}")
    checks=row.get("checks")
    required=ENGINE_CHECKS if scope=="engine" else BUG_CHECKS
    if not isinstance(checks,dict) or set(checks)!=set(required) or any(v not in {"PASS","FAIL","BLOCKED","NOT_APPLICABLE"} for v in checks.values()):
        raise ValueError(f"HOST_CHECK_MATRIX_INVALID:{scope}:{ident}")
    if scope=="engine":
        caps=row.get("capabilities")
        if not isinstance(caps,dict) or set(caps)!={"imageUpload","keywordSearch"} or type(caps.get("imageUpload")) is not bool or type(caps.get("keywordSearch")) is not bool or not any(caps.values()):
            raise ValueError(f"ENGINE_CAPABILITIES_MISSING:{ident}")
        if checks["upload"]=="NOT_APPLICABLE" and caps["imageUpload"] is not False:
            raise ValueError(f"UPLOAD_NA_WITHOUT_CAPABILITY_EVIDENCE:{ident}")
        if checks["upload"]!="NOT_APPLICABLE" and caps["imageUpload"] is False:
            raise ValueError(f"UPLOAD_CHECK_CONTRADICTS_CAPABILITY:{ident}")
        if checks["keyword"]=="NOT_APPLICABLE" and caps["keywordSearch"] is not False:
            raise ValueError(f"KEYWORD_NA_WITHOUT_CAPABILITY_EVIDENCE:{ident}")
        if checks["keyword"]!="NOT_APPLICABLE" and caps["keywordSearch"] is False:
            raise ValueError(f"KEYWORD_CHECK_CONTRADICTS_CAPABILITY:{ident}")
        if any(v=="NOT_APPLICABLE" for k,v in checks.items() if k not in {"keyword","upload"}):
            raise ValueError(f"UNSUPPORTED_NOT_APPLICABLE_CHECK:{ident}")
        if not isinstance(row.get("engineHost"),str) or not row["engineHost"] or not row.get("taskId") or not row.get("galleryTaskId"):
            raise ValueError(f"ENGINE_HOST_IDENTITY_MISSING:{ident}")
    else:
        for key in ("reproductionInput","expectedBehavior","observedBehavior"):
            if not isinstance(row.get(key),str) or not row[key].strip():
                raise ValueError(f"BUG_REPRODUCTION_EVIDENCE_MISSING:{ident}")
    return row

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--ledger",type=Path,default=Path("docs/M148D-104-ENGINE-AND-BUG22-HOST-ACCEPTANCE.csv"))
    ap.add_argument("--receipts",type=Path,required=True,help="directory containing engine-<id>.json and bug-<id>.json")
    ap.add_argument("--output",type=Path,required=True)
    ap.add_argument("--expected-commit",required=True,help="exact 40-character source commit installed in Windows Chrome")
    ap.add_argument("--expected-extension-version",required=True,help="exact manifest version installed in Windows Chrome")
    args=ap.parse_args()
    if not SHA.fullmatch(args.expected_commit) or not args.expected_extension_version.strip():
        raise ValueError("EXPECTED_BUILD_IDENTITY_INVALID")
    with args.ledger.open(encoding="utf-8-sig",newline="") as f: rows=list(csv.DictReader(f))
    engines=[r for r in rows if r["domain"]=="engine"]; bugs=[r for r in rows if r["domain"]=="bug"]
    if len(engines)!=104 or len(bugs)!=22 or len({r["id"] for r in engines})!=104 or len({r["id"] for r in bugs})!=22:
        raise ValueError("SOURCE_LEDGER_IDENTITY_OR_COUNT_MISMATCH")
    # The host ledger must reconcile to the authoritative product catalog and
    # original BUG handoff, not merely contain 104/22 unique arbitrary IDs.
    matrix_path=Path("docs/EF-G-104-engine-rule-matrix.csv")
    with matrix_path.open(encoding="utf-8-sig",newline="") as f:
        matrix_rows=list(csv.DictReader(f))
    source_engine_ids=[r.get("id","") for r in matrix_rows]
    if len(source_engine_ids)!=104 or len(set(source_engine_ids))!=104:
        raise ValueError("FORMAL_ENGINE_SOURCE_MATRIX_INVALID")
    if set(source_engine_ids)!={r["id"] for r in engines}:
        raise ValueError("HOST_LEDGER_ENGINE_ID_SET_MISMATCH")
    bug_source=Path("docs/EF-G-BUG22-HANDOFF.md").read_text(encoding="utf-8")
    bug_pattern=re.compile(r"^(?:000A|000B|00[1-9]|0(?:1[0-9]|20))$")
    source_bug_ids=[]
    for line in bug_source.splitlines():
        if line.startswith("|"):
            cells=line.split("|")
            if len(cells)>1 and bug_pattern.fullmatch(cells[1].strip()):
                source_bug_ids.append(cells[1].strip())
    if len(source_bug_ids)!=22 or len(set(source_bug_ids))!=22:
        raise ValueError("ORIGINAL_BUG_SOURCE_HANDOFF_INVALID")
    if set(source_bug_ids)!={r["id"] for r in bugs}:
        raise ValueError("HOST_LEDGER_BUG_ID_SET_MISMATCH")
    report={"format":FORMAT,"version":1,"sourceLedger":{"engines":104,"bugs":22},"counts":{"PASS":0,"FAIL":0,"BLOCKED":0},"results":[]}
    for scope,items in (("engine",engines),("bug",bugs)):
        for item in items:
            ident=item["id"];path=args.receipts/f"{scope}-{ident}.json"
            try:
                r=load_receipt(path,scope,ident,args.receipts,args.expected_commit,args.expected_extension_version)
                vals=list(r["checks"].values())
                status="FAIL" if "FAIL" in vals else "BLOCKED" if "BLOCKED" in vals else "PASS"
                if scope=="engine" and status=="PASS" and (r["checks"]["upload"] not in {"PASS","NOT_APPLICABLE"} or r["checks"]["siteAccepted"]!="PASS" or r["checks"]["resultRoute"]!="PASS" or r["checks"]["collection"]!="PASS" or r["checks"]["duplicateUpload"]!="PASS" or r["checks"]["galleryOwnership"]!="PASS" or r.get("taskId")!=r.get("galleryTaskId")):
                    status="FAIL"
                report["counts"][status]+=1
                report["results"].append({"scope":scope,"id":ident,"status":status,"commitSha":r["commitSha"],"evidenceCount":len(r["evidence"]),"checks":r["checks"]})
            except Blocked as exc:
                report["counts"]["BLOCKED"]+=1
                report["results"].append({"scope":scope,"id":ident,"status":"BLOCKED","reason":str(exc)})
            except (ValueError, json.JSONDecodeError) as exc:
                report["counts"]["FAIL"]+=1
                report["results"].append({"scope":scope,"id":ident,"status":"FAIL","reason":str(exc)})
    report["accepted"]=report["counts"]=={"PASS":126,"FAIL":0,"BLOCKED":0}
    args.output.parent.mkdir(parents=True,exist_ok=True)
    args.output.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(json.dumps({"counts":report["counts"],"accepted":report["accepted"],"output":str(args.output)},ensure_ascii=False))
    return 0 if report["counts"]["FAIL"]==0 else 2

if __name__=="__main__":
    raise SystemExit(main())
