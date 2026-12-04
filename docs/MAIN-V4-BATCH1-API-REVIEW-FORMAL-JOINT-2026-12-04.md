# Batch 1 API review, formal launch and async UI integrity

Parent 17ed93cc024c7b7d6d2adf31c0ee6fef61c68caa. Exact-head source re-read. Earlier uncommitted candidate SHA was not recorded; this reproduces the defect class rather than claiming recovery of those blobs.

- Review/audit storage reject duplicate identities and compare the entire retained ordered list after write, ignoring object key order. Duplicate audit event/task-sequence rejected before writing. Existing retention limits unchanged. Readback failure does not imply rollback.
- Provider and audit refresh have separate epochs; stale replies cannot overwrite later selection. Review fields/save disabled while current review unconfirmed. Save feedback scoped to provider.
- Formal UI requires existing worker opened receipt, nonempty task ID and valid gallery tab ID. No new provider capability or collector.
- Same-source isolated V8 mock storage/DOM: 6/29 before -> 29/29 after; syntax compile passed. Node/Chrome/full CI not run here. No independent agent or live website evidence. Exact source guard updated with before/after/test blobs. No release, no installer.

- PASS review revision append
- PASS audit ordinary append
- PASS review content
- PASS review older-content
- PASS review older-loss
- PASS review reorder
- PASS review duplicate-id
- PASS review duplicate-order
- PASS review keys-only
- PASS audit content
- PASS audit older-content
- PASS audit older-loss
- PASS audit reorder
- PASS audit duplicate-id
- PASS audit duplicate-order
- PASS audit keys-only
- PASS review corrupt store rejected before write
- PASS audit corrupt store rejected before write
- PASS audit duplicate id rejected before write
- PASS audit duplicate sequence rejected before write
- PASS audit same sequence different task accepted
- PASS provider refresh old-success
- PASS provider refresh old-failure
- PASS audit newer read wins
- PASS formal receipt {"ok":true}
- PASS formal receipt {"ok":true,"opened":true,"taskId":"T"}
- PASS formal receipt {"ok":true,"opened":true,"taskId":"","galleryTabId":1}
- PASS formal receipt {"ok":true,"opened":true,"taskId":"T","galleryTabId":-1}
- PASS formal receipt {"ok":true,"opened":true,"taskId":"T","galleryTabId":1}
