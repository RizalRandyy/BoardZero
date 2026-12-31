# Troubleshooting

## Installation

| Problem | Solution |
| --- | --- |
| `EBADENGINE`, or Vite reports an unsupported Node.js version | Install Node.js 22.12 or newer |
| `npm ci` says that `package.json` and the lock file don't match | Run `npm install` and commit the new `package-lock.json` |
| PowerShell refuses to run `npm` | Use `npm.cmd`, or allow local scripts with `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |
| Error about a missing `binding` or native package | Delete `node_modules` and run `npm ci` on the same operating system that runs the project. Don't share the folder between Windows and WSL. |

## Build and TypeScript

| Problem | Solution |
| --- | --- |
| Type errors in `npm run build` | The build checks types first. Run `npm run typecheck` for the list. |
| A project module isn't found | Imports in this project include the extension: `./game.ts` |
| `Object is possibly 'undefined'` for array access | Intended (`noUncheckedIndexedAccess`). Handle the missing case. |
| `VITE_POSTHOG_KEY must be the public project API key` | Use the `phc_…` key or remove the variable |
| Warning about chunks over 500 kB | Expected; it is the openings list |
| Type errors that no longer apply | Delete `node_modules/.tmp` and check again |

## Chessboard

| Problem | Solution |
| --- | --- |
| Pieces are invisible | Check that `src/styles/pieces.css` is loaded and `<html>` has a `data-pieces` attribute. For sets other than Classic, `/pieces/<set>/` must be reachable. |
| Highlights don't line up with squares | Layers over the board must use the class `board-exact`, because Chessground rounds the board to whole pixels |
| The board has no size | It needs a parent with the classes `board-stage` and `board-fit` |
| Pieces can't be moved | An engine line is being previewed (press Esc), or the position is finished |
| No sound | Click the page first; check Settings and the device's volume |

## Stockfish, worker and WASM

| Problem | Solution |
| --- | --- |
| "The engine file could not be downloaded" | Check the connection, then select **Restart engine**. Open `/engines/stockfish-19.0.2/stockfish-19-lite-single.wasm` to see whether the file is there. |
| "This browser can't run the engine, because it lacks WebAssembly" | Update the browser. Strict security modes can switch WebAssembly off. |
| "The engine took too long to start" or "stopped responding" | The device is busy or short of memory. Close other tabs and restart the engine. |
| Worker error after an engine upgrade | Script and WebAssembly file must come from the same release |
| Blocked by a `Content-Security-Policy` you added | Allow `wasm-unsafe-eval` for scripts and `blob:` for connections and workers, then test the engine |
| Analysis is slow | Fewer engine lines, a lower depth, or a time limit |
| No evaluation appears | Automatic analysis may be off. Use the button in the engine panel. |
| Scores differ from another site | Different engine, network and depth. Small differences are normal. |

## PGN and FEN

| Problem | Solution |
| --- | --- |
| "… is not a legal move in that position" | The message names the move. Check the moves before it, and whether a `FEN` tag is missing. |
| "This is a Chess960 game. Only standard chess is supported." | Variants aren't supported |
| Parts were left out | The notice names the broken variation. The main line is complete. |
| File larger than 100 MB | Split it |
| Strange characters in names | The file isn't UTF-8. Convert it in a text editor. |
| "… is in check, but it is …'s turn" | The side to move in the FEN is probably wrong (`w` or `b`) |
| Paste does nothing or is blocked | Allow clipboard access, or press Ctrl+V in the field |

## Saved analyses and IndexedDB

| Problem | Solution |
| --- | --- |
| "The browser's storage can't be used" | Leave the private window, or allow site data for this site |
| "The browser has no storage space left for this site" | Make a backup, then delete entries or free disk space |
| "Not saved" on the Save button | Open the dialog to see the reason. Export the game as PGN before closing the tab. |
| Analyses are gone | They exist only in the browser and at the address where they were saved. Check both, then restore a backup. |
| "Entries can't be read" | The data is damaged. They can only be deleted; restore them from a backup. |
| A game won by checkmate is listed as unfinished | Known issue. Open the game, then set the result under **Save > Game details**. |

## Analytics and consent

| Problem | Solution |
| --- | --- |
| The notice doesn't appear | Analytics isn't configured in this build, the page isn't on HTTPS, or a decision was already made. Check **Settings > Privacy**. |
| The notice appears on every visit | The browser deletes site data when it closes |
| No events arrive | See [Owner analytics](18-owner-analytics.md#troubleshooting) |

## Deployment

See the [Deployment guide](21-deployment-guide.md#troubleshooting).

## Tests

| Problem | Solution |
| --- | --- |
| Old behavior in browser tests | Run `npm run build` first |
| Port 4319 or 4321 is in use | Stop the earlier test server |
| Engine tests time out | The computer is busy. Run `npx playwright test tests/e2e/engine.spec.ts` alone. |
| "No test files found" on Windows | Use `npm test` instead of calling Vitest directly |

## Reporting a problem

Open an issue in the [repository](https://github.com/RizalRandyy/BoardZero/issues) with the browser and version, the steps, the expected result, and messages from the browser's console. Remove private names from games you attach.
