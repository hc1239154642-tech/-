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
    image_path = image_root / rel
    if not image_path.is_file():
        raise BlockedInput("ORIGINAL_UPLOADED_INPUT_IMAGE_MISSING")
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
        result_path = image_root / rel_result
        if not result_path.is_file():
            raise BlockedInput("HISTORICAL_RESULT_IMAGE_MISSING:" + key)
        actual_hash = hashlib.sha256(result_path.read_bytes()).hexdigest()
        if actual_hash.lower() != image_hash.lower():
            raise ValueError("historical result image SHA-256 mismatch:" + key)
        seen.add(key)
        hashes.append(image_hash.lower())
    unique_hashes = set(hashes)
    baseline = {"cardKeys": seen, "cardHashes": {row["cardKey"]: row["imageSha256"].lower() for row in cards}, "retainedCount": len(cards),
                "uniqueCardCount": len(unique_hashes),
                "duplicateCardCount": len(cards) - len(unique_hashes),
                "inputSha256": digest}
    return pack, baseline


def validate_replay(manifest: dict, baseline: dict, receipt_path: Path | None,
                    browser_version: str | None = None, extension_version: str | None = None) -> dict:
    if not receipt_path or not receipt_path.is_file():
        raise BlockedInput("WINDOWS_CHROME_REPLAY_RECEIPT_MISSING")
    payload = json.loads(receipt_path.read_text(encoding="utf-8"))
    if not isinstance(payload, dict) or set(payload) - {"format", "version", "region", "commitSha", "browserVersion", "extensionVersion", "runAt", "case"}:
        raise ValueError("replay receipt top-level schema mismatch")
    if payload.get("format") != REPLAY_FORMAT or payload.get("version") != 1 or payload.get("region") != "yandex-tr":
        raise ValueError("replay receipt format/version/region mismatch")
    if not re.fullmatch(r"[a-f0-9]{40}", str(payload.get("commitSha", ""))):
        raise ValueError("replay receipt commit SHA missing")
    if not payload.get("browserVersion") or not payload.get("extensionVersion"):
        raise BlockedInput("BROWSER_OR_EXTENSION_VERSION_MISSING")
    if browser_version and payload["browserVersion"] != browser_version:
        raise ValueError("browser version mismatch")
    if extension_version and payload["extensionVersion"] != extension_version:
        raise ValueError("extension version mismatch")
    row = payload.get("case")
    required = {"status", "uploadHandoffCount", "controlledRecoveryCount", "resultRoute", "resultRouteConfirmed", "tabId", "documentId", "taskId",
                "engineId", "galleryTaskId", "retainedCount", "uniqueCardCount",
                "duplicateUploadCount", "duplicateCardCount", "galleryCards", "evidenceRef"}
    if not isinstance(row, dict) or set(row) != required:
        raise BlockedInput("REPLAY_RECEIPT_FIELDS_MISSING")
    if row["status"] != "completed":
        raise BlockedInput("WINDOWS_CHROME_REPLAY_NOT_COMPLETED")
    for key in ("uploadHandoffCount", "controlledRecoveryCount", "tabId", "retainedCount", "uniqueCardCount", "duplicateUploadCount", "duplicateCardCount"):
        if not isinstance(row[key], int) or isinstance(row[key], bool):
            raise ValueError("invalid integer receipt field: " + key)
    failures = []
    if row["uploadHandoffCount"] not in (1, 2): failures.append("UPLOAD_HANDOFF_COUNT_OUT_OF_BOUNDS")
    if row["controlledRecoveryCount"] != row["uploadHandoffCount"] - 1: failures.append("CONTROLLED_RECOVERY_COUNT_MISMATCH")
    if row["engineId"] != "yandex-tr": failures.append("ENGINE_ID_MISMATCH")
    try:
        route = urlsplit(row["resultRoute"])
        if route.scheme != "https" or route.hostname not in ("yandex.com.tr", "www.yandex.com.tr") or row["resultRouteConfirmed"] is not True:
            failures.append("RESULT_ROUTE_UNCONFIRMED_OR_WRONG_REGION")
    except Exception:
        failures.append("RESULT_ROUTE_INVALID")
    if row["tabId"] < 1 or not isinstance(row["documentId"], str) or not row["documentId"].strip(): failures.append("TAB_DOCUMENT_ID_MISSING")
    if not isinstance(row["taskId"], str) or not row["taskId"].strip() or row["taskId"] == HISTORICAL_TASK: failures.append("NEW_REPLAY_TASK_ID_INVALID")
    if not isinstance(row["galleryTaskId"], str) or row["galleryTaskId"] != row["taskId"]: failures.append("GALLERY_TASK_OWNERSHIP_MISMATCH")
    if row["retainedCount"] != EXPECTED_RESULTS or row["retainedCount"] != baseline["retainedCount"]: failures.append("RETAINED_COUNT_MISMATCH")
    if row["uniqueCardCount"] != baseline["uniqueCardCount"]: failures.append("UNIQUE_CARD_COUNT_MISMATCH")
    if row["duplicateUploadCount"] != 0: failures.append("DUPLICATE_UPLOAD")
    if row["duplicateCardCount"] != baseline["duplicateCardCount"]: failures.append("DUPLICATE_CARD_COUNT_MISMATCH")
    gallery_cards = row["galleryCards"]
    actual_cards = {}
    if not isinstance(gallery_cards, list) or len(gallery_cards) != EXPECTED_RESULTS:
        failures.append("HISTORICAL_GALLERY_CARD_IDENTITY_MISMATCH")
    else:
        for card in gallery_cards:
            if (not isinstance(card, dict) or set(card) != {"cardKey", "imageSha256"} or
                    not isinstance(card.get("cardKey"), str) or
                    not re.fullmatch(r"[a-fA-F0-9]{64}", card["cardKey"]) or
                    not isinstance(card.get("imageSha256"), str) or
                    not re.fullmatch(r"[a-fA-F0-9]{64}", card["imageSha256"]) or
                    card["cardKey"] in actual_cards):
                failures.append("HISTORICAL_GALLERY_CARD_IDENTITY_MISMATCH")
                break
            actual_cards[card["cardKey"]] = card["imageSha256"].lower()
        if not failures and actual_cards != baseline["cardHashes"]:
            failures.append("HISTORICAL_GALLERY_IMAGE_HASH_MISMATCH")
    if not isinstance(row["evidenceRef"], str) or not row["evidenceRef"].strip(): failures.append("HOST_EVIDENCE_REFERENCE_MISSING")
    return {"format": REPLAY_FORMAT, "version": 1, "region": "yandex-tr",
            "historicalTaskId": HISTORICAL_TASK, "replayTaskId": row["taskId"],
            "expectedRetainedCount": EXPECTED_RESULTS,
            "maximumUploadHandoffs": 2, "maximumControlledRecoveryHandoffs": 1, "expectedGalleryCardIdentities": EXPECTED_RESULTS,
            "status": "FAIL" if failures else "PASS", "reasons": failures,
            "counts": {"PASS": 0 if failures else 1, "FAIL": 1 if failures else 0, "BLOCKED": 0},
            "accepted": not failures}


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--manifest", type=Path, required=True)
    parser.add_argument("--images-root", type=Path, required=True)
    parser.add_argument("--receipt", type=Path)
    parser.add_argument("--browser-version")
    parser.add_argument("--extension-version")
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    try:
        manifest, baseline = load_manifest(args.manifest, args.images_root)
        report = validate_replay(manifest, baseline, args.receipt, args.browser_version, args.extension_version)
    except BlockedInput as exc:
        report = {"format": REPLAY_FORMAT, "version": 1, "region": "yandex-tr",
                  "status": "BLOCKED", "accepted": False,
                  "counts": {"PASS": 0, "FAIL": 0, "BLOCKED": 1}, "reason": str(exc)}
    except (OSError, ValueError, json.JSONDecodeError) as exc:
        report = {"format": REPLAY_FORMAT, "version": 1, "region": "yandex-tr",
                  "status": "FAIL", "accepted": False,
                  "counts": {"PASS": 0, "FAIL": 1, "BLOCKED": 0}, "reason": str(exc)}
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({k: report.get(k) for k in ("status", "counts", "accepted", "reason", "reasons")}, ensure_ascii=False))
    return 0 if report.get("accepted") is True else 2 if report.get("status") == "BLOCKED" else 1


if __name__ == "__main__":
    raise SystemExit(main())
