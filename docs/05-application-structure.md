# Application structure

## Top level

```text
BoardZero/
├─ docs/                  Documentation
├─ public/                Files copied to the site unchanged
│  ├─ engines/            Stockfish, in a folder per version
│  ├─ licenses/           License texts and notices shown to visitors
│  ├─ pieces/             Artwork of four piece sets
│  └─ favicon.svg
├─ scripts/
│  ├─ build-openings.mjs  Generates src/data/openings.txt
│  └─ test.mjs            Starts Vitest with the real path casing on Windows
├─ src/                   Application code and unit tests
├─ tests/e2e/             Browser tests
├─ index.html             Page shell, sets the theme before first paint
├─ .env.example           Optional analytics variables
├─ .gitattributes         Keeps engine, license and artwork files byte-identical
├─ .oxlintrc.json         Lint rules
├─ playwright.config.ts   Browser tests
├─ tsconfig*.json         TypeScript for the app and for tools and tests
├─ vercel.json            Routing and headers of the deployed site
├─ vite.config.ts         Build, unit tests, source code link, key check
├─ LICENSE                GPL-3.0
├─ README.md
└─ THIRD_PARTY.md         Inventory of third-party software
```

`dist/`, `node_modules/` and `test-results/` are generated and not committed.

## `src/`

| Folder | Contents |
| --- | --- |
| `app/` | Entry point, router, route table, `App` |
| `features/` | One folder per page |
| `components/` | UI, grouped by area |
| `hooks/` | Derived state and effects |
| `stores/` | Zustand stores and the actions on them |
| `chess/` | Rules, game tree, PGN, openings. No UI code. |
| `engine/` | Stockfish worker client, UCI, scores. No UI code. |
| `review/` | Categories, accuracy, explanations. No UI code. |
| `storage/` | IndexedDB, record format, backup format |
| `analytics/` | Events, consent, privacy filter, PostHog |
| `styles/` | Design tokens, board sizing, piece artwork |
| `utils/` | Downloads and sounds |
| `data/` | Generated openings list |

### Entry points

| File | Role |
| --- | --- |
| [app/main.tsx](../src/app/main.tsx) | Starts preferences, session, analytics and React |
| [app/App.tsx](../src/app/App.tsx) | Page frame, title, loading and error states |
| [app/routes.ts](../src/app/routes.ts) | Paths, labels, icons and page components |

### Pages

| File | Page |
| --- | --- |
| `features/analysis/AnalysisPage.tsx` | Analysis |
| `features/game-review/GameReviewPage.tsx` | Game Review |
| `features/history/MyAnalysesPage.tsx` | My Analyses |
| `features/opening-explorer/OpeningExplorerPage.tsx` | Opening Explorer |
| `features/settings/SettingsPage.tsx`, with `StorageSettings.tsx` and `PrivacySettings.tsx` | Settings |

### Components

| Folder | Main files |
| --- | --- |
| `components/chessboard/` | `BoardWorkspace`, `Chessboard`, `BoardSurface`, `BoardControls`, `PromotionPicker`, `CheckmateMarks`, `SquareBadge` |
| `components/analysis/` | `AnalysisPanel`, `EngineSection`, `EngineLines`, `EngineSettingsFields`, `Section` |
| `components/evaluation/` | `EvaluationBar`, `EvaluationGraph` |
| `components/move-list/` | `MoveList`, `MoveTools` |
| `components/game-review/` | `ReviewPanel`, `ReviewSummary`, `MoveExplanation`, `MethodDialog`, `CategoryIcon` |
| `components/openings/` | `ExplorerPanel`, `OpeningLabel`, `LazyOpeningLabel` |
| `components/history/` | `SaveButton`, `ImportGamesDialog`, `MiniBoard` |
| `components/dialogs/` | `PgnDialog`, `PgnSource`, `FenDialog`, `ImportWarnings` |
| `components/navigation/` | `AppHeader`, `MobileTabBar`, `Logo` |
| `components/privacy/` | `ConsentNotice` |
| `components/common/` | `Button`, `Dialog`, `Switch`, `SegmentedControl`, `RangeField`, `TextField`, `SettingRow`, `CopyButton`, `EmptyState`, `ErrorBoundary` |

### Hooks

| Hook | Purpose |
| --- | --- |
| `useCurrentPosition` | Position on the board with its status, in the form the engine needs |
| `useCurrentLine` | Moves from the start to the current one |
| `useAutoAnalysis` | Keeps the engine on the current position |
| `useLineEvaluations` | Values for the evaluation graph |
| `useGameReview` | Turns engine results into a review |
| `useBoardShortcuts`, `usePlayback`, `useMoveSounds` | Keyboard, automatic playback, sounds |
| `useMediaQuery` | Follows a CSS media query |

### Stores

`game.ts`, `engine.ts`, `review.ts`, `library.ts`, `preferences.ts`, plus `explorer.ts` and `session.ts`, which work on the others. See [System architecture](02-system-architecture.md#state-management).

### Types

There is no separate types folder. Types stand next to the code that defines them, such as `Game` in `chess/game.ts`, `Score` in `engine/score.ts` and `SavedAnalysis` in `storage/records.ts`. `vite-env.d.ts` declares environment variables and the `SOURCE_URL` constant.

### Workers

No worker source exists in `src/`. The worker runs `public/engines/stockfish-19.0.2/stockfish-19-lite-single.js` and is created in [engine/stockfish.ts](../src/engine/stockfish.ts).

### Assets

- The default piece set is inline in `styles/pieces.css`; the others are in `public/pieces/`.
- The font comes from an npm package.
- Sounds are generated in `utils/sounds.ts`; there are no audio files.

## Tests

Unit tests stand next to the code as `*.test.ts`. Browser tests are in `tests/e2e/`. See the [Testing guide](20-testing-guide.md).

## Conventions

- `PascalCase.tsx` for components, `camelCase.ts` for everything else.
- Imports include the file extension.
- Chess, engine and review code stays free of React, so it can be unit tested alone.
- Each file does one thing. Comments explain why, not what.
