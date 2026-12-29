import { existsSync, readFileSync } from "node:fs";
import { join, posix } from "node:path";
import type { Nodes, Root } from "mdast";
import type { Page, Problem, Product } from "../../types/check.ts";
import type { NavItem, ThemeColors } from "../../types/contract.ts";
import { hasIcon } from "./icons.ts";
import { resolveLink } from "./links.ts";
import { headings, marker, textOf, walk } from "./markdown.ts";
import { buildMenu, menuOrder } from "./menu.ts";
import { languages } from "./paths.ts";
import { loadProduct } from "./product.ts";

type Report = (node: Nodes | undefined, message: string) => void;

const frontKeys = ["title", "description", "nav", "hero", "actions", "facts", "badge", "since"];

function checkFrontMatter(page: Page, ids: Set<string>, report: Report): void {
  const data = page.data as unknown as Record<string, unknown>;
  for (const key of ["title", "description"]) {
    if (typeof data[key] !== "string" || !data[key]) report(undefined, `front matter needs "${key}"`);
  }
  for (const key of Object.keys(data)) {
    if (!frontKeys.includes(key)) report(undefined, `unknown front matter key "${key}"`);
  }
  if (data["badge"] !== undefined && data["badge"] !== "pro" && data["badge"] !== "free") {
    report(undefined, '"badge" must be "pro" or "free"');
  }
  for (const key of ["nav", "since"]) {
    if (data[key] !== undefined && typeof data[key] !== "string") report(undefined, `"${key}" must be text, in quotes if it looks like a number`);
  }
  if (page.id !== "index") {
    for (const key of ["hero", "actions", "facts"]) {
      if (data[key] !== undefined) report(undefined, `"${key}" belongs to the index of the product only`);
    }
    return;
  }
  const { hero, actions = [], facts = [] } = page.data;
  if (hero && !(["eyebrow", "title", "highlight", "lead"] as const).every((key) => typeof hero[key] === "string")) {
    report(undefined, '"hero" needs eyebrow, title, highlight and lead');
  }
  if (!Array.isArray(actions) || !actions.every((action) => action?.label && action.page)) {
    report(undefined, 'every item of "actions" needs label and page');
  } else {
    for (const action of actions) if (!ids.has(action.page)) report(undefined, `action page "${action.page}" does not exist`);
  }
  if (!Array.isArray(facts) || !facts.every((fact) => fact?.value !== undefined && fact.label)) {
    report(undefined, 'every item of "facts" needs value and label');
  }
}

const allowedTags: Record<string, string[]> = {
  a: ["id"],
  details: ["open"],
  summary: [],
  picture: [],
  source: ["media", "srcset", "type"],
  img: ["src", "alt", "width", "height"],
};

function checkHtml(value: string, report: (message: string) => void): void {
  const markup = value.replace(/<!--[\s\S]*?-->/g, "");
  for (const [, closing, tag, attributes] of markup.matchAll(/<(\/?)([a-zA-Z][\w-]*)([^>]*)>/g)) {
    const name = tag!.toLowerCase();
    const allowed = allowedTags[name];
    if (!allowed || (name === "img" && !markup.includes("<picture"))) {
      report(`HTML <${name}> is not allowed`);
    } else if (!closing) {
      for (const [, attribute] of attributes!.matchAll(/([\w-]+)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>/]+))?/g)) {
        if (!allowed.includes(attribute!)) report(`attribute "${attribute}" is not allowed in <${name}>`);
      }
    }
  }
}

