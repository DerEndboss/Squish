# Third-party code used by the Edit tool

| Package | Version | Licence | Use |
| --- | --- | --- | --- |
| heic-to | 1.6.7 | LGPL-3.0 | Decodes HEIC and HEIF photos to PNG. It is imported lazily (`core/load.js`) only when such a file is opened, and it ships as its own unmodified chunk. |

The editor does not add any other packages. Export encoding (PNG, JPEG, WebP, AVIF) goes through the shared codec engine in `src/engine`, whose notices are listed with the rest of the app.
