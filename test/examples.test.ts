import path from "node:path";

import { Effect } from "effect";
import { describe, expect, it } from "vitest";

import { makeRepositoryIndex } from "../src/services/RepositoryIndex.js";

describe("public examples", () => {
  it("indexes the basic sample bundle without validation findings", async () => {
    const index = await Effect.runPromise(makeRepositoryIndex(path.resolve("examples/basic")).load);

    expect(index.title).toBe("OKF Viewer Examples");
    expect(index.bundles).toEqual([
      expect.objectContaining({
        name: "okf-guide",
        title: "OKF Guide",
        conceptCount: 4,
        validationCount: 0
      })
    ]);
    expect(index.validation).toEqual([]);
  });
});
