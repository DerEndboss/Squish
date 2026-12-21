# Contributing to Squish

Thanks for helping. Squish is a small client-only app, so most changes are quick to try.

## Set up

```sh
npm ci
npm run dev        # http://127.0.0.1:5173
```

Node 24 is expected. Before opening a pull request, make sure these pass:

```sh
npm run lint       # eslint, no warnings allowed
npm run test:run   # vitest in jsdom
npm run build      # production bundle and service worker
```

The architecture and the rules of each part of the code are in `docs/ARCHITECTURE.md`; `CLAUDE.md` has the short list
of rules that trip people up.

## Guidelines

- Keep it client-only. Nothing may be uploaded, and no analytics, trackers, CDN fonts or other external requests may be
  added.
- All user-visible text goes through `tr()` and needs translations for German, Spanish, Simplified Chinese and Hindi in
  `src/i18n/dict/<area>/`. The i18n test tells you what is missing.
- Heavy image work belongs in a Web Worker (`src/engine`). Do not decode or encode large images on the main thread.
- Follow the look: tokens from `src/tokens.css` only, light and dark theme, 44px touch targets, visible focus, respect
  `prefers-reduced-motion`.
- Complexity of a function is at most 10 (ESLint). Split functions rather than disabling the rule.
- Tests live next to the code. Generate image fixtures inside the test instead of committing binary files.
- A new dependency needs a licence that fits MIT distribution; run `npm run notices` and commit the updated
  `THIRD_PARTY_NOTICES.md`.
- Commit messages are lowercase and conventional (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).

## Reporting problems

Use the issue forms. For security problems see `SECURITY.md`.
