import type { Heading, Html, Nodes, Paragraph, Root } from "mdast";
import GithubSlugger from "github-slugger";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";

const parser = unified().use(remarkParse).use(remarkGfm);

export function parseMarkdown(body: string): Root {
  return parser.parse(body);
}

/** Visits a tree in document order. */
export function walk(node: Nodes, visit: (node: Nodes) => void): void {
  visit(node);
  if ("children" in node) for (const child of node.children) walk(child, visit);
}

export function textOf(node: Nodes): string {
  if (node.type === "image" || node.type === "html") return "";
  if ("value" in node) return node.value;
  return "children" in node ? node.children.map(textOf).join("") : "";
}

/** The comment that opens or closes a block of the portal. */
export function marker(node: Nodes): { name: "tabs" | "cards"; closing: boolean; options: string[] } | undefined {
  if (node.type !== "html") return undefined;
  const match = /^<!--\s*(\/?)(tabs|cards)((?:\s+[a-z]+)*)\s*-->$/.exec(node.value.trim());
  if (!match) return undefined;
  return {
    closing: match[1] === "/",
    name: match[2] === "tabs" ? "tabs" : "cards",
    options: match[3]!.trim().split(/\s+/).filter(Boolean),
  };
}

/** The id of an `<a id="name"></a>` that stands alone on its line. */
export function anchorOf(node: Nodes): string | undefined {
  const raw =
    node.type === "html"
      ? (node as Html).value
      : node.type === "paragraph" && (node as Paragraph).children.every((child) => child.type === "html")
        ? (node as Paragraph).children.map((child) => (child as Html).value).join("")
        : undefined;
  return raw === undefined ? undefined : /^<a id="([^"\s]+)">\s*<\/a>$/.exec(raw.trim())?.[1];
}

export interface HeadingAnchor {
  node: Heading;
  anchor?: string;
  /** The node that wrote the anchor. */
  source?: Nodes;
}

/**
 * Pairs every heading with its explicit anchor and leaves out the titles of tabs, which the portal
 * shows as tabs and not as headings.
 */
export function headings(tree: Root): HeadingAnchor[] {
  const found: HeadingAnchor[] = [];
  const scan = (parent: Extract<Nodes, { children: unknown[] }>): void => {
    let tabs = 0;
    let pending: { anchor: string; source: Nodes } | undefined;
    for (const child of parent.children as Nodes[]) {
      const mark = marker(child);
      if (mark?.name === "tabs") tabs += mark.closing ? -1 : 1;
      const anchor = anchorOf(child);
      if (anchor) {
        pending = { anchor, source: child };
        continue;
      }
      if (child.type === "heading" && !(tabs > 0 && child.depth === 4)) {
        found.push({ node: child, ...pending });
      } else if ("children" in child && child.type !== "heading") {
        scan(child as Extract<Nodes, { children: unknown[] }>);
      }
      pending = undefined;
    }
  };
  scan(tree);
  return found;
}

/** Every anchor of a page, with the automatic ones built as GitHub builds them. */
export function anchors(tree: Root): Set<string> {
  const slugger = new GithubSlugger();
  const found = new Set(headings(tree).map(({ node, anchor }) => anchor ?? slugger.slug(textOf(node))));
  walk(tree, (node) => {
    if (node.type !== "html") return;
    for (const [, id] of node.value.matchAll(/<a id="([^"\s]+)">/g)) found.add(id!);
  });
  return found;
}
