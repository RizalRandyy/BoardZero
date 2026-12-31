# Testing guide

## Overview

| Kind | Framework | Files | Number at version 1.0.0 |
| --- | --- | --- | --- |
| Unit and store tests | Vitest 5 | `src/**/*.test.ts` | 149 |
| Browser tests, local | Playwright, in Google Chrome | `tests/e2e/*.spec.ts` | 112 |
| Browser tests, deployed site | Playwright, in Google Chrome | The same without analytics, plus `deployment.spec.ts` | 107 |

No coverage percentage is measured.

## Commands

```powershell
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e
```

Run a part of the tests:

```powershell
npm test -- src/chess/pgn.test.ts
npx playwright test tests/e2e/board.spec.ts
npx playwright test -g "castles"
```

> The browser tests use the files in `dist/`. **Always build first**, or you test an old version.

## Configuration

- **Vitest:** configured in `vite.config.ts`. `scripts/test.mjs` starts it with the exact spelling of the folder, because Windows terminals can start in `d:\` instead of `D:\`, and Vitest then finds no tests. Unit tests run in Node.js, not in a simulated browser.
- **Playwright:** `playwright.config.ts` uses the installed Google Chrome and six workers, and starts two servers:

| Port | Content |
| --- | --- |
| 4319 | `dist/` |
| 4321 | A second build with analytics switched on. Its PostHog address doesn't exist, so nothing can reach a real project. |

Automatic analysis is off in most browser tests, so that they don't compete for the processor.

## Unit tests

| File | Covers |
| --- | --- |
| `chess/position.test.ts` | FEN validation, legal moves, position status |
| `chess/pgn.test.ts` | Reading, splitting and writing PGN |
| `chess/openings.test.ts` | Names, transpositions, continuations, search |
| `engine/engine.test.ts` | UCI parsing, scores, commands, `EngineClient` with a fake worker |
| `review/review.test.ts` | Exchanges, classification, accuracy, explanations |
| `stores/game.test.ts` | Moves, variations, undo, previews, details |
| `stores/explorer.test.ts` | Separation of explorer and user game |
| `stores/preferences.test.ts` | Validation of settings |
| `storage/records.test.ts` | Records, search, engine results, reviewed PGN |
| `storage/backup.test.ts` | Backup format and restore decisions |
| `analytics/analytics.test.ts` | Configuration, ranges, privacy filter |
| `app/path.test.ts` | Path normalization |

### Chess rule tests

Besides single rules, the tests count all move sequences of a given length ("perft") and compare them with [published values](https://www.chessprogramming.org/Perft_Results):

| Position | Depth | Sequences |
| --- | --- | --- |
| Start | 3 | 8,902 |
| "Kiwipete": castling, pins | 3 | 97,862 |
| Rook endgame: en passant, pins | 4 | 43,238 |
| Promotions | 3 | 9,467 |
| Promotion with check | 3 | 62,379 |

### Move classification and accuracy tests

They use fixed evaluations, so each threshold is checked without an engine: all loss categories, both colors, mates, missed wins, forced moves, recaptures, a real sacrifice, book moves and averages.

## Browser tests

| File | Covers |
| --- | --- |
| `board.spec.ts` | Moving, castling, en passant, promotion, checkmate, keyboard, touch, FEN and PGN dialogs, 20,000 games |
| `alignment.spec.ts` | Highlights cover their squares at several display scales |
| `engine.spec.ts` | **Real Stockfish:** scores, mates, fast navigation, stop, settings, failed download |
| `workspace.spec.ts` | Variations, comments, line previews, graph, a game of 600 moves |
| `review.spec.ts` | Real reviews, stop and continue, key moments, layouts |
| `openings.spec.ts` | Search, exploring, connection to Analysis |
| `library.spec.ts` | IndexedDB: saving, automatic saving, several tabs, damaged entries, blocked storage, restart of the browser |
| `backup.spec.ts` | Backup, restore, delete all, filters, reload, piece sets, sounds |
| `analytics.spec.ts` | Consent, events, privacy, failures of PostHog, with a stand-in |
| `shell.spec.ts` | Pages, settings, layouts from 320 to 1920 px |
| `deployment.spec.ts` | HTTPS, headers, file types, engine files, source code link. Only for a deployed site. |

## Testing a deployed site

```powershell
$env:SITE_URL = 'https://board-zero-theta.vercel.app'
npm run test:e2e
Remove-Item Env:SITE_URL
```

Run it from the commit that is deployed. See the [Deployment guide](21-deployment-guide.md#check-a-deployment).

## Build verification

Before a release:

1. `npm run typecheck`, `npm run lint` and `npm test` pass.
2. `npm run build` succeeds. A warning about chunks over 500 kB is expected.
3. `npm run test:e2e` passes.
4. `npm audit` shows nothing serious.

## Manual testing

Automated tests don't cover these points:

- Other browsers (Edge, Firefox, Safari) and real phones.
- The sound itself, and how the pieces feel when dragged.
- A real PostHog project.
- Screen readers.

A short manual check: play and undo some moves, import a game, wait for an evaluation, run a review, save, reload, open the saved game, make a backup, switch the theme.

## Writing tests

- Test rules, parsing and calculations as unit tests, and what users see as browser tests.
- Find elements by role and label, not by CSS class.
- Don't fake engine results in browser tests.
- Never let tests send events to a real PostHog project.
