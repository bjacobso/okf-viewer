import { afterEach, describe, expect, it } from "vitest";

import { loadMermaidRenderer, resetMermaidRendererForTests, type MermaidRenderer } from "../src/web/client/mermaid.js";

afterEach(() => {
  resetMermaidRendererForTests();
});

describe("Mermaid lazy renderer", () => {
  it("loads and initializes Mermaid only once", async () => {
    let importCount = 0;
    let initializeCount = 0;
    const renderer: MermaidRenderer = {
      initialize: () => {
        initializeCount += 1;
      },
      render: async () => ({ svg: "<svg />" })
    };
    const importer = async () => {
      importCount += 1;
      return { default: renderer };
    };

    const first = await loadMermaidRenderer(importer);
    const second = await loadMermaidRenderer(importer);

    expect(first).toBe(renderer);
    expect(second).toBe(renderer);
    expect(importCount).toBe(1);
    expect(initializeCount).toBe(1);
  });
});
