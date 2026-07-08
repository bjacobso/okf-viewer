import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";
import YAML from "yaml";

import { toRepoPath } from "../src/domain/paths.js";
import { type Frontmatter } from "../src/domain/schemas.js";
import { extractSlideMetadata, extractSlideNotes, parseDeck, splitSlides } from "../src/services/DeckParser.js";

const fixturePath = path.join(import.meta.dirname, "fixtures", "deck.md");

describe("DeckParser", () => {
  it("parses deck frontmatter, slides, notes, and stable slide ids", () => {
    const { frontmatter, body } = readFixtureDeck();
    const deck = parseDeck({
      root: path.dirname(fixturePath),
      path: toRepoPath("alpha/deck.md"),
      title: frontmatter.title ?? "Fixture Deck",
      body,
      frontmatter,
      existingMarkdown: new Set()
    });

    expect(deck).toMatchObject({
      title: "Fixture Deck",
      metadata: {
        theme: "internal",
        aspectRatio: "16:9",
        presenterNotes: true
      }
    });
    expect(deck?.slides.map((slide) => slide.id)).toEqual([
      "fixture-opening",
      "code-sample",
      "final-slide"
    ]);
    expect(deck?.slides.map((slide) => slide.title)).toEqual([
      "Fixture Opening",
      "Code sample",
      "Final slide"
    ]);
    expect(deck?.slides[0]?.metadata).toMatchObject({
      layout: "cover",
      title: "Fixture Opening",
      unknownKeys: []
    });
    expect(deck?.slides[1]?.metadata).toMatchObject({
      layout: "two-cols",
      transition: "fade"
    });
    expect(deck?.slides[2]?.metadata).toMatchObject({
      layout: "image-right",
      background: "./chart.svg"
    });
    expect(deck?.slides[0]?.notes).toContain("Private speaker note.");
    expect(deck?.slides[0]?.noteSections.map((section) => section.body)).toEqual([
      "Private speaker note.",
      "Second note section."
    ]);
    expect(deck?.slides[1]?.body).toContain('const separator = "---";');
    expect(deck?.slides[2]?.notes).toBe("Slidev-style final speaker note.");
    expect(deck?.slides[2]?.links[0]).toMatchObject({
      kind: "asset",
      href: "./chart.svg"
    });
    expect(deck?.slides.some((slide) => slide.title === "Hidden slide")).toBe(false);
  });

  it("does not split slides on separators inside code fences", () => {
    const slides = splitSlides(["# One", "", "```ts", "const x = \"---\";", "```", "", "---", "", "# Two"].join("\n"));

    expect(slides).toHaveLength(2);
    expect(slides[0]).toContain('const x = "---";');
  });

  it("keeps slide metadata attached to the configured slide", () => {
    const slides = splitSlides([
      "# One",
      "",
      "---",
      "layout: two-cols",
      "transition: fade",
      "---",
      "",
      "## Two",
      "",
      "---",
      "",
      "# Three"
    ].join("\n"));

    expect(slides).toHaveLength(3);
    expect(slides[1]).toContain("layout: two-cols");
    expect(slides[1]).toContain("## Two");

    const parsed = extractSlideMetadata(slides[1]!);
    expect(parsed.metadata).toMatchObject({
      layout: "two-cols",
      transition: "fade",
      unknownKeys: []
    });
    expect(parsed.body).toContain("## Two");
    expect(parsed.body).not.toContain("layout: two-cols");
  });

  it("captures unknown slide metadata without dropping the slide body", () => {
    const parsed = extractSlideMetadata([
      "layout: cover",
      "background: ./cover.svg",
      "custom: value",
      "---",
      "",
      "# Cover"
    ].join("\n"));

    expect(parsed.metadata).toMatchObject({
      layout: "cover",
      background: "./cover.svg",
      unknownKeys: ["custom"]
    });
    expect(parsed.body).toBe("# Cover");
  });

  it("parses existing notes, final HTML comment notes, and click sections", () => {
    const notes = extractSlideNotes([
      "# Slide",
      "",
      "<!-- notes:",
      "First note",
      "[click]",
      "Second note",
      "-->",
      "",
      "<!-- Final note -->"
    ].join("\n"));

    expect(notes.body).toBe("# Slide");
    expect(notes.notes).toContain("First note");
    expect(notes.notes).toContain("Final note");
    expect(notes.noteSections.map((section) => section.body)).toEqual([
      "First note",
      "Second note\n\nFinal note"
    ]);
  });

  it("ignores ordinary non-deck concepts", () => {
    const deck = parseDeck({
      root: path.dirname(fixturePath),
      path: toRepoPath("alpha/note.md"),
      title: "Note",
      body: "# Note",
      frontmatter: { type: "Note", title: "Note" },
      existingMarkdown: new Set()
    });

    expect(deck).toBeUndefined();
  });
});

function readFixtureDeck(): { frontmatter: Frontmatter; body: string } {
  const raw = fs.readFileSync(fixturePath, "utf8");
  const end = raw.indexOf("\n---", 4);
  const frontmatter = YAML.parse(raw.slice(4, end).trim()) as Frontmatter;
  const body = raw.slice(end + 5).replace(/^\n/, "");
  return { frontmatter, body };
}
