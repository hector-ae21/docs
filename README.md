# docs

The documentation of the projects of Hector Arrechea, published at <https://docs.harrechea.dev/>.

Each product keeps its documentation in its own repository, as plain Markdown that reads well on
GitHub. This portal reads those folders and builds one site from them with
[Astro](https://astro.build) and [Starlight](https://starlight.astro.build): English at the root,
Spanish under `/es/`, one look, one search.

## Local use

Node.js 24 or newer.

```console
npm ci
npm run dev
```

`npm run dev` and `npm run build` first read every repository of `products.json` from GitHub.
To work with local clones instead, set `DOCS_SOURCES` to the folder that holds them. Their working
folders are read as they are, uncommitted files included, so every listed product must be there,
in a folder named as its repository (an older version in `<repository>@<branch>`).

```console
DOCS_SOURCES=.. npm run dev
```

`DOCS_PRODUCTS` names another list of products instead of `products.json`.

| Command | What it does |
| --- | --- |
| `npm run sync` | Reads the products and writes the content of the site |
| `npm run check -- <folder>` | Checks the documentation of one product, the folder that holds `docs/` |
| `npm run build` | Sync and build into `dist/` |
| `npm run preview` | Serves `dist/` (search works on a build, not in `dev`) |
| `npm run verify` | Every check of the portal, on the fixture products of `tests/fixtures` |

`npm run verify` needs a Chromium for Playwright: `npx playwright install chromium`.

## Add a product

1. Write `docs/` in its repository, as [CONTRIBUTING.md](CONTRIBUTING.md) describes.
2. Check it: `npm run check -- ../my-product`.
3. Add it to `products.json`. The order of the list is the order of the home page.

```json
{ "repo": "hector-ae21/my-product", "versions": [] }
```

The default branch is the current version. `versions` lists the branches of older majors that are
still maintained; each is served under `/<slug>/v<major>/`.

To check the documentation in the pull requests of the product:

```yaml
name: Docs
on:
  pull_request:
    paths: ["docs/**", "package.json"]
permissions:
  contents: read
jobs:
  docs:
    uses: hector-ae21/docs/.github/workflows/check-docs.yml@main
```

The site is published on every push to `main`, once a day, by hand, and when a repository sends a
`docs-changed` repository dispatch to this one.

## Write a page

Create the same path in both languages, for example `docs/en/guides/backup.md` and
`docs/es/guides/backup.md`, and add `guides/backup` to the `nav` of `docs/docs.json`.

```markdown
---
title: Back up a project
description: How to save a project and restore it.
---

Read [the commands](../reference/commands.md#backup) first.

> [!WARNING]
> A restore replaces what is there.
```

## Brand mark

`public/favicon.svg` is the only drawing of the mark: header, footer and favicon load it. After changing
it, run `node tools/og.ts` to redraw `public/og.png` and `node tools/icons.ts` to redraw the app
icons and `public/favicon.ico`.

## Installable app

The site can be installed on phones and computers. `src/pages/manifest.webmanifest.ts` (and its `es/`
twin) describe the app, `src/pwa/worker.js` keeps visited pages readable offline, and the screenshots of
the install dialog are redrawn from a served build with `node tools/screenshots.ts <url>`.

## Licence

[MIT](LICENSE). The documentation of each product has the licence of its repository.
