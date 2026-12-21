# Design system: Workbench

Squish is one professional image workbench in the browser: a calm, dense app frame (sidebar, top bar, workspace, inspector, status bar) in the family of Seatsketch Studio, with Squish red as the only accent. `design.md` holds the locked rules; this page lists what the code gives you and how a tool plugs into the frame.

Light is the default, dark is `:root[data-theme="dark"]`. Everything below works in both because it only reads tokens from `src/tokens.css`, the one file that may hold a literal colour or font family.

## Tokens (`src/tokens.css`)

| Token | Light | Role |
| --- | --- | --- |
| `--color-app`, `--color-panel` | `#f5f2ed` | page ground, sidebar, top bar, inspector, status bar |
| `--color-canvas` | `#faf8f4` | the workspace |
| `--color-field` | `#fffdf9` | inputs, secondary buttons, the raised segment |
| `--color-hover`, `--color-press` | `#ece7df`, `#e3ddd3` | hover and pressed fills, the disabled fill |
| `--color-line`, `--color-line-strong` | `#e6e0d7`, `#d6cec2` | 1px hairlines; quiet borders (palette footer, kbd, the sidebar search field) |
| `--color-control-line` | `#8f8678` (dark `#7a7167`) | the edge of inputs, selects, secondary buttons, the segmented track and switch tracks, and the slider track: at least 3:1 against field, panel and canvas (WCAG 1.4.11, checked in `src/tokens.test.js`). `design.md` still says `--color-line-strong` for these edges; the contrast test wins |
| `--color-ink`, `--color-muted` | `#26221e`, `#665e55` | text; labels and captions (5.7:1 on panel, 4.7:1 on the pressed fill) |
| `--color-faint` | `#aaa196` | decoration only, never text |
| `--color-accent`, `--color-accent-hover`, `--color-accent-ink`, `--color-accent-soft` | `#c8283a`, `#b02132`, `#fff`, `#f7e3e5` | primary action, current selection, focus, slider fill, switch on state |
| `--color-danger`, `--color-danger-soft` | `#b93a2a`, `#f8e8e3` | failures: text and soft fill with an icon, never the accent |
| `--color-success`, `--color-warn`, `--color-warn-soft` | `#3a742f`, `#9a5214`, `#f7ecdf` | saved percent, caution |
| `--color-tip`, `--color-tip-ink`, `--color-scrim` | `#2b2723`, `#f6f2ec`, `rgb(20 16 12 / .45)` | tooltips and toasts; dialog backdrop |
| `--color-check-a`, `--color-check-b` | | the checkerboard behind transparent images |
| `--shadow-float`, `--shadow-pop` | | floating things only: slider thumb, popovers; dialogs |
| `--font-sans`, `--font-mono` | | Inter Variable (bundled, latin and latin-ext); mono for aligned digits |
| `--fs-caption` 12, `--fs-label` 13, `--fs-body` 14, `--fs-title` 16, `--fs-lead` 20 | | the whole type scale; weights 400, 500, 600 |
| `--space-1` to `--space-8` | 4, 8, 12, 16, 24, 32px | the spacing scale (there is no 5px or 10px) |
| `--radius-control` 6px, `--radius-panel` 8px, `--radius-round` | | `--radius-round` only for switches and slider thumbs |
| `--sidebar-w` 216px, `--topbar-h` 48px, `--statusbar-h` 28px, `--inspector-w` 320px, `--bottombar-h` | | frame geometry |
| `--control-h` | 28px (44px on `pointer: coarse`) | height of buttons, inputs, selects |
| `--dur` 120ms, `--ease` | | motion: colour, background, border and opacity only |
| `--z-raised`, `--z-sticky`, `--z-nav`, `--z-modal`, `--z-toast`, `--z-tooltip` | | layers |

Contrast is computed, not eyeballed: `src/tokens.test.js` fails if any text pair (ink, muted, danger, success, warn, accent ink, tip ink on their surfaces, light and dark) drops under 4.5:1. The muted, success, danger and warn values are darker than the Seatsketch originals for that reason.

## The frame (`src/app/`)

From 60rem the page is one `100dvh` grid and never scrolls; panels scroll inside themselves. Below 60rem the sidebar becomes a fixed bottom bar of the five tools, the top bar stays, the inspector stacks under the workspace, the status bar is hidden and the page scrolls.

