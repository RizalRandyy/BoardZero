# Chessboard system

## Overview

| Task | Handled by |
| --- | --- |
| Pieces, dragging, clicks, highlights, arrows, animation | [Chessground](https://github.com/lichess-org/chessground) 10.1.1 |
| Rules: legal moves, check, mate, draws, notation | chess.js 1.4.0, through [src/chess/position.ts](../src/chess/position.ts) |
| Squares and coordinates | [BoardSurface.tsx](../src/components/chessboard/BoardSurface.tsx) |
| Game, current move, undo | [src/stores/game.ts](../src/stores/game.ts) |
| Connection of all of them | [Chessboard.tsx](../src/components/chessboard/Chessboard.tsx) |

Chessground knows no rules. It gets the allowed destinations and reports what the user did.

## Board state synchronization

The store is the only source of truth. `Chessboard` creates one Chessground instance and pushes the store's state to it:

```mermaid
flowchart LR
  Store["useGame<br/>boardFen, boardMove"] --> Sync["sync()"]
  Prefs["usePreferences"] --> Sync
  Rules["legalMoves(fen)<br/>positionStatus(fen)"] --> Sync
  Sync --> CG["Chessground"]
  CG -->|"after(from, to)"| Play["play({ from, to })"]
  Play -->|legal| Store
  Play -->|"not legal"| Sync
```

If a move is refused or a promotion is cancelled, `sync()` puts the piece back.

## Legal move validation

1. `legalMoves(fen)` lists all legal moves with chess.js.
2. Chessground only accepts those destinations (`free: false`).
3. `play()` checks the move again with `tryMove()` before it changes the game.

Castling, en passant, promotion, pins and checks follow from chess.js. Unit tests compare the number of move sequences with published reference values for five positions, see the [Testing guide](20-testing-guide.md#chess-rule-tests).

## Moving pieces

- **Drag and drop:** drag a piece to a marked square.
- **Click to move:** click a piece, then its destination. This also works by touch.
- **Promotion:** a picker opens over the promotion square with queen, knight, rook and bishop. Escape or a click outside cancels.
- **Existing moves:** playing a move that is already in the tree follows it instead of adding a copy.
- **Other moves:** playing a different move starts a variation. The original line stays.
- Premoves are off. During a line preview, pieces can't be moved.

## Board orientation

The board can be flipped with its button, with `F`, or in Settings. Orientation is a saved preference and applies to all boards, including the evaluation bar. Previews in My Analyses always show White at the bottom.

## Highlights and indicators

| Mark | Meaning | Setting |
| --- | --- | --- |
| Yellow squares | Last move | Last move |
| Dots and rings | Legal destinations, captures | Legal moves |
| Green square | Selected piece | |
| Red glow | King in check | |
| Red square with a "#" badge | Checkmated king | |
| Green crown badge | Winning king | |
| Green arrow | Engine's first choice | Best move arrow |
| Accent outline around the board | An engine line is being previewed | |
| Category badge on a square | Review of the last move, only in Game Review | |

Chessground's own right-click drawing of arrows and circles is available too. Such drawings are temporary: they are not saved or exported, and the automated tests don't cover them.

The status next to "Moves" names the side to move, check, checkmate, stalemate and insufficient material. For threefold repetition and the fifty-move rule it says "Draw claimable", because play may continue.

## Move navigation

| Action | Button | Key |
| --- | --- | --- |
| Previous, next move | Yes | Left, Right |
| First, last move | Yes | Up or Home, Down or End |
| Play through moves, one per second | Yes | |
| Flip the board | Yes | F |
| Undo, redo | Yes | Ctrl+Z, Ctrl+Shift+Z or Ctrl+Y |
| Leave a line preview | Yes | Esc |

On a Mac, Cmd works like Ctrl. Shortcuts are ignored while typing or while a dialog is open. Moves in the move list and points in the graph can be clicked as well.

"Next" returns into the variation that was being followed: the store remembers the end of the current line (`tipId`).

## Undo and redo

Undo reverts **edits**: moves, deletions, promotions of variations, comments, glyphs, game details, and even opening another game or resetting. Navigation is not an edit. Up to 200 steps are kept per tab. Typing a comment counts as one step. The history doesn't survive a reload.

**Reset position** removes all moves but keeps the starting position and game details.

## FEN integration

**Load FEN** starts a new analysis from a position, and **Copy FEN** copies the current one. See [PGN and FEN management](15-pgn-fen-management.md#fen).

## Position editing

**Not implemented.** There is no editor for placing pieces freely. Set up a position by entering its FEN.

## Sounds

Moving one step forward plays a synthesized sound, different for moves, captures, checks and checkmate. See [sounds.ts](../src/utils/sounds.ts).
