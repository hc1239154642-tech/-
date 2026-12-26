# V4 function-level reconciliation index — 2026-12-05

Comparison anchors:
- Legacy best-evidence: `225398c7beb6cdc11db7d733ac74ed1204566f1d`
- Product source baseline: `958b006b004d6ff05dde6dcc06ba3e6295ca626b`
- Current inspected integration: `c759993ff951c26bd37320a06833a71fa87e282a`

## Core legacy modules

- `V4-FUNCTION-LEVEL-RECONCILIATION-CORE-SEARCH-GALLERY-2026-12-05.json`: popup.js, background.js, gallery.js
- `V4-FUNCTION-LEVEL-RECONCILIATION-SETTINGS-ENGINE-2026-12-05.json`: options.js, engines.js, search-engine-capabilities.js
- `V4-FUNCTION-LEVEL-RECONCILIATION-CORE-2026-12-05.md`: counts, intentional legacy function retirement and evidence boundaries

## Product modules added after the legacy baseline

- `V4-FUNCTION-LEVEL-RESOURCE-CORE-2026-12-05.json`: Resource Hub, catalog, collector and history bridge
- `V4-FUNCTION-LEVEL-LEARNING-IDENTITY-2026-12-05.json`: learner, adaptive inference, scoped learning and identity contract
- `V4-FUNCTION-LEVEL-IDENTITY-DOWNLOAD-HANDOFF-2026-12-05.json`: append-only identity migration, download ledger and manual/image-candidate handoffs
- `V4-FUNCTION-LEVEL-HISTORY-API-2026-12-05.json`: history outbox/store/UI and API review
- `V4-FUNCTION-LEVEL-MANUAL-LEARNING-BRIDGES-2026-12-05.json`: formal bridge, manual learning bridge, manual result snapshot and result-to-learner bridge
- `V4-FUNCTION-LEVEL-LIVE-API-2026-12-05.json`: live API execution contract

## Interpretation and limits

Inventories include named function declarations and block-bodied named arrow functions. Body fingerprints are FNV-1a 32-bit comparison aids, not cryptographic hashes. Anonymous callbacks, class/object methods and inline HTML event bindings are not fully enumerated. Presence or a changed body hash is not proof of correct semantics. Test pointers identify regression coverage; tests may be mocked/offline. Real host acceptance remains separate and I01–I12 remain authoritative.


## 2026-12-07 final convergence — current file and formal entry comparison

Inspected current commit `3d2d2ac9ee841df9bae18a4d96c584231eacf42a` tree `b694d2379cc85029e118f3c2303df13050f0ac9f` against both immutable legacy and product baselines above. JS/HTML/CSS inventory: legacy 52, product 154, current 157 (excluding docs/tests/tools/vendor/research fixtures). The only missing path from either baseline is the explicitly retired old adapter, already archived and replaced by Manifest upload rules/runtime; no automatic restoration of unsafe historical behavior. Actual static load graph: 119 product JS files, 15 HTML pages; every JS has an observed Manifest/HTML script/worker import or dynamic F4 registration edge, zero missing literal local script dependencies, excluding the two explicitly development-only calculators and third-party vendor code. Navigation and call-site review confirms actual background live/retry/batch upload, popup same-image retry, Resource Hub dispatch/history archive, learner upload/confirmation and candidate handoff paths. The existing function inventories remain dated; this is not a fresh per-function semantic proof across every branch or proof of runtime execution on all real providers.

New/old executable counterexamples (actual production function bodies in V8 with browser dependency fixtures): original group stale third read/receipt, popup task-set/generation changes, Pinterest pending/navigation, TR landing same-URL document replacements at discovery/queue/setup. Preserve positive original group and stable single additional TR handoff; new rejects each unsafe case; existing generic and site-specific contracts retained. Commit `3d2d2ac9ee841df9bae18a4d96c584231eacf42a` contains the code/three regression updates; the prior fully run CI applies only to `9a403c42`. The static graph and selected call-site fence is added to the existing cleanup regression rather than creating a second execution system. Current full CI and independent host/visual validation remain separate.
