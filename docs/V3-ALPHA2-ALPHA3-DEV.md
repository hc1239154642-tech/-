# V3 Alpha2–Alpha3 — combined DEV checkpoint

Baseline a7144b212a140d76e54796d0f134c56a5e9ecd1f (V3 Alpha1). V2 maintenance branch remains at 78582a75d97bff5bc66e30aae4992021de3ca547. No final tag or remote push.

## Alpha2 — learning evidence
- Stable canonical rule comparison, strict readback, reject sparse/noncanonical/unknown fields without modifying original storage; unchanged `resourceAdaptiveV1` schema and 500-entry capacity.
- Independent local SHA-256 backup, forensic export for corrupted records, restore only identical history or strict append extension. No destructive recovery of corrupt current state, no divergent merge. Checksum detects accidental damage, not a cryptographic signature of authorship.
- Stronger cross-site structural compatibility; exact donor decisions outrank coarse donor conflict, local rejection cannot be outweighed by transfer. Scores are ranking hints, not confidence or certification.
- Workbench counts, capacity, backup/recovery, and ranking explanation. Require original tab/document identity and >=2 shared sample URLs before feedback; corrected selector must also produce >=2 unique URLs. Older hosts without documentId cannot record feedback, but manual discovery remains available. No automatic rule replacement.
- 39 new Node/VM cases pass. Older adaptive DOM fixture does not simulate the required document identity; refresh before real DOM acceptance. Actual DOM and native extension behavior not tested.

## Alpha3 — adaptive search scheduling
- Historical direct-lane scheduling only uses matching browser family/strategy and healthObservation v1 terminal evidence within 14 days. Legacy raw diagnostics, retry/batch, conflicting duplicate task/engine evidence and mixed browser/strategy cannot raise initial concurrency. Partial results are neutral, including actual background return path; repeated navigation failure lowers initial direct limit. Three fully positive engine cohorts required to raise initial limit. Storage read failure falls back to 2.
- Existing 1–3 direct-lane limit, no engine omission, upload worker 3 and global handoff 1 preserved. No new retries, permissions, automated upload or verification bypass. Risk-order may change by design. Real throughput improvement is unproven.
- 17 new pure-logic/source-contract cases pass. Current tests do not execute native background service worker.

## Final checks and gates
42/42 Node scripts including old 1539/1539 logical/historical replay. Node/VM checks do not establish native transaction, real website performance or installed behavior. Policy `ExtensionInstallBlocklist=*`, `URLBlocklist=*` remained unmodified. Native/DOM/live site/independent review NOT_RUN; public license gate blocked. V2 and V3 final release blocked. No changes to actual user browser data. Use isolated authorized test profile only. Next V3: actual resource result fusion, evidence-based dedup/ranking and query planning, then host tests; do not stall V3 development on V2 gate.
