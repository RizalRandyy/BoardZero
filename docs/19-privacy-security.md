# Privacy and security

This page describes how the software behaves. **It is not legal advice and doesn't claim compliance with any law.** Whether a privacy policy, an imprint or other measures are needed depends on the country and use, and should be reviewed by someone qualified.

## Principles

1. Games belong to the visitor and stay on their device.
2. No account, so there is no personal data to protect on a server.
3. Statistics only after consent, and with as little data as possible.
4. The site works fully without consent.

## Data collected

| Data | Who receives it | When |
| --- | --- | --- |
| Technical data of each request: IP address, address of the file, browser | The host (Vercel) | Always, as with every website |
| Usage statistics | PostHog | Only if the owner has set up analytics **and** the visitor accepts |

The usage statistics are listed in [Owner analytics](18-owner-analytics.md#collected-and-excluded).

## Data not collected

Games, positions, moves, engine results, names, comments, searches, clipboard contents, email addresses and passwords. The app has no form that sends data to a server.

## Local storage

| Data | Place | Removed by |
| --- | --- | --- |
| Saved analyses | IndexedDB `boardzero` | Settings > Data, or clearing the site's data |
| Settings | `localStorage` | Reset option in Settings > Data, or clearing the site's data |
| Analytics decision | `localStorage` | Clearing the site's data; it can be changed in Settings |
| Random visitor and session ID | `localStorage`, `sessionStorage` | Withdrawing consent |
| Current game of the tab | `sessionStorage` | Closing the tab |

The app sets no cookies. Stored data isn't encrypted: anyone who can use the browser profile can read it. The same is true for [backup files](17-backup-restore.md).

## Analytics consent

- Two equal buttons, **Accept** and **Reject**. Nothing is preselected, and nothing is loaded before a decision.
- The decision can be changed at any time under **Settings > Privacy**.
- Withdrawing it deletes the IDs in the browser. Data already sent stays in PostHog.

## External services

| Service | Role | Information |
| --- | --- | --- |
| Vercel | Hosting | [Privacy notice](https://vercel.com/legal/privacy-policy) |
| PostHog Cloud (optional) | Statistics, in the EU or US region chosen by the owner | [Privacy policy](https://posthog.com/privacy) |
| GitHub | Source code; contacted only when a visitor opens a link | [Privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement) |

Fonts, engine and artwork are served from the site itself. There are no content delivery networks, advertising or social media scripts.

## Keys and environment variables

| Key | Secret? | Where it belongs |
| --- | --- | --- |
| PostHog **project** key, `phc_…` | **No.** It is meant for browsers and visible to every visitor. It can only send events. | `VITE_POSTHOG_KEY` in Vercel or `.env.local` |
| PostHog **personal** key, `phx_…` | **Yes.** It can read and change data. | Nowhere in this project |

- Every variable that starts with `VITE_` becomes part of the published files.
- `vite.config.ts` stops the build if the key doesn't start with `phc_`, and `config.ts` ignores such a key at runtime.
- `.gitignore` excludes all `.env*` files except `.env.example`, which has no values.
- Because the project key is public, someone could send false events with it. Treat the statistics accordingly.

If a personal key was ever committed or deployed, revoke it in PostHog. Deleting the file isn't enough.

## Security properties

| Topic | Measure |
| --- | --- |
| Imported text | PGN, FEN and backups are parsed as data and shown through React, which escapes text. The code uses no `innerHTML` for them. |
| File size | PGN up to 100 MB, backups up to 200 MB |
| Damaged data | Records, settings and engine results are validated when read |
| Transport | HTTPS with HSTS, provided by Vercel |
| Headers | `X-Content-Type-Options: nosniff` |
| Dependencies | `npm audit` reported no known vulnerabilities on January 1, 2027 |

### Not in place

- No `Content-Security-Policy` and no protection against being embedded in other sites.
- No independent security audit.

## Privacy limitations

- The host sees IP addresses, and the app can't prevent that.
- "Anonymous" means without name or account. A random ID can still count as personal data.
- PostHog receives the IP address. Whether it is stored depends on a project setting that the owner must check.
- Browser extensions can read any page, including this one.
- Another person who uses the same browser profile sees the saved analyses.
