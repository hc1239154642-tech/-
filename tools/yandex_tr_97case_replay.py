#!/usr/bin/env python3
"""Validate one Yandex TR upload against the historical 97-result gallery baseline.

The historical diagnostic log records 97 retained results from ONE uploaded image.
It does not contain the original input image bytes, 97 card identities, image hashes,
or the exact result URL. This validator never invents those missing records.
"""
from __future__ import annotations
import argparse
import hashlib
import json
import re
from urllib.parse import urlsplit
from pathlib import Path, PurePosixPath
from datetime import datetime
from output_path_safety import atomic_write_text, assert_output_disjoint, contained_file

FORMAT = "jingsou-yandex-tr-97-result-baseline"
REPLAY_FORMAT = "jingsou-yandex-tr-97-result-replay"
EXPECTED_RESULTS = 97
HISTORICAL_TASK = "d8a70fe0-8543-4efe-bdc7-359476e2f10b"
HISTORICAL_LOG_SHA256 = "98d722554e99aa980e1966bfa6d5cabc156f77d49203de704bd9a7c6c1fee5de"


class BlockedInput(Exception):
    pass


def safe_relative_path(raw: object) -> str:
    if not isinstance(raw, str) or not raw or len(raw) > 500 or "\\" in raw:
        raise ValueError("imageFile must be a safe relative POSIX path")
    p = PurePosixPath(raw)
    if p.is_absolute() or any(part in ("", ".", "..") for part in p.parts):
        raise ValueError("imageFile path traversal or absolute path rejected")
    if p.parts and re.match(r"^[A-Za-z]:", p.parts[0]):
        raise ValueError("drive-qualified imageFile path rejected")
    return str(p)


def load_manifest(path: Path, image_root: Path) -> tuple[dict, dict]:
    if not path.is_file():
        raise BlockedInput("ORIGINAL_97_RESULT_MANIFEST_MISSING")
    pack = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(pack, dict) or set(pack) != {
        "format", "version", "region", "historicalRun", "inputImage", "resultCards"
    }:
        raise ValueError("manifest top-level schema mismatch")
    if pack["format"] != FORMAT or pack["version"] != 1 or pack["region"] != "yandex-tr":
        raise ValueError("manifest format/version/region mismatch")
    hist = pack["historicalRun"]
    expected_hist = {
        "taskId": HISTORICAL_TASK, "sourceLogSha256": HISTORICAL_LOG_SHA256,
        "retainedCount": 97, "failureCount": 4, "eventCount": 29,
        "inputBytes": 418330, "uploadFileInputAcceptedEvents": 4, "finalStatus": "done"
    }
    if hist != expected_hist:
        raise ValueError("historical run reference does not match the immutable 2026-11-26 log")
    image = pack["inputImage"]
    if not isinstance(image, dict) or set(image) != {"imageFile", "sha256"}:
        raise ValueError("inputImage schema mismatch")
    rel = safe_relative_path(image["imageFile"])
    if not isinstance(image["sha256"], str) or not re.fullmatch(r"[a-fA-F0-9]{64}", image["sha256"]):
        raise ValueError("input image SHA-256 invalid")
    try:
        image_path = contained_file(image_root, rel)
    except FileNotFoundError as exc:
        raise BlockedInput("ORIGINAL_UPLOADED_INPUT_IMAGE_MISSING") from exc
    input_bytes = image_path.read_bytes()
    if len(input_bytes) != hist["inputBytes"]:
        raise ValueError("original input image byte size mismatch")
    digest = hashlib.sha256(input_bytes).hexdigest()
    if digest.lower() != image["sha256"].lower():
        raise ValueError("original input image SHA-256 mismatch")

    cards = pack["resultCards"]
    if not isinstance(cards, list) or len(cards) < EXPECTED_RESULTS:
        raise BlockedInput("HISTORICAL_97_RESULT_CARD_IDENTITIES_MISSING")
    if len(cards) > EXPECTED_RESULTS:
        raise ValueError("historical result card manifest must contain exactly 97 records")
    seen = set()
    hashes = []
    for row in cards:
        if not isinstance(row, dict) or set(row) != {"cardKey", "imageFile", "imageSha256"}:
            raise ValueError("historical result card record schema mismatch")
        key, image_hash = row["cardKey"], row["imageSha256"]
        if not isinstance(key, str) or not re.fullmatch(r"[a-fA-F0-9]{64}", key) or key in seen:
            raise ValueError("historical result card key missing, invalid or duplicated")
        if not isinstance(image_hash, str) or not re.fullmatch(r"[a-fA-F0-9]{64}", image_hash):
            raise ValueError("historical result image SHA-256 invalid")
        rel_result = safe_relative_path(row["imageFile"])
        try:
            result_path = contained_file(image_root, rel_result)
        except FileNotFoundError as exc:
            raise BlockedInput("HISTORICAL_RESULT_IMAGE_MISSING:" + key) from exc
        actual_hash = hashlib.sha256(result_path.read_bytes()).hexdigest()
        if actual_hash.lower() != image_hash.lower():
            raise ValueError("historical result image SHA-256 mismatch:" + key)
        seen.add(key)
        hashes.append(image_hash.lower())
    unique_hashes = set(hashes)
    baseline = {"cardKeys": seen, "cardHashes": {row["cardKey"]: row["imageSha256"].lower() for row in cards}, "retainedCount": len(cards),
                "uniqueCardCount": len(unique_hashes),
                "duplicateCardCount": len(cards) - len(unique_hashes),
                "inputSha256": digest,
                "sourcePaths": [str(image_path)] + [str(contained_file(image_root, safe_relative_path(row["imageFile"]))) for row in cards]}
    return pack, baseline


