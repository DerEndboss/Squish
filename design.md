# Squish design system: Workbench

Locked. Every screen, tool and component follows this file. It replaces the earlier Sticker look completely: no die-cut borders, no hard offset shadows, no tilts, no display face, no pill buttons, no marketing hero.

## Idea

Squish is one professional image workbench that runs in the browser, in the family of Seatsketch Studio: a calm, dense, tool-first app frame. Quiet warm-paper surfaces, hairline borders, small precise type, and one red accent used once per screen. It must read as a native desktop app (Figma, Affinity), not as a landing page and not as a toy. The first thing a visitor sees is the workspace, never a headline.

Reference to compare against: `~/GitHub/SeatsketchStudio/docs/screenshot.png` (top bar, icon rail, canvas, inspector, status bar).

## App frame (60rem and wider)

The page never scrolls; panels scroll inside themselves. One CSS grid fills `100dvh`:

```
+-------------------------------------------------------------+
| sidebar |  topbar (48px)                                    |
| (216px) +-------------------------------+-------------------+
|         |  workspace (flex)             | inspector (320px) |
|         |                               |                   |
|         +-------------------------------+-------------------+
|         |  status bar (28px)                                |
+-------------------------------------------------------------+
```

- **Sidebar** (216px, left, `--color-panel`, 1px right border): the Squish mark and wordmark on top, then the tools as one labelled list in two groups, `Images` (Convert, Edit) and `Vector` (Trace, Optimize, Draw). Each item: 18px icon, label, 36px high, 6px radius; the current item has `--color-hover` fill and a 2px accent bar on its left edge. At the bottom: language, theme, install (when offered), About. Between 60rem and 75rem it narrows to 184px but keeps its labels: an icon-only rail hides what the tools are called.
- **Top bar** (48px, `--color-panel`, 1px bottom border): left, the tool title and the current file name (muted, ellipsised); then the tool's own actions (undo and redo, zoom, compare, open); right, the single primary action of the screen (Export, Download, Download all), filled accent. The tool puts its content here through a slot; the shell owns the bar.
- **Workspace** (`--color-canvas`): the work. The empty state is a calm centred drop target: a dashed 1px border, one sentence on what this tool does, an Open button, and the paste and drop hints. Never a headline in a display face.
- **Inspector** (320px, right, `--color-panel`, 1px left border): the tool's settings as titled sections separated by 1px rules, section titles 13px 600 weight, labels 13px muted, controls 28px high. It scrolls on its own. A toggle in the top bar hides it.
- **Status bar** (28px, 12px type, `--color-panel`, 1px top border): left, a lock icon and "Nothing leaves your device"; centre, what the tool reports (dimensions, size, saved percent, zoom); right, version and "Licenses". This is where the old footer moved.
- Below 60rem: the sidebar becomes a fixed bottom bar with the five tools (icon over a 11px label is allowed here only, 56px high plus safe area); the top bar stays (compact, 48px, with the wordmark, language and theme folded into a menu); the inspector stacks under the workspace as normal flow; the status bar hides; the page scrolls normally and reserves the bottom bar height. 320px must work.

## Tokens (all colour and type goes through these, `src/tokens.css`)

Colours are the Seatsketch palette so both apps feel like one family, with the `--color-` prefix. The old Sticker token names are removed, not remapped.

Light (`:root`): `--color-app #f5f2ed`, `--color-panel #f5f2ed`, `--color-canvas #faf8f4`, `--color-ink #26221e`, `--color-muted #7b736a` (must reach 4.5:1 on panel and canvas; darken if it does not), `--color-faint #aaa196` (decoration only, never text), `--color-line #e6e0d7`, `--color-line-strong #d6cec2`, `--color-hover #ece7df`, `--color-press #e3ddd3`, `--color-field #fffdf9`, `--color-danger #c4402f`, `--color-danger-soft #f8e8e3`, `--color-success #4f8a43` (text on panel needs 4.5:1; darken for text), `--color-warn #b25e1c`, `--color-warn-soft #f7ecdf`, `--color-tip #2b2723`, `--color-tip-ink #f6f2ec`.

