# OKF Viewer

OKF Viewer is a local-first web app and CLI for browsing, searching, validating, and lightly authoring Open Knowledge Format bundles.

It is built for repositories that keep curated knowledge as Markdown concepts with YAML frontmatter and `index.md` navigation files. See the [Open Knowledge Format spec](https://github.com/GoogleCloudPlatform/knowledge-catalog/blob/main/okf/SPEC.md) for the broader format reference.

## Quick Start

```sh
npm install
npm run dev -- --root ./examples/basic
```

Open the URL printed by the server. By default, the app listens on `http://127.0.0.1:4173`.

If no `--root` is provided, OKF Viewer uses `OKF_VIEWER_ROOT` when set. Otherwise it uses `./examples/basic` when that sample exists, then falls back to the current working directory.

## Bundle Layout

OKF Viewer treats each top-level directory with an `index.md` as a bundle:

```text
my-knowledge-root/
  product/
    index.md
    roadmap.md
    metrics.md
  engineering/
    index.md
    architecture.md
```

Markdown files inside a bundle are concepts. Non-index concept files should include at least:

```yaml
---
type: Note
title: Example Concept
description: A short summary for search and navigation.
tags: [example, okf]
status: draft
---
```

## Commands

```sh
npm run dev -- --root ./examples/basic
npm run cli -- --root ./examples/basic
npm run cli -- --root ./examples/basic --json
npm run cli -- --root ./examples/basic --snapshot ./okf-index.json
npm test
npm run build
npm run build:web
```

## Validation

The current validator reports:

- Missing `type` or `title` frontmatter on non-index bundle concepts.
- Broken local Markdown links.
- Duplicate concept titles within a bundle.
- References into `.context/` as source-context warnings.
- Deck issues such as missing slide assets, missing backgrounds, invalid aspect ratios, duplicate slide IDs, unsupported layouts, unknown slide metadata, empty Mermaid diagrams, unclosed math blocks, and unclosed presenter notes.

## Decks

Markdown files with `type: Deck` or a `deck:` frontmatter object render in slide mode.

Supported deck-level metadata:

```yaml
deck:
  theme: okf
  aspectRatio: "16:9"
  presenterNotes: true
```

Supported slide metadata appears immediately after a slide separator:

```md
---
layout: two-cols
title: Example Slide
background: ./assets/background.svg
transition: fade
---

## Example Slide
```

Supported layouts are `default`, `cover`, `center`, `two-cols`, `image-left`, and `image-right`.

Deck rendering also supports:

- Syntax-highlighted fenced code blocks for common languages such as TypeScript, JavaScript, JSON, YAML, Bash, CSS, HTML, and Markdown.
- Line numbers for fenced code blocks.
- Mermaid diagrams in `mermaid` fenced code blocks.
- Inline and display math through KaTeX.
- Existing `<!-- notes: ... -->` speaker notes.
- Slidev-style final HTML comment notes.
- `[click]` markers inside notes to split note sections.

OKF Viewer intentionally does not execute Vue components, load Slidev themes, run Monaco, implement Magic Move, or provide full Slidev export/recording workflows.

## Authoring

The local web API can create concept stubs inside the selected root. This writes to your filesystem. Run the viewer against a working tree you are comfortable editing.

## Development

This repo is the app package. The default public sample content lives in `examples/basic`; tests use synthetic fixtures under `test/`.
