import { existsSync, readFileSync } from "node:fs";
import { basename, join, posix } from "node:path";
import type { BlockContent, Blockquote, Code, Heading, Image, Nodes, Paragraph, PhrasingContent, Root, RootContent } from "mdast";
import type { SourceFile, SourceFiles } from "../../types/manifest.ts";
import { imageSize, localizedImage, svgBackground } from "../../tools/lib/images.ts";
import { repositoryAddress, resolveLink } from "../../tools/lib/links.ts";
import { headings, marker, textOf } from "../../tools/lib/markdown.ts";
import { address, fileAddress, slashes } from "../../tools/lib/paths.ts";
import { strings, type Strings } from "../i18n.ts";

type Properties = Record<string, string | boolean | number | string[]>;

interface Context {
  file: SourceFile;
  text: Strings;
  /** Anchors already given to a heading. */
  used: Set<Nodes>;
  /** Numbers the blocks of the page that need ids of their own. */
  next: () => number;
}

function element(name: string, properties: Properties, children: RootContent[]): Blockquote {
  return { type: "blockquote", data: { hName: name, hProperties: properties }, children: children as BlockContent[] };
}

function inline(name: string, properties: Properties, children: PhrasingContent[]): Paragraph {
  return { type: "paragraph", data: { hName: name, hProperties: properties }, children };
}

const word = (value: string): PhrasingContent => ({ type: "text", value });

/** Address on the site of a target written in Markdown. */
export function siteAddress(file: SourceFile, url: string): string {
  const link = resolveLink(file.root, file.path, url);
  if (link.kind === "page") return `${address(link.language, file.prefix, link.id)}${link.anchor ? `#${link.anchor}` : ""}`;
  if (link.kind === "file") return fileAddress(file.prefix, link.path);
  if (link.kind === "repository") return repositoryAddress(file.repo, file.branch, link.path, link.directory, link.anchor);
  return url;
}

/** Path on disk and address of an image, in the variant of the language of the page. */
function image(file: SourceFile, url: string): { disk: string; src: string } {
  const link = resolveLink(file.root, file.path, url);
  if (link.kind !== "file") return { disk: "", src: url };
  const disk = localizedImage(join(file.root, "docs", link.path), file.language);
  const path = posix.join(posix.dirname(link.path), basename(disk));
  return { disk, src: fileAddress(file.prefix, path) };
}

function rewriteImage(context: Context, node: Image): string {
  const { disk, src } = image(context.file, node.url);
  node.url = src;
  const size = disk ? imageSize(disk) : undefined;
  node.data = { ...node.data, hProperties: { loading: "lazy", decoding: "async", ...size } };
  return disk;
}

const escape = (value: string): string => value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");

/** A `<picture>` for the two color schemes becomes two images, shown by the theme of the site. */
function picture(context: Context, html: string): string {
  const attribute = (tag: string, name: string): string | undefined => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];
  const fallback = /<img\b[^>]*>/.exec(html)?.[0];
  if (!fallback) return html;
  const sources = [...html.matchAll(/<source\b[^>]*>/g)].map((match) => match[0]);
  const scheme = (name: string): string | undefined =>
    sources.map((tag) => (attribute(tag, "media")?.includes(name) ? attribute(tag, "srcset") : undefined)).find(Boolean);
  const base = attribute(fallback, "src") ?? "";
  const alt = escape(attribute(fallback, "alt") ?? "");
  const variants = [
    { theme: "light", url: scheme("light") ?? base },
    { theme: "dark", url: scheme("dark") ?? base },
  ];
  return variants
    .map(({ theme, url }) => {
      const { disk, src } = image(context.file, url);
      const size = disk ? imageSize(disk) : undefined;
      const sized = size ? ` width="${size.width}" height="${size.height}"` : "";
      return `<img class="only-${theme}" src="${src}" alt="${alt}"${sized} loading="lazy" decoding="async">`;
    })
    .join("");
}

const kinds = ["note", "tip", "important", "warning", "caution", "pro"] as const;

