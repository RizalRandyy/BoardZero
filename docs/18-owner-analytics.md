# Owner analytics

BoardZero can report anonymous usage statistics to [PostHog Cloud](https://posthog.com). The owner reads them in their own PostHog account. BoardZero itself has no admin page, login or backend.

Analytics is optional. Without the settings below, the site collects nothing and shows no consent notice.

**Status:** implemented and tested with a stand-in for PostHog. It has not been tested with a real PostHog project, and as of version 1.0.0 it is not switched on for the public site.

## Architecture

```mermaid
flowchart LR
  UI["Pages and components"] --> Track["track()"]
  Usage["usage.ts:<br/>once per game or search"] --> Track
  Track --> Gate{"Configured and<br/>consent given?"}
  Gate -->|no| Nothing["Nothing happens"]
  Gate -->|yes| SDK["PostHog SDK,<br/>loaded on demand"]
  SDK --> Filter["minimize():<br/>list of allowed properties"]
  Filter --> PH["PostHog Cloud"]
```

| File in `src/analytics/` | Responsibility |
| --- | --- |
| `analytics.ts` | The only file that talks to PostHog. `track()` checks consent, never throws and never waits. |
| `events.ts` | Names, properties and features of all events, with types |
| `usage.ts` | Events that must be counted once per game or search |
| `consent.ts` | The visitor's decision |
| `config.ts` | Decides from the environment whether analytics may run at all |
| `pages.ts` | Names of the known pages |
| `privacy.ts` | Removes everything that isn't on its list |

The SDK is `posthog-js` in its slim build without external code (`posthog-js/dist/module.slim.no-external`). It is a separate file of about 59 kB (gzip), loaded only after consent and when the browser is idle. Automatic capture, session recording, heatmaps, surveys, feature flags and error tracking are off.

## Set up PostHog

1. Create an account at [eu.posthog.com](https://eu.posthog.com/signup) (data stored in the EU) or [us.posthog.com](https://us.posthog.com/signup). The region can't be changed later.
2. Open **Settings > Project** ([EU](https://eu.posthog.com/settings/project), [US](https://us.posthog.com/settings/project)) and copy the **project API key**, also called project token. It starts with `phc_`. It is public by design. Never use a personal API key (`phx_…`): the build refuses it.
3. In the same settings, under **IP data capture configuration**, turn on **Discard client IP data**. Organizations in the EU region have this on by default; check it anyway. The SDK can't do this for you. Country and region still work, because PostHog looks them up before it discards the address.
4. Leave Session Replay, autocapture, heatmaps, surveys and error tracking off. BoardZero does not include their code, so turning them on in PostHog has no effect.

The free plan currently includes 1 million analytics events a month and one project. Check the [current prices](https://posthog.com/pricing). `move_played` will be the most frequent event.

## Set up the site

| Variable | Value |
| --- | --- |
| `VITE_POSTHOG_KEY` | The project API key, `phc_…` |
| `VITE_POSTHOG_HOST` | `https://eu.i.posthog.com` or `https://us.i.posthog.com`, the region of the project |

In Vercel: open the project, then **Settings > Environment Variables**. Add both for the **Production** environment only, so preview deployments send nothing. Then redeploy, because Vite writes the values into the files while building.

### Development and production separation

Events are only sent by a production build that is served over HTTPS. The development server, `npm run preview` and the automated tests therefore never reach the real project, even with the variables set.

To try analytics on your computer, use a **separate** PostHog project. Copy `.env.example` to `.env.local`, fill in that project's values and set `VITE_POSTHOG_LOCAL=true`. Never set this variable in Vercel.

## Consent and privacy

- Before a decision, a notice above the page offers **Accept analytics** and **Reject analytics**. Until the visitor accepts, the PostHog code is not even downloaded.
- The decision is kept in `localStorage` (`boardzero.analytics-consent`) and applies to all open tabs. It can be changed in **Settings > Privacy**. It is not part of backup files.
- Withdrawing consent stops events at once and deletes the random ID from the browser. Accepting again creates a new ID. Events sent earlier stay in PostHog; they have no name attached, so they can't be found for one person.
- Visitors are told apart by a random ID in `localStorage`. There are no cookies, no fingerprinting and no person profiles.
- `src/analytics/privacy.ts` removes every property that is not on its list, so a future SDK version can't start sending more. Addresses are reduced to the site and a known page, and referrers to their domain.
- Never sent: PGN, FEN, moves, positions, names, comments, searches, clipboard contents, screen size, time zone.

Limits to know about:

- Only visitors who accept are counted, so real traffic is higher than the reports show.
- Many ad blockers block PostHog. Those visits are missing even with consent.
- The same person counts as a new visitor in another browser, on another device, or after clearing site data.
- Campaign tags (`utm_…`) are only seen if consent is given before leaving the first page.
- PostHog receives the IP address with each request, as any server does. The project setting above decides whether it is stored.
- Whether this notice and setup satisfy the law in your visitors' countries is a legal question that this document does not answer. A public site may also need a privacy policy.

### Opting out

| Action | Effect |
| --- | --- |
| **Reject analytics** in the notice | Nothing is loaded or sent, now or on later visits |
| Switch off **Settings > Privacy > Usage analytics** | Sending stops at once, the random ID and other PostHog data are deleted from the browser |
| Clear the site's data | The decision is forgotten too, so the notice appears again. Saved analyses are lost as well. |

### Anonymous visitors, not identified people

| | Anonymous tracking (used here) | Identifying visitors (not used) |
| --- | --- | --- |
| ID | Random, created in the browser | Account, email address or name |
| Same person on two devices | Two visitors | One person |
| Person profiles in PostHog | None (`person_profiles: 'never'`) | Yes |
| Statistics about one named person | Not possible | Possible |

A random ID is still an identifier for a browser, and data protection laws may treat it as personal data. That is why consent is asked first.

### Collected and excluded

| Collected after consent | Never collected |
| --- | --- |
| Pages opened, features used | PGN, FEN, moves, positions, engine lines |
| Search depth and duration | Names, comments, searches, file names |
| Ranges such as "21-40 moves" | Exact counts that could help to recognize a game |
| Browser, operating system, type of device | Clicks, key presses, screen contents, screen size, time zone |
| Referring site, campaign tags | Full referring address |
| Random visitor and session ID | Name, email address, account |
| Country and region, derived by PostHog from the IP address | The IP address itself, **if** the PostHog setting above is on |

## Events

Defined and typed in `src/analytics/events.ts`. Every event also has `page_name` and `feature_name`. PostHog adds the browser, operating system, device type, referrer, session and approximate location.

| Event | When | Properties |
| --- | --- | --- |
| `$pageview` | A page is shown. This is `page_viewed` in the code; it uses PostHog's own name because its web analytics is built on it. | |
| `page_navigation` | Moving from one page to another | `previous_page` |
| `website_session_started` | Once per PostHog session, also across tabs and reloads | `visitor_type`: `new` or `returning` |
| `analysis_opened`, `game_review_opened`, `opening_explorer_opened`, `settings_opened` | The page is opened | |
| `analysis_started` | The first move on the board, or an imported PGN or FEN, once per game | `source` |
| `move_played` | A move is played on the board or picked in the explorer. Stepping through a game doesn't count. | |
| `board_flipped` | | `method` |
| `engine_analysis_started` | See below | `trigger` |
| `engine_analysis_completed`, `engine_analysis_cancelled` | | `trigger`, `engine_depth`, `analysis_duration` (seconds) |
| `engine_analysis_failed` | Stockfish could not start or crashed | `trigger` |
| `game_review_started` | | `review_speed`, `move_count_bucket` |
| `game_review_completed` | | the same, `review_duration` (seconds) |
| `opening_searched` | Typing pauses or a result is chosen, once per search | `has_results` |
| `pgn_imported` | | `import_status`, `destination`, `game_count_bucket` |
| `pgn_import_failed` | | `import_status`, `destination` |
| `pgn_exported` | Download, copy, reviewed game or saved games | `export_type`, `export_status`, `game_count_bucket` |
| `analysis_saved` | Saved for the first time or as a copy. Automatic saves don't count. | `move_count_bucket` |
| `analysis_opened_from_history` | | |
| `analysis_deleted` | | `scope`: `one` or `all` |
| `theme_changed` | | `theme_name` |
| `board_settings_changed` | | `setting_name`, `setting_value` |

### Property values

| Property | Values |
| --- | --- |
| `page_name`, `previous_page` | `analysis`, `game_review`, `my_analyses`, `opening_explorer`, `settings`, `not_found` |
| `feature_name` | `website`, `analysis`, `stockfish`, `game_review`, `opening_explorer`, `pgn`, `history`, `settings` |
| `source` | `move`, `pgn`, `fen` |
| `method` | `button`, `keyboard` |
| `trigger` | `manual`, `line`, `automatic`; `engine_analysis_failed` also `review` |
| `review_speed` | `fast`, `standard`, `deep` |
| `destination` | `board`, `library` |
| `import_status` | `complete`, `partial`; `failed` for `pgn_import_failed` |
| `export_type`, `export_status` | `download`, `copy`, `review`, `library`; always `complete` |
| `move_count_bucket` | `0`, `1-10`, `11-20`, `21-40`, `41-60`, `61-100`, `101+` |
| `game_count_bucket` | `1`, `2-10`, `11-100`, `101-1000`, `1001+` |
| `setting_name` | `boardTheme`, `pieceSet`, `orientation`, `coordinates`, `legalMoves`, `lastMove` |

`board_settings_changed` covers the Board group in Settings only. Changes to engine, density, animation and sound settings are not counted.

`trigger` is `manual` (the analyze button), `line` (analyze missing moves) or `automatic`. Automatic analysis follows every step through a game, so only its first search per game is counted. If the visitor moves on, the measurement continues with the next position; if they leave before any search ends, there is a start without an end.

## Read the statistics

Sign in at [eu.posthog.com](https://eu.posthog.com) or [us.posthog.com](https://us.posthog.com).

**Web analytics** in the sidebar needs no setup. It shows visitors, page views and sessions with their trends, top pages, referrers, channels, devices, browsers, operating systems and a world map. Bounce rate and session duration are rough, because clicks and page exits are not captured.

### Create the BoardZero dashboard

These steps have to be done by hand in your account. Events appear in the lists only after the site has sent the first ones.

1. **Dashboards > New dashboard > Blank dashboard**, name it `BoardZero`.
2. For each row below: add an insight, keep the type **Trends**, choose the values and select **Save & add to dashboard**.

| Insight | Event | Measured as | Breakdown |
| --- | --- | --- | --- |
| Visitors per day | `$pageview` | Unique users | none; group by day |
| Weekly and monthly active visitors | `$pageview`, twice | Weekly active users, Monthly active users | none |
| Sessions | `website_session_started` | Total count | none |
| New and returning visitors | `website_session_started` | Unique users | `visitor_type` |
| Most visited pages | `$pageview` | Total count | `page_name` |
| Most popular features | `analysis_started`, `engine_analysis_started`, `game_review_started`, `opening_searched`, `pgn_imported`, `analysis_saved` | Unique users | none; show as bar chart, total value |
| Stockfish use | `engine_analysis_started`, `…_completed`, `…_cancelled`, `…_failed` | Total count | `trigger` |
| Stockfish duration | `engine_analysis_completed` | Property value, median of `analysis_duration` | `trigger` |
| Game Review | `game_review_opened`, `game_review_started`, `game_review_completed` | Total count | none |
| Opening Explorer | `opening_explorer_opened`, `opening_searched` | Total count | none |
| PGN import and export | `pgn_imported`, `pgn_import_failed`, `pgn_exported` | Total count | none |
| Devices | `$pageview` | Unique users | `$device_type` |
| Browsers | `$pageview` | Unique users | `$browser` |
| Sources | `$pageview` | Unique users | `$referring_domain` |
| Countries | `$pageview` | Unique users | `$geoip_country_name` |

Don't use the **Lifecycle** insight for new and returning visitors: PostHog leaves anonymous events out of it.

## Troubleshooting

| Problem | Check |
| --- | --- |
| No consent notice on the site | Both variables must be set for Production, and the site redeployed afterwards. The key must start with `phc_` and the host with `https://`. A decision made earlier in this browser also hides it. |
| Notice accepted, but no events | Look for blocked requests in the browser's developer tools. Ad blockers often block PostHog. Then compare the region of the host with that of the project. |
| "Not set up on this site" in Settings > Privacy | The build has no valid configuration, or the page isn't served over HTTPS |
| No events from `npm run dev` or `npm run preview` | Intended. Use a separate project with `VITE_POSTHOG_LOCAL=true`. |
| Build stops with a message about `VITE_POSTHOG_KEY` | The value isn't a public project key |
| Fewer visitors than expected | Only visitors who accept are counted |

## Adding an event

1. Add its name and properties to `AnalyticsEvents` and its feature to `FEATURES` in `events.ts`. Use only numbers or words from a fixed list.
2. Call `track()`, or a function in `usage.ts` if it must be counted once.
3. Add it to the table above and to the browser tests in `tests/e2e/analytics.spec.ts`.
