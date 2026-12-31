# Deployment guide

BoardZero is a static site. `npm run build` writes everything to `dist/`, and any host that can serve files over HTTPS will do. This guide covers Vercel's free Hobby plan. Vercel's limits and terms were checked on January 1, 2027.

**Current deployment:** [board-zero-theta.vercel.app](https://board-zero-theta.vercel.app), version 1.0.0, deployed from the `main` branch.

## Configuration at a glance

| Item | Value | Set in |
| --- | --- | --- |
| Framework preset | Vite | `vercel.json` |
| Build command | `npm run build` | `vercel.json` |
| Output directory | `dist` | `vercel.json` |
| Install command | Vercel's default for npm | |
| Node.js | 22.12 or newer | `engines` in `package.json` |
| Environment variables | None required | |
| Serverless functions, API routes | None | |

## GitHub integration

The source is in the public repository [RizalRandyy/BoardZero](https://github.com/RizalRandyy/BoardZero). The Vercel GitHub App needs access to it and starts a deployment for every push.

## First deployment

1. Sign in at [vercel.com](https://vercel.com) with GitHub and choose the **Hobby** plan.
2. Select **Add New > Project** and import the BoardZero repository. If it isn't listed, give the Vercel GitHub App access to it.
3. Leave the settings as they are. `vercel.json` already sets the Vite preset, `npm run build` and `dist`.
4. No environment variables are needed. For owner analytics, add the two described in [Owner analytics](18-owner-analytics.md), for **Production** only.
5. Select **Deploy**. The site gets a free `https://….vercel.app` address.
6. Check the site as described below.

Every push to `main` then updates the site. Other branches and pull requests get their own preview address, normally open only to you.

Connect the project through GitHub, not by uploading files. Vercel then tells the build which commit it is, and **Settings > About** links to exactly that version. The GPL requires offering visitors the source of what they use, so keep the repository public. In a fork, change `repository` in `package.json`.

## Environment variables

| Variable | Needed | Notes |
| --- | --- | --- |
| `VITE_POSTHOG_KEY`, `VITE_POSTHOG_HOST` | Only for analytics | Production environment only. Redeploy after a change. |
| `VITE_POSTHOG_LOCAL` | Never on Vercel | Only for tests on a computer |
| `VERCEL_GIT_COMMIT_SHA` | Set by Vercel | Used for the source code link. "Automatically expose System Environment Variables" must stay on in the project settings. |

## What `vercel.json` does

| Setting | Why |
| --- | --- |
| `rewrites` | Addresses such as `/review` exist only in the app, so they must return `index.html`. Missing files in the asset folders are left out: they should give a 404, not a web page. |
| Long caching for `/assets` and `/engines` | Their names or folder change with every version, so browsers can keep them. This saves the engine download on later visits. Everything else is checked for updates on each visit. |
| `nosniff` | Browsers must not guess file types. |

### SPA routing

The rewrite applies only when no file exists at the address. Unknown addresses such as `/abc` return the app with status 200, and the app shows "Page not found".

### HTTPS

Vercel provides certificates and redirects HTTP to HTTPS. HTTPS is also required by the clipboard, persistent storage and analytics.

### Stockfish WASM and worker

- The files are copied from `public/engines/` unchanged. The worker script and the WebAssembly file must come from the site's own address.
- The engine is single-threaded, so the `Cross-Origin-Opener-Policy` and `Cross-Origin-Embedder-Policy` headers that multi-threaded WebAssembly needs aren't required.
- Vercel serves the file as `application/wasm`. The app would also work with another type.

## Check a deployment

The browser tests can run against the live site. They use your installed Google Chrome and leave out the analytics tests:

```bash
SITE_URL=https://your-site.vercel.app npm run test:e2e
```

In PowerShell:

```powershell
$env:SITE_URL = 'https://your-site.vercel.app'; npm run test:e2e; Remove-Item Env:SITE_URL
```

This adds `deployment.spec.ts`, which checks HTTPS, deep links, file types, caching, the published engine files and the source code link. Run it from the commit that is deployed. If the site has analytics switched on, the consent notice appears during these tests; they never accept it, so they send no events.

By hand: open the site, wait for an evaluation, play a move, reload `/review`, and save a game.

### Last verification

On January 1, 2027, all 106 tests passed against the live site in Google Chrome. The first evaluation appeared after about 1.2 s with 1.5 MB transferred, and after 0.4 s on a second visit.

## Update and roll back

Run the checks from the [README](../README.md) first, then push to `main`. If a deployment is broken, open it in Vercel and use **Instant Rollback**. Hobby can go back to the previous deployment only; for older versions, revert the commit and push.

Vercel applies the long caching to "file not found" answers too. A visitor whose open tab asked for a file that a newer deployment had removed may therefore be unable to open that page after a rollback. Reloading with Ctrl+Shift+R fixes it.

Saved analyses live in each visitor's browser and are not affected by either.

## Custom domain

1. In the Vercel project, open **Settings > Domains**, select **Add Existing** and enter the domain.
2. Add the DNS record that Vercel shows at your domain provider: an **A** record for `example.com`, a **CNAME** record for `www.example.com`.
3. Wait until Vercel reports the domain as valid. It creates the HTTPS certificate itself.

**Browser storage belongs to one address.** Visitors who move from the `vercel.app` address to the new domain won't see their saved analyses there. They need to download a backup in Settings on the old address and restore it on the new one, so choose the final address early and don't redirect the old one at once.

## Limits of the Hobby plan

| Limit | Included |
| --- | --- |
| Data transfer | 100 GB a month |
| CDN requests | 1,000,000 a month |
| Deployments | 100 a day |
| Domains | 50 per project |

Exceeding a limit normally pauses that feature until 30 days have passed. Hobby has no billing, so this costs nothing, but the site can go offline. Check the [current limits](https://vercel.com/docs/plans/hobby).

**Noncommercial use only.** Vercel's [terms](https://vercel.com/legal/terms) allow the Hobby plan for "personal or non-commercial use". Before adding ads, payments, sponsorship or anything else that earns money, review the terms and move to a paid plan or another host.

## Troubleshooting

| Problem | Check |
| --- | --- |
| Build fails | Run `npm ci` and `npm run build` locally. The log in Vercel names the failing step. |
| `/review` gives a 404 after a reload | `vercel.json` is missing from the deployed commit, or the root directory is wrong |
| The site asks for a Vercel login | You opened a preview or deployment address. Use the production address, or check **Settings > Deployment Protection**. |
| "Stockfish isn't running" | Open `/engines/stockfish-19.0.2/stockfish-19-lite-single.wasm` on the site. It must download a file of about 1.8 MB. |
| Source code link leads to the repository instead of a commit | System environment variables aren't exposed to the build |
| An old version is shown | Reload. If the deployment isn't listed as current in Vercel, look at its build log. |
| No consent notice after setting up analytics | See [Owner analytics](18-owner-analytics.md#troubleshooting) |
