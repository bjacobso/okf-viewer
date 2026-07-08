---
type: Plan
title: "Deck rendering: Slidev-inspired capabilities"
description: Add the highest-value Slidev-style deck features to OKF Viewer without trying to become a full Slidev runtime.
tags: [decks, slidev, code-highlighting, markdown, roadmap]
status: implemented
date: 2026-07-08
---

# Deck Rendering: Slidev-Inspired Capabilities

## Goal

Improve OKF Viewer's Markdown deck support for technical knowledge sharing.

The target is not full Slidev compatibility. The target is a practical deck mode that supports the features most useful for OKF knowledge bundles:

- readable code examples
- per-slide metadata
- simple layouts
- speaker-friendly notes
- predictable validation

## Current Support

OKF Viewer currently supports:

- `---` slide separators
- deck detection via `type: Deck` or `deck:` frontmatter
- `deck.aspectRatio` of `16:9` or `4:3`
- simple presenter notes using `<!-- notes: ... -->`
- Markdown and GFM rendering
- local images/assets through `/api/file`
- slide overview, keyboard previous/next, theater mode, and fullscreen

## Gaps Versus Slidev

Features we do not yet support:

- Syntax-highlighted code blocks.
- Line numbers and line highlighting.
- Imported code snippets.
- Monaco editor, Monaco runner, Magic Move, and TwoSlash.
- Per-slide frontmatter/headmatter such as `layout`, `class`, `background`, `transition`, `hide`, and `clicks`.
- Slide transitions.
- Click/reveal steps such as `v-click` and click-synchronized notes.
- Built-in/custom layouts like cover, center, image-left, and two-cols.
- Vue components, Slidev components, MDC syntax, or arbitrary component execution.
- Mermaid, PlantUML, and LaTeX rendering.
- Slidev themes, UnoCSS classes, scoped slide CSS, and drawings.
- Presenter mode parity such as timer, next-slide preview, click-step highlighting, and note auto-scroll.
- Export, recording, and hosted presentation workflows.

## Product Direction

Keep OKF Viewer focused on repository knowledge, not presentation production.

Use Slidev as inspiration for author ergonomics, but avoid implementing a second Slidev runtime. When users need exact Slidev behavior, they should use Slidev. OKF Viewer should make Markdown decks useful inside an OKF repository.

## Phase 1: Code Highlighting

Add syntax highlighting for fenced code blocks.

Implementation notes:

- Use Shiki if bundle size and browser/runtime shape are acceptable.
- Otherwise use a lightweight renderer with a small language set first.
- Preserve language classes from `react-markdown`.
- Support plain fenced code as the fallback.
- Add a theme that works in document view and slide view.

Exit criteria:

- Fenced code blocks render with syntax highlighting.
- Unknown languages fall back gracefully.
- Tests cover Markdown rendering for language classes.
- `examples/basic/okf-guide/deck.md` includes a highlighted code slide.

## Phase 2: Per-Slide Metadata

Parse optional YAML metadata immediately after slide separators.

Example:

```md
---
layout: two-cols
transition: fade
background: ./assets/diagram.svg
---

## Architecture
```

Supported fields for the first pass:

- `layout`
- `title`
- `class`
- `background`
- `transition`
- `hide`

Exit criteria:

- Slide schema includes optional metadata.
- Parser distinguishes slide separator YAML from visible Markdown content.
- Unknown metadata keys produce warnings, not hard failures.
- Hidden slides are excluded from normal navigation unless a future debug mode asks for them.

## Phase 3: Simple Layouts

Implement a small layout set:

- `default`
- `cover`
- `center`
- `two-cols`
- `image-left`
- `image-right`

Do not execute arbitrary components. Layouts should be deterministic React renderers over parsed Markdown sections.

Exit criteria:

- Per-slide `layout` changes the rendered frame.
- Layout rendering remains responsive inside the existing slide stage.
- Validation warns on unsupported layouts.

## Phase 4: Speaker Notes And Click Markers

Improve notes without implementing full animation.

Support:

- Slidev-style final HTML comment notes as well as existing `<!-- notes: ... -->`.
- `[click]` markers inside notes for sectioning.
- Optional notes panel highlighting based on slide progress.

Defer:

- `v-click` element reveal.
- Animated content sequencing.

Exit criteria:

- Existing notes syntax remains supported.
- Slidev-style final comment notes render.
- Notes can be split into click sections.

## Phase 5: Optional Diagram And Math Rendering

Consider adding opt-in support for:

- Mermaid diagrams.
- KaTeX math.

Keep this opt-in because these features add dependencies and security/rendering concerns.

Exit criteria:

- Disabled by default or scoped to trusted local repositories.
- Validation reports malformed diagram/math blocks clearly.

## Non-Goals

- Full Slidev compatibility.
- Vue component execution.
- Monaco runtime editing.
- Magic Move.
- PDF export.
- Hosted presentation publishing.
- Slidev theme loading.
- Arbitrary scoped CSS execution.

## First Milestone

Ship code highlighting and a parser model that can later carry per-slide metadata:

- Add syntax highlighting.
- Extend slide fixtures with code blocks.
- Add tests around fenced code and unknown languages.
- Update examples and README deck section.
- Keep current deck files backward compatible.

## Implementation Summary

Implemented on 2026-07-08:

- Syntax-highlighted fenced code blocks with line numbers and unknown-language fallback.
- Per-slide metadata for `layout`, `title`, `class`, `background`, `transition`, and `hide`.
- Hidden slides are omitted from normal deck navigation.
- Simple deterministic layouts: `default`, `cover`, `center`, `two-cols`, `image-left`, and `image-right`.
- Slide background assets and lightweight transition animation hooks.
- Existing `<!-- notes: ... -->` notes, Slidev-style final HTML comment notes, and `[click]` note sections.
- Mermaid fenced block rendering for trusted local decks.
- KaTeX math rendering for inline and display math.
- Validation for unsupported layouts, unknown slide metadata, missing background assets, empty Mermaid blocks, invalid math expressions, and unclosed display math blocks.
- Public example deck and tests covering the new parser, validation, and code-language behavior.
