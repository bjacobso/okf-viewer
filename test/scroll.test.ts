import { describe, expect, it } from "vitest";

import { revealDelta } from "../src/web/client/scroll.js";

const view = { top: 100, bottom: 300 };

describe("revealDelta", () => {
  it("stays put when the item is already inside the view", () => {
    expect(revealDelta(view, { top: 150, bottom: 180 })).toBe(0);
    expect(revealDelta(view, { top: 100, bottom: 300 })).toBe(0);
  });

  it("scrolls up by the shortfall when the item sits above the view", () => {
    expect(revealDelta(view, { top: 60, bottom: 90 })).toBe(-40);
  });

  it("scrolls down by the overhang when the item sits below the view", () => {
    expect(revealDelta(view, { top: 320, bottom: 350 })).toBe(50);
  });

  it("honours a margin on both edges", () => {
    expect(revealDelta(view, { top: 104, bottom: 134 }, 8)).toBe(-4);
    expect(revealDelta(view, { top: 266, bottom: 296 }, 8)).toBe(4);
  });

  it("aligns an item taller than the view to its top", () => {
    expect(revealDelta(view, { top: 400, bottom: 900 })).toBe(300);
  });
});
