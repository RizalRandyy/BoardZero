# Project overview

## Background

Many chess sites offer analysis, but behind an account, a daily limit or a subscription, and they calculate on their own servers. Modern browsers can run a strong chess engine by themselves. BoardZero uses that: it is a static website, and every calculation happens on the visitor's device.

BoardZero is an independent project with its own design, code and review method. It is not affiliated with any other chess site.

## Objectives

- Give anyone free analysis with a real engine, without an account.
- Show only real results. An evaluation comes from Stockfish or from the rules of chess, and missing data is shown as missing.
- Keep games private: they stay in the visitor's browser.
- Cost nothing to operate: no backend, database or paid service.
- Explain its judgements. The review method is documented and visible in the app.

## Target users

| User | Typical need |
| --- | --- |
| Club and online players | Find out where a game was won or lost |
| Learners | See why a move was bad and what was better |
| Coaches and authors | Annotate games with variations, comments and glyphs, then export PGN |
| Opening students | Look up names and explore named lines |
| Developers | Study or reuse a browser-only chess application under the GPL |

## Product scope and main use cases

| Use case | Where | Documentation |
| --- | --- | --- |
| Analyze a position or game with Stockfish | Analysis (`/`) | [Analysis workspace](09-analysis-workspace.md) |
| Import, annotate and export a game | Analysis | [PGN and FEN](15-pgn-fen-management.md) |
| Get every move of a game judged and explained | Game Review (`/review`) | [Game Review](10-game-review.md) |
| Keep a collection of games and positions | My Analyses (`/analyses`) | [Local history](14-local-history-storage.md) |
| Look up openings | Opening Explorer (`/openings`) | [Opening Explorer](13-opening-explorer.md) |
| Adjust the app and move data between browsers | Settings (`/settings`) | [Settings](16-settings-preferences.md), [Backup](17-backup-restore.md) |

## Core capabilities

- Legal chess on an interactive board, with unlimited variations, undo and redo.
- Live analysis with one to five lines, by depth, by time or without a limit.
- An evaluation bar, an evaluation graph and playable previews of engine lines.
- Game Review with eleven move categories, an accuracy estimate and written explanations.
- PGN files with thousands of games, FEN positions, and automatic saving once a game has been saved.
- Optional, consent-based usage statistics for the owner of the site.

## Product boundaries

**BoardZero is a chess analysis platform, not an online matchmaking platform.** Two people can share one screen and move for both sides, but the app has no opponents, clocks or ratings.

### Intentionally excluded

| Not included | Reason |
| --- | --- |
| Online play, matchmaking, chat | Outside the purpose, and it would need a server |
| Accounts, login, cloud synchronization | Privacy and cost. [Backup files](17-backup-restore.md) move data instead. |
| Server-side analysis | Everything runs on the visitor's device |
| Paid features and advertising | The project is free |
| Admin page | The owner reads statistics in PostHog |
| Opening win rates and game counts | No verified, freely usable data is included, so none is shown |

Other features that don't exist, such as a position editor or chess variants, are listed in [Known limitations](24-known-limitations.md).
