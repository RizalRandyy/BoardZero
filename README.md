# BoardZero

Free chess analysis that runs entirely in the browser: no account, no backend.

**Live site: [board-zero-theta.vercel.app](https://board-zero-theta.vercel.app)**

It has an interactive board, variations with comments and ratings, FEN, PGN import and export, live Stockfish analysis, engine line previews, an evaluation graph, Game Review, saved analyses with backup and restore, and an Opening Explorer.

## Development

Requires Node.js 22.12 or newer. Browser tests use your installed Google Chrome.

```bash
npm install
npm run dev        # development server
npm run build      # type check and production build into dist/
npm run preview    # serve dist/ locally
npm run lint
npm test           # unit tests
npm run test:e2e   # browser tests against dist/, so build first
```

The site is static. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for publishing it on Vercel, checking the result and adding a domain.

## Structure

- `src/chess`: rules, game tree and PGN, with no UI code
- `src/engine`: Stockfish worker client, UCI parsing and scores, with no UI code
- `src/review`: move classification, accuracy and explanations, with no UI code. The method is documented in [docs/REVIEW_METHOD.md](docs/REVIEW_METHOD.md).
- `src/app`: entry point, routes and router
- `src/components`: shared UI, grouped by area
- `src/features`: one folder per page
- `src/storage`: IndexedDB access and the format of saved analyses
- `src/stores`: Zustand state. Preferences are saved in `localStorage` because the theme must be known before first paint.
- `src/analytics`: optional usage statistics with PostHog and the visitor's consent
- `src/styles`: design tokens and board sizing

## Engine

Stockfish 19 Lite (single-threaded WebAssembly, 1.8 MB) runs in one Web Worker. Its files are committed unmodified in `public/engines/stockfish-19.0.2/`, because the npm package is over 200 MB. To upgrade, add a new versioned folder and change the path in `src/engine/stockfish.ts`.

- A new search starts only after the engine confirms the end of the previous one, and results are shown only for the position they belong to.
- Every score in the app is from White's point of view: positive favors White.
- The evaluation bar uses a logistic scale, documented in `src/engine/score.ts`.
- The Lite build uses a smaller neural network, so its evaluations can differ from the full Stockfish.

## Saved analyses

Saved games live in IndexedDB (database `boardzero`), in the visitor's browser only. Nothing is synchronized between devices.

- `analyses` holds one entry per game: its name, a few searchable details and the game itself as PGN.
- `evaluations` holds engine and review results under the same id, tied to positions by their place in the game tree. Results that no longer fit the game are ignored.
- After the first save, changes are written automatically. Changes still waiting are written at once when the page closes.
- A tab keeps its game through a reload, saved or not, in `sessionStorage`. Closing the tab ends that, so only saved games are safe.
- Entries that can't be read are listed separately and never deleted automatically.

### Backup files

Settings can download everything as one JSON file and restore it, also in another browser. The format is defined in `src/storage/backup.ts`:

```json
{ "app": "BoardZero", "format": 1, "createdAt": "…", "preferences": {}, "analyses": [{ "record": {}, "evaluations": {} }] }
```

Restoring never deletes anything. If an analysis exists in both places, the one edited last is kept; for the same edit, the one with more engine results. All entries are stored in one transaction, so a failure leaves the library as it was. Raise `FORMAT` when an older version of the app could no longer read the file.

## Analytics

Optional, off by default and only after the visitor agrees. See [docs/ANALYTICS.md](docs/ANALYTICS.md).

## Openings

`src/data/openings.txt` is generated from the [Lichess openings list](https://github.com/lichess-org/chess-openings) (CC0). To update it, download the `.tsv` files into a folder and run `node scripts/build-openings.mjs <folder>`. The list has names, ECO codes and moves, but no game statistics, so the explorer shows none.

## Pieces and sounds

Piece sets are defined in `src/styles/pieces.css`; the artwork is in `public/pieces/`, except for the default set, which is inline. Move sounds are synthesized in `src/utils/sounds.ts`, so there are no audio files.

## Keyboard

| Key | Action |
| --- | --- |
| Left, Right | Previous or next move |
| Up or Home, Down or End | First or last move |
| Esc | Leave an engine line preview |
| F | Flip the board |
| Ctrl+Z, Ctrl+Shift+Z or Ctrl+Y | Undo, redo |

## License

GPL-3.0-or-later, see [LICENSE](LICENSE). Dependencies are listed in [THIRD_PARTY.md](THIRD_PARTY.md).
