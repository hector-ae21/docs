import type { Page } from "../../types/check.ts";
import type { Destination, ProjectGroup, Release } from "../../types/home.ts";
import type { SiteProduct } from "../../types/manifest.ts";

const CHANGELOGS = ["releases/changelog", "project/changelog", "releases/index"];
const PRO_CHANGELOG = "pro/versions";

/** Cards a group shows on the home page before it links to the full list. */
export const GROUP_LIMIT = 6;
/** Largest group that still gets one wide panel for each project. */
export const PANEL_LIMIT = 2;
/** Products the drawing of the home page has room for. */
export const FEATURED_LIMIT = 6;
/** Releases the home page lists. */
export const LATEST_LIMIT = 5;

/** Reads the changelog of a product. A date is given only when it is written beside the version. */
export function releaseOf(pages: Page[], version: string): Release {
  const body = (id: string): string | undefined => pages.find((page) => page.language === "en" && page.id === id)?.body;
  const page = CHANGELOGS.find((id) => body(id) !== undefined);
  const escaped = version.replaceAll(".", "\\.");
  const written = new RegExp(
    `^(?:#{2,3}\\s+\\[?v?${escaped}\\]?\\s*(?:[-\\u2013\\u2014]|\\()|\\|\\s*\`?v?${escaped}\`?\\s*\\|)\\s*(\\d{4}-\\d{2}-\\d{2})`,
    "m",
  );
  const date = page ? written.exec(body(page)!)?.[1] : undefined;
  const pro = /^###\s+(\d+\.\d+\.\d+)/m.exec(body(PRO_CHANGELOG) ?? "")?.[1];
  return {
    ...(page && { page }),
    ...(date && { date }),
    ...(pro && { pro: { version: pro, page: PRO_CHANGELOG } }),
  };
}

export interface GroupedProducts {
  group: ProjectGroup;
  products: SiteProduct[];
}

/**
 * Products under their groups, in the order of the groups and then of the products. Those of no
 * group or of an unknown one go to `other`; empty groups are left out.
 */
export function groupProducts(products: SiteProduct[], groups: ProjectGroup[], other: ProjectGroup): GroupedProducts[] {
  const known = new Set(groups.map((group) => group.id));
  return [...groups, other]
    .map((group) => ({
      group,
      products: products.filter((product) => (known.has(product.group ?? "") ? product.group : other.id) === group.id),
    }))
    .filter((entry) => entry.products.length > 0);
}

/** The products of the drawing: the featured ones that are part of the build, else the first ones. */
export function featuredProducts(products: SiteProduct[], featured: string[]): SiteProduct[] {
  const chosen = featured.flatMap((repo) => products.find((product) => product.repo === repo) ?? []);
  return (chosen.length > 0 ? chosen : products).slice(0, FEATURED_LIMIT);
}

/** The most recently released products; those whose changelog gives no date come last. */
export function latestReleases(products: SiteProduct[]): SiteProduct[] {
  return [...products].sort((a, b) => (b.release.date ?? "").localeCompare(a.release.date ?? "")).slice(0, LATEST_LIMIT);
}

/**
 * The destinations whose product is part of this build. Throws when such a product no longer has
 * the page, so that a broken link stops the build.
 */
export function destinations(list: Destination[], products: SiteProduct[]): (Destination & { product: SiteProduct })[] {
  return list.flatMap((destination) => {
    const product = products.find((item) => item.repo === destination.repo);
    if (!product) return [];
    if (!product.versions.some((version) => version.current && version.pages.includes(destination.page))) {
      throw new Error(`The home page links "${destination.page}" of ${destination.repo}, which does not exist`);
    }
    return [{ ...destination, product }];
  });
}
