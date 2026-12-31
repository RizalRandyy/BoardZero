# Move classification

> BoardZero uses its own documented method. It does not reproduce Chess.com's proprietary algorithm or that of any other site, and the results are not comparable with theirs.

The rules are in [review.ts](../src/review/review.ts), and all numbers in `RULES` in [categories.ts](../src/review/categories.ts). The descriptions in the app are built from those numbers. This page is not, so **update it whenever `RULES` changes**.

## Basis: winning chances

Moves are judged by winning chances, not by pawns, because a pawn matters more in an equal position than in a won one.

```text
chances(cp)   = 1 / (1 + exp(-0.00368208 × cp))     cp limited to ±1000
chances(mate) = 1 for the side that mates, 0 for the other
```

| Evaluation | 0.00 | +0.50 | +1.00 | +2.00 | +3.00 | +5.00 | +10.00 or more | Mate |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| White | 50% | 55% | 59% | 68% | 75% | 86% | 98% | 100% |
| Black | 50% | 45% | 41% | 32% | 25% | 14% | 2% | 0% |

The slope is [published by Lichess](https://lichess.org/page/accuracy), who fitted it to real games.

### Player perspective

Scores are stored from White's point of view. Before any comparison they are converted to the chances of the player who moved:

```text
own chances = White's chances          if White moved
            = 1 − White's chances      if Black moved
```

### Evaluation loss

```text
loss = 0                                    if the move is the engine's first choice or gives checkmate
     = max(0, chances before − chances after)    otherwise
```

- *Before* is the engine's evaluation of the position before the move, assuming the best move.
- *After* is the evaluation of the position after the move. If the move ended the game, the rules decide: 1, 0 or 0.5.

**Example:** Black moves at +0.30 (Black's chances 47%) and reaches +2.50 (28%). The loss is about 19%, a blunder.

## Algorithm

The first matching rule decides:

```text
if only one legal move                                   → Forced
if the move gives checkmate                              → Best
if in the opening book and loss < 10%                    → Book
if a sound sacrifice and no other move wins easily       → Brilliant
if the only good move, no recapture, no free piece       → Great
if the engine's first choice                             → Best
if loss ≥ 10%, before ≥ 85%, 35% ≤ after < 70%           → Missed win
if loss <  2%                                            → Excellent
if loss <  5%                                            → Good
if loss < 10%                                            → Inaccuracy
if loss < 15%                                            → Mistake
otherwise                                                → Blunder
```

## Categories

### Forced

The only legal move. It isn't counted in the accuracy, because there was no choice. This rule comes first, so a forced move can't be Brilliant or Great, even if it gives checkmate.

### Best

- The engine's first choice, or checkmate.
- **Example:** after 1. e4, if the engine's first choice was e4.
- **Edge case:** the first choice never loses anything, even if the next search judges the position differently.

### Excellent, Good, Inaccuracy, Mistake, Blunder

These depend only on the loss:

| Category | Meaning | Loss | Example, from +0.30 with White to move |
| --- | --- | --- | --- |
| Excellent | Practically as good as the best move | under 2% | +0.20 |
| Good | Slightly less precise | 2% to under 5% | −0.10 |
| Inaccuracy | Gives something away | 5% to under 10% | −0.50 |
| Mistake | Clearly worsens the position | 10% to under 15% | −1.00 |
| Blunder | Serious error | 15% or more | −2.00 |

These examples are part of the unit tests. In a decided position the same change in pawns costs less: from +9.00 to +7.00 is under 5%.

### Book

- **Meaning:** the game still follows known openings.
- **Criteria:** every position from the start up to and including this one occurs in a named opening of the [Lichess openings list](https://github.com/lichess-org/chess-openings), and the loss is under 10%.
- Positions are compared, not move orders, so transpositions count.
- **Edge cases:** once a game has left the book, later moves are never Book, even if a known position is reached again. A named but bad opening move with a loss of 10% or more is judged by its loss. Book comes before Brilliant, Great and Best. A game from a custom position usually has no book moves.

### Missed win

- **Meaning:** a winning position became roughly level. The app writes "Missed win".
- **Criteria:** loss of at least 10%, chances of at least 85% before (about +4.71), and from 35% to under 70% after.
- **Example:** from a forced mate to +0.20.
- **Edge cases:** from winning to losing (under 35%) is a Blunder. From mate to a slower win isn't a missed win: mate in 5 to +9.50 is Good. Stalemate in a won position is a missed win.
- Because of the limits, a missed win always costs more than 15%. It replaces Blunder, not Mistake.

### Great

- **Meaning:** the only good move.
- **Criteria:** the engine's first choice, and its second choice has chances at least 10% lower.
- **Exclusions:** recaptures on the square where the opponent just moved, and captures that simply win two points or more. Those are too obvious.
- **Example:** 0.00 with the move, −2.00 with the next best.

### Brilliant

- **Meaning:** a sound sacrifice.
- **Criteria,** all of them:
  1. The move is the engine's first choice or loses less than 2%.
  2. It newly offers material: the opponent can win at least two points more than the move captured.
  3. The player's chances are still at least 50% afterwards.
  4. The engine has a second choice, and its chances are under 95%, so no other move wins easily.
- **Example:** 13. Rxd7 in Morphy's "Opera Game", with the test's evaluation of +7.00 against +5.00 for the next move.
- **Edge cases:** checkmate and moves that end the game are never Brilliant. A sacrifice that doesn't work is judged by its loss.

## How a sacrifice is recognized

[exchange.ts](../src/chess/exchange.ts) plays out all captures on one square, always with the cheapest piece. Values: pawn 1, knight 3, bishop 3, rook 5, queen 9.

```text
offers  = pieces the opponent can now win, minus what the move captured
keep offers of at least 2 points, but not a piece that just promoted
if the player was in check: only the moved piece can be a sacrifice
otherwise: ignore pieces that were already hanging before the move
```

## Mate scores

| Situation | Loss | Result |
| --- | --- | --- |
| Mate in 3 becomes mate in 5 | 0% | Excellent, or Best if first choice |
| Mate becomes +9.50 | 3% | Good |
| Forced mate is given away for an equal position | about 50% | Missed win |
| A mate against the player was already unavoidable | 0% | Excellent, or Best if first choice |
| The player walks into a mate from an equal position | about 50% | Blunder |

The length of a mate doesn't change the category. The explanation mentions a mate that was missed or allowed.

## Winning positions

"Winning" means chances of at least 85% in the missed win rule. The Brilliant rule uses 95% as "wins easily", which is about +8.00.

## Limitations

- The first choice is never charged, so at low depth the graph can dip without a mistake being marked.
- Categories close to a threshold can change with the review speed.
- The sacrifice test looks at one square at a time. It can miss combinations over several squares, and it can count an offer that a simple tactic protects.
- Good moves that are hard to find aren't recognized unless they are the only good move or a sacrifice.
- Clock times and ratings are ignored.
