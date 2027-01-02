#!/usr/bin/env python3
"""Initial V4 integration admission only: no writes, no merge, no cleanup.
Run in a full Git clone: python tools/main_integration_guard.py <candidate-ref>
Exit 0 means current-HEAD authorized source pins and append-only ledger are intact; historical branch review is not a per-round gate, NOT release approval.
"""
import argparse, ast, json, subprocess, sys
from build_gate_checks import require
SOURCE = '958b006b004d6ff05dde6dcc06ba3e6295ca626b'
SOURCE_TREE = 'fb9fd429b0741f30b46ac2d788926b8f94995b52'
OLD = '225398c7beb6cdc11db7d733ac74ed1204566f1d'
OLD_TREE = 'aa7d78608486a95b69b8ac02bd4cb73cf06ef21a'
LEDGER = 'docs/source-audit/MAIN-V4-FILE-RECONCILIATION-2026-12-04.json'
ACTIVE_LEDGER = 'docs/ACTIVE-ACCEPTANCE-001-012.md'
ACTIVE_LEDGER_BASE_COMMIT = '5cec00f4ae2c7463fdd0a75837e28cf60e98e9d6'

AUTHORIZED = {
    '.github/workflows/workflow-syntax-audit.yml': {
        'before': None,
        'after': ('100644', 'c7368b67a803cc32adde1e3fb33b81867df3c791'),
        'tests': [{'path': '.github/workflows/workflow-syntax-audit.yml', 'blob': ('100644', 'c7368b67a803cc32adde1e3fb33b81867df3c791')}],
    },
    'docs/source-audit/A1-RESOURCE-CATALOG-MIGRATION-AUDIT.md': {
        'before': None,
        'after': ('100644', '38732e84d59cf405cc77626674eaf787a52c5fe4'),
    },
    'docs/source-audit/A1-RESOURCE-CATALOG-MIGRATION-MATRIX.json': {
        'before': None,
        'after': ('100644', '5e99b1f6ec87541f66f3ffcbfa5b8a2260623fae'),
    },
    'tools/a1-resource-catalog-audit.cjs': {
        'before': None,
        'after': ('100644', '6e5c351ed8f4801c50cc5d853d70a81529894d5b'),
    },
    'tests/main-v4-gallery-source-console-catalog.cjs': {
        'before': ('100644', 'db5ea75029c57b0d0537a940deb32297c1c671ec'),
        'after': ('100644', '692e45ba33df904dff07bc2411badaaea3a1d350'),
        'test': 'tests/main-v4-gallery-source-console-catalog.cjs',
        'test_blob': ('100644', '692e45ba33df904dff07bc2411badaaea3a1d350'),
    },
    'tests/main-v4-engine-open-publisher-joint.cjs': {
        'before': ('100644', 'fa902b7289cdd6f2ac537c13ce91ba0901303d67'),
        'after': ('100644', '1c4d1dc03b18b89edb8afb01a3b1dbbe4ae1b8b9'),
        'test': 'tests/main-v4-engine-open-publisher-joint.cjs',
        'test_blob': ('100644', '1c4d1dc03b18b89edb8afb01a3b1dbbe4ae1b8b9'),
    },
    'tests/main-v4-gallery-14-action-joint.cjs': {
        'before': ('100644', '0df2366123e4fa7c4a263a6cbd812e8e3f5bc3b6'),
        'after': ('100644', 'b63a94fa318ddbbf5187af90283b00fb9dc777bb'),
        'test': 'tests/main-v4-gallery-14-action-joint.cjs',
        'test_blob': ('100644', 'b63a94fa318ddbbf5187af90283b00fb9dc777bb'),
    },
    'tests/main-v4-historical-gallery-keyword.cjs': {
        'before': ('100644', 'eaf1036da4275b80a1e1b169de5fa99e3cce0aed'),
        'after': ('100644', '53fd23f0df84a487a1575f87b96bf622f2fffb87'),
        'test': 'tests/main-v4-historical-gallery-keyword.cjs',
        'test_blob': ('100644', '53fd23f0df84a487a1575f87b96bf622f2fffb87'),
    },
    'gallery-keyword-engine-selection.js': {
        'before': ('100644', 'c05e6e2b3457fdacf22326a142603b86a84b12e7'),
        'after': ('100644', '2d79ef5ee68f2140d0f745a6eed54ce2e1d81f01'),
        'tests': [
            {'path': 'tests/main-v4-gallery-source-console-catalog.cjs', 'blob': ('100644', '692e45ba33df904dff07bc2411badaaea3a1d350')},
            {'path': 'tests/main-v4-historical-gallery-keyword.cjs', 'blob': ('100644', '53fd23f0df84a487a1575f87b96bf622f2fffb87')},
        ],
    },
    'tests/main-v4-gallery-keyword-learner-joint.cjs': {
        'before': ('100644', 'e704d676826e02cbb8aee3f54f90200b59e92ecc'),
        'after': ('100644', 'adaa767adb98942842cf7e13d908f5306639c1f5'),
        'test': 'tests/main-v4-gallery-keyword-learner-joint.cjs',
        'test_blob': ('100644', 'adaa767adb98942842cf7e13d908f5306639c1f5'),
    },
    'tests/main-v4-engine-gestures.cjs': {
        'before': ('100644', 'c60e0f241443b924d1c86d72b3ec9588c35219d3'),
        'after': ('100644', 'fa7157f53510f6699a1d550542d3b8d42be66d2f'),
        'test': 'tests/main-v4-engine-gestures.cjs',
        'test_blob': ('100644', 'fa7157f53510f6699a1d550542d3b8d42be66d2f'),
    },
    'engine-health.js': {
        'after': ('100644', 'e55f42accfd2ed8a9f2feec0cb906a71beca0cd1'),
        'tests': [{'path': 'tests/104-engine-catalog-parity.cjs', 'blob': ('100644', '7d124f8a98b6e5c1a5b1e56cce89af28f5a9f4ce')}],
    },
    'reverse-brand-order.js': {
        'after': ('100644', '40367d83816c83c775ba0544fe6672a6d637805e'),
        'tests': [{'path': 'tests/104-engine-catalog-parity.cjs', 'blob': ('100644', '7d124f8a98b6e5c1a5b1e56cce89af28f5a9f4ce')}],
    },
    'keyword-group-order.js': {
        'after': ('100644', 'e12a6768304bd13c8e7519c7f347ec7d00a92df2'),
        'tests': [
            {'path': 'tests/main-v4-reverse-engine-order-sync.cjs', 'blob': ('100644', 'cefefc20518a30e2cdf0cf092f2ec8894c252054')},
            {'path': 'tests/a3-settings-group-migration.cjs', 'blob': ('100644', 'cb4c5f1e2f7101f5e5169403c40d549f15929237')},
            {'path': 'tests/a5-two-domain-task-chain.cjs', 'blob': ('100644', 'a369f5b2a2b67dc1c9449fa961515a3fa9173126')},
        ],
    },
    'tests/bug-001-008-workspace-regression.cjs': {
        'before': ('100644', '5e177f40c1b76a77f18f580b9f3b1415af95cfae'),
        'after': ('100644', '36da3fa04df75da13a005c33125baedca23cc17d'),
        'test': 'tests/bug-001-008-workspace-regression.cjs',
        'test_blob': ('100644', '36da3fa04df75da13a005c33125baedca23cc17d'),
    },
    'diagnostics.js': {
        'before': ('100644', '1f54503d580f9e1f0df5638e3d7621e820fd1551'),
        'after': ('100644', 'f176050e1e363f81856b5c744e224dd6daef6f80'),
        'tests': [{'path': 'tests/v4-workspace-integration.cjs', 'blob': ('100644', 'f9c45b77350a43706534b4b9abccb02deb2d0fbb')},
                  {'path': 'tests/diagnostic-bugchain.cjs', 'blob': ('100644', '9f6201ea74644e59c83b44bdb66988359dbc4e15')}],
    },
    'tests/wf-hd-batch-resume.cjs': {
        'before': ('100644', '1338ad067bf7462b4def3de646c150fe5994ddb8'),
        'after': ('100644', '01180c037d9654522b96d07daae5669cb8a47c54'),
        'tests': [{'path': 'tests/wf-hd-batch-resume.cjs', 'blob': ('100644', '01180c037d9654522b96d07daae5669cb8a47c54')}],
    },
    'tests/continuation-stop-before-storage.cjs': {
        'before': ('100644', 'c4c5c93402e0d937df305d3bcb7ec8c4fd04951b'),
        'after': ('100644', '76c3824e14840351da65bf286f7d5605685398cc'),
        'tests': [{'path': 'tests/continuation-stop-before-storage.cjs', 'blob': ('100644', '76c3824e14840351da65bf286f7d5605685398cc')}],
    },
    'tests/r15-s62-legacy-page-unification.cjs': {
        'before': ('100644', 'da6b82934b78c6c1e655aaffb86bd1e4263a8daa'),
        'after': ('100644', '026956a6be48b1c71c38974aa36051e458a4799e'),
        'tests': [{'path': 'tests/r15-s62-legacy-page-unification.cjs', 'blob': ('100644', '026956a6be48b1c71c38974aa36051e458a4799e')}],
    },
    'tests/v4-abcd-r6.cjs': {
        'before': ('100644', '51f21f6b263daafad9687369be0f4d2660102070'),
        'after': ('100644', '35d232199006edb825e61ae749e438c5e07dd6f8'),
        'tests': [{'path': 'tests/v4-abcd-r6.cjs', 'blob': ('100644', '35d232199006edb825e61ae749e438c5e07dd6f8')}],
    },
    'tests/m150-photo-batch-recovery.cjs': {
        'before': ('100644', '89123dfd45616daad6f967ff5bc539ef51b30253'),
        'after': ('100644', '7313d2a86d9458f06ce6140751b0684bac951300'),
        'tests': [{'path': 'tests/m150-photo-batch-recovery.cjs', 'blob': ('100644', '7313d2a86d9458f06ce6140751b0684bac951300')}],
    },
    'tools/kz-native-host/README.md': {
        'before': None,
        'after': ('100644', '63a6dd6b3dbeeacd8f7d9b631e6925a9f57e607a'),
        'tests': [{'path': 'tests/kz-native-host-contract.cjs', 'blob': ('100644', 'de511004e2b443dfa466091ea2ea527a092f85bb')}],
    },
    'tools/kz-native-host/Program.cs': {
        'before': None,
        'after': ('100644', 'd797454967dc2f456c30d2e68ba247598d6bc4f9'),
        'tests': [
            {'path': 'tests/kz-native-host-contract.cjs', 'blob': ('100644', 'de511004e2b443dfa466091ea2ea527a092f85bb')},
            {'path': 'tests/kz-native-host-protocol.cjs', 'blob': ('100644', 'fd895a1e0251b746e1aaae40727873bcdfdb8b74')},
        ],
    },
    'tools/kz-native-host/JingSou.KzNativeHost.csproj': {
        'before': None,
        'after': ('100644', 'ea7f79b06acdfd2295d0e138358b546d74b308ab'),
        'tests': [{'path': 'tests/kz-native-host-contract.cjs', 'blob': ('100644', 'de511004e2b443dfa466091ea2ea527a092f85bb')}],
    },
    'tools/kz-native-host/install.ps1': {
        'before': None,
        'after': ('100644', '625f88063759890b17c52d813f7c9636256d8c9c'),
        'tests': [
            {'path': 'tests/kz-native-host-contract.cjs', 'blob': ('100644', 'de511004e2b443dfa466091ea2ea527a092f85bb')},
            {'path': 'tests/kz-native-host-install-safety.ps1', 'blob': ('100644', '655f1db0b2759c1080711b915327dcc50e2ef1d4')},
        ],
    },
    'tools/kz-native-host/uninstall.ps1': {
        'before': None,
        'after': ('100644', '7acdc91a4f32a9352d124e2342316397da42ce3c'),
        'tests': [
            {'path': 'tests/kz-native-host-contract.cjs', 'blob': ('100644', 'de511004e2b443dfa466091ea2ea527a092f85bb')},
            {'path': 'tests/kz-native-host-uninstall-safety.ps1', 'blob': ('100644', 'f2924bf5ae7ebee2e0b3cc60904e58b5c708f950')},
        ],
    },
    'download-disk-evidence.js': {
        'before': None,
        'after': ('100644', '57cfb662fbb1058ab0b25c727cb5c8ea9a43c17d'),
        'test': 'tests/download-disk-evidence.cjs',
        'test_blob': ('100644', '134199cc96278619717f62dbfd6db849838e7477'),
    },
    'tests/download-disk-evidence.cjs': {
        'before': None,
        'after': ('100644', '134199cc96278619717f62dbfd6db849838e7477'),
        'test': 'tests/download-disk-evidence.cjs',
        'test_blob': ('100644', '134199cc96278619717f62dbfd6db849838e7477'),
    },
    'tests/r15-s63-site-rule-continuation.cjs': {
        'before': ('100644', 'fa11bcfdbec331e39230e68647a62ee03fee13a0'),
        'after': ('100644', '9eb212c94d04a2caaf690a29b704694409ec7ac5'),
        'tests': [
            {'path': 'tests/r15-s63-site-rule-continuation.cjs', 'blob': ('100644', '9eb212c94d04a2caaf690a29b704694409ec7ac5')},
            {'path': 'tests/main-v4-yandex-entry-ambiguity-dom.py', 'blob': ('100644', '0fb4a5842b84cf277dee3d5e14f897a8d828d843')},
        ],










    },
    'tests/google-region-policy.cjs': {
        'before': ('100644', '88ee267044890a0a29c563ac1c59d3081b76865b'),
        'after': ('100644', 'adf18d8405e650361ad0d8737102c4381c1eedf9'),
        'tests': [{'path': 'tests/google-region-policy.cjs', 'blob': ('100644', 'adf18d8405e650361ad0d8737102c4381c1eedf9')}],
    },
    'tests/104-engine-keyword-result-probe.py': {
        'before': ('100644', '43dc7fbd65668ce16fd8e9e4a418879fb681b0c4'),
        'after': ('100644', '3b8b479614ee24127b0e20b44f1b6bf49bf6eca8'),
        'tests': [{'path': 'tests/104-engine-keyword-result-probe-contract.cjs', 'blob': ('100644', '82802118f75a28ef3a8bfc20f5f73e73995dc865')}],










    },
    'tests/m147-bookmark-site-search-selection.cjs': {
        'before': ('100644', 'a8b9745c88c5de4f11cb87e092d5ea270607a6e8'),
        'after': ('100644', '95d7cd21b047a991c2b8839e412d482e2904e8d9'),
        'test': 'tests/m147-bookmark-site-search-selection.cjs',
        'test_blob': ('100644', '95d7cd21b047a991c2b8839e412d482e2904e8d9'),










    },
    'tests/host-bug008-brand-dom.py': {
        'before': ('100644', '4b795fee0eca08272e9ac4df3d2929261aa3e87c'),
        'after': ('100644', '9b7dd07b1c07380bc1af8ccdf24297a3a6be3b8c'),
        'test': 'tests/host-bug008-brand-dom.py',
        'test_blob': ('100644', '9b7dd07b1c07380bc1af8ccdf24297a3a6be3b8c'),










    },
    'tests/bm-l-contracts.cjs': {
        'before': ('100644', 'dd975d4ee64c688c9588c1c8f220cf7db9ac5368'),
        'after': ('100644', '286b19003af1144a0ab7e8b2d64dea0a3bc91321'),
        'test': 'tests/bm-l-contracts.cjs',
        'test_blob': ('100644', '286b19003af1144a0ab7e8b2d64dea0a3bc91321'),










    },
    'gallery-evidence-popover.js': {
        'before': ('100644', '928d9094d86d6f44f79da027e3511b94fea90c1d'),
        'after': ('100644', 'dddad3b28db7cfb1e17f39f8c07b9fa6dfd87029'),
        'test': 'tests/v4-feedback-r14-dom.py',
        'test_blob': ('100644', 'e6b25915e0653d18ac8fdc7b6d03a7a089da36e9'),










    },
    'tests/v4-feedback-r14-dom.py': {
        'before': ('100644', 'b1b570d115c6a4648240e101f89a666d4aaec324'),
        'after': ('100644', 'e6b25915e0653d18ac8fdc7b6d03a7a089da36e9'),
        'test': 'tests/v4-feedback-r14-dom.py',
        'test_blob': ('100644', 'e6b25915e0653d18ac8fdc7b6d03a7a089da36e9'),










    },
    'tests/m160-bookmark-tree-selection.cjs': {
        'before': ('100644', 'a894112914508b454cc210f01ec808efb84d04aa'),
        'after': ('100644', '1d30cd1c277dd85498927c23d36b8293632e3acc'),
        'test': 'tests/m160-bookmark-tree-selection.cjs',
        'test_blob': ('100644', '1d30cd1c277dd85498927c23d36b8293632e3acc'),










    },
    'tests/manual-learning-handoff-ui.cjs': {
        'before': ('100644', 'fcaa50486e000df953646cda71c74c67d0728209'),
        'after': ('100644', '8a66ca295ec67b95eac33e34890720fc25dd4775'),
        'test': 'tests/manual-learning-handoff-ui.cjs',
        'test_blob': ('100644', '8a66ca295ec67b95eac33e34890720fc25dd4775'),










    },
    'tests/host-bug-round2.cjs': {
        'before': ('100644', '45db65cc993413b30aaa74b5425fe2be98fb3ad0'),
        'after': ('100644', '81eb4227cbcc14a3d202313d510dd4c7a1112d0d'),
        'test': 'tests/host-bug-round2.cjs',
        'test_blob': ('100644', '81eb4227cbcc14a3d202313d510dd4c7a1112d0d'),










    },
    'tests/r15-s63-r12-site-pagination-policy.cjs': {
        'before': ('100644', '21a607f9c9ec424a6b1a950cae720c489e641c81'),
        'after': ('100644', '1bf15c0e2a69b108dbc2761c73b05e0cd8ac4847'),
        'test': 'tests/r15-s63-r12-site-pagination-policy.cjs',
        'test_blob': ('100644', '1bf15c0e2a69b108dbc2761c73b05e0cd8ac4847'),
    },
    'tests/page-image-details.cjs': {
        'before': None,
        'after': ('100644', '809bf25792c2a379943f7c83471da9cec1e6d62c'),
        'test': 'tests/page-image-details.cjs',
        'test_blob': ('100644', '809bf25792c2a379943f7c83471da9cec1e6d62c'),
    },
    'tests/wf-hd-background.cjs': {
        'before': ('100644', 'bd3ddce4d86bcb10ba7a0b0528d12b4589975b54'),
        'after': ('100644', '4d62960b05279bc3327a6fa5c7aa665609a27cfa'),
        'test': 'tests/wf-hd-background.cjs',
        'test_blob': ('100644', '4d62960b05279bc3327a6fa5c7aa665609a27cfa'),
    },
    'tests/wf-hd-background-dom.py': {
        'before': ('100644', '4d0a6c78ef69a1527d812348a56be6387c2eeb85'),
        'after': ('100644', 'be30b2604b17636057da6f8da3dd5c440fa6b4fa'),
        'test': 'tests/wf-hd-background-dom.py',
        'test_blob': ('100644', 'be30b2604b17636057da6f8da3dd5c440fa6b4fa'),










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
        'test_blob': ('100644', '5ed5af8a1a5466a713c8194f12b372570c9bbbca'),










    },
    'resource/search-scope.js': {
        'before': ('100644', '207960981c73437947fec57be9bccea0119b74da'),
        'after': ('100644', 'a9a02770d00349bb3fe186421613e270ef413587'),
        'test': 'tests/main-v4-bookmark-dispatch-current-joint.cjs',
        'test_blob': ('100644', '2b9b5650c9e23ed829ba27367b06b6772fdbed3a'),










    },
    'tests/r15-s61-upload-replay.cjs': {
        'before': ('100644', '1ecf6f5c04f9b8d316833f608b12af68e4924fab'),
        'after': ('100644', '6633d127d372bf5b1192db6d9693ab085857edf8'),
        'test': 'tests/r15-s61-upload-replay.cjs',
        'test_blob': ('100644', '6633d127d372bf5b1192db6d9693ab085857edf8'),










    },
    'tests/r15-s61-s63-persistence-fence.cjs': {
        'before': ('100644', '5d9e972c4158a4e2b5a895e2b6b6e971251c33bb'),
        'after': ('100644', '44b29433246ec5571cdb7ee3f3d8fa929511d602'),
        'test': 'tests/r15-s61-s63-persistence-fence.cjs',
        'test_blob': ('100644', '6c1e237e9c3e9e65c3a26df50e11c0cb25c3787e'),
    },
    'tests/recovery-dispatch.cjs': {
        'before': ('100644', 'f41d5efed64add23d2163dbc4f03dac630d435a3'),
        'after': ('100644', '3021f0df975be418079ac51317370aa2b18f1f66'),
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
        'after': ('100644', 'd08349a7c3ef8d19b95452f7fda7d7291eb4da4d'),
        'test': 'tests/bml-site-workflow-ui.cjs',
        'test_blob': ('100644', 'd08349a7c3ef8d19b95452f7fda7d7291eb4da4d'),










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
        'tests': [
            {'path':'tests/history-native-idb.html','blob':('100644','b740de89c5d6f403f0f19e57237a1cc5619834f4')},
            {'path':'tests/history-native-idb.js','blob':('100644','b861f707b6754abd3ef1fd64093ed23b1d1ea641')},
            {'path':'tests/history-native-probe.py','blob':('100644','16e51251ad09af8c3b096a5e5e2cf924e2eb5131')},
            {'path':'tests/history-transaction-mock.cjs','blob':('100644','82efda95b3687a7a46daa822a0145f6de6939a5b')},
            {'path':'tests/m153-bookmark-search-history.cjs','blob':('100644','c25d5b02866693af15b8c7a5c0e6a37c55bffad3')}
        ],
    },
    "tests/m153-bookmark-search-history.cjs": {
        'before': ('100644', '390509cd34380b2c5dd4af2b49d4603497d4aa3e'),
        'after': ('100644', 'c25d5b02866693af15b8c7a5c0e6a37c55bffad3'),
        'test': "tests/m153-bookmark-search-history.cjs",
        'test_blob': ('100644', 'c25d5b02866693af15b8c7a5c0e6a37c55bffad3'),
    },
    'adapters/upload-runtime.js': {
        'before': ('100644', 'dfcc89460f2a0b1b1227bfebe54581561ad17acd'),
        'after': ('100644', '2b08ab414b4d92ed83d9be3430260fc5be1ce5b8'),
        'tests': [
            {'path': 'tests/main-v4-upload-file-identity.cjs', 'blob': ('100644', 'c581f202472869866b47f2534c134fdb895bdaba')},
            {'path': 'tests/google-region-policy.cjs', 'blob': ('100644', 'adf18d8405e650361ad0d8737102c4381c1eedf9')},
            {'path': 'tests/main-v4-visual-upload-recovery.cjs', 'blob': ('100644', 'b86dbffcef831585802e3fb2b185ea9c778b71b0')},
        ],










    },
    'tests/ad-full-original-regression.py': {
        'before': ('100644', 'a69b70ef42a111d977772934ffa0517ef387dc2b'),
        'after': ('100644', '6ccfcc6685abc4d55bdb304e8e01b715310bc538'),
        'test': 'tests/ad-full-original-regression.py',
        'test_blob': ('100644', '6ccfcc6685abc4d55bdb304e8e01b715310bc538'),










    },
    'page-image-details.js': {
        'before': None,
        'after': ('100644', '4f5b21b38023aa999dbab0e757590204f4062c45'),
        'tests': [
            {'path': 'tests/page-image-details.cjs', 'blob': ('100644', '809bf25792c2a379943f7c83471da9cec1e6d62c')},
            {'path': 'tests/main-v4-gallery-generation-joint.cjs', 'blob': ('100644', '293e7b3fd34460b7a37730a22e6f3c17e298e89f')},
        ],
    },
    'gallery-hd-background.js': {
        'before': ('100644', '7815bca8b5bd94b9d2b07b3a1752c396f996de41'),
        'after': ('100644', '4a00900ad1f0e55e8878ec5cf686daec2e810693'),
        'tests': [
            {'path': 'tests/m148-photo-evidence-sync.cjs', 'blob': ('100644', 'be9eba02e75b0b1efe1c55d247f158435e4ab3ab')},
            {'path': 'tests/page-image-details.cjs', 'blob': ('100644', '809bf25792c2a379943f7c83471da9cec1e6d62c')},
            {'path': 'tests/wf-hd-background-dom.py', 'blob': ('100644', 'be30b2604b17636057da6f8da3dd5c440fa6b4fa')},
            {'path': 'tests/wf-hd-background.cjs', 'blob': ('100644', '4d62960b05279bc3327a6fa5c7aa665609a27cfa')},
        ],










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
        'after': ('100644', 'c556412d89848ba441bb994f37426a23b625a0ea'),
        'tests': [
            {'path': 'tests/build-archive-identity.py', 'blob': ('100644', 'eadd4ba8f565eb054c823801115b01022480bab0')},
            {'path': 'tests/m149-yandex-97-hardening.py', 'blob': ('100644', 'd14afb70cf9454cbf727b0941570581bd9cd1611')},
        ],










    },
    'tests/ad-original-python-dom.py': {
        'before': ('100644', 'cc74d331f6c47bc5e8ad41756a64093ef796a925'),
        'after': ('100644', 'c1908023c6b7fefcff8fcf8541aca031fbc11e3e'),
        'test': 'tests/ad-original-python-dom.py',
        'test_blob': ('100644', 'c1908023c6b7fefcff8fcf8541aca031fbc11e3e'),










    },
    'tests/build-archive-identity.py': {
        'before': ('100644', '9fe7551c71498db45f1090cf84182c038ad1484f'),
        'after': ('100644', 'eadd4ba8f565eb054c823801115b01022480bab0'),
        'test': 'tests/build-archive-identity.py',
        'test_blob': ('100644', 'eadd4ba8f565eb054c823801115b01022480bab0'),










    },
    'tests/m148-photo-evidence-sync.cjs': {
        'before': ('100644', '312f580441b4bf20f444a7aff8085ee0d6d14a6e'),
        'after': ('100644', 'be9eba02e75b0b1efe1c55d247f158435e4ab3ab'),
        'test': 'tests/m148-photo-evidence-sync.cjs',
        'test_blob': ('100644', 'be9eba02e75b0b1efe1c55d247f158435e4ab3ab'),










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
        'test_blob': ('100644', '8bdd61a94ce3c607a3e5cc513bb8f9b20e9c1044'),










    },
    'tests/m153-bookmark-collection-identity.cjs': {
        'before': ('100644', '2db4e2aec57040c407ed4db22396b803b4ee1ab5'),
        'after': ('100644', '32b92bcdb1d19fd4fedf1182172146cb0cbfb1c4'),
        'test': 'tests/m153-bookmark-collection-identity.cjs',
        'test_blob': ('100644', '32b92bcdb1d19fd4fedf1182172146cb0cbfb1c4'),










    },
    'docs/ENGINE-144-CAPABILITY-MAP-2026-12-06.csv': {
        'before': None,
        'after': ('100644', '01cf8738871bf47409b70aa7e1d1c8520051be4a'),
        'test': 'tests/engine-registry.cjs',
        'test_blob': ('100644', 'e51fca7559b06384d1f10a273eca8859be82938f'),










    },

    'tests/m148d-104-engine-stage-matrix.cjs': {
        'before': ('100644', '4daace29e2134e41c31d217240cfe1202bdbd653'),
        'after': ('100644', '1e88621ed3029c1b056b3b3c579c05a5d2888137'),
        'test': 'tests/m148d-104-engine-stage-matrix.cjs',
        'test_blob': ('100644', '1a625f1104be5e34679d616f9bce7780cc377336'),










    },
    'resource/reverse-rule-extractor.js': {
        'before': ('100644', '04ea6da71e836fd7f62ff7f5cf92f6efdaa4ba83'),
        'after': ('100644', '04cf57e47d2d28dbcb6cacb3c6d7a52fcc5edb72'),
        'test': 'tests/m148d-104-engine-stage-matrix.cjs',
        'test_blob': ('100644', '1a625f1104be5e34679d616f9bce7780cc377336'),










    },
    'tools/export_r09_r11_r12_audit.js': {
        'before': ('100644', 'ff3a1fb889ea4f5d051775ec3d8064c88d892737'),
        'after': ('100644', '0f146339b95ba6c6c0d97848645cb917334aa662'),
        'test': 'tests/m148d-104-engine-stage-matrix.cjs',
        'test_blob': ('100644', '1a625f1104be5e34679d616f9bce7780cc377336'),










    },

    'quality-core.js': {
        'before': ('100644', '3f63f0aa8daffd222b4d9734bdfe01454fb90a51'),
        'after': ('100644', '89af0b67dd4c6a68f1bc731f26262951c218f459'),
        'tests': [
            {'path': 'tests/main-v4-download-verification-baseline.cjs', 'blob': ('100644', '2abac80055d44bcf2c33bb5ecde8a90d5575c04a')},
            {'path': 'tests/quality-core-sha256.cjs', 'blob': ('100644', 'fbd93341019172d3a5aafcbd184fdaf9d2f47f94')},
        ],










    },
    'tests/main-v4-bookmark-history-native-storage.py': {
        'before': None,
        'after': ('100644', '60418231cf8615728da8e4de608b46c6e4826423'),
        'test': 'tests/main-v4-bookmark-history-native-storage.py',
        'test_blob': ('100644', '60418231cf8615728da8e4de608b46c6e4826423'),










    },
    'tests/ad-chromium-page-extraction.py': {
        'before': None,
        'after': ('100644', 'd3d2b76e1dab19956f1df92d8af25ce640fd2c27'),
        'test': 'tests/ad-chromium-page-extraction.py',
        'test_blob': ('100644', 'd3d2b76e1dab19956f1df92d8af25ce640fd2c27'),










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
        'after': ('100644', 'e70d32b4a4cd9c9a312db369584a50bae6e6ccb2'),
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
        'after': ('100644', '0dcd810b5559c4082c4d3d3a4e30a83b0df23548'),
        'test': 'tests/host-bug-001-011.cjs',
        'test_blob': ('100644', 'd9a7bd82d505579b1ffec670bc3dcb5a4724ac41'),










    },
    'tests/v4-visual-lab.cjs': {
        'before': ('100644', '986e3fb238b1299d9f226084c57ef05bc5f5713e'),
        'after': ('100644', '8813aca8c34df1b4b9cb36eddbdb7d57c739c7e4'),
        'test': 'tests/v4-visual-lab.cjs',
        'test_blob': ('100644', '8813aca8c34df1b4b9cb36eddbdb7d57c739c7e4'),










    },
    'tests/engine-registry.cjs': {
        'before': ('100644', '50f9b21411f67f011c6a6bf28de6b224ae116ba3'),
        'after': ('100644', 'e51fca7559b06384d1f10a273eca8859be82938f'),
        'test': 'tests/engine-registry.cjs',
        'test_blob': ('100644', 'e51fca7559b06384d1f10a273eca8859be82938f'),










    },
    'tests/candidate-evidence-boundaries.cjs': {
        'before': ('100644', '540dec4f7ee0ad78e231f7840a16fd7c7ba187be'),
        'after': ('100644', '4d5bc374dd843f54d722919c9b6cff4f61bacae0'),
        'test': 'tests/candidate-evidence-boundaries.cjs',
        'test_blob': ('100644', 'fd1cbe297c8326e16dd4e1b60403aa9b25d273ba'),










    },
    'visual-v4/candidates.js': {
        'before': ('100644', '632d7ea37e3b8d09a3f1e423ffb980c0004ba86a'),
        'after': ('100644', '47320565e1ced4b8144bd7a00dc09bcd3fdacaec'),
        'test': 'tests/main-v4-pr94-candidate-inheritance.cjs',
        'test_blob': ('100644', '494788cf043d91c49e1e91462a27b585e3c2c106'),










    },
    'research/v4-visual-lab/expansion.js': {
        'before': ('100644', '9a87e333eb8a71b79621d61eab7f33e06cdc9c68'),
        'after': ('100644', '575748bd8852d84ae0ea24a357b84e482fdeadc2'),
        'test': 'tests/main-v4-pr94-candidate-inheritance.cjs',
        'test_blob': ('100644', '494788cf043d91c49e1e91462a27b585e3c2c106'),










    },
    'research/v4-visual-lab/catalog.json': {
        'before': ('100644', 'b5cfc1e6f327a31720cc907e533db76e699ed696'),
        'after': ('100644', '5ab38b0f26abbb548331394e58401af38d9752da'),
        'test': 'tests/main-v4-pr94-candidate-inheritance.cjs',
        'test_blob': ('100644', '494788cf043d91c49e1e91462a27b585e3c2c106'),










    },
    'research/v4-visual-lab/catalog.js': {
        'before': ('100644', '82e0ac2ced5025cdf2374cda088abc55dbbbb0c1'),
        'after': ('100644', '5c57bbf7a8541d5b29cfe87246e247a191ddb945'),
        'test': 'tests/main-v4-pr94-candidate-inheritance.cjs',
        'test_blob': ('100644', '494788cf043d91c49e1e91462a27b585e3c2c106'),










    },
    'visual-v4/image-candidate-handoff.js': {
        'before': ('100644', 'dfe380aad04d44bbecc80d3b43d7b11ecc341ab0'),
        'after': ('100644', 'e9cb9f810d537823eff908d6815e20bc1b7a73f6'),
        'test': 'tests/main-v4-candidate-gallery-receipt-joint.cjs',
        'test_blob': ('100644', '8ca245493310fc66b9dbe2007da3325350194615'),










    },
    'adapters/provider-readiness.js': {
        'before': ('100644', '36997e5c612aa1a9c708e22e54fe570cfa10055d'),
        'after': ('100644', 'd198ead68b8250b0dcc17dc7fbe4322bacbc3d01'),
        'tests': [
            {'path': 'tests/main-v4-readiness-first-images-joint.cjs', 'blob': ('100644', '02e2b9127d7036df9762a70e67d0507d3b8327e3')},
            {'path': 'tests/main-v4-export-filename-contract.cjs', 'blob': ('100644', '06dd9e945b24d3ac59293955f520e82140919020')},
            {'path': 'tests/main-v4-retry-final-write-fence.cjs', 'blob': ('100644', '7a36e874b4f7308783d38743bd4f6b7264b7dd90')},
        ],










    },
    'tests/m148-bookmark-dispatch-queue.cjs': {
        'before': ('100644', 'c8333a1c8d591f4996aecd7b35a6d919487b41d8'),
        'after': ('100644', 'a34779d87f79073fcf25618a9685629791ad1fdb'),
        'test': 'tests/main-v4-bookmark-dispatch-current-joint.cjs',
        'test_blob': ('100644', '2b9b5650c9e23ed829ba27367b06b6772fdbed3a'),










    },
    'tests/download-verification-fence.py': {
        'before': ('100644', 'b9e1297517549fef7e2b23eb61412c342eadc120'),
        'after': ('100644', '96e36236da5382e5053d90e6c4f37d27040acb78'),
        'test': 'tests/main-v4-download-verification-atomic-joint.cjs',
        'test_blob': ('100644', '0992ae88e422ba4e58d6c0d4c156a2c3281ba8de'),










    },
    'download-ledger.js': {
        'before': ('100644', 'b568936d46635abcb1edc363608e818567cda959'),
        'after': ('100644', '38b0ef24eeb4964d6ee3b7d0229c3aa8111d4c52'),
        'tests': [
            {'path': 'tests/main-v4-download-verification-atomic-joint.cjs', 'blob': ('100644', '0992ae88e422ba4e58d6c0d4c156a2c3281ba8de')},
            {'path': 'tests/quality-core-sha256.cjs', 'blob': ('100644', 'fbd93341019172d3a5aafcbd184fdaf9d2f47f94')},
        ],










    },
    'quality-manager.js': {
        'before': ('100644', '4c89ca0fc9d71e86e169d6e6271a1c7c6d385e16'),
        'after': ('100644', '19eeaab2495c00dc589a271c368d32ea54464737'),
        'tests': [
            {'path': 'tests/main-v4-download-verification-atomic-joint.cjs', 'blob': ('100644', '0992ae88e422ba4e58d6c0d4c156a2c3281ba8de')},
            {'path': 'tests/download-disk-evidence.cjs', 'blob': ('100644', '134199cc96278619717f62dbfd6db849838e7477')},
            {'path': 'tests/kz-native-host-chrome-handshake.ps1', 'blob': ('100644', '4c561908866acb00c9fe924b3112b7e189abd30b')},
            {'path': 'tests/main-v4-download-picker-attempt-fence.cjs', 'blob': ('100644', '683d14b65183cf3c1860732c0ec04c5307836c8c')},
        ],










    },
    'tests/download-ledger-cleanup-race.cjs': {
        'before': ('100644', 'dd6ce98a54be42541cbdb9d785d1ebbc741db0cb'),
        'after': ('100644', '22cd5f9706bf9aeb2ede0aa694e93dab799c0bbe'),
        'test': 'tests/main-v4-download-cleanup-evidence-joint.cjs',
        'test_blob': ('100644', 'f83a1f1faeeb3eac3df6e5d458ae4b3fc7d09624'),










    },
    'visual-v4/live-api.js': {
        'before': ('100644', '371cad8cbd63f08d28a44b79d8fdd263222301e8'),
        'after': ('100644', '2136ae123c6a350b59d2e76358f1e0d6bcfffed0'),
        'test': 'tests/main-v4-api-terminal-audit-joint.cjs',
        'test_blob': ('100644', '60020f1db2485b0411c43bc238f390bc54e1a280'),










    },
    'visual-v4/api-review.js': {
        'before': ('100644', '8efbc901ef935b0f87d869f1dc1b1252a4f19226'),
        'after': ('100644', 'a82a2e760978803a3c45b41738e7eb9b79c669ab'),
        'test': 'tests/main-v4-api-terminal-audit-joint.cjs',
        'test_blob': ('100644', '60020f1db2485b0411c43bc238f390bc54e1a280'),










    },
    'visual-v4/live-ui.js': {
        'before': ('100644', 'c996846eba33095b9ca7886d7b25a3e27f3d1cda'),
        'after': ('100644', 'efc3b82aac30b2c1ad513a2ecf320b6e05baa425'),
        'test': 'tests/main-v4-api-terminal-audit-joint.cjs',
        'test_blob': ('100644', '60020f1db2485b0411c43bc238f390bc54e1a280'),










    },
    'visual-v4/formal-ui.js': {
        'before': ('100644', '78bb6c9371f87b34d689d0d0afc5182e876f6a93'),
        'after': ('100644', '08a81b65baf0bd696caf18c16f020d4315dc6b85'),
        'test': 'tests/main-v4-api-review-formal-joint.cjs',
        'test_blob': ('100644', '3d4051e7e25b38063391ba020e19bf55b0e1ee3d'),










    },
    'batch.html': {
        'before': ('100644', 'ebe67d25d2d2b1d06b4b9c6edf8c3c911eb9dcc3'),
        'after': ('100644', 'd9c2c1f2c81905116465614f9fc7bf7d28c2b228'),
        'test': 'tests/main-v4-batch-gallery-identity-joint.cjs',
        'test_blob': ('100644', '82eae6dab58d5b7b30469b95a6f92b55daba8367'),










    },
    'batch.js': {
        'before': ('100644', 'b309a7344bdd94c5482d42e5227e17a05cfc7165'),
        'after': ('100644', 'f32d2468e6b8a995f93b55ac8ecc02d60efb87b8'),
        'test': 'tests/main-v4-batch-gallery-identity-joint.cjs',
        'test_blob': ('100644', '82eae6dab58d5b7b30469b95a6f92b55daba8367'),










    },
    'tests/ad-original-collector-runtime.cjs': {
        'before': ('100644', 'fabdb57133db882a117714c70eb6c0db4a099fe7'),
        'after': ('100644', '9095b7a860730060acc23b6e52756d5b7c5822f2'),
        'test': 'tests/ad-original-collector-runtime.cjs',
        'test_blob': ('100644', '9095b7a860730060acc23b6e52756d5b7c5822f2'),










    },
    'tests/m-nine-gap.cjs': {
        'before': ('100644', '40c925e7368c21949293121025533948a71f5e65'),
        'after': ('100644', '0e438ab6a0edaa0b32f4a2d7b27eb817039b52f7'),
        'test': 'tests/m-nine-gap.cjs',
        'test_blob': ('100644', '0e438ab6a0edaa0b32f4a2d7b27eb817039b52f7'),










    },
    'search-continuation.js': {
        'before': ('100644', '1fbfbe5ea45a983e2c37b540a8f5a95db0d9e28e'),
        'after': ('100644', 'ecdf59f7f9b558f200471203daac8964282fa0dd'),
        'tests': [
            {'path': 'tests/main-v4-lens-viewport-coverage.cjs', 'blob': ('100644', 'd95059e54d0737074b0a7f3d2e059492534fe74f')},
            {'path': 'tests/main-v4-bing-google-context-recovery.cjs', 'blob': ('100644', '3d48ed9b77ca9ddf003025287ee24729d3786f9a')},
            {'path': 'tests/cross-engine-source-provenance.cjs', 'blob': ('100644', '57b84d5432a8a18ca7498a1cfd1031b792996d7d')},
            {'path': 'tests/m148-photo-evidence-sync.cjs', 'blob': ('100644', 'be9eba02e75b0b1efe1c55d247f158435e4ab3ab')},
            {'path': 'tests/r15-s63-r12-site-pagination-policy.cjs', 'blob': ('100644', '1bf15c0e2a69b108dbc2761c73b05e0cd8ac4847')},
            {'path': 'tests/v4-abcd-r12.cjs', 'blob': ('100644', 'b55236df03d8a115308ffe3314cd4d59a2f14edd')},
                    {'path': 'tests/a5-two-domain-task-chain.cjs', 'blob': ('100644', 'a369f5b2a2b67dc1c9449fa961515a3fa9173126')},
],










    },
    'tests/gallery-patch6-behavior.cjs': {
        'before': ('100644', '9cbbd1c07a2aad2e2dcda88af22397649687f810'),
        'after': ('100644', '7f07809ecea0a1f2ee98aa976279b338478b6158'),
        'test': 'tests/gallery-patch6-behavior.cjs',
        'test_blob': ('100644', '7f07809ecea0a1f2ee98aa976279b338478b6158'),










    },
    'gallery-keyword-second-search.js': {
        'before': ('100644', 'e63a31da03b34bfed186e1fdd1596cbf7383ceb6'),
        'after': ('100644', '0122855e0872dca5435bcbaf5fac378e29b87405'),
        'tests': [
            {'path': 'tests/main-v4-product-keyword-context.cjs', 'blob': ('100644', '173ae4fcf2f147e1f2e73ed0d81e88a9e27bc32a')},
            {'path': 'tests/main-v4-historical-gallery-keyword.cjs', 'blob': ('100644', '53fd23f0df84a487a1575f87b96bf622f2fffb87')},
        ],










    },
    'tests/g-action-chain-ui.cjs': {
        'before': ('100644', '6d93a5255ef415f121865e4b592823ae9d24e6d8'),
        'after': ('100644', '859d9bcba6b71fa1d5ae8fbd6d5891a35b45f3bc'),
        'test': 'tests/g-action-chain-ui.cjs',
        'test_blob': ('100644', '859d9bcba6b71fa1d5ae8fbd6d5891a35b45f3bc'),










    },
    'tests/v4-imu-discovery-dom.py': {
        'before': ('100644', '273481ad2414b964fde657c086fb0dc4c0110d3e'),
        'after': ('100644', '98ff8b5c7efce7de2134d8058fa3e0873ffbaa80'),
        'test': 'tests/v4-imu-discovery-dom.py',
        'test_blob': ('100644', '98ff8b5c7efce7de2134d8058fa3e0873ffbaa80'),










    },
    'popup-workspaces.css': {
        'before': ('100644', 'bc091a6b4685196d5a2ed4236227d5a9ecda44bc'),
        'after': ('100644', '8d378abda8ecda8d45b30a24346b53b5fe4a6b49'),
        'test': 'tests/main-v4-four-panel-product-dom.py',
        'test_blob': ('100644', 'dc6896025cb3475802aa5469ae166b0181d54c31'),










    },
    'popup.html': {
        'before': ('100644', '3920a6670f60bf257cdecaf08d07d4abb8d14f30'),
        'after': ('100644', 'e65151d97ce92129f2cfb5e89f6b464e4f634acc'),
        'tests': [
            {'path': 'tests/main-v4-four-panel-product-dom.py', 'blob': ('100644', 'dc6896025cb3475802aa5469ae166b0181d54c31')},
            {'path': 'tests/main-v4-four-panel-product-dom.py', 'blob': ('100644', 'dc6896025cb3475802aa5469ae166b0181d54c31')},
        ],










    },
    'diagnostic-bugchain.js': {
        'before': ('100644', 'a6c2c83f55efe4a9f4a39025cbcc9964affe9491'),
        'after': ('100644', '603d84948a8da1b6f0355d257a414bfb2b680543'),
        'tests': [
            {'path': 'tests/main-v4-selected-image-preparer-dimensions.cjs', 'blob': ('100644', '0b3fae338c7ab1417eef04bf75da1445556ce753')},
            {'path': 'tests/main-v4-export-filename-contract.cjs', 'blob': ('100644', '06dd9e945b24d3ac59293955f520e82140919020')},
            {'path': 'tests/diagnostic-bugchain.cjs', 'blob': ('100644', '9f6201ea74644e59c83b44bdb66988359dbc4e15')},
        ],










    },
    'adapters/upload-confirmation.js': {
        'before': ('100644', '890b7922ab6ac85be8124fde8e099b82a22710cc'),
        'after': ('100644', '73defcd3024c0782ee5c141696f4437c0dc6360d'),
        'tests': [
            {'path': 'tests/main-v4-learner-marker-archive.cjs', 'blob': ('100644', '7e4f389925e0531336313149128cc73d58c06179')},
            {'path': 'tests/main-v4-export-filename-contract.cjs', 'blob': ('100644', '06dd9e945b24d3ac59293955f520e82140919020')},
            {'path': 'tests/m148-yandex-tr-recovery-gallery-contract.cjs', 'blob': ('100644', 'c82354c9e30a92406b4138c92d63282c1629418e')},
            {'path': 'tests/main-v4-gallery-retry-generation.cjs', 'blob': ('100644', 'a112ed1ba396243ea01ff9faa227c117cc8d02ac')},
        ],










    },
    'tests/r15-s62-rule-feedback-gate.cjs': {
        'before': ('100644', '3bd7deaa0892bcc1345ece0b6b233aa35e883ac7'),
        'after': ('100644', 'e7f992b071d0c0efac2a51c77a593dbdb36e119e'),
        'test': 'tests/r15-s62-rule-feedback-gate.cjs',
        'test_blob': ('100644', 'e7f992b071d0c0efac2a51c77a593dbdb36e119e'),










    },
    'resource/adaptive.js': {
        'before': ('100644', 'bf84f2d6a36c4f7e959556414f6910c134157f5e'),
        'after': ('100644', 'e14827732133f984f462c8efa3a6d43db2a55b34'),
        'test': 'tests/bml-workflow-trial.cjs',
        'test_blob': ('100644', '532582551b5c9431d5be95787a17bec281237d7c'),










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
        'after': ('100644', '532582551b5c9431d5be95787a17bec281237d7c'),
        'test': 'tests/bml-workflow-trial.cjs',
        'test_blob': ('100644', '532582551b5c9431d5be95787a17bec281237d7c'),










    },
    'tests/g-action-sequence-ui.cjs': {
        'before': ('100644', 'd487e2f96d17867dc7fcb2e1b826803e16568ce2'),
        'after': ('100644', 'a37734f3a6625b5a66ceb8e5f9f8f32b364f2700'),
        'test': 'tests/g-action-sequence-ui.cjs',
        'test_blob': ('100644', 'a37734f3a6625b5a66ceb8e5f9f8f32b364f2700'),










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
        'after': ('100644', '9e28602b2084dc538666b816b8623f3aa87cce71'),
        'tests': [{'path': 'tests/m148-learned-upload-rule-productization.cjs', 'blob': ('100644', '9f985f6d2103d96d4f5e2f057c7db92c3be4939f')}, {'path': 'tests/yandex-kz-dual-engine-contract.cjs', 'blob': ('100644', '5c5f8193d7e586437328663865690dd12dbf5d9f')}            {'path': 'tests/a3-settings-group-migration.cjs', 'blob': ('100644', 'cb4c5f1e2f7101f5e5169403c40d549f15929237')},
],










    },
    'tests/m148-learned-upload-rule-productization.cjs': {
        'before': ('100644', 'c0c35b345365022e7b2dfe1e81474203735bfab0'),
        'after': ('100644', '9f985f6d2103d96d4f5e2f057c7db92c3be4939f'),
        'test': 'tests/m148-learned-upload-rule-productization.cjs',
        'test_blob': ('100644', '9f985f6d2103d96d4f5e2f057c7db92c3be4939f'),










    },
    'resource/learner.js': {
        'before': ('100644', 'd7ab9d45e5d5b8d07d9a2a55afcff8dab2746ba8'),
        'after': ('100644', '4244ae70e9db9bad43b0710c885a39a37f7a116a'),
        'tests': [
            {'path': 'tests/main-v4-learner-navigation.cjs', 'blob': ('100644', '98a52026291d55da665f1dfe468b14495101d874')},
            {'path': 'tests/manual-learning-handoff-ui.cjs', 'blob': ('100644', '8a66ca295ec67b95eac33e34890720fc25dd4775')},
            {'path': 'tests/learner-state-persistence.cjs', 'blob': ('100644', 'b1b733ebe654b482a3a3a7bf959c09bcc929f6c4')},
            {'path': 'tests/g-action-chain-ui.cjs', 'blob': ('100644', '859d9bcba6b71fa1d5ae8fbd6d5891a35b45f3bc')},
        ],










    },
    'resource/learner-guide.js': {
        'before': None,
        'after': ('100644', 'e22ba1adaf5bfdd4fa6a79ec176c0aecbae65cba'),
        'test': 'tests/manual-learning-handoff-ui.cjs',
        'test_blob': ('100644', '8a66ca295ec67b95eac33e34890720fc25dd4775'),










    },
    'resource/learner-state.js': {
        'before': None,
        'after': ('100644', '929205125e76aed0dc9d0236e28e86c4c95facbe'),
        'test': 'tests/learner-state-persistence.cjs',
        'test_blob': ('100644', 'b1b733ebe654b482a3a3a7bf959c09bcc929f6c4'),










    },
    'tests/learner-state-persistence.cjs': {
        'before': None,
        'after': ('100644', 'b1b733ebe654b482a3a3a7bf959c09bcc929f6c4'),
        'test': 'tests/learner-state-persistence.cjs',
        'test_blob': ('100644', 'b1b733ebe654b482a3a3a7bf959c09bcc929f6c4'),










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
        'after': ('100644', 'ca992fb2595373ec0434574a9d97c28b7186c2d6'),
        'tests': [
            {'path': 'tests/main-v4-learner-navigation.cjs', 'blob': ('100644', '98a52026291d55da665f1dfe468b14495101d874')},
            {'path': 'tests/manual-learning-handoff-ui.cjs', 'blob': ('100644', '8a66ca295ec67b95eac33e34890720fc25dd4775')},
        ],










    },
    'tests/g-action-chain-dom.py': {
        'before': ('100644', '11e146d046d08e22330c79752c815e78342446b5'),
        'after': ('100644', '3a5bef714955f766b8411c80368577a0e16d59de'),
        'test': 'tests/g-action-chain-dom.py',
        'test_blob': ('100644', '3a5bef714955f766b8411c80368577a0e16d59de'),










    },
    'tests/v4-builtin-management-dom.py': {
        'before': ('100644', '1a5ec83d819fc5fac11ec5c6615d1027417f34cb'),
        'after': ('100644', '73715a25f2153e0064ab6b65872ea150194933cb'),
        'test': 'tests/v4-builtin-management-dom.py',
        'test_blob': ('100644', '73715a25f2153e0064ab6b65872ea150194933cb'),










    },
    'docs/M148D-104-ENGINE-BUG22-AUDIT.md': {
        'before': ('100644', '64eb0b41700336e1d76016743b361bfec363a1c7'),
        'after': ('100644', '4aee8ded428bc4ecf995a62a1ae8cb1aec5ffb80'),
        'test': 'tests/v4-builtin-management-dom.py',
        'test_blob': ('100644', '73715a25f2153e0064ab6b65872ea150194933cb'),
    },
    'group-settings-transfer.js': {
        'before': ('100644', '15bb65aea7c443259fecf671c208177012148627'),
        'after': ('100644', '28d9a971f1b8d3301bbe470976966c15cbd44783'),
        'tests': [
            {'path': 'tests/main-v4-group-registry-product-dom.py', 'blob': ('100644', '4cf57682b37692b8a4a172f33bb8abeb2a9f4f64')},
            {'path': 'tests/main-v4-historical-group-import-readback.cjs', 'blob': ('100644', 'af1974fe8750322446213a96ade74b38f20a392e')},
                    {'path': 'tests/a3-settings-group-migration.cjs', 'blob': ('100644', 'cb4c5f1e2f7101f5e5169403c40d549f15929237')},
],










    },
    'tests/main-v4-original-mime-signature.cjs': {
        'before': None,
        'after': ('100644', '28a022dede784644a0f49a79ba83bb19faa74526'),
        'test': 'tests/main-v4-original-mime-signature.cjs',
        'test_blob': ('100644', '28a022dede784644a0f49a79ba83bb19faa74526'),










    },
    'tests/v3-alpha7-9.cjs': {
        'before': ('100644', 'a83d6f244f202f0a9c6404cd332337c22ea062bf'),
        'after': ('100644', 'bb9cf182ca495019d29c2d2b2cb1831ea74a2a7c'),
        'tests': [
            {'path': 'tests/v3-alpha7-9.cjs', 'blob': ('100644', 'bb9cf182ca495019d29c2d2b2cb1831ea74a2a7c')},
            {'path': 'tests/main-v4-original-mime-signature.cjs', 'blob': ('100644', '28a022dede784644a0f49a79ba83bb19faa74526')},
        ],










    },
    'tests/v3-beta1-3.cjs': {
        'before': ('100644', '913f72571d2b0a3af6c645f35bf6ee6f4e803717'),
        'after': ('100644', 'fc26fb4e63a5460c53f2335ede7e6e1df9be13d4'),
        'test': 'tests/v3-beta1-3.cjs',
        'test_blob': ('100644', 'fc26fb4e63a5460c53f2335ede7e6e1df9be13d4'),










    },
    'gallery-grid-reconcile.js': {
        'before': ('100644', '8ed94008718489b03c8d78311602c28b63a0f276'),
        'after': ('100644', '0203a698cc87f76b9fdbabfc3035d0f3eb105560'),
        'test': 'tests/main-v4-collection-gallery-joint.cjs',
        'test_blob': ('100644', '4ee5d4893e7c584e9d7e0d96b66d6bef10cbb1fa'),










    },
    'tests/r15-s57-s63-learned-upload-dom.py': {
        'before': ('100644', '05284d32090c9531de0a523148ed80e96e6460d8'),
        'after': ('100644', '442ce2d93d1ded20af05a7244c4320f2a9c09c9e'),
        'test': 'tests/ad-original-python-dom.py',
        'test_blob': ('100644', 'c1908023c6b7fefcff8fcf8541aca031fbc11e3e'),










    },
    'tests/r15-s57-s63-unified.cjs': {
        'before': ('100644', 'cae5d00e36e1b431bc5fd1107d291fef8f453263'),
        'after': ('100644', '74281a76f99a28463cbecc2fcd0618dbf36cabf8'),
        'test': 'tests/r15-s57-s63-unified.cjs',
        'test_blob': ('100644', '74281a76f99a28463cbecc2fcd0618dbf36cabf8'),










    },
    'popup.js': {
        'before': ('100644', '72905a33c7b5d82ebd272e9548cedf8dd0d06d8d'),
        'after': ('100644', '6b65a48679220159bd74fa9ba8952dbdad0f42a1'),
        'tests': [
            {'path': 'tests/104-engine-catalog-parity.cjs', 'blob': ('100644', '7d124f8a98b6e5c1a5b1e56cce89af28f5a9f4ce')},
            {'path': 'tests/main-v4-popup-clipboard-button.cjs', 'blob': ('100644', '887e17e84a2a2d5dbb4875e22473ffc3b129de28')},
            {'path': 'tests/main-v4-area-selection-pointer.cjs', 'blob': ('100644', '14641fc516efd1cf8facddb5b58858f7a675e7aa')},
            {'path': 'tests/google-region-policy.cjs', 'blob': ('100644', 'adf18d8405e650361ad0d8737102c4381c1eedf9')},
            {'path': 'tests/main-v4-reverse-engine-order-sync.cjs', 'blob': ('100644', 'cefefc20518a30e2cdf0cf092f2ec8894c252054')},
                    {'path': 'tests/main-v4-four-panel-product-dom.py', 'blob': ('100644', 'dc6896025cb3475802aa5469ae166b0181d54c31')},
],










    },
    'options.html': {
        'after': ('100644', '389c990e3668e78703867cd0f375246d835aa0a0'),
        'tests': [{'path': 'tests/104-engine-catalog-parity.cjs', 'blob': ('100644', '7d124f8a98b6e5c1a5b1e56cce89af28f5a9f4ce')}],
    },
    'options.js': {
        'after': ('100644', 'b45da22625c23dad74d7c1e2b4d688cbcc6a281c'),
        'tests': [
            {'path': 'tests/104-engine-catalog-parity.cjs', 'blob': ('100644', '7d124f8a98b6e5c1a5b1e56cce89af28f5a9f4ce')},
            {'path': 'tests/main-v4-historical-group-import-readback.cjs', 'blob': ('100644', 'af1974fe8750322446213a96ade74b38f20a392e')},
            {'path': 'tests/main-v4-reverse-engine-order-sync.cjs', 'blob': ('100644', 'cefefc20518a30e2cdf0cf092f2ec8894c252054')},
            {'path': 'tests/v4-builtin-management-dom.py', 'blob': ('100644', '73715a25f2153e0064ab6b65872ea150194933cb')},
                    {'path': 'tests/a3-settings-group-migration.cjs', 'blob': ('100644', 'cb4c5f1e2f7101f5e5169403c40d549f15929237')},
],
    },
    'group-management.html': {
        'before': ('100644', '91654245290a01d6011090b6ac64b5607a617b97'),
        'after': ('100644', 'f9fc85daf6f8ddf9c38dddc8ffaff6f7f5dd4e91'),
        'tests': [
            {'path': 'tests/main-v4-group-registry-product-dom.py', 'blob': ('100644', '4cf57682b37692b8a4a172f33bb8abeb2a9f4f64')},
            {'path': 'tests/a3-settings-group-migration.cjs', 'blob': ('100644', 'cb4c5f1e2f7101f5e5169403c40d549f15929237')},
        ],










    },
    'f4-control.js': {
        'before': ('100644', 'b7f4ab00780f0518521e7fe3939663aec34890c5'),
        'after': ('100644', 'ac4d90be0811540d8c58c1502a19c1ccfc9a19e2'),
        'test': 'tests/bug014-f4-permission.cjs',
        'test_blob': ('100644', '0774dc71f5c01ad53de9389c44a424988f727239'),
    },
    'tests/bug014-f4-permission.cjs': {
        'before': ('100644', '89c26679471fab8334a13e6e562e75f634c633f1'),
        'after': ('100644', '0774dc71f5c01ad53de9389c44a424988f727239'),
        'test': 'tests/bug014-f4-permission.cjs',
        'test_blob': ('100644', '0774dc71f5c01ad53de9389c44a424988f727239'),
    },
    'manifest.json': {
        'before': ('100644', '843a1f1fd2f76e08ac2c0e64eb6ce3d27d3589b0'),
        'after': ('100644', '64e8d3f41b62d23b40c3f1aec4caeecb28cd1183'),
        'tests': [{'path': 'tests/main-v4-final-entry-rebind.cjs', 'blob': ('100644', 'ddc90712d923d7d6b075b07d338aad5906572e0d')}, {'path': 'tests/bug014-f4-permission.cjs', 'blob': ('100644', '0774dc71f5c01ad53de9389c44a424988f727239')}],










    },
    'search-result-readiness.js': {
        'before': ('100644', '1bb0e741c79c5edda18323060c9e987e19c6f719'),
        'after': ('100644', 'ff98bb67cce7304350bff6d059e6647bb32951cb'),
        'test': 'tests/yandex-kz-dual-engine-contract.cjs',
        'test_blob': ('100644', '5c5f8193d7e586437328663865690dd12dbf5d9f'),










    },
    'tests/v4-n01-n06.cjs': {
        'before': ('100644', '9efa98d3c07bb99cb91bdf1327faa1ce258f66b3'),
        'after': ('100644', '5005b531b5439febf7d02946975ae4741c02ea29'),
        'test': 'tests/v4-n01-n06.cjs',
        'test_blob': ('100644', '5005b531b5439febf7d02946975ae4741c02ea29'),










    },
    'tests/v4-version-identity.py': {
        'before': ('100644', '1831f12cb8b750875e628c1d2d0b86ca8b501db8'),
        'after': ('100644', 'dd5ea69f97bec58ba39c768e8475366928f855f3'),
        'test': 'tests/v4-version-identity.py',
        'test_blob': ('100644', 'dd5ea69f97bec58ba39c768e8475366928f855f3'),










    },
    'tools/host_acceptance_ledger.py': {
        'before': ('100644', 'ae336956ffdd07e5d781a1ae26577cfd7160c884'),
        'after': ('100644', 'df4f8a7ec66a0d6f43ddfe95e56ce17dbf0d30c8'),
        'test': 'tests/m149-host-acceptance-ledger-validator.py',
        'test_blob': ('100644', '29c7373c5e6719a5fd3c7bd624ec569258f85c23'),










    },
    'tests/m149-host-acceptance-ledger-validator.py': {
        'before': ('100644', 'b1e085567b4e0c1572232f53acad296d7cb4e8a8'),
        'after': ('100644', '29c7373c5e6719a5fd3c7bd624ec569258f85c23'),
        'test': 'tests/m149-host-acceptance-ledger-validator.py',
        'test_blob': ('100644', '29c7373c5e6719a5fd3c7bd624ec569258f85c23'),










    },
    'gallery.css': {
        'before': ('100644', '2209ebc47d13707142dc6711de901517bd6563e1'),
        'after': ('100644', '1b5551e6204fb3998852b89e65f719aa380090ac'),
        'tests': [
            {'path': 'tests/main-v4-gallery-14-action-joint.cjs', 'blob': ('100644', 'b63a94fa318ddbbf5187af90283b00fb9dc777bb')},
            {'path': 'tests/a5-two-domain-task-chain.cjs', 'blob': ('100644', 'a369f5b2a2b67dc1c9449fa961515a3fa9173126')},
        ],










    },
    'gallery.html': {
        'before': ('100644', '18a53209e642dc51c5969b5c7725f5920c826e69'),
        'after': ('100644', '408a326d5728881b2dc1d6bfa6e771691ec7580c'),
        'tests': [
            {'path': 'tests/main-v4-engine-gestures.cjs', 'blob': ('100644', 'fa7157f53510f6699a1d550542d3b8d42be66d2f')},
            {'path': 'tests/main-v4-gallery-filter-diagnostics.cjs', 'blob': ('100644', 'b11845efb89b66373d66992452f94d6dedd65452')},
            {'path': 'tests/main-v4-gallery-14-action-joint.cjs', 'blob': ('100644', 'b63a94fa318ddbbf5187af90283b00fb9dc777bb')},
            {'path': 'tests/main-v4-gallery-source-console-catalog.cjs', 'blob': ('100644', '692e45ba33df904dff07bc2411badaaea3a1d350')},
            {'path': 'tests/v4-workspace-integration.cjs', 'blob': ('100644', 'f9c45b77350a43706534b4b9abccb02deb2d0fbb')},
            {'path': 'tests/download-disk-evidence.cjs', 'blob': ('100644', '134199cc962786197f62dbfd6db849838e7477')},
                    {'path': 'tests/a5-two-domain-task-chain.cjs', 'blob': ('100644', 'a369f5b2a2b67dc1c9449fa961515a3fa9173126')},
],










    },
    'resource/catalog.js': {
        'before': ('100644', 'c0a05dbf75310ffcb87062c2729e713e90649ff2'),
        'after': ('100644', '568f31d674a12f0af4383ef4658739830f69fdff'),
        'test': 'tests/main-v4-bookmark-gallery-bridge.cjs',
        'test_blob': ('100644', 'fe8e640dc765247d355c4ebfb4116d78ab24144b'),










    },
    'tests/g-action-chain.cjs': {
        'before': ('100644', 'd2d6409f5d826f476a9134f5fff84f427e26f451'),
        'after': ('100644', 'c451736ed6165416d339bff2ad79edfee328dfce'),
        'test': 'tests/g-action-chain.cjs',
        'test_blob': ('100644', 'c451736ed6165416d339bff2ad79edfee328dfce'),










    },
    'tests/recovery-gallery-storage.cjs': {
        'before': ('100644', '7dbeae294818473dd15df5813cfab5bc8e82b13a'),
        'after': ('100644', '931978e3b22eae6a710e26d72419a235216b5179'),
        'test': 'tests/recovery-gallery-storage.cjs',
        'test_blob': ('100644', '931978e3b22eae6a710e26d72419a235216b5179'),
    },
    'tests/main-v4-concurrent-engine-recovery.cjs': {
        'before': None,
        'after': ('100644', 'bea24531013aebae6612cb40c4fc0037c45f4ef5'),
        'test': 'tests/main-v4-concurrent-engine-recovery.cjs',
        'test_blob': ('100644', 'bea24531013aebae6612cb40c4fc0037c45f4ef5'),










    },
    'tests/main-v4-lens-viewport-coverage.cjs': {
        'before': None,
        'after': ('100644', 'd95059e54d0737074b0a7f3d2e059492534fe74f'),
        'test': 'tests/main-v4-lens-viewport-coverage.cjs',
        'test_blob': ('100644', 'd95059e54d0737074b0a7f3d2e059492534fe74f'),










    },
    'tests/main-v4-visual-upload-recovery.cjs': {
        'before': None,
        'after': ('100644', 'b86dbffcef831585802e3fb2b185ea9c778b71b0'),
        'test': 'tests/main-v4-visual-upload-recovery.cjs',
        'test_blob': ('100644', 'b86dbffcef831585802e3fb2b185ea9c778b71b0'),










    },
    'tests/main-v4-upload-evidence.cjs': {
        'before': None,
        'after': ('100644', 'da488da232c05f5c1b19de0c72a6f66acc6133f1'),
        'test': 'tests/main-v4-upload-evidence.cjs',
        'test_blob': ('100644', 'da488da232c05f5c1b19de0c72a6f66acc6133f1'),










    },
    '.github/workflows/jingsou-m144-regression.yml': {
        'before': ('100644', 'ea95440a59c6a97c71ad97eda5d09ef45d5b97ad'),
        'after': ('100644', 'dd6d1a28c586996dc191f7213450fdb767603513'),
        'test': 'tests/m144-workflow-single-trigger.cjs',
        'test_blob': ('100644', 'e1f8a1acce3987d26ca0b16b97abd8e0076b8812'),










    },
    '.github/workflows/main-v4-initial-admission.yml': {
        'before': ('100644', '2b8219d55d0b491a8c5c33c56a426c5703adb8ad'),
        'after': ('100644', 'a3367a26514c8f7b2d154b832f49f3a89c19b5eb'),
        'tests': [
            {'path': 'tests/main-v4-upload-file-identity-chromium.py', 'blob': ('100644', 'd2b113aebeca31b6d41096c585899168c8278688')},
            {'path': 'tests/m149-yandex-97-hardening.py', 'blob': ('100644', 'd14afb70cf9454cbf727b0941570581bd9cd1611')},
            {'path': 'tests/m149-yandex-97-manifest-preparation.py', 'blob': ('100644', 'f470a8a3818eab6fc93317746ec4504d6b17aa60')},
            {'path': 'tests/yandex-tr-97case-replay-validator.py', 'blob': ('100644', '2eeff6ebf31f5143160c9b2b35366bf247ec217c')},
            {'path': 'tests/host-scope-icon-dom.py', 'blob': ('100644', 'e3f4081af754d98b4bc2c34e3edca31e0d71bce0')},
            {'path': 'tests/host-bug008-brand-dom.py', 'blob': ('100644', '9b7dd07b1c07380bc1af8ccdf24297a3a6be3b8c')},
            {'path': 'tests/main-v4-retry-final-write-fence.cjs', 'blob': ('100644', '7a36e874b4f7308783d38743bd4f6b7264b7dd90')},
            {'path': 'tests/download-disk-evidence.cjs', 'blob': ('100644', '134199cc96278619717f62dbfd6db849838e7477')},
            {'path': 'tests/multi-engine-task-runtime.cjs', 'blob': ('100644', 'd851b3121374b24120c3baac8fd8bfc2c1dc1881')},
            {'path': 'tests/main-v4-reverse-engine-order-sync.cjs', 'blob': ('100644', 'cefefc20518a30e2cdf0cf092f2ec8894c252054')},
            {'path': 'tests/main-v4-gallery-keyword-learner-joint.cjs', 'blob': ('100644', 'adaa767adb98942842cf7e13d908f5306639c1f5')},
            {'path': 'tests/main-v4-engine-gestures.cjs', 'blob': ('100644', 'fa7157f53510f6699a1d550542d3b8d42be66d2f')},
            {'path': 'tests/m-nine-gap.cjs', 'blob': ('100644', '0e438ab6a0edaa0b32f4a2d7b27eb817039b52f7')},
            {'path': 'tests/main-v4-gallery-second-search-session.cjs', 'blob': ('100644', 'b56b4ada483fb4c7c23f628ac136a1f37df1c4b1')},
            {'path': 'tests/main-v4-historical-gallery-keyword.cjs', 'blob': ('100644', '53fd23f0df84a487a1575f87b96bf622f2fffb87')},
            {'path': 'tools/a1-resource-catalog-audit.cjs', 'blob': ('100644', '6e5c351ed8f4801c50cc5d853d70a81529894d5b')},
            {'path': 'tests/main-v4-gallery-source-console-catalog.cjs', 'blob': ('100644', '692e45ba33df904dff07bc2411badaaea3a1d350')},
            {'path': 'tests/main-v4-engine-open-publisher-joint.cjs', 'blob': ('100644', '1c4d1dc03b18b89edb8afb01a3b1dbbe4ae1b8b9')},
            {'path': 'tests/main-v4-historical-gallery-keyword.cjs', 'blob': ('100644', '53fd23f0df84a487a1575f87b96bf622f2fffb87')},
            {'path': 'tests/a3-settings-group-migration.cjs', 'blob': ('100644', 'cb4c5f1e2f7101f5e5169403c40d549f15929237')},
            {'path': 'tests/a5-two-domain-task-chain.cjs', 'blob': ('100644', 'a369f5b2a2b67dc1c9449fa961515a3fa9173126')},
],










    },
    'resource/hub.js': {
        'before': ('100644', 'd8ae80b092035bbdf2cd367c526b756da2839170'),
        'after': ('100644', '8a856020c767e8b0923db31577c4416a0a11f192'),
        'tests': [
            {'path': 'tests/main-v4-bookmark-dispatch-current-joint.cjs', 'blob': ('100644', '2b9b5650c9e23ed829ba27367b06b6772fdbed3a')},
            {'path': 'tests/main-v4-learner-toolbar-dom.py', 'blob': ('100644', 'b451228eee942367cea95e05ad00c02911525457')},
        ],










    },
    'tests/main-v4-bookmark-gallery-bridge-dom.py': {
        'before': None,
        'after': ('100644', 'ecea5ec5829e9ff2d1a699e562391070a62b8fd2'),
        'test': 'tests/main-v4-bookmark-gallery-bridge-dom.py',
        'test_blob': ('100644', 'ecea5ec5829e9ff2d1a699e562391070a62b8fd2'),










    },
    'workspace-registry-status.js': {
        'before': ('100644', 'ad015f031afe0b63fb02c46974a98a36a2be4fa3'),
        'after': ('100644', 'caf4f738c1f3223d7e32a42dae06b319db189c92'),
        'tests': [{'path': 'tests/v4-workspace-integration.cjs', 'blob': ('100644', 'f9c45b77350a43706534b4b9abccb02deb2d0fbb')}],
    },
    'tests/v4-workspace-integration.cjs': {
        'before': ('100644', '23e2a01bb8e62de052a138be91174c5fb903cd10'),
        'after': ('100644', 'f9c45b77350a43706534b4b9abccb02deb2d0fbb'),
        'test': 'tests/v4-workspace-integration.cjs',
        'test_blob': ('100644', 'f9c45b77350a43706534b4b9abccb02deb2d0fbb'),










    },
    'tests/bookmark-browser-hub-dom.py': {
        'before': ('100644', 'ef99635cad0ab92745415ae1f7973d256cd109eb'),
        'after': ('100644', 'c4bd7130b9d98b0a2f454d17401a8b5f6ecfce0d'),
        'test': 'tests/bookmark-browser-hub-dom.py',
        'test_blob': ('100644', 'c4bd7130b9d98b0a2f454d17401a8b5f6ecfce0d'),










    },
    'resource/hub.html': {
        'before': ('100644', 'b52fcec9f2751cfb0037c5135fd96da25bd9b421'),
        'after': ('100644', '1681e660f7308609f2ab3a1575c554507a5020db'),
        'test': 'tests/bookmark-browser-hub-dom.py',
        'test_blob': ('100644', 'c4bd7130b9d98b0a2f454d17401a8b5f6ecfce0d'),










    },
    'adapters/visual-entry.js': {
        'before': ('100644', '4fc4cdbf9ff2e3dba54c6e5663112ccdad507dbd'),
        'after': ('100644', '3bae567c913f817ca91e0a434091b4f4eeef5724'),
        'tests': [
            {'path': 'tests/main-v4-yandex-entry-ambiguity-dom.py', 'blob': ('100644', '0fb4a5842b84cf277dee3d5e14f897a8d828d843')},
            {'path': 'tests/main-v4-visual-entry-completeness.cjs', 'blob': ('100644', 'b1802d9f67ef78cbc3be7feb744881a605a8cc5f')},
            {'path': 'tests/v4-workspace-integration.cjs', 'blob': ('100644', 'f9c45b77350a43706534b4b9abccb02deb2d0fbb')},
            {'path': 'tests/main-v4-upload-evidence.cjs', 'blob': ('100644', 'da488da232c05f5c1b19de0c72a6f66acc6133f1')},
            {'path': 'tests/google-region-policy.cjs', 'blob': ('100644', 'adf18d8405e650361ad0d8737102c4381c1eedf9')},
            {'path': 'tests/main-v4-visual-upload-recovery.cjs', 'blob': ('100644', 'b86dbffcef831585802e3fb2b185ea9c778b71b0')},
            {'path': 'tests/yandex-kz-visual-entry.cjs', 'blob': ('100644', '824bd4466776f6e4f1e929c53ce4e1bd36b208c9')},
        ],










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
        'after': ('100644', 'e2c39db5a81b4c438434c17427f871c8813e7eae'),
        'test': 'tests/wf-learned-upload-gallery.cjs',
        'test_blob': ('100644', 'e2c39db5a81b4c438434c17427f871c8813e7eae'),










    },
    'tests/bml-gallery-document-recovery.cjs': {
        'before': ('100644', 'c4441df983002ffeab989e06c293ee88e1061276'),
        'after': ('100644', '497ec2716b56009fa546e09e82eeab254d709b35'),
        'test': 'tests/main-v4-runtime-cleanup-boundary.cjs',
        'test_blob': ('100644', '5ed5af8a1a5466a713c8194f12b372570c9bbbca'),










    },
    'selection.js': {
        'before': ('100644', '03fe2221e229bf378726d6f428cc1484547306c5'),
        'after': ('100644', '6e8592a219d1d417454463f1624841e22be088cc'),
        'tests': [
            {'path': 'tests/main-v4-area-selection-pointer.cjs', 'blob': ('100644', '14641fc516efd1cf8facddb5b58858f7a675e7aa')},
        ],










    },
    'adaptive-search-scheduler.js': {
        'before': ('100644', 'fc9333c3772a5a618feb0d2e84d7d7559ede39ab'),
        'after': ('100644', 'fb17883844c3a3db9268206f2fdb0c003b45c3f8'),
        'tests': [
            {'path': 'tests/global-search-task-manager.cjs', 'blob': ('100644', '6dfb4c6924a95c46f44991f3a6693aff93ca22ba')},
            {'path': 'tests/engine-run-manager.cjs', 'blob': ('100644', 'df54d7c15718cf9187f9da53d1c1cc773fdaa113')},
        ],
    },
    'multi-engine-task-runtime.js': {
        'before': None,
        'after': ('100644', '963599d053d2e385eae6e48528c457de2400a086'),
        'tests': [{'path': 'tests/multi-engine-task-runtime.cjs', 'blob': ('100644', 'd851b3121374b24120c3baac8fd8bfc2c1dc1881')}],
    },
    'tests/multi-engine-task-runtime.cjs': {
        'before': None,
        'after': ('100644', 'd851b3121374b24120c3baac8fd8bfc2c1dc1881'),
        'test': 'tests/multi-engine-task-runtime.cjs',
        'test_blob': ('100644', 'd851b3121374b24120c3baac8fd8bfc2c1dc1881'),
    },
    'task-db.js': {
        'before': ('100644', 'e8127b339412e669934ca6483f962e26b6d51697'),
        'after': ('100644', '8f03f78ade527d85e4908d3d6e695e281b7b9420'),
        'tests': [
            {'path': 'tests/main-v4-concurrent-engine-recovery.cjs', 'blob': ('100644', 'bea24531013aebae6612cb40c4fc0037c45f4ef5')},
        ],
    },
    'persistent-task-queue.js': {
        'before': ('100644', '3d68fede047a0c64abb247af3dc50dc92fa0beb6'),
        'after': ('100644', '42d32185a6bd8679b1647348ffd238807d571f78'),
        'tests': [
            {'path': 'tests/main-v4-retry-final-write-fence.cjs', 'blob': ('100644', '7a36e874b4f7308783d38743bd4f6b7264b7dd90')},
            {'path': 'tests/m148-learned-upload-rule-productization.cjs', 'blob': ('100644', '9f985f6d2103d96d4f5e2f057c7db92c3be4939f')},
            {'path': 'tests/main-v4-concurrent-engine-recovery.cjs', 'blob': ('100644', 'bea24531013aebae6612cb40c4fc0037c45f4ef5')},
            {'path': 'tests/m150-photo-batch-recovery.cjs', 'blob': ('100644', '7313d2a86d9458f06ce6140751b0684bac951300')},
            {'path': 'tests/main-v4-legacy-187ed1f2.cjs', 'blob': ('100644', 'a7dba7f9455e9618ea2058aab222d994c4148613')},
        ],
    },
    'tasks.html': {
        'before': ('100644', 'ae92620e39e2cd2b67a2c1f9e5843d0f1c168f27'),
        'after': ('100644', '84b4481c341722e57e44378e1ec22e7f72676e18'),
        'tests': [
            {'path': 'tests/main-v4-task-download-chain.cjs', 'blob': ('100644', 'acc09cf0e390fce18a26ee39c7311014b6ec5911')},
        ],
    },
    'tasks.js': {
        'before': ('100644', '07bed389d1210386983e4cb16ffb95aaebd67aed'),
        'after': ('100644', 'fc6bf3d9109f86c7ec4195160b2c4c41046b4387'),
        'tests': [
            {'path': 'tests/main-v4-task-download-chain.cjs', 'blob': ('100644', 'acc09cf0e390fce18a26ee39c7311014b6ec5911')},
            {'path': 'tests/main-v4-retry-final-write-fence.cjs', 'blob': ('100644', '7a36e874b4f7308783d38743bd4f6b7264b7dd90')},
            {'path': 'tests/main-v4-gallery-retry-generation.cjs', 'blob': ('100644', 'a112ed1ba396243ea01ff9faa227c117cc8d02ac')},
        ],
    },
    'background.js': {
        'before': ('100644', 'fdf90dec1aa02e2dce398a020fa34da8ce60963f'),
        'after': ('100644', '075185ec1f72f3598263d8ce6c7f69f7d2027d83'),
        'tests': [
            {'path': 'tests/wf-learned-upload-gallery.cjs', 'blob': ('100644', 'e2c39db5a81b4c438434c17427f871c8813e7eae')},
            {'path': 'tests/main-v4-retry-original-group.cjs', 'blob': ('100644', 'd5bd1f369eec7b9c3cd028d1571ee5e3d383a19f')},
            {'path': 'tests/yandex-kz-dual-engine-contract.cjs', 'blob': ('100644', '5c5f8193d7e586437328663865690dd12dbf5d9f')},
            {'path': 'tests/bug014-f4-permission.cjs', 'blob': ('100644', '0774dc71f5c01ad53de9389c44a424988f727239')},
            {'path': 'tests/gallery-patch6-behavior.cjs', 'blob': ('100644', '7f07809ecea0a1f2ee98aa976279b338478b6158')},
            {'path': 'tests/main-v4-pinterest-continuation-performance.cjs', 'blob': ('100644', '84a0c3fd433eb3a1e7a747a9a9f35254bd7e62c9')},
            {'path': 'tests/wf-shopify-upload-result-fence.cjs', 'blob': ('100644', '90d39a8b3d6319c6aa24d920457612af14a73a1a')},
            {'path': 'tests/wf-upload-document-receipt.cjs', 'blob': ('100644', '377a36ffda847d2613b9a4ce82b8a22ffef1ceaf')},
            {'path': 'tests/m146-yandex-tr-and-visual-picker-contract.cjs', 'blob': ('100644', '14dbf22cf0fb62d6dfb0ae6262cd496c07216c93')},
            {'path': 'tests/page-image-extraction.cjs', 'blob': ('100644', 'b62d20fc6fc0823f0162dbce0eb0f27e2c08a144')},
            {'path': 'tests/google-image-source-gallery-chain.cjs', 'blob': ('100644', '7e2b5772d7ecd72e6670e3f04ab8cd3fc47508b4')},
            {'path': 'tests/google-region-policy.cjs', 'blob': ('100644', 'adf18d8405e650361ad0d8737102c4381c1eedf9')},
            {'path': 'tests/cross-engine-source-provenance.cjs', 'blob': ('100644', '57b84d5432a8a18ca7498a1cfd1031b792996d7d')},
            {'path': 'tests/ad-chromium-page-extraction.py', 'blob': ('100644', 'd3d2b76e1dab19956f1df92d8af25ce640fd2c27')},

            {'path': 'tests/main-v4-bing-google-context-recovery.cjs', 'blob': ('100644', '3d48ed9b77ca9ddf003025287ee24729d3786f9a')},
            {'path': 'tests/main-v4-batch-engine-dedup.cjs', 'blob': ('100644', 'a4e6d23feff517cba21266ef092bcdf5f52ebc6a')},
            {'path': 'tests/global-search-task-manager.cjs', 'blob': ('100644', '6dfb4c6924a95c46f44991f3a6693aff93ca22ba')},
            {'path': 'tests/main-v4-retry-final-write-fence.cjs', 'blob': ('100644', '7a36e874b4f7308783d38743bd4f6b7264b7dd90')},
            {'path': 'tests/main-v4-gallery-retry-generation.cjs', 'blob': ('100644', 'a112ed1ba396243ea01ff9faa227c117cc8d02ac')},
            {'path': 'tests/main-v4-concurrent-engine-recovery.cjs', 'blob': ('100644', 'bea24531013aebae6612cb40c4fc0037c45f4ef5')},
            {'path': 'tests/cross-module-storage-download-regression.cjs', 'blob': ('100644', '6de5337b4902bbb52e317dcfc38d7fc82a1c93e7')},
            {'path': 'tests/v4-r13-extraction-dom.py', 'blob': ('100644', '13a12bc31c54b11f129a04f98b2fbc6b56a4879d')},
            {'path': 'tests/main-v4-custom-dispatch-lifecycle-joint.cjs', 'blob': ('100644', 'a467625b0ed3c002f8feabb8bdca2286d9b48ded')},
            {'path': 'tests/main-v4-search-never-auto-download.cjs', 'blob': ('100644', '9c5a83d0a74c513bd8141e2b24ca6ea31fa7d5fd')},
            {'path': 'tests/ad-original-collector-runtime.cjs', 'blob': ('100644', '9095b7a860730060acc23b6e52756d5b7c5822f2')},
            {'path': 'tests/r15-s61-upload-replay.cjs', 'blob': ('100644', '6633d127d372bf5b1192db6d9693ab085857edf8')},
            {'path': 'tests/recovery-r15-integration.cjs', 'blob': ('100644', '2331677f94631c14dc3ca026ab8092929c99bac3')},
            {'path': 'tests/continuation-stop-before-storage.cjs', 'blob': ('100644', '76c3824e14840351da65bf286f7d5605685398cc')},
            {'path': 'tests/gallery-patch6-behavior.cjs', 'blob': ('100644', '7f07809ecea0a1f2ee98aa976279b338478b6158')},
            {'path': 'tests/main-v4-gallery-close-reopen.cjs', 'blob': ('100644', 'c855ec0e45ec8a97a511d751306f9fab7a4601a9')},
            {'path': 'tests/main-v4-gallery-writer-generation-alias.cjs', 'blob': ('100644', '8acebd01ed4ebb7f0147ed0b5052c86e7dd43394')},
            {'path': 'tests/main-v4-live-failure-generation.cjs', 'blob': ('100644', 'fddb008266ac0c32c41e708ae407afaa4fc37a3e')},
            {'path': 'tests/main-v4-live-publish-generation.cjs', 'blob': ('100644', '33403fc597d5425d6faf04d6b6db9e898624a9bf')},
            {'path': 'tests/main-v4-legacy-a35eb3a2.cjs', 'blob': ('100644', 'd864d146b2a692f756b70e525215393b98615729')},
            {'path': 'tests/main-v4-legacy-bf199538.cjs', 'blob': ('100644', 'f1636f7a9f905ca636af10f00d7dc141b801df0e')},
            {'path': 'tests/google-image-source-provenance.cjs', 'blob': ('100644', '25c4d226fac8558ba7de682fdf4a873bbeafbe2a')},
            {'path': 'tests/main-v4-visual-upload-recovery.cjs', 'blob': ('100644', 'b86dbffcef831585802e3fb2b185ea9c778b71b0')},
                    {'path': 'tests/multi-engine-task-runtime.cjs', 'blob': ('100644', 'd851b3121374b24120c3baac8fd8bfc2c1dc1881')},
            {'path': 'tests/diagnostic-bugchain.cjs', 'blob': ('100644', '9f6201ea74644e59c83b44bdb66988359dbc4e15')},
            {'path': 'tests/a5-two-domain-task-chain.cjs', 'blob': ('100644', 'a369f5b2a2b67dc1c9449fa961515a3fa9173126')},
],










    },
    'gallery-retry-queue.js': {
        'before': None,
        'after': ('100644', 'fe35bf26b0d8f509d121f33a32a3a34fffd526a0'),
        'tests': [
            {'path': 'tests/gallery-retry-queue.cjs', 'blob': ('100644', '9c3bc3a0518ad0f73d47d8c0924e7092adddd3a8')},
        ],
    },
    'gallery.js': {
        'before': ('100644', 'cb7ac386f06c784f64c24c606bf5c7eeb70e4a21'),
        'after': ('100644', '28a4ef622cc4e728871aa510994457af729e5f5b'),
        'tests': [
            {'path': 'tests/main-v4-task-download-chain.cjs', 'blob': ('100644', 'acc09cf0e390fce18a26ee39c7311014b6ec5911')},
            {'path': 'tests/gallery-patch6-behavior.cjs', 'blob': ('100644', '7f07809ecea0a1f2ee98aa976279b338478b6158')},
            {'path': 'tests/main-v4-gallery-filter-diagnostics.cjs', 'blob': ('100644', 'b11845efb89b66373d66992452f94d6dedd65452')},
            {'path': 'tests/main-v4-historical-gallery-byte-sort.cjs', 'blob': ('100644', '0778f4f7995fe55d3dc37ad7f8386bd8a1c97372')},
            {'path': 'tests/m146-yandex-tr-and-visual-picker-contract.cjs', 'blob': ('100644', '14dbf22cf0fb62d6dfb0ae6262cd496c07216c93')},
            {'path': 'tests/main-v4-gallery-14-action-joint.cjs', 'blob': ('100644', 'b63a94fa318ddbbf5187af90283b00fb9dc777bb')},
            {'path': 'tests/main-v4-engine-open-publisher-joint.cjs', 'blob': ('100644', '1c4d1dc03b18b89edb8afb01a3b1dbbe4ae1b8b9')},
            {'path': 'tests/main-v4-gallery-source-console-catalog.cjs', 'blob': ('100644', '692e45ba33df904dff07bc2411badaaea3a1d350')},
            {'path': 'tests/m150-photo-batch-recovery.cjs', 'blob': ('100644', '7313d2a86d9458f06ce6140751b0684bac951300')},
            {'path': 'tests/main-v4-product-download-context.cjs', 'blob': ('100644', '82f6c1e89b0f33255f7a91459dcd5d75cbe5bca5')},
            {'path': 'tests/page-image-details.cjs', 'blob': ('100644', '809bf25792c2a379943f7c83471da9cec1e6d62c')},
            {'path': 'tests/gallery-retry-queue.cjs', 'blob': ('100644', '9c3bc3a0518ad0f73d47d8c0924e7092adddd3a8')},
            {'path': 'tests/google-region-policy.cjs', 'blob': ('100644', 'adf18d8405e650361ad0d8737102c4381c1eedf9')},
            {'path': 'tests/main-v4-reverse-engine-order-sync.cjs', 'blob': ('100644', 'cefefc20518a30e2cdf0cf092f2ec8894c252054')},
            {'path': 'tests/main-v4-gallery-keyword-learner-joint.cjs', 'blob': ('100644', 'adaa767adb98942842cf7e13d908f5306639c1f5')},
            {'path': 'tests/main-v4-engine-gestures.cjs', 'blob': ('100644', 'fa7157f53510f6699a1d550542d3b8d42be66d2f')},
            {'path': 'tests/m-nine-gap.cjs', 'blob': ('100644', '0e438ab6a0edaa0b32f4a2d7b27eb817039b52f7')},
            {'path': 'tests/host-scope-icon-dom.py', 'blob': ('100644', 'e3f4081af754d98b4bc2c34e3edca31e0d71bce0')},
            {'path': 'tests/host-bug008-brand-dom.py', 'blob': ('100644', '9b7dd07b1c07380bc1af8ccdf24297a3a6be3b8c')},
            {'path': 'tests/main-v4-gallery-second-search-session.cjs', 'blob': ('100644', 'b56b4ada483fb4c7c23f628ac136a1f37df1c4b1')},
            {'path': 'tests/main-v4-historical-gallery-keyword.cjs', 'blob': ('100644', '53fd23f0df84a487a1575f87b96bf622f2fffb87')},
                    {'path': 'tests/a5-two-domain-task-chain.cjs', 'blob': ('100644', 'a369f5b2a2b67dc1c9449fa961515a3fa9173126')},
],
    },
    'gallery-fusion-v3.js': {
        'before': ('100644', '60bf50dedf3b6919439112c4398b4dbbb58996ab'),
        'after': ('100644', '8e9f0710fc13648287a3d76e664aed3af111a8e5'),
        'tests': [
            {'path': 'tests/visual-score-v3.cjs', 'blob': ('100644', 'c0817d6ccf7b139c2908bcf6b61bffdcc4373c2f')},
        ],
    },
    'visual-score.js': {
        'before': ('100644', '96bb44de000843cf83a9b326cfac1b65da6ed0d9'),
        'after': ('100644', '4d1a010a7d626c00f6ce13ad8a3141ee58c512f3'),
        'tests': [
            {'path': 'tests/visual-score-v3.cjs', 'blob': ('100644', 'c0817d6ccf7b139c2908bcf6b61bffdcc4373c2f')},
        ],
    },
    'gallery-hd-rules.js': {
        'before': ('100644', '98e321184bbe7ec0acd36ec408e915bfd726e06a'),
        'after': ('100644', 'f065f87360a3f58eedb932ba4e405ee33cb4fe6d'),
        'tests': [
            {'path': 'tests/visual-score-v3.cjs', 'blob': ('100644', 'c0817d6ccf7b139c2908bcf6b61bffdcc4373c2f')},
            {'path': 'tests/v4-abcd-r6.cjs', 'blob': ('100644', '35d232199006edb825e61ae749e438c5e07dd6f8')},
        ],
    },
    'tests/v3-final-evidence-scope.cjs': {
        'before': ('100644', 'cc6a9ffa64bd44338815cc94c05008e9c64cf102'),
        'after': ('100644', 'dece15675c64a8ae53a1421ea347df9230a88a51'),
        'test': 'tests/v3-final-evidence-scope.cjs',
        'test_blob': ('100644', 'dece15675c64a8ae53a1421ea347df9230a88a51'),
    },
    'resource/bookmark-dispatch.js': {
        'before': ('100644', '8aec9f9d138b165f7818709deb57425ca889d919'),
        'after': ('100644', 'f7effdd32aa1c23b7ee0fbc1795557b2bac99df8'),
        'test': 'tests/main-v4-bookmark-plan-integrity.cjs',
        'test_blob': ('100644', '8bdd61a94ce3c607a3e5cc513bb8f9b20e9c1044'),










    },
    'visual-v4/manual-result-learner-bridge.js': {
        'before': ('100644', '504fa05bbf40a7dd0799888f4bff0e37d657e9dc'),
        'after': ('100644', '6454661b5addc6f32eafbec4f17a27b8cb4ee925'),
        'test': 'tests/main-v4-manual-grant-integrity.cjs',
        'test_blob': ('100644', 'ef1c5e0217a1de659678840ac8d362fab63b4ae3'),










    },
    'gallery-quality.js': {
        'before': ('100644', '4ff57c808059724e4e4c5c0a3f2bb752ccfd4735'),
        'after': ('100644', '348e6741c4316ed71a64e73fd15fdd11c342b002'),
        'test': 'tests/main-v4-m151-identity-compat.cjs',
        'test_blob': ('100644', 'bbe68127d8b23aed3930fdcfd95589c17c892a71'),
        'tests': [
            {'path': 'tests/main-v4-m151-identity-compat.cjs', 'blob': ('100644', 'bbe68127d8b23aed3930fdcfd95589c17c892a71')},
            {'path': 'tests/main-v4-gallery-retry-generation.cjs', 'blob': ('100644', 'a112ed1ba396243ea01ff9faa227c117cc8d02ac')},
            {'path': 'tests/m148-photo-evidence-sync.cjs', 'blob': ('100644', 'be9eba02e75b0b1efe1c55d247f158435e4ab3ab')},
        ],










    },
    'gallery-pixels-v3.js': {
        'before': ('100644', '098cd765f78908fc70faec87e117d063d58da8de'),
        'after': ('100644', '20b335f63b2e7f0700092f6ba6d5ee7f6204ebe7'),
        'test': 'tests/v3-alpha7-9.cjs',
        'test_blob': ('100644', 'bb9cf182ca495019d29c2d2b2cb1831ea74a2a7c'),










    },
    'resource/identity-migration.js': {
        'before': None,
        'after': ('100644', '88aaadfcefa0a1a60b505a05137f3b0df180e4b7'),
        'test': 'tests/main-v4-migration-lock-rollback.cjs',
        'test_blob': ('100644', 'b7222b5b717ccaa6f0b056fcd8893b268871a010'),










    },
    'resource/photo-evidence-reconcile.js': {
        'before': None,
        'after': ('100644', '33f9e3b7fe21d304e51f4bdb8be7c585300cf901'),
        'test': 'tests/main-v4-m151-identity-compat.cjs',
        'test_blob': ('100644', 'bbe68127d8b23aed3930fdcfd95589c17c892a71'),










    },
    'resource/learner.css': {
        'before': ('100644', 'ee7af83849a5afd4027a9d4eb07971df1492149e'),
        'after': ('100644', '5b3b1cd70f2d3650eda0951662410fe61aec93b4'),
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
        'after': ('100644', 'a5746d91fa7328593e83b9c772bffb0e56d7615b'),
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
        'after': ('100644', 'c82354c9e30a92406b4138c92d63282c1629418e'),
        'test': 'tests/m148-yandex-tr-recovery-gallery-contract.cjs',
        'test_blob': ('100644', 'c82354c9e30a92406b4138c92d63282c1629418e'),










    },
    'tests/104-engine-catalog-parity.cjs': {
        'before': ('100644', 'b914c30a1fe44fffd6ea1d2d6ab50d6d05b5f06d'),
        'after': ('100644', '7d124f8a98b6e5c1a5b1e56cce89af28f5a9f4ce'),
        'test': 'tests/104-engine-catalog-parity.cjs',
        'test_blob': ('100644', '7d124f8a98b6e5c1a5b1e56cce89af28f5a9f4ce'),










    },
    'adapters/read-recovery.js': {
        'before': ('100644', 'bf961a73d0b464347032187ebbb2dfbfa0e1eb36'),
        'after': ('100644', '8b9db70ceb5aa90931314a5d96a5a3ad2c4e960b'),
        'tests': [
            {'path': 'tests/main-v4-bing-google-context-recovery.cjs', 'blob': ('100644', '3d48ed9b77ca9ddf003025287ee24729d3786f9a')},
            {'path': 'tests/main-v4-export-filename-contract.cjs', 'blob': ('100644', '06dd9e945b24d3ac59293955f520e82140919020')},
        ],










    },
    'selected-image-preparer.js': {
        'before': ('100644', '865c1bd51b58a4fbaaf08e02863b6436b851ed0c'),
        'after': ('100644', '2aace2c1bb5121231a85ef8612372aa3b06ba006'),
        'test': 'tests/main-v4-selected-image-preparer-dimensions.cjs',
        'test_blob': ('100644', '0b3fae338c7ab1417eef04bf75da1445556ce753'),










    },
    'gallery-cross-engine.js': {
        'before': ('100644', '01aa0e9e573468d0c7b826366c2f3e8c8ffe1c1c'),
        'after': ('100644', '3e5d7ea65d24064345bfb153942519a774fb4581'),
        'test': 'tests/v3-alpha4-6.cjs',
        'test_blob': ('100644', 'ea868eef64975102b553b52c5fd6c319e0e7ad0a'),










    },
    'tests/v3-alpha4-6.cjs': {
        'before': ('100644', 'b9f1ae783976dd38892903b5787606b056946089'),
        'after': ('100644', 'ea868eef64975102b553b52c5fd6c319e0e7ad0a'),
        'test': 'tests/v3-alpha4-6.cjs',
        'test_blob': ('100644', 'ea868eef64975102b553b52c5fd6c319e0e7ad0a'),










    },
    'tests/ad-image-input-gallery-sync.cjs': {
        'before': ('100644', 'e6188260decc5fd754172be0f7c7a11c88a13e91'),
        'after': ('100644', '84f2084e9cb1715ed85fe41567b1f2fd80d00589'),
        'test': 'tests/main-v4-selected-image-preparer-dimensions.cjs',
        'test_blob': ('100644', '0b3fae338c7ab1417eef04bf75da1445556ce753'),










    },
    'tests/m-recovery-and-image-observation.cjs': {
        'before': ('100644', 'bef1e8c0cf335d9cbab212c96cc844b316be8a8d'),
        'after': ('100644', '88b88d26a11f8dae496513945604f26ac24acea5'),
        'test': 'tests/main-v4-bing-google-context-recovery.cjs',
        'test_blob': ('100644', '3d48ed9b77ca9ddf003025287ee24729d3786f9a'),










    },

    'tests/main-v4-gallery-second-search-session.cjs': {
        'before': None,
        'after': ('100644', 'b56b4ada483fb4c7c23f628ac136a1f37df1c4b1'),
        'test': 'tests/main-v4-gallery-second-search-session.cjs',
        'test_blob': ('100644', 'b56b4ada483fb4c7c23f628ac136a1f37df1c4b1'),










    },
    'tests/main-v4-upload-file-identity.cjs': {
        'before': None,
        'after': ('100644', 'c581f202472869866b47f2534c134fdb895bdaba'),
        'test': 'tests/main-v4-upload-file-identity.cjs',
        'test_blob': ('100644', 'c581f202472869866b47f2534c134fdb895bdaba'),










    },
    'tests/main-v4-upload-file-identity-chromium.py': {
        'before': None,
        'after': ('100644', 'd2b113aebeca31b6d41096c585899168c8278688'),
        'test': 'tests/main-v4-upload-file-identity-chromium.py',
        'test_blob': ('100644', 'd2b113aebeca31b6d41096c585899168c8278688'),










    },

    'engine-registry.js': {
        'before': ('100644', '7edb282174a26b806fc050aede00932e0be9856c'),
        'after': ('100644', '238540c3b33155b6c446f8a218ca134b121c7cce'),
        'tests': [
            {'path': 'tests/engine-registry.cjs', 'blob': ('100644', 'e51fca7559b06384d1f10a273eca8859be82938f')},
            {'path': 'tests/a3-settings-group-migration.cjs', 'blob': ('100644', 'cb4c5f1e2f7101f5e5169403c40d549f15929237')},
        ],










    },
    'imu-discovery.js': {
        'before': ('100644', '7a997c1dc1aca411b876a527cf35d63a0943a693'),
        'after': ('100644', '3183d5dc41dc2a414b577322466c9b9105e97ece'),
        'tests': [
            {'path': 'tests/v4-imu-discovery.cjs', 'blob': ('100644', '92360e4cb2eb56276cdca6fde51a561e1c366ec2')},
            {'path': 'tests/v4-abcd-r6.cjs', 'blob': ('100644', '35d232199006edb825e61ae749e438c5e07dd6f8')},
            {'path': 'tests/v4-imu-discovery-dom.py', 'blob': ('100644', '98ff8b5c7efce7de2134d8058fa3e0873ffbaa80')},
            {'path': 'tests/m148d-104-engine-stage-matrix.cjs', 'blob': ('100644', '1e88621ed3029c1b056b3b3c579c05a5d2888137')},
        ],
    },
    'initial-site-config.js': {
        'before': ('100644', '6d69f4f13e9476e5652a6bfc6a53d25fdde9100e'),
        'after': ('100644', '35bcaee882ad0e39a68c85aafe500fc96b092b68'),
        'tests': [{'path': 'tests/104-engine-catalog-parity.cjs', 'blob': ('100644', '7d124f8a98b6e5c1a5b1e56cce89af28f5a9f4ce')}, {'path': 'tests/yandex-kz-dual-engine-contract.cjs', 'blob': ('100644', '5c5f8193d7e586437328663865690dd12dbf5d9f')}            {'path': 'tests/a3-settings-group-migration.cjs', 'blob': ('100644', 'cb4c5f1e2f7101f5e5169403c40d549f15929237')},
],










    },
    'search-engine-capabilities.js': {
        'before': ('100644', 'f173c77010b85f6b13c91737bd6f6229132c6e9a'),
        'after': ('100644', '05350630d4b61c234a08c56a5b88e6db9b2bc406'),
        'test': 'tests/ad-formal-mode-bisect.cjs',
        'test_blob': ('100644', '46181ddf2fdd9384eab3b46ad4dba59940d9cc4c'),










    },
    'visual-v4/formal-bridge.js': {
        'before': ('100644', '75dcc97ef69ad90affd060ac97444dd61becc771'),
        'after': ('100644', '15bef1aec59444869eb6b6153193ca5455b6ea9f'),
        'test': 'tests/r15-s62-lab-formal-bridge.cjs',
        'test_blob': ('100644', 'fb8cbd3c4e1068f33e544bacd52b3ac93b399a38'),










    },
    'adapters/result-rules.js': {
        'before': ('100644', 'ed3bd7f99469fdc533f314b0314655d072164892'),
        'after': ('100644', 'cf7906fe4a9d0406f76f7a78ffe2725ea0ed74bb'),
        'test': 'tests/v4-feedback-r15-s43-engine-seeds.cjs',
        'test_blob': ('100644', '983a2547403e98ba2f01686a7c44bfbb9fe6def2'),










    },
    'adapters/upload-rules.js': {
        'before': ('100644', '302f240a1aa04bacacad00d98c06ae453308a65c'),
        'after': ('100644', 'e6efb6eba52856b49461628b67a895cbe6d1bf19'),
        'tests': [
            {'path': 'tests/yandex-upload-selector-evidence.cjs', 'blob': ('100644', '28c886b0bffb86dcd1b68b94fe9242a205ff33da')},
        ],










    },
    'tests/yandex-kz-visual-entry.cjs': {
        'before': ('100644', '5886be2f582e96a64596f3085eecfa1ebc4fd7c3'),
        'after': ('100644', '824bd4466776f6e4f1e929c53ce4e1bd36b208c9'),
        'test': 'tests/yandex-kz-visual-entry.cjs',
        'test_blob': ('100644', '824bd4466776f6e4f1e929c53ce4e1bd36b208c9'),










    },
    'tests/yandex-upload-selector-evidence.cjs': {
        'before': ('100644', '38e8db8085228fd47da14a73769928b56999dab2'),
        'after': ('100644', '28c886b0bffb86dcd1b68b94fe9242a205ff33da'),
        'test': 'tests/yandex-upload-selector-evidence.cjs',
        'test_blob': ('100644', '28c886b0bffb86dcd1b68b94fe9242a205ff33da'),










    },
    'tests/v4-feedback-r15-s43-engine-seeds.cjs': {
        'before': ('100644', '0e9d7543b82815015c63908a7f8da35aba1a5385'),
        'after': ('100644', 'e1417e8ee80c9267f93f4c9ad66defd922b6f731'),
        'test': 'tests/v4-feedback-r15-s43-engine-seeds.cjs',
        'test_blob': ('100644', '983a2547403e98ba2f01686a7c44bfbb9fe6def2'),










    },

    'tests/104-engine-runtime-coverage.cjs': {
        'before': ('100644', '4d285affaef32de8ae6092827a118e0da74d57ba'),
        'after': ('100644', 'c4c419990354fe9550d5e475703c861cdccf9f3e'),
        'test': 'tests/104-engine-runtime-coverage.cjs',
        'test_blob': ('100644', 'c4c419990354fe9550d5e475703c861cdccf9f3e'),










    },
    'tests/m148d-host-acceptance-ledger.cjs': {
        'before': ('100644', '0ae84cb95a352400bc72ca865766ec9227b4d3c1'),
        'after': ('100644', '5728341d42c1232f68a29945201380174c9a29bc'),
        'test': 'tests/m148d-host-acceptance-ledger.cjs',
        'test_blob': ('100644', '5728341d42c1232f68a29945201380174c9a29bc'),










    },
    'tests/r15-s62-lab-formal-bridge.cjs': {
        'before': ('100644', '612609bc89bb541ed02f13794664d362a41f96ed'),
        'after': ('100644', 'fb8cbd3c4e1068f33e544bacd52b3ac93b399a38'),
        'test': 'tests/r15-s62-lab-formal-bridge.cjs',
        'test_blob': ('100644', 'fb8cbd3c4e1068f33e544bacd52b3ac93b399a38'),










    },
    'tests/r15-s63-r09-r11-r12-csv-audit.cjs': {
        'before': ('100644', 'a1df5a831a4d93cfa917c45fecc3a7766084986e'),
        'after': ('100644', '4edb8418ecbd66991b461b30f0df8daff069cc90'),
        'test': 'tests/r15-s63-r09-r11-r12-csv-audit.cjs',
        'test_blob': ('100644', '4edb8418ecbd66991b461b30f0df8daff069cc90'),










    },
    'tests/main-v4-yandex-entry-ambiguity-dom.py': {
        'before': ('100644', '629240dc252a7baf20cf89c0e4476154133d43f1'),
        'after': ('100644', '0fb4a5842b84cf277dee3d5e14f897a8d828d843'),
        'test': 'tests/main-v4-yandex-entry-ambiguity-dom.py',
        'test_blob': ('100644', '0fb4a5842b84cf277dee3d5e14f897a8d828d843'),










    },

    'docs/M148D-104-ENGINE-AND-BUG22-HOST-ACCEPTANCE.csv': {
        'before': ('100644', '078d76d5a295556207be3e08bbedbbcd41a3830a'),
        'after': ('100644', '3ff91047a46098ae023c623104bcc8843dc45f82'),
        'test': 'tests/m148d-host-acceptance-ledger.cjs',
        'test_blob': ('100644', '5728341d42c1232f68a29945201380174c9a29bc'),










    },
    'docs/EF-G-105-engine-rule-matrix.csv': {
        'before': None,
        'after': ('100644', '0a477057f48224278fceabccf33610c464bc46f0'),
        'test': 'tests/yandex-kz-dual-engine-contract.cjs',
        'test_blob': ('100644', '5c5f8193d7e586437328663865690dd12dbf5d9f'),


    },
    'docs/M148D-105-ENGINE-EXECUTION-MATRIX.csv': {
        'before': None,
        'after': ('100644', 'e91ce8341b45b8bd203c38324a19c1daa6000bf4'),
        'test': 'tests/yandex-kz-dual-engine-contract.cjs',
        'test_blob': ('100644', '5c5f8193d7e586437328663865690dd12dbf5d9f'),


    },
    'docs/R09-R11-R12-105-engine-audit.csv': {
        'before': None,
        'after': ('100644', '57fd3bbdc4056ea9d20c3036e09d43d3d50178cf'),
        'test': 'tests/yandex-kz-dual-engine-contract.cjs',
        'test_blob': ('100644', '5c5f8193d7e586437328663865690dd12dbf5d9f'),


    },
    'tests/yandex-kz-dual-engine-contract.cjs': {
        'before': None,
        'after': ('100644', '5c5f8193d7e586437328663865690dd12dbf5d9f'),
        'test': 'tests/yandex-kz-dual-engine-contract.cjs',
        'test_blob': ('100644', '5c5f8193d7e586437328663865690dd12dbf5d9f'),


    },
    'tests/ad-formal-mode-bisect.cjs': {
        'before': ('100644', '78303abd6f4bfbcc83eae905206bbc647fb130b6'),
        'after': ('100644', '46181ddf2fdd9384eab3b46ad4dba59940d9cc4c'),
        'test': 'tests/ad-formal-mode-bisect.cjs',
        'test_blob': ('100644', '46181ddf2fdd9384eab3b46ad4dba59940d9cc4c'),

    },
    'tests/bm-l-cross-branch-integration.cjs': {
        'before': ('100644', 'bd8394b57ed9d68f7b918e781b5cff390e80f0d0'),
        'after': ('100644', 'f6c31434414988f121940546071e512777348e96'),
        'test': 'tests/bm-l-cross-branch-integration.cjs',
        'test_blob': ('100644', 'f6c31434414988f121940546071e512777348e96'),

    },
    'tests/bml-shared-visual-route.cjs': {
        'before': ('100644', '74b704d42b5d2ed67896e45d24d87ef1e2105160'),
        'after': ('100644', 'feb6e2239b2ba1a217596e0091a1bfea8a293b16'),
        'test': 'tests/bml-shared-visual-route.cjs',
        'test_blob': ('100644', 'feb6e2239b2ba1a217596e0091a1bfea8a293b16'),

    },
    'tests/engine-icon-coverage.cjs': {
        'before': ('100644', '6c5ae1f39851ac49ba0b17173ca789ee1afd3a30'),
        'after': ('100644', 'c0615378629b6af34d677d860f19c2a3019761ed'),
        'test': 'tests/engine-icon-coverage.cjs',
        'test_blob': ('100644', '7871491af1986d3de70712104b3aa1fd65ed52ea'),

    },





    'tests/r15-s63-design-provider-contract.cjs': {
        'before': ('100644', '56415b43f2ca5a156a207e1a12f69be9e0212409'),
        'after': ('100644', '97c8d83556d806ef103bd030ec8ed18d53eed088'),
        'test': 'tests/r15-s63-design-provider-contract.cjs',
        'test_blob': ('100644', '97c8d83556d806ef103bd030ec8ed18d53eed088'),

    },
    'tests/r15-s63-r09-r11-r12-source-matrix.cjs': {
        'before': ('100644', 'e5a0854d9ccda95ae7949cf48172b0009a3c307b'),
        'after': ('100644', '80057dd858c6db6d96fb38dafb653d412c047037'),
        'test': 'tests/r15-s63-r09-r11-r12-source-matrix.cjs',
        'test_blob': ('100644', '80057dd858c6db6d96fb38dafb653d412c047037'),

    },
    'tests/recovery-r15-integration.cjs': {
        'before': ('100644', 'de3245479e6913b145639fa4092b55b16aa3877f'),
        'after': ('100644', '2331677f94631c14dc3ca026ab8092929c99bac3'),
        'test': 'tests/recovery-r15-integration.cjs',
        'test_blob': ('100644', '2331677f94631c14dc3ca026ab8092929c99bac3'),

    },
    'tests/recovery-seed-learning.cjs': {
        'before': ('100644', 'c4777437c0d8295d8aa495e15ace2eeb3bdf8482'),
        'after': ('100644', '60724528b2cf4c1777d2bf9f900f42a6edd2c56c'),
        'test': 'tests/recovery-seed-learning.cjs',
        'test_blob': ('100644', '60724528b2cf4c1777d2bf9f900f42a6edd2c56c'),

    },
    'tests/v4-feedback-r14.cjs': {
        'before': ('100644', 'c309883ff3ad354932b6bba574b0f5ddea5fa77e'),
        'after': ('100644', 'ec3c9aeae3c3cb6462542696112fcc2001febde3'),
        'test': 'tests/v4-feedback-r14.cjs',
        'test_blob': ('100644', 'ec3c9aeae3c3cb6462542696112fcc2001febde3'),

    },
    'tests/wf-ef-final-provenance.cjs': {
        'before': ('100644', '8b304ac5038f74a43ac5b12ad5f11ecab19f7d55'),
        'after': ('100644', '9c6d41c6a0d40b4261da5d00e7b8870c1a492e0d'),
        'test': 'tests/wf-ef-final-provenance.cjs',
        'test_blob': ('100644', '9c6d41c6a0d40b4261da5d00e7b8870c1a492e0d'),

    },

    'LICENSES/ENGINE-ICON-PROVENANCE.json': {
        'before': ('100644', 'ff1f516612bf3b9894d35a562656e4b99e251b09'),
        'after': ('100644', 'ee702f57188093440b49b57030186cc1355818da'),
        'tests': [{'path':'tests/engine-icon-coverage.cjs','blob':('100644','7871491af1986d3de70712104b3aa1fd65ed52ea')},{'path':'tests/yandex-kz-dual-engine-contract.cjs','blob':('100644','5c5f8193d7e586437328663865690dd12dbf5d9f')}],

    },
    'tests/104-engine-keyword-result-probe-contract.cjs': {
        'before': ('100644', '16aeda32bdefe13797cfa9dc450a703a7f62b918'),
        'after': ('100644', '82802118f75a28ef3a8bfc20f5f73e73995dc865'),
        'test': 'tests/104-engine-keyword-result-probe-contract.cjs',
        'test_blob': ('100644', '82802118f75a28ef3a8bfc20f5f73e73995dc865'),
    },
    'tests/m146-yandex-tr-and-visual-picker-contract.cjs': {
        'before': ('100644', 'bd569415b080ce6a80fd25a506f66b56907c8e86'),
        'after': ('100644', '14dbf22cf0fb62d6dfb0ae6262cd496c07216c93'),
        'test': 'tests/m146-yandex-tr-and-visual-picker-contract.cjs',
        'test_blob': ('100644', '14dbf22cf0fb62d6dfb0ae6262cd496c07216c93'),
    },
    'tests/wf-shopify-upload-result-fence.cjs': {
        'before': ('100644', '7e40dab7e9f6edbb1ae1d5edd00d2cc4091b35ad'),
        'after': ('100644', '90d39a8b3d6319c6aa24d920457612af14a73a1a'),
        'test': 'tests/wf-shopify-upload-result-fence.cjs',
        'test_blob': ('100644', '90d39a8b3d6319c6aa24d920457612af14a73a1a'),
    },
    'tests/wf-upload-document-receipt.cjs': {
        'before': ('100644', '6d5a5f075cf5709b4e9f8b5407473d98fe370689'),
        'after': ('100644', '377a36ffda847d2613b9a4ce82b8a22ffef1ceaf'),
        'test': 'tests/wf-upload-document-receipt.cjs',
        'test_blob': ('100644', '377a36ffda847d2613b9a4ce82b8a22ffef1ceaf'),
    },
    'tests/main-v4-legacy-bf199538.cjs': {
        'before': None,
        'after': ('100644', 'f1636f7a9f905ca636af10f00d7dc141b801df0e'),
        'test': 'tests/main-v4-legacy-bf199538.cjs',
        'test_blob': ('100644', 'f1636f7a9f905ca636af10f00d7dc141b801df0e'),
    },
    'tests/main-v4-runtime-cleanup-boundary.cjs': {
        'before': None,
        'after': ('100644', '5ed5af8a1a5466a713c8194f12b372570c9bbbca'),
        'test': 'tests/main-v4-runtime-cleanup-boundary.cjs',
        'test_blob': ('100644', '5ed5af8a1a5466a713c8194f12b372570c9bbbca'),
    },

    'docs/EF-G-104-engine-rule-matrix.csv': {
        'before': ('100644', 'a54de030de1b2d7121ff586fc10c134af0c05ec4'),
        'after': ('100644', '70c49dc9e3130a0467ea4b3a8fd54b207eb8f497'),
        'test': 'tests/104-engine-matrix-integrity.cjs',
        'test_blob': ('100644', 'c8a8e6740c2a01b5c8520b752f26ce0b5154c8bb'),
    },

    'docs/M148D-104-ENGINE-EXECUTION-MATRIX.csv': {
        'before': ('100644', 'dac8e27dc9ab6faa3b77d125f4790c7eb357037e'),
        'after': ('100644', '80d062c97c763bf1b7b931c0644042d66d3ed179'),
        'test': 'tests/m148d-104-engine-stage-matrix.cjs',
        'test_blob': ('100644', '1a625f1104be5e34679d616f9bce7780cc377336'),
    },

    'docs/R09-R11-R12-104-engine-audit.csv': {
        'before': ('100644', 'c2f4f574b0964341abbbc7b835a0d7f990fa084b'),
        'after': ('100644', '7a957c1e7e0009d16e3c8dff260ce101a7cd6f58'),
        'test': 'tests/r15-s63-r09-r11-r12-csv-audit.cjs',
        'test_blob': ('100644', '4edb8418ecbd66991b461b30f0df8daff069cc90'),
    },


    'tests/main-v4-batch-engine-dedup.cjs': {
        'before': None, 'after': ('100644', 'a4e6d23feff517cba21266ef092bcdf5f52ebc6a'),
        'test': 'tests/main-v4-batch-engine-dedup.cjs', 'test_blob': ('100644', 'a4e6d23feff517cba21266ef092bcdf5f52ebc6a'),
    },
    'tests/main-v4-reverse-engine-order-sync.cjs': {
        'before': None,
        'after': ('100644', 'cefefc20518a30e2cdf0cf092f2ec8894c252054'),
        'test': 'tests/main-v4-reverse-engine-order-sync.cjs',
        'test_blob': ('100644', 'cefefc20518a30e2cdf0cf092f2ec8894c252054'),
    },
    'tests/main-v4-visual-entry-completeness.cjs': {
        'before': ('100644', '628b510dd54fa96331fdd098d9a02695ab881efd'), 'after': ('100644', 'b1802d9f67ef78cbc3be7feb744881a605a8cc5f'),
        'test': 'tests/main-v4-visual-entry-completeness.cjs', 'test_blob': ('100644', 'b1802d9f67ef78cbc3be7feb744881a605a8cc5f'),
    },

    'tools/output_path_safety.py': {'before': None, 'after': ('100644', '284614460f052f43d4b4f30d5ff83180dcb94396'), 'test': 'tests/m149-yandex-97-hardening.py', 'test_blob': ('100644', 'd14afb70cf9454cbf727b0941570581bd9cd1611')},
    'tools/build_gate_checks.py': {'before': None, 'after': ('100644', '840d65157b892898bfe0f73bab480e4b9d149546'), 'test': 'tests/m149-yandex-97-hardening.py', 'test_blob': ('100644', 'd14afb70cf9454cbf727b0941570581bd9cd1611')},
    'tools/runtime_archive_contract.py': {'before': None, 'after': ('100644', 'f64053ce91750ffffdce42f119f2454090eae14f'), 'test': 'tests/m149-yandex-97-hardening.py', 'test_blob': ('100644', 'd14afb70cf9454cbf727b0941570581bd9cd1611')},
    'tools/prepare_yandex_tr_97case_manifest.py': {'before': ('100644', '560b4a3beb2aff2c96ef81f0b655e67c283a6fcf'), 'after': ('100644', '93bdf973bf26e51762635b97236894d263969e59'), 'test': 'tests/m149-yandex-97-manifest-preparation.py', 'test_blob': ('100644', 'f470a8a3818eab6fc93317746ec4504d6b17aa60')},
    'tools/yandex_tr_97case_replay.py': {'before': ('100644', 'fa450fb2a80adc5ce0bf6aa91ac0a8d053ac374a'), 'after': ('100644', 'f3d0d66bd6419b0c5f77ec97da5c618212b1f678'), 'test': 'tests/yandex-tr-97case-replay-validator.py', 'test_blob': ('100644', '2eeff6ebf31f5143160c9b2b35366bf247ec217c')},
    'tools/render_engine_icons.py': {'before': ('100644', 'fd67ebc42132df19cccbfb94ea17f0151abecde0'), 'after': ('100644', 'bb375ee1f472ec79da6a3e9c42f31d4d69f3ca44'), 'test': 'tests/m149-yandex-97-hardening.py', 'test_blob': ('100644', 'd14afb70cf9454cbf727b0941570581bd9cd1611')},
    'tools/imu_inventory.py': {'before': ('100644', 'f0d423b267c0c6b95e8b0f4ca457ffda0e69dd35'), 'after': ('100644', '3ced7e12e8d7c77959c9755bb2b06920a9576140'), 'test': 'tests/m149-yandex-97-hardening.py', 'test_blob': ('100644', 'd14afb70cf9454cbf727b0941570581bd9cd1611')},
    'tools/rc3_audit.py': {'before': ('100644', '704661282befdb7175e50db6d131d8b885305bef'), 'after': ('100644', 'bd126ef6b0604deb96579f5b43b2baa579f0146a'), 'test': 'tests/m149-yandex-97-hardening.py', 'test_blob': ('100644', 'd14afb70cf9454cbf727b0941570581bd9cd1611')},
    'tests/m149-yandex-97-manifest-preparation.py': {'before': ('100644', '88d19006ed1d439b420afe25cf9e31a240f2f974'), 'after': ('100644', 'f470a8a3818eab6fc93317746ec4504d6b17aa60'), 'test': 'tests/m149-yandex-97-manifest-preparation.py', 'test_blob': ('100644', 'f470a8a3818eab6fc93317746ec4504d6b17aa60')},
    'tests/yandex-tr-97case-replay-validator.py': {'before': ('100644', '40a6ea2001ebc2c1c43eeac2c3d3779d94a8db54'), 'after': ('100644', '2eeff6ebf31f5143160c9b2b35366bf247ec217c'), 'test': 'tests/yandex-tr-97case-replay-validator.py', 'test_blob': ('100644', '2eeff6ebf31f5143160c9b2b35366bf247ec217c')},
    'tests/fixtures/yandex-tr-97-cases/replay.schema.json': {'before': ('100644', 'cf6a5eef6662f4f4d57ed3442b7da4f61ecda2a1'), 'after': ('100644', '3de627d982c2f784bd29c15ba47179ccc99bebac'), 'test': 'tests/m149-yandex-97-hardening.py', 'test_blob': ('100644', 'd14afb70cf9454cbf727b0941570581bd9cd1611')},
    'docs/YANDEX-TR-WINDOWS-CHROME-REPLAY.md': {'before': ('100644', 'f89b9c27d6ead21e55d34036f08bae2d332bea84'), 'after': ('100644', 'dee67dae05ad551d93f8b91e9f51462078494156'), 'test': 'tests/m149-yandex-97-hardening.py', 'test_blob': ('100644', 'd14afb70cf9454cbf727b0941570581bd9cd1611')},
    'tests/m149-yandex-97-hardening.py': {'before': None, 'after': ('100644', 'd14afb70cf9454cbf727b0941570581bd9cd1611'), 'test': 'tests/m149-yandex-97-hardening.py', 'test_blob': ('100644', 'd14afb70cf9454cbf727b0941570581bd9cd1611')},

    'tests/page-image-extraction.cjs': {
        'before': None,
        'after': ('100644', 'b62d20fc6fc0823f0162dbce0eb0f27e2c08a144'),
        'test': 'tests/page-image-extraction.cjs',
        'test_blob': ('100644', 'b62d20fc6fc0823f0162dbce0eb0f27e2c08a144'),
    },
    'tests/cross-engine-source-provenance.cjs': {
        'before': None,
        'after': ('100644', '57b84d5432a8a18ca7498a1cfd1031b792996d7d'),
        'test': 'tests/cross-engine-source-provenance.cjs',
        'test_blob': ('100644', '57b84d5432a8a18ca7498a1cfd1031b792996d7d'),
    },

    'gallery-sidebar-layout.css': {
        'before': ('100644', '19ae54afc21dcd7f3335c79d9dc50bbba6ade821'),
        'after': ('100644', 'f4fc7c93c26edb87228041a5098d64138e264bba'),
        'tests': [{'path': 'tests/main-v4-visual-entry-completeness.cjs', 'blob': ('100644', 'b1802d9f67ef78cbc3be7feb744881a605a8cc5f')}],
    },
    'options.css': {
        'after': ('100644', 'fee20a03ed5eb4a26ee5b1c6f2846446f53af096'),
        'tests': [{'path': 'tests/104-engine-catalog-parity.cjs', 'blob': ('100644', '7d124f8a98b6e5c1a5b1e56cce89af28f5a9f4ce')}],
    },
    'tests/v4-r13-extraction-dom.py': {
        'before': ('100644', '8d0409ffa9dc16a9548a1c932875c86eb652c6a3'),
        'after': ('100644', '13a12bc31c54b11f129a04f98b2fbc6b56a4879d'),
        'test': 'tests/v4-r13-extraction-dom.py',
        'test_blob': ('100644', '13a12bc31c54b11f129a04f98b2fbc6b56a4879d'),
    },

    'tests/host-scope-icon-dom.py': {
        'before': ('100644', 'f98be287902a4c0e7ac0ec7eb094dbd7546cfcfd'),
        'after': ('100644', 'e3f4081af754d98b4bc2c34e3edca31e0d71bce0'),
        'tests': [{'path': 'tests/host-scope-icon-dom.py', 'blob': ('100644', 'e3f4081af754d98b4bc2c34e3edca31e0d71bce0')}],
    },
    'docs/source-audit/A5-GALLERY-TASK-CHAIN-DYNAMIC-REPORT-2026-12-31.md': {
        'before': None,
        'after': ('100644', '22ca78365178b18a01362bc410865aa52c0d0097'),
        'tests': [
            {'path': 'tests/a5-two-domain-task-chain.cjs', 'blob': ('100644', 'a369f5b2a2b67dc1c9449fa961515a3fa9173126')},
        ],
    },

    'group-management.css': {
        'before': ('100644', '1770a5db8c84ea26aea2a79ba9bf95f1298471d2'),
        'after': ('100644', '8b0dc3e15add7ba08f845e65f1c63fcb6615752f'),
        'tests': [
            {'path': 'tests/a3-settings-group-migration.cjs', 'blob': ('100644', 'cb4c5f1e2f7101f5e5169403c40d549f15929237')},
        ],
    },
    'popup.css': {
        'before': ('100644', '1bdbd3a1cafb01d66e127e5c2595586e65cb6da5'),
        'after': ('100644', 'e042e77ef4246044229eaa6fb473bab2f3e62cb9'),
        'tests': [
            {'path': 'tests/main-v4-four-panel-product-dom.py', 'blob': ('100644', 'dc6896025cb3475802aa5469ae166b0181d54c31')},
        ],
    },
    'keyword-result-route-guard.js': {
        'before': ('100644', '375f97607729d06588588b39ee0409b62fa9ebb9'),
        'after': ('100644', 'eb526be4cac8ad484c8cae484da5d6abbe746b16'),
        'tests': [
            {'path': 'tests/a5-two-domain-task-chain.cjs', 'blob': ('100644', 'a369f5b2a2b67dc1c9449fa961515a3fa9173126')},
        ],
    },
    'tests/a3-settings-group-migration.cjs': {
        'before': None,
        'after': ('100644', 'cb4c5f1e2f7101f5e5169403c40d549f15929237'),
        'tests': [
            {'path': 'tests/a3-settings-group-migration.cjs', 'blob': ('100644', 'cb4c5f1e2f7101f5e5169403c40d549f15929237')},
        ],
    },
    'tests/a5-two-domain-task-chain.cjs': {
        'before': None,
        'after': ('100644', 'a369f5b2a2b67dc1c9449fa961515a3fa9173126'),
        'tests': [
            {'path': 'tests/a5-two-domain-task-chain.cjs', 'blob': ('100644', 'a369f5b2a2b67dc1c9449fa961515a3fa9173126')},
        ],
    },
    'docs/source-audit/A2-RESOURCE-CATEGORY-MIGRATION-IMPLEMENTATION.md': {
        'before': None,
        'after': ('100644', '437a9f262b214d033a11b1a231e00b33c262226a'),
        'tests': [
            {'path': 'tests/a3-settings-group-migration.cjs', 'blob': ('100644', 'cb4c5f1e2f7101f5e5169403c40d549f15929237')},
        ],
    },
    'docs/source-audit/A3-SETTINGS-GROUPS-DYNAMIC-REPORT-2026-12-31.md': {
        'before': None,
        'after': ('100644', 'd2839b0bdbdbf5b23e7ed9613bd03e336764b3f4'),
        'tests': [
            {'path': 'tests/a3-settings-group-migration.cjs', 'blob': ('100644', 'cb4c5f1e2f7101f5e5169403c40d549f15929237')},
        ],
    },
    'docs/source-audit/A4-POPUP-TWO-DOMAINS-DYNAMIC-REPORT-2026-12-31.md': {
        'before': None,
        'after': ('100644', '4f748bfbdc3624b71ec86a9abf55fb4f90e3a784'),
        'tests': [
            {'path': 'tests/main-v4-four-panel-product-dom.py', 'blob': ('100644', 'dc6896025cb3475802aa5469ae166b0181d54c31')},
        ],
    },

    'tests/main-v4-search-never-auto-download.cjs': {
        'before': None,
        'after': ('100644', '9c5a83d0a74c513bd8141e2b24ca6ea31fa7d5fd'),
        'tests': [
            {'path': 'tests/main-v4-search-never-auto-download.cjs', 'blob': ('100644', '9c5a83d0a74c513bd8141e2b24ca6ea31fa7d5fd')},
        ],
    },

    'tests/main-v4-readiness-first-images-joint.cjs': {
        'before': None,
        'after': ('100644', '02e2b9127d7036df9762a70e67d0507d3b8327e3'),
        'tests': [
            {'path': 'tests/main-v4-readiness-first-images-joint.cjs', 'blob': ('100644', '02e2b9127d7036df9762a70e67d0507d3b8327e3')},
        ],
    },

    'tests/main-v4-retry-final-write-fence.cjs': {
        'before': None,
        'after': ('100644', '7a36e874b4f7308783d38743bd4f6b7264b7dd90'),
        'tests': [
            {'path': 'tests/main-v4-retry-final-write-fence.cjs', 'blob': ('100644', '7a36e874b4f7308783d38743bd4f6b7264b7dd90')},
        ],
    },

    'tests/r15-s61-dynamic-replay.cjs': {
        'before': None,
        'after': ('100644', '69bf524d3d594bc78d855b2a0d543f2b2374d975'),
        'tests': [
            {'path': 'tests/r15-s61-dynamic-replay.cjs', 'blob': ('100644', '69bf524d3d594bc78d855b2a0d543f2b2374d975')},
        ],
    },

    'tests/r15-s61-resume-link.cjs': {
        'before': None,
        'after': ('100644', '5baf6f712c02ca5e232b40d7930c117f0bc8d36a'),
        'tests': [
            {'path': 'tests/r15-s61-resume-link.cjs', 'blob': ('100644', '5baf6f712c02ca5e232b40d7930c117f0bc8d36a')},
        ],
    },

    'tests/wf-restart-pagination.cjs': {
        'before': None,
        'after': ('100644', 'c1975618ce69efd3998364530ed9da42ccbe8a7e'),
        'tests': [
            {'path': 'tests/wf-restart-pagination.cjs', 'blob': ('100644', 'c1975618ce69efd3998364530ed9da42ccbe8a7e')},
        ],
    },

    'tests/main-v4-gallery-generation-joint.cjs': {
        'before': None,
        'after': ('100644', '293e7b3fd34460b7a37730a22e6f3c17e298e89f'),
        'tests': [
            {'path': 'tests/main-v4-gallery-generation-joint.cjs', 'blob': ('100644', '293e7b3fd34460b7a37730a22e6f3c17e298e89f')},
        ],
    },

    'tests/main-v4-batch-gallery-identity-joint.cjs': {
        'before': None,
        'after': ('100644', '9f5b3e73ea289ab8c90f73ddf65060edc3daad56'),
        'tests': [
            {'path': 'tests/main-v4-batch-gallery-identity-joint.cjs', 'blob': ('100644', '9f5b3e73ea289ab8c90f73ddf65060edc3daad56')},
        ],
    },

    'tests/main-v4-legacy-15a530f9.cjs': {
        'before': None,
        'after': ('100644', '2cba60a0a4667c59a9654dbffe76d86cdda5ddb0'),
        'tests': [
            {'path': 'tests/main-v4-legacy-15a530f9.cjs', 'blob': ('100644', '2cba60a0a4667c59a9654dbffe76d86cdda5ddb0')},
        ],
    },

    'tests/main-v4-legacy-21081725.cjs': {
        'before': None,
        'after': ('100644', 'a60371d41d49c61e5f1a4a450176aa065a6be816'),
        'tests': [
            {'path': 'tests/main-v4-legacy-21081725.cjs', 'blob': ('100644', 'a60371d41d49c61e5f1a4a450176aa065a6be816')},
        ],
    },

    'tests/main-v4-legacy-53e94a20.cjs': {
        'before': None,
        'after': ('100644', '7f3a5c55c0680104ddf66678c2df8170eb91f3a6'),
        'tests': [
            {'path': 'tests/main-v4-legacy-53e94a20.cjs', 'blob': ('100644', '7f3a5c55c0680104ddf66678c2df8170eb91f3a6')},
        ],
    },

    'tests/main-v4-legacy-1c9df92e.cjs': {
        'before': None,
        'after': ('100644', '52d1d454070f7d2a31e69449f43274fb28a1eb95'),
        'tests': [
            {'path': 'tests/main-v4-legacy-1c9df92e.cjs', 'blob': ('100644', '52d1d454070f7d2a31e69449f43274fb28a1eb95')},
        ],
    },

    'tests/main-v4-legacy-91c278d9.cjs': {
        'before': None,
        'after': ('100644', '64a7de6c4fac8f0e4d6134f05a296ce8bf71fd23'),
        'tests': [
            {'path': 'tests/main-v4-legacy-91c278d9.cjs', 'blob': ('100644', '64a7de6c4fac8f0e4d6134f05a296ce8bf71fd23')},
        ],
    },

    'tests/main-v4-legacy-b35904c4.cjs': {
        'before': None,
        'after': ('100644', 'e5212cca6c53ea066f9c78d32c37a7f338e4f2b6'),
        'tests': [
            {'path': 'tests/main-v4-legacy-b35904c4.cjs', 'blob': ('100644', 'e5212cca6c53ea066f9c78d32c37a7f338e4f2b6')},
        ],
    },

    'tests/m144-workflow-single-trigger.cjs': {
        'before': None,
        'after': ('100644', 'd8c1d7f627b153ac9ceb51657077cde6de80eef3'),
        'tests': [
            {'path': 'tests/m144-workflow-single-trigger.cjs', 'blob': ('100644', 'd8c1d7f627b153ac9ceb51657077cde6de80eef3')},
        ],
    },

    'tests/main-v4-legacy-2541f872.cjs': {
        'before': None,
        'after': ('100644', '0c72a7334f5319e407666049abf5dcd271f3bc6e'),
        'tests': [
            {'path': 'tests/main-v4-legacy-2541f872.cjs', 'blob': ('100644', '0c72a7334f5319e407666049abf5dcd271f3bc6e')},
        ],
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
        tests = delta.get('tests')
        if tests is None:
            tests = ([{'path': delta['test'], 'blob': delta['test_blob']}]
                     if delta.get('test') and delta.get('test_blob') else [])
        if source.get(path) != delta['before'] or not tests:
            raise ValueError('authorized change baseline or regression identity mismatch: '+path)
        test_paths = [item['path'] for item in tests]
        if len(test_paths) != len(set(test_paths)):
            raise ValueError('duplicate authorized regression test: '+path)
        for item in tests:
            if candidate.get(item['path']) != item['blob']:
                raise ValueError('authorized change baseline or regression identity mismatch: '+path+' -> '+item['path'])
        expected[path] = delta['after']
        for item in tests:
            expected[item['path']] = item['blob']
    return expected

def verify_retirement(retired, old, source, candidate, archive):
    for p, identity in retired.items():
        if not (p.startswith('docs/') and p.endswith('.md') or p in ('upload-adapter.js', 'gallery-actions.css', 'gallery-classic.css')):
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

# Single source of truth for supplemental regression and historical evidence pins.
PINNED_FILES = (
    ('diagnostics.js', 'f176050e1e363f81856b5c744e224dd6daef6f80'),
    ('tests/wf-hd-batch-resume.cjs', '01180c037d9654522b96d07daae5669cb8a47c54'),
    ('tests/r15-s63-r12-site-pagination-policy.cjs', '1bf15c0e2a69b108dbc2761c73b05e0cd8ac4847'),
    ('tests/page-image-details.cjs', '809bf25792c2a379943f7c83471da9cec1e6d62c'),
    ('tests/wf-hd-background.cjs', '4d62960b05279bc3327a6fa5c7aa665609a27cfa'),
    ('tests/g-action-chain.cjs', 'c451736ed6165416d339bff2ad79edfee328dfce'),
    ('tests/main-v4-legacy-21081725.cjs', 'a60371d41d49c61e5f1a4a450176aa065a6be816'),
    ('tests/main-v4-legacy-84001517.cjs', 'ca91761497b98886c661ca62e2bdeffe089cdcd7'),
    ('tests/main-v4-legacy-8bfda5d0.cjs', '7f3762ee7f7b9ee905d48b04962c77919326cdf8'),
    ('tests/main-v4-legacy-f014edcd.cjs', 'b2a3e45a76211680f273cb6e13051734460e16e6'),
    ('tests/main-v4-legacy-2541f872.cjs', '0c72a7334f5319e407666049abf5dcd271f3bc6e'),
    ('tests/main-v4-legacy-15a530f9.cjs', '2cba60a0a4667c59a9654dbffe76d86cdda5ddb0'),
    ('tests/main-v4-legacy-53e94a20.cjs', '7f3a5c55c0680104ddf66678c2df8170eb91f3a6'),
    ('tests/main-v4-legacy-24f3641f.cjs', 'f692c43cbd22e5008fa0d4d309c63494aae95f88'),
    ('tests/main-v4-legacy-1c9df92e.cjs', '52d1d454070f7d2a31e69449f43274fb28a1eb95'),
    ('tests/main-v4-legacy-91c278d9.cjs', '64a7de6c4fac8f0e4d6134f05a296ce8bf71fd23'),
    ('tests/main-v4-legacy-bf199538.cjs', 'f1636f7a9f905ca636af10f00d7dc141b801df0e'),
    ('tests/main-v4-legacy-28cdd398.cjs', '785c4e651c6f452dbb501e20e85d57f028e49608'),
    ('tests/main-v4-legacy-b35904c4.cjs', 'e5212cca6c53ea066f9c78d32c37a7f338e4f2b6'),
    ('tests/main-v4-legacy-bed68c5e.cjs', 'ed9811136c70e24fa30462d8188bce0b4e1b4c83'),
    ('tests/main-v4-legacy-94c05b7e.cjs', '46ffb6389ef7ed503676a9a7e2717c8cfdd56cf6'),
    ('tests/main-v4-legacy-d4a0344e.cjs', 'a3ea34d2765675c6cc3f698646ddfcc7883508fe'),
    ('tests/main-v4-legacy-0ca7957d.cjs', '7653ef64a63c24278c064d214dbb67074802303a'),
    ('tests/main-v4-legacy-3dfc5f24.cjs', 'a8c2c62f6ce5183831635ca3adba8f5d1222b745'),
    ('tests/main-v4-legacy-717efc08.cjs', '072cc771eaba69ec7e521b6f455037fea23bc5d6'),
    ('tests/main-v4-legacy-91379777.cjs', '825ab786248534a450733273f0e367d1d73d124c'),
    ('tests/main-v4-legacy-a35eb3a2.cjs', 'd864d146b2a692f756b70e525215393b98615729'),
    ('tests/main-v4-legacy-99c58277.cjs', '72f15c2edbd9e97e8da18daaecca39fefd3e62d8'),
    ('tests/main-v4-legacy-0a492a89.cjs', '1436e16c7cdf0dfff6bcb22a77f3ec08b8429dd8'),
    ('tests/main-v4-legacy-187ed1f2.cjs', 'a7dba7f9455e9618ea2058aab222d994c4148613'),
    ('tests/main-v4-legacy-990b4f7c.cjs', '5b5f560897b73b9d7002373499d666f1cb421f05'),
    ('tests/main-v4-historical-recorder-lifecycle.cjs', 'b66c441230caccf8b6109e14ed20f322aa62d104'),
    ('tests/main-v4-historical-private-receipt-boundaries.cjs', 'c58b6a576aabc2fd20f6158000283abf90f16026'),
    ('tests/main-v4-historical-group-import-readback.cjs', 'af1974fe8750322446213a96ade74b38f20a392e'),
    ('tests/main-v4-historical-gallery-byte-sort.cjs', '0778f4f7995fe55d3dc37ad7f8386bd8a1c97372'),
    ('tests/main-v4-historical-adapter-boundary.cjs', 'ddc935096766936c3a55278e7014c09cca7f2e1d'),
    ('tests/main-v4-historical-action-identity.cjs', '87a2ac9f715046f2974e53a24c8abb7eb1441c42'),
    ('tests/main-v4-historical-gallery-keyword.cjs', '53fd23f0df84a487a1575f87b96bf622f2fffb87'),
    ('tests/main-v4-historical-read-recovery.cjs', '5a7221bee6d33c29313c1e56283a759b36424368'),
    ('tests/main-v4-historical-archive-progress.cjs', '568bc2253a2ea71950ea32bc46b08c21e38cf95a'),
    ('tests/main-v4-historical-dispatch-equivalence.cjs', '979cb6b6faf2fe565bdf4bc6dc43d706f6cf1a7b'),
    ('tests/main-v4-historical-three-domain-fences.cjs', '2e6eef9dc8074a90aa153e0ab5b4ee65cd370cdb'),
    ('tools/replay_open_historical.py', 'e8db054c7b06cd688288681511940f51090e3703'),
    ('tests/104-engine-keyword-result-probe.py', '3b8b479614ee24127b0e20b44f1b6bf49bf6eca8'),
    ('tests/104-engine-keyword-result-probe-contract.cjs', '82802118f75a28ef3a8bfc20f5f73e73995dc865'),
    ('tests/main-v4-batch-product-dom.py', '13b712805b591c5e9171b3179a675994b61d1749'),
    ('tests/main-v4-original-mime-signature.cjs', '28a022dede784644a0f49a79ba83bb19faa74526'),
    ('tools/main-v4-admission-evidence.cjs', '361370f5ccd946e4e947a86045d52eadfd76f860'),
    ('tests/main-v4-admission-evidence.cjs', '3c03aede6f848099263ca70c99885d4a28e2b298'),
    ('docs/legacy/branch-assets-b01/23d080c2d2e92c68c10057be6f740ed4c5ee55ec/docs/M155-GENERIC-KEYWORD-PROBE.md', '23d080c2d2e92c68c10057be6f740ed4c5ee55ec'),
    ('docs/legacy/branch-assets-b01/4fcbfb5c7a12400428822d5ce1a58f9f8db0018d/docs/M156-ZNZMO-ROUTE-PROBE.md', '4fcbfb5c7a12400428822d5ce1a58f9f8db0018d'),
    ('docs/legacy/branch-assets-b01/53b06403505c685c73bf0037e5f4b0300c632da9/docs/M148E-KEYWORD-RESULT-PROBE-ROUND2.md', '53b06403505c685c73bf0037e5f4b0300c632da9'),
    ('docs/legacy/branch-assets-b01/a5bb18db8a1705cc3196931379541eefd67691f7/docs/M154-KEYWORD-ROUTE-PROBE.md', 'a5bb18db8a1705cc3196931379541eefd67691f7'),
    ('docs/PR48-CONSOLIDATED-REVIEW-2026-12-03.md', '75b19c85faa6058e730c8b1a95bf97de46534056'),
    ('docs/source-audit/V4-HISTORICAL-PROBE-INHERITANCE-2026-12-04.json', '99f75d647378dc5fd52b1b2a410e1117100e6e35'),
    ('tests/ad-original-collector-runtime.cjs', '9095b7a860730060acc23b6e52756d5b7c5822f2'),
    ('tests/main-v4-batch-history-inheritance.cjs', 'fd6428fd1342f2174f8d09539a255d8429d563a2'),
    ('tests/main-v4-bookmark-gallery-bridge-dom.py', 'ecea5ec5829e9ff2d1a699e562391070a62b8fd2'),
    ('tests/main-v4-bookmark-gallery-bridge.cjs', 'fe8e640dc765247d355c4ebfb4116d78ab24144b'),
    ('tests/main-v4-concurrent-engine-recovery.cjs', 'bea24531013aebae6612cb40c4fc0037c45f4ef5'),
    ('tests/main-v4-lens-viewport-coverage.cjs', 'd95059e54d0737074b0a7f3d2e059492534fe74f'),
    ('tests/main-v4-visual-upload-recovery.cjs', 'b86dbffcef831585802e3fb2b185ea9c778b71b0'),
    ('tests/main-v4-upload-evidence.cjs', 'da488da232c05f5c1b19de0c72a6f66acc6133f1'),
    ('tests/v4-workspace-integration.cjs', 'f9c45b77350a43706534b4b9abccb02deb2d0fbb'),
    ('.github/workflows/jingsou-m144-regression.yml', 'dd6d1a28c586996dc191f7213450fdb767603513'),
    ('tests/m144-workflow-single-trigger.cjs', 'd8c1d7f627b153ac9ceb51657077cde6de80eef3'),
    ('tests/main-v4-bookmark-history-native-storage.py', '60418231cf8615728da8e4de608b46c6e4826423'),
    ('.github/workflows/main-v4-initial-admission.yml', 'a3367a26514c8f7b2d154b832f49f3a89c19b5eb'),
    ('tests/main-v4-upload-file-identity.cjs', 'c581f202472869866b47f2534c134fdb895bdaba'),
    ('tests/main-v4-upload-file-identity-chromium.py', 'd2b113aebeca31b6d41096c585899168c8278688'),
    ('tests/main-v4-yandex-entry-ambiguity-dom.py', '0fb4a5842b84cf277dee3d5e14f897a8d828d843'),
    ('tests/104-engine-catalog-parity.cjs', '7d124f8a98b6e5c1a5b1e56cce89af28f5a9f4ce'),
    ('tests/yandex-kz-visual-entry.cjs', '824bd4466776f6e4f1e929c53ce4e1bd36b208c9'),
    ('tests/main-v4-visual-entry-completeness.cjs', 'b1802d9f67ef78cbc3be7feb744881a605a8cc5f'),
    ('tests/engine-registry.cjs', 'e51fca7559b06384d1f10a273eca8859be82938f'),
    ('tests/main-v4-reverse-engine-order-sync.cjs', 'cefefc20518a30e2cdf0cf092f2ec8894c252054'),
    ('tests/main-v4-bookmark-result-fence.cjs', '24269ae0970b1173f7bb0309196d9a98e40edbcf'),
    ('tests/main-v4-download-picker-attempt-fence.cjs', '683d14b65183cf3c1860732c0ec04c5307836c8c'),
    ('tests/main-v4-engine-open-publisher-joint.cjs', '1c4d1dc03b18b89edb8afb01a3b1dbbe4ae1b8b9'),
    ('tests/main-v4-final-bookmark-retry.cjs', '8d70e81d4674cea4b6c7f737cdce58a7b342a6b1'),
    ('tests/main-v4-final-entry-rebind.cjs', 'ddc90712d923d7d6b075b07d338aad5906572e0d'),
    ('tests/main-v4-final-legacy-migration.cjs', '63cbce378c8c3313b94498bcf74e134aa381ca6e'),
    ('tests/main-v4-fluxdown-handoff-fence.cjs', '79a436af263a3217930eee00fa153e259e9aa893'),
    ('tests/main-v4-four-panel-product-dom.py', 'dc6896025cb3475802aa5469ae166b0181d54c31'),
    ('tests/main-v4-gallery-14-action-joint.cjs', 'b63a94fa318ddbbf5187af90283b00fb9dc777bb'),
    ('tests/main-v4-gallery-close-reopen.cjs', 'c855ec0e45ec8a97a511d751306f9fab7a4601a9'),
    ('tests/main-v4-gallery-generation-joint.cjs', '293e7b3fd34460b7a37730a22e6f3c17e298e89f'),
    ('tests/main-v4-gallery-keyword-learner-joint.cjs', 'adaa767adb98942842cf7e13d908f5306639c1f5'),
    ('tests/main-v4-gallery-writer-generation-alias.cjs', '8acebd01ed4ebb7f0147ed0b5052c86e7dd43394'),
    ('tests/main-v4-hidden-selection-scope.cjs', '7136fd5fde81d5a03950bfa3161c59f4596d2b78'),
    ('tests/main-v4-image-recording-history-joint.cjs', 'c806090f167463c83816d682e528b1e704bca1e4'),
    ('tests/main-v4-input-batch-joint.cjs', '2af8a66fa80902ed09b5a49fe4dead4d7892d2e1'),
    ('tests/main-v4-learned-rule-dispatch.cjs', '539463fc307f9d9d1c65919e659bf3c962605b69'),
    ('tests/main-v4-learner-archive-selection-revision.cjs', '0c6c4999e1103d1668bf27bf954b25b13707e19b'),
    ('tests/main-v4-learner-marker-archive.cjs', '7e4f389925e0531336313149128cc73d58c06179'),
    ('tests/main-v4-learner-navigation.cjs', '98a52026291d55da665f1dfe468b14495101d874'),
    ('tests/main-v4-learner-toolbar-controller.cjs', 'c6a6f390a7e99fd2d6fc72f7e7d08f6f42fd2440'),
    ('tests/main-v4-learner-toolbar-dom.py', 'b451228eee942367cea95e05ad00c02911525457'),
    ('tests/main-v4-legacy-p-pagination.cjs', 'd23cf0a33f353942ec62040c2537e13012b4f392'),
    ('tests/main-v4-live-failure-generation.cjs', 'fddb008266ac0c32c41e708ae407afaa4fc37a3e'),
    ('tests/main-v4-live-publish-generation.cjs', '33403fc597d5425d6faf04d6b6db9e898624a9bf'),
    ('tests/main-v4-m151-identity-compat.cjs', 'bbe68127d8b23aed3930fdcfd95589c17c892a71'),
    ('tests/main-v4-manual-grant-clock-fence.cjs', 'e7ab034494ac44062e8a5cfda098183707009390'),
    ('tests/main-v4-pinterest-continuation-performance.cjs', '84a0c3fd433eb3a1e7a747a9a9f35254bd7e62c9'),
    ('tests/main-v4-popup-clipboard-button.cjs', '887e17e84a2a2d5dbb4875e22473ffc3b129de28'),
    ('tests/main-v4-area-selection-pointer.cjs', '14641fc516efd1cf8facddb5b58858f7a675e7aa'),
    ('tests/main-v4-gallery-filter-diagnostics.cjs', 'b11845efb89b66373d66992452f94d6dedd65452'),
    ('tests/main-v4-product-download-context.cjs', '82f6c1e89b0f33255f7a91459dcd5d75cbe5bca5'),
    ('tests/main-v4-product-evidence-refresh.cjs', '895217ef4e733d49e34a4bcdfa42d127a558c241'),
    ('tests/main-v4-product-hd-context-dom.py', '87972b6720c3dd939b4de3cbf3b2e0f2090d44bc'),
    ('tests/main-v4-product-keyword-context.cjs', '173ae4fcf2f147e1f2e73ed0d81e88a9e27bc32a'),
    ('tests/main-v4-product-marker-integrity-dom.py', '4a7d0a1f9eff47570ad8e2017afaea682822f64e'),
    ('tests/main-v4-product-marker-reconcile.cjs', '5b5e2afa16225db0a50ef25d02a455d2e2f2dbf1'),
    ('tests/main-v4-product-pixel-retention.cjs', '2a98fc9ae718ad3921578174f8e4a4aa0207e052'),
    ('tests/main-v4-product-publisher-batches.cjs', '7097d509e3432f7b737db711628306a66650a5ee'),
    ('tests/main-v4-product-recording-controls.cjs', 'c1e35708347e25c8bd1a991bb2deba33a5547da5'),
    ('tests/main-v4-product-recording-pause-dom.py', 'fd34c47077f5334597192bb781681b59b5c25171'),
    ('tests/main-v4-product-recording-pause.cjs', '816e3fa42a8e5087befdbf4b809cc56fd38fa234'),
    ('tests/main-v4-product-selected-search-context.cjs', 'f6dee9f062fca6f0c2183fe2c98443a839d90714'),
    ('tests/main-v4-product-upload-ready.cjs', 'a6ee48d5485770ed883c1ca09f915e013540b103'),
    ('tests/main-v4-product-visual-batches.cjs', '3602e62ca5e383718c035c088ee9bdd67db4db4c'),
    ('tests/main-v4-provider-serialized-pixel-fence.cjs', 'a48740c263b0bc0a48f13ab8d27c8e88abab6441'),
    ('tests/main-v4-recording-control-guidance.cjs', '19f61d3277d4b1a231d13648211bd6cc7d9c8e16'),
    ('tests/main-v4-recording-source-history.cjs', 'edf6a5cfe31984b345332acf569c55378b366d9d'),
    ('tests/main-v4-retry-final-write-fence.cjs', '7a36e874b4f7308783d38743bd4f6b7264b7dd90'),
    ('tests/main-v4-gallery-retry-generation.cjs', 'a112ed1ba396243ea01ff9faa227c117cc8d02ac'),
    ('tests/global-search-task-manager.cjs', '6dfb4c6924a95c46f44991f3a6693aff93ca22ba'),
    ('multi-engine-task-runtime.js', '963599d053d2e385eae6e48528c457de2400a086'),
    ('tests/multi-engine-task-runtime.cjs', 'd851b3121374b24120c3baac8fd8bfc2c1dc1881'),
    ('tests/gallery-retry-queue.cjs', '9c3bc3a0518ad0f73d47d8c0924e7092adddd3a8'),
    ('tests/main-v4-retry-original-group.cjs', 'd5bd1f369eec7b9c3cd028d1571ee5e3d383a19f'),
    ('tests/wf-shopify-upload-result-fence.cjs', '90d39a8b3d6319c6aa24d920457612af14a73a1a'),
    ('tests/wf-upload-document-receipt.cjs', '377a36ffda847d2613b9a4ce82b8a22ffef1ceaf'),
    ('tests/main-v4-review-bookmark-reopen.cjs', '2476b844622229f7f62e4d080047e204acdd56a9'),
    ('tests/main-v4-runtime-cleanup-boundary.cjs', '5ed5af8a1a5466a713c8194f12b372570c9bbbca'),
    ('tests/main-v4-search-history-delete-readback.cjs', 'ae106f569300fca569f9278b750c1ab61f00a953'),
    ('tests/main-v4-selected-filter-mode.cjs', '6036e52ffefc8e1347d1cb45e27a4b8aedd3f5c1'),
    ('tests/main-v4-selection-render-boundary.cjs', 'd6fa01d3c9d00f0e1dae5dc22d2a1c7807dde5ad'),
    ('tests/main-v4-shared-upload-receipt.cjs', 'a52910a8732e9423dc5b3150a297f1ba710a707a'),
    ('tests/main-v4-gallery-source-console-catalog.cjs', '692e45ba33df904dff07bc2411badaaea3a1d350'),
    ('tools/a1-resource-catalog-audit.cjs', '6e5c351ed8f4801c50cc5d853d70a81529894d5b'),
    ('docs/source-audit/A1-RESOURCE-CATALOG-MIGRATION-AUDIT.md', '38732e84d59cf405cc77626674eaf787a52c5fe4'),
    ('docs/source-audit/A1-RESOURCE-CATALOG-MIGRATION-MATRIX.json', '5e99b1f6ec87541f66f3ffcbfa5b8a2260623fae'),
    ('tools/main_branch_audit.py', 'fdb60c793f325e3a290bb0504089324018539ac1'),
    ('tests/main-v4-gallery-second-search-session.cjs', 'b56b4ada483fb4c7c23f628ac136a1f37df1c4b1'),
    ("docs/source-audit/M148-M151-FUNCTION-INHERITANCE-DECISIONS.json", "840c8e8e17429da56a94655b5b1fafef99148f00"),
    ("docs/source-audit/M03-M08-FUNCTION-INHERITANCE-DECISIONS.json", "4c58f543d1cfe560f11e1e86a40a06a552b8acac"),
    ('tests/main-v4-pinterest-exact-input-priority.cjs', '4b1f796d46302cb92cde9b6774c8285b87633c63'),
    ('tests/m146-yandex-tr-and-visual-picker-contract.cjs', '14dbf22cf0fb62d6dfb0ae6262cd496c07216c93'),
    ('tests/main-v4-export-filename-contract.cjs', '06dd9e945b24d3ac59293955f520e82140919020'),
    ('tests/main-v4-search-never-auto-download.cjs', '9c5a83d0a74c513bd8141e2b24ca6ea31fa7d5fd'),
    ('tests/manual-learning-handoff-ui.cjs', '8a66ca295ec67b95eac33e34890720fc25dd4775'),
    ('tests/learner-state-persistence.cjs', 'b1b733ebe654b482a3a3a7bf959c09bcc929f6c4'),
    ('tests/cross-module-storage-download-regression.cjs', '6de5337b4902bbb52e317dcfc38d7fc82a1c93e7'),
    ('download-disk-evidence.js', '57cfb662fbb1058ab0b25c727cb5c8ea9a43c17d'),
    ('tests/download-disk-evidence.cjs', '134199cc96278619717f62dbfd6db849838e7477'),
    ('tests/recovery-gallery-storage.cjs', '931978e3b22eae6a710e26d72419a235216b5179'),
    ('tests/kz-native-host-contract.cjs', 'de511004e2b443dfa466091ea2ea527a092f85bb'),
    ('tests/kz-native-host-protocol.cjs', 'fd895a1e0251b746e1aaae40727873bcdfdb8b74'),
    ('tests/kz-native-host-uninstall-safety.ps1', 'f2924bf5ae7ebee2e0b3cc60904e58b5c708f950'),
    ('tests/kz-native-host-install-safety.ps1', '655f1db0b2759c1080711b915327dcc50e2ef1d4'),
    ('tests/kz-native-host-chrome-handshake.ps1', '4c561908866acb00c9fe924b3112b7e189abd30b'),
    ('.github/workflows/download-evidence-consistency.yml', 'ed4096688398f5a38a97f759ac662b97432dbab4'),
    ('.github/workflows/browser-test-package.yml', '51ed98b2c8f1c3b9ca6083423ad61a1401cc8dfe'),
    ('.github/workflows/workflow-syntax-audit.yml', 'ce55ba023c77c02c26d296143ad0c3d9f9a55d2c'),
    ('docs/ACTIVE-ACCEPTANCE-001-012.md', '3dfce9cb6e5d9efa06f0793f5a51578e25328172'),
    ('docs/source-audit/V4-FUNCTION-INHERITANCE-GATE.json', 'a51df04566f1a1f3d3628811254602dad7e88af1'),
    ('tests/main-v4-custom-dispatch-lifecycle-joint.cjs', 'a467625b0ed3c002f8feabb8bdca2286d9b48ded'),
    ('tests/r15-s61-upload-replay.cjs', '6633d127d372bf5b1192db6d9693ab085857edf8'),
    ('tests/wf-learned-upload-gallery.cjs', 'e2c39db5a81b4c438434c17427f871c8813e7eae'),
    ('tests/recovery-r15-integration.cjs', '2331677f94631c14dc3ca026ab8092929c99bac3'),
    ('tests/continuation-stop-before-storage.cjs', '76c3824e14840351da65bf286f7d5605685398cc'),
    ('tests/gallery-patch6-behavior.cjs', '7f07809ecea0a1f2ee98aa976279b338478b6158'),
    ('tests/google-image-source-provenance.cjs', '25c4d226fac8558ba7de682fdf4a873bbeafbe2a'),
    ('.github/workflows/windows-host-validation-candidate.yml', '62f32a9ea1729e5d318d392b545bb0974afd4725'),
    ('tests/windows-host-validation-candidate-contract.cjs', '314291cb62ebbb2f7c7d73c1c6657aec31414a05'),
    ('tests/m-nine-gap.cjs', '0e438ab6a0edaa0b32f4a2d7b27eb817039b52f7'),
    ('tests/main-v4-engine-gestures.cjs', 'fa7157f53510f6699a1d550542d3b8d42be66d2f'),
    ('tests/a3-settings-group-migration.cjs', 'cb4c5f1e2f7101f5e5169403c40d549f15929237'),
    ('tests/a5-two-domain-task-chain.cjs', 'a369f5b2a2b67dc1c9449fa961515a3fa9173126'),
    ('background.js', '075185ec1f72f3598263d8ce6c7f69f7d2027d83'),
    ('tests/main-v4-readiness-first-images-joint.cjs', '02e2b9127d7036df9762a70e67d0507d3b8327e3'),
    ('tests/r15-s61-dynamic-replay.cjs', '69bf524d3d594bc78d855b2a0d543f2b2374d975'),
    ('tests/r15-s61-resume-link.cjs', '5baf6f712c02ca5e232b40d7930c117f0bc8d36a'),
    ('tests/r15-s61-s63-persistence-fence.cjs', '44b29433246ec5571cdb7ee3f3d8fa929511d602'),
    ('tests/recovery-dispatch.cjs', '3021f0df975be418079ac51317370aa2b18f1f66'),
    ('tests/wf-restart-pagination.cjs', 'c1975618ce69efd3998364530ed9da42ccbe8a7e'),
    ('tests/candidate-evidence-boundaries.cjs', '4d5bc374dd843f54d722919c9b6cff4f61bacae0'),
    ('tests/host-bug-001-011.cjs', '0dcd810b5559c4082c4d3d3a4e30a83b0df23548'),
    ('tests/m148d-104-engine-stage-matrix.cjs', '1e88621ed3029c1b056b3b3c579c05a5d2888137'),
    ('tests/engine-icon-coverage.cjs', 'c0615378629b6af34d677d860f19c2a3019761ed'),
    ('tests/v4-feedback-r15-s43-engine-seeds.cjs', 'e1417e8ee80c9267f93f4c9ad66defd922b6f731'),
    ('docs/EF-G-105-engine-rule-matrix.csv', '0a477057f48224278fceabccf33610c464bc46f0'),
    ('docs/M148D-105-ENGINE-EXECUTION-MATRIX.csv', 'e91ce8341b45b8bd203c38324a19c1daa6000bf4'),
    ('tests/v4-abcd-r6.cjs', '35d232199006edb825e61ae749e438c5e07dd6f8'),
    ('tests/v4-imu-discovery.cjs', '92360e4cb2eb56276cdca6fde51a561e1c366ec2'),
    ('tests/v4-imu-discovery-dom.py', '98ff8b5c7efce7de2134d8058fa3e0873ffbaa80'),
)

def verify_pinned_files(candidate, pins):
    seen = set()
    for name, sha in pins:
        if name in seen:
            raise ValueError('duplicate supplemental pin: '+name)
        seen.add(name)
        if len(sha) != 40 or any(char not in '0123456789abcdef' for char in sha):
            raise ValueError('invalid supplemental pin SHA-1: '+name+' expected 40 lowercase hex, actual='+repr(sha))
        expected = ('100644', sha)
        actual = candidate.get(name)
        if actual != expected:
            raise ValueError('supplemental regression or evidence identity mismatch: '+name+' expected='+repr(expected)+' actual='+repr(actual))

def ledger_immutable_sections(blob):
    start = '## 0. 唯一动态 BUG / 开发任务状态表（新会话先读）'.encode('utf-8')
    end = '## 集中清理收口：已验证范围与剩余条件'.encode('utf-8')
    a = blob.find(start)
    b = blob.find(end, a + len(start)) if a >= 0 else -1
    if a < 0 or b < 0:
        return None
    return blob[:a], blob[b:]

def ledger_is_append_only(current, previous):
    if not previous:
        return True
    c, p = ledger_immutable_sections(current), ledger_immutable_sections(previous)
    # Leading blank lines are harmless formatting; preserve every other byte.
    return bool(c and p and c[0].lstrip(b'\n').endswith(p[0].lstrip(b'\n')) and c[1] == p[1])

def active_ledger_structure_valid(blob):
    # The append-only ledger may carry historical leading blank lines; do not
    # normalize its bytes because the parent-prefix/suffix check is immutable.
    text = blob.decode('utf-8')
    return len(blob) >= 1000 and text.lstrip('\n').startswith('## ')

def verify_active_ledger(ref, candidate):
    identity = candidate.get(ACTIVE_LEDGER)
    if identity is None or identity[0] != '100644':
        raise ValueError('active acceptance ledger missing or not a regular file')
    current = git('show', ref + ':' + ACTIVE_LEDGER)
    if not active_ledger_structure_valid(current):
        raise ValueError('active acceptance ledger structure invalid')
    text = current.decode('utf-8')
    required = ('I01–I12', '2 RAW_PASS / 25 RAW_NONZERO', 'R2-15/R2-16',
                'UX-LEARN-01', 'UX-GALLERY-VERIFY-01', 'Windows host acceptance',
                'BATCH-RESULT-DEDUP-01', 'VISUAL-PROBE-COMPLETENESS-01',
                'VISUAL-NEGATIVE-BOUNDARY-01', 'GUARD-LEDGER-IDENTITY-01')
    missing = [marker for marker in required if marker not in text]
    if missing:
        raise ValueError('active acceptance ledger invariant missing: ' + ', '.join(missing))
    # Pin append-only verification to the last trusted historical ledger
    # anchor. Comparing only with the immediate parent can accidentally bless
    # a previously rewritten suffix once that bad commit becomes the parent.
    try:
        baseline = git('show', ACTIVE_LEDGER_BASE_COMMIT + ':' + ACTIVE_LEDGER)
    except subprocess.CalledProcessError as exc:
        raise ValueError('active ledger historical baseline is unavailable') from exc
    if not ledger_is_append_only(current, baseline):
        raise ValueError('active acceptance ledger rewrote trusted history; new records must be prepended')
    return {'path': ACTIVE_LEDGER, 'bytes': len(current), 'append_only': True,
            'baseline_commit': ACTIVE_LEDGER_BASE_COMMIT}

def current_authorized_pins():
    pins = {}
    def add(path, sha):
        if not path or not sha:
            return
        previous = pins.get(path)
        if previous is not None and previous != sha:
            raise ValueError('conflicting current source pins: ' + path)
        pins[path] = sha
    for path, delta in AUTHORIZED.items():
        after = delta.get('after')
        if after is not None:
            add(path, after[1])
        tests = delta.get('tests')
        if tests is None:
            test_path, test_blob = delta.get('test'), delta.get('test_blob')
            tests = [{'path': test_path, 'blob': test_blob}] if test_path and test_blob else []
        for item in tests:
            blob = item.get('blob')
            if blob is not None:
                add(item['path'], blob[1])
    return sorted(pins.items())


def check(ref):
    head = git('rev-parse', ref + '^{commit}').decode().strip()
    candidate = tree(head)
    active_ledger = verify_active_ledger(head, candidate)
    current_pins = current_authorized_pins()
    verify_pinned_files(candidate, current_pins)
    verify_pinned_files(candidate, PINNED_FILES)
    return {'head':head, 'candidate_tree':git('rev-parse',head+'^{tree}').decode().strip(),
            'current_authorized_source_pins':len(current_pins),
            'supplemental_regression_pins':len(PINNED_FILES),
            'active_ledger':active_ledger,
            'historical_branch_review':'NOT_RUN_BY_USER_DECISION',
            'admission':'PASS', 'functional_acceptance':'NOT_RUN', 'cleanup':'BLOCKED', 'release':'BLOCKED'}

def self_test():
    require(active_ledger_structure_valid(b'## ' + b'x' * 1200), 'active ledger header accepted')
    require(active_ledger_structure_valid(b'\n\n## ' + b'x' * 1200), 'active ledger preserves allowed leading blank lines')
    require(not active_ledger_structure_valid(b' \n## ' + b'x' * 1200), 'active ledger rejects leading spaces before header')
    # Reject duplicate dict-literal keys before Python silently overwrites an
    # earlier source authorization with a stale later entry.
    module = ast.parse(open(__file__, encoding='utf8').read(), filename=__file__)
    authorized_assignment = next(node for node in module.body
        if isinstance(node, ast.Assign)
        and any(isinstance(target, ast.Name) and target.id == 'AUTHORIZED' for target in node.targets))
    keys = [ast.literal_eval(key) for key in authorized_assignment.value.keys if key is not None]
    require(len(keys) == len(set(keys)), 'duplicate authorized source path')
    current_pins = current_authorized_pins()
    require(len(current_pins) > 0, 'current authorized source pins are empty')
    require(len([p for p, _ in current_pins]) == len(set(p for p, _ in current_pins)), 'duplicate current source pin path')
    pin_paths = [name for name, _ in PINNED_FILES]
    require(len(pin_paths) == len(set(pin_paths)), 'duplicate supplemental pin path')
    require(all(len(sha) == 40 and all(char in '0123456789abcdef' for char in sha) for _, sha in PINNED_FILES), 'invalid supplemental pin SHA-1 length or format')
    workflow = AUTHORIZED['.github/workflows/main-v4-initial-admission.yml']
    pins = dict(PINNED_FILES)
    require(workflow['after'][1] == pins['.github/workflows/main-v4-initial-admission.yml'])
    workflow_tests = workflow.get('tests') or [{'path': workflow['test'], 'blob': workflow['test_blob']}]
    for item in workflow_tests:
        if item['path'] in pins:
            require(item['blob'][1] == pins[item['path']], 'workflow test disagrees with supplemental pin: '+item['path'])
    # Every self-authorized regression file must pin its own exact after-blob;
    # any regression file also present in supplemental pins must agree there.
    for path, delta in AUTHORIZED.items():
        tests = delta.get('tests')
        if tests is None:
            tests = ([{'path': delta['test'], 'blob': delta['test_blob']}]
                     if delta.get('test') and delta.get('test_blob') else [])
        for item in tests:
            test_path, test_blob = item['path'], item['blob']
            if test_path in AUTHORIZED:
                require(test_blob == AUTHORIZED[test_path]['after'], 'authorized self-test blob mismatch: '+test_path)
            if test_path in pins:
                require(test_blob[1] == pins[test_path], 'authorized test blob disagrees with supplemental pin: '+test_path)
    old_ledger = ('old-prefix\n## 0. 唯一动态 BUG / 开发任务状态表（新会话先读）\nold-table\n## 集中清理收口：已验证范围与剩余条件\nold-history\n').encode('utf-8')
    new_ledger = ('new-entry\nold-prefix\n## 0. 唯一动态 BUG / 开发任务状态表（新会话先读）\nnew-table\n## 集中清理收口：已验证范围与剩余条件\nold-history\n').encode('utf-8')
    require(ledger_is_append_only(new_ledger, old_ledger))
    require(ledger_is_append_only(b'\n\n' + new_ledger, old_ledger), 'leading blank lines do not rewrite immutable ledger history')
    require(not ledger_is_append_only(new_ledger.replace(b'old-history', b'changed-history'), old_ledger))
    require(not ledger_is_append_only(new_ledger.replace(b'old-prefix', b'changed-prefix'), old_ledger))
    a = ('100644', 'a'); b = ('100644', 'b')
    require(difference({'a':a}, {'a':a,'extra':b}) == [])
    require(difference({'a':a}, {}) == ['a'])
    require(difference({'a':a}, {'a':b}) == ['a'])
    require(difference({'a':a}, {'a':('100755','a')}) == ['a'])
    delta={'a':{'before':a,'after':b,'test':'test','test_blob':a}}
    require(authorized_expected({'a':a},{'a':b,'test':a},delta)=={'a':b,'test':a})
    multi={'a':{'before':a,'after':b,'tests':[{'path':'test-one','blob':a},{'path':'test-two','blob':b}]}}
    require(authorized_expected({'a':a},{'a':b,'test-one':a,'test-two':b},multi)=={'a':b,'test-one':a,'test-two':b})
    for bad_multi in [
        {'a':b,'test-one':a},
        {'a':b,'test-one':a,'test-two':a},
    ]:
        try:
            authorized_expected({'a':a},bad_multi,multi)
        except ValueError:
            pass
        else:
            raise AssertionError('multi-test authorization accepted missing or changed regression evidence')
    for bad in [{},{'a':b,'test':b}]:
        try:
            authorized_expected({'a':a},bad,delta)
        except ValueError:
            pass
        else:
            raise AssertionError('unverified delta accepted')
    require(difference(authorized_expected({'a':a},{'test':a},delta),{'test':a})==['a'])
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
    # Supplemental pins must use exact Git blob IDs and report expected/actual identity.
    pin_a, pin_b = 'a' * 40, 'b' * 40
    verify_pinned_files({'test':('100644',pin_a)}, [('test',pin_a)])
    try:
        verify_pinned_files({'test':('100644','a')}, [('test','a')])
    except ValueError as exc:
        require('invalid supplemental pin SHA-1' in str(exc), 'supplemental pin format diagnostic missing')
    else:
        raise AssertionError('malformed supplemental pin accepted')
    try:
        verify_pinned_files({}, [('test',pin_a)])
    except ValueError as exc:
        require("expected=('100644', '"+pin_a+"')" in str(exc) and 'actual=None' in str(exc), 'supplemental pin mismatch diagnostic missing expected/actual')
    else:
        raise AssertionError('missing supplemental pin accepted')
    for snapshot, pins in [({}, [('test',pin_a)]), ({'test':('100644',pin_b)}, [('test',pin_a)]), ({'test':('100755',pin_a)}, [('test',pin_a)]), ({'test':('100644',pin_a)}, [('test',pin_a),('test',pin_a)])]:
        try:
            verify_pinned_files(snapshot, pins)
        except ValueError:
            pass
        else:
            raise AssertionError('invalid supplemental pin accepted')
    retired_path='docs/old.md'
    require(verify_retirement({retired_path:a},{retired_path:a},{},{},{retired_path:a})=={retired_path})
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
