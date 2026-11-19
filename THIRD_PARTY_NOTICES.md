# Third-party notices

This project is an independent rewrite inspired by NooBox.

NooBox is distributed under the MIT License:

Copyright (c) the NooBox contributors, including RageCoke1466 and AInoob.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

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
- Search-engine logo assets were derived from the MIT-licensed NooBox distribution identified above. Their file-level SHA-256 values are recorded in `SHA256SUMS` in each release package.
