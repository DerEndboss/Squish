# Third-party code used by the Convert tool

| Package | Version | Licence | Used for |
| --- | --- | --- | --- |
| heic-to | 1.6.7 | LGPL-3.0 | Decoding HEIC and HEIF photos (libheif compiled to WebAssembly). Loaded with a dynamic `import("heic-to/csp")` into its own chunk, only when a HEIC file is added. It is not bundled with the rest of the app, so the library can be replaced independently. |

The codecs shared by all tools (`@jsquash/*`, `upng-js`, `fflate`) are listed in the root notices, not here.
