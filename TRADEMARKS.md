# Names and logos

The code of LifeWealth is open source under the [Apache License 2.0](LICENSE). The names **LifeWealth**
and **NAXLabs** and their logos are not: section 6 of that license grants no trademark rights, and these
files are not covered by it:

- `public/brand/` (NAXLabs logo)
- `public/icons/` (LifeWealth icon)
- `public/og.png` (share image)

## You may

- Run LifeWealth as it is, for yourself or for development, with its name and logos in place.
- Say truthfully that your project is "based on LifeWealth" or "a fork of LifeWealth", and link here.
- Use the names and logos in articles, talks and reviews about LifeWealth.

## Please do not

- Publish a changed version, or a separate public copy, under the LifeWealth name or icon.
- Use the NAXLabs name or logo in a way that suggests NAXLabs made or approves your version.

## Publishing your own version

1. Edit [`src/config/site.ts`](src/config/site.ts): the name, address, source link and maker. Set
   `maker` to `null` to show no logo.
2. Replace the images in `public/icons/`, `public/og.png` and `public/screenshots/`.
3. Delete `public/brand/`, or put your own logo there.

Not sure whether something is fine? Ask at hi@naxlabs.org.
