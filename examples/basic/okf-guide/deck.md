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

---
layout: cover
title: OKF Viewer Decks
background: ./assets/okf-map.svg
transition: fade
---

# Demo Deck

OKF Viewer can treat Markdown files as decks when `type: Deck` or `deck:` frontmatter is present.

![OKF map](./assets/okf-map.svg)

<!-- notes:
Presenter notes are indexed for search and shown in slide mode.
[click]
Note sections can be advanced independently from slide navigation.
-->

---
layout: two-cols
transition: fade
---

## Local Knowledge

Slides can link back to concepts such as [Getting Started](./getting-started.md) and [Relationships](./relationships.md).

::

```ts
type Concept = {
  type: string;
  title: string;
  tags?: ReadonlyArray<string>;
};
```

---
layout: center
---

## Math And Diagrams

Inline math like $a^2 + b^2 = c^2$ and display math work in trusted local decks.

$$
score = title + links + validation
$$

```mermaid
flowchart LR
  Bundle --> Concept
  Concept --> Link
  Link --> Backlink
```

---
layout: image-left
---

## Validation

![OKF map](./assets/okf-map.svg)

Deck validation checks slide headings, local links, metadata, and referenced assets.
