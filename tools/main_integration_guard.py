#!/usr/bin/env python3
"""Initial V4 integration admission only: no writes, no merge, no cleanup.
Run in a full Git clone: python tools/main_integration_guard.py <candidate-ref>
Exit 0 means source preservation including exact consolidated authorized deltas and legacy archive pins, NOT release approval.
"""
import argparse, json, subprocess, sys
SOURCE = '958b006b004d6ff05dde6dcc06ba3e6295ca626b'
SOURCE_TREE = 'fb9fd429b0741f30b46ac2d788926b8f94995b52'
OLD = '225398c7beb6cdc11db7d733ac74ed1204566f1d'
OLD_TREE = 'aa7d78608486a95b69b8ac02bd4cb73cf06ef21a'
LEDGER = 'docs/source-audit/MAIN-V4-FILE-RECONCILIATION-2026-12-04.json'
# Explicit user-authorized, byte-identical retirement from active checkout only.
# Preserve immutable baseline/ancestor and fail closed on any unlisted loss.
RETIREMENT_ANCESTOR = '26d617c48259d4020496318cfb6c3e10960552e1'
RETIRED_PATHS = {
    'docs/AUDIT-1.10.0.md': ('100644', '5bd7c5315633dbe798b6d1c77b048a136a44ea19'),
    'docs/AUDIT-1.11.0.md': ('100644', 'ea6d61b109d22eeabdbae5e518a655abfe542634'),
    'docs/AUDIT-1.12.0.md': ('100644', '720e0c91f3c5433981ec22858ea098308ba7a184'),
    'docs/AUDIT-1.13.0.md': ('100644', '23f671193379df99f345b84b90f83796cfa15a01'),
    'docs/AUDIT-1.14.0.md': ('100644', '8363fe098bcde71f71988f2e7eca8da93d2af940'),
    'docs/AUDIT-1.6.1.md': ('100644', '69f2443ee1fa882638ed392faf11bcf9848cb3af'),
    'docs/AUDIT-1.7.0.md': ('100644', '12c6b9153172b50a8e047111e5740ac94c2297fc'),
    'docs/AUDIT-1.8.0.md': ('100644', 'c68b817eec0c67558e4290f55b5da45b06ebc42c'),
    'docs/AUDIT-1.9.0.md': ('100644', 'ea15437d0926f52de00645361fd823a60ea761cf'),
    'docs/V3-ALPHA1-DEV.md': ('100644', 'a78d75aa826cb5cf83da320e0a77542636c92e03'),
    'docs/V3-ALPHA2-ALPHA3-DEV.md': ('100644', '8eb470bbd7c3bb5c818948842620d53de1ecedfa'),
    'docs/V3-ALPHA4-ALPHA6-DEV.md': ('100644', '9e833e3737f3784ca1eed1e03fe66d3ad763c540'),
    'docs/V3-ALPHA7-ALPHA9-DEV.md': ('100644', '3c1749f9d548fdc8ed11b176d63156dce1b4fcc5'),
    'docs/V3-BETA1-BETA3-DEV.md': ('100644', 'ae8f16cb78057ae05914b19ea4f7238c724aa46a'),
    'docs/V3-RC1-RC3-DEV.md': ('100644', 'e0aeae010aab29f8e2960f89a46d4a611d4b4446'),
    'upload-adapter.js': ('100644', 'b7b08a28556c321de4dd2bc6608b1762992d5f8a'),
}
# Explicit tested repairs only. Every other original path and mode stays locked.
# The immutable original remains at SOURCE. Any additional delta requires a new
# before/after blob, a corresponding regression test, and review of this guard.
AUTHORIZED = {
    'tests/wf-hd-background-dom.py': {
        'before': ('100644', '4d0a6c78ef69a1527d812348a56be6387c2eeb85'),
        'after': ('100644', '15ad502b34229dd60482d3b1cb417eeaa1c00602'),
        'test': 'tests/wf-hd-background-dom.py',
        'test_blob': ('100644', '15ad502b34229dd60482d3b1cb417eeaa1c00602'),
    },
    'tests/wf-hd-batch-identity-dom.py': {
        'before': ('100644', '56b79a32a7c8feee937d956da4132bbb69d6238c'),
        'after': ('100644', 'e97c9b43f51473d4d9a3e02c1e859ccfb9b2e8c8'),
        'test': 'tests/wf-hd-batch-identity-dom.py',
        'test_blob': ('100644', 'e97c9b43f51473d4d9a3e02c1e859ccfb9b2e8c8'),
    },
    'tests/license_provenance.py': {
        'before': ('100644', 'c934bdd42a6667c8e9c864e667e994bfb19a49d0'),
        'after': ('100644', '6b3e84f9f62ef80252d6bbe16da06fa8e25f8c19'),
        'test': 'tests/main-v4-runtime-cleanup-boundary.cjs',
        'test_blob': ('100644', '0a3bb0edacc972b32e99043b96ca4d00675e1efe'),
    },
    'resource/search-scope.js': {
        'before': ('100644', '207960981c73437947fec57be9bccea0119b74da'),
        'after': ('100644', '069cdf47e2fae5f49bb22bc43fea1690ef335b74'),
        'test': 'tests/main-v4-bookmark-dispatch-current-joint.cjs',
        'test_blob': ('100644', '721d0e3598f0dcf6ef878f58fd324efc4fa989e0'),
    },
    'tests/r15-s61-upload-replay.cjs': {
        'before': ('100644', '1ecf6f5c04f9b8d316833f608b12af68e4924fab'),
        'after': ('100644', '55e69322f42d1a6a1dacae262f0c151e4ccb7669'),
        'test': 'tests/r15-s61-upload-replay.cjs',
        'test_blob': ('100644', '55e69322f42d1a6a1dacae262f0c151e4ccb7669'),
    },
    'tests/recovery-dispatch.cjs': {
        'before': ('100644', 'f41d5efed64add23d2163dbc4f03dac630d435a3'),
        'after': ('100644', '7409d71dd7ed4445b3f3f0adcb355a627b579f38'),
        'test': 'tests/recovery-dispatch.cjs',
        'test_blob': ('100644', '7409d71dd7ed4445b3f3f0adcb355a627b579f38'),
    },
    'tests/manual-candidate-binding-boundary.cjs': {
        'before': ('100644', 'f9c9ee3e9895e6bb409ef6555060f9d49603f12d'),
        'after': ('100644', '617b31a3c385aea2425924918292b31f48308c56'),
        'test': 'tests/manual-candidate-binding-boundary.cjs',
        'test_blob': ('100644', '617b31a3c385aea2425924918292b31f48308c56'),
    },
    'tests/wf-multistage-observations.cjs': {
        'before': ('100644', '36b08d6d3600fd71a874ac62cf2c473e6c70b4e1'),
        'after': ('100644', '1f921f03bd5e16d22bc64929d668617b1005f882'),
        'test': 'tests/wf-multistage-observations.cjs',
        'test_blob': ('100644', '1f921f03bd5e16d22bc64929d668617b1005f882'),
    },
    'tests/bml-site-workflow-ui.cjs': {
        'before': ('100644', '6434fcce82e95f515a10b243209075c8b70b3ad0'),
        'after': ('100644', '3d5888dbc253614b812f5d343f9ac3aec2176628'),
        'test': 'tests/bml-site-workflow-ui.cjs',
        'test_blob': ('100644', '3d5888dbc253614b812f5d343f9ac3aec2176628'),
    },
    "tests/history-native-idb.html": {
        'before': ('100644', '8ff90811fe109c3427b68353ca1a2c3d2727128b'),
        'after': ('100644', 'b740de89c5d6f403f0f19e57237a1cc5619834f4'),
        'test': "tests/history-native-probe.py",
        'test_blob': ('100644', '16e51251ad09af8c3b096a5e5e2cf924e2eb5131'),
    },
    "tests/history-native-probe.py": {
        'before': ('100644', 'ecc3f494c1d5d0e4d688860fc38394edbb2df69b'),
        'after': ('100644', '16e51251ad09af8c3b096a5e5e2cf924e2eb5131'),
        'test': "tests/history-native-probe.py",
        'test_blob': ('100644', '16e51251ad09af8c3b096a5e5e2cf924e2eb5131'),
    },
    "tests/history-native-idb.js": {
        'before': ('100644', 'd14d6797e663da0fe4f69e98dce529b75d257d78'),
        'after': ('100644', 'b861f707b6754abd3ef1fd64093ed23b1d1ea641'),
        'test': "tests/history-native-idb.js",
        'test_blob': ('100644', 'b861f707b6754abd3ef1fd64093ed23b1d1ea641'),
    },
    "tests/history-transaction-mock.cjs": {
        'before': ('100644', '1df9f4bee0295dc7f6b35bc211d4dc172b3f636f'),
        'after': ('100644', '82efda95b3687a7a46daa822a0145f6de6939a5b'),
        'test': "tests/history-transaction-mock.cjs",
        'test_blob': ('100644', '82efda95b3687a7a46daa822a0145f6de6939a5b'),
    },
    "research/history-store.js": {
        'before': ('100644', '57be906747390a6cdc6019133a6670c4d1c957c7'),
        'after': ('100644', '59cfe18a5cd7c1564b3451f5b2458d9ea06d6b04'),
        'test': "tests/history-transaction-mock.cjs",
        'test_blob': ('100644', '82efda95b3687a7a46daa822a0145f6de6939a5b'),
    },
    "tests/m153-bookmark-search-history.cjs": {
        'before': ('100644', '390509cd34380b2c5dd4af2b49d4603497d4aa3e'),
        'after': ('100644', 'b322b7da155897ad4a8dfae2a2a4cc34bbe4a41d'),
        'test': "tests/m153-bookmark-search-history.cjs",
        'test_blob': ('100644', 'b322b7da155897ad4a8dfae2a2a4cc34bbe4a41d'),
    },
    'adapters/upload-runtime.js': {
        'before': ('100644', 'dfcc89460f2a0b1b1227bfebe54581561ad17acd'),
        'after': ('100644', '6dda19e58cbfdc0fc20d6953d10da7c83e5e4914'),
        'test': 'tests/main-v4-yandex-entry-ambiguity-dom.py',
        'test_blob': ('100644', 'd09037f93d394da0e444084245280365b6254537'),
    },
    'tests/ad-full-original-regression.py': {
        'before': ('100644', 'a69b70ef42a111d977772934ffa0517ef387dc2b'),
        'after': ('100644', 'dec73e96a9258df43ca84c59b209e80a58849ebd'),
        'test': 'tests/ad-full-original-regression.py',
        'test_blob': ('100644', 'dec73e96a9258df43ca84c59b209e80a58849ebd'),
    },
    'gallery-hd-background.js': {
        'before': ('100644', '7815bca8b5bd94b9d2b07b3a1752c396f996de41'),
        'after': ('100644', 'b560a58f0a256660471c925ac0e27b97c0f126f8'),
        'test': 'tests/m148-photo-evidence-sync.cjs',
        'test_blob': ('100644', 'e6f107215d4b72e91c9e3a28b668cf36f4d3d6fe'),
    },
    'tests/image-candidate-handoff.cjs': {
        'before': ('100644', 'bd2a67b572d2ea630111a0a5f51d9db7ce9fc82a'),
        'after': ('100644', '1b38b381668484420871ea62ed68a0a6a6ae08af'),
        'test': 'tests/image-candidate-handoff.cjs',
        'test_blob': ('100644', '1b38b381668484420871ea62ed68a0a6a6ae08af'),
    },
    'tests/bml-workflow-v5-post-dom.py': {
        'before': ('100644', '9d9e6e7b215629f4424fe99a879c4f96887524bd'),
        'after': ('100644', 'c5652d013f4383f88b5e02e967bcee841a755ce0'),
        'test': 'tests/bml-workflow-v5-post-dom.py',
        'test_blob': ('100644', 'c5652d013f4383f88b5e02e967bcee841a755ce0'),
    },
    'tests/bml-workflow-v5-post-boundary-dom.py': {
        'before': ('100644', '3a1c47e614e711597a62a8969a430f92ef86fe63'),
        'after': ('100644', 'bb1cef1b274831d557d9e87bb9dba2639a0845fd'),
        'test': 'tests/bml-workflow-v5-post-boundary-dom.py',
        'test_blob': ('100644', 'bb1cef1b274831d557d9e87bb9dba2639a0845fd'),
    },
    'tools/build_alpha.py': {
        'before': ('100644', '6b55026bd353b5a3e3bf3b856da4bbda94a701d0'),
        'after': ('100644', '2f5f9c6ff9a5ea21fe21cd88ed2d1ddd157e302f'),
        'test': 'tests/build-archive-identity.py',
        'test_blob': ('100644', 'a69439c4b42bab5703d1ae8ccbfd32aee0667174'),
    },
    'tests/ad-original-python-dom.py': {
        'before': ('100644', 'cc74d331f6c47bc5e8ad41756a64093ef796a925'),
        'after': ('100644', 'cc54f0320cf63cbeb3e3894f89b0962b14adba63'),
        'test': 'tests/ad-original-python-dom.py',
        'test_blob': ('100644', 'cc54f0320cf63cbeb3e3894f89b0962b14adba63'),
    },
    'tests/build-archive-identity.py': {
        'before': ('100644', '9fe7551c71498db45f1090cf84182c038ad1484f'),
        'after': ('100644', 'a69439c4b42bab5703d1ae8ccbfd32aee0667174'),
        'test': 'tests/build-archive-identity.py',
        'test_blob': ('100644', 'a69439c4b42bab5703d1ae8ccbfd32aee0667174'),
    },
    'tests/m148-photo-evidence-sync.cjs': {
        'before': ('100644', '312f580441b4bf20f444a7aff8085ee0d6d14a6e'),
        'after': ('100644', 'e6f107215d4b72e91c9e3a28b668cf36f4d3d6fe'),
        'test': 'tests/m148-photo-evidence-sync.cjs',
        'test_blob': ('100644', 'e6f107215d4b72e91c9e3a28b668cf36f4d3d6fe'),
    },
    'tests/m153-bookmark-history-admission.cjs': {
        'before': ('100644', '45e5ed6cf4d7c9e317c510cea2881508814a97c3'),
        'after': ('100644', '656cb8657dfd934d07e688209b084b366c596b8d'),
        'test': 'tests/m153-bookmark-history-admission.cjs',
        'test_blob': ('100644', '656cb8657dfd934d07e688209b084b366c596b8d'),
    },
    'tests/m153-bookmark-collection-history.cjs': {
        'before': ('100644', '0aecb5ba2061ffa6ed4094bb9b47b2513d473d11'),
        'after': ('100644', '4c2cca5a119075d82136b31b476c4496ee52b379'),
        'test': 'tests/m153-bookmark-collection-history.cjs',
        'test_blob': ('100644', '4c2cca5a119075d82136b31b476c4496ee52b379'),
    },
    'network-admission.js': {
        'before': ('100644', '9fce10d3ab6e6dcf74aad546f428d1ef9510b693'),
        'after': ('100644', 'cef7a1e91871046b13b8ccc2fe5ce0cce2ab0022'),
        'test': 'tests/network-admission-token-isolation.cjs',
        'test_blob': ('100644', '056efc00ad6d0987230a061140896bdef9f15f4c'),
    },
    'tests/network-admission-token-isolation.cjs': {
        'before': None,
        'after': ('100644', '056efc00ad6d0987230a061140896bdef9f15f4c'),
        'test': 'tests/network-admission-token-isolation.cjs',
        'test_blob': ('100644', '056efc00ad6d0987230a061140896bdef9f15f4c'),
    },
    'tests/m153-dispatcher-uniqueness.cjs': {
        'before': ('100644', 'c60a1f83e541da2808dd1f608e56933c9cc405f8'),
        'after': ('100644', '4f943a2fa394922d5ddb455ac3844b78be9f0fb8'),
        'test': 'tests/main-v4-bookmark-plan-integrity.cjs',
        'test_blob': ('100644', 'b0a6a174f8104d8b21a37c18fc2ae453b8e2d308'),
    },
    'tests/m153-bookmark-collection-identity.cjs': {
        'before': ('100644', '2db4e2aec57040c407ed4db22396b803b4ee1ab5'),
        'after': ('100644', '32b92bcdb1d19fd4fedf1182172146cb0cbfb1c4'),
        'test': 'tests/m153-bookmark-collection-identity.cjs',
        'test_blob': ('100644', '32b92bcdb1d19fd4fedf1182172146cb0cbfb1c4'),
    },
    'docs/ENGINE-144-CAPABILITY-MAP-2026-12-06.csv': {
        'before': None,
        'after': ('100644', '06f852f7aa15e7471dea5b016f08a2d2e7103f67'),
        'test': 'tests/engine-registry.cjs',
        'test_blob': ('100644', '9cf4f82334601bca9729f5a031f0c3985fd0fd60'),
    },
    'docs/M148D-104-ENGINE-EXECUTION-MATRIX.csv': {
        'before': ('100644', 'dac8e27dc9ab6faa3b77d125f4790c7eb357037e'),
        'after': ('100644', 'f30d98660efc4d86e4800c4c1ca3c79caac22cf1'),
        'test': 'tests/m148d-104-engine-stage-matrix.cjs',
        'test_blob': ('100644', '3e317f931b3e10e85590f3f92fee30d7492c5b28'),
    },
    'tests/m148d-104-engine-stage-matrix.cjs': {
        'before': ('100644', '4daace29e2134e41c31d217240cfe1202bdbd653'),
        'after': ('100644', '3e317f931b3e10e85590f3f92fee30d7492c5b28'),
        'test': 'tests/m148d-104-engine-stage-matrix.cjs',
        'test_blob': ('100644', '3e317f931b3e10e85590f3f92fee30d7492c5b28'),
    },
    'resource/reverse-rule-extractor.js': {
        'before': ('100644', '04ea6da71e836fd7f62ff7f5cf92f6efdaa4ba83'),
        'after': ('100644', '04cf57e47d2d28dbcb6cacb3c6d7a52fcc5edb72'),
        'test': 'tests/m148d-104-engine-stage-matrix.cjs',
        'test_blob': ('100644', '3e317f931b3e10e85590f3f92fee30d7492c5b28'),
    },
    'tools/export_r09_r11_r12_audit.js': {
        'before': ('100644', 'ff3a1fb889ea4f5d051775ec3d8064c88d892737'),
        'after': ('100644', '0f146339b95ba6c6c0d97848645cb917334aa662'),
        'test': 'tests/m148d-104-engine-stage-matrix.cjs',
        'test_blob': ('100644', '3e317f931b3e10e85590f3f92fee30d7492c5b28'),
    },
    'docs/R09-R11-R12-104-engine-audit.csv': {
        'before': ('100644', 'c2f4f574b0964341abbbc7b835a0d7f990fa084b'),
        'after': ('100644', '4685c3b699d751c84769f8f2c80559e2c8678474'),
        'test': 'tests/m148d-104-engine-stage-matrix.cjs',
        'test_blob': ('100644', '3e317f931b3e10e85590f3f92fee30d7492c5b28'),
    },
    'quality-core.js': {
        'before': ('100644', '3f63f0aa8daffd222b4d9734bdfe01454fb90a51'),
        'after': ('100644', '42c2697121be54d5fe535f7a55aec0b2dce21307'),
        'test': 'tests/main-v4-download-verification-baseline.cjs',
        'test_blob': ('100644', '428bf27e6a73792c53e9d4329d3fafb31295d6c6'),
    },
    'tests/ad-chromium-original-search.py': {
        'before': ('100644', '213d5b7455d0cc8703c6f083070764cef311ff6d'),
        'after': ('100644', 'b98382b6f2bd8c35ff0861095ef762a3dc4fd8e1'),
        'test': 'tests/ad-chromium-original-search.py',
        'test_blob': ('100644', 'b98382b6f2bd8c35ff0861095ef762a3dc4fd8e1'),
    },
    'visual-v4/manual-learning-bridge.js': {
        'before': ('100644', '15a6c3e51d0ef9ed3aedd5d693d439273003adcc'),
        'after': ('100644', '3e7d96e640b0c07005ded0c692bf8ff4a0f81546'),
        'test': 'tests/manual-learning-bridge.cjs',
        'test_blob': ('100644', '1a7e82e1ac8fd9a56faf2cec3a467134c128f27b'),
    },
    'tests/manual-learning-bridge.cjs': {
        'before': ('100644', '36e35888cf53ac234658effdc536f6b3d6d2c8a9'),
        'after': ('100644', '1a7e82e1ac8fd9a56faf2cec3a467134c128f27b'),
        'test': 'tests/manual-learning-bridge.cjs',
        'test_blob': ('100644', '1a7e82e1ac8fd9a56faf2cec3a467134c128f27b'),
    },
    'visual-v4/live.html': {
        'before': ('100644', 'd0fff4442c46c94b7ba3f333cbd0c719b503899f'),
        'after': ('100644', '6f093aee263789a0007fcce42826c55e67ef4be7'),
        'test': 'tests/main-v4-cloudinary-review-inheritance.cjs',
        'test_blob': ('100644', 'ad55449e479c169579546f8440f93d5583e9c7a1'),
    },
    'tests/m150-identity-contract.cjs': {
        'before': ('100644', '02c31ae5a13a31742bc50f1177661b5805cba7e2'),
        'after': ('100644', '943f97a3d0b849ad47a5e283d38633644c0beddf'),
        'test': 'tests/m150-identity-contract.cjs',
        'test_blob': ('100644', '943f97a3d0b849ad47a5e283d38633644c0beddf'),
    },
    'resource/identity.js': {
        'before': ('100644', '277c5b80cc554356f66ad634496db09b1df4369c'),
        'after': ('100644', '9cf085e77f8c06af4130f00c2e9520c2737b99f7'),
        'test': 'tests/m150-identity-contract.cjs',
        'test_blob': ('100644', '943f97a3d0b849ad47a5e283d38633644c0beddf'),
    },
    'tests/host-bug-001-011.cjs': {
        'before': ('100644', '05367acd0f37af9f3c9172237381cad72a6c14b2'),
        'after': ('100644', '04d1e93e89377aa72a104b651e941ec9a8837c3f'),
        'test': 'tests/host-bug-001-011.cjs',
        'test_blob': ('100644', '04d1e93e89377aa72a104b651e941ec9a8837c3f'),
    },
    'tests/v4-visual-lab.cjs': {
        'before': ('100644', '986e3fb238b1299d9f226084c57ef05bc5f5713e'),
        'after': ('100644', '8813aca8c34df1b4b9cb36eddbdb7d57c739c7e4'),
        'test': 'tests/v4-visual-lab.cjs',
        'test_blob': ('100644', '8813aca8c34df1b4b9cb36eddbdb7d57c739c7e4'),
    },
    'tests/engine-registry.cjs': {
        'before': ('100644', 'f2e3416e5daab275888adfc2464556e0f568597b'),
        'after': ('100644', '9cf4f82334601bca9729f5a031f0c3985fd0fd60'),
        'test': 'tests/engine-registry.cjs',
        'test_blob': ('100644', '9cf4f82334601bca9729f5a031f0c3985fd0fd60'),
    },
    'tests/candidate-evidence-boundaries.cjs': {
        'before': ('100644', '540dec4f7ee0ad78e231f7840a16fd7c7ba187be'),
        'after': ('100644', 'fd1cbe297c8326e16dd4e1b60403aa9b25d273ba'),
        'test': 'tests/candidate-evidence-boundaries.cjs',
        'test_blob': ('100644', 'fd1cbe297c8326e16dd4e1b60403aa9b25d273ba'),
    },
    'visual-v4/candidates.js': {
        'before': ('100644', '632d7ea37e3b8d09a3f1e423ffb980c0004ba86a'),
        'after': ('100644', '47320565e1ced4b8144bd7a00dc09bcd3fdacaec'),
        'test': 'tests/main-v4-pr94-candidate-inheritance.cjs',
        'test_blob': ('100644', '89849e5e1f50a4b5bfcb5c9219bf7ed6b2b47d83'),
    },
    'research/v4-visual-lab/expansion.js': {
        'before': ('100644', '9a87e333eb8a71b79621d61eab7f33e06cdc9c68'),
        'after': ('100644', '575748bd8852d84ae0ea24a357b84e482fdeadc2'),
        'test': 'tests/main-v4-pr94-candidate-inheritance.cjs',
        'test_blob': ('100644', '89849e5e1f50a4b5bfcb5c9219bf7ed6b2b47d83'),
    },
    'research/v4-visual-lab/catalog.json': {
        'before': ('100644', 'b5cfc1e6f327a31720cc907e533db76e699ed696'),
        'after': ('100644', '5ab38b0f26abbb548331394e58401af38d9752da'),
        'test': 'tests/main-v4-pr94-candidate-inheritance.cjs',
        'test_blob': ('100644', '89849e5e1f50a4b5bfcb5c9219bf7ed6b2b47d83'),
    },
    'research/v4-visual-lab/catalog.js': {
        'before': ('100644', '82e0ac2ced5025cdf2374cda088abc55dbbbb0c1'),
        'after': ('100644', '5c57bbf7a8541d5b29cfe87246e247a191ddb945'),
        'test': 'tests/main-v4-pr94-candidate-inheritance.cjs',
        'test_blob': ('100644', '89849e5e1f50a4b5bfcb5c9219bf7ed6b2b47d83'),
    },
    'visual-v4/image-candidate-handoff.js': {
        'before': ('100644', 'dfe380aad04d44bbecc80d3b43d7b11ecc341ab0'),
        'after': ('100644', 'e9cb9f810d537823eff908d6815e20bc1b7a73f6'),
        'test': 'tests/main-v4-candidate-gallery-receipt-joint.cjs',
        'test_blob': ('100644', '8ca245493310fc66b9dbe2007da3325350194615'),
    },
    'adapters/provider-readiness.js': {
        'before': ('100644', '36997e5c612aa1a9c708e22e54fe570cfa10055d'),
        'after': ('100644', '522c1d9b0a370c88900f6ae9ee8fe2e9276fc803'),
        'test': 'tests/main-v4-readiness-first-images-joint.cjs',
        'test_blob': ('100644', 'f5106c521eec8fb6bf4af121dfb410f8c105bbbc'),
    },
    'tests/m148-bookmark-dispatch-queue.cjs': {
        'before': ('100644', 'c8333a1c8d591f4996aecd7b35a6d919487b41d8'),
        'after': ('100644', 'a34779d87f79073fcf25618a9685629791ad1fdb'),
        'test': 'tests/main-v4-bookmark-dispatch-current-joint.cjs',
        'test_blob': ('100644', '721d0e3598f0dcf6ef878f58fd324efc4fa989e0'),
    },
    'tests/download-verification-fence.py': {
        'before': ('100644', 'b9e1297517549fef7e2b23eb61412c342eadc120'),
        'after': ('100644', '1e88be8bbf65481e3155ae4a8059261ac9c94b6a'),
        'test': 'tests/main-v4-download-verification-atomic-joint.cjs',
        'test_blob': ('100644', 'a74735e2777be552aab93fd4f14eb3cac1cce93d'),
    },
    'download-ledger.js': {
        'before': ('100644', 'b568936d46635abcb1edc363608e818567cda959'),
        'after': ('100644', 'c9d27a9fb672e33230189a4060a06ca7315b6c73'),
        'test': 'tests/main-v4-download-verification-atomic-joint.cjs',
        'test_blob': ('100644', 'a74735e2777be552aab93fd4f14eb3cac1cce93d'),
    },
    'quality-manager.js': {
        'before': ('100644', '4c89ca0fc9d71e86e169d6e6271a1c7c6d385e16'),
        'after': ('100644', '82170db5de322a45a90ba959b6b6358ae54e1948'),
        'test': 'tests/main-v4-download-verification-atomic-joint.cjs',
        'test_blob': ('100644', 'a74735e2777be552aab93fd4f14eb3cac1cce93d'),
    },
    'tests/download-ledger-cleanup-race.cjs': {
        'before': ('100644', 'dd6ce98a54be42541cbdb9d785d1ebbc741db0cb'),
        'after': ('100644', '22cd5f9706bf9aeb2ede0aa694e93dab799c0bbe'),
        'test': 'tests/main-v4-download-cleanup-evidence-joint.cjs',
        'test_blob': ('100644', '5e8ccdf8f2c5120c496e3a69ae3ea162e55015d2'),
    },
    'visual-v4/live-api.js': {
        'before': ('100644', '371cad8cbd63f08d28a44b79d8fdd263222301e8'),
        'after': ('100644', '2136ae123c6a350b59d2e76358f1e0d6bcfffed0'),
        'test': 'tests/main-v4-api-terminal-audit-joint.cjs',
        'test_blob': ('100644', '2155069fbc2c009e34d5f8ffa54f8c64db78852b'),
    },
    'visual-v4/api-review.js': {
        'before': ('100644', '8efbc901ef935b0f87d869f1dc1b1252a4f19226'),
        'after': ('100644', 'fd0d84fff007ef650155e46e7c0c09731235487d'),
        'test': 'tests/main-v4-api-terminal-audit-joint.cjs',
        'test_blob': ('100644', '2155069fbc2c009e34d5f8ffa54f8c64db78852b'),
    },
    'visual-v4/live-ui.js': {
        'before': ('100644', 'c996846eba33095b9ca7886d7b25a3e27f3d1cda'),
        'after': ('100644', '0363bf344657ef6e922725323adaaab39971b895'),
        'test': 'tests/main-v4-api-terminal-audit-joint.cjs',
        'test_blob': ('100644', '2155069fbc2c009e34d5f8ffa54f8c64db78852b'),
    },
    'visual-v4/formal-ui.js': {
        'before': ('100644', '78bb6c9371f87b34d689d0d0afc5182e876f6a93'),
        'after': ('100644', '08a81b65baf0bd696caf18c16f020d4315dc6b85'),
        'test': 'tests/main-v4-api-review-formal-joint.cjs',
        'test_blob': ('100644', '6347906242d6773dad86e58364c4c0e6ea4511bd'),
    },
    'batch.js': {
        'before': ('100644', 'b309a7344bdd94c5482d42e5227e17a05cfc7165'),
        'after': ('100644', 'b3aa7d16839ca8a6ebbc2320f61aff78c0781327'),
        'test': 'tests/main-v4-batch-gallery-identity-joint.cjs',
        'test_blob': ('100644', 'd15dac10ccea1035525bf0d14e0ebb87491c784d'),
    },
    'tests/ad-original-collector-runtime.cjs': {
        'before': ('100644', 'fabdb57133db882a117714c70eb6c0db4a099fe7'),
        'after': ('100644', '0f27fe5913af7d93638bf2a5b02eb5cc87493bd0'),
        'test': 'tests/ad-original-collector-runtime.cjs',
        'test_blob': ('100644', '0f27fe5913af7d93638bf2a5b02eb5cc87493bd0'),
    },
    'tests/m-nine-gap.cjs': {
        'before': ('100644', '40c925e7368c21949293121025533948a71f5e65'),
        'after': ('100644', 'd4e033d21f6eca28d0dd9be7ceb077f6ddf2f156'),
        'test': 'tests/m-nine-gap.cjs',
        'test_blob': ('100644', 'd4e033d21f6eca28d0dd9be7ceb077f6ddf2f156'),
    },
    'search-continuation.js': {
        'before': ('100644', '1fbfbe5ea45a983e2c37b540a8f5a95db0d9e28e'),
        'after': ('100644', 'b1a9551123de8cdff9ebd6d0ea9cf09421145797'),
        'test': 'tests/main-v4-collection-gallery-joint.cjs',
        'test_blob': ('100644', 'e7e80db240d19d51b1f075cce732951422f34638'),
    },
    'tests/gallery-patch6-behavior.cjs': {
        'before': ('100644', '9cbbd1c07a2aad2e2dcda88af22397649687f810'),
        'after': ('100644', 'ae515d5edfd6437cd3f1f2663a6f2c8465dcc4a8'),
        'test': 'tests/gallery-patch6-behavior.cjs',
        'test_blob': ('100644', 'ae515d5edfd6437cd3f1f2663a6f2c8465dcc4a8'),
    },
    'gallery-keyword-second-search.js': {
        'before': ('100644', 'e63a31da03b34bfed186e1fdd1596cbf7383ceb6'),
        'after': ('100644', '525bf7a08bfd91862130784c48346bb04cca4c98'),
        'test': 'tests/main-v4-product-keyword-context.cjs',
        'test_blob': ('100644', '77e21c01e2f92e0c60d6eb38610e2f21877feb14'),
    },
    'tests/g-action-chain-ui.cjs': {
        'before': ('100644', '6d93a5255ef415f121865e4b592823ae9d24e6d8'),
        'after': ('100644', 'ab4b783c0dad61da2259fbeca5db6a1da5890f0b'),
        'test': 'tests/g-action-chain-ui.cjs',
        'test_blob': ('100644', 'ab4b783c0dad61da2259fbeca5db6a1da5890f0b'),
    },
    'tests/v4-imu-discovery-dom.py': {
        'before': ('100644', '273481ad2414b964fde657c086fb0dc4c0110d3e'),
        'after': ('100644', '17947430ed943a71949511a64483a6700b1584e2'),
        'test': 'tests/v4-imu-discovery-dom.py',
        'test_blob': ('100644', '17947430ed943a71949511a64483a6700b1584e2'),
    },
    'popup-workspaces.css': {
        'before': ('100644', 'bc091a6b4685196d5a2ed4236227d5a9ecda44bc'),
        'after': ('100644', '8d378abda8ecda8d45b30a24346b53b5fe4a6b49'),
        'test': 'tests/main-v4-four-panel-product-dom.py',
        'test_blob': ('100644', 'dc6896025cb3475802aa5469ae166b0181d54c31'),
    },
    'popup.html': {
        'before': ('100644', '3920a6670f60bf257cdecaf08d07d4abb8d14f30'),
        'after': ('100644', 'f94d0bd4c8493a797cf51b166d5a2e4efe4a5719'),
        'test': 'tests/main-v4-four-panel-product-dom.py',
        'test_blob': ('100644', 'dc6896025cb3475802aa5469ae166b0181d54c31'),
    },
    'diagnostic-bugchain.js': {
        'before': ('100644', 'a6c2c83f55efe4a9f4a39025cbcc9964affe9491'),
        'after': ('100644', 'e211568803f86be72227ad05a56e0ad02146a484'),
        'test': 'tests/main-v4-selected-image-preparer-dimensions.cjs',
        'test_blob': ('100644', '4070bcda92a14430d9378ccbdf16abf588ac4552'),
    },
    'adapters/upload-confirmation.js': {
        'before': ('100644', '890b7922ab6ac85be8124fde8e099b82a22710cc'),
        'after': ('100644', '33711a9713c6464b4702b4ea95b586fd13354084'),
        'test': 'tests/main-v4-learner-marker-archive.cjs',
        'test_blob': ('100644', 'edac0d82c6a551f972d3fd5c74efd8e3f89e304d'),
    },
    'tests/r15-s62-rule-feedback-gate.cjs': {
        'before': ('100644', '3bd7deaa0892bcc1345ece0b6b233aa35e883ac7'),
        'after': ('100644', 'e7f992b071d0c0efac2a51c77a593dbdb36e119e'),
        'test': 'tests/r15-s62-rule-feedback-gate.cjs',
        'test_blob': ('100644', 'e7f992b071d0c0efac2a51c77a593dbdb36e119e'),
    },
    'resource/adaptive.js': {
        'before': ('100644', 'bf84f2d6a36c4f7e959556414f6910c134157f5e'),
        'after': ('100644', '431b7e479229e5188af19cc03570b8134f259faa'),
        'test': 'tests/bml-workflow-trial.cjs',
        'test_blob': ('100644', 'b0d4846ddd686c8a637d1b744663b0ce836896b3'),
    },
    'tests/bml-workflow-v4-formal-dom.py': {
        'before': ('100644', 'be53dd84d2c51acd9635b7c64968bc2b56afa0d8'),
        'after': ('100644', 'a4673f8bc6abe7610df4484ec4efc05b00a7d41f'),
        'test': 'tests/bml-workflow-v4-formal-dom.py',
        'test_blob': ('100644', 'a4673f8bc6abe7610df4484ec4efc05b00a7d41f'),
    },
    'tests/bml-workflow-trial-dom.py': {
        'before': ('100644', 'f1a43854edc7a8c0144d0b9a3fa264a455d52381'),
        'after': ('100644', '767586bfa4068590df382f09af01d3b72f07f050'),
        'test': 'tests/bml-workflow-trial-dom.py',
        'test_blob': ('100644', '767586bfa4068590df382f09af01d3b72f07f050'),
    },
    'tests/bml-workflow-trial.cjs': {
        'before': ('100644', 'd0e28ba8d0daa5c2c61b3a1ea8a4654fcc18bc8f'),
        'after': ('100644', 'b0d4846ddd686c8a637d1b744663b0ce836896b3'),
        'test': 'tests/bml-workflow-trial.cjs',
        'test_blob': ('100644', 'b0d4846ddd686c8a637d1b744663b0ce836896b3'),
    },
    'tests/g-action-sequence-ui.cjs': {
        'before': ('100644', 'd487e2f96d17867dc7fcb2e1b826803e16568ce2'),
        'after': ('100644', '7640faa48cb4313fec68fe5165ec611e0753dae2'),
        'test': 'tests/g-action-sequence-ui.cjs',
        'test_blob': ('100644', '7640faa48cb4313fec68fe5165ec611e0753dae2'),
    },
    'resource/scoped-learning.js': {
        'before': ('100644', 'f3008a9c594fb4a9d0af9cfdefa154b61a633059'),
        'after': ('100644', '1dcfa00fa611ff62961a039a26529331216cbe02'),
        'test': 'tests/main-v4-product-scoped-pause.cjs',
        'test_blob': ('100644', '07ab605217cee55cdc305896c9776d34aba3f534'),
    },
    'resource/collector.js': {
        'before': ('100644', '20ff623d456e0230a82960163b65b1c6ba51dc38'),
        'after': ('100644', '96e2311b53a0f76910d6c5fd7f1fd73a572abc16'),
        'test': 'tests/main-v4-learner-toolbar-dom.py',
        'test_blob': ('100644', 'b451228eee942367cea95e05ad00c02911525457'),
    },
    'engines.js': {
        'before': ('100644', '56240d9f67c95fb7489d97397e20e543454e4e45'),
        'after': ('100644', '5b3ad082982bcb7047966d464f5befcaf2721d0f'),
        'test': 'tests/m148-learned-upload-rule-productization.cjs',
        'test_blob': ('100644', 'd8edb5cd8dde0f1b0afd997a69ed4acbeb85579c'),
    },
    'tests/m148-learned-upload-rule-productization.cjs': {
        'before': ('100644', 'c0c35b345365022e7b2dfe1e81474203735bfab0'),
        'after': ('100644', 'd8edb5cd8dde0f1b0afd997a69ed4acbeb85579c'),
        'test': 'tests/m148-learned-upload-rule-productization.cjs',
        'test_blob': ('100644', 'd8edb5cd8dde0f1b0afd997a69ed4acbeb85579c'),
    },
    'resource/learner.js': {
        'before': ('100644', 'd7ab9d45e5d5b8d07d9a2a55afcff8dab2746ba8'),
        'after': ('100644', 'f56b7e50efb25943ba707f27bd4bb3e37075f154'),
        'test': 'tests/main-v4-learner-navigation.cjs',
        'test_blob': ('100644', 'd26e46bd5c216dc0338b0337623f6a963a3c28a1'),
    },
    'resource/learner-attachments.js': {
        'before': None,
        'after': ('100644', 'c0d555632502db8ee53a59e932e2cd627e81103b'),
        'test': 'tests/learner-attachments-dom.py',
        'test_blob': ('100644', 'c0fae11d4f06dbaf7802c8d852d17fe9965dc7db'),
    },
    'tests/learner-attachments-dom.py': {
        'before': None,
        'after': ('100644', 'c0fae11d4f06dbaf7802c8d852d17fe9965dc7db'),
        'test': 'tests/learner-attachments-dom.py',
        'test_blob': ('100644', 'c0fae11d4f06dbaf7802c8d852d17fe9965dc7db'),
    },
    'resource/learner.html': {
        'before': ('100644', 'cdcc426ca283670086b8a390981323d8ed2d66d3'),
        'after': ('100644', '15b90ea48feb7b5f240a9c805dee9ebc498890c7'),
        'test': 'tests/main-v4-learner-navigation.cjs',
        'test_blob': ('100644', 'd26e46bd5c216dc0338b0337623f6a963a3c28a1'),
    },
    'tests/g-action-chain-dom.py': {
        'before': ('100644', '11e146d046d08e22330c79752c815e78342446b5'),
        'after': ('100644', '3a5bef714955f766b8411c80368577a0e16d59de'),
        'test': 'tests/g-action-chain-dom.py',
        'test_blob': ('100644', '3a5bef714955f766b8411c80368577a0e16d59de'),
    },
    'tests/v4-builtin-management-dom.py': {
        'before': ('100644', '1a5ec83d819fc5fac11ec5c6615d1027417f34cb'),
        'after': ('100644', 'bda6a81f2c35a05a5fda3da7c61db5047b4ae41f'),
        'test': 'tests/v4-builtin-management-dom.py',
        'test_blob': ('100644', 'bda6a81f2c35a05a5fda3da7c61db5047b4ae41f'),
    },
    'group-settings-transfer.js': {
        'before': ('100644', '15bb65aea7c443259fecf671c208177012148627'),
        'after': ('100644', '515f8a843a6479a38748a833a527fe179a0cf17e'),
        'test': 'tests/main-v4-group-registry-product-dom.py',
        'test_blob': ('100644', '174fcbfad84eae3e9d06b9dde2f0fb78a13c7e24'),
    },
    'tests/v3-alpha7-9.cjs': {
        'before': ('100644', 'a83d6f244f202f0a9c6404cd332337c22ea062bf'),
        'after': ('100644', '17bc8f381997e88c2ed8e1d55c70f26928a77e48'),
        'test': 'tests/v3-alpha7-9.cjs',
        'test_blob': ('100644', '17bc8f381997e88c2ed8e1d55c70f26928a77e48'),
    },
    'tests/v3-beta1-3.cjs': {
        'before': ('100644', '913f72571d2b0a3af6c645f35bf6ee6f4e803717'),
        'after': ('100644', 'fc26fb4e63a5460c53f2335ede7e6e1df9be13d4'),
        'test': 'tests/v3-beta1-3.cjs',
        'test_blob': ('100644', 'fc26fb4e63a5460c53f2335ede7e6e1df9be13d4'),
    },
    'gallery-grid-reconcile.js': {
        'before': ('100644', '8ed94008718489b03c8d78311602c28b63a0f276'),
        'after': ('100644', '70ead5d48a22be28cd26cca0b5b735e907a37eaa'),
        'test': 'tests/main-v4-collection-gallery-joint.cjs',
        'test_blob': ('100644', 'e7e80db240d19d51b1f075cce732951422f34638'),
    },
    'tests/r15-s57-s63-learned-upload-dom.py': {
        'before': ('100644', '05284d32090c9531de0a523148ed80e96e6460d8'),
        'after': ('100644', '4e364fae3ca6c86892aa746e091794788511a141'),
        'test': 'tests/ad-original-python-dom.py',
        'test_blob': ('100644', 'cc54f0320cf63cbeb3e3894f89b0962b14adba63'),
    },
    'tests/r15-s57-s63-unified.cjs': {
        'before': ('100644', 'cae5d00e36e1b431bc5fd1107d291fef8f453263'),
        'after': ('100644', '44b0ce249006d929bf90dbb54bcb111e0f419443'),
        'test': 'tests/r15-s57-s63-unified.cjs',
        'test_blob': ('100644', '44b0ce249006d929bf90dbb54bcb111e0f419443'),
    },
    'popup.js': {
        'before': ('100644', '0cd1dbac87e930c80a362151754d066c656b211f'),
        'after': ('100644', 'fe65fc4eef5d729a30726b561a9da62b9a741a12'),
        'test': 'tests/104-engine-catalog-parity.cjs',
        'test_blob': ('100644', '8093bf98e40912e783715b23f714635a47ebf7bf'),
    },
    'options.html': {
        'before': ('100644', '48ddd6f9c78bad0debeccdbfc369bdc87ae6bf76'),
        'after': ('100644', '71fc74eb6301302022b129a7a43d57d15e6dab0a'),
        'test': 'tests/main-v4-group-registry-product-dom.py',
        'test_blob': ('100644', '174fcbfad84eae3e9d06b9dde2f0fb78a13c7e24'),
    },
    'options.js': {
        'before': ('100644', '266760e3bd48fbfaf1fa479abfbfd246396ef66d'),
        'after': ('100644', 'fbdbe158807ac6f024c717b1202629eea8da7484'),
        'test': 'tests/main-v4-group-registry-product-dom.py',
        'test_blob': ('100644', '174fcbfad84eae3e9d06b9dde2f0fb78a13c7e24'),
    },
    'group-management.html': {
        'before': ('100644', '91654245290a01d6011090b6ac64b5607a617b97'),
        'after': ('100644', 'f36ed9c0defbc5c5dceec9e73fc8dd7dac791b43'),
        'test': 'tests/main-v4-group-registry-product-dom.py',
        'test_blob': ('100644', '174fcbfad84eae3e9d06b9dde2f0fb78a13c7e24'),
    },
    'manifest.json': {
        'before': ('100644', '843a1f1fd2f76e08ac2c0e64eb6ce3d27d3589b0'),
        'after': ('100644', '1eed19b83d34da146b9c7b4feb2bc73ed7f5419c'),
        'test': 'tests/main-v4-final-entry-rebind.cjs',
        'test_blob': ('100644', 'e512fa3371dbaadc49d6e799cac4e2c62c88b215'),
    },
    'search-result-readiness.js': {
        'before': ('100644', '1bb0e741c79c5edda18323060c9e987e19c6f719'),
        'after': ('100644', 'b1f3ce6ee96bb911bd2ed0461660aa248814e62b'),
        'test': 'tests/main-v4-final-entry-rebind.cjs',
        'test_blob': ('100644', 'e512fa3371dbaadc49d6e799cac4e2c62c88b215'),
    },
    'tests/v4-n01-n06.cjs': {
        'before': ('100644', '9efa98d3c07bb99cb91bdf1327faa1ce258f66b3'),
        'after': ('100644', '363c5a746c2a403e1677c8c3b6a8889358d8c635'),
        'test': 'tests/v4-n01-n06.cjs',
        'test_blob': ('100644', '363c5a746c2a403e1677c8c3b6a8889358d8c635'),
    },
    'tests/v4-version-identity.py': {
        'before': ('100644', '1831f12cb8b750875e628c1d2d0b86ca8b501db8'),
        'after': ('100644', 'd2e3950727a53778047d3dcb489605b2e509bb11'),
        'test': 'tests/v4-version-identity.py',
        'test_blob': ('100644', 'd2e3950727a53778047d3dcb489605b2e509bb11'),
    },
    'tools/host_acceptance_ledger.py': {
        'before': ('100644', 'ae336956ffdd07e5d781a1ae26577cfd7160c884'),
        'after': ('100644', '0c6404867fdaf9965d569175f0ae541857e89a5a'),
        'test': 'tests/m149-host-acceptance-ledger-validator.py',
        'test_blob': ('100644', 'cdc1e2a430bc7af0e8a1b7f9562750c377326936'),
    },
    'tests/m149-host-acceptance-ledger-validator.py': {
        'before': ('100644', 'b1e085567b4e0c1572232f53acad296d7cb4e8a8'),
        'after': ('100644', 'cdc1e2a430bc7af0e8a1b7f9562750c377326936'),
        'test': 'tests/m149-host-acceptance-ledger-validator.py',
        'test_blob': ('100644', 'cdc1e2a430bc7af0e8a1b7f9562750c377326936'),
    },
    'gallery.css': {
        'before': ('100644', '2209ebc47d13707142dc6711de901517bd6563e1'),
        'after': ('100644', '107594e37a4fc2fc84f7881b1358a78b16365d7b'),
        'test': 'tests/main-v4-product-hd-context-dom.py',
        'test_blob': ('100644', '87972b6720c3dd939b4de3cbf3b2e0f2090d44bc'),
    },
    'gallery.html': {
        'before': ('100644', '18a53209e642dc51c5969b5c7725f5920c826e69'),
        'after': ('100644', '35251edaac31f448b8e64e92bff69646f34ca8e9'),
        'test': 'tests/main-v4-engine-gestures.cjs',
        'test_blob': ('100644', 'a57daf648e34a8675c221b8d7c05ac49f7c44974'),
    },
    'resource/catalog.js': {
        'before': ('100644', 'c0a05dbf75310ffcb87062c2729e713e90649ff2'),
        'after': ('100644', '98cd3fd415d20be27a45247623063a6c3e34ce0c'),
        'test': 'tests/main-v4-bookmark-query-contract.cjs',
        'test_blob': ('100644', 'dcbe8b379f77b4fb401c32932208f726642862e6'),
    },
    'resource/hub.js': {
        'before': ('100644', 'd8ae80b092035bbdf2cd367c526b756da2839170'),
        'after': ('100644', 'ef5999ff50cc9fc7f54a53f85a5f4d2deb77a196'),
        'test': 'tests/main-v4-bookmark-dispatch-current-joint.cjs',
        'test_blob': ('100644', '721d0e3598f0dcf6ef878f58fd324efc4fa989e0'),
    },
    'tests/main-v4-bookmark-gallery-bridge-dom.py': {
        'before': None,
        'after': ('100644', 'd026e55222fb61b82b5d1426dde2f845e48e7caa'),
        'test': 'tests/main-v4-bookmark-gallery-bridge-dom.py',
        'test_blob': ('100644', 'd026e55222fb61b82b5d1426dde2f845e48e7caa'),
    },
    'tests/v4-workspace-integration.cjs': {
        'before': ('100644', '23e2a01bb8e62de052a138be91174c5fb903cd10'),
        'after': ('100644', '095358738c30df523aca9ff474741ad55b15e80f'),
        'test': 'tests/v4-workspace-integration.cjs',
        'test_blob': ('100644', '095358738c30df523aca9ff474741ad55b15e80f'),
    },
    'tests/bookmark-browser-hub-dom.py': {
        'before': ('100644', 'ef99635cad0ab92745415ae1f7973d256cd109eb'),
        'after': ('100644', 'c4bd7130b9d98b0a2f454d17401a8b5f6ecfce0d'),
        'test': 'tests/bookmark-browser-hub-dom.py',
        'test_blob': ('100644', 'c4bd7130b9d98b0a2f454d17401a8b5f6ecfce0d'),
    },
    'resource/hub.html': {
        'before': ('100644', 'b52fcec9f2751cfb0037c5135fd96da25bd9b421'),
        'after': ('100644', '733df9e92abab0567f93f8b262bb28d951665282'),
        'test': 'tests/bookmark-browser-hub-dom.py',
        'test_blob': ('100644', 'c4bd7130b9d98b0a2f454d17401a8b5f6ecfce0d'),
    },
    'adapters/visual-entry.js': {
        'before': ('100644', '7903f9751ecd65fca17b285848c22738d415b490'),
        'after': ('100644', '94e2c17b572ea6ea06181cb2985afe76f0c60a67'),
        'test': 'tests/main-v4-yandex-entry-ambiguity-dom.py',
        'test_blob': ('100644', 'd09037f93d394da0e444084245280365b6254537'),
    },
    'visual-v4/manual-handoff.js': {
        'before': ('100644', 'cb986d911161a347663ade8e8b4677f0171382af'),
        'after': ('100644', '37f2b994601385a2a1e707e61e1968ea81961651'),
        'test': 'tests/main-v4-shared-upload-receipt.cjs',
        'test_blob': ('100644', 'a52910a8732e9423dc5b3150a297f1ba710a707a'),
    },
    'adapters/upload-result-session.js': {
        'before': ('100644', '5b1ea94a66b1387e7c753e1195a9044adae78f7e'),
        'after': ('100644', '635a20d77f2c54a6e43a48fa32ebf68fceddf1b2'),
        'test': 'tests/main-v4-upload-collection-lifecycle.cjs',
        'test_blob': ('100644', '248a5a25ad9c87a4d869a81e220bf8d1be28dc82'),
    },
    'tests/wf-learned-upload-gallery.cjs': {
        'before': ('100644', '9b87feac30bc97aeb467d9e533c0d14e74593274'),
        'after': ('100644', '81d24255714baffba0724600f84fa39d099fc226'),
        'test': 'tests/wf-learned-upload-gallery.cjs',
        'test_blob': ('100644', '81d24255714baffba0724600f84fa39d099fc226'),
    },
    'background.js': {
        'before': ('100644', 'fdf90dec1aa02e2dce398a020fa34da8ce60963f'),
        'after': ('100644', 'e23aed4ba889425c5a52df9d685efec70d0d4d90'),
        'test': 'tests/wf-learned-upload-gallery.cjs',
        'test_blob': ('100644', '81d24255714baffba0724600f84fa39d099fc226'),
    },
    'gallery.js': {
        'before': ('100644', 'cb7ac386f06c784f64c24c606bf5c7eeb70e4a21'),
        'after': ('100644', 'd4f80fbed565e35e19ab631dcf7d8315bbf795a4'),
        'test': 'tests/gallery-patch6-behavior.cjs',
        'test_blob': ('100644', 'ae515d5edfd6437cd3f1f2663a6f2c8465dcc4a8'),
    },
    'resource/bookmark-dispatch.js': {
        'before': ('100644', '8aec9f9d138b165f7818709deb57425ca889d919'),
        'after': ('100644', 'e6a850c13b7d57d50bfbb2fdc98a65f4948fc908'),
        'test': 'tests/main-v4-bookmark-plan-integrity.cjs',
        'test_blob': ('100644', 'b0a6a174f8104d8b21a37c18fc2ae453b8e2d308'),
    },
    'visual-v4/manual-result-learner-bridge.js': {
        'before': ('100644', '504fa05bbf40a7dd0799888f4bff0e37d657e9dc'),
        'after': ('100644', '6454661b5addc6f32eafbec4f17a27b8cb4ee925'),
        'test': 'tests/main-v4-manual-grant-integrity.cjs',
        'test_blob': ('100644', 'ef1c5e0217a1de659678840ac8d362fab63b4ae3'),
    },
    'gallery-quality.js': {
        'before': ('100644', '4ff57c808059724e4e4c5c0a3f2bb752ccfd4735'),
        'after': ('100644', '23d5ab42507713b1707eb00fb1a556c672111bba'),
        'test': 'tests/main-v4-m151-identity-compat.cjs',
        'test_blob': ('100644', 'ee7db5a72b9965982f597670413b0d4d7fd259fe'),
    },
    'resource/identity-migration.js': {
        'before': None,
        'after': ('100644', '88aaadfcefa0a1a60b505a05137f3b0df180e4b7'),
        'test': 'tests/main-v4-migration-lock-rollback.cjs',
        'test_blob': ('100644', 'b7222b5b717ccaa6f0b056fcd8893b268871a010'),
    },
    'resource/photo-evidence-reconcile.js': {
        'before': None,
        'after': ('100644', '91cf6b80c74c201427d5fcf5c5dfa271a320d728'),
        'test': 'tests/main-v4-m151-identity-compat.cjs',
        'test_blob': ('100644', 'ee7db5a72b9965982f597670413b0d4d7fd259fe'),
    },
    'resource/learner.css': {
        'before': ('100644', 'ee7af83849a5afd4027a9d4eb07971df1492149e'),
        'after': ('100644', 'e3ed0f10eebdff7fe5854d299d8a9e32ee040f29'),
        'test': 'tests/main-v4-learner-stage-layout-dom.py',
        'test_blob': ('100644', '69d3c6df9fc02510b3f9f6155fba4467f7b8c4d2'),
    },
    'resource/workspace-mode.js': {
        'before': None,
        'after': ('100644', '0053cf39080a13152fd69417dc3750cbecf932ab'),
        'test': 'tests/bookmark-browser-hub-dom.py',
        'test_blob': ('100644', 'c4bd7130b9d98b0a2f454d17401a8b5f6ecfce0d'),
    },
    'resource/hub.css': {
        'before': ('100644', '256b603a60cfea0721664abdb91429b95e4d38c9'),
        'after': ('100644', '48c97dffc286f31080b19cde85d4d86874badad8'),
        'test': 'tests/bookmark-browser-hub-dom.py',
        'test_blob': ('100644', 'c4bd7130b9d98b0a2f454d17401a8b5f6ecfce0d'),
    },
    'tests/main-v4-learner-toolbar-dom.py': {
        'before': None,
        'after': ('100644', 'b451228eee942367cea95e05ad00c02911525457'),
        'test': 'tests/main-v4-learner-toolbar-dom.py',
        'test_blob': ('100644', 'b451228eee942367cea95e05ad00c02911525457'),
    },
    'tests/m148-yandex-tr-recovery-gallery-contract.cjs': {
        'before': ('100644', '9241e28972230ed48426e1e9d948ea09272f74ec'),
        'after': ('100644', '82f1f0589ee53fe1cfc9f4a6551e58694c571424'),
        'test': 'tests/m148-yandex-tr-recovery-gallery-contract.cjs',
        'test_blob': ('100644', '82f1f0589ee53fe1cfc9f4a6551e58694c571424'),
    },
    'tests/104-engine-catalog-parity.cjs': {
        'before': ('100644', '90fe57056fb364b4c64aad214ac13eb72a714645'),
        'after': ('100644', '8093bf98e40912e783715b23f714635a47ebf7bf'),
        'test': 'tests/104-engine-catalog-parity.cjs',
        'test_blob': ('100644', '8093bf98e40912e783715b23f714635a47ebf7bf'),
    },
    'resource/hub.js': {
        'before': ('100644', 'd8ae80b092035bbdf2cd367c526b756da2839170'),
        'after': ('100644', 'ef5999ff50cc9fc7f54a53f85a5f4d2deb77a196'),
        'test': 'tests/main-v4-learner-toolbar-dom.py',
        'test_blob': ('100644', 'b451228eee942367cea95e05ad00c02911525457'),
    },
    'adapters/read-recovery.js': {
        'before': ('100644', 'bf961a73d0b464347032187ebbb2dfbfa0e1eb36'),
        'after': ('100644', 'd52c96c9fe328f3e643416392233f5f614b5327d'),
        'test': 'tests/main-v4-bing-google-context-recovery.cjs',
        'test_blob': ('100644', 'a726fc479348df059c2722ce86d2085ce297714b'),
    },
    'selected-image-preparer.js': {
        'before': ('100644', '865c1bd51b58a4fbaaf08e02863b6436b851ed0c'),
        'after': ('100644', '5279f7985ae2023a01203f41731b498dcede9ab6'),
        'test': 'tests/main-v4-selected-image-preparer-dimensions.cjs',
        'test_blob': ('100644', '4070bcda92a14430d9378ccbdf16abf588ac4552'),
    },
    'tests/v3-alpha4-6.cjs': {
        'before': ('100644', 'b9f1ae783976dd38892903b5787606b056946089'),
        'after': ('100644', '5c7d0fcc70b30332656162aaea7c7d390288fbed'),
        'test': 'tests/v3-alpha4-6.cjs',
        'test_blob': ('100644', '5c7d0fcc70b30332656162aaea7c7d390288fbed'),
    },
    'tests/ad-image-input-gallery-sync.cjs': {
        'before': ('100644', 'e6188260decc5fd754172be0f7c7a11c88a13e91'),
        'after': ('100644', '84f2084e9cb1715ed85fe41567b1f2fd80d00589'),
        'test': 'tests/main-v4-selected-image-preparer-dimensions.cjs',
        'test_blob': ('100644', '4070bcda92a14430d9378ccbdf16abf588ac4552'),
    },
    'tests/m-recovery-and-image-observation.cjs': {
        'before': ('100644', 'bef1e8c0cf335d9cbab212c96cc844b316be8a8d'),
        'after': ('100644', '88b88d26a11f8dae496513945604f26ac24acea5'),
        'test': 'tests/main-v4-bing-google-context-recovery.cjs',
        'test_blob': ('100644', 'a726fc479348df059c2722ce86d2085ce297714b'),
    },
    '.github/workflows/main-v4-initial-admission.yml': {
        'before': None,
        'after': ('100644', '30a2d822204932657ea3a41b5406ccd75c28cf2f'),
        'test': 'tests/bookmark-browser-hub-dom.py',
        'test_blob': ('100644', 'c4bd7130b9d98b0a2f454d17401a8b5f6ecfce0d'),
    },

}
PINS = {'archive/v4.0.0.28-ad-run556': SOURCE,
        'archive/main-pre-v4-convergence-20261204': OLD,
        'archive/all-recorded-heads-20261204': '4ecdd09ecea8a3846f52a4fe2a79f368accf2bf4'}

