// Retakes the screenshots in public/screenshots and redraws public/og.png, with a made-up person.
//
//   npm run build && npm start      in one terminal
//   npm run images                  in another
//
// Uses Playwright's Chromium, or the Chrome at PW_CHROMIUM_PATH. APP_URL defaults to
// http://localhost:3000. Look at the images before committing them.
import { mkdir, readFile } from "node:fs/promises";
import { chromium, expect } from "@playwright/test";

const APP = process.env.APP_URL ?? "http://localhost:3000";
const NAME = "Alex";
const BIRTH_DATE = "1996-05-14";
const DAYS = 35;
const AREAS = ["financial", "social", "time", "health", "spiritual"];
const TODAY = { financial: 90, social: 35, time: 30, health: 25, spiritual: 55 };

const dateKey = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/** Five weeks of made-up scores, in the app's own backup format. The same on every run. */
function demoBackup() {
  let seed = 20261223;
  const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const now = Date.now();
  const entries = Array.from({ length: DAYS }, (_, i) => {
    const back = DAYS - 1 - i;
    const day = new Date();
    day.setDate(day.getDate() - back);
    const at = now - back * 86_400_000;
    const score = () => Math.min(100, Math.max(15, Math.round((45 + random() * 45 - (random() < 0.15 ? 30 : 0)) / 5) * 5));
    return {
      _id: `entry:${dateKey(day)}`,
      type: "entry",
      date: dateKey(day),
      scores: Object.fromEntries(AREAS.map((area) => [area, { value: back === 0 ? TODAY[area] : score(), at }])),
      notes: {},
      createdAt: at,
      updatedAt: at,
      schemaVersion: 1,
    };
  });
  return { app: "lifewealth-app", format: 1, exportedAt: new Date(now).toISOString(), entries, periods: [] };
}

/** First run as the made-up person, with demo scores and a life calendar. */
async function setUp(page) {
  await page.goto(`${APP}/`);
  const sheet = page.getByRole("dialog");
  for (let step = 0; step < 3; step += 1) await sheet.getByRole("button", { name: "Next", exact: true }).click();
  await sheet.getByLabel("Your name").fill(NAME);
  await sheet.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Wealth (${NAME} · Today)`);

  await page.goto(`${APP}/settings/`);
  await page.locator('input[type="file"]').setInputFiles({
    name: "demo.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(demoBackup())),
  });
  await expect(page.getByRole("status")).toContainText("Imported");

  await page.goto(`${APP}/life/`);
  await page.getByLabel("Date of birth").fill(BIRTH_DATE);
  await page.getByRole("button", { name: "Show my life" }).click();
  await expect(page.getByRole("img", { name: /^Life in weeks/ })).toBeVisible();
}

async function shoot(page, path, file) {
  await page.goto(`${APP}${path}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.waitForTimeout(600); // bars finish growing
  await page.screenshot({ path: `public/screenshots/${file}` });
  console.log(`public/screenshots/${file}`);
}

/** The share image: icon, name, one line, and the five bars against the Avg line. */
async function drawShareImage(browser) {
  const inline = async (file, type) => `data:${type};base64,${(await readFile(file)).toString("base64")}`;
  const icon = await inline("public/icons/icon.svg", "image/svg+xml");
  const logo = await inline("public/brand/naxlabs-dark.png", "image/png");
  const colour = (score) => (score >= 80 ? "#39d353" : score >= 50 ? "#26a641" : "#0e4429");
  const bars = AREAS.map((area) => `<i style="height:${TODAY[area] * 2.2}px;background:${colour(TODAY[area])}"></i>`).join("");
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.setContent(`<style>
    body{margin:0;width:1200px;height:630px;background:#0d1117;color:#e6edf3;font-family:Inter,"Segoe UI",system-ui,sans-serif;position:relative}
    .icon{position:absolute;left:80px;top:80px;width:150px}
    h1{position:absolute;left:264px;top:84px;margin:0;font-size:84px;line-height:1;letter-spacing:-2px}
    p{position:absolute;left:266px;top:186px;margin:0;font-size:36px;line-height:1.2;color:#8d96a0}
    .bars{position:absolute;left:150px;bottom:84px;width:640px;height:220px;display:flex;align-items:flex-end;justify-content:space-between}
    .bars i{width:92px;box-sizing:border-box;border:3px solid #3fb950;border-radius:10px}
    .line{position:absolute;left:150px;width:660px;bottom:192px;border-top:4px dashed #e6edf3}
    .avg{position:absolute;left:80px;bottom:178px;font-size:28px}
    .by{position:absolute;right:80px;bottom:84px;text-align:right;font-size:26px;color:#8d96a0}
    .by img{height:36px;vertical-align:-7px;margin-left:8px}
    .by b{display:block;margin-top:10px;font-weight:600;color:#58a6ff}
  </style><img class="icon" src="${icon}"><h1>LifeWealth</h1><p>Score your five kinds of wealth every day.</p>
  <div class="bars">${bars}</div><div class="line"></div><div class="avg">Avg</div>
  <div class="by">by<img src="${logo}"><b>naxlabs.org</b></div>`);
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: "public/og.png" });
  await page.close();
  console.log("public/og.png");
}

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH });
try {
  await mkdir("public/screenshots", { recursive: true });
  const common = { colorScheme: "dark", reducedMotion: "reduce", locale: "en-US" };

  const phone = await browser.newContext({ ...common, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const phonePage = await phone.newPage();
  await setUp(phonePage);
  await shoot(phonePage, "/", "home-narrow.png");
  await shoot(phonePage, "/life/", "life-narrow.png");
  await phone.close();

  const desktop = await browser.newContext({ ...common, viewport: { width: 1280, height: 800 } });
  const desktopPage = await desktop.newPage();
  await setUp(desktopPage);
  await shoot(desktopPage, "/", "home-wide.png");
  await desktop.close();

  await drawShareImage(browser);
} finally {
  await browser.close();
}
