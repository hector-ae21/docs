# Contributing

Changes to the portal go through a pull request with `npm run verify` green. Code comments are
TSDoc only, shared types live in `types/`, and commits follow
[Conventional Commits](https://www.conventionalcommits.org/).

Some rules of `html-validate` are off in `.htmlvalidate.json` because the markup that Starlight and
Expressive Code generate does not follow them. A listbox is allowed instead of a native `<select>`, which the browser would draw
its own way.

## The contract with a product

The text is plain Markdown that reads well on GitHub. Nothing in it depends on the tool that builds
the site. `npm run check -- <folder>` verifies every rule below and reports file and line.

### Files

```text
docs/docs.json             metadata, theme and navigation
docs/<lang>/<path>.md      pages; en is the source, es needs the same paths; index.md is the index of its folder
docs/_assets/...           shared by every language: brand/, diagrams/, images
docs/_examples/...         complete example files, shared by every language
```

Other files directly in `docs/` are ignored.

### docs.json

```json
{
  "slug": "my-product",
  "title": "My Product",
  "summary": { "en": "...", "es": "..." },
  "package": "optional npm name",
  "brand": { "mark": "brand/mark.png" },
  "theme": {
    "light": { "accent": "#6a26bd", "accentSoft": "#f0e7fd", "highlight": "#a81e5b", "warm": "#ff9a3d" },
    "dark": { "accent": "#c9a3ff", "accentSoft": "#2c1d55", "highlight": "#ff8fb8", "warm": "#ff9a3d" },
    "gradient": ["#8b3fe0", "#f0457f", "#ff9a3d"]
  },
  "nav": [
    "index",
    { "label": { "en": "Guides", "es": "Guías" }, "icon": "compass", "page": "guides/index", "items": ["guides/backup"] }
  ],
  "redirects": { "old/page": "guides/backup" }
}
```

- A `nav` item is a page id (path without language and extension) or a group. A group may have a
  page of its own, at any depth. The label of a page is its `nav` front matter, else its title.
- Every page is in `nav`, `index` included, and every id of `nav` is a page.
- `icon` is a name of [Lucide](https://lucide.dev/icons/), shown on the first level.
- `redirects` maps the id of a page that no longer exists to the id of the one that replaces it.
- The version is read from `package.json`, or from the file named by `versionFile`.
- Choose accents that reach a contrast of 4.5:1 on `#e4ddda` and `#f7f3f1` (light) and on `#272224`
  (dark).

### Front matter

| Key | Use |
| --- | --- |
| `title`, `description` | Required. The body does not repeat the title |
| `nav` | Short label for the menu |
| `badge` | `pro` or `free`. A `pro` page opens with a note of its edition |
| `since` | Version that introduced it, as text: `"1.2"` |
| `hero`, `actions`, `facts` | Index of the product only |

```yaml
hero: { eyebrow: ..., title: ..., highlight: ..., lead: ... }
actions:
  - { label: Get started, page: getting-started/index, primary: true }
facts:
  - { value: MIT, label: Open source licence }
```

### Markdown

- Alerts: `> [!NOTE]`, `TIP`, `IMPORTANT`, `WARNING`, `CAUTION` and `PRO`. A first line in bold is
  the title.
- Links are relative to the file, as on GitHub. A link to a file of the repository outside `docs/`
  becomes a GitHub link to the branch of that version.
- `<a id="name"></a>` on the line before a heading sets its anchor, where it must differ from the
  automatic one. It can also stand on its own line inside a card.
- Tabs: between `<!-- tabs -->` and `<!-- /tabs -->`, each `#### Title` starts a tab. Tabs may be
  nested. Tabs with the same titles move together.
- Cards: a list between `<!-- cards -->` and `<!-- /cards -->`, each item starting with
  `**[Title](link.md)**`. Options: `cards two`, `cards steps`.
- Details: `<details><summary>` with blank lines around the content.
- Code: `title="name"` names a block. `file="_examples/path"` says that the block is that file: both
  must be equal, and the page offers the download.
- Diagrams: an image of `_assets/diagrams/<name>.svg`. With `_assets/diagrams/sources/<name>.puml`
  the page switches between drawing and code. The alt text describes it.
- Images of `_assets` only. `<name>-<lang>.svg` next to `<name>.svg` is shown in that language.
  `<name>-light.svg` and `<name>-dark.svg` are written as a `<picture>`.
- No other HTML, no attribute lists `{...}`, no icon codes `:name:`, no snippets. No pages of open
  questions.
