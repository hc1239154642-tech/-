# R15 S61—S63 site-rule continuation (DEV)

Parent: `a608e214de793840a371a7e591ddc0b1b3de13cf`, tree `b997d38ee192e6b33339e27ea4b9b59ee27bf4d1`. No new node or release, manifest/permissions unchanged. Recovery provenance unchanged.

## Production changes and boundaries
- R03/R04: `adapters/visual-entry.js` owns the existing ZNZMO camera SVG and JJK exact entry ID; the uploader is the sole click owner. ZNZMO generic image-only inputs no longer authorize a file write: require unique safe semantic input. JJK retains its specialized file/drop handoff after exact entry. Hidden/duplicate/cross-host/auth surfaces are refused. Actual popup DOM remains unknown. Sogou accepts its two known HTTPS hosts only, refuses alternate ports/credentials/login. This is a conservative restriction, not a claim of live support.
- R09: Sogou official help https://help.sogou.com/h5/pages/help/picture is an advisory reference, not a numeric contract. ZNZMO/JJK numeric limits still unknown; no new executable file limits.
- R11: existing design result-grid selectors moved into registry/learning source; visible cards only. Route alone does not authorize arbitrary images; SPA with visible result container remains supported. Sogou restricts to .imgbox/.img-item on /ris, excludes generic/hidden previews, supports direct image cards and nested images. Original URLs remain candidates. Unknown real DOM may now require manual evidence, rather than false success.
- R12: 3 exact IDs use explicit-link-only policy, including no automatic priming scroll. Existing same-origin/context-preserving link guard stays in force. Actual provider pagination remains unknown; missing next link yields partial review.
- R15: same registry and visual-entry metadata used by learning, laboratory/formal runtime; not a second executor. 104 exact IDs retained. Direct result metadata 52→54; references including family fallback 55→57; R09 unknown evidence 3→2, known numeric policies unchanged 3. All liveVerified=false. Existing feedback version fences unchanged.

## Tests
Baseline synthetic DOM 6/30, 24 failed; current collector suite 33/33. Entry suite 19/19, actual bounded candidate bisection at 65, explicit-link/reference contract 12/12; JJK drag 6/6. These are offline fixtures, not live websites. First full regression revealed three hardcoded count assertions; updated only expected counts for the two exact additions and re-executed. Independent review NOT_RUN. See delivery evidence for clean-clone final run and exact status.

## Gates
Managed Chromium extension and URL policies still block native host tests; no bypass. No external upload or authorized API call performed. 22 legacy BUG IDs remain open at host acceptance. Missing IMU original and 5 historical JSON cases remain blocked; see raw logs. No new manifest permissions or license assumptions. Explicit popup and real pagination remain unknown, not resolved by safe local fallback. Continue S61—S63 only, from this checkpoint; no S64, no stable release.
