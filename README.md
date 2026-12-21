# Squish

Convert, shrink, edit and trace images. Free, open source, and everything happens in your browser: your images are never uploaded.

**Use it at [squish.pixel-cursor.com](https://squish.pixel-cursor.com/)**. It also installs as an app and works offline.

![Convert, light](docs/screenshots/convert-light-desktop.png)

| Dark | Phone | Edit | Trace | Command palette |
| --- | --- | --- | --- | --- |
| ![Convert, dark](docs/screenshots/convert-dark-desktop.png) | ![Convert on a phone](docs/screenshots/convert-light-mobile.png) | ![Edit](docs/screenshots/edit-light-desktop.png) | ![Trace](docs/screenshots/trace-light-desktop.png) | ![Command palette](docs/screenshots/palette-light-desktop.png) |

## What it does

Squish is one workbench with five tools in a sidebar: **Convert** and **Edit** for images, **Trace**, **Optimize** and
**Draw** for vector graphics. Each tool has its canvas in the middle and its settings in the panel on the right.

**Convert**: turn a pile of images into the format and size you need.

- Batch conversion of JPEG, PNG, WebP, AVIF, HEIC, GIF, BMP and SVG inputs to JPEG, PNG, WebP or AVIF.
- Quality control, PNG colour reduction and resizing by longest side.
- A target file size: "under 200 kB", and Squish finds the quality that fits.
- A before and after slider to compare a result with the original.
- Metadata, including GPS location, is removed by default.
- Download one file or a zip. Drop whole folders.

**Edit**: a small photo editor.

- Crop, rotate, flip and resize.
- Adjustments and filters.
- Blur or pixelate a region (faces, licence plates, addresses).
- Draw, add shapes and text.
- Undo and redo, then export.

**Trace**: turn a photo or a logo into an SVG, with presets and tracing options.

**Optimize**: make an SVG file smaller without changing how it looks.

**Draw**: draw and edit vector graphics in a small editor, and export them as SVG.

Around the tools:

- **Command palette** (Ctrl or Cmd+K): jump to any tool, open files, switch theme or language, show the shortcuts. Every
  tool can add its own actions to it.
- **Keyboard shortcuts**: `?` lists the keys the tools have (undo and redo, open, export, zoom, tool letters, and more).
- **Installable**: works offline once installed. On desktop Chromium the window title bar merges with the top bar, and
  Squish shows up in "Open with" for images (PNG, JPEG, WebP, AVIF, GIF, BMP, HEIC and SVG). On Android it is also a share
  target for images.
- Light and dark theme (or follow the system), five languages (English, German, Spanish, Simplified Chinese, Hindi),
  touch, mouse and keyboard, from a 320px phone to a wide desktop.

## Privacy

Squish has no backend. There is no server that could receive your images, because the app is only static files.

- Files are read with the browser's File API and decoded, processed and encoded on your device, in Web Workers, using
  WebAssembly codecs. The app never calls `fetch` or `XMLHttpRequest` with your data.
- There is no analytics, no tracking, no cookies and no third-party requests: fonts and code are bundled and served from
  the same origin.
- Only preferences such as theme and language are stored in the browser, never your images.
- The service worker caches the app's own files so it can run offline. It never stores your images.
- You can check this yourself: open your browser's network panel and convert a file, or switch to airplane mode and watch
  it keep working.

## Supported formats

| | Read | Write |
| --- | --- | --- |
| JPEG | yes | yes |
| PNG | yes | yes |
| WebP | yes | yes |
| AVIF | yes | yes |
| HEIC / HEIF | yes | no |
| GIF (first frame) | yes | no |
| BMP | yes | no |
| SVG | yes (rasterized) | yes (SVG tool) |

## Install and offline use

- **Chrome, Edge and other Chromium browsers (desktop and Android):** use the install button at the bottom of the sidebar, or the browser's
  own install option. Installed on Android, Squish also shows up in the system share sheet for images; installed on desktop,
  it is offered under "Open with" for image files, and its title bar merges with the top bar where the browser supports it.
- **iPhone and iPad (Safari):** tap Share, then Add to Home Screen.
- After your first visit the app shell and the common codecs are cached. The larger codecs (AVIF) are cached the first time
  you use them, so they also work offline afterwards.
- A new version is picked up in the background and used the next time you open the app. A small "reload" notice lets you
  switch right away.

## Browser support

Current versions of Chrome, Edge, Firefox and Safari (Chromium, Gecko and WebKit). Squish needs WebAssembly, Web Workers
(module workers: Chrome 80, Safari 15, Firefox 114) and the File API. Without JavaScript it shows a short notice, because
there is nothing to run.

## Quick start

Requires Node 24.

```sh
npm ci
npm run dev        # development server on http://127.0.0.1:5173
npm run build      # production bundle in dist/ (includes the service worker)
npm run preview    # serve dist/ locally
npm run lint       # eslint, no warnings allowed
npm run test:run   # unit tests (vitest, jsdom)
```

More scripts:

| Script | What it does |
| --- | --- |
| `npm run icons` | regenerates the app icons, favicon and social card in `public/` with a local Chromium |
| `npm run screenshots` | captures light and dark, desktop (2x) and phone screenshots of the five tools, empty and with a result, plus the compare dialog and the command palette on desktop, into `docs/screenshots/` (or `--out <dir>`) |
| `npm run notices` | regenerates `THIRD_PARTY_NOTICES.md` from the installed dependencies |
| `npm run smoke:pwa` | against a served production build: checks the manifest, then goes offline and converts an image |
| `npm run smoke` | against a served production build: converts an image, opens one in Edit, traces the SVG sample, opens Optimize and Draw, checks the frame on desktop and phone, and fails on any console error or CSP violation |

The browser scripts use Playwright with a Chromium that is already installed (`~/.cache/ms-playwright`); they do not
download one.

## How it is built

- Vite 8, React 19 and plain JavaScript (no TypeScript), no backend.
- Image codecs are WebAssembly from the jSquash packages (`@jsquash/*` on npm: mozjpeg, libwebp,
  libavif, oxipng, resize), running in a small pool of Web Workers so the interface never freezes. HEIC decoding uses
  `heic-to` (libheif), loaded as a separate chunk only when a HEIC file is opened.
- The service worker is hand-written and generated at build time by a small Vite plugin (`scripts/vite-sw.mjs`): the app
  shell and small files are precached, big codecs are cached on first use, and old versions are cleaned up.
- Design tokens in CSS custom properties, one warm paper palette with a single red accent, light and dark theme.
- Translations are plain key-to-string dictionaries; the English text is the key.

```
src/app/        shell: sidebar, top bar, workspace, inspector and status bar, command palette, slots for the tools
src/shared/     theme, hash routing, tool-to-tool hand-off, file intake, downloads, PWA and file-open glue
src/ui/         buttons, sliders, switches, inspector parts, empty state and icons shared by the tools
src/engine/     decode, resize and encode pipeline and the worker pool
src/i18n/       translation core and the dictionaries
src/tools/      convert/, editor/ and svg/ (Trace, Optimize and Draw), one folder per tool
public/         icons, manifest, robots.txt and sitemap.xml
scripts/        service worker build step, icons, screenshots, notices and smoke tests
docs/           architecture notes
```

## Self-hosting

Squish is a folder of static files: build it and serve `dist/` from any web server over HTTPS (service workers need it).
Three details matter:

- Serve `sw.js` with `Cache-Control: no-cache` so updates are noticed. Hashed files in `assets/` can be cached for a year.
- Serve `.wasm` as `application/wasm` and `manifest.webmanifest` as `application/manifest+json`.
- Routing uses the URL hash (`#/convert`), so no rewrite rules are needed.

## Contributing

Issues and pull requests are welcome, see [CONTRIBUTING.md](CONTRIBUTING.md). To report a security problem, see
[SECURITY.md](SECURITY.md).

## License

Squish is released under the [MIT License](LICENSE). Third-party software and its licences, including the LGPL-3.0
licensed `heic-to`, are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
