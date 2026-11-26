# Official-first asset review — integrated RC3 audit
Decision: use an official icon only if actual bytes, exact source and permission for packaged browser-extension distribution are established. Otherwise use a generic online MIT-licensed Tabler symbol with existing engine name, not an imitation of the brand. No external requests at runtime. This is not legal advice or public distribution approval.

| Provider | Official evidence checked | Decision |
|---|---|---|
| Google | https://about.google/brand-resource-center/guidance/ and https://about.google/brand-resource-center/products-and-services/ | product-icon use conditional; no extension-specific permission verified |
| Bing | https://www.microsoft.com/en-us/legal/intellectualproperty/trademarks | no logo permission for this packaged use verified |
| Yandex | https://yandex.com/company/general_info/logotype_rules | site/mobile uses and direct destinations limited; extension search route not established as permitted |
| Baidu | https://home.baidu.com/media_resource/show_detail/res_id/2/tab_id/1 | brand page available; usage authorization and unmodified-logo constraints |
| Sogou | https://www.sogou.com/docs/user.htm?v=1 | written consent restrictions; no permission obtained |
| TinEye | https://tineye.com/legal | no logo license confirmed; separately review automation and result-display restrictions before real search acceptance |
| Pinterest | https://business.pinterest.com/en-us/brand-guidelines/?change_language=true | badge is for profile/presence promotion; third-party app branding constraints |
| Flickr | https://www.flickr.com/services/apps/about/ and https://www.flickr.com/services/developer/community/ | developer guidance excludes logos/brandmarks |
| DuckDuckGo | https://duckduckgo.com/press and https://github.com/duckduckgo/duckduckgo/blob/master/LICENSE.txt | official assets exist but logo rights excluded from code license |
| Yahoo | https://legal.yahoo.com/us/en/yahoo/permissions/requests/index.html | permissions process; this use not verified |
| Naver | https://www.navercorp.com/en/company/brandGuide | official assets/guidelines exist; applicable permission not verified |
| SauceNAO | https://saucenao.com/about.html | official service confirmed; no applicable logo permission found |
| Other families | no applicable official redistribution grant established in this audit | use existing verified Tabler SVG derivatives; future official replacement only on evidence |

All 104 catalog entries now map to local assets (62 retained, 42 added). 32 distinct PNG files (9 original generic replacements, 23 added generic variants). Custom/unknown engine IDs retain text fallback. All PNGs generated from nine pinned Tabler v3.34.1 SVGs; all source blob and derivative hashes tracked in LICENSES/ENGINE-ICON-PROVENANCE.json. No new permissions. This audit does not establish official rights for the project icon, historical NooBox code, or any other third-party material.

Additional dependency source evidence is recorded in LICENSES/DEPENDENCY-PROVENANCE.json. Official GitHub tags returned the package manifests and license texts for TF.js 4.22.0 and MobileNet 2.1.1. Exact release binary bytes and model-specific license remain blocked, as do transitive notices. Source metadata is not equivalent to shipped-file authenticity. No vendor/model bytes changed.
