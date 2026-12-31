# Settings and preferences

Settings apply immediately and are kept in this browser. Page: [SettingsPage.tsx](../src/features/settings/SettingsPage.tsx). Values and defaults: [preferences.ts](../src/stores/preferences.ts).

## Appearance

| Setting | Options | Default |
| --- | --- | --- |
| Theme | Dark, Light. Also in the header. | Dark |
| Density | Comfortable, Compact. No effect on touch devices. | Comfortable |
| Animations | On, off. Always off if the device asks for reduced motion. | On |

## Sound

| Setting | Options | Default |
| --- | --- | --- |
| Move sounds | On, off | On |

There is no volume control. Browsers allow sound only after the first click or key press.

## Board

| Setting | Options | Default |
| --- | --- | --- |
| Board theme | Sage, Teal, Ocean, Slate, Graphite, Plum, Rose, Walnut | Sage |
| Piece set | Classic, Merida, Celtic, Spatial, Terracotta | Classic |
| Orientation | White, Black | White |
| Coordinates | On, off | On |
| Legal moves | On, off. Marks destinations of the selected piece. | On |
| Last move | On, off. Highlights its squares. | On |

The highlight for check can't be switched off.

## Engine

Also available in the engine panel in Analysis.

| Setting | Options | Default |
| --- | --- | --- |
| Automatic analysis | On, off | On |
| Engine lines | 1 to 5 | 3 |
| Stop at | Depth, Time, Never | Depth |
| Depth | 8 to 30, shown for "Depth" | 18 |
| Time per position | 1 to 60 s, shown for "Time" | 5 s |
| Best move arrow | On, off | On |

Threads and memory can't be changed: the engine has one thread and 32 MB.

## Analysis preferences

**Review speed** (Fast, Standard, Deep; default Standard) is chosen on the Game Review page, not in Settings. It is remembered like the others. See [Review speed](10-game-review.md#review-speed).

## Data, privacy and about

| Group | Contents |
| --- | --- |
| Data | Storage use, backup, restore, PGN export, delete all. See [Backup and restore](17-backup-restore.md). |
| Privacy | Analytics consent, if the site has analytics. See [Owner analytics](18-owner-analytics.md). |
| About | Source code, license, third-party software |

## Persistence

Settings are stored in `localStorage` under `boardzero.preferences`:

```json
{ "state": { "theme": "dark", "boardTheme": "sage", "engineDepth": 18 }, "version": 1 }
```

- Every field is validated on its own when it is read. An invalid value falls back to its default, and the others stay.
- If storage is blocked, settings last until the page is closed.
- Settings are part of backup files. The analytics decision is stored separately and is not.
- Other open tabs take over changed settings when they are reloaded.
- Settings are reset only through **Clear local data** with "Also reset settings", or by clearing the site's data.

## Adding a setting

1. Add the field to `Preferences`, `DEFAULT_PREFERENCES` and `sanitizePreferences`.
2. Add a control in `SettingsPage.tsx`.
3. If CSS depends on it, set a `data-` attribute in `applyPreferences`.
4. Add it to the tables above.
