# LifeWealth

**Live:** https://lifewealth.naxlabs.org · by [NAXLabs](https://naxlabs.org)

An offline-first PWA for scoring the five kinds of wealth every day (Financial, Social, Time, Health, Spiritual fulfillment) from 0 to 100, and seeing at a glance whether you lived a balanced, fulfilled day.

- **Home: Wealth (Name · Today)** — five bars on a fixed 0–100 scale against a dashed **Avg** threshold line. Drag a bar up or down (or focus it and use the arrow keys) to adjust it directly; tap it or **Score your day** for the scoring sheet and notes. Your life calendar is shown below.
- **Life** — a 90-year (or your own) life in weeks, months or years, set up from your date of birth. Lived boxes fill in, the current one is red, and tracked weeks take the colour of your day scores. Tap any box to open that week, month or year: its rating, the five areas, notes, the diary of its days and embedded links. Tap **Rate/Edit** to change the five areas, add a note and social links; the box recolours from your rating (or from your tracked days when you haven't rated it). Future boxes open read-only. Week, month and year reflections also show in the Life Diary and are included in backups.
- **Life Diary** — every note (per area and for the whole day) becomes a diary, newest first, grouped by month, with accent-insensitive search, area filters and links back to each day. The Life calendar links to the notes of any week, month or year.
- **Social links** — attach links to a day (Instagram, YouTube, X, TikTok, Facebook, LinkedIn, Threads, Spotify, Vimeo, SoundCloud, Pinterest or any site); links inside notes are clickable. In the Life Diary (browse by day, week, month or year) posts embed **only after you tap Show post** (or turn on auto-loading in Settings), because loading an embed contacts that platform. Embeds are built from parsed post IDs only, and the CSP `frame-src` allows just those platforms.
- **Share your day** — a share image drawn on the device (post 1080×1080 or story 1080×1920, dark or light), the daily PDF, or text. On phones it opens the native share sheet; elsewhere download or copy, plus links to post text to X, Facebook, LinkedIn, WhatsApp, Telegram and Threads. Notes and links are never included.
- **PDF export** — daily, weekly and monthly reports, and Life in Weeks/Months/Years, created on the device (works offline). On phones they open the share sheet.
- **Installable PWA** — a custom install prompt after you have used the app a few days (iOS gets Add to Home Screen steps), plus **Settings → Install app**. New versions show an **Update available** modal; nothing reloads without your OK.
- **Heatmap** — a GitHub-style year grid, filtered by All, Fulfilled or one area, with streaks.
- **Insights** — week, month and year averages, balance index and change against the previous period.
- **Settings** — name, Avg threshold, week start, theme, JSON/CSV export and import.

A day is **fulfilled** when every area is scored and none is below the threshold (default 50). Balance beats total.

## Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router) with `output: 'export'` — static files only |
| UI | React 19, Tailwind CSS 4, mobile-first |
| Local database | PouchDB (IndexedDB), one document per day (`entry:YYYY-MM-DD`) |
| Validation | Zod |
| Offline | Serwist service worker that precaches every exported file |
| Tests | Vitest (domain + repositories with an in-memory PouchDB), Playwright (phone + desktop, offline) |
| PDF | jsPDF, loaded on demand; vector charts drawn with its primitives |
| Hosting | Cloudflare Workers static assets — https://lifewealth.naxlabs.org |

## Getting started

Requires Node.js 20.9 or newer (22 recommended, see `.nvmrc`).

```bash
npm install
npm run dev          # http://localhost:3000 (no service worker in dev)
```

Useful scripts:

```bash
npm run check        # typecheck + lint + unit tests
npm run build        # static export to out/ + service worker
npm start            # serve out/ on http://localhost:3000 (test offline mode here)
npm run test:e2e     # Playwright; first time: npx playwright install chromium webkit
npm run preview:cf   # build and run on Cloudflare's local runtime (wrangler dev)
npm run deploy       # build and deploy to Cloudflare Workers
```

## Project layout

```text
src/
  app/          routes: / (Home), /heatmap, /life, /diary, /insights, /settings, /privacy, manifest, robots, sitemap
  components/   WealthChart, ScoreSheet, BottomSheet, HeatmapGrid, Nav, ...
  domain/       pure rules: levels, scoring, aggregates, streaks, merge (unit tested)
  db/           PouchDB client, repositories, live hooks, backup (unit tested)
  lib/          colours, device helpers, install prompt, PDF reports (lib/pdf), useToday
  sw.ts         service worker source
scripts/build-sw.mjs   bundles sw.ts and injects the precache manifest of out/
tests/e2e/             Playwright specs
public/_headers        cache + security headers for Cloudflare
public/brand/          NAXLabs logo (light and dark lettering)
public/screenshots/    screenshots for the install dialog (not precached)
wrangler.jsonc         Cloudflare Workers static assets config
```

## Rules the code keeps

- **Static only.** No Server Actions, route handlers or request-time rendering; the export build fails if one slips in.
- **Client-only database.** PouchDB is imported dynamically in the browser (`src/db/pouch.ts`).
- **Derived values are never stored.** Day score, fulfilled flag, streaks and averages are computed, so changing the threshold re-colours history.
- **Sync-ready data.** Each score carries the time it changed; conflicts merge per area, newest wins (`src/domain/merge.ts`).
- **Updates never surprise the user.** A new version waits until the user taps **Reload**.

## Deploying to Cloudflare

1. `npx wrangler login`, then `npm run deploy`. The first deploy creates the `lifewealth-app` Worker.
2. Add a custom domain in the Cloudflare dashboard (Workers → lifewealth-app → Settings → Domains).
3. For CI, add repository secrets `CLOUDFLARE_API_TOKEN` (Workers edit permission) and `CLOUDFLARE_ACCOUNT_ID`. Pull requests get a preview version; pushes to `main` deploy.

## Roadmap

See the PRD. Next up: reminders, custom dimensions, Bahasa Indonesia, then optional multi-device sync (CouchDB, one database per user) in Phase 3.
