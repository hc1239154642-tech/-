# M159 Manual Result Grant — Clock Admission Fence

Date: 2026-12-03  
PR: #94 (Draft / TEST-ONLY)  
Canonical branch: `fix/m153-integration-dedup-audit`

## Root cause

The manual-result learner bridge obtained its authorization time from an injectable clock dependency or `Date.now()`. The grant-expiry comparisons were fail-closed for ordinary expired timestamps, but the bridge did not first validate that the clock value was a non-negative safe integer. A malformed clock value such as `NaN` makes both relational comparisons false and can bypass the intended time boundary in a malformed test/runtime dependency.

## Change

`visual-v4/manual-result-learner-bridge.js` now rejects the verification context unless `now` is a non-negative safe integer before reading or accepting the grant. The normal browser clock (`Date.now()`) remains valid. No upload, submit, or collection capability is added.

`tests/m159-manual-grant-learner-bridge.cjs` now includes negative cases for:
- `NaN`
- positive infinity
- negative time
- fractional milliseconds

All must fail closed.

## Other exact-HEAD source audit

The 27-record visual research candidate source catalog was independently parsed from the JS source and JSON file at the same commit. Result:
- JS: 27 records
- JSON: 27 records
- duplicate IDs: 0 in each
- missing IDs: 0
- all fields: exact semantic equality
This is a source parity check, not provider live verification and not promotion to executable status.

## Verification boundary

The source and test edits are committed to the canonical PR branch. The new test cases have not run in native Node or Windows Chrome in this environment. GitHub Actions job-level failures continue to return no steps and no job log URL; record as `ENVIRONMENT_BLOCKED / NOT RUN`, never PASS.

The grant remains read-only and time-limited. Candidate acceptance remains UNVERIFIED until separate review; no formal engine registration or automatic upload is authorized by this change.
