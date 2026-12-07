# V4 N01–N06 concentrated checkpoint (TEST ONLY)

Baseline V3: `92935ea8d31d54bc5960a56e609a8aa5c4e93814`; prior V4 research checkpoint: `b26060d167c11573fb1f7664ea3d6fd159d14b5a`.

- N01: 50 catalog entries (two API variants share Adobe Stock/Shutterstock providers). 20 new research entries, iStock upgraded to documented manual handoff, Cloud Vision explicitly offline. Evidence links and caveats per entry. Not 50 independent indices or verified integrations.
- N02/N03: Shutterstock official two-stage upload request preparation (POST base64_image, then GET asset_id), offline only. Requires provider-granted access. JPEG/PNG header and local capacity preflight, no complete decode proof. No credentials, payment, external transfer, or automatic acquisition. Parse bounded previews with asset IDs; source page remains unknown if not in response. RIMG and iStock manual handoff; public-link risk Pic Detective, people search and aggregators research-only. Kagi experimental form and M08 Google Cloud Vision parser retained.
- N04: installed entry from popup and resource hub. V4 independent evidence group storage, explicit confirmation, same-group additive append, exact evidence dedup per provider/image/source/match/asset ID, revision conflict refusal, bounded size, Web Locks, readback. Separate namespace `jingsouV4ReviewGroupsN1`; no migration or write to original gallery/task/IDB/history. No auto preview requests or downloads; only user-opened links. AI semantic prompt is local and not an AI answer. No automatic search retry; manual result append is not live collection. Native extension storage, locks and navigation still unverified.
- N05: actual module logic, mocked page event paths, legacy suite, static archive validation. Historical M01/M08 scope assertions remain checked against their immutable checkpoint; new tests independently enforce exact V3 original file protection outside 3 approved runtime modifications and 2 build/audit tools. No independent agent review claimed.
- N06: installable-layout private development ZIP, version 4.0.0.1. Build includes only the six original lab runtime files, not research documentation or scripts. No new manifest permissions or host scopes. V2/V3 branches frozen. No public release or remote sync.

## Primary source notes (consulted 2026-11-26)

- Shutterstock official API: https://api-reference.shutterstock.com/ — CV upload requires access, JPEG/PNG, base64_image field; response upload_id; GET /v2/cv/similar/images asset_id. Official response includes preview and asset ID, not a licensing grant. Local limits stricter than documented provider limits.
- iStock official visual search: https://www.istockphoto.com/tools/reverse-image-search
- Adobe Stock API research: https://developer.adobe.com/stock/docs/api/11-search-reference
- RIMG upload description: https://rimg.us/ (independent index not established)
- Pic Detective privacy: https://picdetective.com/privacy — temporary upload URLs may be accessible to anyone holding link; research only.
- Claude official upload description: https://support.claude.com/en/articles/8241126-upload-files-to-claude ; search availability: https://support.claude.com/en/articles/10684626-enable-and-use-web-search
- Additional evidence links in visual-v4/candidates.js. Third-party aggregator listings do not prove original-provider upload functionality.

## Host acceptance (deferred, do not bypass policy)

Run only in authorized Chrome/Edge clean test profile; no personal data. Confirm actual unpacked load and original 104 engine configurations and user settings unchanged; open both V4 links; verify Kagi form and manual handoffs using nonconfidential licensed fixtures; use official authorized API client for Shutterstock and Cloud Vision, record actual response, fees, consent and rate limits; import real responses; test two extension windows (revision conflicts, quota, readback), 50 groups/5000 total cap, reopen and filter; confirm no old storage keys modified; compare true independent retrieval contributions on licensed professional sample set. No screenshot or mock may close a host gate. V3 A01-C02 gates remain separately open. Original gallery/retry/automatic harvest integration is explicitly NOT_RUN. Independent review, licenses/privacy, production integration, benchmark, remote sync and formal release remain BLOCKED.
