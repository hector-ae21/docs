import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { checkProduct, formatProblem } from "../../tools/lib/checks.ts";
import { contrast } from "../../tools/lib/contrast.ts";
import { imageSize, localizedImage, svgBackground } from "../../tools/lib/images.ts";
import { leadsOutsideBuild, repositoryAddress, resolveLink } from "../../tools/lib/links.ts";
import { anchors, headings, parseMarkdown } from "../../tools/lib/markdown.ts";
import { buildMenu, menuOrder } from "../../tools/lib/menu.ts";
import { address, fileAddress } from "../../tools/lib/paths.ts";
import { frontMatter, readVersion } from "../../tools/lib/product.ts";

const fixture = fileURLToPath(new URL("../fixtures/sources/sample-tool", import.meta.url));
const temporary: string[] = [];
after(() => temporary.forEach((folder) => rmSync(folder, { recursive: true, force: true })));

function broken(change: (folder: string) => void): string[] {
  const folder = mkdtempSync(join(tmpdir(), "docs-"));
  temporary.push(folder);
  cpSync(fixture, folder, { recursive: true });
  change(folder);
  return checkProduct(folder).problems.map(formatProblem);
}

const edit = (folder: string, file: string, from: string, to: string): void => {
  const path = join(folder, file);
  const text = readFileSync(path, "utf8").replaceAll("\r\n", "\n");
  assert.ok(text.includes(from), `${from} in ${file}`);
  writeFileSync(path, text.replace(from, to));
};

const has = (problems: string[], text: string): void =>
  assert.ok(problems.some((problem) => problem.includes(text)), `"${text}" in ${JSON.stringify(problems)}`);

test("addresses", () => {
  assert.equal(address("en", "tool", "index"), "/tool/");
  assert.equal(address("es", "tool/v0", "guides/index"), "/es/tool/v0/guides/");
  assert.equal(fileAddress("tool", "_assets/a b.svg"), "/_files/tool/_assets/a%20b.svg");
  assert.equal(repositoryAddress("o/r", "main", "src/a.ts", false, "L1"), "https://github.com/o/r/blob/main/src/a.ts#L1");
});

test("links are read as GitHub reads them", () => {
  const from = "en/getting-started/install.md";
  assert.deepEqual(resolveLink(fixture, from, "configure.md#the-file"), {
    kind: "page",
    language: "en",
    id: "getting-started/configure",
    anchor: "the-file",
  });
  assert.equal(resolveLink(fixture, from, "../../_examples/minimal/sample.yml").kind, "file");
  assert.equal(resolveLink(fixture, from, "../../../README.md").kind, "repository");
  assert.equal(resolveLink(fixture, from, "missing.md").kind, "broken");
  assert.equal(resolveLink(fixture, from, "../../../../outside.md").kind, "broken");
  assert.equal(resolveLink(fixture, from, "https://example.com").kind, "external");
});

test("anchors follow GitHub, explicit ones included, tab titles left out", () => {
  const tree = parseMarkdown('## A `b` c\n\n## A b c\n\n<a id="own"></a>\n## Titulo\n\n<!-- tabs -->\n#### npm\n\nx\n<!-- /tabs -->\n');
  assert.deepEqual([...anchors(tree)], ["a-b-c", "a-b-c-1", "own"]);
});

test("an anchor inside a card is a target, and nested tab titles are not headings", () => {
  const cards = parseMarkdown('<!-- cards -->\n- **[A](a.md)**\n\n  <a id="in-card"></a>\n  Text.\n<!-- /cards -->\n');
  assert.ok(anchors(cards).has("in-card"));
  const nested = parseMarkdown("<!-- tabs -->\n#### a\n\n<!-- tabs -->\n#### b\n\nx\n<!-- /tabs -->\n\n#### c\n\ny\n<!-- /tabs -->\n");
  assert.deepEqual(headings(nested), []);
});

test("front matter and versions", () => {
  assert.deepEqual(frontMatter("---\ntitle: T\n---\nBody"), { data: { title: "T" }, body: "Body", offset: 3 });
  assert.equal(readVersion(fixture), "1.2.0");
  assert.equal(readVersion(fixture, "missing.json"), undefined);
});

test("menu order follows nav", () => {
  const menu = buildMenu(["index", { label: { en: "A", es: "A" }, page: "a/index", items: ["a/b"] }], []);
  assert.deepEqual(menuOrder(menu), ["index", "a/index", "a/b"]);
});

test("images keep their size and have variants by language", () => {
  const file = join(fixture, "docs/_assets/diagrams/flow.svg");
  assert.deepEqual(imageSize(file), { width: 320, height: 120 });
  assert.ok(localizedImage(file, "es").endsWith("flow-es.svg"));
  assert.equal(localizedImage(file, "en"), file);
  assert.equal(svgBackground(file), "#120A24");
});

test("the fixture passes the checks", () => {
  assert.deepEqual(checkProduct(fixture).problems, []);
});

test("problems name the file and the line", () => {
  const problems = broken((folder) => edit(folder, "docs/en/reference/commands.md", "## apply", "## apply\n\n[x](gone.md)"));
  has(problems, 'docs/en/reference/commands.md:17  link "gone.md"');
});

