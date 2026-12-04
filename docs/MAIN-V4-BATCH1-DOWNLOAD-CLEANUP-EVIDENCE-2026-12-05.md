# Batch 1 download ledger and backup identity

Parent a7f7bf93173b88c3f53827a224e65e50c2142d44. Exact immutable baseline and current production download-ledger/quality-manager match before repair. Fix malformed ID coercion (including null/empty/boolean/array), authoritative joint readonly snapshot for attempts and checks, stale refresh suppression, backup signature binds exact record and verification content, lock-time recheck and optional atomic IDB compare in remove; UI local verification uses same lock. Legacy cache cleared before authoritative removal as existing compatibility fence; cleanup failure does not claim rollback. Only terminal records removable. Existing race test now demands refusal when the locked writer changed the backed-up snapshot, then successful cleanup of a newly backed-up snapshot. No prior assertion of non-resurrection removed.

Actual source isolated V8 focused tests: 8/23 -> 23/23. JS syntax compile passed. Native IDB and revised Node race script not executed in this V8 run; full CI required. No release or package. 

- PASS invalid download ID null (object)
- PASS invalid download ID undefined (undefined)
- PASS invalid download ID  (string)
- PASS invalid download ID false (boolean)
- PASS invalid download ID true (boolean)
- PASS invalid download ID  (object)
- PASS invalid download ID 1 (object)
- PASS invalid download ID  1 (string)
- PASS invalid download ID 01 (string)
- PASS invalid download ID 1e2 (string)
- PASS invalid download ID 1.5 (number)
- PASS invalid download ID -1 (number)
- PASS valid download ID 0 (number)
- PASS valid download ID 1 (number)
- PASS valid download ID 0 (string)
- PASS valid download ID 23 (string)
- PASS cleanup excludes malformed IDs
- PASS backup invalidated by record content
- PASS backup invalidated by check content
- PASS backup invalidated by check removal
- PASS backup invalidated by record status
- PASS object key reordering does not invalidate backup
- PASS late refresh cannot overwrite newest snapshot
