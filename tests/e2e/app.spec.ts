import { expect, test, type Page } from "@playwright/test";

async function finishOnboarding(page: Page, name = "Alex") {
  await expect(page.getByRole("dialog", { name: "Five kinds of wealth" })).toBeVisible();
  const sheet = page.getByRole("dialog");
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
  await page.getByRole("button", { name: /^Health, not scored yet/ }).click();
  const sheet = page.getByRole("dialog", { name: "Health" });
  await expect(sheet).toBeVisible();
  await sheet.getByRole("button", { name: "80", exact: true }).click();
  await sheet.getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("button", { name: /^Health, 80 of 100, Thriving/ })).toBeVisible();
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
