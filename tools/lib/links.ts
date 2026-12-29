import { existsSync, statSync } from "node:fs";
import { join, posix } from "node:path";
import type { Link } from "../../types/check.ts";
import type { ProductSource } from "../../types/contract.ts";

/**
 * Says what a relative link of a page means, the way GitHub reads it.
 *
 * @param root Folder that holds `docs/`.
 * @param from Path of the page relative to `docs/`.
 * @param url Target exactly as written.
 */
export function resolveLink(root: string, from: string, url: string): Link {
  if (/^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith("//")) return { kind: "external", url };
  const hash = url.indexOf("#");
  const anchor = hash === -1 ? "" : safeDecode(url.slice(hash + 1));
  const target = safeDecode((hash === -1 ? url : url.slice(0, hash)).split("?")[0] ?? "");
  if (target.startsWith("/")) return { kind: "broken", reason: "absolute paths are not allowed, write a relative link" };
  const path = target === "" ? posix.join("docs", from) : posix.join("docs", posix.dirname(from), target);
  if (path === ".." || path.startsWith("../")) return { kind: "broken", reason: "the link leaves the repository" };
  const inside = path.startsWith("docs/") ? path.slice("docs/".length) : undefined;
  const file = join(root, path);
  if (!existsSync(file)) return { kind: "broken", reason: `${path} does not exist` };
  const directory = statSync(file).isDirectory();
  if (inside !== undefined) {
    const page = /^(en|es)\/(.+)\.md$/.exec(inside);
    if (page) return { kind: "page", language: page[1] === "es" ? "es" : "en", id: page[2]!, anchor };
    if (/^(_assets|_examples)\//.test(inside) && !directory) return { kind: "file", path: inside, anchor };
  }
  return { kind: "repository", path: path === "." ? "" : path.replace(/\/$/, ""), anchor, directory };
}

/**
 * Whether an address of the site leads into a listed product that the build does not contain.
 * The slug of such a product is taken to be its repository name without the `ai_` prefix.
 *
 * @param pathname Path of the address, with or without the language segment.
 * @param listed Every product of the site.
 * @param built Says whether the build contains the product with that slug.
 */
export function leadsOutsideBuild(pathname: string, listed: readonly ProductSource[], built: (slug: string) => boolean): boolean {
  const [first, second] = pathname.split("/").filter(Boolean);
  const slug = first === "es" ? second : first;
  if (slug === undefined || !listed.some(({ repo }) => repo.split("/")[1]?.replace(/^ai_/, "") === slug)) return false;
  return !built(slug);
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Address on GitHub of a file of the repository. */
export function repositoryAddress(repo: string, branch: string, path: string, directory: boolean, anchor: string): string {
  const base = `https://github.com/${repo}/${directory ? "tree" : "blob"}/${branch}`;
  return `${base}${path ? `/${path}` : ""}${anchor ? `#${anchor}` : ""}`;
}
