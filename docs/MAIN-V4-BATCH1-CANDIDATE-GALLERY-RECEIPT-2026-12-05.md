# PR100 Batch1 continuation

Parent b8d6650fd1b54e96d92e682707a0b9cc8e4f1bec. Earlier PR48/94 source contains a weaker candidate archive than PR100; retain current exact candidate evidence, card structure and terminal serialization. Repair gallery selection queue: reject corruption/duplicate tokens/overflow, exact ordered readback, await owner callback at both sides of persistence; stale post-write token removed under same lock. Reject candidate expiry during queue lock wait and saved ledger read. No production promotion, no new permission or network activity. Fault injection 2/10 -> 10/10 actual source in isolated V8 with fixture URL shim, mock storage/locks and deterministic clock. Syntax compile passed; native Node/Chrome and CI pending. No installer.

- PASS gallery receipt normal
- PASS gallery receipt async-stale-before
- PASS gallery receipt async-stale-after
- PASS gallery receipt changed-same-token
- PASS gallery receipt lost-older
- PASS gallery receipt duplicate-token
- PASS gallery receipt full
- PASS gallery receipt expired-reclaimed
- PASS pending expiry while waiting for session lock
- PASS pending expiry during archive read
