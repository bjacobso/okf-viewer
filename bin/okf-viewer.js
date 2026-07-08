#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tsxBin = path.join(packageRoot, "node_modules", "tsx", "dist", "cli.mjs");
const cliEntry = path.join(packageRoot, "src", "cli", "index.ts");
const result = spawnSync(process.execPath, [tsxBin, cliEntry, ...process.argv.slice(2)], {
  stdio: "inherit"
});

if (result.error) {
  throw result.error;
}

process.exit(result.status ?? 1);
