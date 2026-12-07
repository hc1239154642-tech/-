# M151 malformed-record isolation repair

Parent: 1bf6fc8f761254ad6a73deb728d4950fc4abd66d

## Root cause

`fingerprint()` canonicalized any input, including `null`, strings or a missing `row.record`, into a hashable value or raised a serialization error. `plan()` allowed one malformed, non-serializable or oversized legacy record to abort the entire migration plan, preventing unrelated valid rows from being processed. This violated local-blockage isolation.

## Repair

The fingerprint API now requires a plain record object. During planning, malformed, non-serializable, cyclic/non-plain or oversized records are recorded in `unresolved` with bounded reasons (`LEGACY_RECORD_INVALID` / `LEGACY_RECORD_TOO_LARGE`) and processing continues. SHA-256 availability/provider errors still propagate because they are environment failures, not row-local data defects. Existing records remain untouched; only valid rows can enter additions.

## Differential evidence

Exact old source aborts the whole plan with `MIGRATION_RECORD_NOT_SERIALIZABLE` for a missing record. Repaired source rejects direct fingerprinting and marks bad rows unresolved while retaining a valid row in the same plan. Added a mixed valid/missing/oversized/non-serializable regression to M151. Source and test syntax compile. Exact-head Actions must confirm the complete test suite and guard.