def parse_aware_time(value):
    if not isinstance(value,str) or not value:return False
    try:
        stamp=datetime.fromisoformat(value.replace("Z","+00:00"))
        return stamp.tzinfo is not None and stamp.utcoffset() is not None
    except ValueError:return False

def validate_evidence(rows,receipt_root:Path):
    if not isinstance(rows,list) or len(rows)<2:raise BlockedInput("HOST_EVIDENCE_FILES_MISSING")
    root=receipt_root.resolve(strict=True);seen_paths=set();seen_hashes=set();verified=[]
    allowed={"screenshot","diagnostic","trace","export","log"}
    for item in rows:
        if not isinstance(item,dict) or set(item)!={"kind","path","sha256"}:raise ValueError("HOST_EVIDENCE_RECORD_SCHEMA_MISMATCH")
        if not isinstance(item["kind"],str) or item["kind"] not in allowed:raise ValueError("HOST_EVIDENCE_KIND_INVALID")
        if not isinstance(item["path"],str) or not item["path"]:raise ValueError("HOST_EVIDENCE_PATH_INVALID")
        rel=safe_relative_path(item["path"])
        if not isinstance(item["sha256"],str) or not re.fullmatch(r"[a-fA-F0-9]{64}",item["sha256"]):raise ValueError("HOST_EVIDENCE_SHA256_INVALID")
        try:path=contained_file(root,rel)
        except FileNotFoundError as exc:raise BlockedInput("HOST_EVIDENCE_FILE_MISSING:"+rel) from exc
        actual=hashlib.sha256(path.read_bytes()).hexdigest()
        if actual.lower()!=item["sha256"].lower():raise ValueError("HOST_EVIDENCE_SHA256_MISMATCH:"+rel)
        if str(path) in seen_paths or actual in seen_hashes:raise ValueError("HOST_EVIDENCE_DUPLICATED")
        seen_paths.add(str(path));seen_hashes.add(actual);verified.append(path)
    return verified

