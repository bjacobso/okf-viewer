import { describe, expect, it } from "vitest";

import {
  assetUrl,
  extractFirstMarkdownImage,
  resolveRelativePath,
  slideOffsetForSwipe,
  splitColumns
} from "../src/web/client/components/SlidesView.js";

describe("SlidesView layout helpers", () => {
  it("splits explicit two-column Markdown sections", () => {
    expect(splitColumns(["# Left", "", "::", "", "# Right"].join("\n"))).toEqual([
      "# Left",
      "# Right"
    ]);
  });

  it("falls back to heading-based column splitting", () => {
    expect(splitColumns(["## Left", "A", "", "## Right", "B"].join("\n"))).toEqual([
      "## Left\nA",
      "## Right\nB"
    ]);
  });

  it("extracts the first image and returns remaining Markdown", () => {
    expect(extractFirstMarkdownImage(["# Title", "", "![Diagram](./diagram.svg)", "", "Body"].join("\n"))).toEqual({
      alt: "Diagram",
      href: "./diagram.svg",
      body: "# Title\n\n\n\nBody"
    });
  });

  it("resolves relative local asset paths for slide backgrounds and image layouts", () => {
    expect(resolveRelativePath("okf-guide/deck.md", "./assets/bg.svg")).toBe("okf-guide/assets/bg.svg");
    expect(resolveRelativePath("okf-guide/nested/deck.md", "../assets/bg.svg")).toBe("okf-guide/assets/bg.svg");
    expect(assetUrl("okf-guide/deck.md", "./assets/bg.svg")).toBe("/api/file?path=okf-guide%2Fassets%2Fbg.svg");
    expect(assetUrl("okf-guide/deck.md", "https://example.com/bg.svg")).toBe("https://example.com/bg.svg");
  });

  it("maps deliberate horizontal swipes to slide offsets", () => {
    expect(slideOffsetForSwipe(200, 100, 120, 110)).toBe(1);
    expect(slideOffsetForSwipe(120, 100, 200, 90)).toBe(-1);
    expect(slideOffsetForSwipe(200, 100, 170, 102)).toBe(0);
    expect(slideOffsetForSwipe(200, 100, 130, 190)).toBe(0);
  });
});
