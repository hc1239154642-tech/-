# BM-L: capture-time provenance and chain prewrite validation

Baseline: 509d85b74a0b16ea0b560cd95e7ef96856c11377. Single worktree; no manifest version, permission or dependency changes. No independent agents, no external requests.

## Changes
- Learning: validate the complete prospective page chain before writing; a backwards timestamp no longer corrupts the stored chain. Existing TTL, lock and readback checks remain.
- Resource: new browser-bookmark collection batches carry optional `sourceIdentity` (profile namespace, native bookmark ID, origin). The existing catalog/restore pipeline validates it; checkpoints, aggregation and history snapshots preserve it. Reuse `assertBatchSource` on library restore and resume before requesting network permissions. Source identities must match the current resource and result origin. Existing positional-ID-only history remains readable and appears separately as unverified candidates, not confirmed associations. No automatic migration or overwrite. Same-origin multiple historical bookmark variants may still require manual disambiguation.
- New snapshot metadata changes the archival content hash for new captures; old snapshots without that field are unchanged. Older program versions may discard the new metadata or reject archival readback; downgrade compatibility is not established. Back up before downgrade.

## Evidence
- Baseline replay of expanded page-chain and browser-namespace test files: both fail on the targeted previous behavior. Post-change: page chain 18/18, namespace 22/22, cross-branch 6/6.
- Final Node CJS scripts 119/119; non-vendor JS syntax 105/105, five actual workers.
- Offline Chromium DOM six scripts: bookmark 18/18, page chain 6/6, task recovery 42/42 (final expanded run, previous run 34/34), retry 10/10, archive 8/8, history bridge 22/22. Task recovery includes injected wrong-profile pending batch rejected before permissions or network; correct fully staged task resumes with no repeat collection. DOM tests use mock extension APIs; no real site certification.
- Added native IndexedDB provenance probe: blocked before assertions by managed browser navigation policy (`ERR_BLOCKED_BY_ADMINISTRATOR`) both for fixture domain and loopback. No security policy changes. Retain test for eligible host. Native database/extension acceptance remains open.
- Self-review and diff check only; no independent review. No new bisection experiment in this increment (existing page chain regression contains capacity bisection). 104 live engines, authorized API, POST, PSE, 22 real-host BUG closures remain open. No package or remote push in this small node.
