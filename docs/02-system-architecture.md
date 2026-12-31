# System architecture

## High-level architecture

BoardZero is a single-page application made of static files. After loading, it needs no server of its own.

```mermaid
flowchart LR
  subgraph Browser["Visitor's browser"]
    UI["React UI"] <--> Stores["Zustand stores"]
    Stores <--> Client["EngineClient"]
    Client <-->|"UCI text"| Worker["Web Worker:<br/>Stockfish WebAssembly"]
    Stores <--> IDB[("IndexedDB")]
    Stores <--> LS[("localStorage and<br/>sessionStorage")]
    UI --> Track["track()"]
  end
  Host["Static host (Vercel)"] -->|"HTML, JS, CSS, WASM, artwork"| Browser
  Track -.->|"only if configured<br/>and after consent"| PostHog["PostHog Cloud"]
```

| Runs in the browser | Uses an external service |
| --- | --- |
| Chess rules, PGN and FEN | Download of the site's own files from the host |
| Stockfish analysis and Game Review | Usage statistics to PostHog, if configured and accepted |
| Opening names and search | Links that the visitor opens (source code, Lichess openings list) |
| Saved analyses, settings, backups | |

Games, positions and search texts are never sent to a server.

## Frontend architecture

Source code is separated by responsibility. Lower layers don't know about React.

```mermaid
flowchart TD
  app["app: entry, router, routes"] --> features["features: one folder per page"]
  features --> components["components: shared UI"]
  components --> hooks["hooks: derived state and effects"]
  hooks --> stores["stores: Zustand state and actions"]
  stores --> engine["engine: worker client, UCI, scores"]
  stores --> storage["storage: IndexedDB, records, backup"]
  hooks --> review["review: categories, accuracy, texts"]
  stores --> chess["chess: rules, game tree, PGN, openings"]
  review --> chess
```

The diagram shows the main direction. Two exceptions exist: `components` also use stores directly, and `src/storage/` imports the preference validator and a few types from `src/stores/`.

### Startup

[main.tsx](../src/app/main.tsx) runs these steps:

1. Apply the saved preferences to the `<html>` element. An inline script in [index.html](../index.html) has already set the light theme if needed, before the first paint.
2. Restore the game of this tab (`keepSession`).
3. Start analytics, which does nothing unless it is configured and accepted.
4. Render `App`.

### Routing

[router.tsx](../src/app/router.tsx) is a small router on top of the History API; there is no router library. [routes.ts](../src/app/routes.ts) lists the pages. Analysis is part of the main bundle, and the other four pages are loaded on demand.

| Path | Page |
| --- | --- |
| `/` | Analysis |
| `/review` | Game Review |
| `/analyses` | My Analyses |
| `/openings` | Opening Explorer |
| `/settings` | Settings |
| anything else | "Page not found" |

