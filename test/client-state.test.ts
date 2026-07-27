import { describe, expect, it } from "vitest";

import {
  documentHref,
  parseRoute,
  routeToPath
} from "../src/web/client/state.js";

describe("client URL state", () => {
  it("round-trips document, tab, slide, and theater state", () => {
    const state = parseRoute(
      "/guide/deck.md",
      "?view=slides&slide=3&theater=1"
    );

    expect(state).toEqual({
      path: "guide/deck.md",
      view: "slides",
      slide: 3,
      theater: true
    });
    expect(routeToPath(state)).toBe(
      "/guide/deck.md?view=slides&slide=3&theater=1"
    );
  });

  it("falls back safely for invalid URL values", () => {
    expect(parseRoute("/guide.md", "?view=unknown&slide=-2&theater=1")).toEqual({
      path: "guide.md",
      view: "document",
      slide: 0,
      theater: false
    });
    expect(parseRoute("/guide.md", "?view=slides&slide=1.5").slide).toBe(0);
    expect(parseRoute("/guide/%E0%A4%A", "").path).toBe("guide/%E0%A4%A");
  });

  it("encodes repository path segments without consuming in-page anchors", () => {
    expect(
      routeToPath({
        path: "guides/design notes.md",
        view: "document",
        slide: 0,
        theater: false
      })
    ).toBe("/guides/design%20notes.md");
    expect(documentHref("guides/design notes.md", "chosen-section")).toBe(
      "/guides/design%20notes.md#chosen-section"
    );
  });
});
