import { expect, test, type Page } from "@playwright/test";
import { site } from "../../src/config/site";

async function finishOnboarding(page: Page, name = "Alex") {
  await expect(page.getByRole("dialog", { name: "Five kinds of wealth" })).toBeVisible();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: "Next", exact: true }).click();
  await expect(sheet.getByRole("heading", { name: "What you can do" })).toBeVisible();
  await expect(sheet.getByText("Life Diary", { exact: true })).toBeVisible();
  await sheet.getByRole("button", { name: "Next", exact: true }).click();
  await sheet.getByRole("button", { name: "Next", exact: true }).click();
  await sheet.getByLabel("Your name").fill(name);
  await sheet.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Wealth (${name} · Today)`);
}

async function scoreDay(page: Page, scores: Record<string, number>) {
  await page.getByRole("button", { name: "Score your day" }).click();
  const sheet = page.getByRole("dialog");
  for (const [area, value] of Object.entries(scores)) {
    await sheet.getByRole("slider", { name: area, exact: true }).fill(String(value));
  }
  await sheet.getByRole("button", { name: "Done" }).click();
}

test("first run shows the Wealth today chart and onboarding", async ({ page }) => {
  await page.goto("/");
  // The privacy promise is the first thing a new visitor sees.
  const privacy = page.getByRole("dialog").getByRole("region", { name: "Your privacy" });
  for (const point of ["No login", "Local data", "Privacy first", "No server"]) {
    await expect(privacy.getByText(point, { exact: true })).toBeVisible();
  }
  await expect(privacy.getByText("Everything runs on your phone.")).toBeVisible();
  await finishOnboarding(page);
  await expect(page.getByText("Not scored yet · tap Score your day")).toBeVisible();
  await expect(page.getByRole("group", { name: /^Wealth on/ })).toBeVisible();
});

test("scoring updates the chart and the fulfilled status", async ({ page }) => {
  await page.goto("/");
  await finishOnboarding(page);
  await scoreDay(page, { Financial: 90, Social: 35, Time: 30, Health: 25, "Spiritual fulfillment": 55 });
  await expect(page.getByText("Not yet: 2 of 5 at the Avg line · Health is at 25")).toBeVisible();

  await scoreDay(page, { Social: 60, Time: 50, Health: 70 });
  await expect(page.getByText("Fulfilled · every area is at or above 50")).toBeVisible();

  // Scores survive a reload (stored in PouchDB / IndexedDB).
  await page.reload();
  await expect(page.getByText("Fulfilled · every area is at or above 50")).toBeVisible();
});

test("tapping a bar opens that area only", async ({ page }) => {
  await page.goto("/");
  await finishOnboarding(page);
  await page.getByRole("slider", { name: "Health", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "Health" });
  await expect(sheet).toBeVisible();
  await sheet.getByRole("button", { name: "80", exact: true }).click();
  await sheet.getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("slider", { name: "Health", exact: true })).toHaveAttribute("aria-valuenow", "80");
});

test("bars adjust directly by dragging and with the keyboard", async ({ page }) => {
  await page.goto("/");
  await finishOnboarding(page);
  const bar = page.getByRole("slider", { name: "Financial", exact: true });

  // Keyboard: focus the bar and use the arrow keys (steps of 5).
  await bar.focus();
  await page.keyboard.press("End");
  await expect(bar).toHaveAttribute("aria-valuenow", "100");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("PageDown");
  await expect(bar).toHaveAttribute("aria-valuenow", "75");

  // Pointer: drag the Social bar to about a third of the chart height.
  const social = page.getByRole("slider", { name: "Social", exact: true });
  const chart = page.getByRole("group", { name: /^Wealth on/ });
  const box = (await chart.boundingBox())!;
  const col = (await social.boundingBox())!;
  const x = col.x + col.width / 2;
  // plot area: 30..238 of 292 viewBox units
  const yFor = (score: number) => box.y + ((30 + (1 - score / 100) * 208) / 292) * box.height;
  await page.mouse.move(x, yFor(5));
  await page.mouse.down();
  await page.mouse.move(x, yFor(20), { steps: 4 });
  await page.mouse.move(x, yFor(35), { steps: 4 });
  await page.mouse.up();
  await expect(social).toHaveAttribute("aria-valuenow", "35");
  await expect(page.getByRole("dialog")).toHaveCount(0); // a drag does not open the sheet
});

test("heatmap counts fulfilled days and opens day details", async ({ page }) => {
  await page.goto("/");
  await finishOnboarding(page);
  await scoreDay(page, { Financial: 60, Social: 60, Time: 60, Health: 60, "Spiritual fulfillment": 60 });
  await page.getByRole("link", { name: "Heatmap" }).click();
  await expect(page.getByText("1 fulfilled day in the last year")).toBeVisible();
  await page.getByRole("gridcell", { name: /fulfilled/ }).click();
  await expect(page.getByRole("dialog")).toContainText("Fulfilled · day score 60");
});

test("works offline after the first visit", async ({ page, context, browserName }) => {
  test.skip(browserName !== "chromium", "Service worker offline mode is checked in Chromium");
  await page.goto("/");
  await finishOnboarding(page);
  await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    return reg.active?.state;
  });
  await page.reload(); // now controlled by the service worker
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Wealth (Alex · Today)");
  await page.getByRole("link", { name: "Insights" }).click();
  await expect(page.getByRole("heading", { name: "Insights" })).toBeVisible();
  await page.goto("/settings/");
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
});

test("exports daily, weekly and monthly PDFs", async ({ page, isMobile }) => {
  test.skip(isMobile, "Phones use the share sheet; the download path is checked on desktop");
  await page.goto("/");
  await finishOnboarding(page);
  await scoreDay(page, { Financial: 90, Social: 35, Time: 30, Health: 25, "Spiritual fulfillment": 55 });
  await page.getByRole("button", { name: "Export PDF", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "Export PDF" });
  for (const [label, pattern] of [
    ["Daily", /^lifewealth-day-\d{4}-\d{2}-\d{2}\.pdf$/],
    ["Weekly", /^lifewealth-week-\d{4}-\d{2}-\d{2}\.pdf$/],
    ["Monthly", /^lifewealth-month-\d{4}-\d{2}\.pdf$/],
  ] as const) {
    if (!(await sheet.isVisible())) await page.getByRole("button", { name: "Export PDF", exact: true }).click();
    await sheet.getByRole("radio", { name: label }).click();
    const download = page.waitForEvent("download");
    await sheet.getByRole("button", { name: "Create PDF" }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(pattern);
    const path = await file.path();
    const head = (await import("node:fs")).readFileSync(path!).subarray(0, 5).toString();
    expect(head).toBe("%PDF-");
  }
});

test("life calendar: setup, perspectives and PDF", async ({ page, isMobile }) => {
  await page.goto("/");
  await finishOnboarding(page);
  // Home offers the life calendar before it is set up.
  await expect(page.getByRole("link", { name: "Set up life calendar" })).toBeVisible();
  await page.getByRole("link", { name: "Life", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Your life in weeks" })).toBeVisible();
  await page.getByLabel("Date of birth").fill("1992-03-12");
  await page.getByRole("button", { name: "90", exact: true }).click();
  await page.getByRole("button", { name: "Show my life" }).click();

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("A 90-Year Human Life in Weeks");
  await expect(page.getByRole("img", { name: /^Life in weeks: .* of 4,680 weeks lived/ })).toBeVisible();
  await page.getByRole("tab", { name: "Months" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("A 90-Year Human Life in Months");
  await page.getByRole("tab", { name: "Years" }).click();
  await expect(page.getByRole("img", { name: /^Life in years: \d+ of 90 years lived/ })).toBeVisible();

  // Settings persist across reloads.
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("A 90-Year Human Life in Weeks");

  // The same calendar is visible on Home, with its own perspective switch.
  await page.getByRole("link", { name: "Today" }).click();
  const card = page.getByRole("region", { name: /^A 90-Year Life in / });
  await expect(card).toHaveAccessibleName("A 90-Year Life in Weeks");
  await expect(card.getByRole("img", { name: /of 4,680 weeks lived/ })).toBeVisible();
  await card.getByRole("tab", { name: "Years" }).click();
  await expect(card.getByRole("img", { name: /of 90 years lived/ })).toBeVisible();
  await page.getByRole("link", { name: "Life", exact: true }).click();

  if (!isMobile) {
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export Life in Weeks (PDF)" }).click();
    expect((await download).suggestedFilename()).toBe("lifewealth-life-in-weeks.pdf");
  }
});

test("settings offers installing the app", async ({ page }) => {
  await page.goto("/settings/");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Install app" })).toBeVisible();
});

test("privacy page explains how data is handled", async ({ page }) => {
  await page.goto("/privacy/");
  await expect(page.getByRole("heading", { level: 1, name: "Privacy" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "What we never do" })).toBeVisible();
});

test("notes become a searchable Life Diary", async ({ page }) => {
  await page.goto("/");
  await finishOnboarding(page);
  await page.getByRole("link", { name: "Life Diary" }).first().click();
  await expect(page.getByRole("heading", { name: "Your diary starts with a note" })).toBeVisible();

  // Write notes while scoring.
  await page.goto("/");
  await page.getByRole("button", { name: "Score your day" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: "+ Add note" }).first().click();
  await sheet.getByLabel("Note on Financial").fill("Paid off the café bill");
  await sheet.getByLabel("Note on Financial").blur();
  await sheet.getByRole("button", { name: "+ Add note" }).last().click();
  await sheet.getByLabel("Note for the day").fill("A calm, focused day.");
  await sheet.getByLabel("Note for the day").blur();
  await sheet.getByRole("button", { name: "Done" }).click();

  await page.getByRole("link", { name: "Life Diary" }).first().click();
  await expect(page.getByText("2 notes across 1 day")).toBeVisible();
  await expect(page.getByText("A calm, focused day.")).toBeVisible();

  await page.getByLabel("Search your diary").fill("cafe");
  await expect(page.getByText("A calm, focused day.")).toHaveCount(0);
  await expect(page.locator("mark")).toHaveText("café");

  await page.getByLabel("Search your diary").fill("");
  await page.getByRole("button", { name: "Day notes" }).click();
  await expect(page.getByText("Paid off the café bill")).toHaveCount(0);
  await expect(page.getByText("A calm, focused day.")).toBeVisible();
});

test("links on a day show as click-to-load embeds in the Life Diary", async ({ page }) => {
  await page.route(/youtube-nocookie\.com|instagram\.com/, (route) => route.abort());
  await page.goto("/");
  await finishOnboarding(page);
  await page.getByRole("button", { name: "Score your day" }).click();
  const sheet = page.getByRole("dialog");
  const input = sheet.getByLabel("Add a link");
  await input.fill("hello world");
  await sheet.getByRole("button", { name: "Add", exact: true }).click();
  await expect(sheet.getByRole("alert")).toHaveText("That does not look like a web link.");
  await input.fill("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  await sheet.getByRole("button", { name: "Add", exact: true }).click();
  await expect(sheet.getByRole("button", { name: /^Remove link https:\/\/www\.youtube\.com/ })).toBeVisible();
  await sheet.getByRole("button", { name: "+ Add note" }).first().click();
  await sheet.getByLabel("Note on Financial").fill("Recap here: https://www.instagram.com/p/ABC123xyz/");
  await sheet.getByLabel("Note on Financial").blur();
  await sheet.getByRole("button", { name: "Done" }).click();

  await page.goto("/diary/");
  await expect(page.getByText(/1 note and 2 links across 1 day/)).toBeVisible();
  // Links inside notes are clickable and open safely in a new tab.
  const inline = page.getByRole("link", { name: "https://www.instagram.com/p/ABC123xyz/" });
  await expect(inline).toHaveAttribute("target", "_blank");
  await expect(inline).toHaveAttribute("rel", /noopener/);
  // Nothing loads from YouTube until the user asks.
  await expect(page.locator("iframe")).toHaveCount(0);
  const card = page.getByRole("group", { name: "YouTube post" });
  await card.getByRole("button", { name: "Show post" }).click();
  await expect(page.locator("iframe[title='YouTube post']")).toHaveAttribute("src", "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");

  // Period browsing: today's week contains the day.
  await page.getByRole("tab", { name: "Week" }).click();
  await expect(page.getByText(/YouTube post/)).toBeVisible();
  await page.getByRole("button", { name: "Previous week" }).click();
  await expect(page.getByText(/No notes or links for Week of/)).toBeVisible();
});

test("share today as an image, PDF or text", async ({ page, context, isMobile, browserName }) => {
  test.skip(isMobile, "Phones use the native share sheet; downloads and clipboard are checked on desktop");
  if (browserName === "chromium") await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await finishOnboarding(page);
  await scoreDay(page, { Financial: 90, Social: 35, Time: 30, Health: 25, "Spiritual fulfillment": 55 });
  await page.getByRole("button", { name: "Share", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "Share your day" });
  const preview = sheet.getByRole("img", { name: /^Preview: Wealth \(Alex · Today\)/ });
  await expect(preview).toBeVisible();
  expect(await preview.evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight])).toEqual([1080, 1080]);

  await sheet.getByRole("radio", { name: "Story" }).click();
  await expect.poll(() => preview.evaluate((img: HTMLImageElement) => img.naturalHeight)).toBe(1920);

  const download = page.waitForEvent("download");
  await sheet.getByRole("button", { name: "Download image" }).click();
  expect((await download).suggestedFilename()).toMatch(/^lifewealth-\d{4}-\d{2}-\d{2}-story\.png$/);

  await sheet.getByRole("button", { name: "Copy text" }).click();
  await expect(sheet.getByRole("status")).toHaveText("Copied. Paste it into any app.");
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain(`My ${site.name} today:`);
  expect(copied).toContain("Financial 90 · Social 35 · Time 30 · Health 25 · Spiritual 55");
  expect(copied).toContain(site.url);

  await expect(sheet.getByRole("link", { name: "WhatsApp" })).toHaveAttribute("href", /^https:\/\/wa\.me\/\?text=/);
});

test("tap a life box: view it first, then edit; the box recolours", async ({ page }) => {
  await page.route(/youtube-nocookie\.com/, (route) => route.abort());
  await page.goto("/");
  await finishOnboarding(page);
  await page.getByRole("link", { name: "Life", exact: true }).click();
  await page.getByLabel("Date of birth").fill("1992-03-12");
  await page.getByRole("button", { name: "Show my life" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("A 90-Year Human Life in Weeks");

  // Week 1 of age 10, long before the app was used.
  const box = page.locator('svg rect[data-i="520"]');
  await expect(box).toHaveAttribute("fill", "var(--life-lived)");
  await box.click({ force: true });

  // 1. View first
  const sheet = page.getByRole("dialog", { name: "Week 1 · age 10" });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByText("Not rated yet. Tap Rate to rate this week.")).toBeVisible();

  // 2. Then edit
  await sheet.getByRole("button", { name: "Rate this week" }).click();
  await sheet.getByRole("slider", { name: "Health", exact: true }).fill("80");
  await sheet.getByRole("slider", { name: "Social", exact: true }).fill("90");
  await sheet.getByRole("button", { name: "+ Add note" }).last().click();
  await sheet.getByLabel("Note on this week").fill("Started primary school.");
  await sheet.getByLabel("Note on this week").blur();
  await sheet.getByLabel("Add a link").fill("https://youtu.be/dQw4w9WgXcQ");
  await sheet.getByRole("button", { name: "Add", exact: true }).click();
  await sheet.getByRole("button", { name: "Done" }).click();

  // 3. Back in the view with the new data
  await expect(sheet.getByText("Your rating: average 85 (Thriving)")).toBeVisible();
  await expect(sheet.getByText("Started primary school.")).toBeVisible();
  await expect(sheet.getByRole("group", { name: "YouTube post" })).toBeVisible();
  await sheet.getByRole("button", { name: "Close" }).click();

  // 4. The box takes the colour of the rating (85 = Thriving = level 4)
  await expect(box).toHaveAttribute("fill", "var(--level-4)");

  // 5. Future boxes open read-only
  await page.locator('svg rect[data-i="4000"]').click({ force: true });
  const future = page.getByRole("dialog");
  await expect(future.getByText(/has not happened yet/)).toBeVisible();
  await expect(future.getByRole("button", { name: /Rate this week|Edit this week/ })).toHaveCount(0);
  await future.getByRole("button", { name: "Close" }).click();

  // 6. The reflection shows in the Life Diary
  await page.goto("/diary/");
  await expect(page.getByText("Week reflection")).toBeVisible();
  await expect(page.getByText("Started primary school.")).toBeVisible();
});
