import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { stringify } from "yaml";
import type { Page, Product } from "../../types/check.ts";
import type { ProductSource } from "../../types/contract.ts";
import type { Manifest, PortalData, SiteProduct, SourceFiles, Version } from "../../types/manifest.ts";
import { checkProduct, formatProblem } from "./checks.ts";
import { releaseOf } from "./home.ts";
import { buildMenu, menuOrder } from "./menu.ts";
import { address, fileAddress } from "./paths.ts";
import { checkouts, lastUpdates, type Checkout } from "./sources.ts";

export interface Options {
  /** Folder of the portal. */
  portal: string;
  products: ProductSource[];
  sources: string | undefined;
}

interface Loaded {
  checkout: Checkout;
  product: Product;
}

function load(options: Options, source: ProductSource): Loaded[] {
  return checkouts(source, join(options.portal, ".cache"), options.sources).map((checkout) => {
    const { product, problems } = checkProduct(checkout.root);
    if (!product || problems.length > 0) {
      const list = problems.map(formatProblem).join("\n");
      throw new Error(`${checkout.repo} (${checkout.branch}) does not pass the checks:\n${list}`);
    }
    return { checkout, product };
  });
}

function portalData(page: Page, slug: string, major: number, prefix: string): PortalData {
  const { badge, since, hero, actions, facts } = page.data;
  return {
    product: slug,
    major,
    page: page.id,
    ...(badge && { badge }),
    ...(since && { since }),
    ...(hero && { hero }),
    ...(actions && {
      actions: actions.map(({ label, page: target, primary }) => ({
        label,
        href: address(page.language, prefix, target),
        primary: primary === true,
      })),
    }),
    ...(facts && { facts: facts.map(({ value, label }) => ({ value: String(value), label })) }),
  };
}

function writePages(options: Options, { checkout, product }: Loaded, version: Version, files: SourceFiles): void {
  const dates = lastUpdates(checkout.root);
  for (const page of product.pages) {
    const folder = page.language === "en" ? version.prefix : `${page.language}/${version.prefix}`;
    const target = `${folder}/${page.id}.md`;
    const date = dates.get(`docs/${page.path}`);
    const data = {
      title: page.data.title,
      description: page.data.description,
      editUrl: `https://github.com/${checkout.repo}/edit/${checkout.branch}/docs/${page.path}`,
      ...(date && { lastUpdated: new Date(date) }),
      ...(!version.current && { pagefind: false }),
      ...(page.id === "index" && { tableOfContents: false }),
      portal: portalData(page, product.config.slug, version.major, version.prefix),
    };
    const file = join(options.portal, "src/content/docs", target);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, `---\n${stringify(data)}---\n${page.body}`);
    files[target] = {
      root: checkout.root,
      repo: checkout.repo,
      branch: checkout.branch,
      path: page.path,
      language: page.language,
      prefix: version.prefix,
    };
  }
  for (const folder of ["_assets", "_examples"]) {
    const from = join(product.docs, folder);
    if (existsSync(from)) cpSync(from, join(options.portal, "public/_files", version.prefix, folder), { recursive: true });
  }
}

/** Reads every product and writes the Starlight content, the public files and the manifest. */
export function generate(options: Options): Manifest {
  const loaded = options.products.map((source) => load(options, source));
  for (const folder of ["src/content/docs", "public/_files", "src/generated"]) {
    rmSync(join(options.portal, folder), { recursive: true, force: true });
  }
  const files: SourceFiles = {};
  const products: SiteProduct[] = [];
  for (const [index, versions] of loaded.entries()) {
    const { repo, group, install } = options.products[index]!;
    if (group !== undefined && typeof group !== "string") throw new Error(`${repo}: "group" must be text`);
    if (install !== undefined && (typeof install !== "string" || install.includes("\n"))) {
      throw new Error(`${repo}: "install" must be one command`);
    }
    const [{ checkout, product }] = versions as [Loaded];
    const { slug } = product.config;
    if (products.some((other) => other.slug === slug)) throw new Error(`${checkout.repo}: the slug "${slug}" is used twice`);
    const list: Version[] = versions.map((entry) => {
      const major = Number.parseInt(entry.product.version, 10);
      const current = entry.checkout.current;
      const menu = buildMenu(entry.product.config.nav, entry.product.pages);
      return {
        version: entry.product.version,
        major,
        current,
        prefix: current ? slug : `${slug}/v${major}`,
        menu,
        pages: menuOrder(menu),
      };
    });
    if (new Set(list.map((version) => version.major)).size !== list.length) {
      throw new Error(`${checkout.repo}: two maintained versions share a major number`);
    }
    versions.forEach((entry, at) => writePages(options, entry, list[at]!, files));
    products.push({
      slug,
      title: product.config.title,
      summary: product.config.summary,
      repo: checkout.repo,
      ...(product.config.package && { package: product.config.package }),
      mark: fileAddress(slug, `_assets/${product.config.brand.mark}`),
      theme: product.config.theme,
      ...(group && { group }),
      ...(install && { install }),
      release: releaseOf(versions[0]!.product.pages, product.version),
      versions: list,
    });
  }
  const manifest: Manifest = { products };
  const redirects = Object.fromEntries(
    loaded.flatMap((versions, at) =>
      versions.flatMap((entry, index) =>
        Object.entries(entry.product.config.redirects ?? {}).flatMap(([from, to]) =>
          (["en", "es"] as const).map((language) => {
            const { prefix } = products[at]!.versions[index]!;
            return [address(language, prefix, from), address(language, prefix, to)];
          }),
        ),
      ),
    ),
  );
  const out = join(options.portal, "src/generated");
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "manifest.json"), JSON.stringify(manifest, null, 2));
  writeFileSync(join(out, "files.json"), JSON.stringify(files, null, 2));
  writeFileSync(join(out, "redirects.json"), JSON.stringify(redirects, null, 2));
  return manifest;
}
