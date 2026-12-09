# Third-party notices (license audit in progress)

## NooBox provenance — corrected 2026-11-20

This extension reports an independent implementation inspired by NooBox. However, two directly inspected upstream repositories contain a **GNU GPL version 3** license file, *not* the MIT license previously quoted here:

- https://github.com/AInoob/NooBox — current default branch `bello`, `LICENSE` is GNU GPL v3.
- https://github.com/RageCoke1466/NooBox — current default branch `master`, `LICENSE` is GNU GPL v3.

A copy of the license from AInoob/NooBox is retained in `LICENSES/GPL-3.0.txt` as source-license evidence. Nine icon assets in `icons/engines/` have Git blob object identifiers identical to NooBox equivalents. For an exact mapping, refer to `docs/THIRD-PARTY-PROVENANCE-1.19.0.md`.

**This notice is not a determination of the licensing status of all JingSou code.** The provenance of every borrowed asset, relevant authorship, exact upstream revisions, and any applicable trademark rights should be validated before any public or commercial distribution. Describing the application as an independent rewrite does not negate obligations for copied assets. No GPL-to-MIT relicensing authorization has been established.

## TensorFlow.js and MobileNet

TensorFlow.js and the TensorFlow.js MobileNet model package are distributed
under the Apache License 2.0. The bundled model is used solely for on-device
image classification. Copyright their respective contributors.

The complete license is included at `LICENSES/Apache-2.0.txt`.

### Component provenance and integrity

- TensorFlow.js 4.22.0: https://github.com/tensorflow/tfjs
  - `vendor/tf.min.js`: `300dfae273d20b4046f46a06d735688f03675a807561e9bcb5f664eb2f3d2831`
- TensorFlow.js MobileNet 2.1.1: https://github.com/tensorflow/tfjs-models/tree/master/mobilenet
  - `vendor/mobilenet.min.js`: `8d647cdfef79d37353fea7a1645a451aca63b0118ad1ec21d451026386411f9e`
- MobileNet V2 0.50 classification model: https://tfhub.dev/google/imagenet/mobilenet_v2_050_224/classification/2
  - `models/mobilenet/model.json`: `974a75b75c30ac499229435353c65c64db98781d20c87303e745c69dd99ae4aa`
  - `models/mobilenet/group1-shard1of2.bin`: `4d32be7f3ba4c7ff3b7ee7d805715f4d4e48b94712b93b16982b220b4c686dcc`
  - `models/mobilenet/group1-shard2of2.bin`: `47fcd534652e923fef5ba671f71bd5453157d7c650ee23f2158937d10210049e`
- Nine search-engine logo files are byte-for-byte identical at the Git blob object level to corresponding resources in the GPL-3.0-licensed NooBox upstream trees; see `docs/THIRD-PARTY-PROVENANCE-1.19.0.md`. Their origin and license obligations require review before release; do not assume MIT authorization. Existing SHA-256 checksums remain tracked in `SHA256SUMS`.
