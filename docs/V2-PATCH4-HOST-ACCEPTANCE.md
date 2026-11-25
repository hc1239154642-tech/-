# Patch4 installed-extension host gate (NOT_RUN)
Use only an explicitly authorized unmanaged test host and a disposable isolated extension profile. Do not alter managed policy. Retain Patch3 and all data; never clear or uninstall existing user profile. Run R7 original 18 native IDB tests separately; do not count below as passed before real host evidence. Use synthetic data, no real user search history.

| Case | Required evidence |
|---|---|
| O01 Auto off | Collect and save, no outbox or history entry |
| O02 Auto on | Intent exists before primary save; successful history commit and readback; slot cleared |
| O03 Close before primary save | Reopen: no phantom archive, primary/task unchanged |
| O04 Close after primary write before drain | Reopen: only exact committed snapshot archived, slot cleared |
| O05 Fail primary write | No archive; original snapshot/task retained, no false completion |
| O06 Partial commit (isolated fault harness) | Enumerate all 8 primary/pending/backup subsets; ambiguous state preserved and writes blocked |
| O07 History unavailable | Ready slot retained; after ordinary new primary save, retry archives original snapshot |
| O08 Full history capacity | No eviction, pending slot retained; new auto commit blocked with completed task retained |
| O09 Quota/staging write failure | No new primary commit; prior data intact |
| O10 History commit but ack/cleanup failure | Retry idempotently, one task, no duplicate resource occurrences |
| O11 Two resource windows | Web Lock serializes primary writes and drain; stale window does not replace pending record |
| O12 Queue malformed or altered | Preserve original evidence, no archive/primary overwrite |
| O13 Restore/rollback | Preserve profile snapshot and unresolved slot; no downgrade writes until reconciled; R7 history backup/reopen checks |
| O14 Real UI + privacy | Toggle defaults off, authorized retry only, correct pending/status text after ordinary save, no permissions added/no external transfer |
| O15 Capacity/performance | 2,000-row snapshot with actual storage quota and 10,000 history occurrences: timings, storage usage, no false success |

For each case record host/version, baseline/commit, storage state before/after, DB tasks/count, operation and observed errors, cleanup evidence, duration and PASS/FAIL/NOT_RUN. Fault-injection steps require separate isolated test profile; if unavailable mark NOT_RUN. This checklist is not a replacement for full live-site behavior, independent review or license gates.
