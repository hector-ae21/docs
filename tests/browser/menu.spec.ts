import { expect, test } from "@playwright/test";

const install = "/sample-tool/getting-started/install/";

test.beforeEach(async ({ page, isMobile }) => {
  await page.goto(install);
  if (isMobile) await page.locator(".sl-menu-button").click();
});

test("only the current product is listed, with the current section open", async ({ page }) => {
  const menu = page.locator(".product-menu");
  await expect(menu.getByRole("link", { name: "Install" })).toHaveAttribute("aria-current", "page");
  await expect(menu.getByRole("link", { name: "Commands" })).toBeHidden();
  await expect(menu.getByRole("link", { name: "Configure" })).toBeHidden();
  await expect(menu.getByText("Guide", { exact: true })).toHaveCount(0);
  await expect(menu.locator(".menu-root > li > .row .icon").first()).toBeVisible();
});

test("a section with a page is one row whose highlight covers the arrow", async ({ page }) => {
  const row = page.locator(".product-menu .row", { has: page.getByRole("link", { name: "Get started" }) });
  const arrow = row.getByRole("button", { name: "Show the pages of Get started" });
  const [outer, inner] = [await row.boundingBox(), await arrow.boundingBox()];
  expect(inner!.x + inner!.width).toBeLessThanOrEqual(outer!.x + outer!.width);
  expect(inner!.y).toBeGreaterThanOrEqual(outer!.y);
  expect(inner!.y + inner!.height).toBeLessThanOrEqual(outer!.y + outer!.height);
  const background = (): Promise<string> => row.evaluate((element) => getComputedStyle(element).backgroundColor);
  const resting = await background();
  await arrow.hover();
  expect(await background()).not.toBe(resting);
  const current = page.locator(".product-menu .row.current");
  expect(await current.evaluate((element) => getComputedStyle(element).backgroundColor)).not.toBe(resting);
});

test("sections open and close without moving the page", async ({ page }) => {
  const title = page.locator("h1");
  const before = await title.boundingBox();
  const arrow = page.getByRole("button", { name: "Show the pages of Get started" });
  await arrow.click();
  await expect(arrow).toHaveAttribute("aria-expanded", "false");
  await arrow.click();
  await page.getByRole("button", { name: "Reference" }).click();
  await expect(page.locator(".product-menu").getByRole("link", { name: "Commands" })).toBeVisible();
  expect(await title.boundingBox()).toEqual(before);
});

test("no guide lines beside the nested pages", async ({ page }) => {
  const borders = await page
    .locator(".product-menu .menu, .product-menu .menu li")
    .evaluateAll((elements) => elements.map((element) => getComputedStyle(element).borderLeftWidth));
  expect(borders.every((width) => width === "0px")).toBe(true);
});

test("the title and the menu keep their place from page to page", async ({ page, isMobile }) => {
  test.skip(isMobile, "desktop layout");
  const place = async (): Promise<unknown[]> => [
    (await page.locator("h1").boundingBox())!.x,
    (await page.locator(".sidebar-pane").boundingBox())!.width,
  ];
  const first = await place();
  await page.locator(".product-menu").getByRole("link", { name: "Get started" }).click();
  await expect(page.locator("h1")).toHaveText("Get started");
  expect(await place()).toEqual(first);
});

test("previous and next follow the menu", async ({ page }) => {
  await expect(page.locator(".pagination-links a[rel=prev]")).toContainText("Get started");
  await expect(page.locator(".pagination-links a[rel=next]")).toContainText("Configure");
});
