# Batch 1 download verification cross-review

Parent 50658e7cd5031be613be86a541319f68148800f6. Same completed ID with changed source bytes could receive a stale local-file check. Bind the actual selected durable record at decode start; compare exact content in same IndexedDB write transaction. Cleanup JSON now retains all selected raw sanitized ledger and verification fields, including attempts lacking a resultId, in addition to existing summary. No changed original download or browser permission.

Actual-source V8 mock IDB 8/10 -> 10/10; previous cleanup suite 23/23. Extended existing native Chromium IDB test; not executed here. Native host and CI gates remain open. No installer/release.

- PASS verification write exact
- PASS verification write keys-only
- PASS verification write changed
- PASS verification write removed
- PASS verification write active
- PASS atomic cleanup exact
- PASS atomic cleanup changed-record
- PASS atomic cleanup changed-check
- PASS atomic cleanup active
- PASS backup retains all selected ledger fields even without resultId