def git(*args):
    return subprocess.check_output(['git', *args], stderr=subprocess.PIPE)

def tree(ref):
    result = {}
    for item in git('ls-tree', '-r', '-z', ref).split(b'\0'):
        if item:
            meta, path = item.split(b'\t', 1)
            mode, kind, sha = meta.decode('ascii').split(' ')
            if kind != 'blob':
                raise ValueError('unsupported non-blob: ' + repr(path))
            result[path.decode('utf-8')] = (mode, sha)
    return result

def difference(expected, actual):
    return sorted(p for p, ident in expected.items() if actual.get(p) != ident)

def authorized_expected(source, candidate, authorized):
    expected = dict(source)
    for path, delta in authorized.items():
        if source.get(path) != delta['before'] or candidate.get(delta['test']) != delta['test_blob']:
            raise ValueError('authorized change baseline or regression identity mismatch: '+path)
        expected[path] = delta['after']
        expected[delta['test']] = delta['test_blob']
    return expected

def verify_retirement(retired, old, source, candidate, archive):
    for p, identity in retired.items():
        if not (p.startswith('docs/') and p.endswith('.md') or p == 'upload-adapter.js'):
            raise ValueError('unapproved retirement type: '+p)
        if (source.get(p) or old.get(p)) != identity or archive.get(p) != identity or p in candidate:
            raise ValueError('retirement identity mismatch: '+p)
    return set(retired)

