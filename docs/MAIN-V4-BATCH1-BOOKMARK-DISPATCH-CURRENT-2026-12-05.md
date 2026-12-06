# Batch 1 bookmark dispatch selection continuity

Parent effc7a2240d0f09cb79e5833f3758c2dd66f12a9. Current resource/bookmark-dispatch.js retains strict historical target identity and URL guards; do not reimplement it. Missing consumer handoff: selected sites can change while assertBase, formal rule lookup, or tab discovery is awaited. Recheck current query/selected plan after waits and pass the same checkInputs into existing formal executor. No new site adapters, browser permissions, retries or provider traffic. Prior static wiring assertion updated for added checkInputs, other assertions retained.

Actual extracted source mock scenarios 4/9 -> 9/9; JS syntax compile passed. Current Node/Chrome/live site acceptance not executed here.

- PASS fallback-normal
- PASS fallback-stale-base
- PASS native-normal
- PASS native-stale-base
- PASS native-stale-rule
- PASS native-stale-execute
- PASS formal pre-open normal
- PASS formal pre-open selection-changed
- PASS formal pre-open existing-tab
