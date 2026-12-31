# Opening Explorer

Code: [ExplorerPanel.tsx](../src/components/openings/ExplorerPanel.tsx), [chess/openings.ts](../src/chess/openings.ts) and [stores/explorer.ts](../src/stores/explorer.ts).

## Interface

The page (`/openings`) has its own board next to a panel with:

- a search field,
- the current opening with its moves,
- the continuations that stay within named openings,
- the source of the data.

The explorer keeps a separate game. Browsing openings never changes the game in Analysis. The engine works here too, for the evaluation bar and the arrow.

| Way in or out | Effect |
| --- | --- |
| Opening name in Analysis | Opens the explorer with the moves up to the current one |
| **Continue in Analysis** | Opens the explorer's line in Analysis as a new game; undo brings the old one back |
| **Start over** | Back to the starting position |

## Data source

The data is the [Lichess openings list](https://github.com/lichess-org/chess-openings), released under CC0-1.0 (public domain), at commit `468fab651fdf9d85683f1536b60a90c069b45c32`. [build-openings.mjs](../scripts/build-openings.mjs) turns it into `src/data/openings.txt`, one line per position:

```text
position <tab> number of named lines through it [<tab> ECO <tab> name <tab> moves]
```

The file has 7,983 positions, of which 3,865 have a name of their own. It is loaded on demand.

To update it:

1. Download `a.tsv` to `e.tsv` from the source into a folder.
2. Run `node scripts/build-openings.mjs <folder>`.
3. Update the commit in `THIRD_PARTY.md` and the numbers above, then run the tests.

## Opening identification

`openingOf` goes back from the current position to the last one that has a name. The name therefore stays when a game leaves the known lines. Positions are compared without move counters, so transpositions are recognized.

If a line leaves the named openings, the panel says with which move.

## ECO codes and names

ECO codes (A00 to E99) and names come unchanged from the list. Several openings can share one code.

## Continuations

For the current position, the explorer tries every legal move and lists those that lead to a position in the list, sorted by the number of **named lines**.

"Named lines" counts entries of the list that pass through a position. It is **not** a number of games and says nothing about popularity or success. The app states this below the list.

## Search

- Searches names and ECO codes, for example `najdorf`, `B90` or `queen gambit`.
- Every word must occur. Case and accents are ignored.
- Shorter lines come first. The first 60 results are shown.
- Choosing a result plays its moves on the explorer's board.

The search runs in the browser. Search texts are not sent anywhere.

## Limitations

- No win rates, game counts, master games or player filters.
- Only openings in the list have a name. Good but unnamed moves don't appear as continuations.
- Only openings from the normal starting position are included.
