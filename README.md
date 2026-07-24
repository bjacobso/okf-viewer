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

The header title comes from the root `index.md` title. If there is no root index, OKF Viewer uses the root `README.md` title and then the directory name as a final fallback.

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
npm run auth -- list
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

## Passkey Authentication

Authentication is disabled by default for the local-first workflow. A hosted viewer can enable person-specific invite links and passwordless passkey sign-in:

```sh
export OKF_AUTH_MODE=passkey
export OKF_AUTH_SECRET="$(openssl rand -base64 32)"
export OKF_AUTH_STORE=/var/lib/okf-viewer/auth.json
export OKF_PUBLIC_URL=https://viewer.example.com
export OKF_RP_ID=viewer.example.com

HOST=0.0.0.0 npm run dev -- --root /path/to/knowledge
```

`OKF_PUBLIC_URL` must be the stable HTTPS origin users visit. Passkeys are scoped to its relying-party domain, so changing domains requires new passkey registrations. Loopback HTTP origins are accepted for local development.

Keep the server behind an HTTPS reverse proxy or managed tunnel and persist `OKF_AUTH_STORE`. The store contains identities, hashed invites, and public passkey credentials; it never contains private passkey keys or biometric data.
Keep `OKF_AUTH_SECRET` stable and private across restarts; rotating it signs everyone out without removing their registered passkeys.

Create a person-specific invitation:

```sh
npm run auth -- create-invite \
  --name "Alice Smith" \
  --slack-id U123456 \
  --scope read \
  --expires 24h
```

The command prints a single-use `/join#...` URL suitable for a Slack DM. The plaintext token is printed once and only its SHA-256 hash is stored. Whoever possesses an unclaimed invite can claim its identity, so use short expirations and a private delivery channel.

Issue an additional or recovery invite for an existing user:

```sh
npm run auth -- create-invite --user-id <user-id> --expires 24h
```

List redacted authentication records or revoke access:

```sh
npm run auth -- list
npm run auth -- revoke-invite --invite-id <invite-id>
npm run auth -- disable-user --user-id <user-id>
```

Scopes are:

- `read`: browsing, search, validation, relationships, and approved document assets.
- `edit`: read access plus concept creation and deck conversion.

Read-only users do not see editor or conversion controls, and the server independently rejects mutating API requests. Authentication administration and its security model are specified in [`plans/004-invite-passkey-authentication.md`](./plans/004-invite-passkey-authentication.md).

## Development

This repo is the app package. The default public sample content lives in `examples/basic`; tests use synthetic fixtures under `test/`.
