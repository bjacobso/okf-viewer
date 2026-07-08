---
type: Reference
title: Concepts
description: How OKF Viewer models Markdown files inside a bundle.
tags: [frontmatter, markdown, concepts]
status: stable
date: "2026-07-08"
---

# Concepts

Concept files are Markdown documents with YAML frontmatter. OKF Viewer uses frontmatter for stable titles, search summaries, tags, status, and optional deck metadata.

Non-index files should include a non-empty `type` and `title`.

```yaml
---
type: Note
title: Payroll Event
description: A short summary for search.
tags: [example]
status: draft
---
```

Concepts can link to other local concepts like [Relationships](./relationships.md), external references like the [OKF spec](https://github.com/GoogleCloudPlatform/knowledge-catalog/blob/main/okf/SPEC.md), and assets used by decks.
