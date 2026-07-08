---
type: Plan
title: "OKF Viewer: open source repository home"
description: Move the existing OKF explorer into this repository and turn it into a reusable open source viewer for Open Knowledge Format bundles.
tags: [okf, viewer, open-source, migration, typescript]
status: draft
date: 2026-07-08
---

# OKF Viewer Plan

## Goal

Make this repository the open source home for an OKF Viewer: a local-first web app and CLI for browsing, searching, validating, and authoring lightweight Open Knowledge Format bundles.

The starting point is the existing explorer implementation in:

```text
/Users/benjacobson/.superset/worktrees/c1b9088a-2e60-4f8f-a1f2-6f6dbf18aebd/ginger-recess/explorer
```

That implementation already has the core shape we want:

- TypeScript package with Vite, React, MUI, Effect, and Vitest.
- Repository scanner for Markdown files and top-level bundle discovery.
- YAML frontmatter parsing and OKF validation.
- Link normalization for local docs, assets, anchors, external links, and `.context/` references.
- In-memory search and relationship/backlink derivation.
- CLI snapshot generation.
- Local HTTP API and React viewer.
- Basic authoring helpers for new concepts and deck conversion.

## Open Source Boundary

Do not publish the private knowledge bundles from the source worktree as product content.

The source worktree contains useful OKF examples such as `adp-flat-files/`, `vision/`, `effect-end-game/`, `rfcs/`, `integration-platform-tad/`, and `h2-planning/`, but those are internal/customer/project materials. For this repository:

- Copy and productize the reusable viewer code.
- Create small neutral sample OKF bundles under `examples/`.
- Keep tests based on synthetic fixtures, not private docs.
- Document how users can point the viewer at any local OKF repository.
- Avoid names like `Lore Grove` in package names, page titles, and docs.

## Target Product

The first public version should let a user run:

```sh
npm install
npm run dev -- --root ./examples/basic
```

Then open a local browser UI that can:

- Browse top-level OKF bundles discovered by `index.md`.
- Render Markdown concepts with frontmatter metadata.
- Search titles, descriptions, tags, headings, body text, and slide notes.
- Show backlinks, outbound links, sibling docs, and bundle context.
- Validate missing required frontmatter, duplicate titles, broken local links, and missing deck assets.
- Generate a JSON index snapshot from the CLI.
- Create a new concept stub inside an existing bundle.

## Repository Shape

Use the root of this repository as the app package, not a nested `explorer/` folder.

```text
.
  README.md
  PLAN.md
  LICENSE
  package.json
  package-lock.json
  index.html
  src/
    cli/
    domain/
    runtime/
    services/
    web/
  test/
    fixtures/
  examples/
    basic/
      index.md
      concepts/
```

Rationale: this repository is specifically `okf-viewer`, so nesting the product under `explorer/` adds friction for install scripts, docs, package metadata, and future publishing.

## Migration Steps

### 1. Copy the reusable app

Copy these files from the source worktree's `explorer/` directory into this repo root:

- `package.json`
- `package-lock.json`
- `tsconfig.json`
- `vite.config.ts`
- `vitest.config.ts`
- `index.html`
- `src/`
- `test/`

Then rename product references:

- Package name: `lore-grove-explorer` -> `okf-viewer`.
- Browser title: `Lore Grove Explorer` -> `OKF Viewer`.
- Server messages and user-facing UI labels should use `OKF Viewer`.
- Environment variables should use `OKF_VIEWER_` names where we introduce new public config. Keep `EXPLORER_REPO_ROOT` temporarily only if needed for compatibility, then remove it.

### 2. Make root selection explicit

The current implementation infers the repository root from `process.cwd()` and whether the current directory is named `explorer`. Replace that with a public root contract:

- CLI: `okf-viewer --root <path>` or `npm run cli -- --root <path>`.
- Server: `OKF_VIEWER_ROOT=<path> npm run dev`.
- Dev convenience: default root should be `examples/basic` if present, otherwise `process.cwd()`.

This prevents the viewer from accidentally indexing its own source files when users only want to inspect an OKF bundle repository.

### 3. Add public examples

Create neutral OKF sample content that demonstrates the format without leaking internal material:

- `examples/basic/index.md`
- `examples/basic/getting-started.md`
- `examples/basic/concepts.md`
- `examples/basic/relationships.md`
- `examples/basic/deck.md`
- A small image or SVG fixture for deck asset validation.

The examples should exercise:

- Required `type` and `title` frontmatter.
- Tags, descriptions, statuses, and dates.
- Local links and backlinks.
- A deliberately broken fixture only in tests, not in the default example.
- Deck parsing and slide notes.

### 4. Productize docs

Write a root `README.md` for external users:

- What OKF Viewer is.
- What OKF bundles are, with a link to the OKF spec.
- Install and run commands.
- CLI usage.
- Expected bundle layout.
- Frontmatter conventions supported by this viewer.
- Validation rules.
- Screenshots or a short animated demo later.

Do not include internal context repository instructions, submodule setup, or private bundle names.

### 5. Preserve and expand tests

Start by running the copied tests:

```sh
npm test
npm run build
npm run build:web
```

Then adjust tests for the root-level package layout and public root selection behavior.

Add coverage for:

- Defaulting to `examples/basic`.
- Explicit `--root`.
- Ignoring viewer source files when a root is passed.
- Public sample bundle validity.
- Package rename regressions in server title/status output where practical.

### 6. Clean up public API and naming

Keep implementation names like `RepositoryIndex`, `KnowledgeGraph`, and `SearchIndex`; they are generic and useful.

Rename or reconsider:

- `ExplorerClient` -> `OkfViewerClient` or `ViewerClient`.
- `ExplorerApi` -> `ViewerApi`.
- `ExplorerError` -> `ViewerError`.
- Route labels and page titles using "Explorer" where the public product should say "OKF Viewer".

This can be done after the initial copy if a mechanical rename would make the migration harder to review.

### 7. Verify the app locally

After migration:

- Install dependencies.
- Run typecheck and tests.
- Build the web bundle.
- Start the local server against `examples/basic`.
- Open the app and verify the first screen, bundle navigation, document rendering, search, validation, relationships, and deck view.

## Non-goals For The First Commit

- Publishing to npm.
- Hosted deployment.
- Importing GoogleCloudPlatform knowledge-catalog content.
- Supporting non-Markdown OKF sources.
- Live web checking of external links.
- Database-backed indexes.
- Multi-user hosted authoring.

## Risks

- The existing viewer was built inside a private knowledge repository, so root inference and product wording are likely too repo-specific.
- The current scanner validates repo-specific OKF rules; public docs need to distinguish OKF spec requirements from viewer-specific recommendations.
- Authoring endpoints write to the target root. Public docs and UI should make that local filesystem behavior clear.
- MUI keeps the UI productive quickly, but it increases dependency size. Keep it for the migration; revisit only after the open source baseline is stable.

## First Milestone

Create a working root-level OKF Viewer repo:

- Reusable explorer code copied into this repository.
- Private knowledge content excluded.
- Neutral `examples/basic` bundle included.
- `README.md` explains usage.
- `npm test`, `npm run build`, and `npm run build:web` pass.
- Local server can browse `examples/basic`.
