import fs from "node:fs";
import path from "node:path";

import { Context, Effect, Layer } from "effect";
import katex from "katex";
import YAML from "yaml";

import {
  type BundleSummary,
  type Concept,
  type Frontmatter,
  type RepoIndex,
  type RepoPath,
  type ValidationFinding
} from "../domain/schemas.js";
import {
  fromRoot,
  isIndexPath,
  toRepoPath
} from "../domain/paths.js";
import {
  extractHeadings,
  extractLinks,
  extractSlideNotes,
  isDeckCapable,
  parseDeck
} from "./DeckParser.js";
import { RepoIndexError } from "./errors.js";

export interface RepositoryIndexService {
  readonly load: Effect.Effect<RepoIndex, RepoIndexError>;
  readonly validate: Effect.Effect<ReadonlyArray<ValidationFinding>, RepoIndexError>;
}

export class RepositoryIndex extends Context.Tag("RepositoryIndex")<
  RepositoryIndex,
  RepositoryIndexService
>() {}

export const RepositoryIndexLive = (root: string): Layer.Layer<RepositoryIndex> =>
  Layer.succeed(RepositoryIndex, makeRepositoryIndex(root));

export const makeRepositoryIndex = (root: string): RepositoryIndexService => {
  const load = Effect.try({
    try: () => buildRepoIndex(root),
    catch: (cause) =>
      new RepoIndexError({
        message: `Unable to build OKF Viewer index for ${root}`,
        cause
      })
  });

  return {
    load,
    validate: load.pipe(Effect.map((index) => index.validation))
  };
};

const ignoredDirectoryNames = new Set([
  ".git",
  ".context",
  "node_modules",
  "dist",
  "build",
  "coverage",
  ".next",
  ".vite"
]);

const binaryExtensions = new Set([
  ".gif",
  ".jpeg",
  ".jpg",
  ".pdf",
  ".png",
  ".sqlite",
  ".webp",
  ".zip"
]);

const supportedSlideLayouts = new Set([
  "default",
  "cover",
  "center",
  "two-cols",
  "image-left",
  "image-right"
]);

function buildRepoIndex(rootInput: string): RepoIndex {
  const root = path.resolve(rootInput);
  const markdownPaths = walkMarkdownFiles(root);
  const bundleNames = discoverBundles(root);
  const existingMarkdown = new Set(markdownPaths.map((filePath) => fromRoot(root, filePath)));
  const concepts = markdownPaths
    .map((filePath) => parseConcept(root, filePath, bundleNames, existingMarkdown))
    .sort((a, b) => a.path.localeCompare(b.path));

  const validation = validateConcepts(root, concepts);
  const bundles = buildBundleSummaries(bundleNames, concepts, validation);

  return {
    root,
    title: repositoryTitle(root, concepts),
    bundles,
    concepts,
    validation,
    generatedAt: new Date().toISOString()
  };
}

function repositoryTitle(root: string, concepts: ReadonlyArray<Concept>): string {
  const rootIndex = concepts.find((concept) => concept.path.toLowerCase() === "index.md");
  if (rootIndex) {
    return rootIndex.title;
  }

  const readme = concepts.find((concept) => concept.path.toLowerCase() === "readme.md");
  if (readme) {
    return readme.title;
  }

  return path
    .basename(root)
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function walkMarkdownFiles(root: string): Array<string> {
  const files: Array<string> = [];

  const visit = (directory: string) => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const absolutePath = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        if (!ignoredDirectoryNames.has(entry.name)) {
          visit(absolutePath);
        }
        continue;
      }

      if (!entry.isFile()) {
        continue;
      }

      if (binaryExtensions.has(path.extname(entry.name).toLowerCase())) {
        continue;
      }

      if (entry.name.toLowerCase().endsWith(".md")) {
        files.push(absolutePath);
      }
    }
  };

  visit(root);
  return files;
}

function discoverBundles(root: string): Set<string> {
  const bundleNames = new Set<string>();
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory() || ignoredDirectoryNames.has(entry.name)) {
      continue;
    }

    if (fs.existsSync(path.join(root, entry.name, "index.md"))) {
      bundleNames.add(entry.name);
    }
  }
  return bundleNames;
}

