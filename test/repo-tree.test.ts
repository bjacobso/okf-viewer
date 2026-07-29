import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { Effect } from "effect";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { makeRepositoryIndex } from "../src/services/RepositoryIndex.js";
import { pageTitle } from "../src/web/client/repoTree.js";

let tempRoot: string;

beforeEach(() => {
  tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "repo-tree-test-"));
  write("README.md", "# Project README\n");
  write("alpha/index.md", "# Alpha\n");
  write("alpha/one.md", ["---", "title: One", "---", "", "# One", ""].join("\n"));
});

afterEach(() => {
  fs.rmSync(tempRoot, { recursive: true, force: true });
});

describe("pageTitle", () => {
  it("names documents, directories, and the repository root", async () => {
    const index = await Effect.runPromise(makeRepositoryIndex(tempRoot).load);

    expect(pageTitle(index, "alpha/one.md")).toBe("One");
    expect(pageTitle(index, "/alpha/")).toBe("alpha");
    expect(pageTitle(index, "")).toBe("Project README");
    expect(pageTitle(index, "missing/page.md")).toBe("page.md");
  });
});

function write(relativePath: string, contents: string): void {
  const absolute = path.join(tempRoot, relativePath);
  fs.mkdirSync(path.dirname(absolute), { recursive: true });
  fs.writeFileSync(absolute, contents, "utf8");
}