function alert(context: Context, node: Blockquote): void {
  const first = node.children[0];
  const start = first?.type === "paragraph" ? first.children[0] : undefined;
  if (first?.type !== "paragraph" || start?.type !== "text") return;
  const match = /^\[!([A-Z]+)\][ \t]*(?:\n|$)/.exec(start.value);
  const kind = kinds.find((name) => name === match?.[1]!.toLowerCase());
  if (!match || !kind) return;
  start.value = start.value.slice(match[0].length);
  if (!start.value) first.children.shift();
  if (first.children[0]?.type === "break") first.children.shift();
  if (first.children.length === 0) node.children.shift();
  let title: PhrasingContent[] = [word(context.text[kind])];
  const lead = node.children[0];
  if (lead?.type === "paragraph" && lead.children[0]?.type === "strong") {
    const [strong, after] = lead.children;
    if (!after || after.type === "break" || (after.type === "text" && after.value.startsWith("\n"))) {
      title = strong!.type === "strong" ? strong!.children : title;
      lead.children.shift();
      if (after?.type === "break") lead.children.shift();
      else if (after?.type === "text") after.value = after.value.slice(1);
      if (lead.children.length === 0) node.children.shift();
    }
  }
  node.data = { hName: "div", hProperties: { className: ["alert", `alert-${kind}`], role: "note" } };
  node.children.unshift(inline("p", { className: ["alert-title"] }, title));
}

function tabs(context: Context, content: RootContent[]): Blockquote {
  const group = context.next();
  const list: { title: string; content: RootContent[] }[] = [];
  for (const node of content) {
    if (node.type === "heading" && node.depth === 4) list.push({ title: textOf(node), content: [] });
    else list.at(-1)?.content.push(node);
  }
  const buttons = list.map(({ title }, at) =>
    inline(
      "button",
      {
        type: "button",
        role: "tab",
        id: `tab-${group}-${at}`,
        ariaControls: `panel-${group}-${at}`,
        ariaSelected: String(at === 0),
        tabIndex: at === 0 ? 0 : -1,
        dataTab: title,
      },
      [word(title)],
    ),
  );
  const panels = list.map(({ title, content: body }, at) =>
    element(
      "div",
      { className: ["tab-panel"], role: "tabpanel", id: `panel-${group}-${at}`, ariaLabelledBy: `tab-${group}-${at}` },
      [inline("p", { className: ["tab-title"] }, [word(title)]), ...body],
    ),
  );
  return element("div", { className: ["tabs"], dataTabs: true }, [
    element("div", { className: ["tab-list"], role: "tablist", ariaLabel: context.text.tabs, dataPagefindIgnore: true }, buttons),
    ...panels,
  ]);
}

function cards(content: RootContent[], options: string[]): RootContent[] {
  const list = content[0];
  if (list?.type !== "list") return content;
  const steps = options.includes("steps");
  list.ordered = steps;
  list.data = { hProperties: { className: ["cards", ...options.map((option) => `cards-${option}`)] } };
  return content;
}

function diagram(context: Context, node: Image): Blockquote | undefined {
  const link = resolveLink(context.file.root, context.file.path, node.url);
  const name = link.kind === "file" ? /^_assets\/diagrams\/([^/]+)\.svg$/.exec(link.path)?.[1] : undefined;
  if (!name) return undefined;
  const source = join(context.file.root, "docs/_assets/diagrams/sources", `${name}.puml`);
  const caption = node.alt ?? name;
  const background = svgBackground(rewriteImage(context, node));
  const drawing = element("div", { className: ["switch-drawing"], ...(background && { style: `--diagram:${background}` }) }, [
    { type: "paragraph", children: [{ type: "link", url: node.url, children: [node] }] },
  ]);
  if (!existsSync(source)) return element("div", { className: ["diagram"] }, [drawing]);
  const code: Code = {
    type: "code",
    lang: "txt",
    meta: `title="${name}.puml"`,
    value: readFileSync(source, "utf8").replaceAll("\r\n", "\n").trimEnd(),
  };
  const button = (view: string, label: string, pressed: boolean): Paragraph =>
    inline("button", { type: "button", dataView: view, ariaPressed: String(pressed) }, [word(label)]);
  return element("div", { className: ["diagram"], dataSwitch: true }, [
    element("div", { className: ["switch"], role: "group", ariaLabel: `${context.text.diagramView}: ${caption}`, dataPagefindIgnore: true }, [
      button("drawing", context.text.diagram, true),
      button("code", context.text.code, false),
    ]),
    drawing,
    element("div", { className: ["switch-code"], dataPagefindIgnore: true }, [code]),
  ]);
}

