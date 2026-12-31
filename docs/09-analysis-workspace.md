# Analysis workspace

The Analysis page (`/`) combines the board, the engine and the move list. Code: [AnalysisPage.tsx](../src/features/analysis/AnalysisPage.tsx).

## Layout

| Area | Contents |
| --- | --- |
| Action row | Import PGN, Load FEN, Save, New analysis |
| Board | Evaluation bar and chessboard |
| Board controls | Flip, reset, navigation, playback, undo, redo, hide panel |
| Panel: Engine | Score, best move, engine lines, engine settings |
| Panel: Moves | Players, opening, move list, move actions, copy and download |
| Panel: Evaluation graph | Evaluation of the current line |

Panel sections can be collapsed. On phones, everything stacks under the board. See [Design system](06-design-system.md#responsive-behavior).

## How components share state

No component passes chess state to another. They read the same stores, so they always show the same position.

```mermaid
flowchart LR
  Game["useGame"] --> Board["Chessboard"] & List["MoveList"] & Graph["EvaluationGraph"]
  Game --> Auto["useAutoAnalysis"] --> Engine["useEngine"]
  Engine --> Bar["EvaluationBar"] & Lines["EngineSection"] & Graph & List
  Engine --> Arrow["Best move arrow"]
  Lines -->|startPreview| Game
  Graph -->|goTo| Game
  List -->|goTo| Game
```

`bestAnalysis()` picks what is shown for a position: the running search once it is as deep as earlier results, otherwise the earlier one. It compares position keys, so a result never appears next to another position.

## Engine analysis panel

- **Status:** "Loading…", "Depth 12 of 18", "Depth 18, done", "Game over" and so on.
- **Score and best move,** with nodes and speed.
- **Analyze or Stop,** and a button for engine settings, which are the same as in [Settings](16-settings-preferences.md#engine).

With automatic analysis on, the engine follows every position. With it off, the engine isn't even downloaded until analysis is requested.

## Evaluation bar

White's part grows with White's winning chances. The bar turns with the board. During the first moments of a new search it keeps its previous height. Without any evaluation it shows stripes. A finished game shows `1` or `½`.

## Candidate moves and line previews

Each engine line shows its score and moves. Selecting a move previews the line up to there:

- The board gets an outline, and the navigation buttons step through the line.
- The game stays unchanged, and pieces can't be moved.
- **Add to game** adds the line as a variation, or extends the game at its end.
- **Back to game** or Esc ends the preview.

During a preview, the evaluation and lines still belong to the game position the preview started from.

## Move list

The main line is a table with one row per move. Comments and variations appear below the move they belong to, with nested variations in parentheses. Analyzed main line moves show their evaluation. Glyphs from imported games, such as `!?` or `±`, are shown.

The name of the opening appears above the moves, once one is recognized, and links to the [Opening Explorer](13-opening-explorer.md).

## Variations

| Action | Effect |
| --- | --- |
| Play a different move | Starts a variation |
| **Return to main line** | Goes to the move where the variation left the main line |
| **Make main line** | The current line becomes the main line; the old one stays as a variation |
| **Delete from this move** | Removes the move and everything after it |
| **Comment and rate** | Text and one of `!!`, `!`, `!?`, `?!`, `?`, `??` |

All of them can be undone. Clock times and similar commands in imported comments (`[%clk …]`) are hidden but kept.

## Navigation

Buttons, keys, the move list and the graph all change the current move. See [Chessboard system](07-chessboard-system.md#move-navigation).

## Evaluation graph

- Shows White's winning chances for every position of the **line being followed**, including variations.
- Positions that haven't been analyzed stay striped. No values are guessed in between.
- **Analyze … missing moves** runs the engine over them at depth 14. Automatic analysis waits until it is done.
- Colored points mark lost winning chances: orange from 10%, red from 15%. The thresholds are explained in [Move classification](11-move-classification.md).
- Pointing shows a move and its value; clicking goes there.

## Keeping work

A tab keeps its game through a reload. To keep it longer, use **Save**; later changes are then saved automatically. See [Local history and storage](14-local-history-storage.md).
