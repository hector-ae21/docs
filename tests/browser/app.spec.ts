import { expect, test, type Page } from "@playwright/test";

/** Waits until the service worker controls the page and holds a copy of it and of what it loaded. */
async function kept(page: Page): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate(async () => {
        if (!navigator.serviceWorker.controller) return ["no controller"];
        const loaded = performance.getEntriesByType("resource").map((entry) => entry.name);
        const wanted = [location.pathname, ...loaded.filter((name) => name.startsWith(location.origin) && !name.includes("/pagefind/"))];
        const addresses = wanted.map((address) => new URL(address, location.origin).href);
        const found = await Promise.all(addresses.map((address) => caches.match(address, { ignoreVary: true })));
        return addresses.filter((_, index) => !found[index]);
      }),
    )
    .toEqual([]);
}

for (const [language, home] of [
  ["en", "/"],
  ["es", "/es/"],
] as const) {
  test(`the ${language} manifest is installable`, async ({ page, request }) => {
    await page.goto(home);
    const href = await page.locator('link[rel="manifest"]').getAttribute("href");
    const manifest = await (await request.get(href!)).json();
    expect(manifest).toMatchObject({ id: home, start_url: home, scope: "/", lang: language, display: "standalone", short_name: "HA Docs" });
    expect(manifest.shortcuts.map((shortcut: { url: string }) => shortcut.url)).toContain(`${home}sample-tool/`);
    for (const { src } of [...manifest.icons, ...manifest.screenshots]) expect((await request.get(src)).ok(), src).toBe(true);
    const session = await page.context().newCDPSession(page);
    await page.evaluate(async () => void (await navigator.serviceWorker.ready));
    expect((await session.send("Page.getAppManifest")).errors).toEqual([]);
  });
}

test("visited pages open offline and the others say so", async ({ page, context }) => {
  await page.goto("/es/sample-tool/getting-started/install/");
  await kept(page);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator(".sl-markdown-content")).toBeVisible();
  await expect(page.locator(".page > .header")).toHaveCSS("position", "fixed");
  await page.goto("/es/sample-tool/reference/commands/");
  await expect(page.getByRole("heading", { name: "Sin conexión" })).toBeVisible();
  await page.goto("/sample-tool/reference/commands/");
  await expect(page.getByRole("heading", { name: "You are offline" })).toBeVisible();
  await context.setOffline(false);
  await page.getByRole("link", { name: "Try again" }).click();
  await expect(page.locator(".sl-markdown-content")).toBeVisible();
});

for (const width of [390, 1280]) {
  test(`an installed window of ${width}px offers a way back and nothing overflows`, async ({ playwright, baseURL }) => {
    test.skip(test.info().project.name !== "desktop", "one window of each width is enough");
    const context = await playwright.chromium.launchPersistentContext("", {
      channel: "chromium",
      args: [`--app=${baseURL}/`],
      viewport: { width, height: 844 },
    });
    const page = context.pages()[0] ?? (await context.waitForEvent("page"));
    await page.waitForURL(`${baseURL}/`);
    await expect(page.locator(".back")).toBeHidden();
    await page.goto(`${baseURL}/sample-tool/getting-started/install/`);
    await expect(page.getByRole("button", { name: "Back" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page).toHaveURL(`${baseURL}/`);
    await context.close();
  });
}

test("the browser shows no way back of its own", async ({ page }) => {
  await page.goto("/");
  await page.goto("/sample-tool/getting-started/install/");
  await expect(page.locator(".back")).toBeHidden();
});

test("installing is offered only when the browser can", async ({ page }) => {
  await page.goto("/sample-tool/getting-started/install/");
  const button = page.locator(".site-footer [data-install]");
  await expect(button).toBeHidden();
  await page.evaluate(() => {
    const event = Object.assign(new Event("beforeinstallprompt"), { prompt: async () => {}, userChoice: Promise.resolve({ outcome: "dismissed" }) });
    window.dispatchEvent(event);
  });
  await expect(button).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));
  await expect(button).toBeHidden();
});

test("the home page offers the app in its closing row only when it can be installed", async ({ page }) => {
  await page.goto("/");
  const panel = page.locator(".install-panel");
  await expect(panel).toBeHidden();
  await page.evaluate(() => {
    const event = Object.assign(new Event("beforeinstallprompt"), { prompt: async () => {}, userChoice: Promise.resolve({ outcome: "dismissed" }) });
    window.dispatchEvent(event);
  });
  await expect(panel.getByRole("heading", { name: "Take the documentation with you" })).toBeVisible();
  await expect(panel.getByRole("button", { name: "Install the app" })).toBeVisible();
  await expect(page.locator(".site-footer [data-install]")).toHaveCount(0);
  await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));
  await expect(panel).toBeHidden();
});

test.describe("on an iPhone", () => {
  test.use({
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
  });

  test("installing explains how to add it to the home screen", async ({ page }) => {
    await page.goto("/sample-tool/getting-started/install/");
    await page.locator(".site-footer [data-install-button]").click();
    await expect(page.locator(".site-footer [data-install-hint]")).toContainText("Add to Home Screen");
  });
});
