# Third-party code in the SVG tool

| Package | Version | License | Used for |
| --- | --- | --- | --- |
| imagetracerjs | 1.2.6 | Unlicense (public domain) | Turning a picture into vector paths (Trace mode). Runs in a Web Worker. |
| svgo | 4.1.0 | MIT, copyright (c) Kir Belevich | Shrinking SVG code (Optimize mode). Browser build, runs in a Web Worker. |

Everything else in this folder (the document model, the sanitiser, the editor and its colour picker) is written for this project.

Both packages run entirely in the browser. Nothing is uploaded.

## imagetracerjs

Released into the public domain under the Unlicense. The full text ships with the package (`node_modules/imagetracerjs/LICENSE`).

## svgo

MIT License. Copyright (c) Kir Belevich. The full text ships with the package (`node_modules/svgo/LICENSE`) and must stay with any copy of it.