test("each rule of the contract is checked", () => {
  const cases: [string, string, string, string][] = [
    ["docs/en/reference/commands.md", "## apply", "# apply", "level 1 heading"],
    ["docs/en/reference/commands.md", "## apply", "## apply { #x }", "attribute lists"],
    ["docs/en/reference/commands.md", "Changes and reads back.", ":material-rocket: now", "icons and emoji"],
    ["docs/en/reference/commands.md", "Changes and reads back.", "<div>x</div>", "HTML <div>"],
    ["docs/en/reference/commands.md", "Changes and reads back.", "!!! note", "admonitions"],
    ["docs/en/reference/commands.md", "#next-steps", "#nowhere", "there is no anchor"],
    ["docs/en/getting-started/configure.md", "project: demo\n```", "project: other\n```", "differs from"],
    ["docs/en/getting-started/configure.md", "flow.svg", "none.svg", "does not exist"],
    ["docs/en/getting-started/install.md", "<!-- /tabs -->\n\n## Run", "## Run", "never closed"],
    ["docs/en/index.md", "- **[Install](getting-started/install.md)**", "- Install", "every card starts"],
    ["docs/en/index.md", "page: getting-started/index", "page: nowhere", "does not exist"],
    ["docs/en/reference/commands.md", "description:", "summary:", 'needs "description"'],
    ["docs/en/reference/commands.md", 'title: "Commands"', 'title: "Open questions"', "open questions"],
    ["docs/docs.json", '"reference/commands"', '"reference/none"', 'is not in "nav"'],
    ["docs/docs.json", '"icon": "rocket"', '"icon": "nope"', "unknown icon"],
    ["docs/docs.json", '"#6a26bd"', '"purple"', "hex color"],
  ];
  for (const [file, from, to, message] of cases) has(broken((folder) => edit(folder, file, from, to)), message);
});

test("both languages need the same pages", () => {
  has(broken((folder) => rmSync(join(folder, "docs/es/reference/commands.md"))), "en and es need the same pages");
});

test("contrast ratio", () => {
  assert.equal(contrast("#000", "#ffffff"), 21);
});

const theme = readFileSync(new URL("../../src/styles/theme.css", import.meta.url), "utf8");

function token(name: string, scheme: "light" | "dark"): string {
  const block = theme.split(':where(:root[data-theme="light"])')[scheme === "dark" ? 0 : 1]!;
  return new RegExp(`--${name}: (#[0-9a-f]{3,6});`).exec(block)![1]!;
}

test("text is readable without being harsh", () => {
  for (const scheme of ["light", "dark"] as const) {
    const ratio = contrast(token("text", scheme), token("page", scheme));
    assert.ok(ratio >= 7 && ratio <= 14, `${scheme}: ${ratio}`);
    for (const surface of ["page", "surface", "inset"]) {
      assert.ok(contrast(token("muted", scheme), token(surface, scheme)) >= 4.5, `${scheme} muted on ${surface}`);
    }
  }
});

function mix(color: string, base: string, share: number): string {
  const channel = (hex: string, at: number): number => parseInt(hex.slice(at, at + 2), 16);
  return `#${[1, 3, 5].map((at) => Math.round(channel(color, at) * share + channel(base, at) * (1 - share)).toString(16).padStart(2, "0")).join("")}`;
}

test("every accent reaches AA contrast", () => {
  const products: Record<string, { light: [string, string]; dark: [string, string] }> = {
    kitsuform: { light: ["#6a26bd", "#f0e7fd"], dark: ["#c9a3ff", "#2c1d55"] },
    octoform: { light: ["#075985", "#e0f2fa"], dark: ["#67e8f9", "#103249"] },
    sharedgraph: { light: ["#0b6650", "#def1eb"], dark: ["#5fe0bd", "#11382f"] },
    "rup-flow": { light: ["#1f5aa6", "#e3eefb"], dark: ["#8ec5ff", "#1a3358"] },
    "http-response-client": { light: ["#0a6280", "#def1f1"], dark: ["#5fd4cf", "#113a41"] },
  };
  for (const scheme of ["light", "dark"] as const) {
    const surfaces = ["page", "surface", "inset"].map((name) => token(name, scheme));
    const ink = scheme === "light" ? "#ffffff" : token("page", "dark");
    for (const background of surfaces) assert.ok(contrast(token("brand", scheme), background) >= 4.5, `portal ${scheme} on ${background}`);
    assert.ok(contrast("#ffffff", token("brand-action", scheme)) >= 4.5, `portal ${scheme} button`);
    for (const [name, colors] of Object.entries(products)) {
      const [accent, soft] = colors[scheme];
      for (const background of [...surfaces, soft]) assert.ok(contrast(accent, background) >= 4.5, `${name} ${scheme} on ${background}`);
      assert.ok(contrast(ink, accent) >= 4.5, `${name} ${scheme} button`);
      assert.ok(contrast(accent, mix(accent, token("surface", scheme), 0.1)) >= 4.5, `${name} ${scheme} current page`);
    }
  }
});

test("only a link into a listed product that was not built leads outside the build", () => {
  const listed = [
    { repo: "owner/octoform", versions: [] },
    { repo: "owner/ai_sharedgraph", versions: [] },
    { repo: "owner/kitsuform", versions: [] },
  ];
  const outside = (pathname: string): boolean => leadsOutsideBuild(pathname, listed, (slug) => slug === "kitsuform");
  assert.equal(outside("/octoform/"), true);
  assert.equal(outside("/es/octoform/guides/"), true);
  assert.equal(outside("/sharedgraph/"), true);
  assert.equal(outside("/kitsuform/missing/"), false);
  assert.equal(outside("/unknown/"), false);
  assert.equal(outside("/es/"), false);
  assert.equal(leadsOutsideBuild("/octoform/", [], () => false), false);
});
