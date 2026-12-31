# Owner analytics

BoardZero can report anonymous usage statistics to [PostHog Cloud](https://posthog.com). The owner reads them in their own PostHog account. BoardZero itself has no admin page, login or backend.

Analytics is optional. Without the settings below, the site collects nothing and shows no consent notice.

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

### What counts as production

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

## Code

- `analytics.ts`: the only file that talks to PostHog. `track()` checks consent, never throws and never waits.
- `events.ts`: names, properties and features. Adding an event starts here.
- `usage.ts`: events that must be counted once per game or search.
- `consent.ts`, `config.ts`, `pages.ts`, `privacy.ts`: the decision, the environment, page names and the property list.

Browser tests use a second build whose PostHog host does not exist, and a mock in its place.
