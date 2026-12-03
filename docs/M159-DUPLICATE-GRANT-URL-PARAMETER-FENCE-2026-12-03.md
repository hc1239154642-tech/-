# M159 Duplicate Grant URL Parameter Fence

Date: 2026-12-03  
PR: #94  
Branch: `fix/m153-integration-dedup-audit`

## Finding

The learner launch context is carried in three query parameters: `tab`, `manualEngine`, and `manualGrant`. The prior parser used `URLSearchParams.get()`, which returns the first matching value and silently accepts duplicate keys. This leaves an ambiguous launch URL even though later grant verification is bound to a specific tab, engine, token, document, history record, and permission.

## Change

When a manual grant context is present, `fromSearch()` now requires exactly one occurrence of each of the three security-relevant parameters before constructing the context. Missing or duplicate parameters fail closed. Ordinary learner URLs without a manual grant still return `null`.

Regression cases cover duplicate:
- `tab`
- `manualEngine`
- `manualGrant`

The existing exact-key context validation and downstream five-minute grant verification remain unchanged. No upload, submit, or collection capability is added.

## Verification boundary

The production source and Node regression test were committed through the GitHub file API. The test has not executed in native Node because the latest GitHub Actions jobs terminate at job level with no steps. Windows Chrome acceptance remains OPEN. Do not mark this source change as test PASS or host acceptance.