| Part | Component | Notes |
| --- | --- | --- |
| Sidebar | `Sidebar.jsx` | 216px. Mark and wordmark, a search field that opens the command palette (Ctrl or Cmd+K), then `Images` (Convert, Edit) and `Vector` (Trace, Optimize, Draw), then language, theme, install (only when offered) and About. 60rem to 75rem: 184px wide, labels kept. One `<nav>` (the only landmark; the sidebar is a plain `div`): CSS turns it into the bottom bar on phones. The sidebar comes first in the DOM (it is first on desktop); on phones the bar is visually last, which the skip link covers. Bottom bar labels never wrap or hyphenate and keep an 11px floor. The current entry has `aria-current="page"`. |
| Top bar | `TopBar.jsx` | Fixed 48px from 60rem and never wraps. Tool name (`h1`) and file name (muted, `No file open` until a tool names one), then the tool's actions (slot; scrolls sideways when crowded, 4px padding keeps focus rings inside), then the one primary action (slot), then the inspector toggle (only when a tool renders an inspector; its label says "Hide" or "Show inspector", with `aria-expanded` and `aria-controls` instead of `aria-pressed`, so a screen reader never announces two states). On phones a search button, and language, theme, install and About folded into a menu button; the actions get a second row. In the installed app with the window controls overlay the bar reserves the controls' corner (`env(titlebar-area-*)`) and its empty space drags the window |
| Workspace | `<main id="main">` in `AppFrame.jsx`, plus `<Workspace>` | `main` is the focus target of the skip link and of tool switches. A tool puts `<Workspace>` inside it for its canvas. |
| Inspector | `<aside class="inspector">` | 320px, scrolls on its own, hidden by the toggle (stored in `localStorage` as `squish:inspector`). The column only exists while a tool renders an `<Inspector>`. |
| Status bar | `StatusBar.jsx` | 28px. Left: lock and "Nothing leaves your device". Centre: what the tool reports (slot). Right: version (opens About) and Licenses. |
| About | `AboutDialog.jsx` | What Squish is, one line per tool (what it can do), a button for the shortcut sheet, the version (from `package.json`), the notices link, MIT. |
| Command palette | `CommandPalette.jsx` | Ctrl or Cmd+K, the sidebar search field or the top bar search button (phones). See Commands below |
| Shortcut sheet | `ShortcutSheet.jsx`, `shortcuts.js` | `?` or the palette or About. Data in `shortcuts.js`: only keys that exist. **When a tool changes a key, change it there too** |

`AppFrame` takes the active registry entry and renders the tool as `children`. `App.jsx` wires it: route, lazy tool, error boundary, page meta, focus on switch.

## Slots (`src/app/slots.jsx`, `src/app/slotsContext.js`)

A tool puts content into shell-owned regions with components, without prop drilling. The children are portalled, so they keep the tool's state and context. Each slot component takes `active` (default `true`).

| Export | Props | Where it renders |
| --- | --- | --- |
| `<Workspace>` | `padded` (16px padding), `scroll` (`"auto"`, or `"none"` for a tool that scrolls and pans itself), `className`, any div props | the scrolling canvas area, background `--color-canvas`. Below 60rem the page scrolls; `scroll="none"` gets `min-height: 60dvh` there |
| `<TopbarActions>` | `children` | left cluster of the top bar after the title: undo, redo, zoom, compare, open |
| `<TopbarPrimary>` | `children` | right of the top bar: the one accent button (Export, Download, Download all) |
| `<Inspector>` | `children` | the right panel (under the workspace on phones). Compose it from `InspectorSection`. Mounting it creates the column and the toggle |
| `<StatusInfo>` | `children` | centre of the status bar: plain text and spans (dimensions, size, saved percent, zoom) |
| `<ToolTitle>` / `useToolTitle(file, active)` | `file` | the file name next to the tool name; clears when the tool unmounts |
| `SlotsProvider` | | wraps the app (`App.jsx`) |
| `useSlots()`, `useSlotRef(name)` | | shell side: slot state and the ref callbacks of the slot nodes (`topbarActions`, `topbarPrimary`, `inspector`, `status`) |

Rules:
- Outside a provider (a tool rendered alone in a test) every slot component renders its children in place, so tool tests need no frame.
- The SVG tool keeps every visited mode mounted while hidden. A mode must pass `active={mode === current}` to every slot component and `ToolTitle`, or hidden modes would stack their content in the shell.
- The first render of a slot renders nothing until the shell's node exists; it appears one commit later.
- Do not put layout on the slot nodes; style the content you put in.

## Primitives (`src/ui/`)

