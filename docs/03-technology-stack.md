# Technology stack

Versions are the installed ones, from `package-lock.json`. `package.json` allows compatible newer versions, so run `npm ls --depth=0` to see the current state. Licenses are covered in [Third-party licenses](23-third-party-licenses.md).

## Runtime dependencies

| Name | Version | Purpose | Where it is used | Documentation |
| --- | --- | --- | --- | --- |
| React, React DOM | 19.3.1 | User interface | `src/app`, `src/components`, `src/features`, `src/hooks` | [react.dev](https://react.dev) |
| Zustand | 5.1.1 | State management | `src/stores`, `src/analytics/consent.ts` | [zustand.docs.pmnd.rs](https://zustand.docs.pmnd.rs) |
| chess.js | 1.4.0 | Rules, legal moves, FEN, SAN | `src/chess` | [github.com/jhlywa/chess.js](https://github.com/jhlywa/chess.js) |
| @lichess-org/chessground | 10.1.1 | Chessboard: pieces, dragging, highlights, arrows | `src/components/chessboard/Chessboard.tsx` | [github.com/lichess-org/chessground](https://github.com/lichess-org/chessground) |
| lucide-react | 1.98.0 | Icons | Components | [lucide.dev](https://lucide.dev) |
| posthog-js | 1.468.1 | Optional owner analytics, slim build, loaded on demand | `src/analytics/analytics.ts` | [posthog.com/docs](https://posthog.com/docs/libraries/js) |
| @fontsource-variable/archivo | 6.0.2 | Archivo font, served with the site | `src/styles/index.css` | [fontsource.org](https://fontsource.org/fonts/archivo) |

## Included files

| Name | Version | Purpose | Where | Documentation |
| --- | --- | --- | --- | --- |
| Stockfish.js, `lite-single` build | 19.0.2 (Stockfish 19) | Chess engine as WebAssembly | `public/engines/stockfish-19.0.2/` | [github.com/nmrugg/stockfish.js](https://github.com/nmrugg/stockfish.js) |
| Lichess openings list | commit `468fab6` | Opening names and ECO codes | `src/data/openings.txt` | [github.com/lichess-org/chess-openings](https://github.com/lichess-org/chess-openings) |
| Piece artwork | see [THIRD_PARTY.md](../THIRD_PARTY.md) | Five piece sets | `src/styles/pieces.css`, `public/pieces/` | |

## Browser features used directly

| Feature | Purpose | Documentation |
| --- | --- | --- |
| Web Workers, WebAssembly | Runs Stockfish away from the page | [MDN](https://developer.mozilla.org/en-US/docs/WebAssembly) |
| IndexedDB | Saved analyses. **No wrapper library is used**; `src/storage/database.ts` calls it directly. | [MDN](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API) |
| BroadcastChannel | Keeps the list in several tabs up to date | [MDN](https://developer.mozilla.org/en-US/docs/Web/API/BroadcastChannel) |
| Web Audio | Synthesizes move sounds | [MDN](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API) |
| History API | Routing | [MDN](https://developer.mozilla.org/en-US/docs/Web/API/History_API) |

## Development tools

| Name | Version | Purpose | Configuration | Documentation |
| --- | --- | --- | --- | --- |
| Vite | 8.4.6 | Development server and build | `vite.config.ts` | [vite.dev](https://vite.dev) |
| @vitejs/plugin-react | 6.4.0 | React support in Vite | `vite.config.ts` | [github.com/vitejs](https://github.com/vitejs/vite-plugin-react) |
| TypeScript | 7.1.2 | Types, strict mode | `tsconfig*.json` | [typescriptlang.org](https://www.typescriptlang.org) |
| Tailwind CSS, @tailwindcss/vite | 4.3.5 | Styling | `src/styles/index.css`; there is no `tailwind.config` | [tailwindcss.com](https://tailwindcss.com) |
| Vitest | 5.1.2 | Unit tests | `vite.config.ts`, `scripts/test.mjs` | [vitest.dev](https://vitest.dev) |
| @playwright/test | 1.66.1 | Browser tests in Google Chrome | `playwright.config.ts` | [playwright.dev](https://playwright.dev) |
| oxlint | 1.100.0 | Linting | `.oxlintrc.json` | [oxc.rs](https://oxc.rs) |
| @types/node | 22.20.8 | Type definitions | | |
| @types/react | 19.3.4 | Type definitions | | |
| @types/react-dom | 19.3.0 | Type definitions | | |

## Build output

Approximate sizes of the 1.0.0 build, before compression:

| File | Size | Loaded |
| --- | --- | --- |
| Main script | 402 kB (133 kB gzip) | At once |
| Stockfish WebAssembly | 1.8 MB | When the engine is first needed |
| Openings | 839 kB (137 kB gzip) | On demand, for opening names, saving, review and the explorer |
| PostHog | 184 kB (59 kB gzip) | Only after consent |

Vite warns about chunks over 500 kB. That is the openings list, which is data and loaded on demand.
