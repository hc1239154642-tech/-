# Batch 1 concentrated C/D gallery generation and decoded preview boundary

Parent 33cc00bc9ac1e312f16a7785dcebcd0015d5c914; previous full CI 47362492540 automated CJS, Python DOM, offline Chromium, and TEST build passed; final semantic/native admission failed. No new installer or merge. Inspect actual current functions rather than reimplement already inherited operations. This pass intentionally fixes six connected paths together:

1. Single-engine retry snapshots the current gallery creation generation, reference image, original search value, rotation draft and per-engine override. Suppress stale dispatch or stale success/error text. Pass generation into worker admission. Preserve custom reverse manual opening.
2. Existing-result page selection carries generation through both request stages; stale reply/cancelled batch does not update a replaced gallery. Whole-task continuation stops at task or creation-generation change. Worker admission and existing-result collection re-read that generation, and append entry rejects mismatches. Already-running browser operations are not retroactively undone.
3. Rotate reference image binds draft to task generation and current source; ignore stale success/error, clear old draft on replacement. Existing group semantics and rotation metadata retained.
4. First-visible ready callback is scoped to task and creation generation, suppress old animation-frame and response UI writes. Worker rejects explicitly mismatched creation time; legacy message compatibility retained. Existing diagnostic deduplication by task ID is unchanged.
5. Actual decoded preview size corrects erroneous metadata instead of changing only unknown dimensions. Detached or stale-generation cards cannot update new task. Preserve verified original dimension display; no original is automatically verified by preview decode.
6. Retry worker binds the initial creation generation and checks the re-read record in key mutation and current predicates; no claim of atomicity across browser/storage side effects. Continue/existing operations retain the existing recovery guard. Legacy callers without generation are still accepted and bind the first live generation.

Same-input V8 execution of actual extracted functions with browser APIs, DOM, storage, image decoder, and worker dispatch stubs: 17/41 -> 41/41 (24 formerly failing behavior checks). Entire two production sources passed V8 syntax compilation. Initial test erroneously shared a single DOM stub for summary and button; corrected fixture to separate the two, and removed assertions that treated newly added internal generation field as independent behavior defect. Native Node regression committed, not locally executed under Node. Worker internal active mutation predicates were source-reviewed; tests exercise admission boundary, not full live worker mutation/website. No independent reviewer or native Chrome proof, 14-operation full joint acceptance remains OPEN. Do not infer new provider success rates. 

Production exact blobs:
- background.js: 81d3bf0f6bfd43e0f4421b21c705fc39426bb2de -> 22f2b5252ce0aa72c128b3fd38011c597026f84f
- gallery.js: 0b60b9dbc7dc1ef4387f2db901ff871ddcc0e870 -> 7a6abb61a60484fc692adee51376aec69c169008
- tests/main-v4-gallery-generation-joint.cjs: 6db84723688937714110ec8fd69540810dfb6f65

Previous joint regression remains pinned by search-continuation.js and gallery-grid-reconcile.js authorization. No gate promotion. New CI pending.
