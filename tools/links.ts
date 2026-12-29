import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import products from "../products.json" with { type: "json" };
import { SITE_URL } from "../src/data/site.ts";
import { leadsOutsideBuild } from "./lib/links.ts";
import { slashes } from "./lib/paths.ts";

const dist = resolve(process.argv[2] ?? "dist");
const pages = readdirSync(dist, { recursive: true, encoding: "utf8" })
  .map(slashes)
  .filter((path) => path.endsWith(".html"));
const skippable = process.env["DOCS_PRODUCTS"] ? products : [];
const built = (slug: string): boolean => existsSync(join(dist, slug));
const ids = new Map<string, Set<string>>();

function idsOf(file: string): Set<string> {
  let found = ids.get(file);
  if (!found) {
    found = new Set([...readFileSync(file, "utf8").matchAll(/\sid="([^"]*)"/g)].map((match) => match[1]!));
    ids.set(file, found);
  }
  return found;
}

const decode = (value: string): string => value.replaceAll("&amp;", "&");
const problems: string[] = [];

for (const path of pages) {
  const html = readFileSync(join(dist, path), "utf8").replace(/<(script|style)\b([^>]*)>[\s\S]*?<\/\1>/g, "<$1$2></$1>");
  const base = new URL(`/${path.replace(/index\.html$/, "")}`, SITE_URL);
  for (const [tag, name] of html.matchAll(/<(a|link|script|img|source|iframe)\b[^>]*>/g)) {
    const metadata = name === "link" && /\srel="(canonical|alternate|sitemap)"/.test(tag);
    for (const [, attribute, raw] of tag.matchAll(/\s(href|src|srcset)="([^"]*)"/g)) {
      const value = decode(raw!);
      const url = new URL(value, base);
      if (url.origin !== new URL(SITE_URL).origin) {
        if (name !== "a" && !metadata && url.protocol !== "data:") problems.push(`${path}: ${attribute} loads another origin: ${value}`);
        continue;
      }
      let file = join(dist, decodeURIComponent(url.pathname));
      if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
      if (!existsSync(file)) {
        if (!leadsOutsideBuild(url.pathname, skippable, built)) problems.push(`${path}: broken link ${value}`);
      } else if (url.hash && file.endsWith(".html") && !idsOf(file).has(decodeURIComponent(url.hash.slice(1)))) {
        problems.push(`${path}: missing anchor ${value}`);
      }
    }
  }
}

for (const problem of problems.slice(0, 50)) console.error(problem);
if (problems.length > 0) {
  console.error(`${problems.length} problem(s) in ${pages.length} pages`);
  process.exit(1);
}
console.log(`${pages.length} pages, every internal link resolves`);
