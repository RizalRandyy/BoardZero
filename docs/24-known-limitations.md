# Known limitations

**Limitations** are consequences of design, scope or environment. **Known issues** are errors that should be fixed. State: version 1.0.0.

## Known issues

| Issue | Effect | Workaround |
| --- | --- | --- |
| The saved result is taken only from the `Result` tag ([records.ts](../src/storage/records.ts), `describeGame`) | A game that ends in checkmate or stalemate on the board is listed under "Unfinished games", without a result. The PGN itself has the right result. | Set the result under **Save > Game details** |
| "Not found" answers for `/assets` and `/engines` are cached for a year, because Vercel applies the header to them too | After a rollback, a visitor whose tab had asked for a removed file may be unable to open that page | Reload with Ctrl+Shift+R |

## Features not currently supported

- Playing against people or the computer.
- Accounts and synchronization between devices.
- A graphical position editor.
- Chess960 and other variants.
- Saved arrows and colored squares.
- Endgame tablebases and cloud analysis.
- Game databases, opening statistics, and imports directly from other chess sites.
- Folders, tags or favorites for saved analyses.
- Languages other than English.
- Installation as an app, and guaranteed use without a connection. There is no service worker.

## Browser compatibility

| Browser | State |
| --- | --- |
| Google Chrome on Windows | Tested automatically, including simulated phone and tablet sizes |
| Edge and other Chromium browsers | Not tested |
| Firefox | Not tested |
| Safari, iPhone and iPad | Not tested |
| Android phones | Not tested on a device |

Vite compiles JavaScript and CSS for Chrome and Edge 111, Firefox 114 and Safari 16.4 or newer. That is a build setting, not a test result. Some styles use newer CSS such as `:has()`, which Firefox supports from version 121.

## Technical limitations

- One engine thread. Analysis uses the visitor's battery and processor.
- Very long searches ("Never") run until they are stopped or the page is left.
- Undo history and unsaved results end with a reload.
- Moves can't be entered on the board with the keyboard or a screen reader.
- PGN files up to 100 MB, backups up to 200 MB.

## Engine limitations

- Stockfish **Lite** uses a smaller network and is weaker than the full engine.
- 32 MB of memory and no tablebases.
- Results at the same depth can differ slightly between runs.

See [Stockfish engine](08-stockfish-engine.md#engine-limitations).

## Accuracy limitations

- An own estimate, not comparable with other platforms and not validated against ratings.
- It depends on the review speed.
- Unforced moves in a lost position score high, because there is little left to lose.

See [Accuracy methodology](12-accuracy-methodology.md#limitations).

## Move classification limitations

- Categories near a threshold can change with the speed.
- Sacrifices are recognized by captures on one square.
- Only the main line is reviewed.

See [Move classification](11-move-classification.md#limitations).

## Opening Explorer limitations

- Names and lines only, no statistics.
- Only positions in the Lichess list are known.

See [Opening Explorer](13-opening-explorer.md#limitations).

## Local storage limitations

- Data exists in one browser at one address, and is lost when site data is cleared.
- The browser may delete data when space is low, unless it granted persistent storage.
- If two tabs edit the same entry, the last write wins.
- Backups are made by hand.

## Analytics limitations

- Not tested with a real PostHog project, and dashboards must be created by hand.
- Only visitors who accept and don't block PostHog are counted.
- The same person on two devices counts twice.

See [Owner analytics](18-owner-analytics.md).

## Deployment limitations

- Vercel's Hobby plan is for personal or noncommercial use and has monthly limits. The site can be paused when they are exceeded.
- Only the previous deployment can be restored directly.
- No `Content-Security-Policy` is set.
- A new address starts without the visitors' saved analyses.

See the [Deployment guide](21-deployment-guide.md#limits-of-the-hobby-plan).
