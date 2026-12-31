# How Game Review judges moves

This is BoardZero's own method. It does not reproduce the classification or accuracy of any other site, and its numbers are not comparable with theirs. The code is in `src/review/`, and every number below is set in `RULES` in `src/review/categories.ts`.

## Evaluation

Stockfish evaluates every position of the main line, from the last to the first, with its two best lines.

| Speed | Depth | Time limit per position |
| --- | --- | --- |
| Fast | 12 | 1 s |
| Standard | 14 | 2 s |
| Deep | 18 | 10 s |

Whichever limit comes first ends the search. Review results are kept apart from those of normal analysis, so all moves of a game are judged by the same measure. Positions that end the game (checkmate, stalemate, insufficient material) are valued by the rules, without the engine.

## Winning chances

An evaluation in centipawns becomes winning chances between 0 and 1:

```
chances = 1 / (1 + exp(-0.00368208 × centipawns))
```

The slope was [published by Lichess](https://lichess.org/page/accuracy), who fitted it to real games. Evaluations beyond ±10 pawns count as ±10. A forced mate counts as 1 or 0.

The **loss** of a move is the chances before it minus the chances after it, for the player who moved. It is never negative, and it is 0 when the move is the engine's first choice.

Scores are stored from White's point of view. Before anything is compared, both evaluations are converted to the chances of the player who moved, so a Black move is never judged with White's eyes.

## Categories

The first rule that matches applies.

| Category | Rule |
| --- | --- |
| Forced | The only legal move, so it can't be brilliant or great |
| Best | Checkmate |
| Book | Every position from the start up to and including this one occurs in a named opening, and the loss is under 10% |
| Brilliant | First choice or loss under 2%, it sacrifices material (see below), chances are at least 50% afterwards, and the second-best move had chances below 95% |
| Great | First choice, and the second choice has chances at least 10% lower. Not for recaptures on the same square or captures that simply win two points or more |
| Best | First choice |
| Missed win | Loss of 10% or more, from at least 85% to between 35% and 70% |
| Excellent | Loss under 2% |
| Good | Loss under 5% |
| Inaccuracy | Loss under 10% |
| Mistake | Loss under 15% |
| Blunder | Loss of 15% or more |

**Sacrifice:** after the move, the opponent can win at least two points more than the move captured, counting all captures on one square (pawn 1, knight and bishop 3, rook 5, queen 9). A piece that was already hanging does not count as offered.

**Book:** positions come from the [Lichess openings list](https://github.com/lichess-org/chess-openings) (CC0). Positions are compared, not move orders, so transpositions count. A named opening can still be bad, which is why a loss of 10% or more is judged as usual.

## Accuracy

Each move scores `100 × exp(-loss / 0.22)`. The accuracy is the plain average over a player's moves, without forced ones. Book moves count like any other.

| Loss | 0% | 5% | 10% | 30% |
| --- | --- | --- | --- | --- |
| Score | 100 | 80 | 63 | 26 |

It is an estimate, not a rating. Accuracy is only shown once the whole main line has been reviewed.

## Known limits

- A move that is the engine's first choice is never charged, even when the next search judges it differently. At low depth the graph can therefore dip without a mistake being marked.
- Categories close to a threshold can change with the review speed.
- The sacrifice test looks at one square at a time. It can miss sacrifices that work through several squares, and can count an offer that a simple tactic protects.
- The Lite build of Stockfish is weaker than the full engine.
- Clock times and player ratings are not considered.
