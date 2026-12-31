# Local history and storage

Saved analyses are stored **on the visitor's own device**, in the browser's IndexedDB. Nothing is uploaded or synchronized. The owner of the site can't see them.

| File | Responsibility |
| --- | --- |
| [storage/database.ts](../src/storage/database.ts) | Opens the database, runs transactions |
| [storage/records.ts](../src/storage/records.ts) | Record format, validation, search, engine results |
| [stores/library.ts](../src/stores/library.ts) | Save, open, rename, delete, import, automatic saving |
| [MyAnalysesPage.tsx](../src/features/history/MyAnalysesPage.tsx) | The list |

## Database schema

Database `boardzero`, version 1. No library is used on top of IndexedDB, and there are no indexes: the list is read once and searched in memory.

```mermaid
erDiagram
  analyses ||--o| evaluations : "same id"
  analyses {
    string id PK
    string kind "game or position"
    string name
    number createdAt
    number updatedAt
    string pgn
    string white
    string black
    string event
    string date
    string result
    string eco
    string opening
    number plies "half-moves in the main line"
    string fen "last position, for the preview"
  }
  evaluations {
    string id PK
    number nodeCount
    array known "live analysis"
    array review "Game Review"
  }
```

The two stores are separate so that the list loads without the larger engine results.

## Data models

- **`SavedAnalysis`:** the game as PGN, including variations, comments and glyphs, plus details for the list. PGN is the complete record; the other fields can be derived from it, except the id, name and times.
- **`StoredEvaluations`:** engine results by the position's place in the game tree, with up to 24 moves per line. If the number of positions doesn't match the game, all results are ignored. A missing evaluation is better than a wrong one.

## Save and load

| Operation | Behavior |
| --- | --- |
| **Save** | Creates an entry. The name is suggested from the players or the date. |
| Automatic saving | After the first save, changes are written 0.7 s after the last one |
| Closing the page | Changes still waiting are written at once |
| **Save as a copy** | Creates a second entry and continues with it |
| Open | Loads the game and its engine results into Analysis |
| **Import games** | Saves every game of a PGN file as its own entry |

The Save button shows "Saved" or "Not saved" if writing failed.

Saving and deleting change both stores in one transaction: either everything is stored or nothing.

### A tab's game without saving

A tab also keeps its current game in `sessionStorage` (`boardzero.session`), so it survives a reload. It ends when the tab is closed.

## Rename and delete

- **Rename** changes only the name, not the players or the time of the last edit.
- **Delete** asks first and can't be undone. If the game is still on a board, it stays there, unsaved. Automatic saving never brings a deleted entry back.
- **Settings > Data > Clear local data** deletes everything after a warning, with a button for a backup.

## Search, filter and sorting

| Feature | Details |
| --- | --- |
| Search | Name, players, event, date, ECO code and opening. Every word must occur; accents and case are ignored. |
| Filter | Everything, White won, Black won, Draws, Unfinished games, Positions |
| Sort | Newest first, Oldest first, Date played, Name |
| Paging | 50 entries at a time |

"Export all" exports what the search and filter show. The view is remembered while the tab is open.

**Known issue:** the result filter uses the game's `Result` tag. A game that ends in checkmate or stalemate on the board has no such tag until it is entered under Save > Game details, so it is listed under "Unfinished games". The exported PGN has the correct result. See [Known limitations](24-known-limitations.md#known-issues).

## Several tabs

Tabs inform each other through a `BroadcastChannel`, and lists update by themselves. If the same entry is open in two tabs and both edit it, the last write wins.

## Damaged entries

Entries that can't be read are listed separately, with a button to delete them. They are never deleted automatically and don't hide the others.

## Persistence behavior

After the first save, the app asks the browser for persistent storage (`navigator.storage.persist()`), so that data isn't cleared when the device runs low on space. The browser can decline. **Settings > Data** shows the space used and whether the request was granted.

Even with persistence, data is lost when the visitor clears the site's data, uninstalls the browser or loses the device. Only a [backup](17-backup-restore.md) protects against that.

## Storage limits and browser differences

- The available space is decided by the browser and shown in Settings.
- Private windows usually delete everything when they are closed. Some block IndexedDB; the app then says so, and analysis still works.
- Safari deletes script-written storage after seven days of browser use without a visit to the site, according to [WebKit](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/). This has not been tested with BoardZero.
- Data belongs to one address. `https://a.example` can't see data of `https://b.example`; see [custom domains](21-deployment-guide.md#custom-domain).
- The list was tested with 10,000 games in Chrome.

## Changing the schema

The version is `VERSION` in `database.ts`. A new version must add its changes in `onupgradeneeded` depending on `event.oldVersion`, because the current code assumes an empty database. Also check [backup compatibility](17-backup-restore.md#compatibility).
