import { AxeBuilder } from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const pages = {
  home: "/",
  catalogue: "/es/proyectos/",
  "product index": "/sample-tool/",
  "inner page": "/sample-tool/getting-started/configure/",
  tabs: "/sample-tool/getting-started/install/",
  alerts: "/es/sample-tool/getting-started/",
  "older version": "/sample-tool/v0/guide/",
  "not found": "/nothing/",
};

async function violations(page: Page): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  return violations.flatMap((violation) => violation.nodes.map((node) => `${violation.id}: ${node.target.join(" ")}`));
}

for (const scheme of ["dark", "light"] as const) {
  test.describe(`${scheme} theme`, () => {
    test.use({ colorScheme: scheme });

    for (const [name, url] of Object.entries(pages)) {
      test(`accessibility of the ${name}`, async ({ page }) => {
        await page.goto(url);
        await expect(page.locator("html")).toHaveAttribute("data-theme", scheme);
        expect(await violations(page)).toEqual([]);
      });
    }

    test("accessibility of the search", async ({ page }) => {
      await page.goto("/sample-tool/");
      await page.getByRole("button", { name: "Search" }).click();
      await page.getByRole("searchbox").fill("plan");
      await expect(page.locator(".search-results li").first()).toBeVisible();
      expect(await violations(page)).toEqual([]);
      await page.getByRole("button", { name: /^Search in/ }).click();
      await expect(page.getByRole("listbox")).toBeVisible();
      expect(await violations(page)).toEqual([]);
    });

    test("accessibility of the language menu and the install offer", async ({ page }) => {
      await page.goto("/");
      await page.evaluate(() => window.dispatchEvent(new Event("beforeinstallprompt")));
      await page.locator(".bar .language-menu summary").click();
      expect(await violations(page)).toEqual([]);
    });
  });
}

test("accessibility of the open menu of a phone", async ({ page, isMobile }) => {
  test.skip(!isMobile, "the menu is a drawer on phones only");
  await page.goto("/sample-tool/getting-started/install/");
  await page.locator(".sl-menu-button").click();
  await expect(page.locator(".product-menu")).toBeVisible();
  expect(await violations(page)).toEqual([]);
});
