# 🔎 JingSou

**English** · [中文](README.md)

> A Manifest V3 image-search and web-image collection extension for Chrome and Edge.

![Version](https://img.shields.io/badge/version-v1.19.1-blue) ![Manifest](https://img.shields.io/badge/manifest-v3-4285f4) ![Status](https://img.shields.io/badge/status-test--only-orange)

JingSou has no first-party server or telemetry. Images and keywords are processed locally or sent to services explicitly selected by the user. Version 0.7.1 has passed local static checks, but full live-site validation is still outstanding.

## Features

- Multi-engine reverse-image and keyword search.
- File selection, drag-and-drop, clipboard paste, visible-tab and area capture.
- Lazy-source and `srcset` parsing, same-origin pagination, and result aggregation.
- Grid, masonry, and compact previews with resolution and orientation filters.
- Original links, multi-selection, box selection, and batch downloads.
- Original, PNG, JPEG, and WebP output; Base64 image support.
- Bundled offline MobileNet classification with editable bilingual keywords.
- F4 shortcut, custom engines, site rules, HTTPS subscriptions, and import/export.

## Installation

1. Download and extract the latest source ZIP from `dist/`.
2. Open `chrome://extensions` or `edge://extensions`.
3. Enable Developer mode and click **Load unpacked**.
4. Select the folder containing `manifest.json`.

Chrome may block CRX files distributed outside the Web Store. Loading unpacked source is recommended. See [Installation](docs/INSTALL.md).

## Privacy

JingSou stores settings and previews locally. Search data is shared only with selected third-party services. Same-site pagination may use the current login session; cross-origin redirects are rejected. Optional all-site access is requested only for F4 or user-approved collection operations. See [Privacy and permissions](docs/PRIVACY.md).

## Development

No build step is required.

```bash
python -m json.tool manifest.json >/dev/null
for file in *.js; do node --check "$file"; done
```

## Validation status

- `PASS_LOCAL`: manifest parsing, first-party JavaScript syntax, engine templates, and audit remediations.
- `NOT_TESTED`: every live third-party site, all browser versions, and a real 300-image stress run.
- Delivery state: `TEST-ONLY`, not production-accepted.

The audit report is in `dist/`. Checksums and rollback instructions are in `SHA256SUMS` and `ROLLBACK.md`.

## Licensing

JingSou is an independent rewrite inspired by the MIT-licensed NooBox project. Third-party notices are in `THIRD_PARTY_NOTICES.md` and `LICENSES/`. No license for JingSou's original source has been declared yet.

## Numbered iterations

The historical baseline is `v1.19.0`. Each subsequent integrated iteration increments `x` in `v1.19.x`, starting at `v1.19.1`. The extension manifest, ZIP, CRX, build report, and GitHub Release tag must use the same number. Releases pending live-site acceptance remain **TEST-ONLY prereleases**; older commit-hash `v1.19.0-p0-*` tags are retained only as historical test snapshots.