function parseConcept(
  root: string,
  filePath: string,
  bundleNames: Set<string>,
  existingMarkdown: Set<RepoPath>
): Concept {
  const raw = fs.readFileSync(filePath, "utf8");
  const repoPath = fromRoot(root, filePath);
  const { frontmatter, body, error: frontmatterError } = parseFrontmatter(raw);
  const headings = extractHeadings(body);
  const firstHeading = headings[0]?.text;
  const title = nonEmpty(frontmatter.title) ?? firstHeading ?? titleFromPath(repoPath);
  const bundle = bundleForPath(repoPath, bundleNames);
  const links = extractLinks(root, repoPath, body, existingMarkdown);
  const absolutePath = path.resolve(filePath);
  const deck = parseDeck({
    root,
    path: repoPath,
    title,
    body,
    frontmatter,
    existingMarkdown
  });

  return {
    path: repoPath,
    absolutePath,
    editorUrl: toEditorUrl(absolutePath),
    ...(bundle ? { bundle } : {}),
    isIndex: isIndexPath(repoPath),
    frontmatter,
    ...(frontmatterError ? { frontmatterError } : {}),
    title,
    ...(nonEmpty(frontmatter.description) ? { description: nonEmpty(frontmatter.description) } : {}),
    tags: frontmatter.tags ?? [],
    body,
    raw,
    headings,
    links,
    ...(deck ? { deck } : {})
  };
}

function parseFrontmatter(raw: string): { frontmatter: Frontmatter; body: string; error?: string } {
  if (!raw.startsWith("---\n")) {
    return { frontmatter: {}, body: raw };
  }

  const end = raw.indexOf("\n---", 4);
  if (end === -1) {
    return { frontmatter: {}, body: raw };
  }

  const yamlText = raw.slice(4, end).trim();
  const bodyStart = raw.slice(end).startsWith("\n---\n") ? end + 5 : end + 4;
  const body = raw.slice(bodyStart).replace(/^\n/, "");

  try {
    const parsed = yamlText.length > 0 ? YAML.parse(yamlText) : {};
    return { frontmatter: normalizeFrontmatter(parsed), body };
  } catch (cause) {
    return {
      frontmatter: {},
      body,
      error: cause instanceof Error ? cause.message : "Invalid YAML frontmatter."
    };
  }
}

function normalizeFrontmatter(value: unknown): Frontmatter {
  if (!value || typeof value !== "object") {
    return {};
  }

  const record = value as Record<string, unknown>;
  const tags = normalizeStringArray(record.tags);
  const systems = normalizeStringArray(record.systems);

  return {
    ...(typeof record.type === "string" ? { type: record.type } : {}),
    ...(typeof record.title === "string" ? { title: record.title } : {}),
    ...(typeof record.description === "string" ? { description: record.description } : {}),
    ...(tags ? { tags } : {}),
    ...(typeof record.customer === "string" ? { customer: record.customer } : {}),
    ...(systems ? { systems } : {}),
    ...(typeof record.status === "string" ? { status: record.status } : {}),
    ...(typeof record.owner === "string" ? { owner: record.owner } : {}),
    ...(typeof record.date === "string" || record.date instanceof Date ? { date: record.date } : {}),
    ...(isPlainRecord(record.deck) ? { deck: record.deck } : {})
  };
}

function normalizeStringArray(value: unknown): Array<string> | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  const normalized = value.filter((entry): entry is string => typeof entry === "string");
  return normalized.length > 0 ? normalized : undefined;
}

