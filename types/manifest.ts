import type { Language, Localized, Theme } from "./contract.ts";
import type { Release } from "./home.ts";

export interface MenuNode {
  label: Localized;
  icon?: string;
  /** Page id; absent in a group without a page of its own. */
  page?: string;
  items: MenuNode[];
}

export interface Version {
  version: string;
  major: number;
  current: boolean;
  /** Path of the version after the language, such as `kitsuform` or `kitsuform/v0`. */
  prefix: string;
  menu: MenuNode[];
  /** Page ids of this version. */
  pages: string[];
}

export interface SiteProduct {
  slug: string;
  title: string;
  summary: Localized;
  repo: string;
  package?: string;
  mark: string;
  theme: Theme;
  group?: string;
  install?: string;
  release: Release;
  versions: Version[];
}

export interface Manifest {
  products: SiteProduct[];
}

/** Where a generated page comes from, keyed by its path under `src/content/docs`. */
export interface SourceFile {
  /** Folder that holds `docs/`. */
  root: string;
  repo: string;
  /** Branch of the version, which links to files outside `docs/` point at. */
  branch: string;
  /** Path relative to `docs/`. */
  path: string;
  language: Language;
  prefix: string;
}

export type SourceFiles = Record<string, SourceFile>;

/** Data each generated page carries in its front matter. */
export interface PortalData {
  product: string;
  major: number;
  page: string;
  badge?: "pro" | "free" | undefined;
  since?: string | undefined;
  hero?: { eyebrow: string; title: string; highlight: string; lead: string } | undefined;
  actions?: { label: string; href: string; primary: boolean }[] | undefined;
  facts?: { value: string; label: string }[] | undefined;
}