The host must return `index.html` for these paths, see the [Deployment guide](21-deployment-guide.md#spa-routing).

## Component architecture

`App` renders the header, the consent notice, the current page and the mobile tab bar. An error boundary and a loading text surround the page.

```mermaid
flowchart TD
  App --> Header["AppHeader / MobileTabBar"]
  App --> Consent["ConsentNotice"]
  App --> Page
  Page --> Workspace["BoardWorkspace<br/>(Analysis, Review, Openings)"]
  Page --> Lists["MyAnalysesPage, SettingsPage"]
  Workspace --> Bar["EvaluationBar"]
  Workspace --> Board["Chessboard"]
  Workspace --> Controls["BoardControls"]
  Workspace --> Panel["AnalysisPanel, ReviewPanel<br/>or ExplorerPanel"]
```

`BoardWorkspace` is shared by the three pages with a board. Only the actions, the panel and the mark on the last move differ.

## State management

Components don't pass chess state to each other. They read stores and call store actions.

| Store | File | Contents | Persistence |
| --- | --- | --- | --- |
| `useGame` | [game.ts](../src/stores/game.ts) | Game tree, current move, undo history, line preview, playback | `sessionStorage` through [session.ts](../src/stores/session.ts) |
| `useEngine` | [engine.ts](../src/stores/engine.ts) | Engine status, live result, known results, batch progress | With a saved game |
| `useReview` | [review.ts](../src/stores/review.ts) | Engine results for Game Review | With a saved game |
| `useLibrary` | [library.ts](../src/stores/library.ts) | List of saved analyses, links to open games, list view | IndexedDB |
| `usePreferences` | [preferences.ts](../src/stores/preferences.ts) | Settings | `localStorage` |
| `useConsent` | [consent.ts](../src/analytics/consent.ts) | Analytics decision | `localStorage` |

[explorer.ts](../src/stores/explorer.ts) is not a store. It swaps the Opening Explorer's own game into `useGame` and back, so that browsing openings never changes the user's game.

### Game tree

A `Game` ([chess/game.ts](../src/chess/game.ts)) is an immutable tree of nodes. Each node has the position after the move, the move, comments, glyphs and children; the first child is the main continuation. Every edit returns a new tree, which makes undo a matter of keeping earlier trees.

An `origin` number identifies one opened game across all its edits. Saving, analytics and sounds use it to tell "the game changed" from "another game was opened".

## Chess engine and Web Worker communication

`useEngine` → [EngineClient](../src/engine/engineClient.ts) → Web Worker with Stockfish. Messages are plain UCI text. The client allows one search at a time and starts the next only after `bestmove`, so results can't be assigned to the wrong position. Details and a sequence diagram are in [Stockfish engine](08-stockfish-engine.md).

BoardZero contains no worker source of its own. The worker script is the unmodified Stockfish.js file.

## Local persistence

| Storage | Key or name | Contents |
| --- | --- | --- |
| IndexedDB | `boardzero` | Saved analyses and their engine results |
| `localStorage` | `boardzero.preferences` | Settings |
| `localStorage` | `boardzero.analytics-consent` | Analytics decision |
| `localStorage` | `boardzero.analytics-session`, keys of the PostHog SDK | Only after consent |
| `sessionStorage` | `boardzero.session` | The game of this tab, for reloads |

See [Local history and storage](14-local-history-storage.md).

## Analytics integration

Features call `track()` in [analytics.ts](../src/analytics/analytics.ts), the only module that talks to PostHog. Without configuration or consent it returns immediately, and the PostHog code is not downloaded. See [Owner analytics](18-owner-analytics.md).

## External services

| Service | Purpose | Required |
| --- | --- | --- |
| Vercel | Serves the static files | A static host is needed; it doesn't have to be Vercel |
| GitHub | Source code, trigger for deployments | For this deployment setup, and the source must be available under the GPL |
| PostHog Cloud | Owner statistics | No |

## Data flow: playing a move

```mermaid
sequenceDiagram
  actor User
  participant Board as Chessboard
  participant Game as useGame
  participant Hook as useAutoAnalysis
  participant Engine as useEngine
  participant Library as useLibrary
  User->>Board: drags or clicks a piece
  Board->>Game: play({ from, to })
  Game->>Game: chess.js checks the move, new tree
  Game-->>Board: new position
  Game-->>Hook: current position changed
  Hook->>Engine: analyze(target, settings)
  Engine-->>User: evaluation bar, lines, graph
  Game-->>Library: if the game was saved: write after 0.7 s
```

## Architectural decisions

| Decision | Reason |
| --- | --- |
| No backend | Privacy, no running costs |
| Single-threaded Stockfish Lite | Works without cross-origin isolation headers, and downloads only 1.8 MB |
| Engine files committed to the repository | The npm package is over 200 MB, and the version stays fixed |
| Games stored as PGN | Readable by other programs, and independent of internal structures |
| Positions identified by start position and moves | Repetitions depend on the path, not only on the position |
| Own small router, no IndexedDB library, synthesized sounds | Fewer dependencies |
| Review results kept apart from live analysis | Every move is judged with the same settings |