function validateConcepts(root: string, concepts: Array<Concept>): Array<ValidationFinding> {
  const findings: Array<ValidationFinding> = [];
  const conceptsByTitle = new Map<string, Array<Concept>>();

  for (const concept of concepts) {
    if (concept.frontmatterError) {
      findings.push({
        severity: "error",
        code: "invalid-frontmatter",
        path: concept.path,
        message: "Unable to parse YAML frontmatter.",
        detail: `${concept.frontmatterError} Wrap values containing a colon in quotes, e.g. description: "Effect DSL: programs".`
      });
    }

    if (concept.bundle && !concept.isIndex) {
      if (!nonEmpty(concept.frontmatter.type)) {
        findings.push({
          severity: "error",
          code: "missing-type",
          path: concept.path,
          message: "OKF concept files must include a non-empty frontmatter type.",
          detail: "Add a YAML field such as type: RFC, type: Plan, type: Note, or another practical concept category."
        });
      }

      if (!nonEmpty(concept.frontmatter.title)) {
        findings.push({
          severity: "error",
          code: "missing-title",
          path: concept.path,
          message: "OKF concept files must include a non-empty frontmatter title.",
          detail: "Add a YAML title field. OKF Viewer uses this as the canonical display name."
        });
      }
    }

    for (const link of concept.links) {
      if (link.kind === "broken-local") {
        findings.push({
          severity: "error",
          code: "broken-local-link",
          path: concept.path,
          message: `Broken local Markdown link: ${link.href}`,
          ...(link.targetPath ? { detail: `Resolved target: ${link.targetPath}` } : {})
        });
      }

      if (link.kind === "source-context") {
        findings.push({
          severity: "warning",
          code: "source-context-reference",
          path: concept.path,
          message: `References source context outside curated OKF bundles: ${link.href}`,
          detail: "Source context is allowed as a reference, but it is not treated as curated knowledge."
        });
      }
    }

    findings.push(...validateDeck(root, concept));
    findings.push(...validateMarkdownEnhancements(concept));

    if (concept.bundle && !concept.isIndex) {
      const key = `${concept.bundle}:${concept.title.toLowerCase()}`;
      const entries = conceptsByTitle.get(key) ?? [];
      entries.push(concept);
      conceptsByTitle.set(key, entries);
    }
  }

  for (const duplicates of conceptsByTitle.values()) {
    if (duplicates.length < 2) {
      continue;
    }

    for (const concept of duplicates) {
      findings.push({
        severity: "warning",
        code: "duplicate-title",
        path: concept.path,
        message: `Duplicate concept title in ${concept.bundle}: ${concept.title}`,
        detail: duplicates.map((duplicate) => duplicate.path).join(", ")
      });
    }
  }

  return findings.sort((a, b) => a.path.localeCompare(b.path) || a.code.localeCompare(b.code));
}

