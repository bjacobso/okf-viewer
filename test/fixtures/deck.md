---
type: Deck
title: "Fixture Deck"
description: "Deck parser fixture"
tags: [deck, fixture]
status: draft
deck:
  theme: internal
  aspectRatio: "16:9"
  presenterNotes: true
---

---
layout: cover
title: Fixture Opening
---

# Fixture Deck

Opening slide.

<!-- notes:
Private speaker note.
[click]
Second note section.
-->

---
layout: two-cols
transition: fade
---

## Code sample

Left column content.

::

```ts
const separator = "---";
```

---
layout: image-right
background: ./chart.svg
---

## Final slide

![Fixture chart](./chart.svg)

<!-- Slidev-style final speaker note. -->

---
hide: true
---

## Hidden slide

This slide is parsed and omitted from normal navigation.
