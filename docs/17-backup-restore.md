# Backup and restore

A backup is one JSON file with all saved analyses, their engine and review results, and the settings. It is the only way to move data to another browser, device or address.

Code: [storage/backup.ts](../src/storage/backup.ts), [StorageSettings.tsx](../src/features/settings/StorageSettings.tsx), and `readEntries` and `restoreEntries` in [library.ts](../src/stores/library.ts).

## For users

### Make a backup

1. Open **Settings**, section **Data**.
2. Select **Download backup**.
3. Keep the file `boardzero-backup-YYYY-MM-DD.json` in a safe place, not only on the same device.

Backups aren't made automatically. Make one regularly, and always before clearing browser data.

### Restore a backup

1. On the other browser, open BoardZero and go to **Settings > Data**.
2. Select **Choose backup** and pick the file.
3. Check the date and number of analyses. Decide whether settings should be restored too.
4. Select **Restore**. A summary shows what was added, updated and left unchanged.

**Restoring never deletes anything.** It adds to what is already there.

### Backup or PGN?

| | Backup | PGN export |
| --- | --- | --- |
| Games, variations, comments | Yes | Yes |
| Engine and review results | Yes | No |
| Names, times, settings | Yes | No |
| Readable by other chess programs | No | Yes |

## File format

```json
{
  "app": "BoardZero",
  "format": 1,
  "createdAt": "2027-01-01T10:00:00.000Z",
  "preferences": { "theme": "dark" },
  "analyses": [{ "record": { "id": "…", "pgn": "…" }, "evaluations": { "id": "…", "known": [], "review": [] } }]
}
```

`record` and `evaluations` have the form described in [Local history](14-local-history-storage.md#database-schema). `evaluations` can be `null`.

The file is **not encrypted** and contains everything written in names and comments.

## Which version is kept

| Situation | Result |
| --- | --- |
| Not in this browser | Added |
| The backup was edited later | Replaced by the backup |
| This browser was edited later | Unchanged |
| Same edit, but the backup has more engine results | Replaced by the backup |
| Entry in this browser is damaged | Replaced by the backup |

If a replaced analysis is on the board, the board keeps its version, but no longer writes to the entry.

## Validation

- The file must be complete JSON, have `app: "BoardZero"` and a known `format`.
- Each analysis is checked. Damaged ones are left out and counted before restoring.
- Settings are validated one by one, as when they are loaded.
- Engine results are checked when an analysis is opened. Results that don't fit are ignored.

## Error handling

| Problem | Message |
| --- | --- |
| Not JSON, or incomplete | "This file is not a complete BoardZero backup. …" |
| Other JSON file | "This file is not a BoardZero backup." |
| Newer format | "This backup was made by a newer version of BoardZero. …" |
| Over 200 MB | "This file is larger than 200 MB, …" |
| No space left | "The browser has no storage space left for this site. …" |

## Data loss prevention

- Everything is restored in one transaction. If it fails, the library stays as it was.
- Newer work is never replaced by older work.
- **Clear local data** asks first and offers a backup in the same dialog.

## Compatibility

A file with a higher `format` than the app knows is refused. Raise `FORMAT` only when older versions of the app could no longer read the file, and keep reading older formats.

## Known limitations

- Backups are made by hand and contain everything; single analyses can't be chosen. Export those as PGN.
- Deletions aren't carried over: restoring an old backup brings deleted analyses back.
- Damaged entries aren't included.
- The analytics decision isn't included, on purpose.
- With 10,000 games, making a backup took about 2 seconds and restoring about 2.5 seconds on the development computer.
