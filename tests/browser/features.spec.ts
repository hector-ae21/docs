import { expect, test } from "@playwright/test";

test("no page asks another origin for anything", async ({ page, baseURL }) => {
  const outside: string[] = [];
  page.on("request", (request) => {
    if (!request.url().startsWith(baseURL!) && !request.url().startsWith("data:")) outside.push(request.url());
  });
  for (const url of ["/", "/sample-tool/", "/sample-tool/getting-started/configure/"]) await page.goto(url, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Search" }).click();
  await page.getByRole("searchbox").fill("plan");
  await expect(page.locator(".search-results li").first()).toBeVisible();
  expect(outside).toEqual([]);
});

test("tabs with the same titles move together and are remembered", async ({ page }) => {
  await page.goto("/sample-tool/getting-started/install/");
  const groups = page.locator(".sl-markdown-content > [data-tabs]");
  await groups.first().getByRole("tab", { name: "pnpm" }).click();
  await expect(groups.last().getByRole("tab", { name: "pnpm" })).toHaveAttribute("aria-selected", "true");
  await expect(groups.last().getByText("pnpm dlx sample-tool")).toBeVisible();
  await page.reload();
  await expect(groups.first().getByRole("tab", { name: "pnpm" })).toHaveAttribute("aria-selected", "true");
  await groups.first().getByRole("tab", { name: "npm", exact: true }).click();
  await groups.first().getByRole("tab", { name: "Windows" }).click();
  await expect(groups.first().getByText("Run it from PowerShell.")).toBeVisible();
});

test("an older version links to the files of its own branch", async ({ page }) => {
  await page.goto("/sample-tool/v0/guide/");
  await expect(page.getByRole("link", { name: "the manifest" })).toHaveAttribute("href", /\/blob\/v0\.x\/package\.json$/);
});

test("a diagram takes the color of its drawing", async ({ page }) => {
  await page.goto("/sample-tool/getting-started/configure/");
  await expect(page.locator(".switch-drawing")).toHaveCSS("background-color", "rgb(18, 10, 36)");
});

test("tables keep their cells", async ({ page }) => {
  await page.goto("/sample-tool/reference/commands/");
  await expect(page.getByRole("cell", { name: "Shows what differs." })).toBeVisible();
});

test("a diagram switches between drawing and code", async ({ page }) => {
  await page.goto("/sample-tool/getting-started/configure/");
  const diagram = page.locator("[data-switch]");
  await expect(diagram.getByRole("img", { name: "The plan runs before the apply" })).toBeVisible();
  await diagram.getByRole("button", { name: "Code" }).click();
  await expect(diagram.getByText("Plan -> Apply")).toBeVisible();
});

test("images follow the theme and the language", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/es/sample-tool/getting-started/configure/");
  await expect(page.locator("[data-switch] img")).toHaveAttribute("src", /flow-es\.svg$/);
  await expect(page.locator("img.only-light")).toBeVisible();
  await expect(page.locator("img.only-dark")).toBeHidden();
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("img.only-dark")).toBeVisible();
});

test("a Pro page says which edition and since when", async ({ page }) => {
  await page.goto("/es/sample-tool/getting-started/configure/");
  await expect(page.locator(".edition")).toHaveText("Esta página describe Sample Tool Pro.");
});

