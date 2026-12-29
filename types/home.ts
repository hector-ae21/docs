import type { Localized } from "./contract.ts";

/** How a group of one or two projects is laid out; larger groups share one grid. */
export type GroupLayout = "pair" | "rows" | "wide";

export interface ProjectGroup {
  id: string;
  name: Localized;
  intro: Localized;
  layout: GroupLayout;
}

/** A link of the home page to a page of a product. */
export interface Destination {
  repo: string;
  page: string;
  label: Localized;
}

/** A documentation site outside the portal. */
export interface ExternalSite {
  name: string;
  href: string;
  summary: Localized;
}

/** Where the latest release of a product is told, read from its own documentation. */
export interface Release {
  /** Page id of the changelog; absent when the product has none. */
  page?: string;
  /** Day of the current version as the changelog states it, such as `2026-12-29`. */
  date?: string;
  /** Latest Pro edition, for a product that has one. */
  pro?: { version: string; page: string };
}
