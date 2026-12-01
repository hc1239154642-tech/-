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