const forbiddenText: [RegExp, string][] = [
  [/\{\s*(?::|[.#][A-Za-z]|target=|download\b)[^}\n]*\}/, "attribute lists {...} are not allowed"],
  [/(?<![\w/:]):[a-z][a-z0-9_+-]*:(?![\w/:])/, "icons and emoji codes :name: are not allowed"],
  [/--8<--/, "snippets are not allowed"],
  [/^(?:!!!|\?\?\?\+?)\s/m, "admonitions of other tools are not allowed, use > [!NOTE]"],
  [/^===\s+"/m, "tabs of other tools are not allowed, use <!-- tabs -->"],
];

function checkSyntax(tree: Root, report: Report): void {
  walk(tree, (node) => {
    if (node.type === "html") checkHtml(node.value, (message) => report(node, message));
    if (node.type === "text") {
      for (const [pattern, message] of forbiddenText) if (pattern.test(node.value)) report(node, message);
    }
    if (node.type === "heading" && node.depth === 1) report(node, "the body must not have a level 1 heading, the portal renders the title");
  });
}

interface Block {
  name: string;
  node: Nodes;
  content: Nodes[];
}

function checkBlock({ name, node, content }: Block, report: Report): void {
  if (name === "tabs") {
    if (!(content[0]?.type === "heading" && content[0].depth === 4)) report(node, 'a tabs block must start with a "#### Title" heading');
    return;
  }
  const [list, ...rest] = content;
  if (list?.type !== "list" || rest.length > 0) return report(node, "a cards block holds exactly one list");
  for (const item of list.children) {
    const first = item.children[0];
    const strong = first?.type === "paragraph" ? first.children[0] : undefined;
    if (!(strong?.type === "strong" && strong.children[0]?.type === "link")) report(item, "every card starts with **[Title](link.md)**");
  }
}

function checkBlocks(tree: Root, report: Report): void {
  const scan = (parent: Extract<Nodes, { children: unknown[] }>): void => {
    const open: Block[] = [];
    for (const child of parent.children as Nodes[]) {
      const mark = marker(child);
      if (mark && !mark.closing) {
        for (const option of mark.options) {
          if (mark.name !== "cards" || (option !== "two" && option !== "steps")) report(child, `unknown option "${option}"`);
        }
        open.push({ name: mark.name, node: child, content: [] });
      } else if (mark) {
        if (open.at(-1)?.name !== mark.name) report(child, `"/${mark.name}" closes nothing`);
        else checkBlock(open.pop()!, report);
      } else {
        open.at(-1)?.content.push(child);
        if ("children" in child) scan(child as Extract<Nodes, { children: unknown[] }>);
      }
    }
    for (const block of open) report(block.node, `the "${block.name}" block is never closed`);
  };
  scan(tree);
}

function checkTargets(product: Product, page: Page, report: Report): void {
  const check = (node: Nodes, url: string, image: boolean): void => {
    const link = resolveLink(product.root, page.path, url);
    if (link.kind === "broken") return report(node, `${image ? "image" : "link"} "${url}": ${link.reason}`);
    if (image && !(link.kind === "file" && link.path.startsWith("_assets/"))) {
      return report(node, `image "${url}" must be a file of docs/_assets`);
    }
    if (link.kind === "page") {
      const target = product.pages.find((other) => other.language === link.language && other.id === link.id);
      if (link.anchor && target && !target.anchors.has(link.anchor)) {
        report(node, `link "${url}": there is no anchor "#${link.anchor}" in docs/${target.path}`);
      }
    }
  };
  walk(page.tree, (node) => {
    if (node.type === "link" || node.type === "definition") check(node, node.url, false);
    if (node.type === "image") check(node, node.url, true);
    if (node.type === "html") {
      for (const [, url] of node.value.matchAll(/<(?:img|source)\b[^>]*?\s(?:src|srcset)="([^"]*)"/g)) check(node, url!, true);
    }
    if (node.type === "code") {
      const file = /(?:^|\s)file="([^"]*)"/.exec(node.meta ?? "")?.[1];
      if (file === undefined) return;
      const path = posix.normalize(file);
      const full = join(product.docs, path);
      if (!path.startsWith("_examples/") || !existsSync(full)) return report(node, `file="${file}" is not a file of docs/_examples`);
      const normal = (text: string): string => text.replaceAll("\r\n", "\n").replace(/\n+$/, "");
      if (normal(readFileSync(full, "utf8")) !== normal(node.value)) report(node, `the block differs from docs/${path}`);
    }
  });
}

const hex = /^#(?:[\da-f]{3}|[\da-f]{6})$/i;

function checkConfig(product: Product, add: (message: string) => void): void {
  const { config } = product;
  if (!/^[a-z0-9]+(?:[-_][a-z0-9]+)*$/.test(config.slug ?? "") || ["es", "pagefind", "_files", "404", "projects", "proyectos"].includes(config.slug)) {
    add('"slug" must be a lowercase name that the portal does not use');
  }
  if (!config.title) add('"title" is required');
  if (!config.summary?.en || !config.summary.es) add('"summary" is required in en and es');
  if (!config.brand?.mark || !existsSync(join(product.docs, "_assets", config.brand.mark))) {
    add('"brand.mark" must name a file of docs/_assets');
  }
  const colors: (keyof ThemeColors)[] = ["accent", "accentSoft", "highlight", "warm"];
  for (const scheme of ["light", "dark"] as const) {
    for (const color of colors) {
      if (!hex.test(config.theme?.[scheme]?.[color] ?? "")) add(`"theme.${scheme}.${color}" must be a hex color`);
    }
  }
  const gradient = config.theme?.gradient;
  if (!Array.isArray(gradient) || gradient.length !== 3 || !gradient.every((color) => hex.test(color))) {
    add('"theme.gradient" must hold three hex colors');
  }
  if (!Array.isArray(config.nav)) add('"nav" must be a list');
}

function checkNavShape(items: NavItem[], add: (message: string) => void): boolean {
  let sound = true;
  for (const item of items) {
    if (typeof item === "string") continue;
    if (!item?.label?.en || !item.label.es || !Array.isArray(item.items)) {
      add('every group of "nav" needs a label in en and es and a list of items');
      sound = false;
      continue;
    }
    if (item.icon && !hasIcon(item.icon)) add(`unknown icon "${item.icon}" (names of lucide.dev)`);
    sound = checkNavShape(item.items, add) && sound;
  }
  return sound;
}

function checkPages(product: Product, problems: Problem[]): void {
  const add = (message: string): void => void problems.push({ file: "docs/docs.json", message });
  checkConfig(product, add);
  const ids = new Set(product.pages.map((page) => page.id));
  const has = (language: string, id: string): boolean => product.pages.some((page) => page.language === language && page.id === id);
  if (!has("en", "index")) problems.push({ file: "docs/en/index.md", message: "the index of the product is required" });
  for (const id of ids) {
    for (const language of languages) {
      if (!has(language, id)) problems.push({ file: `docs/${language}/${id}.md`, message: "missing: en and es need the same pages" });
    }
  }
  if (Array.isArray(product.config.nav) && checkNavShape(product.config.nav, add)) {
    const listed = menuOrder(buildMenu(product.config.nav, product.pages));
    for (const id of listed) if (!ids.has(id)) add(`"nav" names the page "${id}", which does not exist`);
    for (const id of new Set(listed.filter((id, at) => listed.indexOf(id) !== at))) add(`"nav" names the page "${id}" twice`);
    for (const id of ids) if (!listed.includes(id)) add(`the page "${id}" is not in "nav"`);
  }
  for (const [from, to] of Object.entries(product.config.redirects ?? {})) {
    if (ids.has(from)) add(`redirect "${from}" hides an existing page`);
    if (!ids.has(to)) add(`redirect "${from}" points at "${to}", which does not exist`);
  }
}

/** Runs every check of the contract over a folder that holds `docs/`. */
export function checkProduct(root: string): { product?: Product; problems: Problem[] } {
  const problems: Problem[] = [];
  const product = loadProduct(root, problems);
  if (!product) return { problems };
  checkPages(product, problems);
  const ids = new Set(product.pages.map((page) => page.id));
  for (const page of product.pages) {
    const report: Report = (node, message) =>
      void problems.push({
        file: `docs/${page.path}`,
        line: node?.position ? node.position.start.line + page.offset : 1,
        message,
      });
    if (/(^|\/)open-questions/.test(page.id) || /open questions|preguntas abiertas|cuestiones abiertas/i.test(page.data.title ?? "")) {
      report(undefined, "pages of open questions are not published");
    }
    checkFrontMatter(page, ids, report);
    checkSyntax(page.tree, report);
    checkBlocks(page.tree, report);
    checkTargets(product, page, report);
    for (const { node, anchor } of headings(page.tree)) {
      if (!anchor && !textOf(node).trim()) report(node, "empty heading");
    }
  }
  return { product, problems };
}

export function formatProblem({ file, line, message }: Problem): string {
  return `${file}${line ? `:${line}` : ""}  ${message}`;
}
