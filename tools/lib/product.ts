import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse as parseYaml } from "yaml";
import type { Page, Problem, Product } from "../../types/check.ts";
import type { FrontMatter, Language, ProductConfig } from "../../types/contract.ts";
import { anchors, parseMarkdown } from "./markdown.ts";
import { languages, slashes } from "./paths.ts";

/** Splits the front matter from the body of a Markdown file. */
export function frontMatter(source: string): { data: unknown; body: string; offset: number } {
  const text = source.replace(/^\uFEFF/, "").replaceAll("\r\n", "\n");
  const match = /^---\n([\s\S]*?)\n?---(?:\n|$)/.exec(text);
  if (!match) return { data: undefined, body: text, offset: 0 };
  return {
    data: parseYaml(match[1]!),
    body: text.slice(match[0].length),
    offset: match[0].split("\n").length - 1,
  };
}

/** The version declared by `package.json`, or by the file that `versionFile` names. */
export function readVersion(root: string, versionFile = "package.json"): string | undefined {
  const file = join(root, versionFile);
  if (!existsSync(file)) return undefined;
  const text = readFileSync(file, "utf8");
  const version = versionFile.endsWith(".json") ? (JSON.parse(text) as { version?: string }).version : text.trim();
  return /^\d+\.\d+\.\d+/.test(version ?? "") ? version : undefined;
}

function markdownFiles(folder: string): string[] {
  if (!existsSync(folder)) return [];
  return readdirSync(folder, { recursive: true, encoding: "utf8" })
    .map(slashes)
    .filter((path) => path.endsWith(".md"))
    .sort();
}

function readPage(docs: string, language: Language, path: string, problems: Problem[]): Page | undefined {
  const file = `${language}/${path}`;
  let parsed;
  try {
    parsed = frontMatter(readFileSync(join(docs, file), "utf8"));
  } catch (error) {
    problems.push({ file: `docs/${file}`, message: `front matter is not valid YAML: ${(error as Error).message.split("\n")[0]}` });
    return undefined;
  }
  const tree = parseMarkdown(parsed.body);
  return {
    language,
    id: path.slice(0, -".md".length),
    path: file,
    data: (parsed.data ?? {}) as FrontMatter,
    body: parsed.body,
    offset: parsed.offset,
    tree,
    anchors: anchors(tree),
  };
}

/**
 * Reads the documentation of a product. Problems that stop it from being read are added to
 * `problems`; the content itself is judged by the checks.
 */
export function loadProduct(root: string, problems: Problem[]): Product | undefined {
  const docs = join(root, "docs");
  const file = join(docs, "docs.json");
  if (!existsSync(file)) {
    problems.push({ file: "docs/docs.json", message: "file not found" });
    return undefined;
  }
  let config: ProductConfig;
  try {
    config = JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, "")) as ProductConfig;
  } catch (error) {
    problems.push({ file: "docs/docs.json", message: `invalid JSON: ${(error as Error).message}` });
    return undefined;
  }
  const version = readVersion(root, config.versionFile);
  if (!version) {
    problems.push({ file: config.versionFile ?? "package.json", message: "no version such as 1.2.3 could be read" });
  }
  const pages = languages.flatMap((language) =>
    markdownFiles(join(docs, language)).flatMap((path) => readPage(docs, language, path, problems) ?? []),
  );
  return { root, docs, config, version: version ?? "0.0.0", pages };
}
