# Yandex TR — 2026-11-26 historical 97-result baseline

The recovered source `2026-11-26-09-32.json` is a privacy-filtered diagnostic record, not an image pack. Its SHA-256 is `98d722554e99aa980e1966bfa6d5cabc156f77d49203de704bd9a7c6c1fee5de`.

## What the source actually proves

- One historical Yandex TR task: `d8a70fe0-8543-4efe-bdc7-359476e2f10b`.
- One uploaded input image, 418,330 bytes.
- Final retained result count: 97; final task status: `done`.
- Four `UPLOAD_FILE_INPUT_SET` accepted events occurred across the original attempt and reupload/retry path.
- First recovery stalled with `YANDEX_TR_LANDING_STUCK`; later retry rolled back with `RESULT_CONTEXT_CHANGED`.
- The log contains a `YANDEX_RESULT_ROUTE_OBSERVED` event, but privacy filtering omitted the exact URL.
- It does not contain the original input image bytes/hash, the 97 result-card identities, the 97 result image hashes, or gallery task ownership.

The 97 means **97 retained result cards from one input image**, not 97 independent upload input images. Do not reinterpret this historical task as a 97-image upload corpus.

## Immutable reference

`docs/YANDEX-TR-2026-11-26-HISTORICAL-BASELINE.json` records the source log hash and the facts above. Keep this historical baseline immutable; do not rewrite the original 4 upload events as a one-upload success.

## Missing original comparison material

The repository intentionally has no production `manifest.json` yet. The exact missing material is:
1. the original uploaded input image (418,330 bytes) and SHA-256;
2. an export/snapshot of the 97 retained result cards, each with a stable card identity, original result image file and SHA-256;
3. the exact result-route URL captured during the original run;
4. Windows Chrome replay receipt containing tabId, documentId, taskId, engineId, galleryTaskId, upload attempt count and duplicate counters.

Do not fill these fields with synthetic or newly searched images. Unit tests use temporary test-only byte strings and result identities; they are not the historical baseline.

## Preparing a real original manifest

After recovering the original input image and 97 original result images, prepare a CSV with exactly two columns, `cardKey,imageFile`, and 97 rows. `cardKey` must be the original stable gallery-card identity (64-character SHA-256 or the exact canonical identity hash used by the export); `imageFile` is a path relative to the images root. Store the original input image directly inside the images root; it must be exactly 418,330 bytes.

```powershell
python tools/prepare_yandex_tr_97case_manifest.py --input-image tests/fixtures/yandex-tr-97-cases/images/input-original.png --cards-csv tests/fixtures/yandex-tr-97-cases/cards.csv --images-root tests/fixtures/yandex-tr-97-cases/images --output tests/fixtures/yandex-tr-97-cases/manifest.json
```

The tool computes SHA-256 from the supplied original bytes, refuses missing/duplicate IDs, wrong card counts, traversal and wrong input size, and never fetches or fabricates images. It only prepares the manifest; the separate replay validator still requires a Windows Chrome receipt.

## Schemas and validator

- `manifest.schema.json`: one original input image plus exactly 97 historical result-card identities and original result image files.
- `replay.schema.json`: one Windows Chrome replay receipt for a new task.
- `tools/yandex_tr_97case_replay.py`: validates source image SHA-256, exact 97-card identity and image-hash set, exact runtime-confirmed result route, one initial upload plus at most one controlled recovery, result count, duplicate upload/card counts and gallery task ownership.

Example on Windows:
```powershell
python tools/yandex_tr_97case_replay.py --manifest tests/fixtures/yandex-tr-97-cases/manifest.json --images-root tests/fixtures/yandex-tr-97-cases/images --receipt artifacts/yandex-tr-97-replay.json --output artifacts/yandex-tr-97-validation.json --browser-version "Chrome <version>" --extension-version "4.0.0.25"
```

Missing manifest/input image/card identities/route/receipt is `BLOCKED`. Hash mismatch, repeated upload, wrong route, wrong gallery ownership, duplicate cards or identity mismatch is `FAIL`. Only one original upload plus at most one controlled landing recovery (only when no result route has been observed), zero duplicate uploads, 97/97 card identities and verified gallery ownership returns `accepted: true`.

## Exact Yandex TR event chronology

The source chain timestamps are retained in `historicalTimeline` in the immutable baseline JSON. Offsets below are measured from the first `PENDING` event; they are copied from the original privacy-filtered log, not inferred from the current implementation.

| Offset | Original event | What it establishes |
|---:|---|---|
| +60.560 s | `UPLOAD_FILE_INPUT_SET` | First 418,330-byte file accepted by the input |
| +77.744 s | `YANDEX_TR_LANDING_DETECTED` | Upload landing surface was observed |
| +83.583 s | `YANDEX_TR_REUPLOAD_STARTED` | A second handoff began |
| +83.609 s | `UPLOAD_FILE_INPUT_SET` | Second file-input acceptance |
| +100.715 s | `YANDEX_TR_REUPLOAD_FAILED` | Recovery path failed |
| +100.718 s | `WAIT_YANDEX_CBIR / YANDEX_TR_LANDING_STUCK` | Original task failed before collecting results |
| +552.498 s | `UPLOAD_FILE_INPUT_SET` | Later retry accepted the input again |
| +570.369 s | `YANDEX_TR_REUPLOAD_STARTED` | A fourth handoff began |
| +570.719 s | `UPLOAD_FILE_INPUT_SET` | Fourth file-input acceptance |
| +583.444 s | `YANDEX_TR_LANDING_DETECTED` | The retry landing surface was observed again |
| +586.606 s | `YANDEX_RESULT_ROUTE_OBSERVED` | A result route was observed; exact URL was privacy-filtered |
| +587.754 s | `YANDEX_TR_REUPLOAD_FAILED` | Retry failure was recorded after route observation |
| +587.939 s | `RETRY_ROLLED_BACK / RESULT_CONTEXT_CHANGED` | Retry rolled back after result-context change |
| +692.016 s | `CONTINUATION_STARTED` | The task resumed later without another upload |
| +692.416 s | `CONTINUATION_PAGE` | Continuation retained 97 results |
| +698.787 s | `CONTINUATION_DONE` | Task completed with 97 retained results |







**Engineering implication:** result-route observation must take precedence over any further upload attempt. Once a matching result route is observed, the same task must resume result collection against the same task/engine/tab/document context; it must not treat the landing state as a reason to upload again. The original record does not prove gallery ownership or duplicate-free card identity, so those remain separate replay checks.
