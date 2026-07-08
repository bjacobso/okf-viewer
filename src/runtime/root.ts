import fs from "node:fs";
import path from "node:path";

export function defaultRepoRoot(): string {
  if (process.env.OKF_VIEWER_ROOT) {
    return path.resolve(process.env.OKF_VIEWER_ROOT);
  }

  const cwd = process.cwd();
  const exampleRoot = path.resolve(cwd, "examples/basic");
  if (fs.existsSync(path.join(exampleRoot, "index.md"))) {
    return exampleRoot;
  }

  return path.resolve(cwd);
}

export function repoRootFromArgs(args: ReadonlyArray<string>): string {
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] !== "--root") {
      continue;
    }

    const value = args[index + 1];
    if (!value) {
      throw new Error("--root requires a path");
    }

    return path.resolve(value);
  }

  return defaultRepoRoot();
}
