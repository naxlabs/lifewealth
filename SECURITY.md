# Security

## Reporting a vulnerability

Please **do not open a public issue**. Report it privately in one of these ways:

- On GitHub: **Security → Report a vulnerability** in this repository.
- By email: hi@naxlabs.org, with "LifeWealth security" in the subject.

Tell us what you found, how to reproduce it, and what someone could do with it. Please leave out real
personal data, such as your own diary or backup file. We will confirm that we received your report,
keep you informed, and credit you in the release notes if you wish.

## Supported versions

Only the latest release, which is the version running at https://lifewealth.naxlabs.org, gets security
fixes.

## What matters most here

LifeWealth has no server and no accounts. Scores, notes and the date of birth stay in the browser's
IndexedDB. The most useful reports are about:

- anything that sends a user's data off their device without them choosing to;
- script injection through notes, links, embedded posts or an imported backup file;
- a way around the Content Security Policy in [`public/_headers`](public/_headers);
- the service worker serving wrong or outdated files.

Someone who already controls the unlocked device or the browser can read the data in it. That is a
known limit, not a vulnerability.
