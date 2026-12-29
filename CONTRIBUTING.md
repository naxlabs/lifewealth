# Contributing to LifeWealth

Thank you for helping. Bug reports, ideas, documentation and code are all welcome. By taking part you
agree to the [Code of Conduct](CODE_OF_CONDUCT.md).

## Before you start

- **Found a bug?** Open an issue with the steps to reproduce it. Never attach your own backup file or a
  screenshot of your diary: use made-up data.
- **Found a security problem?** Follow [SECURITY.md](SECURITY.md) instead of opening an issue.
- **Small fix?** Send a pull request straight away.
- **New feature or large change?** Open an issue first, so we can agree on the approach before you
  spend time on it. The [roadmap](ROADMAP.md) shows where the app is going.

## Set up

You need Node.js 20.9 or newer (22 is recommended, see `.nvmrc`).

```bash
git clone https://github.com/naxlabs/lifewealth.git
cd lifewealth
npm ci
npm run dev        # http://localhost:3000
```

The service worker does not run in development. To test offline mode, installing and updates:

```bash
npm run build
npm start          # serves out/ on http://localhost:3000
```

## Check your work

```bash
npm run check                               # types, lint, unit tests and license check
npm run build
npx playwright install chromium webkit      # first time only
npm run test:e2e                            # needs the build above
```

To use an installed Chrome instead of downloading browsers, set `PW_CHROMIUM_PATH` to its executable.

CI runs the same checks on every pull request.

**On Windows,** a production build logs 404 errors for files named `__next.….txt`: Next.js gives these
prefetch files a different name there. The app still works. Publish builds made on Linux or by CI.

## Rules the code keeps

Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) before a larger change. In short:

1. **Nothing the user enters leaves the device** unless they export or share it themselves. No
   analytics, no trackers, no remote fonts or scripts.
2. **Static files only.** No server code: the export build fails if some slips in.
3. **Derived values are never stored.** Compute scores, streaks and averages.
4. **Old data keeps working.** People have no other copy of their diary. A change to the stored
   documents or the backup format must still read everything written before it, with a test.
5. **Phones first, and accessible.** Large touch targets, keyboard support and labels for screen readers.

Names, addresses and logos belong in `src/config/site.ts`, not in components.

## Pull requests

- Branch from `main` and keep one topic per pull request.
- Add or update tests. Rules in `src/domain` and storage in `src/db` need unit tests; user flows go in
  `tests/e2e`.
- Say what changed and why. Add a screenshot (with made-up data) for visual changes.
- Add a line to [CHANGELOG.md](CHANGELOG.md) if users will notice the change.
- New dependencies add to what every visitor downloads. Explain why one is needed, and check that its
  license passes `npm run licenses`.

## License of your contribution

LifeWealth is licensed under the [Apache License 2.0](LICENSE). As section 5 of that license says, what
you contribute is under the same license. There is no separate agreement to sign. Only submit work that
you have the right to submit.
