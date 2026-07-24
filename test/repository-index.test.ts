import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { Effect } from "effect";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { toRepoPath } from "../src/domain/paths.js";
import { makeExplorerApi } from "../src/runtime/makeExplorerApi.js";
import { convertConceptToDeck, createConcept } from "../src/services/Authoring.js";
import { makeRepositoryIndex } from "../src/services/RepositoryIndex.js";

let tempRoot: string;

beforeEach(() => {
  tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "explorer-test-"));
  write("alpha/index.md", "# Alpha\n\n- [One](./one.md)\n");
  write(
    "alpha/one.md",
    [
      "---",
      "type: Note",
      "title: One",
      "description: First concept",
      "tags: [alpha, effect]",
      "status: draft",
      "---",
      "",
      "# One",
      "",
      "Links to [Two](./two.md), [Missing](./missing.md), and [Context](../.context/source.md)."
    ].join("\n")
  );
  write(
    "alpha/two.md",
    [
      "---",
      "type: Note",
      "title: Two",
      "---",
      "",
      "# Two",
      "",
      "Back to [One](./one.md)."
    ].join("\n")
  );
  write(
    "alpha/deck.md",
    [
      "---",
      "type: Deck",
      "title: Explorer Deck",
      "description: A deck document",
      "tags: [slides]",
      "status: draft",
      "deck:",
      "  theme: internal",
      "  aspectRatio: \"16:9\"",
      "  presenterNotes: true",
      "---",
      "",
      "# Explorer Deck",
      "",
      "Opening slide.",
      "",
      "<!-- notes:",
      "private-strategy-keyword",
      "-->",
      "",
      "---",
      "",
      "## Slide-only heading",
      "",
      "deck-search-keyword",
      "",
      "![Missing image](./missing-image.png)"
    ].join("\n")
  );
  write("alpha/missing-frontmatter.md", "# Missing Frontmatter\n");
  write(".context/source.md", "# External Source Context\n");
});

afterEach(() => {
  fs.rmSync(tempRoot, { recursive: true, force: true });
});

describe("RepositoryIndex", () => {
  it("uses the root index title as the repository title", async () => {
    write(
      "index.md",
      ["---", "type: Collection", "title: Project Knowledge", "---", "", "# Other heading"].join("\n")
    );

    const index = await Effect.runPromise(makeRepositoryIndex(tempRoot).load);

    expect(index.title).toBe("Project Knowledge");
  });

  it("falls back to the root README title", async () => {
    write("README.md", "# Project README\n");

    const index = await Effect.runPromise(makeRepositoryIndex(tempRoot).load);

    expect(index.title).toBe("Project README");
  });

  it("discovers top-level OKF bundles and parsed concepts", async () => {
    const index = await Effect.runPromise(makeRepositoryIndex(tempRoot).load);

    expect(index.bundles).toHaveLength(1);
    expect(index.bundles[0]).toMatchObject({
      name: "alpha",
      indexPath: "alpha/index.md",
      conceptCount: 4
    });
    expect(index.concepts.map((concept) => concept.path)).toContain("alpha/one.md");
    expect(index.concepts.map((concept) => concept.path)).not.toContain(".context/source.md");
  });

  it("attaches deck data to deck-capable concepts", async () => {
    const index = await Effect.runPromise(makeRepositoryIndex(tempRoot).load);
    const deck = index.concepts.find((concept) => concept.path === "alpha/deck.md");

    expect(deck?.deck).toMatchObject({
      title: "Explorer Deck",
      metadata: {
        theme: "internal",
        aspectRatio: "16:9",
        presenterNotes: true
      }
    });
    expect(deck?.deck?.slides.map((slide) => slide.title)).toEqual([
      "Explorer Deck",
      "Slide-only heading"
    ]);
  });

  it("validates required OKF frontmatter and broken local links", async () => {
    const index = await Effect.runPromise(makeRepositoryIndex(tempRoot).load);
    const codes = index.validation.map((finding) => finding.code);

    expect(codes).toContain("missing-type");
    expect(codes).toContain("missing-title");
    expect(codes).toContain("broken-local-link");
    expect(codes).toContain("source-context-reference");
    expect(codes).toContain("deck-missing-asset");
  });

  it("validates slide metadata, Mermaid blocks, math blocks, and backgrounds", async () => {
    write(
      "alpha/bad-deck.md",
      [
        "---",
        "type: Deck",
        "title: Bad Deck",
        "---",
        "",
        "---",
        "layout: impossible",
        "background: ./missing-background.svg",
        "surprise: true",
        "---",
        "",
        "## Bad Slide",
        "",
        "```mermaid",
        "```",
        "",
        "$$",
        "x = 1",
        "",
        "Bad inline math $\\frac{1}{$"
      ].join("\n")
    );

    const index = await Effect.runPromise(makeRepositoryIndex(tempRoot).load);
    const codes = index.validation
      .filter((finding) => finding.path === "alpha/bad-deck.md")
      .map((finding) => finding.code);

    expect(codes).toEqual(
      expect.arrayContaining([
        "deck-unsupported-layout",
        "deck-slide-unknown-metadata",
        "deck-missing-background",
        "empty-mermaid-diagram",
        "invalid-math",
        "unclosed-math-block"
      ])
    );
  });

  it("degrades gracefully when a file has malformed YAML frontmatter", async () => {
    write(
      "alpha/broken-frontmatter.md",
      [
        "---",
        "type: Note",
        "title: Broken",
        "description: A meta-framework sketch for the canonical Effect DSL: programs are authored here.",
        "---",
        "",
        "# Broken Frontmatter Body",
        "",
        "Body content still renders."
      ].join("\n")
    );

    const index = await Effect.runPromise(makeRepositoryIndex(tempRoot).load);
    const concept = index.concepts.find((entry) => entry.path === "alpha/broken-frontmatter.md");
    const finding = index.validation.find(
      (entry) => entry.path === "alpha/broken-frontmatter.md" && entry.code === "invalid-frontmatter"
    );

    // A single malformed file must not crash the whole index build.
    expect(concept).toBeDefined();
    expect(concept?.frontmatterError).toBeTruthy();
    expect(concept?.frontmatter).toEqual({});
    expect(concept?.body).toContain("Body content still renders.");
    // Title falls back to the first heading when frontmatter cannot be parsed.
    expect(concept?.title).toBe("Broken Frontmatter Body");
    expect(finding?.severity).toBe("error");
  });

  it("normalizes local links, broken links, and source-context links", async () => {
    const index = await Effect.runPromise(makeRepositoryIndex(tempRoot).load);
    const one = index.concepts.find((concept) => concept.path === "alpha/one.md");

    expect(one?.links).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "local-doc", targetPath: "alpha/two.md" }),
        expect.objectContaining({ kind: "broken-local", targetPath: "alpha/missing.md" }),
        expect.objectContaining({ kind: "source-context", targetPath: ".context/source.md" })
      ])
    );
  });
});

