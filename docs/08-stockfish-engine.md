# Stockfish engine

## Overview

BoardZero uses the unmodified `lite-single` build of [Stockfish.js](https://github.com/nmrugg/stockfish.js) 19.0.2, which is Stockfish 19 compiled to WebAssembly with a smaller neural network and one thread.

**The engine runs entirely in the visitor's browser.** The site only delivers the files. Positions never leave the device, and speed depends on the visitor's processor.

| File | Responsibility |
| --- | --- |
| [engine/stockfish.ts](../src/engine/stockfish.ts) | Downloads the engine and creates the worker |
| [engine/engineClient.ts](../src/engine/engineClient.ts) | Runs one search at a time, timeouts |
| [engine/uci.ts](../src/engine/uci.ts) | Writes and reads UCI text |
| [engine/score.ts](../src/engine/score.ts) | Scores, formatting, winning chances |
| [stores/engine.ts](../src/stores/engine.ts) | Settings, results, caches, batches |

## Initialization

The engine starts with the first request, not with the page.

1. Check that the browser has Web Workers and WebAssembly.
2. Download `stockfish-19-lite-single.wasm` (1.8 MB) with `fetch`. The Stockfish script would hide download errors inside its worker, so the app downloads the file itself.
3. Wrap it in a blob of type `application/wasm` and start the worker script with the blob's address after `#`. The MIME type sent by the host therefore doesn't matter.
4. Send `uci`, wait for `uciok`, set `Hash` to 32 MB, send `isready`, wait for `readyok`.

The worker then stays loaded until the page closes or it fails.

## UCI protocol

| Direction | Command | Purpose |
| --- | --- | --- |
| to engine | `uci`, `isready` | Handshake |
| to engine | `setoption name Hash value 32` | Memory for the transposition table |
| to engine | `setoption name MultiPV value n` | Number of lines, sent only when it changes |
| to engine | `position fen <start> moves <…>` | Start position and all moves, so the engine sees repetitions |
| to engine | `go depth n`, `go depth n movetime ms`, `go movetime ms`, `go infinite` | Start a search |
| to engine | `stop` | End a search |
| from engine | `info depth … score … pv …` | Intermediate result |
| from engine | `bestmove …` | End of the search |

`parseInfo` ignores lines without a complete evaluation and results marked `lowerbound` or `upperbound`.

## Analysis request lifecycle

UCI output doesn't say which position it belongs to. The client therefore never starts a search before the previous one has ended with `bestmove`, and drops everything printed in between.

```mermaid
sequenceDiagram
  participant UI as Analysis page
  participant Store as useEngine
  participant Client as EngineClient
  participant SF as Stockfish worker
  UI->>Store: analyze(position A)
  Store->>Store: finished result in cache?
  Store->>Client: search(A)
  Client->>SF: position … / go depth 18
  loop while searching
    SF-->>Client: info … score … pv …
    Client-->>Store: parsed result
    Store-->>UI: update, about 10 times a second
  end
  UI->>Store: analyze(position B)
  Store->>Client: search(B)
  Client->>SF: stop
  SF-->>Client: info … (dropped)
  SF-->>Client: bestmove (ends A)
  Client->>SF: position … / go depth 18
  SF-->>Client: info … / bestmove
  Client-->>Store: done
  Store-->>UI: "Depth 18, done"
```

If several positions are requested while the engine is stopping, only the last one is searched.

## Engine lifecycle

```mermaid
stateDiagram-v2
  [*] --> booting
  booting --> ready: readyok
  ready --> searching: search
  searching --> ready: bestmove
  searching --> stopping: stop or new search
  stopping --> ready: bestmove
  booting --> closed: error or timeout
  searching --> closed: worker error
  stopping --> closed: no answer in 5 s
```

When the user leaves a page with a board, the search stops but the worker stays loaded.

## Search configuration

| Setting | Range | Default |
| --- | --- | --- |
| Automatic analysis | on, off | on |
| Engine lines (MultiPV) | 1 to 5 | 3 |
| Stop at | Depth, Time, Never | Depth |
| Depth | 8 to 30 | 18 |
| Time per position | 1 to 60 s | 5 s |

Two features use fixed settings:

| Feature | Settings |
| --- | --- |
| "Analyze … missing moves" in the graph | Depth 14, one line |
| Game Review | Two lines, by review speed; see [Game Review](10-game-review.md#review-speed) |

## Multi-PV and principal variations

A principal variation (PV) is the sequence of moves the engine expects. With several lines, each has its own score and PV. The app converts PVs to standard notation with chess.js and stops at the first move that isn't legal. It shows up to 24 half-moves per line.

## Evaluation scores

Stockfish reports scores for the side to move. `toWhiteView` converts them when they arrive, so **every score in the app is from White's point of view**.

| Display | Meaning |
| --- | --- |
| `+0.35` | White is better by about a third of a pawn |
| `−1.20` | Black is better |
| `0.00` | Equal |

The evaluation bar uses winning chances:

```text
chances = 1 / (1 + exp(-0.00368208 × centipawns))     centipawns limited to ±1000
```

Lichess [published](https://lichess.org/page/accuracy) the slope. The bar stays between 3% and 97% unless there is a forced mate or a finished game.

## Mate scores

`M3` means White mates in three moves, `−M3` that Black does. A forced mate counts as winning chances of 1 or 0. Checkmate and stalemate on the board come from the rules; the engine isn't asked.

## Cancellation

| Trigger | Effect |
| --- | --- |
| Another position | The running search is replaced |
| **Stop analysis** | The search ends, results so far stay visible |
| Leaving the page | The search stops |
| New request during a batch (graph or review) | The batch ends, finished positions are kept |

An interrupted result of depth 10 or more is remembered.

## Caching

| Cache | Contents | Limit | Lifetime |
| --- | --- | --- | --- |
| `cache` | Finished searches by position and settings | 500 | Tab |
| `known` | Deepest result for each position | 5,000 | Tab; also stored with saved analyses |
| `results` in `useReview` | Game Review results | None | Tab; also stored with saved analyses |
| Browser cache | Engine files | One year, set in `vercel.json` | Browser |

Results are identified by the start position plus all moves, so the same position reached in another way is analyzed separately.

## Error handling

| Problem | Message |
| --- | --- |
| No Web Workers or WebAssembly | "This browser can't run the engine, because it lacks WebAssembly." |
| Download failed | "The engine file could not be downloaded. Check your connection." |
| Download over 120 s | "The engine took too long to download." |
| Start over 30 s | "The engine took too long to start." |
| No answer to `stop` in 5 s | "The engine stopped responding." |
| Worker error | "The engine stopped because of an internal error." |

The panel shows "Stockfish isn't running" with **Restart engine**, which starts a new worker. The rest of the app keeps working. Nothing is estimated in place of a missing result.

## Browser compatibility

The engine needs Web Workers and WebAssembly. It is single-threaded, so it doesn't need `SharedArrayBuffer` or cross-origin isolation headers. Only Google Chrome on a computer has been tested; see [Known limitations](24-known-limitations.md#browser-compatibility).

## Engine limitations

- The Lite network is weaker than full Stockfish, and evaluations can differ.
- One thread and 32 MB of memory make it slower than an installed engine.
- There are no endgame tablebases and no opening book in the engine.
- Results at the same depth can vary, because the engine reuses what it learned from earlier searches.

## Upgrading the engine

1. Create a new folder such as `public/engines/stockfish-<version>/` with the script, the WebAssembly file, the license and a README with source and checksums. Never replace files in an existing folder: browsers keep them for a year.
2. Change `ENGINE_PATH` and `ENGINE_NAME` in `src/engine/stockfish.ts`.
3. Update the path in `tests/e2e/deployment.spec.ts`, `THIRD_PARTY.md`, `public/licenses/NOTICE.txt` and this documentation.
4. Run all tests.
