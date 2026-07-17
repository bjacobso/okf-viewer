import { describe, expect, it } from "vitest";

import { extractHeadings, headingIdByLine, slugify } from "../src/web/client/toc.js";

describe("Table of contents extraction", () => {
  it("slugifies heading text GitHub-style", () => {
    expect(slugify("Getting Started")).toBe("getting-started");
    expect(slugify("What's New in v2.0?")).toBe("whats-new-in-v20");
    expect(slugify("  Trailing --- dashes  ")).toBe("trailing-dashes");
  });

  it("extracts ATX headings with depth, line, and stable ids", () => {
    const markdown = [
      "# Title",
      "",
      "Intro text.",
      "",
      "## Section One",
      "",
      "### Detail",
      "",
      "## Section Two"
    ].join("\n");

    expect(extractHeadings(markdown)).toEqual([
      { id: "title", text: "Title", depth: 1, line: 1 },
      { id: "section-one", text: "Section One", depth: 2, line: 5 },
      { id: "detail", text: "Detail", depth: 3, line: 7 },
      { id: "section-two", text: "Section Two", depth: 2, line: 9 }
    ]);
  });

  it("de-duplicates repeated headings with numeric suffixes", () => {
    const markdown = ["# Notes", "## Notes", "## Notes"].join("\n");
    expect(extractHeadings(markdown).map((heading) => heading.id)).toEqual(["notes", "notes-1", "notes-2"]);
  });

  it("ignores hash lines inside fenced code blocks", () => {
    const markdown = [
      "# Real Heading",
      "",
      "```sh",
      "# not a heading",
      "## also not a heading",
      "```",
      "",
      "## Second Heading"
    ].join("\n");

    expect(extractHeadings(markdown).map((heading) => heading.text)).toEqual(["Real Heading", "Second Heading"]);
  });

  it("strips inline markdown and trailing hashes from heading text", () => {
    const markdown = "## The `config` **file** ##";
    const [heading] = extractHeadings(markdown);
    expect(heading?.text).toBe("The config file");
    expect(heading?.id).toBe("the-config-file");
  });

  it("maps source line numbers to anchor ids for the renderer", () => {
    const markdown = ["# Top", "", "## Nested"].join("\n");
    const byLine = headingIdByLine(markdown);
    expect(byLine.get(1)).toBe("top");
    expect(byLine.get(3)).toBe("nested");
  });
});
