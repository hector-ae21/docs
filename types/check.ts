import type { Root } from "mdast";
import type { FrontMatter, Language, ProductConfig } from "./contract.ts";

export interface Problem {
  /** Path relative to the folder that holds `docs/`, with forward slashes. */
  file: string;
  line?: number;
  message: string;
}

/** A parsed Markdown page. */
export interface Page {
  language: Language;
  /** Path without language and extension, such as `guides/index`. */
  id: string;
  /** Path relative to `docs/`, such as `en/guides/index.md`. */
  path: string;
  data: FrontMatter;
  body: string;
  /** Lines taken by the front matter, to report positions of the file. */
  offset: number;
  tree: Root;
  /** Every address a link can point at inside the page. */
  anchors: Set<string>;
}

export interface Product {
  /** Folder that holds `docs/`. */
  root: string;
  docs: string;
  config: ProductConfig;
  version: string;
  pages: Page[];
}

export type Link =
  | { kind: "external"; url: string }
  | { kind: "page"; language: Language; id: string; anchor: string }
  | { kind: "file"; path: string; anchor: string }
  | { kind: "repository"; path: string; anchor: string; directory: boolean }
  | { kind: "broken"; reason: string };
