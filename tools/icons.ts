import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const root = (path: string): string => fileURLToPath(new URL(`../public/${path}`, import.meta.url));
const mark = readFileSync(root("favicon.svg")).toString("base64");
const background = "#242022";

const browser = await chromium.launch();
const page = await browser.newPage();

/** The mark drawn on a square of `size` pixels, taking `share` of its side, over `fill` or over nothing. */
async function draw(size: number, share: number, fill?: string): Promise<Buffer> {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>
    body { margin: 0; display: grid; place-items: center; height: ${size}px; background: ${fill ?? "transparent"}; }
    img { width: ${size * share}px; height: ${size * share}px; }
  </style><img src="data:image/svg+xml;base64,${mark}" alt="">`);
  await page.locator("img").evaluate((image: HTMLImageElement) => image.decode());
  return page.screenshot({ omitBackground: !fill });
}

/** An ICO file holding one PNG for each size. */
function ico(images: { size: number; data: Buffer }[]): Buffer {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, data }, index) => {
    const at = 6 + 16 * index;
    header.writeUInt8(size, at);
    header.writeUInt8(size, at + 1);
    header.writeUInt16LE(1, at + 4);
    header.writeUInt16LE(32, at + 6);
    header.writeUInt32LE(data.length, at + 8);
    header.writeUInt32LE(offset, at + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map(({ data }) => data)]);
}

writeFileSync(root("app/icon-192.png"), await draw(192, 1));
writeFileSync(root("app/icon-512.png"), await draw(512, 1));
writeFileSync(root("app/icon-maskable-512.png"), await draw(512, 0.66, background));
writeFileSync(root("apple-touch-icon.png"), await draw(180, 0.8, background));
const entries = [];
for (const size of [16, 32, 48]) entries.push({ size, data: await draw(size, 1) });
writeFileSync(root("favicon.ico"), ico(entries));
await browser.close();
