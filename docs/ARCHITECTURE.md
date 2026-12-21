# Squish architecture

Squish is a pure client app: Vite 8, React 19, JavaScript (no TypeScript), Node 24. No backend, nothing is uploaded.
All image work runs in the browser, mostly in Web Workers, using WebAssembly codecs (`@jsquash/*`).

## Layout

```
src/app/        shell: App, AppFrame (grid), Sidebar, TopBar, StatusBar, About, command palette (commands.js registry), shortcut sheet, slots (tool content into the frame)
src/shared/     theme.js, route.js (hash routing), handoff.js (tool -> tool), launch.js (open with Squish), intake.js (drop/paste/folders), download.js, pwa.js
src/ui/         Button, IconButton, Segmented, Slider, Switch, Field, InspectorSection (+ tabs, Row, footer), EmptyState, Icon (+ <Svg>)
src/engine/     decode / resize / encode pipeline, worker pool (shared by every tool)
src/i18n/       core.js (tr, trn, msg, num, fixed), index.js (useLang, chooseLang), dict/<area>/<lang>.js
src/tools/      registry.js (five sidebar entries) and one folder per tool module: convert/, editor/, svg/ (each default-exports a React component)
public/         static files (favicon, manifest, robots, sitemap, service worker)
```

## Tools

A tool is `src/tools/<id>/index.jsx` with a default-exported component, listed in `src/tools/registry.js`. It is loaded
lazily. A tool owns its folder, its i18n dictionaries `src/i18n/dict/<id>/{de,es,zh,hi}.js` and its CSS file
`src/tools/<id>/<id>.css` (imported from its `index.jsx`). Shared chrome (`src/app`, `src/ui`, `src/shared`,
`src/styles.css`, `src/tokens.css`) is changed only when a task says so; a tool that needs more icons or controls keeps
them in its own folder.

Tools pass images to each other with `sendTo("edit", files)` (and `sendTo("svg", files, "optimize")` for an svg mode) from `src/shared/handoff.js`; the receiving tool calls
`takePending(id)` on mount and `onPending(id, fn)` for later sends.

## Engine

`src/engine/pipeline.js` runs inside `worker.js`; `client.js` is the worker pool (`createPool().run(file, options)`).
`options.js` holds the option model, `format.js` the size/percent formatting. Output is `{ bytes, formatId, kept, width,
height, outWidth, outHeight }`. Codecs are WASM, so unit tests cover the pure helpers and the browser behaviour is
checked with `scripts/` smoke runs (Playwright) against the built app.

## Language

English, German, Spanish, Simplified Chinese, Hindi. The English template is the key: `tr("Saved {n}%", { n })`,
`trn(n, one, other, vars)`, `msg()` for module-level constants. `src/i18n/i18n.test.js` scans the sources: every literal
(double-quoted, on one line) needs an entry in all four dictionaries of the tool's area, with the same `{placeholders}`.
Dictionaries are flat across areas: the same English key in two areas gets one translation, so a second meaning gets its
own key.

## Design

The Workbench look (locked rules in `design.md`, tokens, frame, slots and primitives in `docs/DESIGN-SYSTEM.md`): warm paper surfaces, hairline borders, small precise type (Inter Variable, bundled latin and latin-ext, no CDN) and one red accent. Light and dark (`:root[data-theme="dark"]`) tokens live in `src/tokens.css`, the only file with literal colours or font families.

The app is a frame: sidebar (five tools in two groups), top bar, workspace, inspector and status bar, one `100dvh` grid from 60rem (a narrower labelled sidebar up to 75rem), a bottom bar and a scrolling page below it. The shell owns the frame and each tool fills regions of it through slots (`src/app/slots.jsx`): `<Workspace>`, `<TopbarActions>`, `<TopbarPrimary>`, `<Inspector>`, `<StatusInfo>` and `<ToolTitle>`. Routing is hash based and has two parts, the tool module and, for the SVG module, the mode: `#/convert`, `#/edit`, `#/svg` (Trace), `#/svg/optimize`, `#/svg/draw` (`src/shared/route.js`). The registry lists the five sidebar entries; Trace, Optimize and Draw share the one lazy SVG module, which stays mounted while the visitor moves between them.

Layouts must work from 320px phones to wide desktops. No `transition: all`; animate colour, background, border and opacity only; respect `prefers-reduced-motion`; every interactive element has `:focus-visible`. The text contrast of every token pair is checked by `src/tokens.test.js`.

## Security

The production page carries a Content-Security-Policy `<meta>` (`scripts/vite-csp.mjs`): own files only, `blob:`/`data:` for
images the app creates, `wasm-unsafe-eval` for the codecs, and the hash of the one inline theme script. Nothing may need
`unsafe-eval`: use `heic-to/csp`, never `heic-to`. `npm run smoke` fails on any CSP violation. Hosts should also send
`frame-ancestors 'none'`, which a meta tag cannot carry. The share-target handler in the service worker refuses posts from
other origins and keeps images only. CI runs `npm run smoke` and `npm run smoke:pwa` against the production build.

## Conventions

- ESLint with `complexity` 10 or less, no unused variables (uppercase or `_` prefixed names ignored), react-hooks rules as
  errors. Split functions instead of disabling rules.
- Tests next to the code as `*.test.js(x)`, run in jsdom. No binary fixtures in the repo; generate them in the test.
- Lowercase conventional commits (`feat:`, `fix:`, `docs:`, `chore:`). Everything in the repo is English.
- Done means `npm run lint` (no warnings), `npm run test:run` and `npm run build` all green.
