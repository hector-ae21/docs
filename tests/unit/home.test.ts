import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { otherGroup, projectGroups } from "../../src/data/home.ts";
import { generate } from "../../tools/lib/generate.ts";
import { destinations, featuredProducts, groupProducts, latestReleases, releaseOf } from "../../tools/lib/home.ts";
import type { Page } from "../../types/check.ts";
import type { ProductSource } from "../../types/contract.ts";
import type { SiteProduct } from "../../types/manifest.ts";

const fixture = fileURLToPath(new URL("../fixtures/sources/sample-kit", import.meta.url));
const temporary: string[] = [];
after(() => temporary.forEach((folder) => rmSync(folder, { recursive: true, force: true })));

function folder(): string {
  const path = mkdtempSync(join(tmpdir(), "docs-home-"));
  temporary.push(path);
  return path;
}

/** A build of copies of one fixture, spread over the known groups and an unknown one. */
function catalogue(count: number): SiteProduct[] {
  const sources = folder();
  const groups = [...projectGroups.map((group) => group.id), "unknown"];
  const products: ProductSource[] = Array.from({ length: count }, (_, index) => {
    const slug = `demo-${index + 1}`;
    cpSync(fixture, join(sources, slug), { recursive: true });
    const config = join(sources, slug, "docs/docs.json");
    writeFileSync(config, readFileSync(config, "utf8").replace('"sample-kit"', `"${slug}"`));
    return { repo: `example/${slug}`, versions: [], group: groups[index % groups.length]! };
  });
  return generate({ portal: folder(), products, sources }).products;
}

for (const count of [1, 5, 40]) {
  test(`the home page holds ${count} projects`, () => {
    const products = catalogue(count);
    const grouped = groupProducts(products, projectGroups, otherGroup);
    assert.equal(grouped.flatMap((entry) => entry.products).length, count);
    assert.ok(grouped.every((entry) => entry.products.length > 0));
    assert.equal(featuredProducts(products, ["example/demo-1", "example/missing"]).length, 1);
    assert.equal(featuredProducts(products, []).length, Math.min(count, 6));
    assert.equal(latestReleases(products).length, Math.min(count, 5));
  });
}

test("a project of an unknown group falls into the last one", () => {
  const grouped = groupProducts(catalogue(5), projectGroups, otherGroup);
  assert.deepEqual(
    grouped.map((entry) => [entry.group.id, entry.products.map((product) => product.slug)]),
    [
      ["policy", ["demo-1", "demo-5"]],
      ["agents", ["demo-2"]],
      ["libraries", ["demo-3"]],
      ["other", ["demo-4"]],
    ],
  );
});

test("the latest releases are ordered by date, and those without one come last", () => {
  const [first, second, third] = catalogue(3) as [SiteProduct, SiteProduct, SiteProduct];
  second.release = { date: "2026-01-02" };
  third.release = { date: "2026-03-04" };
  assert.deepEqual(latestReleases([first, second, third]), [third, second, first]);
});

test("a destination must exist, unless its project is not part of the build", () => {
  const products = catalogue(1);
  const label = { en: "Guide", es: "Guía" };
  assert.equal(destinations([{ repo: "example/demo-1", page: "guide", label }], products).length, 1);
  assert.equal(destinations([{ repo: "example/absent", page: "gone", label }], products).length, 0);
  assert.throws(() => destinations([{ repo: "example/demo-1", page: "gone", label }], products), /does not exist/);
});

test("a release date is read only when it is written beside the version", () => {
  const page = (id: string, body: string): Page => ({ id, body, language: "en", path: `en/${id}.md`, data: {} }) as unknown as Page;
  const of = (body: string): string | undefined => releaseOf([page("releases/changelog", body)], "1.2.0").date;
  assert.equal(of("## [1.2.0] - 2026-02-03"), "2026-02-03");
  assert.equal(of("| `1.2.0` | 2026-02-03 |"), "2026-02-03");
  assert.equal(of("## 1.1.0 - 2025-01-01\n\n## 1.2.0\n\nOut since 2026-02-03."), undefined);
  assert.deepEqual(releaseOf([page("pro/versions", "### 2.0.1\n")], "1.2.0"), { pro: { version: "2.0.1", page: "pro/versions" } });
});
