# LifeWealth

[![CI](https://github.com/naxlabs/lifewealth/actions/workflows/ci.yml/badge.svg)](https://github.com/naxlabs/lifewealth/actions/workflows/ci.yml)
[![License: Apache 2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)

Score your five kinds of wealth every day (financial, social, time, health and spiritual fulfillment) and
see at a glance whether you lived a balanced day.

LifeWealth is a free web app that works offline. It has no login and no server: your scores and notes stay
on your device.

**[Open LifeWealth](https://lifewealth.naxlabs.org)** · [Privacy](https://lifewealth.naxlabs.org/privacy/) · [Roadmap](ROADMAP.md) · [Contributing](CONTRIBUTING.md)

![Today in LifeWealth: five bars, one for each kind of wealth, against the dashed Avg line](public/screenshots/home-wide.png)

## What it does

- **Today:** give each area a score from 0 to 100. A day is *fulfilled* when all five reach your Avg line
  (50 by default). Balance beats the total.
- **Heatmap and insights:** a year of days in colour, streaks, and averages by week, month and year.
- **Life:** your whole life as a grid of weeks, months or years. Rate a period and write down what it
  meant.
- **Life Diary:** every note in one searchable place, with links to your social posts. Posts load only when
  you tap them.
- **Share and export:** an image, a PDF report or text for one day, and all your data as JSON or CSV.
- **Installable:** add it to your home screen and it opens full screen, with or without internet.

LifeWealth is a tool for reflection. It is not medical, mental health or financial advice.

## Your data

Everything you enter is stored in your browser. It leaves your device only when you export or share it.
There are no analytics or trackers. The flip side: if you clear your browser's site data, your diary is
gone, so export a backup now and then from **Settings → Your data**.

## Run it yourself

You need Node.js 20.9 or newer (22 is recommended).

```bash
git clone https://github.com/naxlabs/lifewealth.git
cd lifewealth
npm ci
npm run dev        # http://localhost:3000
```

| Command | What it does |
| --- | --- |
| `npm run check` | Types, lint, unit tests and license check |
| `npm run build` | Static site in `out/`, with the service worker |
| `npm start` | Serves `out/` on http://localhost:3000, to test offline mode |
| `npm run test:e2e` | Browser tests (first run `npx playwright install chromium webkit`) |

## Host your own copy

`npm run build` writes plain files to `out/`, which any static host can serve over HTTPS.

1. Put your name, address and maker in [`src/config/site.ts`](src/config/site.ts), and replace the icons and
   share image. The LifeWealth and NAXLabs names and logos are not part of the open-source license: see
   [TRADEMARKS.md](TRADEMARKS.md).
2. Read the [Privacy page](src/app/privacy/page.tsx) and make sure it is true for your copy.
3. Send the headers in [`public/_headers`](public/_headers). Cloudflare and Netlify read that file; other
   hosts need the same headers in their own format. `sw.js` must not be cached, or updates will not
   reach your visitors.

**On Cloudflare:** change `name` in [`wrangler.jsonc`](wrangler.jsonc), then run `npx wrangler login` and
`npm run deploy`. To deploy from GitHub Actions, add the secrets `CLOUDFLARE_API_TOKEN` and
`CLOUDFLARE_ACCOUNT_ID` to the environments `production` and `preview`, and set the repository variable
`CLOUDFLARE_DEPLOY` to `true`.

## Contributing

Bug reports, ideas and pull requests are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md), and see
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how the app is built. Please report security problems
privately, as described in [SECURITY.md](SECURITY.md).

## License

The code is licensed under the [Apache License 2.0](LICENSE). Copyright 2026 NAXLabs and the LifeWealth
contributors. The names and logos are covered by [TRADEMARKS.md](TRADEMARKS.md).

The life calendar follows Tim Urban's
[Your Life in Weeks](https://waitbutwhy.com/2014/05/life-weeks.html).