Dark (`:root[data-theme="dark"]`, warm espresso, never grey): `--color-app #171512`, `--color-panel #1a1815`, `--color-canvas #1e1b18`, `--color-ink #eee9e2`, `--color-muted #a49b90`, `--color-faint #70685f`, `--color-line #2d2925`, `--color-line-strong #3b3631`, `--color-hover #25221e`, `--color-press #2d2925`, `--color-field #201d1a`.

Accent (Squish red, the only brand colour): `--color-accent` light `#c8283a` with `--color-accent-ink #ffffff` and `--color-accent-soft #f7e3e5`; dark `#ff7a85` with ink `#1a0d0f` and soft `rgb(255 122 133 / 0.14)`. Verify the contrast pairs (white on `#c8283a`, ink on `#ff7a85`) are at least 4.5:1 and adjust the value, not the rule. The accent marks the primary action, the current selection, focus, slider fill and the switch on state; as a filled surface it appears once per screen (the primary button). Danger is a separate thing: danger text and soft fill with an icon, never the accent.

Font: Inter Variable only (`@fontsource-variable/inter`, latin and latin-ext, bundled, no CDN), `--font-sans: 'Inter Variable', Inter, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`, plus `--font-mono: ui-monospace, 'SF Mono', Menlo, Consolas, monospace` where digits must align (try `font-variant-numeric: tabular-nums` on Inter first). Bowlby One SC and Sofia Sans are removed everywhere: dependencies, `src/fonts.css`, the service worker precache, the canvas annotate font stack, the og card.

Type scale: 12px captions and status bar, 13px labels and inspector, 14px body and list rows (the base), 16px dialog titles, 20px empty-state title at most. Weights 400, 500, 600. No tracked capitals, no small caps, no italic emphasis. Labels are sentence case. On coarse pointers (`pointer: coarse`) inputs and selects are 16px and controls 44px.

Shape and depth: radius 6px controls, 8px panels and dialogs, 999px only for switches and slider thumbs. Borders are 1px `--color-line`. Shadows only for things that float, the Seatsketch pair: `--shadow-float: 0 1px 2px rgb(60 45 30 / 0.05), 0 8px 24px -6px rgb(60 45 30 / 0.14)` and `--shadow-pop: 0 2px 6px rgb(60 45 30 / 0.07), 0 16px 40px -8px rgb(60 45 30 / 0.22)`. Panels sit flat; never a card inside a card; inspector sections are separated by rules, not boxes.

Spacing is a 4px scale (4, 8, 12, 16, 24, 32). Inspector padding 16px, section gap 16px, row gap 8px.

Motion: 120ms ease-out on colour, background, border and opacity only; panels do not animate in. No bounce, no count-up, no tilt, no squash. Everything is still under `prefers-reduced-motion: reduce`. Never `transition: all`; never animate width, height, top or left.

## Controls

