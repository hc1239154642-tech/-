# M153 Bookmark Dispatch Plan Admission Fence

Date: 2026-12-03  
PR: #94

## Finding

The bookmark dispatcher previously validated the shape of the outer plan and callback presence, but did not independently revalidate every target before calling the admission and execution callbacks. The normal UI builds a frozen plan and checks its snapshot, but the dispatcher is also a shared boundary and should fail closed if it receives a forged, stale, or malformed plan object.

## Change

Added `validPlan()` and made `dispatch()` reject plans unless:
- request ID and derived search task identity agree;
- query, selection signature and creation timestamp are valid;
- target count is 1–10;
- target IDs and target-run IDs are unique and identity-bound;
- each URL is an exact safe HTTP(S) URL with no credentials or local/private host class;
- native/fallback mode and status agree;
- target title is present and bounded.

The regression now covers forged task identity, target-run ID, javascript URL, duplicate target, invalid mode, empty target list, and asserts a forged plan is rejected before the execution callback is invoked.

## Verification boundary

Source and regression test committed to PR #94. GitHub Actions continues to fail at job level with no step summaries or retrievable job logs. Do not claim Node execution or CI pass until a runner actually executes the job. Windows Chrome acceptance remains open.
