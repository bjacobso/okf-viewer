import path from "node:path";

import { Schema } from "effect";

import { RepoPath } from "./schemas.js";

export const toRepoPath = (value: string): RepoPath =>
  Schema.decodeUnknownSync(RepoPath)(value.split(path.sep).join("/"));

export const fromRoot = (root: string, absolutePath: string): RepoPath =>
  toRepoPath(path.relative(root, absolutePath));

export const toAbsolute = (root: string, repoPath: string): string =>
  path.resolve(root, repoPath);

export const isInsidePath = (candidate: string, parent: string): boolean => {
  const relative = path.relative(parent, candidate);
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
};

export const stripAnchor = (href: string): { hrefPath: string; anchor?: string } => {
  const [hrefPath = "", anchor] = href.split("#", 2);
  return anchor === undefined ? { hrefPath } : { hrefPath, anchor };
};

export const isMarkdownPath = (repoPath: string): boolean =>
  repoPath.toLowerCase().endsWith(".md");

export const isIndexPath = (repoPath: string): boolean =>
  repoPath === "index.md" || repoPath.endsWith("/index.md");

