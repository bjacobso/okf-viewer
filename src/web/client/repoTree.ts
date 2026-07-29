import type { Concept, RepoIndex } from "../../domain/schemas.js";

export type DirectoryEntry =
  | {
      readonly type: "parent";
      readonly name: "..";
      readonly path: string;
    }
  | {
      readonly type: "directory";
      readonly name: string;
      readonly path: string;
    }
  | {
      readonly type: "file";
      readonly name: string;
      readonly path: string;
      readonly concept: Concept;
    };

export function normalizePath(path: string | null | undefined): string {
  return (path ?? "").replace(/^\/+|\/+$/g, "");
}

export function basename(path: string): string {
  const parts = normalizePath(path).split("/").filter(Boolean);
  return parts.at(-1) ?? "";
}

export function dirname(path: string): string {
  const parts = normalizePath(path).split("/").filter(Boolean);
  parts.pop();
  return parts.join("/");
}

export function parentDir(path: string): string | null {
  const normalized = normalizePath(path);
  if (!normalized) {
    return null;
  }
  const parent = dirname(normalized);
  return parent || "";
}

export function conceptByPath(index: RepoIndex, path: string): Concept | undefined {
  const normalized = normalizePath(path);
  return index.concepts.find((concept) => concept.path === normalized);
}

/**
 * Title for a routed path: the document's own title, the directory name for a
 * directory listing, and the repository title at the root.
 */
export function pageTitle(index: RepoIndex, path: string): string {
  const normalized = normalizePath(path);
  const concept = conceptByPath(index, normalized);
  return concept?.title || basename(normalized) || index.title;
}

export function listDirectory(index: RepoIndex, path: string): ReadonlyArray<DirectoryEntry> {
  const normalized = normalizePath(path);
  const prefix = normalized ? `${normalized}/` : "";
  const directories = new Map<string, DirectoryEntry>();
  const files: DirectoryEntry[] = [];

  for (const concept of index.concepts) {
    if (!concept.path.startsWith(prefix)) {
      continue;
    }

    const relativePath = concept.path.slice(prefix.length);
    if (!relativePath || relativePath === concept.path && normalized) {
      continue;
    }

    const [firstSegment, ...rest] = relativePath.split("/");
    if (!firstSegment) {
      continue;
    }

    if (rest.length > 0) {
      const directoryPath = `${prefix}${firstSegment}`;
      directories.set(directoryPath, {
        type: "directory",
        name: firstSegment,
        path: directoryPath
      });
    } else {
      files.push({
        type: "file",
        name: firstSegment,
        path: concept.path,
        concept
      });
    }
  }

  const entries = [
    ...[...directories.values()].sort(compareEntry),
    ...files.sort(compareEntry)
  ];
  const parent = parentDir(normalized);

  return parent === null ? entries : [{ type: "parent", name: "..", path: parent }, ...entries];
}

export function directoryReadme(index: RepoIndex, path: string): Concept | undefined {
  const normalized = normalizePath(path);
  const prefix = normalized ? `${normalized}/` : "";
  const candidates = [`${prefix}README.md`, `${prefix}readme.md`, `${prefix}index.md`];
  return candidates.map((candidate) => conceptByPath(index, candidate)).find(Boolean);
}

export function siblingConcepts(index: RepoIndex, path: string): ReadonlyArray<Concept> {
  const directory = dirname(path);
  return index.concepts
    .filter((concept) => dirname(concept.path) === directory)
    .sort((left, right) => compareNames(basename(left.path), basename(right.path)));
}

export function breadcrumbs(path: string): ReadonlyArray<{ readonly label: string; readonly path: string }> {
  const parts = normalizePath(path).split("/").filter(Boolean);
  const crumbs: Array<{ label: string; path: string }> = [{ label: "Repository", path: "" }];

  let current = "";
  for (const part of parts) {
    current = current ? `${current}/${part}` : part;
    crumbs.push({ label: part, path: current });
  }

  return crumbs;
}

function compareEntry(left: DirectoryEntry, right: DirectoryEntry): number {
  return compareNames(left.name, right.name);
}

function compareNames(left: string, right: string): number {
  if (left.toLowerCase() === "index.md") {
    return -1;
  }
  if (right.toLowerCase() === "index.md") {
    return 1;
  }
  return left.localeCompare(right, undefined, { sensitivity: "base" });
}
