# CURRENT BASELINE — compatibility index

This file is intentionally no longer a second status ledger.

**Single source of truth:** [ACTIVE-ACCEPTANCE-001-012-2026-12-06.md](docs/ACTIVE-ACCEPTANCE-001-012-2026-12-06.md)

All current status, exact PR HEADs, tested merge-checkout identities, CI run records, artifact IDs and SHA-256 digests, source-comparison counts, I01–I12 states, the 27 immutable RAW replay records, UX-LEARN-01, and Windows host-acceptance records are maintained only in the linked active acceptance ledger.

Rules:
- Append each new round only to the active acceptance ledger.
- Keep PR source HEAD, tested merge checkout, documentation commit HEAD, and artifact identity distinct.
- Do not duplicate or independently edit status/counts here.
- Preserve I01–I12 states and the 27 RAW replay records unless separately authorized evidence changes their adjudication.
- Windows host acceptance remains a separate evidence stream; offline CI does not satisfy it.

Latest verified CI checkpoint: [Run 751](https://github.com/hc1239154642-tech/-/actions/runs/48743271122), tested PR HEAD `9d7e4251f8a37808277ec58f8b6bdfe1de2b755c`.
