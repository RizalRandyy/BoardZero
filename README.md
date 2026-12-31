# BoardZero

Free chess analysis that runs entirely in the browser: no account, no backend.

**Live site: [board-zero-theta.vercel.app](https://board-zero-theta.vercel.app)**

BoardZero lets anyone analyze games and positions with Stockfish, get a whole game reviewed, and keep a private collection. All calculations happen on the visitor's device, and games are never uploaded. It is an analysis tool, not a place to play against others.

![Game Review in the dark theme: the board with a move marked as great, its explanation, the rated move list and the evaluation graph](docs/images/game-review.png)

<details>
<summary>More screenshots: Analysis, Opening Explorer and the phone layout</summary>

**Analysis**

![Analysis page: Stockfish evaluation with three lines, best move arrow, move list and evaluation graph](docs/images/analysis.png)

**Opening Explorer**, in the light theme with the walnut board

![Opening Explorer showing the Najdorf Variation and its named continuations](docs/images/openings.png)

**Phone layout**, shown in a 390-pixel-wide Chrome window

<img src="docs/images/phone.png" width="300" alt="Game Review on a narrow screen, with the board above the explanation and the navigation at the bottom">

</details>

The game in Analysis and Game Review is Paul Morphy's "Opera Game" (Paris, 1858).

## Project status

**Version 1.0.0 is complete and online.** All eight planned phases, including the additional owner analytics, are done.

| Area | Status |
| --- | --- |
| Board, analysis, Game Review, openings, saved analyses, backup, settings | Implemented and tested in Google Chrome |
| Deployment on Vercel | Online and tested in Google Chrome |
| Owner analytics (PostHog) | Implemented and tested with a stand-in; not switched on, not tested with a real project |
| Edge, Firefox, Safari, real phones | Not tested |

## Key features

- **Analysis:** live Stockfish evaluation with up to five lines, evaluation bar and graph, playable line previews.
- **Game Review:** eleven move categories, accuracy estimate, key moments and explanations, by a [documented method](docs/11-move-classification.md) of its own.
- **Variations:** unlimited, with comments, ratings, undo and redo.
- **PGN and FEN:** import and export, files with thousands of games.
- **Opening Explorer:** more than 3,800 named openings, by name, ECO code or moves.
- **My Analyses:** saved in the browser, with search, filters and automatic saving.
- **Backup:** everything in one file, restored without deleting anything.
- **Appearance:** dark and light theme, eight board themes, five piece sets, layouts for phone, tablet and desktop.

## Technology

React 19, TypeScript, Vite, Tailwind CSS 4, Zustand, chess.js, Chessground, Stockfish 19 Lite (WebAssembly), IndexedDB, and optionally PostHog. Versions and purposes are in [Technology stack](docs/03-technology-stack.md).

## Architecture

```mermaid
flowchart LR
  UI["React pages and components"] <--> Stores["Zustand stores"]
  Stores <--> Engine["Stockfish in a Web Worker"]
  Stores <--> DB[("IndexedDB in the browser")]
  UI -.->|"optional, after consent"| PostHog
```

The site consists of static files; there is no server code. Rules, engine access and review logic are separate from the user interface. See [System architecture](docs/02-system-architecture.md) and [Application structure](docs/05-application-structure.md).

Two conventions matter everywhere: every score is from White's point of view, and a result is shown only for the position it belongs to.

## Getting started

Requires Node.js 22.12 or newer.

```bash
git clone https://github.com/RizalRandyy/BoardZero.git
cd BoardZero
npm ci
npm run dev
```

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Type check and production build into `dist/` |
| `npm run preview` | Serve `dist/` locally |
| `npm run typecheck` | Type check only |
| `npm run lint` | Lint |
| `npm test` | Unit tests |
| `npm run test:e2e` | Browser tests against `dist/`, so build first. Uses your installed Google Chrome. |

More in [Installation and setup](docs/04-installation-setup.md) and the [Testing guide](docs/20-testing-guide.md).

## Environment configuration

No variables are required. Three optional ones switch on owner analytics; see `.env.example`.

| Variable | Purpose |
| --- | --- |
| `VITE_POSTHOG_KEY` | Public PostHog project key, `phc_…` |
| `VITE_POSTHOG_HOST` | Address of the PostHog region |
| `VITE_POSTHOG_LOCAL` | `true` only for a separate test project |

`VITE_` values are published with the site. Never put a secret in them.

## Deployment

Every push to `main` is deployed by Vercel. Setup, checks, rollback, custom domains and the limits of the free plan are described in the [Deployment guide](docs/21-deployment-guide.md). The free Hobby plan is for personal or noncommercial use only.

## Analytics and privacy

- Games, positions, names and searches never leave the browser. Saved analyses exist only on the visitor's device.
- Analytics is optional for the owner, off by default, and starts only after the visitor accepts. It never contains chess content.
- There are no cookies, accounts or advertising.

Details: [Owner analytics](docs/18-owner-analytics.md), [Privacy and security](docs/19-privacy-security.md).

## Keyboard

| Key | Action |
| --- | --- |
| Left, Right | Previous or next move |
| Up or Home, Down or End | First or last move |
| Esc | Leave an engine line preview |
| F | Flip the board |
| Ctrl+Z, Ctrl+Shift+Z or Ctrl+Y | Undo, redo |

## Known limitations

- Tested only in Google Chrome.
- The Lite engine is weaker than full Stockfish, and accuracy values can't be compared with other sites.
- Saved analyses aren't synchronized and are lost when the browser's site data is cleared. Keep a backup.
- No position editor, chess variants, opening statistics or offline mode.

The complete list, including known issues, is in [Known limitations](docs/24-known-limitations.md).

## Documentation

The [documentation index](docs/README.md) lists all documents.

| Topic | Documents |
| --- | --- |
| Start here | [Overview](docs/01-project-overview.md), [Setup](docs/04-installation-setup.md), [Architecture](docs/02-system-architecture.md) |
| Features | [Board](docs/07-chessboard-system.md), [Engine](docs/08-stockfish-engine.md), [Analysis](docs/09-analysis-workspace.md), [Game Review](docs/10-game-review.md), [Openings](docs/13-opening-explorer.md), [Settings](docs/16-settings-preferences.md) |
| Method | [Move classification](docs/11-move-classification.md), [Accuracy](docs/12-accuracy-methodology.md) |
| Data | [Storage](docs/14-local-history-storage.md), [PGN and FEN](docs/15-pgn-fen-management.md), [Backup](docs/17-backup-restore.md) |
| Maintenance | [Testing](docs/20-testing-guide.md), [Deployment](docs/21-deployment-guide.md), [Troubleshooting](docs/22-troubleshooting.md), [Design system](docs/06-design-system.md) |

## License

GPL-3.0-or-later, see [LICENSE](LICENSE). Chessground and Stockfish are GPL software as well. Whoever publishes a changed version must offer its source code. Third-party software, artwork and data are listed in [Third-party licenses](docs/23-third-party-licenses.md) and [THIRD_PARTY.md](THIRD_PARTY.md).