- Button: 28px high (44px on coarse pointers), 6px radius, 13px 500. Primary: accent fill, white type, one per screen (the top bar's action). Secondary: `--color-field` fill, 1px `--color-line-strong` border. Ghost: transparent, hover `--color-hover`. Icon button: 28px square, 6px radius, hover fill, `aria-label` always. No shadows, no pills. A disabled button keeps its shape, loses contrast (muted type, `--color-hover` fill, `not-allowed` cursor), never just a lower opacity.
- Segmented control: a 1px bordered track with 2px inset, the chosen segment raised on `--color-field` with a 1px border (the Seatsketch "Grid size" row).
- Slider: 4px track in `--color-line-strong`, accent fill, 16px round thumb with `--color-field` fill, 1px border and `--shadow-float`; the value is a right-aligned tabular number on the label row.
- Switch: 32 by 18px, accent when on. Select and text input: 28px, `--color-field` fill, 1px `--color-line-strong` border, 6px radius.
- Inspector tabs: text tabs with a 2px accent underline on the chosen one.
- Dialogs (compare, about): 8px radius, `--shadow-pop`, scrim `rgb(20 16 12 / 0.45)`.
- Toasts: bottom-centre above the status bar, `--color-tip` fill, `--color-tip-ink` type, 8px radius. Tooltips: same fill, 12px, shown on hover and focus, with the shortcut in muted type when there is one.
- Every interactive element has a `:focus-visible` ring: 2px `--color-accent` outline, 2px offset, appearing instantly. Targets are at least 44px on coarse pointers; on desktop 28px controls are allowed (a pro tool, as Seatsketch). `forced-colors` mode keeps real borders and `Highlight` for chosen states.

## What each tool looks like

- **Convert**: the workspace is a dense file table (Name, Format, Original, Result, Saved, actions) under a 32px toolbar (Add images, Clear, selection count); rows 40px with a 32px thumbnail, the saved percent as a quiet success-coloured number, a failed row with a danger icon and the reason in plain words. The inspector holds Output (format, quality, PNG mode), Size (longest side presets, custom, target file size), Metadata. Top bar primary: Download all (.zip), or Download for a single file. The saved total is a one-line summary strip above the table and also in the status bar, not a hero. Compare opens a dialog with the slider.
- **Edit**: the top bar has undo, redo, zoom, compare toggle, Export. A 44px icon rail (Move, Crop, Resize, Adjust, Filters, Blur, Redact, Draw, Shapes, Text, Picker) sits at the left edge of the workspace like the Seatsketch rail; canvas on `--color-canvas` with a checkerboard for transparency; the inspector shows the active tool's options with Apply and Reset pinned to its bottom.
- **Trace, Optimize, Draw**: the three SVG modes are separate sidebar items (routes stay `#/svg`, `#/svg/optimize`, `#/svg/draw`); no inner mode pills. Trace: original and trace compared in the workspace, style presets and tracing options in the inspector, Download SVG as the primary. Optimize: SVG preview, before and after sizes in the inspector and status bar, options as switches. Draw: the vector editor with its own tool rail left of the canvas and properties in the inspector.

## Voice

Plain, short, professional. No exclamation marks, no emoji, no jokes in the UI. Sentence case everywhere. Say what a control does ("Longest side", "Target file size"), not how it feels. Never invent metrics; show only measured numbers.

## Never

Die-cut borders, hard offset shadows, tilts, count-up animations, display faces, all-caps headings, gradient fills, glassmorphism, pill buttons, emoji as icons, a card inside a card, red text on paper, decorative stickers, hero headlines, middle-dot joined meta strings, a literal colour or font family outside `src/tokens.css`, `transition: all`.

## Signature (what makes Squish unique, not a Seatsketch clone)

Professional does not mean anonymous. Four things are Squish's own and every builder uses them:

1. **The weight bar** (`src/ui/WeightBar.jsx`, `<WeightBar before after size="sm|md" label />`): file weight drawn as a bar that gets squeezed: the full track is the original, the accent bar is the result (scaled with a transform), with "1.2 MB → 340 kB" and the saved percent beside it. It replaces every big percentage figure: Convert rows (`sm`) and summary strip (`md`), Edit export estimate, Trace output size, Optimize before and after, the status bar total. Only measured numbers.
2. **The squeeze mark** (`src/app/Mark.jsx`, three pressed layers): the only illustration in the app. Empty states use it, small and quiet, instead of generic icons.
3. **Command palette** (Ctrl+K or Cmd+K, also a search field at the top of the sidebar): jump to any tool, open files, download, toggle theme and language, run a tool's main actions. Keyboard-first, like a desktop app.
4. **Native integration** for the installed app: the window title bar merges with the top bar (`display_override: ["window-controls-overlay"]`, `app-region: drag` on empty top bar space), "Open with Squish" from the file manager (`file_handlers` plus `launchQueue`), and real keyboard shortcuts (Ctrl+O open, Ctrl+V paste, Ctrl+S download or export, Ctrl+Z and Ctrl+Shift+Z in Edit and Draw, ? for the shortcut sheet).
