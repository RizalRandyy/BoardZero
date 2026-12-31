# Game Review

Game Review (`/review`) judges every move of a game's **main line** and explains the result. Code: [GameReviewPage.tsx](../src/features/game-review/GameReviewPage.tsx), [useGameReview.ts](../src/hooks/useGameReview.ts) and [src/review](../src/review).

The method has two parts of its own: [Move classification](11-move-classification.md) and [Accuracy methodology](12-accuracy-methodology.md).

## Workflow

1. Bring a game: the game from Analysis is already there, or use **Import PGN**. Saved games open in Analysis first.
2. Choose a review speed and select **Review game**.
3. Watch the progress. Moves are classified as soon as the positions before and after them are done.
4. Read the summary, then step through the moves or key moments.

**Stop** keeps finished positions, and **Continue review** does only the rest.

## Game input

Any standard game works, including one from a custom starting position. Variations aren't reviewed. A position without moves can't be reviewed.

## Analysis process

```mermaid
flowchart LR
  A["Main line positions"] --> B["Stockfish, last to first,<br/>two lines each"]
  B --> C["reviewMove():<br/>before and after each move"]
  C --> D["Category, loss,<br/>better move, explanation"]
  D --> E["Summary: accuracy,<br/>counts, key moments"]
```

- Positions are searched from the last to the first. What the engine remembers of later moves makes earlier judgements more consistent.
- Positions that end the game are valued by the rules, without the engine.
- Results are kept apart from live analysis, so that all moves are judged by the same measure.

### Review speed

| Speed | Depth | Time limit per position |
| --- | --- | --- |
| Fast | 12 | 1 s |
| Standard (default) | 14 | 2 s |
| Deep | 18 | 10 s |

Whichever limit is reached first ends the search. A deeper speed can be run later with **Review again, deeper**.

## Move-by-move evaluation

For the current move, the page shows:

- The category, on the board, in the move list and as a headline.
- An explanation in sentences, and the rule behind the category.
- The evaluation before and after, and the winning chances lost.
- Two lines that can be previewed: **Better** (the engine's choice, if another move was played) and **Then** (the expected continuation).

Explanations come from [explain.ts](../src/review/explain.ts). Each sentence restates something the engine or the rules established, such as a forced mate, a piece that is lost, or a better move. No language model is involved.

## Critical moments

The app calls them **key moments**: every loss of 10% or more, and every Brilliant or Great move. The summary lists them, and two buttons step from one to the next.

## Player summaries

Available once the whole main line has been reviewed, because totals of half a game would mislead:

- Accuracy estimate for White and Black.
- Number of moves in each category. Selecting a number steps through those moves.
- The opening, if it has a name.

## Alternative moves

The review knows the engine's two best moves for each position. It shows the best one as the alternative; the second is used to recognize Brilliant and Great moves.

## Evaluation graph

The same graph as in Analysis, but for the main line, with values from the review.

## Results and export

- Results are kept while the tab is open, and permanently if the game is saved.
- **Download reviewed PGN** adds evaluations (`[%eval …]`), glyphs and short comments. Existing comments and glyphs stay.

| Category | Glyph in the PGN |
| --- | --- |
| Brilliant | `!!` |
| Great | `!` |
| Inaccuracy | `?!` |
| Mistake, Missed win | `?` |
| Blunder | `??` |
| Others | none |

## Review limitations

- Only the main line is reviewed.
- Categories near a threshold can change with the review speed.
- The Lite engine at depth 12 to 18 misses things a stronger analysis would find.
- Clock times and player ratings are ignored.
- There is no estimated rating and no verbal coaching beyond the explanations.

More under [Known limitations](24-known-limitations.md).