def validate_replay(manifest:dict,baseline:dict,receipt_path:Path|None,archive_path:Path,
                    expected_commit:str,expected_extension_version:str,
                    expected_archive_sha256:str,browser_version:str)->dict:
    if not receipt_path or not receipt_path.is_file():raise BlockedInput("WINDOWS_CHROME_REPLAY_RECEIPT_MISSING")
    if not archive_path or not archive_path.is_file():raise BlockedInput("CANDIDATE_INSTALL_ARCHIVE_MISSING")
    if not re.fullmatch(r"[a-f0-9]{40}",str(expected_commit or "")):raise ValueError("TRUSTED_EXPECTED_COMMIT_INVALID")
    if not re.fullmatch(r"[a-fA-F0-9]{64}",str(expected_archive_sha256 or "")):raise ValueError("TRUSTED_EXPECTED_ARCHIVE_SHA256_INVALID")
    if not expected_extension_version or not browser_version:raise ValueError("TRUSTED_EXPECTED_VERSION_MISSING")
    actual_archive_sha=hashlib.sha256(archive_path.read_bytes()).hexdigest()
    if actual_archive_sha.lower()!=expected_archive_sha256.lower():raise ValueError("CANDIDATE_INSTALL_ARCHIVE_SHA256_MISMATCH")
    payload=json.loads(receipt_path.read_text(encoding="utf-8"))
    required_top={"format","version","region","commitSha","archiveSha256","hostPlatform","browserName","browserVersion","extensionVersion","runAt","case"}
    if not isinstance(payload,dict) or set(payload)!=required_top:raise ValueError("replay receipt top-level schema mismatch")
    if payload.get("format")!=REPLAY_FORMAT or type(payload.get("version")) is not int or payload.get("version")!=2 or payload.get("region")!="yandex-tr":raise ValueError("replay receipt format/version/region mismatch")
    if payload["commitSha"]!=expected_commit:raise ValueError("REPLAY_CANDIDATE_COMMIT_MISMATCH")
    if not isinstance(payload["archiveSha256"],str) or not re.fullmatch(r"[a-fA-F0-9]{64}",payload["archiveSha256"]) or payload["archiveSha256"].lower()!=actual_archive_sha.lower():raise ValueError("REPLAY_CANDIDATE_ARCHIVE_SHA256_MISMATCH")
    if payload["hostPlatform"]!="Windows" or payload["browserName"]!="Chrome":raise ValueError("REPLAY_HOST_PLATFORM_OR_BROWSER_MISMATCH")
    if payload["browserVersion"]!=browser_version:raise ValueError("browser version mismatch")
    if payload["extensionVersion"]!=expected_extension_version:raise ValueError("extension version mismatch")
    if not parse_aware_time(payload["runAt"]):raise ValueError("REPLAY_RUN_AT_MUST_BE_TIMEZONE_AWARE")
    row=payload.get("case")
    required={"status","uploadHandoffCount","controlledRecoveryCount","resultRoute","resultRouteConfirmed","tabId","documentId","taskId","engineId","galleryTaskId","retainedCount","uniqueCardCount","duplicateUploadCount","duplicateCardCount","galleryCards","evidenceRef","uploadInputSha256","evidence"}
    if not isinstance(row,dict) or set(row)!=required:raise BlockedInput("REPLAY_RECEIPT_FIELDS_MISSING")
    if row["status"]!="completed":raise BlockedInput("WINDOWS_CHROME_REPLAY_NOT_COMPLETED")
    for key in ("uploadHandoffCount","controlledRecoveryCount","tabId","retainedCount","uniqueCardCount","duplicateUploadCount","duplicateCardCount"):
        if not isinstance(row[key],int) or isinstance(row[key],bool):raise ValueError("invalid integer receipt field: "+key)
    failures=[]
    if row["uploadHandoffCount"] not in (1,2):failures.append("UPLOAD_HANDOFF_COUNT_OUT_OF_BOUNDS")
    if row["controlledRecoveryCount"]!=row["uploadHandoffCount"]-1:failures.append("CONTROLLED_RECOVERY_COUNT_MISMATCH")
    if row["engineId"]!="yandex-tr":failures.append("ENGINE_ID_MISMATCH")
    if not isinstance(row["uploadInputSha256"],str) or not re.fullmatch(r"[a-fA-F0-9]{64}",row["uploadInputSha256"]):failures.append("UPLOAD_INPUT_SHA256_INVALID")
    elif row["uploadInputSha256"].lower()!=baseline["inputSha256"].lower():failures.append("UPLOAD_INPUT_SHA256_MISMATCH")
    try:
        route=urlsplit(row["resultRoute"])
        if route.scheme!="https" or route.hostname not in ("yandex.com.tr","www.yandex.com.tr") or row["resultRouteConfirmed"] is not True:failures.append("RESULT_ROUTE_UNCONFIRMED_OR_WRONG_REGION")
    except Exception:failures.append("RESULT_ROUTE_INVALID")
    if row["tabId"]<1 or not isinstance(row["documentId"],str) or not row["documentId"].strip():failures.append("TAB_DOCUMENT_ID_MISSING")
    if not isinstance(row["taskId"],str) or not row["taskId"].strip() or row["taskId"]==HISTORICAL_TASK:failures.append("NEW_REPLAY_TASK_ID_INVALID")
    if not isinstance(row["galleryTaskId"],str) or row["galleryTaskId"]!=row["taskId"]:failures.append("GALLERY_TASK_OWNERSHIP_MISMATCH")
    if row["retainedCount"]!=EXPECTED_RESULTS or row["retainedCount"]!=baseline["retainedCount"]:failures.append("RETAINED_COUNT_MISMATCH")
    if row["uniqueCardCount"]!=baseline["uniqueCardCount"]:failures.append("UNIQUE_CARD_COUNT_MISMATCH")
    if row["duplicateUploadCount"]!=0:failures.append("DUPLICATE_UPLOAD")
    if row["duplicateCardCount"]!=baseline["duplicateCardCount"]:failures.append("DUPLICATE_CARD_COUNT_MISMATCH")
    gallery_cards=row["galleryCards"];actual_cards={}
    if not isinstance(gallery_cards,list) or len(gallery_cards)!=EXPECTED_RESULTS:failures.append("HISTORICAL_GALLERY_CARD_IDENTITY_MISMATCH")
    else:
        for card in gallery_cards:
            if (not isinstance(card,dict) or set(card)!={"cardKey","imageSha256"} or not isinstance(card.get("cardKey"),str)
                or not re.fullmatch(r"[a-fA-F0-9]{64}",card["cardKey"]) or not isinstance(card.get("imageSha256"),str)
                or not re.fullmatch(r"[a-fA-F0-9]{64}",card["imageSha256"]) or card["cardKey"] in actual_cards):
                failures.append("HISTORICAL_GALLERY_CARD_IDENTITY_MISMATCH");break
            actual_cards[card["cardKey"]]=card["imageSha256"].lower()
        if not failures and actual_cards!=baseline["cardHashes"]:failures.append("HISTORICAL_GALLERY_IMAGE_HASH_MISMATCH")
    if not isinstance(row["evidenceRef"],str) or not row["evidenceRef"].strip():failures.append("HOST_EVIDENCE_REFERENCE_MISSING")
    evidence_paths=validate_evidence(row["evidence"],receipt_path.parent)
    return {"format":REPLAY_FORMAT,"version":2,"region":"yandex-tr","historicalTaskId":HISTORICAL_TASK,
      "replayTaskId":row["taskId"],"expectedRetainedCount":EXPECTED_RESULTS,"maximumUploadHandoffs":2,
      "maximumControlledRecoveryHandoffs":1,"expectedGalleryCardIdentities":EXPECTED_RESULTS,
      "status":"FAIL" if failures else "PASS","reasons":failures,
      "counts":{"PASS":0 if failures else 1,"FAIL":1 if failures else 0,"BLOCKED":0},
      "accepted":False,"acceptanceStatus":"PENDING_MANUAL_REVIEW","manualReviewRequired":True,
      "structuralOnly":True,"_evidencePaths":[str(x) for x in evidence_paths]}