def verify_ledger(rows, old, source, candidate, retired=()):
    if len(rows) != len({r['path'] for r in rows}) or {r['path'] for r in rows} != set(old) | set(source):
        raise ValueError('ledger coverage mismatch')
    for row in rows:
        p = row['path']
        for label, snapshot in [('old', old), ('source', source)]:
            entry = row[label]
            identity = (entry['mode'], entry['sha']) if entry else None
            if identity != snapshot.get(p):
                raise ValueError('ledger identity mismatch: ' + p)
        if p in source and row['proposed_destination'] != p:
            raise ValueError('unexpected V4 destination: ' + p)
        if p not in source:
            dest = row['proposed_destination']
            if dest and candidate.get(dest) != old[p] and dest not in retired:
                raise ValueError('missing legacy document: ' + p)
            if not dest and row['disposition'] != 'ARCHIVE_ONLY_PENDING_SEMANTIC_REVIEW':
                raise ValueError('unapproved legacy retirement: ' + p)

def check(ref):
    head = git('rev-parse', ref + '^{commit}').decode().strip()
    for commit, expected in [(SOURCE, SOURCE_TREE), (OLD, OLD_TREE)]:
        if git('rev-parse', commit + '^{tree}').decode().strip() != expected:
            raise ValueError('baseline tree mismatch: ' + commit)
        git('merge-base', '--is-ancestor', commit, head)
    for refname, sha in PINS.items():
        actual = git('rev-parse', 'refs/remotes/origin/' + refname).decode().strip()
        if actual != sha:
            raise ValueError('archive pin moved: ' + refname)
    old, source, candidate = tree(OLD), tree(SOURCE), tree(head)
    for name, sha in [["tests/main-v4-product-marker-integrity-dom.py","4a7d0a1f9eff47570ad8e2017afaea682822f64e"],["tests/main-v4-product-marker-reconcile.cjs","5b5e2afa16225db0a50ef25d02a455d2e2f2dbf1"],["tests/main-v4-learner-toolbar-controller.cjs","c6a6f390a7e99fd2d6fc72f7e7d08f6f42fd2440"],["tests/main-v4-product-publisher-batches.cjs","68e9da196b2cf32c769ec23f4a13d57b344986e1"],["tests/main-v4-final-legacy-migration.cjs","63cbce378c8c3313b94498bcf74e134aa381ca6e"],["tests/main-v4-product-visual-batches.cjs","573104eb837639a46b09ae3c9ad550891cfd2ffe"],["tests/main-v4-product-recording-pause.cjs","b6116b7acb3dc59c91f66d00b59811709eb50f3b"],["tests/main-v4-product-recording-controls.cjs","c1e35708347e25c8bd1a991bb2deba33a5547da5"],["tests/main-v4-product-keyword-context.cjs","77e21c01e2f92e0c60d6eb38610e2f21877feb14"],["tests/main-v4-product-recording-pause-dom.py","fd34c47077f5334597192bb781681b59b5c25171"],["tests/main-v4-product-hd-context-dom.py","87972b6720c3dd939b4de3cbf3b2e0f2090d44bc"],["tests/main-v4-m151-identity-compat.cjs","ee7db5a72b9965982f597670413b0d4d7fd259fe"]]:
        if candidate.get(name) != ('100644', sha):
            raise ValueError('recording and gallery regression identity mismatch: '+name)
    for name, sha in [('tests/main-v4-product-marker-reconcile.cjs', '5b5e2afa16225db0a50ef25d02a455d2e2f2dbf1'), ('tests/main-v4-product-publisher-batches.cjs', '68e9da196b2cf32c769ec23f4a13d57b344986e1'), ('tests/main-v4-product-marker-integrity-dom.py', '4a7d0a1f9eff47570ad8e2017afaea682822f64e'), ('tests/main-v4-learner-toolbar-controller.cjs', 'c6a6f390a7e99fd2d6fc72f7e7d08f6f42fd2440'), ('tests/main-v4-learner-toolbar-dom.py', 'b451228eee942367cea95e05ad00c02911525457'), ('tests/main-v4-learner-marker-archive.cjs', 'edac0d82c6a551f972d3fd5c74efd8e3f89e304d'), ('tests/main-v4-fluxdown-handoff-fence.cjs', '79a436af263a3217930eee00fa153e259e9aa893')]:
        if candidate.get(name) != ('100644', sha):
            raise ValueError('marker and publisher regression identity mismatch: '+name)
    for name, sha in [('tests/main-v4-learner-toolbar-controller.cjs', 'c6a6f390a7e99fd2d6fc72f7e7d08f6f42fd2440'), ('tests/main-v4-learner-toolbar-dom.py', 'b451228eee942367cea95e05ad00c02911525457'), ('tests/main-v4-learner-marker-archive.cjs', 'edac0d82c6a551f972d3fd5c74efd8e3f89e304d'), ('tests/main-v4-four-panel-product-dom.py', 'dc6896025cb3475802aa5469ae166b0181d54c31'), ('tests/main-v4-popup-clipboard-button.cjs', 'c27ae21dde798228490bfcd4bff101778c07f968'), ('tests/main-v4-bookmark-gallery-bridge-dom.py', 'd026e55222fb61b82b5d1426dde2f845e48e7caa')]:
        if candidate.get(name) != ('100644', sha):
            raise ValueError('workspace regression identity mismatch: '+name)
    if candidate.get('tests/main-v4-product-pixel-retention.cjs') != ('100644', '2a98fc9ae718ad3921578174f8e4a4aa0207e052'):
        raise ValueError('pixel retention regression identity mismatch')
    for name, sha in [('tests/main-v4-product-evidence-refresh.cjs', '962e5f4eee3203d212d1ce722aa75e68716eeab1'), ('tests/main-v4-product-upload-ready.cjs', '28d717e740479d515368254477fe97dd845ac8c9')]:
        if candidate.get(name) != ('100644', sha):
            raise ValueError('product regression identity mismatch: '+name)
    for name, sha in [('tests/main-v4-final-entry-rebind.cjs', 'e512fa3371dbaadc49d6e799cac4e2c62c88b215'), ('tests/main-v4-review-bookmark-reopen.cjs', '2476b844622229f7f62e4d080047e204acdd56a9')]:
        if candidate.get(name) != ('100644', sha):
            raise ValueError('review regression identity mismatch: '+name)
    for name, sha in [('tests/main-v4-final-bookmark-retry.cjs', '3671a4c250aae013e22dbc0374be0e517946b972'), ('tests/main-v4-final-legacy-migration.cjs', '63cbce378c8c3313b94498bcf74e134aa381ca6e')]:
        if candidate.get(name) != ('100644', sha):
            raise ValueError('final regression identity mismatch: '+name)
    if candidate.get('tests/main-v4-pinterest-continuation-performance.cjs') != ('100644', 'b8ac3be0755e76da6925dcecd5d523872b9ab0b4'):
        raise ValueError('Pinterest entry regression identity mismatch')
    if len(old) != 281 or len(source) != 756:
        raise ValueError('baseline count mismatch')
    for name, sha in [('tests/main-v4-product-download-context.cjs','4d85426c99f4dfa3f4dbd91e7be1760d31a07af5'),('tools/main_branch_audit.py','86c403ac554a4319758617f6ad71c8d46bb01e5e')]:
        if candidate.get(name) != ('100644', sha):
            raise ValueError('batch 1 regression or audit identity mismatch: '+name)
    if candidate.get('tests/main-v4-bookmark-result-fence.cjs') != ('100644', '762907433afd12b6ab6790a7a45137b91fa12956'):
        raise ValueError('prior bookmark result fence regression identity mismatch')
    if candidate.get('tests/main-v4-manual-grant-clock-fence.cjs') != ('100644', 'e7ab034494ac44062e8a5cfda098183707009390'):
        raise ValueError('prior manual grant clock regression identity mismatch')
    if candidate.get('tests/main-v4-learned-rule-dispatch.cjs') != ('100644', '69f94f57ced931a55ce0cc4615e5d1c2b2605523'):
        raise ValueError('prior regression identity mismatch: tests/main-v4-learned-rule-dispatch.cjs')
    if candidate.get('tests/main-v4-bookmark-gallery-bridge.cjs') != ('100644', '4e3150cfe0f2560591d0a8668bba88dbc738f704'):
        raise ValueError('prior regression identity mismatch: tests/main-v4-bookmark-gallery-bridge.cjs')
    if candidate.get('tests/main-v4-provider-serialized-pixel-fence.cjs') != ('100644', 'a48740c263b0bc0a48f13ab8d27c8e88abab6441'):
        raise ValueError('prior regression identity mismatch: tests/main-v4-provider-serialized-pixel-fence.cjs')
    if candidate.get('tests/main-v4-product-selected-search-context.cjs') != ('100644', 'c5a1369bc8554b7a0dcf7451c2606d00ebae329b'):
        raise ValueError('prior regression identity mismatch: tests/main-v4-product-selected-search-context.cjs')
    for name, sha in [('tests/main-v4-gallery-keyword-learner-joint.cjs', 'e704d676826e02cbb8aee3f54f90200b59e92ecc'), ('tests/ad-original-collector-runtime.cjs', '0f27fe5913af7d93638bf2a5b02eb5cc87493bd0')]:
        if candidate.get(name) != ('100644', sha):
            raise ValueError('batch 1 consolidated regression identity mismatch: '+name)
    for name, sha in [["tests/main-v4-gallery-14-action-joint.cjs","63c70a81a4a835befccbe10e0a88cac096fdaaea"],["tests/main-v4-product-visual-batches.cjs","573104eb837639a46b09ae3c9ad550891cfd2ffe"],["docs/legacy/branch-assets-b01/53b06403505c685c73bf0037e5f4b0300c632da9/docs/M148E-KEYWORD-RESULT-PROBE-ROUND2.md","53b06403505c685c73bf0037e5f4b0300c632da9"],["docs/legacy/branch-assets-b01/a5bb18db8a1705cc3196931379541eefd67691f7/docs/M154-KEYWORD-ROUTE-PROBE.md","a5bb18db8a1705cc3196931379541eefd67691f7"],["docs/legacy/branch-assets-b01/23d080c2d2e92c68c10057be6f740ed4c5ee55ec/docs/M155-GENERIC-KEYWORD-PROBE.md","23d080c2d2e92c68c10057be6f740ed4c5ee55ec"],["docs/legacy/branch-assets-b01/4fcbfb5c7a12400428822d5ce1a58f9f8db0018d/docs/M156-ZNZMO-ROUTE-PROBE.md","4fcbfb5c7a12400428822d5ce1a58f9f8db0018d"],["docs/PR48-CONSOLIDATED-REVIEW-2026-12-03.md","75b19c85faa6058e730c8b1a95bf97de46534056"]]:
        if candidate.get(name) != ('100644', sha):
            raise ValueError('historical evidence or previous regression identity mismatch: '+name)
    if candidate.get('tests/main-v4-gallery-generation-joint.cjs') != ('100644', 'fccdcc697a6dea07391ff166740a2e8f6cee3b1c'):
        raise ValueError('prior generation regression identity mismatch')
    for name, sha in [["tests/main-v4-four-panel-product-dom.py","dc6896025cb3475802aa5469ae166b0181d54c31"],["tests/main-v4-engine-open-publisher-joint.cjs","80898ead3cf9a6e8c1cb9ab90ff3670c1e29364e"]]:
        if candidate.get(name) != ('100644', sha):
            raise ValueError('previous product regression identity mismatch: '+name)
    if candidate.get('tests/main-v4-input-batch-joint.cjs') != ('100644', '2af8a66fa80902ed09b5a49fe4dead4d7892d2e1'):
        raise ValueError('prior input batch regression identity mismatch')
    if candidate.get('tests/main-v4-batch-history-inheritance.cjs') != ('100644', 'ff28e7b8d6bc048577ce5f6975a4d911f0d8b8c5'):
        raise ValueError('batch history inheritance regression identity mismatch')
    if candidate.get('tests/main-v4-legacy-p-pagination.cjs') != ('100644', 'd23cf0a33f353942ec62040c2537e13012b4f392'):
        raise ValueError('legacy p pagination regression identity mismatch')
    if candidate.get('tests/main-v4-recording-source-history.cjs') != ('100644', 'edf6a5cfe31984b345332acf569c55378b366d9d'):
        raise ValueError('recording source history regression identity mismatch')
    if candidate.get('tests/main-v4-image-recording-history-joint.cjs') != ('100644', 'c806090f167463c83816d682e528b1e704bca1e4'):
        raise ValueError('image recording history joint regression identity mismatch')
    if candidate.get('tests/main-v4-selection-render-boundary.cjs') != ('100644', 'd6fa01d3c9d00f0e1dae5dc22d2a1c7807dde5ad'):
        raise ValueError('selection render boundary regression identity mismatch')
    if candidate.get('tests/main-v4-live-publish-generation.cjs') != ('100644', 'd6b6fbdcaafb6df0d39815678e0265122928b5d2'):
        raise ValueError('live publication generation regression identity mismatch')
    if candidate.get('tests/main-v4-learner-archive-selection-revision.cjs') != ('100644', '0c6c4999e1103d1668bf27bf954b25b13707e19b'):
        raise ValueError('learner archive selection regression identity mismatch')
    if candidate.get('tests/main-v4-search-history-delete-readback.cjs') != ('100644', 'ae106f569300fca569f9278b750c1ab61f00a953'):
        raise ValueError('search history deletion readback regression identity mismatch')
    if candidate.get('tests/main-v4-gallery-close-reopen.cjs') != ('100644', '93a886c24295f27a35cf3c92b3442bb57beac872'):
        raise ValueError('gallery close reopen regression identity mismatch')
    if candidate.get('tests/main-v4-live-failure-generation.cjs') != ('100644', 'ae5ddf6e643bd68fa53789213b999f89c4799148'):
        raise ValueError('live failure generation regression identity mismatch')
    if candidate.get('tests/main-v4-retry-final-write-fence.cjs') != ('100644', '9023059f0a4dac4724912eb5a81da7d3f2ea8cde'):
        raise ValueError('retry final write regression identity mismatch')
    if candidate.get('tests/main-v4-gallery-writer-generation-alias.cjs') != ('100644', 'dd000adb3cefdaa5410f8f72433030bff4de6e6d'):
        raise ValueError('gallery writer generation alias regression identity mismatch')
    if candidate.get('tests/main-v4-download-picker-attempt-fence.cjs') != ('100644', '3395107c3ef4710ca1967b2187093ed6fb5a8675'):
        raise ValueError('download picker attempt regression identity mismatch')
    if candidate.get('tests/main-v4-hidden-selection-scope.cjs') != ('100644', '7136fd5fde81d5a03950bfa3161c59f4596d2b78'):
        raise ValueError('hidden selection scope regression identity mismatch')
    for name, sha in [('tests/main-v4-retry-original-group.cjs', 'd3baec245722ec55fcefadf361e2511f7fa0b322'), ('tests/main-v4-learner-navigation.cjs', 'd26e46bd5c216dc0338b0337623f6a963a3c28a1')]:
        if candidate.get(name) != ('100644', sha):
            raise ValueError('retry or learner navigation regression identity mismatch: '+name)
    if candidate.get('tests/main-v4-selected-filter-mode.cjs') != ('100644', '6036e52ffefc8e1347d1cb45e27a4b8aedd3f5c1'):
        raise ValueError('selected filter mode regression identity mismatch')
    if candidate.get('tests/main-v4-recording-control-guidance.cjs') != ('100644', '19f61d3277d4b1a231d13648211bd6cc7d9c8e16'):
        raise ValueError('recording control guidance regression identity mismatch')
    if candidate.get('tests/main-v4-runtime-cleanup-boundary.cjs') != ('100644', '0a3bb0edacc972b32e99043b96ca4d00675e1efe'):
        raise ValueError('runtime cleanup regression identity mismatch')
    if candidate.get('tests/main-v4-shared-upload-receipt.cjs') != ('100644', 'a52910a8732e9423dc5b3150a297f1ba710a707a'):
        raise ValueError('historical CDP replay regression identity mismatch')
    if candidate.get('docs/source-audit/V4-HISTORICAL-PROBE-INHERITANCE-2026-12-04.json') != ('100644', '99f75d647378dc5fd52b1b2a410e1117100e6e35'):
        raise ValueError('historical probe canonical document reference mismatch')
    expected = authorized_expected(source, candidate, AUTHORIZED)
    git('merge-base', '--is-ancestor', RETIREMENT_ANCESTOR, head)
    retired = verify_retirement(RETIRED_PATHS, old, source, candidate, tree(RETIREMENT_ANCESTOR))
    for path in retired:
        expected.pop(path, None)
    lost = difference(expected, candidate)
    if lost:
        raise ValueError('missing or changed V4 paths: ' + ', '.join(lost))
    ledger = json.loads(git('show', head + ':' + LEDGER))
    if (ledger['old_commit'], ledger['old_tree'], ledger['source_commit'], ledger['source_tree']) != (OLD, OLD_TREE, SOURCE, SOURCE_TREE):
        raise ValueError('ledger baseline mismatch')
    verify_ledger(ledger['rows'], old, source, candidate, retired)
    return {'head':head, 'candidate_tree':git('rev-parse',head+'^{tree}').decode().strip(),
            'exact_v4_files':len(source)-len(AUTHORIZED)-len(retired & set(source)), 'retired_paths':sorted(retired), 'authorized_deltas':sorted(AUTHORIZED), 'candidate_files':len(candidate),
            'admission':'PASS', 'functional_acceptance':'NOT_RUN', 'cleanup':'BLOCKED', 'release':'BLOCKED'}

