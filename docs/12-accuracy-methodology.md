# Accuracy methodology

> The accuracy is BoardZero's own estimate. It is not a rating, not an official score, and not comparable with the accuracy shown by Chess.com, Lichess or other platforms, even though the winning chances use a slope published by Lichess.

Code: `moveAccuracy` and `summarize` in [review.ts](../src/review/review.ts).

## Formula

For each move:

```text
accuracy(move) = 100 × exp(-loss / 0.22)
```

`loss` is the part of the winning chances given away, from 0 to 1, as defined in [Move classification](11-move-classification.md#evaluation-loss). The constant 0.22 is `RULES.accuracyScale`: at that loss, the score falls to about 37.

For each player:

```text
accuracy(player) = average of accuracy(move) over all own moves that were not forced
```

It is a plain average. Every move has the same weight.

| Loss | 0% | 1% | 2% | 5% | 10% | 15% | 20% | 30% | 50% | 100% |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Score | 100 | 95.6 | 91.3 | 79.7 | 63.5 | 50.6 | 40.3 | 25.6 | 10.3 | 1.1 |

## Evaluation normalization

Evaluations in pawns are first converted to winning chances and then to the point of view of the player who moved. Evaluations beyond ±10 pawns count as ±10. This way, a small slip in a won position costs little.

## White and Black accuracy

Both are calculated in the same way, each from the player's own moves only. The app rounds to whole percent and shows "–" if a player had no move to choose.

## Example calculation

White plays four moves:

| Move | Chances before | Chances after | Loss | Score |
| --- | --- | --- | --- | --- |
| 1 | 53% | first choice | 0% | 100 |
| 2 | 53% | 51% | 2% | 91.3 |
| 3 | 51% | 41% | 10% | 63.5 |
| 4 | only legal move | | | not counted |

```text
accuracy = (100 + 91.3 + 63.5) / 3 = 84.9 → 85%
```

## Which moves count

| Move | Counts |
| --- | --- |
| Forced | No |
| Book | Yes, with its real loss |
| Engine's first choice | Yes, as 100 |
| Checkmate | Yes, as 100, unless it was the only legal move |
| All others | Yes |

## Mate evaluations

A forced mate counts as chances of 1 or 0. Keeping a mate costs nothing, even if it takes longer. Allowing a mate costs all remaining chances. In a position that is already lost by force, no move loses anything, so these moves score 100.

## Interpreting the result

- Compare the two players of one game, or your own games reviewed at the **same speed**.
- Read it together with the key moments. One blunder in a long game lowers the average only a little.
- Short games, and games with long theory or a one-sided end, tend to give high values.

## Limitations

- The accuracy appears only when the whole main line has been reviewed.
- A deeper review can change it.
- It depends on a smaller engine at limited depth.
- The difficulty of a position, clock times and ratings are ignored.
- The constant 0.22 is a design choice. It was not fitted to player ratings or validated against game data.
