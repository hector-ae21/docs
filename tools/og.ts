import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const root = (path: string): string => fileURLToPath(new URL(`../${path}`, import.meta.url));
const font = readFileSync(root("node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2")).toString("base64");
const mark = readFileSync(root("public/favicon.svg")).toString("base64");

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(`<style>
  @font-face { font-family: Geist; src: url(data:font/woff2;base64,${font}); }
  body { margin: 0; box-sizing: border-box; height: 630px; padding: 90px; background: #242022; color: #e8e1e1;
    font-family: Geist; border-bottom: 14px solid #ff7580; }
  img { width: 112px; height: 112px; }
  h1 { font-size: 84px; margin: 90px 0 16px; letter-spacing: -0.03em; }
  p { font-size: 36px; margin: 0; color: #b5abad; }
</style>
<img src="data:image/svg+xml;base64,${mark}" alt="">
<h1>Documentation</h1>
<p>Hector Arrechea - docs.harrechea.dev</p>`);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: root("public/og.png") });
await browser.close();
