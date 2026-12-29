import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { SCREENSHOTS } from "../src/data/screenshots.ts";

const base = process.argv[2] ?? "http://localhost:4321";
const browser = await chromium.launch();
for (const { form, width, height, scale } of SCREENSHOTS) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: "dark", serviceWorkers: "block" });
  const page = await context.newPage();
  for (const [language, home] of [
    ["en", "/"],
    ["es", "/es/"],
  ] as const) {
    await page.goto(new URL(home, base).href, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: fileURLToPath(new URL(`../public/app/screenshot-${form}-${language}.png`, import.meta.url)) });
  }
  await context.close();
}
await browser.close();