function validateDeck(root: string, concept: Concept): Array<ValidationFinding> {
  const findings: Array<ValidationFinding> = [];
  const deck = concept.deck;

  if (!deck) {
    if (isDeckCapable(concept.frontmatter) && extractSlideNotes(concept.body).hasUnclosedNotes) {
      findings.push({
        severity: "error",
        code: "deck-unclosed-notes",
        path: concept.path,
        message: "Presenter notes comment is unclosed.",
        detail: "Close notes blocks with -->."
      });
    }
    return findings;
  }

  if (deck.slides.length === 0) {
    findings.push({
      severity: "error",
      code: "deck-empty",
      path: concept.path,
      message: "Deck has no slides.",
      detail: "Add Markdown content after the deck frontmatter."
    });
  }

  const frontmatterDeck = concept.frontmatter.deck;
  if (frontmatterDeck && typeof frontmatterDeck === "object") {
    const allowedKeys = new Set(["theme", "aspectRatio", "presenterNotes"]);
    for (const key of Object.keys(frontmatterDeck)) {
      if (!allowedKeys.has(key)) {
        findings.push({
          severity: "warning",
          code: "deck-unknown-metadata",
          path: concept.path,
          message: `Unsupported deck metadata key: ${key}`,
          detail: "Supported keys are theme, aspectRatio, and presenterNotes."
        });
      }
    }

    const aspectRatio = (frontmatterDeck as Record<string, unknown>).aspectRatio;
    if (aspectRatio !== undefined && aspectRatio !== "16:9" && aspectRatio !== "4:3") {
      findings.push({
        severity: "error",
        code: "deck-invalid-aspect-ratio",
        path: concept.path,
        message: `Unsupported deck aspectRatio: ${String(aspectRatio)}`,
        detail: "Use aspectRatio: \"16:9\" or aspectRatio: \"4:3\"."
      });
    }
  }

  if (extractSlideNotes(concept.body).hasUnclosedNotes) {
    findings.push({
      severity: "error",
      code: "deck-unclosed-notes",
      path: concept.path,
      message: "Presenter notes comment is unclosed.",
      detail: "Close notes blocks with -->."
    });
  }

  const ids = new Map<string, number>();
  const baseIds = new Map<string, number>();
  for (const slide of deck.slides) {
    ids.set(slide.id, (ids.get(slide.id) ?? 0) + 1);
    const baseId = slide.headings[0]?.slug ?? slide.id;
    baseIds.set(baseId, (baseIds.get(baseId) ?? 0) + 1);

    if (slide.headings.length === 0) {
      findings.push({
        severity: "warning",
        code: "deck-slide-missing-heading",
        path: concept.path,
        message: `Slide ${slide.index + 1} has no heading-derived title.`,
        detail: "Add a Markdown heading so the slide has a useful title in overview and navigation."
      });
    }

    for (const key of slide.metadata.unknownKeys) {
      findings.push({
        severity: "warning",
        code: "deck-slide-unknown-metadata",
        path: concept.path,
        message: `Unsupported slide metadata key on slide ${slide.index + 1}: ${key}`,
        detail: "Supported slide metadata keys are layout, title, class, background, transition, and hide."
      });
    }

    if (slide.metadata.layout && !supportedSlideLayouts.has(slide.metadata.layout)) {
      findings.push({
        severity: "warning",
        code: "deck-unsupported-layout",
        path: concept.path,
        message: `Unsupported slide layout on slide ${slide.index + 1}: ${slide.metadata.layout}`,
        detail: `Supported layouts are ${[...supportedSlideLayouts].join(", ")}.`
      });
    }

    if (slide.metadata.background) {
      const backgroundPath = resolveLocalAssetPath(root, concept.path, slide.metadata.background);
      if (backgroundPath && !fs.existsSync(path.resolve(root, backgroundPath))) {
        findings.push({
          severity: "error",
          code: "deck-missing-background",
          path: concept.path,
          message: `Missing slide background on slide ${slide.index + 1}: ${slide.metadata.background}`,
          detail: `Resolved target: ${backgroundPath}`
        });
      }
    }

    for (const link of slide.links) {
      if (link.kind === "broken-local") {
        findings.push({
          severity: "error",
          code: "deck-broken-local-link",
          path: concept.path,
          message: `Broken slide link on slide ${slide.index + 1}: ${link.href}`,
          ...(link.targetPath ? { detail: `Resolved target: ${link.targetPath}` } : {})
        });
      }

      if (link.kind === "asset" && link.targetPath && !fs.existsSync(path.resolve(root, link.targetPath))) {
        findings.push({
          severity: "error",
          code: "deck-missing-asset",
          path: concept.path,
          message: `Missing slide asset on slide ${slide.index + 1}: ${link.href}`,
          detail: `Resolved target: ${link.targetPath}`
        });
      }
    }
  }

  for (const [id, count] of ids) {
    if (count > 1) {
      findings.push({
        severity: "warning",
        code: "deck-duplicate-slide-id",
        path: concept.path,
        message: `Duplicate slide id: ${id}`,
        detail: "Use distinct slide headings so deep links remain stable."
      });
    }
  }

  for (const [id, count] of baseIds) {
    if (count > 1) {
      findings.push({
        severity: "warning",
        code: "deck-duplicate-slide-id",
        path: concept.path,
        message: `Duplicate slide id: ${id}`,
        detail: "Use distinct slide headings so deep links remain stable."
      });
    }
  }

  return findings;
}

function validateMarkdownEnhancements(concept: Concept): Array<ValidationFinding> {
  const findings: Array<ValidationFinding> = [];

  for (const block of extractFencedCodeBlocks(concept.body)) {
    if (block.language === "mermaid" && block.code.trim().length === 0) {
      findings.push({
        severity: "error",
        code: "empty-mermaid-diagram",
        path: concept.path,
        message: "Mermaid code block is empty.",
        detail: "Add a Mermaid diagram body or remove the empty fenced block."
      });
    }
  }

  if (hasUnbalancedMathBlocks(concept.body)) {
    findings.push({
      severity: "error",
      code: "unclosed-math-block",
      path: concept.path,
      message: "Markdown contains an unclosed $$ math block.",
      detail: "Close display math blocks with a matching $$ delimiter."
    });
  }

  for (const math of extractMathExpressions(concept.body)) {
    try {
      katex.renderToString(math.expression, {
        displayMode: math.displayMode,
        throwOnError: true
      });
    } catch (cause) {
      findings.push({
        severity: "error",
        code: "invalid-math",
        path: concept.path,
        message: `Invalid ${math.displayMode ? "display" : "inline"} math expression.`,
        detail: cause instanceof Error ? cause.message : "KaTeX could not parse this math expression."
      });
    }
  }

  return findings;
}

