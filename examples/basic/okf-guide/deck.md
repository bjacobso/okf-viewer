---
type: Deck
title: Demo Deck
description: A Markdown deck parsed by OKF Viewer.
tags: [slides, demo]
status: stable
date: "2026-07-08"
deck:
  theme: okf
  aspectRatio: "16:9"
  presenterNotes: true
---

# Demo Deck

OKF Viewer can treat Markdown files as decks when `type: Deck` or `deck:` frontmatter is present.

![OKF map](./assets/okf-map.svg)

<!-- notes:
Presenter notes are indexed for search and shown in slide mode.
-->

---

## Local Knowledge

Slides can link back to concepts such as [Getting Started](./getting-started.md) and [Relationships](./relationships.md).

---

## Validation

Deck validation checks slide headings, local links, metadata, and referenced assets.
