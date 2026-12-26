# Work made by other people

Facade Explorer uses the work below. It is **not** covered by the copyright notice in [`LICENSE`](LICENSE). Each item keeps its own licence.

## Libraries

| Name | What it does here | Copyright | Licence | Licence text |
|---|---|---|---|---|
| [three.js](https://github.com/mrdoob/three.js) 0.160 | 3D drawing | 2010-2023 three.js authors | MIT | [`vendor/three/LICENSE`](vendor/three/LICENSE) |
| [MindAR](https://github.com/hiukim/mind-ar-js) 1.2.5 | Scans the card | 2020 hiukim | MIT | [`vendor/mindar/LICENSE`](vendor/mindar/LICENSE) |
| [mp4-muxer](https://github.com/Vanilagy/mp4-muxer) 5.2.2 | Packs the Snap videos | 2023 Vanilagy | MIT | [`vendor/mp4-muxer/LICENSE`](vendor/mp4-muxer/LICENSE) |
| [@mediabunny/aac-encoder](https://github.com/Vanilagy/mediabunny) 1.66.8 | Makes the video sound on phones that can't | Vanilagy | MPL 2.0 | [`vendor/aac-encoder/LICENSE`](vendor/aac-encoder/LICENSE) |
| [FFmpeg](https://ffmpeg.org/) (libavcodec 63.25.101), inside the AAC encoder | The AAC encoder itself | the FFmpeg developers | LGPL 2.1 or later | [`vendor/aac-encoder/LICENSE-ffmpeg-LGPLv2.1`](vendor/aac-encoder/LICENSE-ffmpeg-LGPLv2.1) |

### Packed inside the MindAR file

| Name | Copyright | Licence | Licence text |
|---|---|---|---|
| [TensorFlow.js](https://github.com/tensorflow/tfjs) | 2017-2023 Google LLC | Apache 2.0 | [`licenses/Apache-2.0.txt`](licenses/Apache-2.0.txt) |
| Small parts of TensorFlow.js | 2022-2023 CodeSmith LLC | MIT | [`licenses/codesmith-MIT.txt`](licenses/codesmith-MIT.txt) |
| [long.js](https://github.com/dcodeIO/long.js) | Daniel Wirtz | Apache 2.0 | [`licenses/Apache-2.0.txt`](licenses/Apache-2.0.txt) |
| [msgpack](https://github.com/msgpack/msgpack-javascript) | 2019 The MessagePack Community | ISC | [`licenses/msgpack-ISC.txt`](licenses/msgpack-ISC.txt) |
| [ml-matrix](https://github.com/mljs/matrix) | 2014 Michaël Zasso | MIT | [`licenses/ml-matrix-MIT.txt`](licenses/ml-matrix-MIT.txt) |
| [TinyQueue](https://github.com/mourner/tinyqueue) | 2017 Vladimir Agafonkin | ISC | [`licenses/tinyqueue-ISC.txt`](licenses/tinyqueue-ISC.txt) |
| [seedrandom](https://github.com/davidbau/seedrandom) | 2019 David Bau | MIT | [`licenses/seedrandom-MIT.txt`](licenses/seedrandom-MIT.txt) |

### About the AAC encoder and FFmpeg
- This app uses the FFmpeg library under the LGPL 2.1 or later. FFmpeg is not owned by Hanna Hamdi.
- `vendor/aac-encoder/mediabunny-aac-encoder.worker.js` is the unchanged file from the npm package. It is a separate file, so anyone can replace it with their own version.
- Source code: https://github.com/Vanilagy/mediabunny (encoder) and https://ffmpeg.org/download.html (FFmpeg).

## Fonts
All 7 fonts have the **SIL Open Font License 1.1**. They may be used in an app that is sold, but the fonts may not be sold on their own. The licence texts are in `assets/fonts/`.

| Font | Copyright | Licence text |
|---|---|---|
| Playfair Display (Reserved Font Name) | 2017 The Playfair Display Project Authors | [`LICENSE-playfair-display.txt`](assets/fonts/LICENSE-playfair-display.txt) |
| Inter | 2016 The Inter Project Authors | [`LICENSE-inter.txt`](assets/fonts/LICENSE-inter.txt) |
| Barlow Condensed | 2017 The Barlow Project Authors | [`LICENSE-barlow-condensed.txt`](assets/fonts/LICENSE-barlow-condensed.txt) |
| Space Mono | 2016 The Space Mono Project Authors | [`LICENSE-space-mono.txt`](assets/fonts/LICENSE-space-mono.txt) |
| Oswald (in the project, not used any more) | 2016 The Oswald Project Authors | [`LICENSE-oswald.txt`](assets/fonts/LICENSE-oswald.txt) |
| DM Sans (in the project, not used any more) | 2014 The DM Sans Project Authors | [`LICENSE-dm-sans.txt`](assets/fonts/LICENSE-dm-sans.txt) |
| IBM Plex Mono (in the project, not used any more) | 2017 IBM Corp. | [`LICENSE-ibm-plex-mono.txt`](assets/fonts/LICENSE-ibm-plex-mono.txt) |

## Title letters: Berlin Sans FB Demi
- The words "MUZIUM TEKSTIL NEGARA" on the 3D pop-up and on AR card v6 have the letter shapes of **Berlin Sans FB Demi**, a commercial font (copyright 1997 The Font Bureau, Inc.).
- The font file is not in this project. `assets/intro/title-shapes.json` holds only the outlines of these three words.
- No licence for these shapes is given here. Before the app is sold, a font licence that covers this use is needed, or a different font.

## The museum
- The name, sign and building of **Muzium Tekstil Negara** (National Textile Museum, Kuala Lumpur) belong to their owners. No rights in them are claimed.
- This is a student project, not an official app of the museum.

## Reference photos and measurements
- The photos in `reference/` belong to the people who took them. Nobody gets permission to use them from this project.
- The sizes in `reference/measurements.txt` were read from a measured drawing of the building. The drawing is not in this project and belongs to its authors.