def write_validation_report(output:Path,report:dict,input_paths):
    atomic_write_text(output,json.dumps(report,ensure_ascii=False,indent=2)+"\\n",input_paths)

def main()->int:
    parser=argparse.ArgumentParser()
    parser.add_argument("--manifest",type=Path,required=True)
    parser.add_argument("--images-root",type=Path,required=True)
    parser.add_argument("--receipt",type=Path,required=True)
    parser.add_argument("--archive",type=Path,required=True)
    parser.add_argument("--expected-commit",required=True)
    parser.add_argument("--expected-extension-version",required=True)
    parser.add_argument("--expected-archive-sha256",required=True)
    parser.add_argument("--browser-version",required=True)
    parser.add_argument("--output",type=Path,required=True)
    args=parser.parse_args()
    input_paths=[args.manifest,args.receipt,args.archive]
    assert_output_disjoint(args.output,input_paths)
    try:
        raw_manifest=json.loads(args.manifest.read_text(encoding="utf-8"))
        input_paths.append(args.images_root/safe_relative_path(raw_manifest["inputImage"]["imageFile"]))
        for item in raw_manifest.get("resultCards",[]):input_paths.append(args.images_root/safe_relative_path(item["imageFile"]))
    except (OSError,ValueError,KeyError,TypeError,json.JSONDecodeError):pass
    try:
        raw_receipt=json.loads(args.receipt.read_text(encoding="utf-8"))
        for item in raw_receipt.get("case",{}).get("evidence",[]):
            if isinstance(item,dict) and isinstance(item.get("path"),str):input_paths.append(args.receipt.parent/safe_relative_path(item["path"]))
    except (OSError,ValueError,KeyError,TypeError,json.JSONDecodeError):pass
    assert_output_disjoint(args.output,input_paths)
    try:
        manifest,baseline=load_manifest(args.manifest,args.images_root)
        input_paths.extend(Path(x) for x in baseline["sourcePaths"])
        report=validate_replay(manifest,baseline,args.receipt,args.archive,args.expected_commit,args.expected_extension_version,args.expected_archive_sha256,args.browser_version)
        input_paths.extend(Path(x) for x in report.pop("_evidencePaths",[]))
    except BlockedInput as exc:
        report={"format":REPLAY_FORMAT,"version":2,"region":"yandex-tr","status":"BLOCKED","accepted":False,
          "acceptanceStatus":"PENDING_MANUAL_REVIEW","manualReviewRequired":True,"structuralOnly":True,
          "counts":{"PASS":0,"FAIL":0,"BLOCKED":1},"reason":str(exc)}
    except (OSError,ValueError,TypeError,json.JSONDecodeError) as exc:
        report={"format":REPLAY_FORMAT,"version":2,"region":"yandex-tr","status":"FAIL","accepted":False,
          "acceptanceStatus":"PENDING_MANUAL_REVIEW","manualReviewRequired":True,"structuralOnly":True,
          "counts":{"PASS":0,"FAIL":1,"BLOCKED":0},"reason":str(exc)}
    write_validation_report(args.output,report,input_paths)
    print(json.dumps({k:report.get(k) for k in ("status","counts","accepted","acceptanceStatus","reason","reasons")},ensure_ascii=False))
    return 0 if report.get("status")=="PASS" else 2 if report.get("status")=="BLOCKED" else 1


if __name__ == "__main__":
    raise SystemExit(main())
