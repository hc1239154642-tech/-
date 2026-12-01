#!/usr/bin/env python3
"""Validate the original Yandex TR 97-case corpus and real Windows Chrome replay receipts.

This tool never creates images or fabricates replay outcomes. Missing source images or
host receipts are reported BLOCKED, not PASS.
"""
from __future__ import annotations
import argparse
import hashlib
import json
import re
from pathlib import Path, PurePosixPath
from datetime import datetime, timezone

FORMAT = "jingsou-yandex-tr-97-case-manifest"
REPLAY_FORMAT = "jingsou-yandex-tr-97-case-replay"
EXPECTED_CASES = 97
ENGINE_ID = "yandex-tr"


def safe_relative_image_path(raw: object) -> str:
    if not isinstance(raw, str) or not raw or len(raw) > 500 or "\\" in raw:
        raise ValueError("imageFile must be a safe relative POSIX path")
    p = PurePosixPath(raw)
    if p.is_absolute() or any(part in ("", ".", "..") for part in p.parts):
        raise ValueError("imageFile path traversal or absolute path rejected")
    if p.parts and re.match(r"^[A-Za-z]:", p.parts[0]):
        raise ValueError("drive-qualified imageFile path rejected")
    return str(p)


def load_manifest(path: Path, image_root: Path) -> tuple[dict, list[dict]]:
    pack = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(pack, dict) or set(pack) != {"format", "version", "region", "cases"}:
        raise ValueError("manifest top-level schema mismatch")
    if pack["format"] != FORMAT or pack["version"] != 1 or pack["region"] != ENGINE_ID:
        raise ValueError("manifest format/version/region mismatch")
    cases = pack["cases"]
    if not isinstance(cases, list) or len(cases) != EXPECTED_CASES:
        raise ValueError("historical manifest must contain exactly 97 cases")
    seen = set()
    validated = []
    for row in cases:
        required = {"caseId", "imageFile", "sha256", "region", "expectedRoute",
                    "expectedResultCount", "historicalOutcome"}
        optional = {"expectedGalleryTaskId", "expectedEngineId"}
        if not isinstance(row, dict) or not required.issubset(row) or set(row) - required - optional:
            raise ValueError("case record schema mismatch")
        case_id = row["caseId"]
        if not isinstance(case_id, str) or not case_id.strip() or len(case_id) > 120 or case_id in seen:
            raise ValueError("caseId missing, invalid or duplicated")
        seen.add(case_id)
        rel = safe_relative_image_path(row["imageFile"])
        if row["region"] != ENGINE_ID:
            raise ValueError("case region must be yandex-tr")
        if not isinstance(row["sha256"], str) or not re.fullmatch(r"[a-fA-F0-9]{64}", row["sha256"]):
            raise ValueError("case SHA-256 invalid")
        if not isinstance(row["expectedRoute"], str) or not row["expectedRoute"]:
            raise ValueError("expectedRoute missing")
        count = row["expectedResultCount"]
        if count is not None and (not isinstance(count, int) or isinstance(count, bool) or count < 0):
            raise ValueError("expectedResultCount must be non-negative integer or null")
        if not isinstance(row["historicalOutcome"], str) or not row["historicalOutcome"].strip():
            raise ValueError("historicalOutcome must preserve original recorded outcome")
        for key in ("expectedGalleryTaskId", "expectedEngineId"):
            if key in row and row[key] is not None and not isinstance(row[key], str):
                raise ValueError(f"{key} must be string or null")
        source = image_root / rel
        if not source.is_file():
            validated.append({"caseId": case_id, "imageFile": rel, "status": "BLOCKED",
                              "reason": "ORIGINAL_IMAGE_MISSING"})
            continue
        digest = hashlib.sha256(source.read_bytes()).hexdigest()
        if digest.lower() != row["sha256"].lower():
            validated.append({"caseId": case_id, "imageFile": rel, "status": "FAIL",
                              "reason": "ORIGINAL_IMAGE_HASH_MISMATCH"})
            continue
        validated.append({"caseId": case_id, "imageFile": rel, "status": "READY",
                          "sha256": digest})
    return pack, validated


