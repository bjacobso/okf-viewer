import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { defaultRepoRoot, repoRootFromArgs } from "../src/runtime/root.js";

const originalCwd = process.cwd();
const originalRoot = process.env.OKF_VIEWER_ROOT;

afterEach(() => {
  process.chdir(originalCwd);
  if (originalRoot === undefined) {
    delete process.env.OKF_VIEWER_ROOT;
  } else {
    process.env.OKF_VIEWER_ROOT = originalRoot;
  }
});

describe("root selection", () => {
  it("uses OKF_VIEWER_ROOT when set", () => {
    process.env.OKF_VIEWER_ROOT = "/tmp/okf-root";

    expect(defaultRepoRoot()).toBe(path.resolve("/tmp/okf-root"));
  });

  it("uses examples/basic when present", () => {
    delete process.env.OKF_VIEWER_ROOT;
    const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "okf-viewer-root-"));
    fs.mkdirSync(path.join(tempRoot, "examples/basic"), { recursive: true });
    fs.writeFileSync(path.join(tempRoot, "examples/basic/index.md"), "# Example\n");
    process.chdir(tempRoot);

    try {
      expect(fs.realpathSync(defaultRepoRoot())).toBe(fs.realpathSync(path.join(tempRoot, "examples/basic")));
    } finally {
      fs.rmSync(tempRoot, { recursive: true, force: true });
    }
  });

  it("lets --root override defaults", () => {
    delete process.env.OKF_VIEWER_ROOT;

    expect(repoRootFromArgs(["--root", "examples/basic"])).toBe(path.resolve("examples/basic"));
  });
});