function extractFencedCodeBlocks(body: string): Array<{ language: string; code: string }> {
  const blocks: Array<{ language: string; code: string }> = [];
  const pattern = /^```([a-zA-Z0-9_-]+)?[^\n]*\n([\s\S]*?)^```$/gm;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(body)) !== null) {
    blocks.push({
      language: (match[1] ?? "").toLowerCase(),
      code: match[2] ?? ""
    });
  }

  return blocks;
}

function hasUnbalancedMathBlocks(body: string): boolean {
  const withoutCode = body.replace(/^```[\s\S]*?^```$/gm, "");
  const matches = withoutCode.match(/^\s*\$\$\s*$/gm) ?? [];
  return matches.length % 2 !== 0;
}

function extractMathExpressions(body: string): Array<{ expression: string; displayMode: boolean }> {
  const withoutCode = body.replace(/^```[\s\S]*?^```$/gm, "");
  const expressions: Array<{ expression: string; displayMode: boolean }> = [];
  const displayPattern = /^\s*\$\$\s*$([\s\S]*?)^\s*\$\$\s*$/gm;
  let displayMatch: RegExpExecArray | null;

  while ((displayMatch = displayPattern.exec(withoutCode)) !== null) {
    const expression = displayMatch[1]?.trim() ?? "";
    if (expression.length > 0) {
      expressions.push({ expression, displayMode: true });
    }
  }

  const withoutDisplay = withoutCode.replace(displayPattern, "");
  const inlinePattern = /(^|[^\\$])\$([^$\n]+?)\$/g;
  let inlineMatch: RegExpExecArray | null;

  while ((inlineMatch = inlinePattern.exec(withoutDisplay)) !== null) {
    const expression = inlineMatch[2]?.trim() ?? "";
    if (expression.length > 0) {
      expressions.push({ expression, displayMode: false });
    }
  }

  return expressions;
}

function resolveLocalAssetPath(root: string, sourcePath: RepoPath, href: string): RepoPath | undefined {
  if (/^[a-z][a-z0-9+.-]*:/i.test(href)) {
    return undefined;
  }

  const cleanHref = href.split("#")[0] ?? "";
  const sourceDirectory = path.dirname(path.resolve(root, sourcePath));
  const targetAbsolute = path.resolve(sourceDirectory, cleanHref);
  const relative = path.relative(root, targetAbsolute);
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    return undefined;
  }

  return toRepoPath(relative);
}

function buildBundleSummaries(
  bundleNames: Set<string>,
  concepts: Array<Concept>,
  validation: Array<ValidationFinding>
): Array<BundleSummary> {
  return [...bundleNames].sort().map((bundleName) => {
    const bundleConcepts = concepts.filter((concept) => concept.bundle === bundleName);
    const index = bundleConcepts.find((concept) => concept.path === `${bundleName}/index.md`);
    const validationCount = validation.filter((finding) => finding.path.startsWith(`${bundleName}/`)).length;

    return {
      name: bundleName,
      path: toRepoPath(bundleName),
      indexPath: toRepoPath(`${bundleName}/index.md`),
      title: index?.title ?? bundleName,
      ...(index?.description ? { description: index.description } : {}),
      conceptCount: bundleConcepts.filter((concept) => !concept.isIndex).length,
      validationCount
    };
  });
}

function bundleForPath(repoPath: RepoPath, bundleNames: Set<string>): string | undefined {
  const [firstSegment] = repoPath.split("/");
  return firstSegment && bundleNames.has(firstSegment) ? firstSegment : undefined;
}

function titleFromPath(repoPath: RepoPath): string {
  const basename = path.basename(repoPath, path.extname(repoPath));
  return basename
    .split(/[-_]/g)
    .filter(Boolean)
    .map((part) => part.slice(0, 1).toUpperCase() + part.slice(1))
    .join(" ");
}

function nonEmpty(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : undefined;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function toEditorUrl(absolutePath: string): string {
  return `vscode://file${encodeURI(absolutePath)}`;
}