def validate_replay(manifest: dict, image_checks: list[dict], receipts_path: Path | None,
                    browser_version: str | None = None, extension_version: str | None = None) -> dict:
    by_id = {x["caseId"]: x for x in image_checks}
    receipts = {}
    if receipts_path and receipts_path.is_file():
        payload = json.loads(receipts_path.read_text(encoding="utf-8"))
        if not isinstance(payload, dict) or payload.get("format") != REPLAY_FORMAT or payload.get("version") != 1:
            raise ValueError("replay receipt format/version mismatch")
        if payload.get("region") != ENGINE_ID or not payload.get("commitSha") or not payload.get("browserVersion") or not payload.get("extensionVersion"):
            raise ValueError("replay receipt missing commit/browser/extension identity")
        if browser_version and payload["browserVersion"] != browser_version:
            raise ValueError("browser version mismatch")
        if extension_version and payload["extensionVersion"] != extension_version:
            raise ValueError("extension version mismatch")
        rows = payload.get("cases")
        if not isinstance(rows, list):
            raise ValueError("replay cases must be an array")
        for row in rows:
            if not isinstance(row, dict) or not isinstance(row.get("caseId"), str) or row["caseId"] in receipts:
                raise ValueError("replay receipt caseId missing or duplicated")
            receipts[row["caseId"]] = row

    results = []
    for case in manifest["cases"]:
        case_id = case["caseId"]
        image = by_id[case_id]
        receipt = receipts.get(case_id)
        if image["status"] != "READY":
            results.append({"caseId": case_id, "status": image["status"], "reason": image["reason"]})
            continue
        if receipt is None:
            results.append({"caseId": case_id, "status": "BLOCKED", "reason": "WINDOWS_CHROME_RECEIPT_MISSING"})
            continue
        required = ("uploadAttempts", "resultRoute", "tabId", "documentId", "taskId",
                    "engineId", "galleryTaskId", "uniqueCardCount", "duplicateUploadCount",
                    "duplicateCardCount", "status", "evidenceRef")
        missing = [key for key in required if key not in receipt]
        if missing:
            results.append({"caseId": case_id, "status": "BLOCKED",
                            "reason": "RECEIPT_FIELDS_MISSING", "missing": missing})
            continue
        failures = []
        integer_fields = ("uploadAttempts", "tabId", "uniqueCardCount", "duplicateUploadCount", "duplicateCardCount")
        for key in integer_fields:
            if not isinstance(receipt[key], int) or isinstance(receipt[key], bool):
                failures.append("INVALID_INTEGER_" + key.upper())
        if receipt["status"] != "completed": failures.append("REPLAY_NOT_COMPLETED")
        if receipt["uploadAttempts"] != 1: failures.append("UPLOAD_ATTEMPT_COUNT_NOT_ONE")
        if receipt["engineId"] != (case.get("expectedEngineId") or ENGINE_ID): failures.append("ENGINE_ID_MISMATCH")
        if receipt["resultRoute"] != case["expectedRoute"]: failures.append("RESULT_ROUTE_MISMATCH")
        if not isinstance(receipt["tabId"], int) or isinstance(receipt["tabId"], bool) or receipt["tabId"] < 1: failures.append("TAB_ID_INVALID")
        if not isinstance(receipt["documentId"], str) or not receipt["documentId"].strip() or not isinstance(receipt["taskId"], str) or not receipt["taskId"].strip(): failures.append("TAB_DOCUMENT_TASK_ID_MISSING")
        if not isinstance(receipt["galleryTaskId"], str) or not receipt["galleryTaskId"].strip(): failures.append("GALLERY_TASK_ID_MISSING")
        if case.get("expectedGalleryTaskId") and receipt["galleryTaskId"] != case["expectedGalleryTaskId"]: failures.append("GALLERY_TASK_OWNERSHIP_MISMATCH")
        if not case.get("expectedGalleryTaskId") and receipt["galleryTaskId"] != receipt["taskId"]: failures.append("GALLERY_TASK_OWNERSHIP_MISMATCH")
        if receipt["duplicateUploadCount"] != 0: failures.append("DUPLICATE_UPLOAD")
        if receipt["duplicateCardCount"] != 0: failures.append("DUPLICATE_RESULT_CARD")
        if not isinstance(receipt["uniqueCardCount"], int) or isinstance(receipt["uniqueCardCount"], bool) or receipt["uniqueCardCount"] < 0: failures.append("UNIQUE_CARD_COUNT_INVALID")
        expected = case["expectedResultCount"]
        if expected is not None and receipt["uniqueCardCount"] != expected: failures.append("RESULT_COUNT_MISMATCH")
        if not isinstance(receipt["evidenceRef"], str) or not receipt["evidenceRef"].strip(): failures.append("EVIDENCE_REFERENCE_MISSING")
        results.append({"caseId": case_id, "status": "FAIL" if failures else "PASS",
                        "reasons": failures, "uploadAttempts": receipt["uploadAttempts"],
                        "uniqueCardCount": receipt["uniqueCardCount"],
                        "duplicateUploadCount": receipt["duplicateUploadCount"],
                        "duplicateCardCount": receipt["duplicateCardCount"]})

    counts = {state: sum(1 for x in results if x["status"] == state)
              for state in ("PASS", "FAIL", "BLOCKED")}
    return {"format": REPLAY_FORMAT, "version": 1, "region": ENGINE_ID,
            "expectedCases": EXPECTED_CASES, "accountedCases": len(results),
            "counts": counts, "accepted": counts["PASS"] == EXPECTED_CASES,
            "results": results}


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--manifest", type=Path, required=True)
    parser.add_argument("--images-root", type=Path, required=True)
    parser.add_argument("--receipts", type=Path)
    parser.add_argument("--browser-version")
    parser.add_argument("--extension-version")
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    try:
        manifest, image_checks = load_manifest(args.manifest, args.images_root)
        report = validate_replay(manifest, image_checks, args.receipts,
                                 args.browser_version, args.extension_version)
    except (OSError, ValueError, json.JSONDecodeError) as exc:
        report = {"format": REPLAY_FORMAT, "version": 1, "region": ENGINE_ID,
                  "expectedCases": EXPECTED_CASES, "accepted": False,
                  "counts": {"PASS": 0, "FAIL": 1, "BLOCKED": 0},
                  "fatal": str(exc)}
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({k: report.get(k) for k in ("expectedCases", "accountedCases", "counts", "accepted", "fatal")}, ensure_ascii=False))
    return 0 if report.get("accepted") is True else 2


if __name__ == "__main__":
    raise SystemExit(main())
