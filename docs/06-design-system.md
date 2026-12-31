# Design system

Tokens are CSS variables in [src/styles/index.css](../src/styles/index.css), exposed to Tailwind CSS v4 through `@theme inline`. There is no separate configuration file.

## Principles

- The board comes first and gets the largest square that fits.
- Quiet, flat surfaces with one green accent. Color carries meaning, so decoration stays away.
- Nothing jumps: rows for engine lines are reserved, and the evaluation bar holds its value while a new result is on its way.
- Missing data looks different from a real value. The bar and graph show stripes, never a fake 0.00.
- Native elements (`dialog`, `details`, radio inputs) wherever they do the job.

## Color system

| Tailwind name | Variable | Dark | Light | Use |
| --- | --- | --- | --- | --- |
| `canvas` | `--bz-canvas` | `#121614` | `#dce1da` | Page background |
| `surface` | `--bz-surface` | `#1a1f1c` | `#fafbf8` | Panels, header, dialogs |
| `raised` | `--bz-raised` | `#252c28` | `#e8ece6` | Buttons, hover, notices |
| `line` | `--bz-line` | `#303833` | `#d2d8d0` | Separators and borders |
| `control` | `--bz-control` | `#6d7a72` | `#77827a` | Input borders, switches |
| `ink` | `--bz-ink` | `#edf1ec` | `#18201b` | Text |
| `muted` | `--bz-muted` | `#a3aea6` | `#56615a` | Secondary text |
| `accent` | `--bz-accent` | `#5cc48d` | `#1f7a4d` | Primary action, focus, current move |
| `on-accent` | `--bz-on-accent` | `#0d1a13` | `#ffffff` | Text on accent |
| `danger` | `--bz-danger` | `#f0907f` | `#a93226` | Errors |
| `eval-white` | `--bz-eval-white` | `#f1f3ee` | `#ffffff` | White's part of bar and graph |
| `eval-black` | `--bz-eval-black` | `#3a443e` | `#2c342f` | Black's part of bar and graph |

The colors and symbols of the review categories are defined in [CategoryIcon.tsx](../src/components/game-review/CategoryIcon.tsx).

## Typography

- **Font:** Archivo Variable, served with the site, with system fonts as fallback.
- **Base size:** `text-sm` (14 px). Inputs use 16 px on phones, so that iOS doesn't zoom in.
- **Headings:** `text-2xl` bold for pages without a board, `text-lg` for workspace titles and dialogs.
- **Numbers:** `tabular-nums` for scores, progress counts and tables.

## Spacing

Tailwind's spacing scale derives from one variable, `--spacing`. The **Compact** density sets it to `0.215rem` instead of Tailwind's `0.25rem`, only for devices with a fine pointer. Touch devices keep comfortable sizes.

## Components

| Component | Notes |
| --- | --- |
| `Button` | Variants `primary`, `secondary` (default), `danger`, `ghost`; optional icon |
| `IconButton` | Requires a label, used as accessible name and tooltip. 36 px, or 44 px on touch devices. |
| `Dialog` | Native modal `dialog`: focus, Escape and backdrop come from the browser |
| `SegmentedControl` | Native radio inputs |
| `Switch` | `role="switch"` |
| `RangeField` | Slider with its value |
| `TextField`, `SettingRow`, `CopyButton`, `EmptyState` | Forms, settings, copying and empty pages |
| `Section` | Collapsible part of a panel |

Icons come from Lucide. All shared components are in [src/components/common](../src/components/common) except `Section`, which is in `components/analysis`.

## Dark and light themes

Dark is the default; the app does not follow the operating system's setting. The choice sets `data-theme` on `<html>`. The inline script in `index.html` applies the light theme before the first paint, so there is no flash. The browser's `theme-color` follows as well.

## Responsive behavior

| Width | Layout |
| --- | --- |
| Under 48rem (768 px) | One column that scrolls, tab bar at the bottom, controls in one row |
| 48rem to 64rem, portrait | Board above, panel below with its sections side by side |
| 48rem to 64rem, landscape | Board and an 18rem panel |
| From 64rem | Board and a 23rem panel |
| From 80rem | Board and a 27rem panel |

From 768 px up, the page has the height of the window, and the panel scrolls by itself. A button hides the panel to enlarge the board.

The board size uses container queries and CSS `round()`, in steps of 8 px, so that every square has whole pixels. Browsers without `round()` get a fallback without rounding.

## Chessboard visual settings

| Setting | Options |
| --- | --- |
| Board theme | Sage (default), Teal, Ocean, Slate, Graphite, Plum, Rose, Walnut |
| Piece set | Classic (default), Merida, Celtic, Spatial, Terracotta |

A theme is a pair of variables, `--board-light` and `--board-dark`, chosen by `data-board`. A piece set is twelve variables, `--piece-wp` to `--piece-bk`, chosen by `data-pieces`.

To add a board theme: add the colors in `index.css`, the name to `BOARD_THEMES` in `stores/preferences.ts` and to `BOARD_THEME_NAMES` in `SettingsPage.tsx`. Piece sets work the same way with `pieces.css` and `PIECE_SETS`; also record the artwork's license.

## Motion

Animations stop when the setting is off or the device asks for reduced motion. Both rules are in `index.css`; the board's own animation is switched off in `Chessboard.tsx`.

## Accessibility considerations

- A "Skip to content" link, landmarks with names, and a page title for every route.
- Visible focus on every control, and keyboard control of the game (see [Chessboard system](07-chessboard-system.md#move-navigation)).
- The position status, copy results and errors are announced through live regions or `role="alert"`.
- Review categories always have a name and symbol, never only a color.
- The evaluation bar and graph have text alternatives.

**Known gap:** moves can't be entered with the keyboard or a screen reader on the board itself. Pasting PGN or FEN is the alternative. No formal accessibility audit has been done.
