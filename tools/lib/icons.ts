import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const icons = join(dirname(createRequire(import.meta.url).resolve("lucide-static/package.json")), "icons");

export function hasIcon(name: string): boolean {
  return /^[a-z0-9-]+$/.test(name) && existsSync(join(icons, `${name}.svg`));
}

/** The GitHub mark, which the icon set does not include. */
export const githubSvg =
  '<svg aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65S8.93 17.38 9 18v4"/><path d="M9 18c-4.51 2-5-2-7-2"/></svg>';

const brand = (shapes: string): string =>
  `<svg aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${shapes}</svg>`;

/** Marks of the sites the owner is on, which the icon set does not include. */
export const brands: Record<string, string> = {
  github: githubSvg,
  npm: brand('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M8 17V8h8v9M12 8v9"/>'),
  linkedin: brand('<path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z"/><rect width="4" height="12" x="2" y="9"/><circle cx="4" cy="4" r="2"/>'),
  orcid: brand('<circle cx="12" cy="12" r="10"/><path d="M8 10v7M8 7v.01M12 8v9h2a4.5 4.5 0 0 0 0-9z"/>'),
};

/** The inline SVG of a Lucide icon, hidden from assistive technology. */
export function iconSvg(name: string): string {
  const svg = readFileSync(join(icons, `${name}.svg`), "utf8");
  return svg
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/\s+class="[^"]*"/, "")
    .replace("<svg", '<svg aria-hidden="true" focusable="false"')
    .trim();
}