def self_test():
    a = ('100644', 'a'); b = ('100644', 'b')
    assert difference({'a':a}, {'a':a,'extra':b}) == []
    assert difference({'a':a}, {}) == ['a']
    assert difference({'a':a}, {'a':b}) == ['a']
    assert difference({'a':a}, {'a':('100755','a')}) == ['a']
    delta={'a':{'before':a,'after':b,'test':'test','test_blob':a}}
    assert authorized_expected({'a':a},{'a':b,'test':a},delta)=={'a':b,'test':a}
    for bad in [{},{'a':b,'test':b}]:
        try:
            authorized_expected({'a':a},bad,delta)
        except ValueError:
            pass
        else:
            raise AssertionError('unverified delta accepted')
    assert difference(authorized_expected({'a':a},{'test':a},delta),{'test':a})==['a']
    row = {'path':'legacy','old':{'mode':a[0],'sha':a[1]},'source':None,
           'proposed_destination':None,'disposition':'ARCHIVE_ONLY_PENDING_SEMANTIC_REVIEW'}
    verify_ledger([row], {'legacy':a}, {}, {})
    for rows, candidate in [([],{}), ([dict(row,disposition='DELETE')],{}), ([dict(row,proposed_destination='docs/legacy')],{})]:
        try:
            verify_ledger(rows, {'legacy':a}, {}, candidate)
        except ValueError:
            pass
        else:
            raise AssertionError('negative ledger accepted')
    retired_path='docs/old.md'
    assert verify_retirement({retired_path:a},{retired_path:a},{},{},{retired_path:a})=={retired_path}
    for requested, original, archived, present in [
        ({retired_path:b},{retired_path:a},{retired_path:a},{}),
        ({retired_path:a},{retired_path:a},{},{}),
        ({retired_path:a},{retired_path:a},{retired_path:a},{retired_path:a}),
        ({'background.js':a},{'background.js':a},{'background.js':a},{})
    ]:
        try:
            verify_retirement(requested, original, {}, present, archived)
        except ValueError:
            pass
        else:
            raise AssertionError('unverified retirement accepted')
    print('PASS: exact bytes/mode, deletion/change injection, ledger omission, unauthorized retirement, missing archived document, retirement blob and type fences')

if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('ref', nargs='?', default='HEAD')
    p.add_argument('--self-test', action='store_true')
    args = p.parse_args()
    try:
        if args.self_test:
            self_test()
        else:
            print(json.dumps(check(args.ref), indent=2))
    except (ValueError, KeyError, OSError, subprocess.CalledProcessError) as e:
        print(json.dumps({'admission':'BLOCKED','error':str(e),'cleanup':'BLOCKED','release':'BLOCKED'}), file=sys.stderr)
        sys.exit(1)
