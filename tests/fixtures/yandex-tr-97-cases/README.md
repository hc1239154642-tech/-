# Yandex TR 97-case historical corpus — NOT PRESENT

The integration repository currently contains no original 97-image corpus, no 97-row case-ID/hash manifest, and no per-case expected-result record. This directory intentionally contains no synthetic replacement images.

When the original history pack is supplied, place it here without renaming the source files and add a manifest with exactly 97 unique records. Required fields per record:

- caseId: stable historical case identity
- imageFile: relative path to the original image
- sha256: SHA-256 of the original bytes
- region: yandex-tr
- expectedRoute: expected CBIR result route or an explicitly recorded failure route
- expectedResultCount: historical expected count, nullable only when the source record has no count
- expectedGalleryTaskId / expectedEngineId: when present in the original record
- historicalOutcome: original recorded outcome, not a newly inferred result

The real-device replay must record actual upload attempts, server/result route, tab/document identity, task/engine/gallery ownership, duplicate upload count, duplicate card count and failure code for each case.

Acceptance is exactly 97/97 case identities accounted for, with per-case PASS / FAIL / BLOCKED. Missing original images, hashes or expected outcomes remain BLOCKED. Do not generate synthetic cases to satisfy the count.

## M148B validator and real-device replay

The repository still does **not** contain the original 97 images. Do not create a production `manifest.json` until the original source pack and its historical outcomes are available.

Schemas:
- `manifest.schema.json`: exact 97 original image identities and SHA-256 values.
- `replay.schema.json`: Windows Chrome case receipts bound to commit, Chrome version and extension version.

Validator:
```powershell
python tools/yandex_tr_97case_replay.py --manifest tests/fixtures/yandex-tr-97-cases/manifest.json --images-root tests/fixtures/yandex-tr-97-cases/images --receipts artifacts/yandex-tr-97-replay.json --output artifacts/yandex-tr-97-validation.json
```

The tool validates original image bytes before replay receipts. It requires one unique receipt per case, exactly one upload attempt, the expected TR result route, stable tab/document/task identity, engine ID `yandex-tr`, correct gallery task ownership, zero duplicate uploads and zero duplicate cards. Expected result counts are checked when the historical source supplied them.

Missing original images or missing Windows Chrome receipts are `BLOCKED`; mismatched bytes, route, engine, task ownership, duplicate uploads/cards or result counts are `FAIL`. Only 97/97 PASS produces `accepted: true`.

The Python unit test creates short-lived **test-only** byte fixtures in a temporary directory to test the validator. They are not committed and are never used as historical case replacements.
