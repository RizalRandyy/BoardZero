# Installation and setup

## Prerequisites

| Requirement | Details |
| --- | --- |
| Node.js | 22.12 or newer (`engines` in `package.json`) |
| npm | Comes with Node.js. The repository has a `package-lock.json`; use npm rather than another package manager. |
| Git | To clone the repository |
| Google Chrome | Only for browser tests; Playwright uses the installed Chrome |

No database, server or API key is needed.

## Set up the project

These commands work in Windows PowerShell and in other shells:

```powershell
git clone https://github.com/RizalRandyy/BoardZero.git
cd BoardZero
npm ci
npm run dev
```

`npm ci` installs exactly the locked versions. Use `npm install` when you change dependencies. The development server prints its address, normally `http://localhost:5173`.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server with hot reload |
| `npm run build` | Type check, then production build into `dist/` |
| `npm run preview` | Serves `dist/` locally, normally at `http://localhost:4173` |
| `npm run typecheck` | Type check only |
| `npm run lint` | oxlint; warnings count as errors |
| `npm test` | Unit tests |
| `npm run test:e2e` | Browser tests against `dist/`; run `npm run build` first |

## Environment configuration

**No environment variables are required.** Three optional ones configure analytics:

| Variable | Purpose |
| --- | --- |
| `VITE_POSTHOG_KEY` | Public PostHog project key, `phc_…` |
| `VITE_POSTHOG_HOST` | `https://eu.i.posthog.com` or `https://us.i.posthog.com` |
| `VITE_POSTHOG_LOCAL` | `true` also sends events from this computer. Only for a separate test project. |

To try analytics locally:

```powershell
Copy-Item .env.example .env.local
notepad .env.local
```

Git ignores `.env.local`. Vite writes every `VITE_` value into the published files, so never put a secret there. The build stops if `VITE_POSTHOG_KEY` doesn't start with `phc_`. See [Owner analytics](18-owner-analytics.md).

On Vercel, the build also reads `VERCEL_GIT_COMMIT_SHA`, which Vercel sets itself, for the source code link in Settings.

## Production build and local preview

```powershell
npm run build
npm run preview
```

The local preview behaves like the live site, except that it doesn't apply the headers in `vercel.json` and never sends analytics unless `VITE_POSTHOG_LOCAL` is set.

## Common setup errors

| Symptom | Cause and solution |
| --- | --- |
| `EBADENGINE` warning, or Vite refuses to start | Node.js is too old. Check `node --version` and install 22.12 or newer. |
| PowerShell: "running scripts is disabled on this system" | The execution policy blocks `npm.ps1`. Use `npm.cmd run dev`, or run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`. |
| Browser tests show old behavior | They test `dist/`. Run `npm run build` first. |
| Browser tests can't find Chrome | Install Google Chrome. `npx playwright install` is not needed. |
| "Port 4319 is already in use" | An earlier test server is still running. Stop it, then try again. |
| `VITE_POSTHOG_KEY must be the public project API key` | A wrong key is in `.env.local` or in the environment. Use the `phc_…` key or remove it. |

More in [Troubleshooting](22-troubleshooting.md).
