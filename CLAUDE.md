# Squish: CLAUDE.md

Convert, shrink, edit and trace images in the browser. Pure client app (Vite 8, React 19, JavaScript, Node 24), no backend.
Architecture and ownership: `docs/ARCHITECTURE.md`. Design: `design.md` (locked Workbench rules) and `docs/DESIGN-SYSTEM.md` (tokens, frame, slots, primitives, how a tool plugs in).

## Commands

- `npm run dev` (127.0.0.1:5173), `npm run build`, `npm run preview`, `npm run lint`, `npm run test:run`
- Done means lint (no warnings), tests and build are all green.

## Rules that bite

- Everything in this repo is public and English: code, comments, docs, commit messages. No personal names, no local paths,
  no server paths, no `repository` field in `package.json`.
- New UI text goes through `tr()` and needs entries in all four dictionaries (`src/i18n/dict/<area>/`); the i18n test fails otherwise.
- Routing is hash based (`#/convert`, `#/edit`, `#/svg`, `#/svg/optimize`, `#/svg/draw`) on purpose: the app is static files, works offline and from any path with no server rewrite rules.
- Tools add actions to the command palette with `useCommands(entryId, list)` (`src/app/commands.js`); the keys the shortcut sheet lists live in `src/app/shortcuts.js`: change both when a tool changes a key. The shell binds only Ctrl/Cmd+K and `?`.
- Tools fill the app frame through slots (`src/app/slots.jsx`); no literal colour or font family outside `src/tokens.css`, no `transition: all`.
- Codecs are WASM in a worker. Never decode or encode big images on the main thread.
- Ad blockers block some file names (`track`, `analytics`, `ads`): keep file and path names neutral.
