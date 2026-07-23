import { afterEach, describe, expect, it, vi } from "vitest";

import {
  formatHashState,
  parseHashState,
  writeHashState
} from "../src/web/client/state.js";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("client URL state", () => {
  it("round-trips document, tab, and slide state", () => {
    expect(parseHashState("#path=guide%2Fdeck.md&view=slides&slide=3&theater=1")).toEqual({
      path: "guide/deck.md",
      view: "slides",
      slide: 3,
      theater: true
    });
    expect(formatHashState({
      path: "guide/deck.md",
      view: "slides",
      slide: 3,
      theater: true
    })).toBe("#path=guide%2Fdeck.md&view=slides&slide=3&theater=1");
  });

  it("falls back safely for invalid URL values", () => {
    expect(parseHashState("#path=guide.md&view=unknown&slide=-2")).toEqual({
      path: "guide.md",
      view: "document",
      slide: 0,
      theater: false
    });
    expect(parseHashState("#path=guide.md&view=slides&slide=1.5").slide).toBe(0);
  });

  it("pushes user navigation and replaces restoration state", () => {
    const pushState = vi.fn();
    const replaceState = vi.fn();
    vi.stubGlobal("window", {
      location: {
        pathname: "/viewer",
        search: "?repo=docs",
        hash: "#path=old.md"
      },
      history: {
        state: { existing: true },
        pushState,
        replaceState
      }
    });

    writeHashState({ path: "new.md", view: "document", slide: 0, theater: false }, "push");
    expect(pushState).toHaveBeenCalledWith(
      { existing: true },
      "",
      "/viewer?repo=docs#path=new.md"
    );

    writeHashState({ path: "new.md", view: "slides", slide: 2, theater: true }, "replace");
    expect(replaceState).toHaveBeenCalledWith(
      { existing: true },
      "",
      "/viewer?repo=docs#path=new.md&view=slides&slide=2&theater=1"
    );
  });

  it("does not add a duplicate entry for the current URL", () => {
    const pushState = vi.fn();
    vi.stubGlobal("window", {
      location: {
        pathname: "/viewer",
        search: "",
        hash: "#path=current.md"
      },
      history: {
        state: null,
        pushState,
        replaceState: vi.fn()
      }
    });

    writeHashState({ path: "current.md", view: "document", slide: 0, theater: false }, "push");
    expect(pushState).not.toHaveBeenCalled();
  });
});