| Export | Props | Notes |
| --- | --- | --- |
| `Button` | `variant` `"primary" \| "secondary" \| "ghost"`, `size` `"sm" \| "md" \| "lg"`, `icon`, `href` | 28px (`sm` 24px, `lg` 36px), 6px radius, 13px 500. One primary per screen. A disabled button keeps its shape and loses contrast |
| `IconButton` | `icon`, `label` (required: aria-label and tooltip), `shortcut`, `pressed` | 28px square (40px below 37.5rem, 44px on a touch screen), hover fill; `pressed` makes it a toggle |
| `Segmented` | `label`, `options [{id,label}]`, `value`, `onChange`, `fill` | bordered track, chosen segment raised on `--color-field`; `fill` stretches it |
| `Slider` | `label`, `value`, `min`, `max`, `step`, `onChange`, `format`, `disabled` | value right-aligned on the label row, accent fill, bipolar ranges fill from zero |
| `Switch` | `label`, `checked`, `onChange`, `hint` | label left, 32 by 18 switch right |
| `Field` | `label`, `hint` | stacked label above a control; `.input` is the 28px input and select class |
| `InspectorSection` | `title`, `action`, `children` | titled block, 1px rule below, 16px padding, 8px row gap. Never a card inside a card |
| `InspectorTabs` | `label`, `tabs [{id,label}]`, `value`, `onChange`, `idPrefix` | text tabs, 2px accent underline, arrow keys; buttons get `${idPrefix}-tab-${id}`, point at `${idPrefix}-panel-${id}` |
| `Row`, `Label` | `label`, `htmlFor`, `stack` | label left and control right; `stack` puts the label over a full-width control |
| `InspectorFooter` | `children` | pinned to the bottom of the inspector (Apply, Reset); last child of `<Inspector>` |
| `EmptyState` | `mark` (default `true`), `markSize` (40 to 64, default 48), `icon`, `title`, `text`, `openLabel`, `accept`, `multiple`, `onFiles`, `hints`, `active`, `children`, `inputProps` | the calm dashed drop target. Its illustration is the quiet squeeze mark (`src/ui/Mark.jsx`, a flat tile with a muted glyph, so the screen keeps one filled accent surface): leave `icon` out and it shows; pass `icon="image"` (any `Icon` name) to use an icon instead, or `mark={false}` for no illustration. It opens the file picker; drop and paste intake stay with the tool (`src/shared/intake.js`). `active` highlights while something is dragged over |
| `Icon`, `Svg` | `name`, `size` | 24px grid, 1.75 stroke. Names: convert, edit, trace (also `svg`), optimize, draw, about, search, keyboard, panel, inspector, menu, chevron, sun, moon, auto, download, upload, trash, plus, check, x, compare, zip, undo, redo, crop, rotate, flip, text, pen, image, install, globe, lock, sparkle, copy, code, grid. A tool that needs more keeps them in its folder with `Svg` |

Classes that stay: `.btn`, `.btn-primary`, `.btn-secondary`, `.btn-ghost`, `.btn-sm`, `.btn-lg`, `.btn-icon`, `.icon-btn`, `.seg`, `.slider`, `.switch`, `.field`, `.input`, `.dialog`, `.toast`, `.num`, `.muted`, `.visually-hidden`.

- **Dialogs**: add `class="dialog"` to a native `<dialog>` (8px radius, `--shadow-pop`, scrim). Open with `showModal()`; `AboutDialog.jsx` is the reference.
- **Toasts**: `class="toast"`, fixed bottom centre above the status bar (above the bottom bar on phones), `--color-tip` fill. `UpdateToast` in `InstallButton.jsx` is the reference.
- **Tooltips**: `data-tip="Label"` (and `data-key="Ctrl+Z"`, shown after the label in muted type) on any element; `data-tip-pos="right|left|above"` (default below, flipped at the edges). One shared bubble (`src/ui/TooltipHost.jsx`, mounted by the frame, in the popover top layer): never clipped by a scrolling strip, above dialogs, shown after 400ms of mouse hover and at once on keyboard focus, off on touch, off where the label is visible anyway (the expanded sidebar). `IconButton` sets them. Use `formatKeys("Mod+Z")` from `src/app/shortcuts.js` for the key text (Ctrl or the Command key).
- **Focus**: one global `:focus-visible` ring, 2px accent with 2px offset, instant. **Coarse pointers**: controls 44px, inputs 16px. **Forced colours**: real borders and `Highlight` for chosen states, at the end of `src/styles.css`. **Reduced motion**: handled in `src/base.css`.

## Patterns