test("the theme follows the system until it is chosen", async ({ page, isMobile }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  test.skip(isMobile, "covered by the desktop project");
  await page.locator(".bar [data-theme-toggle]").click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("a chosen language is kept, and a link in another language is respected", async ({ page }) => {
  await page.goto("/sample-tool/");
  if (await page.locator(".sl-menu-button").isVisible()) await page.locator(".sl-menu-button").click();
  const menu = page.locator(":is(.bar, .menu-footer) .language-menu:visible");
  await menu.locator("summary").click();
  await menu.getByRole("link", { name: "Español" }).click();
  await expect(page).toHaveURL(/\/es\/sample-tool\/$/);
  await page.goto("/sample-tool/");
  await expect(page).toHaveURL(/localhost:\d+\/sample-tool\/$/);
  await page.goto("/");
  await expect(page).toHaveURL(/\/es\/$/);
});

test("the version menu lists every maintained version", async ({ page, isMobile }) => {
  await page.goto("/sample-tool/reference/commands/");
  if (isMobile) await page.locator(".sl-menu-button").click();
  await page.locator(".versions:visible summary").click();
  await page.getByRole("link", { name: "v0.9.0" }).click();
  await expect(page).toHaveURL(/\/sample-tool\/v0\/$/);
});

test("search starts in the current product and can leave it", async ({ page }) => {
  await page.goto("/sample-kit/");
  await page.getByRole("button", { name: "Search" }).click();
  const scope = page.getByRole("button", { name: /^Search in/ });
  await expect(scope).toContainText("Sample Kit");
  await page.getByRole("searchbox").fill("command");
  await expect(page.locator(".search-status")).toContainText("No results");
  await page.getByRole("button", { name: "Search all products" }).click();
  await expect(page.locator(".search-results small").first()).toHaveText("Sample Tool");
  await expect(page.getByRole("button", { name: "Close" })).toBeInViewport();
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("search speaks the language of the page", async ({ page }) => {
  await page.goto("/es/sample-tool/");
  await page.getByRole("button", { name: "Buscar" }).click();
  await page.getByRole("searchbox").fill("diferencias");
  await expect(page.locator(".search-results a").first()).toHaveAttribute("href", /^\/es\//);
  await expect(page.getByRole("button", { name: "Cerrar" })).toBeVisible();
});

test("an old address of a moved page leads to it", async ({ page }) => {
  await page.goto("/sample-tool/install/");
  await expect(page).toHaveURL(/\/sample-tool\/getting-started\/install\/$/);
});

test("the address of a missing page answers in both languages", async ({ page }) => {
  await page.goto("/es/nothing/");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Página no encontrada" })).toBeVisible();
});

test("nothing overflows the width of the screen", async ({ page }) => {
  for (const url of ["/", "/projects/", "/sample-tool/", "/sample-tool/reference/commands/", "/es/sample-tool/getting-started/configure/"]) {
    await page.goto(url);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  }
});

test("the home page opens the search and copies an install command", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.getByRole("button", { name: "Copy the install command of Sample Tool" }).click();
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("npm install --global sample-tool");
  await page.getByRole("button", { name: /^Search the documentation/ }).click();
  await expect(page.getByRole("searchbox")).toBeFocused();
});

test("the list of projects is filtered by text", async ({ page }) => {
  await page.goto("/projects/");
  const filter = page.getByRole("searchbox", { name: "Filter projects" });
  await filter.fill("tool");
  await expect(page.locator("[data-project]:visible")).toHaveCount(1);
  await expect(page.getByRole("status").filter({ hasText: "1 project" })).toBeVisible();
  await filter.fill("nothing like this");
  await expect(page.getByText("No project matches.")).toBeVisible();
});

test("the scope of the search is a list that works by keyboard", async ({ page }) => {
  await page.goto("/sample-kit/");
  await page.getByRole("button", { name: "Search" }).click();
  const scope = page.getByRole("button", { name: /^Search in/ });
  const list = page.getByRole("listbox");
  await scope.press("ArrowDown");
  await expect(list).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(list).toBeHidden();
  await expect(scope).toBeFocused();
  await expect(page.getByRole("dialog")).toBeVisible();
  await scope.press("Enter");
  await page.keyboard.press("End");
  await page.keyboard.press("Home");
  await page.keyboard.press("Enter");
  await expect(scope).toContainText("All products");
  await expect(scope).toBeFocused();
  await expect(list).toBeHidden();
  await scope.press(" ");
  await page.keyboard.type("sample t");
  await page.keyboard.press("Enter");
  await expect(scope).toContainText("Sample Tool");
  await scope.click();
  await expect(list.getByRole("option", { name: "Sample Tool" })).toBeInViewport();
  await page.getByRole("searchbox").click();
  await expect(list).toBeHidden();
  expect(await page.locator("select").count()).toBe(0);
});

test("the language menu opens inside the screen and closes with Escape", async ({ page, isMobile }) => {
  for (const url of ["/", "/sample-tool/"]) {
    await page.goto(url);
    if (isMobile && url !== "/") await page.locator(".sl-menu-button").click();
    const menu = page.locator(":is(.bar, .menu-footer) .language-menu:visible");
    await menu.locator("summary").click();
    const box = (await menu.locator(".popover").boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
    await page.keyboard.press("Escape");
    await expect(menu.locator(".popover")).toBeHidden();
    await expect(menu.locator("summary")).toBeFocused();
  }
});

test("the home page shows each project in one card and offers the catalogue", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".product-card")).toHaveCount(2);
  await expect(page.locator(".everything")).toHaveCount(0);
  await page.getByRole("link", { name: "Open the documentation Sample Kit" }).click();
  await expect(page).toHaveURL(/\/sample-kit\/$/);
  await page.goto("/");
  await page.getByRole("link", { name: "See all projects" }).click();
  await expect(page).toHaveURL(/\/projects\/$/);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the catalogue and the other language stay reachable", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: "See all projects" })).toBeVisible();
    const menu = page.locator(".bar .language-menu");
    await menu.locator("summary").click();
    await menu.getByRole("link", { name: "Español" }).click();
    await expect(page).toHaveURL(/\/es\/$/);
  });
});
