# V2 DEV — M07.6 project subtree move
Baseline: 93cad1474ca15d78286d1c978976318ce25ee2b9. Isolated research only; production runtime and Alpha8 installer unchanged.

## Six inventories
- C01: old search core unchanged. This round legacy logic 1539/1539, site fixture 144/144, legacy UI 19/19.
- C02: exact subtree project move/rename, read-only preview, explicit confirmation; destination collision rejected; no resource deletion or implicit merge.
- C03: deterministic key order for preview, transaction revalidation and revision increment; metadata and other project paths retained.
- C04: reproduced test assertion assuming input ordering after deterministic sorting, corrected assertion by identity. New model tests cover stale preview, second write failure, commit failure, corrupt index, invalid destinations, and concurrent collision. No claim of independent review.
- C05: native IndexedDB still blocked per previous environment evidence; no native retest this round, no production migration. Full UI regression, independent review, real sites, actual host and V2 final gate remain open. Existing project operations remain in isolated research. No drag-and-drop or project merge.
- C06: 21 non-bisect Node scripts exit 0, move checks 23/23 (included in scripts), history workbench DOM 31/31 with mock storage, legacy 1539/1539, site fixtures 144/144, UI fixtures 19/19. Native manual program extended to 9 checks, syntax only, NOT_RUN native. Existing historical bisect scripts and other DOM scripts not rerun. No final version archive.