- **One accent action.** The top bar's primary button is the only filled accent surface on a screen. Chosen states use `--color-accent-soft` or a 2px accent edge.
- **Empty state, then work.** A tool shows `EmptyState` inside `<Workspace>` until it has a file, then its real canvas. The inspector may stay mounted with disabled controls, or mount when the file arrives.
- **Failures** are a danger-coloured icon and the reason in plain words, in the row or section where they happened.
- **Numbers align.** Inter's tabular figures (`font-variant-numeric: tabular-nums`, set on `body`); use `--font-mono` only where a column of digits needs a fixed width.
- **Never**: die-cut borders, hard shadows, tilts, count-up animation, display faces, all caps, gradient fills, pill buttons, emoji icons, cards inside cards, red text on paper, a literal colour or font outside `tokens.css`, `transition: all`.

## How a tool plugs in

1. Register the entry in `src/tools/registry.js` (`id`, `group`, `icon`, `label`, `hash`, `module`, `description`); a tool module is `src/tools/<module>/index.jsx` and default-exports a component. The shell gives it a `mode` prop when the entry has one.
2. Render `<Workspace>` as the root, and put the canvas, table or empty state in it.
3. Render `<ToolTitle file={name} />`, `<TopbarActions>`, `<TopbarPrimary>`, `<Inspector>` and `<StatusInfo>` where the state lives; build the inspector from `InspectorSection`, `Row`, `Slider`, `Segmented`, `Switch`.
4. Strings go through `tr()` with entries in `src/i18n/dict/<module>/{de,es,zh,hi}.js`. Use only tokens from the table above.
5. Give the palette your main actions with `useCommands(entryId, list, active)` (see Commands below) and use `<EmptyState>` for the empty screen, so the squeeze mark shows.
6. Test the tool alone: slots render in place without a frame, so `render(<Tool />)` still works.

## Commands, shortcuts and the installed app

**Command palette.** Ctrl or Cmd+K (also the sidebar search field, and the search button in the top bar on phones) opens a dialog with a filter field and a keyboard-driven list: the tool's own commands, then Go to each other tool, Open files, Change theme, Language, Show or hide the inspector, Install app (when offered), Keyboard shortcuts and About. The field is an ARIA combobox and the list a listbox (`aria-activedescendant`, focus never leaves the field). Matching (`src/app/fuzzy.js`) is by word start, substring or a close subsequence, ignoring case and Latin accents, over the label, the hint and hidden English keywords, so "heic", "svgo" or "pixelate" find the right tool.

A tool adds its actions to the palette while it is open (`src/app/commands.js`):

```js
const commands = useMemo(() => [
  { id: "open", label: tr("Add images"), keys: "Mod+O", run: openPicker },           // replaces the built-in Open files
  { id: "clear", label: tr("Clear the list"), keywords: ["remove", "reset"], run: clear },
], [lang]);
useCommands("convert", commands, active);          // entry id: convert, edit, trace, optimize or draw
```

`label` is already translated (rebuild the list when the language changes), `hint` is a muted right-hand word, `keys` a display string where `Mod` shows as Ctrl or the Command key, `group` a translated heading (default "Actions"), `icon` an `Icon` name, `keywords` extra search words (English ones help), `disabled` hides it. Commands are keyed by entry id, not module, so Trace and Draw do not see each other's. `registerCommands(entryId, list)` is the plain form and returns the unregister function. A tool that registers nothing still gets Open files: the palette clicks the first visible file input inside `<main>` (the `EmptyState` input) or the top bar (an "open another" picker), and hides the command when there is none.

**Keys.** The shell owns Ctrl/Cmd+K and `?`; it binds no other global key (the tools own Ctrl+O, Ctrl+S, Ctrl+Z). A tool that gives `?` a meaning of its own (Edit's key help) calls `preventDefault()` in its handler: the sheet waits one task and stays closed when the key was claimed. Tool key handlers must keep ignoring text fields, which also keeps them quiet while the palette is open.

**Installed app.** `public/manifest.webmanifest` has `display_override: ["window-controls-overlay", "standalone"]` (the top bar merges with the title bar; CSS at the end of `src/app/frame.css`) and `file_handlers` for png, jpg, jpeg, webp, avif, gif, bmp, heic, heif and svg. `src/shared/launch.js` consumes `launchQueue`: pictures go to Convert, SVG files to Optimize, through `sendTo(toolId, files, mode)` in `src/shared/handoff.js` (the optional `mode` picks the svg mode; a mixed launch ends on Convert). The service worker and the CSP are unchanged.
