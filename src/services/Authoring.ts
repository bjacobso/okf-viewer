import fs from "node:fs";
import path from "node:path";

import { Effect, Schema } from "effect";
import YAML from "yaml";

import { isInsidePath, toRepoPath } from "../domain/paths.js";
import {
  ConvertConceptToDeckInput,
  CreateConceptInput,
  type ConvertConceptToDeckInput as ConvertConceptToDeckInputType,
  type CreateConceptInput as CreateConceptInputType,
  type CreateConceptResult
} from "../domain/schemas.js";
import { ExplorerError } from "./errors.js";

export const createConcept = (
  root: string,
  input: unknown
): Effect.Effect<CreateConceptResult, ExplorerError> =>
  Effect.try({
    try: () => {
      const decoded = Schema.decodeUnknownSync(CreateConceptInput)(input);
      return createConceptSync(root, decoded);
    },
    catch: (cause) =>
      new ExplorerError({
        message: cause instanceof Error ? cause.message : "Unable to create concept",
        cause
      })
  });

export const convertConceptToDeck = (
  root: string,
  input: unknown
): Effect.Effect<CreateConceptResult, ExplorerError> =>
  Effect.try({
    try: () => {
      const decoded = Schema.decodeUnknownSync(ConvertConceptToDeckInput)(input);
      return convertConceptToDeckSync(root, decoded);
    },
    catch: (cause) =>
      new ExplorerError({
        message: cause instanceof Error ? cause.message : "Unable to convert concept to deck",
        cause
      })
  });

function createConceptSync(root: string, input: CreateConceptInputType): CreateConceptResult {
  const bundle = sanitizePathPart(input.bundle);
  const slug = sanitizeSlug(input.slug);
  const title = input.title.trim();
  const type = input.type.trim();

  if (!bundle || !slug || !title || !type) {
    throw new Error("bundle, slug, title, and type are required");
  }

  const bundleDir = path.resolve(root, bundle);
  if (!isInsidePath(bundleDir, root) || !fs.existsSync(path.join(bundleDir, "index.md"))) {
    throw new Error(`Unknown OKF bundle: ${bundle}`);
  }

  const absolutePath = path.join(bundleDir, `${slug}.md`);
  if (!isInsidePath(absolutePath, bundleDir)) {
    throw new Error("Concept path must stay inside the selected bundle");
  }

  if (fs.existsSync(absolutePath)) {
    throw new Error(`Concept already exists: ${bundle}/${slug}.md`);
  }

  const templateInput = {
    title,
    type,
    ...(input.description?.trim() ? { description: input.description.trim() } : {}),
    ...(input.tags ? { tags: input.tags.map((tag) => tag.trim()).filter(Boolean) } : {}),
    ...(input.deck ? { deck: true } : {})
  };
  const body = conceptTemplate(templateInput);

  fs.writeFileSync(absolutePath, body);

  return {
    path: toRepoPath(`${bundle}/${slug}.md`),
    absolutePath,
    editorUrl: `vscode://file${encodeURI(absolutePath)}`
  };
}

function conceptTemplate(input: {
  readonly title: string;
  readonly type: string;
  readonly description?: string;
  readonly tags?: ReadonlyArray<string>;
  readonly deck?: boolean;
}): string {
  const tags = input.tags && input.tags.length > 0
    ? `[${input.tags.map((tag) => JSON.stringify(tag)).join(", ")}]`
    : "[]";

  return [
    "---",
    `type: ${quoteYaml(input.deck ? "Deck" : input.type)}`,
    `title: ${quoteYaml(input.title)}`,
    ...(input.description ? [`description: ${quoteYaml(input.description)}`] : []),
    `tags: ${tags}`,
    "status: draft",
    ...(input.deck
      ? [
          "deck:",
          "  theme: internal",
          "  aspectRatio: \"16:9\"",
          "  presenterNotes: true"
        ]
      : []),
    "---",
    "",
    `# ${input.title}`,
    "",
    ...(input.deck
      ? [
          "Opening slide.",
          "",
          "<!-- notes:",
          "Add presenter notes here.",
          "-->",
          "",
          "---",
          "",
          "## Next steps",
          "",
          "- First point",
          "- Second point",
          ""
        ]
      : []),
    ""
  ].join("\n");
}

function convertConceptToDeckSync(
  root: string,
  input: ConvertConceptToDeckInputType
): CreateConceptResult {
  const absolutePath = path.resolve(root, input.path);
  if (!isInsidePath(absolutePath, root) || !fs.existsSync(absolutePath)) {
    throw new Error(`Unknown concept: ${input.path}`);
  }

  const raw = fs.readFileSync(absolutePath, "utf8");
  const { frontmatter, body } = splitFrontmatter(raw);
  const nextFrontmatter = {
    ...frontmatter,
    type: "Deck",
    deck: {
      theme: "internal",
      aspectRatio: "16:9",
      presenterNotes: true,
      ...(isPlainRecord(frontmatter.deck) ? frontmatter.deck : {})
    }
  };

  fs.writeFileSync(absolutePath, ["---", YAML.stringify(nextFrontmatter).trim(), "---", "", body.trim(), ""].join("\n"));

  return {
    path: input.path,
    absolutePath,
    editorUrl: `vscode://file${encodeURI(absolutePath)}`
  };
}

function splitFrontmatter(raw: string): {
  readonly frontmatter: Record<string, unknown>;
  readonly body: string;
} {
  if (!raw.startsWith("---\n")) {
    return { frontmatter: {}, body: raw };
  }

  const end = raw.indexOf("\n---", 4);
  if (end === -1) {
    return { frontmatter: {}, body: raw };
  }

  const yamlText = raw.slice(4, end).trim();
  const bodyStart = raw.slice(end).startsWith("\n---\n") ? end + 5 : end + 4;
  const parsed = YAML.parse(yamlText);
  return {
    frontmatter: isPlainRecord(parsed) ? parsed : {},
    body: raw.slice(bodyStart).replace(/^\n/, "")
  };
}

function sanitizePathPart(value: string): string {
  return value.trim().replace(/^\/+|\/+$/g, "");
}

function sanitizeSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\.md$/i, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function quoteYaml(value: string): string {
  return JSON.stringify(value);
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