describe("ExplorerApi", () => {
  it("returns backlinks and search results over the in-memory index", async () => {
    const api = await Effect.runPromise(makeExplorerApi(tempRoot));
    const detail = await Effect.runPromise(api.concept(toRepoPath("alpha/one.md")));
    const search = await Effect.runPromise(api.search({ q: "effect" }));

    expect(detail.backlinks).toEqual(
      expect.arrayContaining([expect.objectContaining({ sourcePath: "alpha/two.md" })])
    );
    expect(search.results[0]).toMatchObject({
      path: "alpha/one.md",
      title: "One"
    });
  });

  it("searches slide body and presenter notes", async () => {
    const api = await Effect.runPromise(makeExplorerApi(tempRoot));
    const bodySearch = await Effect.runPromise(api.search({ q: "deck-search-keyword" }));
    const noteSearch = await Effect.runPromise(api.search({ q: "private-strategy-keyword" }));

    expect(bodySearch.results[0]).toMatchObject({
      path: "alpha/deck.md",
      title: "Explorer Deck"
    });
    expect(noteSearch.results[0]).toMatchObject({
      path: "alpha/deck.md",
      title: "Explorer Deck"
    });
  });
});

describe("Authoring", () => {
  it("creates a valid concept stub inside an existing bundle", async () => {
    const created = await Effect.runPromise(
      createConcept(tempRoot, {
        bundle: "alpha",
        slug: "New Concept",
        title: "New Concept",
        type: "Note",
        description: "Created from the explorer"
      })
    );
    const index = await Effect.runPromise(makeRepositoryIndex(tempRoot).load);
    const concept = index.concepts.find((entry) => entry.path === created.path);

    expect(created.path).toBe("alpha/new-concept.md");
    expect(concept).toMatchObject({
      title: "New Concept",
      frontmatter: expect.objectContaining({
        type: "Note",
        title: "New Concept"
      })
    });
    expect(index.validation.filter((finding) => finding.path === created.path)).toEqual([]);
  });

  it("creates a valid deck stub inside an existing bundle", async () => {
    const created = await Effect.runPromise(
      createConcept(tempRoot, {
        bundle: "alpha",
        slug: "Deck Concept",
        title: "Deck Concept",
        type: "Note",
        description: "Created as a deck",
        deck: true
      })
    );
    const index = await Effect.runPromise(makeRepositoryIndex(tempRoot).load);
    const concept = index.concepts.find((entry) => entry.path === created.path);

    expect(created.path).toBe("alpha/deck-concept.md");
    expect(concept?.frontmatter.type).toBe("Deck");
    expect(concept?.deck?.slides.length).toBeGreaterThan(1);
    expect(index.validation.filter((finding) => finding.path === created.path)).toEqual([]);
  });

  it("converts an existing concept to a deck while preserving body content", async () => {
    await Effect.runPromise(
      convertConceptToDeck(tempRoot, {
        path: toRepoPath("alpha/one.md")
      })
    );

    const index = await Effect.runPromise(makeRepositoryIndex(tempRoot).load);
    const concept = index.concepts.find((entry) => entry.path === "alpha/one.md");

    expect(concept?.frontmatter.type).toBe("Deck");
    expect(concept?.deck?.slides[0]).toMatchObject({
      title: "One",
      body: expect.stringContaining("Links to")
    });
  });
});

function write(relativePath: string, contents: string): void {
  const filePath = path.join(tempRoot, relativePath);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${contents}\n`);
}
