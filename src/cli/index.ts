import fs from "node:fs";
import path from "node:path";

import { Effect } from "effect";

import { repoRootFromArgs } from "../runtime/root.js";
import { makeRepositoryIndex } from "../services/RepositoryIndex.js";

interface CliOptions {
  readonly root: string;
  readonly snapshotPath: string;
  readonly json: boolean;
}

const options = parseArgs(process.argv.slice(2));
const repositoryIndex = makeRepositoryIndex(options.root);

Effect.runPromise(repositoryIndex.load).then(
  (index) => {
    fs.writeFileSync(options.snapshotPath, `${JSON.stringify(index, null, 2)}\n`);

    if (options.json) {
      process.stdout.write(`${JSON.stringify(index, null, 2)}\n`);
      return;
    }

    const errors = index.validation.filter((finding) => finding.severity === "error").length;
    const warnings = index.validation.filter((finding) => finding.severity === "warning").length;

    process.stdout.write(`OKF Viewer index generated at ${options.snapshotPath}\n`);
    process.stdout.write(`Root: ${index.root}\n`);
    process.stdout.write(
      `Bundles: ${index.bundles.map((bundle) => `${bundle.name} (${bundle.conceptCount})`).join(", ")}\n`
    );
    process.stdout.write(`Concepts: ${index.concepts.length}\n`);
    process.stdout.write(`Validation: ${errors} errors, ${warnings} warnings\n`);

    for (const finding of index.validation.slice(0, 20)) {
      process.stdout.write(
        `- ${finding.severity.toUpperCase()} ${finding.code} ${finding.path}: ${finding.message}\n`
      );
    }

    if (index.validation.length > 20) {
      process.stdout.write(`... ${index.validation.length - 20} more findings in the snapshot\n`);
    }
  },
  (error) => {
    process.stderr.write(`${error.message}\n`);
    const cause = (error as { cause?: unknown }).cause;
    if (cause) {
      process.stderr.write(`Cause: ${cause instanceof Error ? cause.message : String(cause)}\n`);
    }
    process.exitCode = 1;
  }
);

function parseArgs(args: ReadonlyArray<string>): CliOptions {
  const root = repoRootFromArgs(args);
  let snapshotPath = path.resolve(root, ".okf-viewer-index.json");
  let json = false;

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "--root") {
      const value = args[index + 1];
      if (!value) {
        throw new Error("--root requires a path");
      }
      index += 1;
      continue;
    }

    if (arg === "--snapshot") {
      const value = args[index + 1];
      if (!value) {
        throw new Error("--snapshot requires a path");
      }
      snapshotPath = path.resolve(value);
      index += 1;
      continue;
    }

    if (arg === "--json") {
      json = true;
      continue;
    }
  }

  return { root, snapshotPath, json };
}
