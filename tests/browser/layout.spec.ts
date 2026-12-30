import { expect, test, type Page } from "@playwright/test";

const sizes = [
  { width: 2560, height: 1200 },
  { width: 1920, height: 1000 },
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];
const short = "/sample-tool/v0/guide/";
const pages = [
  "/",
  "/projects/",
  "/404.html",
  "/sample-tool/",
  "/sample-tool/getting-started/configure/",
  "/sample-tool/reference/commands/",
  short,
];

function measure(page: Page) {
  return page.evaluate(() => {
    const box = (selector: string) => document.querySelector(selector)?.getBoundingClientRect();
    const root = document.documentElement;
    return {
      window: { width: root.clientWidth, height: root.clientHeight },
      scroll: { width: root.scrollWidth, height: root.scrollHeight },
      rem: parseFloat(getComputedStyle(root).fontSize),
      menu: box(".sidebar-pane")?.right,
      title: box("main h1")?.left,
      index: box(".right-sidebar")?.right,
      footer: box(".site-footer")!.bottom,
    };
  });
}

test.skip(({ isMobile }) => isMobile, "the viewports are set here");

for (const size of sizes) {
  test.describe(`at ${size.width}x${size.height}`, () => {
    test.use({ viewport: size });

    test("the content follows the menu and the index keeps to the edge", async ({ page }) => {
      test.skip(size.width < 1152, "wide layout");
      for (const url of ["/sample-tool/", "/sample-tool/getting-started/configure/"]) {
        await page.goto(url);
        const found = await measure(page);
        expect(found.title! - found.menu!, url).toBeGreaterThan(0);
        expect(found.title! - found.menu!, url).toBeLessThanOrEqual(3 * found.rem);
        if (found.index !== undefined) expect(found.index, url).toBeCloseTo(found.window.width, 0);
      }
    });

    test("the footer stays at the bottom and nothing overflows sideways", async ({ page }) => {
      for (const url of pages) {
        await page.goto(url);
        const found = await measure(page);
        expect(found.footer, url).toBeGreaterThanOrEqual(found.window.height - 0.5);
        expect(found.scroll.width, url).toBeLessThanOrEqual(found.window.width);
        if (url === short && size.width >= 1152) expect(found.scroll.height, url).toBeLessThanOrEqual(found.window.height);
      }
    });

    test("the text size grows only past 1920", async ({ page }) => {
      await page.goto(short);
      const { rem } = await measure(page);
      if (size.width > 1920) expect(rem).toBeGreaterThan(16);
      else expect(rem).toBe(16);
    });
  });
}
