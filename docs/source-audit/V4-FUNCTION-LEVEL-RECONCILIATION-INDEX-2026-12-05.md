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
