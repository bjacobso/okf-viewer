---
type: Plan
title: "Deck testing, performance, and lazy rendering"
description: Strengthen deck parsing/rendering tests and keep heavy slide features from slowing normal OKF browsing.
tags: [decks, tests, performance, lazy-loading, vitest]
status: implemented
date: 2026-07-08
---

# Deck Testing, Performance, And Lazy Rendering

## Goal

Make the Slidev-inspired deck work from plan 002 safer to evolve.

The next step is not more deck syntax. It is better evidence that parsing, validation, and rendering helpers behave correctly, plus a performance plan for keeping Mermaid and KaTeX from making ordinary document browsing feel heavy.

## Testing Scope

Add focused Vitest coverage for:

- Slide splitting with fenced code blocks.
- Slide splitting with per-slide YAML metadata.
- Metadata extraction for supported and unknown keys.
- Hidden-slide omission and visible-slide reindexing.
- Existing `<!-- notes: ... -->` notes.
- Slidev-style final HTML comment notes.
- `[click]` note sections.
- Code-language class extraction.
- Known-language highlighting.
- Unknown-language escaping fallback.
- Line-number wrapping for highlighted blocks.
- Local asset path helpers used by slide layouts.
- Two-column Markdown splitting.

Prefer pure helper tests where possible. Browser-level tests can come later once the app has a Playwright harness.

## Performance Scope

Keep the current dynamic Mermaid import, but make the performance posture explicit:

- Mermaid should only load when a `mermaid` fenced block is rendered.
- KaTeX assets should be tracked as an accepted cost or moved behind a later lazy path.
- Build output should be reviewed after changes that touch deck rendering.
- Add a future bundle-size gate once the deployment target is clearer.

## Lazy Rendering Scope

Near-term lazy rendering:

- Keep Mermaid in a component-level dynamic import.
- Preserve loading and error states for diagrams.
- Avoid pre-rendering hidden slides.
- Keep normal document Markdown rendering independent from slide layout logic.

Future work:

- Lazy-load Mermaid only once and cache the initialized instance.
- Consider loading KaTeX CSS only when math exists.
- Split deck-only UI into a lazy React chunk.
- Add Playwright checks for Mermaid, math, and code rendering in the browser.

## Exit Criteria

- New Vitest tests cover deck parser edge cases and rendering helper behavior.
- Existing `npm test`, `npm run build`, and `npm run build:web` pass.
- The plan records known performance tradeoffs from Mermaid and KaTeX.
- No new browser automation dependency is introduced for this step.

## Implementation Summary

Implemented on 2026-07-08:

- Added focused Vitest coverage for deck splitting, per-slide metadata parsing, unknown metadata keys, hidden-slide omission, note extraction, click-section splitting, code highlighting helpers, line-number markup, math detection, local asset URL resolution, image extraction, and two-column splitting.
- Added a cached Mermaid renderer loader so Mermaid is dynamically imported and initialized once, only when a rendered `mermaid` code fence needs it.
- Kept Mermaid loading and error states in the diagram component.
- Moved `SlidesView` behind `React.lazy`/`Suspense`, producing a separate `SlidesView` build chunk so normal document view does not eagerly load deck layout UI.
- Moved KaTeX CSS loading behind Markdown math detection. The JavaScript math renderer is still part of the Markdown rendering path, but the KaTeX stylesheet and fonts now load as a separate CSS asset when math is present.
- Reviewed build output after the change: `SlidesView` is split into its own chunk, KaTeX CSS is emitted as a separate `katex-*.css` asset, and Mermaid remains dynamically chunked. Vite still reports large chunks because Mermaid and KaTeX are substantial dependencies; a hard bundle-size budget remains future work.
- No browser automation dependency was added.