/** Adds the download link of a block that is a file of `_examples`. */
function example(context: Context, node: Code): RootContent[] {
  const path = /(?:^|\s)file="([^"]*)"/.exec(node.meta ?? "")?.[1];
  if (!path) return [node];
  const name = basename(path);
  if (!/(?:^|\s)title="/.test(node.meta!)) node.meta = `${node.meta} title="${name}"`;
  const link: Paragraph = {
    type: "paragraph",
    data: { hProperties: { className: ["example-download"] } },
    children: [
      {
        type: "link",
        url: fileAddress(context.file.prefix, posix.normalize(path)),
        data: { hProperties: { download: name } },
        children: [word(`${context.text.download} ${name}`)],
      },
    ],
  };
  return [node, link];
}

function transform(context: Context, parent: Extract<Nodes, { children: unknown[] }>): void {
  const source = parent.children as RootContent[];
  const output: RootContent[] = [];
  const open: { name: string; options: string[]; content: RootContent[] }[] = [];
  const push = (...nodes: RootContent[]): void => void (open.at(-1)?.content ?? output).push(...nodes);
  for (const node of source) {
    const mark = marker(node);
    if (mark) {
      if (!mark.closing) open.push({ name: mark.name, options: mark.options, content: [] });
      else {
        const block = open.pop();
        if (block) push(...(block.name === "tabs" ? [tabs(context, block.content)] : cards(block.content, block.options)));
      }
      continue;
    }
    if (context.used.has(node)) continue;
    if (node.type === "link" || node.type === "definition") node.url = siteAddress(context.file, node.url);
    if (node.type === "html" && node.value.includes("<picture")) node.value = picture(context, node.value);
    if (node.type === "table") node.align = node.align?.map(() => null) ?? null;
    if (node.type === "blockquote") alert(context, node);
    if (node.type === "paragraph" && node.children.length === 1 && node.children[0]!.type === "image") {
      const figure = diagram(context, node.children[0] as Image);
      if (figure) {
        push(figure);
        continue;
      }
    }
    if (node.type === "image") rewriteImage(context, node);
    if ("children" in node) transform(context, node);
    if (node.type === "code") push(...example(context, node));
    else push(node);
  }
  output.push(...open.flatMap((block) => block.content));
  parent.children = output as typeof parent.children;
}

/** Turns the Markdown of the contract into the markup of the portal. */
export function portalMarkdown(tree: Root, file: SourceFile): void {
  const used = new Set<Nodes>();
  for (const { node, anchor, source } of headings(tree)) {
    if (!anchor) continue;
    (node as Heading).data = { hProperties: { id: anchor } };
    used.add(source!);
  }
  let blocks = 0;
  transform({ file, used, text: strings[file.language], next: () => ++blocks }, tree);
}

const generated = "src/content/docs/";

let cache: { stamp: string; files: SourceFiles } | undefined;

function sourceFiles(root: string): SourceFiles {
  const text = readFileSync(join(root, "src/generated/files.json"), "utf8");
  if (cache?.stamp !== text) cache = { stamp: text, files: JSON.parse(text) as SourceFiles };
  return cache.files;
}

/** Remark plugin that applies {@link portalMarkdown} to the generated pages. */
export function remarkPortal() {
  return (tree: Root, file: { path?: string }): void => {
    const path = slashes(file.path ?? "");
    const at = path.lastIndexOf(generated);
    if (at === -1) return;
    const source = sourceFiles(path.slice(0, at))[path.slice(at + generated.length)];
    if (source) portalMarkdown(tree, source);
  };
}
