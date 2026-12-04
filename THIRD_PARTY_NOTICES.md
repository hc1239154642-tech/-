# Third-party notices — RC3 license remediation (private TEST only)

## Current engine icons: Tabler Icons v3.34.1 (MIT)
Nine previously undocumented NooBox-equivalent engine PNG assets have been replaced in the current runtime with generic, non-brand Tabler outline icons. The source SVGs and license were retrieved from the pinned tag via GitHub; all ten source Git blob identifiers were independently recomputed and matched. The PNG derivatives preserve the original local path and dimensions, with custom stroke colors. No runtime network fetching is used. See `LICENSES/Tabler-MIT.txt` and `LICENSES/ENGINE-ICON-PROVENANCE.json` for exact source URLs, identifiers, modifications and hashes. Source SVGs are retained in the source tree under `docs/provenance/tabler-v3.34.1/`.

The integrated audit adds 23 generic local PNGs for the previously unmapped 42 catalog entries; all 104 built-in entries now map to 32 local icons. Original nine mappings remain intact. The additional files reuse verified Tabler SVG bytes and record exact catalog IDs and derivative hashes. Official logo reuse is preferred only when its permission covers this extension; see `docs/provenance/official-brand-review.md`.

The product is not affiliated with or endorsed by the named search providers. Names are used to identify destinations. The replacement symbols are generic, not official provider logos.

## Historical NooBox provenance remains open
Earlier versions referenced NooBox (https://github.com/AInoob/NooBox and https://github.com/RageCoke1466/NooBox); the previously inspected upstream repositories use GPL-3.0, not MIT. The previous notice is preserved under `docs/provenance/RC3-previous-notices.md`. The old icons remain in private historical commits. Replacement does not resolve historical distribution obligations or prove independent authorship of all other code and assets. `LICENSES/GPL-3.0.txt` remains as historical evidence. Do not publish the historical bundle or claim a project-wide license change without review.

## TensorFlow.js and MobileNet
Upstream package metadata identifies TensorFlow.js 4.22.0 and @tensorflow-models/mobilenet 2.1.1 as Apache-2.0. The existing copyright headers and `LICENSES/Apache-2.0.txt` are retained. Local TF runtime reports 4.22.0; MobileNet has embedded version 2.1.1. All five bundled dependency/model files are byte-identical to RC3 and the R3.13 baseline. The wrapper source maps MobileNet v2 alpha 0.50 to the previously recorded TF Hub model URL. Model graph/shard sizes agree, but exact upstream model revision and license require independent verification.

`LICENSES/DEPENDENCY-PROVENANCE.json` records observed local SHA-256 values separately from previous notice claims. The previous TF hash mismatch remains unresolved; no binary was replaced or re-signed as upstream-verified. Direct upstream binary access was unavailable. Package/model-specific notices, bundled transitive dependency licenses and exact upstream bytes still require review.

**Public distribution license gate: BLOCKED.** Private DEV-TEST candidate only. No native-host acceptance, independent review or final V2/V3 release authorization is implied.

## Host-test historical icon restoration
Nine PNGs restored byte-for-byte from verified R3.12 archive (see ENGINE-ICON-PROVENANCE.json). They are historical brand assets, not MIT-licensed Tabler derivatives. Public redistribution clearance remains BLOCKED; private host test only. Other local icons retain their individual MIT provenance.

### Image Max URL reference (candidate-only rules)
- qsniyg/maxurl, supplied Image Max URL.js 2026.11.0, Apache-2.0; https://github.com/qsniyg/maxurl
- Independently restricted Pinterest / Behance / ArtStation / ArchDaily / Wikimedia path transforms; no bundled upstream userscript, runtime dependency or remote code. Apache-2.0 license included.
- uBOL and SoyaDokio hide-pictures script were design references only; no code copied.

### V4.0.0.8 private host test brand assets
Nine generic PNGs replaced with monochrome rasterizations from the installed TeX Live Simple Icons 14.9.0 glyph set (https://github.com/simple-icons/simple-icons). The font itself is not included. Individual brand/trademark permissions have not been established; do not publicly distribute this candidate. See LICENSES/ENGINE-ICON-PROVENANCE.json for exact local glyph and hashes. Simple Icons' CC0 project status is not blanket permission for every brand: https://github.com/simple-icons/simple-icons/blob/develop/DISCLAIMER.md. Nine R3.12 assets remain byte-identical. Remaining generic icons are not official brand icons.

### Pagination and rendering references
AutoPager 6.6.75 (XIU2/UserScript, GPL-3.0) and Pagetual 1.9.37.134 (hoothin/UserScripts, MPL-2.0) served as design references only; no remote rules, arbitrary code, or upstream scripts are bundled.

### User-provided Xiaohongshu logo (pending next host build)
The prior monochrome glyph is replaced with the byte-exact PNG decoded from the user-provided data URI (204 x 192 pixels). See the per-file provenance record. Public redistribution permission remains unverified.

### User-provided Lenso.ai logo (pending next host build)
The generic glyph is replaced by the byte-exact user-provided 180 x 180 RGBA PNG. See the per-file provenance record. Public redistribution permission remains unverified.

### User-supplied additional engine icons (ABCD R3)
Original PNG bytes for the twelve named engine assets are preserved; provenance and prior fallback hashes are in LICENSES/ENGINE-ICON-PROVENANCE.json. Private HOST-TEST only; trademark and public redistribution permissions unverified. V4.0.0.10 restores the original user-provided Mungfali PNG (243 x 83 RGBA), byte-exact. All 32 engine icon resources now have brand representations; public distribution rights remain unverified.

### ABCD R4 rule research
Five additional narrowly scoped public-CDN URL hints for Pixabay (`_640`/`_960_720` to `_1280`), Britannica (dimension prefix), Dribbble (screenshot suffix), Duitang (non-crop thumbnail suffix) and Refsheet (small/medium to large) were independently implemented with strict host/path validation, after inspecting supplied Image Max URL 2026.11.0 (source references 25358–25362, 28726, 35393–35397, 35425, 48636–48652). No download endpoint, authorization bypass, query stripping, executable upstream rule or full script is bundled. The source-only literal-host inventory is a research artifact, not a runnable ruleset, site count, or provider verification. Apache-2.0 notice remains included.

R7: Two limited public image-size path hints independently implemented from the supplied Image Max URL 2026.11.0 lines 52438 (Museums Victoria) and 70545 (Science Museum Group). Same-host HTTPS only; no signed parameters, no upstream script execution, candidate-only, no claim of original identity or live validation.

R8: Four independently implemented, restricted public-path hints from supplied Image Max URL 2026.11.0 lines 70307 (Syngency), 70648 (Whitney media), 72171 (SNL), 72172 (World History Encyclopedia). Same-host HTTPS, no query stripping, no signed or private access, candidate-only; live validation remains pending.

R10: 12 source-hash-pinned, manually approved literal path-prefix hints compiled from supplied IMU 2026.11.0 by tools/imu_literal_compile.py. Source line hashes, exact host restrictions and limited raster paths are retained. This is candidate-only; no remote execution, access-control bypass or live site/rights verification. Other classified rows remain review-only.
