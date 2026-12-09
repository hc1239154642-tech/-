# Product integration defect review — no new installer

User observed that the previous test ZIP exposes an older group UI, a fragmented learner and nonfunctional clipboard paste button. Treat this as failed product acceptance, not merely a source-file preservation problem. No feature expansion, no intermediate ZIP, no cleanup or main merge.

## Verified historical code and interface comparison

- M146 06b8fc594bffbfb26b1ab4a3d53f528b0eca7395 and M148 db308983626fb6216448d8a2cc0d2ab2f2963bbd preserve collector marker and hidden file association work. Current collector 20ff623d456e0230a82960163b65b1c6ba51dc38 and learner d7ab9d45e5d5b8d07d9a2a55afcff8dab2746ba8 retain structural picker and action sessions. M150-UNIFIED-ACTION-RECORDER.md specifies same-tab single/multi-document recording, v2 checkpoints, bounds and privacy. Current run() blocks other learner actions while a chain or scoped recording is active. Current picker is a one-shot 30-second overlay, not a common continuous floating toolbar. User's historical toolbar claim requires further exact history search; these checked branches alone do not prove a previous complete toolbar existed. Restore existing implementation when located; never replace the whole newer collector with an old copy.
- M144 4caa467b93288803db1b67506f12418de071a7a7 has the same options.js and old group-management.html as parent. Registry contains 104 formal configured records and 40 non-executable pending records; separate 10 research-only. Original group page omitted registry dependencies and manager markup while options.html had both. siteCandidateList aggregates formal records by site/region into cards; it is not the 144 record manager. No proof of 78 lost engines. Exact original group DOM failed dependency check, original options page passed. Repair copies the existing manager markup and dependency order into the existing group page, reuses options.js, clarifies card count vs record count. Both actual page DOM fixtures pass 144 distinct ID rows, 104/40 split, candidate filter, delete and restore without enabling it. This is not yet full candidate grouping/independent formal group assignment or backup migration; preserve existing group storage semantics.
- Clipboard bug: original only clipboardWrite, direct navigator.clipboard.read vs browser paste event. Add optional clipboardRead explicitly requested by user click, no background read or listener, keep Ctrl+V, revision and search-state guard, prevent double clicks. 12/12 local VM fixture, original 4/12; native permission prompt and popup closure still OPEN. Existing optional permissions preserved; update exact permission assertions only. Do not change mandatory read permissions.
- Historical BUG-008-LEARNER-API-PRODUCTIZATION-SPEC.md explicitly distinguishes design from implementation. Gallery source identity, independent samples, versioned rule receipt, rollback and official account approval require product-flow proof. Prior source handoff components are not sufficient evidence.

## All-product acceptance inventory, first pass (not a completed exhaustive audit)

| Surface | Current known evidence | Remaining product closure |
|---|---|---|
| Picture intake / popup | file, drop, paste, screenshot code; clipboard repair above | native input paths, preview and gallery source, multi-image |
| Reverse-search shared executor | original bug chain has early RESULT_CONTEXT_CHANGED / UPLOAD_BASELINE_READ_FAILED; prior entry alias fix | reproduce exact pre-write context failure, all local-file providers, result collection, no duplicate upload; no new fix in this commit |
| Group / directory | full registry now accessible from both actual page fixtures | per-record grouping including pending, backup/restore, native four-panel |
| Gallery / re-search / pagination | original regression and new bookmark retry tests | all native controls, same task group, live source and result proof |
| Resource hub | named gallery explicit bridge and append-only retry | user workflows, CDN and historical receipt constraints |
| Learner | current picker, action trace, scoped recording, checkpoint, rule drafts | recover historical toolbar, unify actual recording/marker controls and evidence handoff; real web test |
| API / candidate | separate review and official page handoff | actual account/adapter/revision proof; no promotion without authorization |
| History / evidence | scoped photo migration and durable receipt tests | actual old browser profile and identity migration |
| Download | FluxDown lexical/public-host and permission checks | actual desktop receipt, native browser completion and historical aria2 prototype assessment |
| Host acceptance / packaging | prior 251/251 CI and structural gate | 104 engines and 22 BUG native evidence, three sequential full independent reviews, license |

Gate: each historical function must have actual reachable user entry, real handler, common data identity/storage, downstream use, error and recovery, adjacent regression, and native proof when required. Existing 12-row inheritance ledger stays OPEN/PARTIAL. Do not claim full integration solely because a file, ID, contract, or old branch exists. Exact changes listed in commit. Local tests use mocked browser storage/permissions; no live websites. No new install package.
