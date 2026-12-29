# Architecture

LifeWealth is a static, offline-first web app. There is no server: the browser downloads files once, and
everything after that happens on the device.

```text
 UI (src/app, src/components)
   │  live hooks (src/db/hooks.ts)
   ▼
 Repositories (src/db)  ──►  PouchDB ──► IndexedDB on the device
   │
   ▼
 Rules (src/domain): scoring, levels, streaks, merging. Pure functions, no I/O.
```

## Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js (App Router) with `output: "export"`: static files only |
| UI | React, Tailwind CSS |
| Local database | PouchDB on IndexedDB, one document per day (`entry:YYYY-MM-DD`) |
| Validation | Zod, for stored documents and imported backups |
| Offline | A Serwist service worker that precaches the exported files |
| PDF | jsPDF, loaded on demand, with charts drawn from its primitives |
| Tests | Vitest for rules and storage, Playwright for user flows on phone and desktop |
| Hosting | Any static host. The official site uses Cloudflare Workers static assets |

## Folders

```text
src/
  app/          routes: / (Today), /heatmap, /life, /diary, /insights, /settings, /privacy
  components/   screens' building blocks: WealthChart, ScoreSheet, LifeGrid, ShareSheet, ...
  config/       site.ts: name, address, maker and source link of this deployment
  domain/       pure rules, unit tested
  db/           PouchDB client, repositories, live hooks, backup, unit tested
  lib/          colours, device helpers, install prompt, share image, PDF reports
  sw.ts         service worker source
scripts/
  build-sw.mjs             bundles sw.ts and adds the list of files in out/
  third-party-notices.mjs  checks dependency licenses and writes out/third-party-notices.txt
  images.mjs               retakes the screenshots and redraws the share image
tests/e2e/                 Playwright tests
public/_headers            cache and security headers (Cloudflare format)
```

## Decisions

- **Static only.** No Server Actions, route handlers or request-time rendering, so the whole app can be
  precached and hosted anywhere.
- **The database exists only in the browser.** PouchDB is imported dynamically (`src/db/pouch.ts`),
  because pages are rendered once at build time, without a browser.
- **Derived values are never stored.** The day score, fulfilled status, streaks and averages are
  computed, so changing the Avg line recolours the whole history.
- **Ready for sync.** Each score carries the time it changed. Conflicts merge per area and the newest
  value wins (`src/domain/merge.ts`).
- **Embeds are opt-in.** Social posts load only after a tap, unless the user turns on automatic loading.
  Their addresses are built from parsed post IDs, never from pasted HTML. To add a platform, update
  `src/domain/embeds.ts` and `frame-src` in `public/_headers`; a unit test keeps the two equal.
- **Updates never surprise the user.** A new version waits until the user accepts it.

## Names that must not change

These appear in people's stored data and backup files, so they stay the same even in a renamed copy: the
document ids (`entry:…`), and `"app": "lifewealth-app"` with `"format": 1` in backups.
