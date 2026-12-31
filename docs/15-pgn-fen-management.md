# PGN and FEN management

Code: [chess/pgn.ts](../src/chess/pgn.ts) and `parseFen` in [chess/position.ts](../src/chess/position.ts). The PGN parser is BoardZero's own, because it needs variations, comments and precise error messages; chess.js checks every move.

## PGN import

| Where | What happens |
| --- | --- |
| Analysis or Game Review: **Import PGN** | Opens one game. If the text has several, a searchable list appears. |
| My Analyses: **Import games** | Saves all games as separate entries |

Both accept pasted text, a chosen file (`.pgn`, `.txt`) or a dropped file, up to 100 MB.

### Several games

`splitPgn` splits the text without checking moves, so large files open quickly. A new game starts at the first tag after move text. The list shows the first 100 matches; the search finds the rest.

A bulk import runs in small steps, shows its progress and can be stopped. Games saved up to then stay. Games that can't be read are left out and listed with the reason.

### What is read

| Element | Support |
| --- | --- |
| Headers | All tags are kept, including unknown ones |
| Comments | `{ … }` and `; …`, also before a move. Commands such as `[%clk …]` are hidden but kept. |
| Variations | Nested to any depth |
| Glyphs | `!`, `?`, `!!`, `??`, `!?`, `?!` and `$n` |
| Start position | `FEN` tag |
| Result | From the `Result` tag, otherwise from the end of the moves |
| Common deviations | `0-0` for castling, `e.p.`, missing spaces, a missing end |
| Chess variants | Refused with a message. `Standard`, `Chess` and `From Position` are accepted. |

### Example

```text
[Event "Club game"]
[White "Ada"]
[Black "Bo"]
[Result "1-0"]

1. e4! { best } e5 (1... c5 $14 2. Nf3 (2. c3 d5) 2... d6)
2. Nf3 Nc6 3. Bb5 a6?! 1-0
```

## Error handling

| Problem | Result |
| --- | --- |
| Illegal move in the main line | The game isn't imported: "Can't read this game: 3. Bb6 is not a legal move in that position." |
| Illegal move in a variation | The variation is cut there; a notice names the move |
| Missing `)` at the end | Imported, with a notice |
| `)` without `(`, or a comment without `}` | Not imported, with a message |
| Text after the result | Ignored, with a notice |
| No game in the text | "No chess game was found in this text." |

The dialog stays open after an error, with the text unchanged.

## PGN export

| Where | Contents |
| --- | --- |
| Analysis: **Copy PGN**, **Download PGN** | The whole game with variations, comments and glyphs |
| Game Review: **Download reviewed PGN** | The same, plus evaluations and judgements |
| My Analyses: download or export buttons | One entry, or all that are shown |
| Settings: **Export PGN** | All saved games |

`toPgn` writes the seven standard tags first, wraps lines at 80 characters and adds `SetUp` and `FEN` for custom positions. If the game has no result, it is taken from a checkmate, stalemate or draw by insufficient material on the board. Importing an exported game gives the same game again.

Engine lines and scores from normal analysis are not part of a PGN. Use the reviewed PGN or a [backup](17-backup-restore.md).

## Headers

White, Black, Event, Date and Result can be edited under **Save > Game details**. Other tags are kept but can't be edited in the app.

## FEN

FEN describes one position:

```text
rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1
```

### Load and copy

- **Load FEN** starts a new analysis from the position. The field contains the current position, and **Paste** reads the clipboard. Undo brings the previous game back.
- **Copy FEN** copies the position of the current move.

### Validation

`parseFen` checks more than the syntax, because impossible positions can crash or confuse an engine:

| Check | Example message |
| --- | --- |
| Six parts. The two counters may be left out. | "A FEN has 6 parts separated by spaces. This one has 3." |
| Valid syntax, kings and pawns, checked by chess.js | "This FEN is not valid: …" |
| At most 16 pieces and 8 pawns per side | "White has more than 8 pawns." |
| The side that isn't to move must not be in check | "Black is in check, but it is White's turn." |

Castling rights without a king and rook on their squares are removed silently. The result is normalized.

### Limits

- Standard chess only. Chess960 castling isn't supported.
- Not every impossible position is detected.
- There is no graphical position editor.

## Clipboard

Copying and pasting need the browser's permission and a secure address (HTTPS or `localhost`). If it is blocked, the app says so, and pasting into the field with the keyboard still works.
