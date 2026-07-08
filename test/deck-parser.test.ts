import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";
import YAML from "yaml";

import { toRepoPath } from "../src/domain/paths.js";
import { type Frontmatter } from "../src/domain/schemas.js";
import { parseDeck, splitSlides } from "../src/services/DeckParser.js";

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
      "fixture-deck",
      "code-sample",
      "final-slide"
    ]);
    expect(deck?.slides[0]?.notes).toBe("Private speaker note.");
    expect(deck?.slides[1]?.body).toContain('const separator = "---";');
    expect(deck?.slides[2]?.links[0]).toMatchObject({
      kind: "asset",
      href: "./chart.svg"
    });
  });

  it("does not split slides on separators inside code fences", () => {
    const slides = splitSlides(["# One", "", "```ts", "const x = \"---\";", "```", "", "---", "", "# Two"].join("\n"));

    expect(slides).toHaveLength(2);
    expect(slides[0]).toContain('const x = "---";');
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
