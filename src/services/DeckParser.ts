import path from "node:path";

import { Context, Effect, Layer } from "effect";
import YAML from "yaml";

import {
  type Deck,
  type DeckMetadata,
  type DocLink,
  type Frontmatter,
  type Heading,
  type NoteSection,
  type RepoPath,
  type Slide,
  type SlideMetadata
} from "../domain/schemas.js";
import {
  isInsidePath,
  isMarkdownPath,
  stripAnchor,
  toAbsolute,
  toRepoPath
} from "../domain/paths.js";

export interface DeckParserInput {
  readonly root: string;
  readonly path: RepoPath;
  readonly title: string;
  readonly body: string;
  readonly frontmatter: Frontmatter;
  readonly existingMarkdown: ReadonlySet<RepoPath>;
}

export interface DeckParserService {
  readonly parse: (input: DeckParserInput) => Effect.Effect<Deck | undefined>;
}

export class DeckParser extends Context.Tag("DeckParser")<DeckParser, DeckParserService>() {}

export const makeDeckParser = (): DeckParserService => ({
  parse: (input) => Effect.succeed(parseDeck(input))
});

export const DeckParserLive = Layer.succeed(DeckParser, makeDeckParser());

export function parseDeck(input: DeckParserInput): Deck | undefined {
  if (!isDeckCapable(input.frontmatter)) {
    return undefined;
  }

  const metadata = normalizeDeckMetadata(input.frontmatter.deck);
  const slideBodies = splitSlides(input.body);
  const slides = slideBodies.flatMap((body, rawIndex) => {
    const slide = parseSlide({
      root: input.root,
      sourcePath: input.path,
      existingMarkdown: input.existingMarkdown,
      body,
      index: rawIndex
    });
    return slide.metadata.hide ? [] : [slide];
  }).map((slide, index) => ({ ...slide, index }));

  return {
    path: input.path,
    title: input.title,
    metadata,
    slides: uniquifySlideIds(slides)
  };
}

export function isDeckCapable(frontmatter: Frontmatter): boolean {
  return frontmatter.type?.toLowerCase() === "deck" || Boolean(frontmatter.deck);
}

export function splitSlides(body: string): Array<string> {
  const slides: Array<Array<string>> = [];
  let current: Array<string> = [];
  let inFence = false;
  const lines = body.split("\n");

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? "";
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
    }

    if (!inFence && /^\s*---\s*$/.test(line)) {
      pushSlide(slides, current);
      current = [];

      const metadataEnd = findMetadataEnd(lines, index + 1);
      if (metadataEnd !== undefined) {
        current.push(...lines.slice(index + 1, metadataEnd), lines[metadataEnd] ?? "---");
        index = metadataEnd;
      }
      continue;
    }

    current.push(line);
  }

  pushSlide(slides, current);
  return slides.map((lines) => lines.join("\n").trim()).filter((slide) => slide.length > 0);
}

function pushSlide(slides: Array<Array<string>>, lines: Array<string>): void {
  if (lines.join("\n").trim().length > 0) {
    slides.push(lines);
  }
}

function findMetadataEnd(lines: ReadonlyArray<string>, startIndex: number): number | undefined {
  const candidate: Array<string> = [];
  for (let index = startIndex; index < lines.length; index += 1) {
    const line = lines[index] ?? "";
    if (/^\s*---\s*$/.test(line)) {
      const yamlText = candidate.join("\n").trim();
      return looksLikeSlideMetadata(yamlText) ? index : undefined;
    }
    candidate.push(line);
  }
  return undefined;
}

export function extractSlideNotes(body: string): {
  readonly body: string;
  readonly notes?: string;
  readonly noteSections: ReadonlyArray<NoteSection>;
  readonly hasUnclosedNotes: boolean;
} {
  const notesPattern = /<!--\s*notes:\s*([\s\S]*?)-->/gi;
  const notes: Array<string> = [];
  const cleaned = body.replace(notesPattern, (_match, note: string) => {
    notes.push(note.trim());
    return "";
  });
  const slidevNotes = extractFinalHtmlComment(cleaned);
  const bodyWithoutNotes = slidevNotes
    ? cleaned.slice(0, slidevNotes.start).trim()
    : cleaned.trim();
  const allNotes = [...notes, ...(slidevNotes ? [slidevNotes.body] : [])]
    .map((note) => note.trim())
    .filter((note) => note.length > 0);
  const joinedNotes = allNotes.join("\n\n");

  return {
    body: bodyWithoutNotes,
    ...(joinedNotes.length > 0 ? { notes: joinedNotes } : {}),
    noteSections: splitNoteSections(joinedNotes),
    hasUnclosedNotes: /<!--\s*notes:/i.test(bodyWithoutNotes)
  };
}

export function extractHeadings(body: string): Array<Heading> {
  return body
    .split("\n")
    .flatMap((line) => {
      const match = /^(#{1,6})\s+(.+?)\s*#*$/.exec(line);
      if (!match) {
        return [];
      }
      const text = match[2]?.trim() ?? "";
      return [
        {
          depth: match[1]?.length ?? 1,
          text,
          slug: slugify(text)
        }
      ];
    });
}

export function extractLinks(
  root: string,
  sourcePath: RepoPath,
  body: string,
  existingMarkdown: ReadonlySet<RepoPath>
): Array<DocLink> {
  const links: Array<DocLink> = [];
  const markdownLinkPattern = /!?\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  let match: RegExpExecArray | null;

  while ((match = markdownLinkPattern.exec(body)) !== null) {
    const label = match[1] ?? "";
    const href = match[2] ?? "";
    links.push(normalizeLink(root, sourcePath, label, href, existingMarkdown));
  }

  return links;
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[`"'’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function parseSlide(input: {
  readonly root: string;
  readonly sourcePath: RepoPath;
  readonly existingMarkdown: ReadonlySet<RepoPath>;
  readonly body: string;
  readonly index: number;
}): Slide {
  const { metadata, body } = extractSlideMetadata(input.body);
  const notesResult = extractSlideNotes(body);
  const headings = extractHeadings(notesResult.body);
  const title = metadata.title ?? headings[0]?.text ?? `Slide ${input.index + 1}`;
  const id = slugify(title) || headings[0]?.slug || `slide-${input.index + 1}`;
  const links = extractLinks(input.root, input.sourcePath, notesResult.body, input.existingMarkdown);

  return {
    id,
    index: input.index,
    title,
    metadata,
    body: notesResult.body,
    ...(notesResult.notes ? { notes: notesResult.notes } : {}),
    noteSections: [...notesResult.noteSections],
    headings,
    links
  };
}

export function extractSlideMetadata(body: string): { metadata: SlideMetadata; body: string } {
  const trimmedStart = body.replace(/^\s+/, "");
  const explicit = extractExplicitMetadataBlock(trimmedStart);
  if (explicit) {
    return explicit;
  }

  const separator = trimmedStart.search(/^\s*---\s*$/m);
  if (separator <= 0) {
    return { metadata: emptySlideMetadata(), body };
  }

  const yamlText = trimmedStart.slice(0, separator).trim();
  if (!looksLikeSlideMetadata(yamlText)) {
    return { metadata: emptySlideMetadata(), body };
  }

  const afterSeparator = trimmedStart.slice(separator).replace(/^\s*---\s*(?:\n|$)/, "");
  return {
    metadata: normalizeSlideMetadata(parseYamlRecord(yamlText)),
    body: afterSeparator.replace(/^\n/, "")
  };
}

function extractExplicitMetadataBlock(body: string): { metadata: SlideMetadata; body: string } | undefined {
  if (!body.startsWith("---\n")) {
    return undefined;
  }

  const end = body.indexOf("\n---", 4);
  if (end === -1) {
    return undefined;
  }

  const yamlText = body.slice(4, end).trim();
  if (!looksLikeSlideMetadata(yamlText)) {
    return undefined;
  }

  const bodyStart = body.slice(end).startsWith("\n---\n") ? end + 5 : end + 4;
  return {
    metadata: normalizeSlideMetadata(parseYamlRecord(yamlText)),
    body: body.slice(bodyStart).replace(/^\n/, "")
  };
}

function looksLikeSlideMetadata(yamlText: string): boolean {
  if (yamlText.length === 0) {
    return false;
  }

  try {
    const parsed = parseYamlRecord(yamlText);
    return Boolean(parsed) && typeof parsed === "object" && !Array.isArray(parsed);
  } catch {
    return false;
  }
}

function parseYamlRecord(yamlText: string): Record<string, unknown> {
  const parsed = YAML.parse(yamlText);
  return parsed && typeof parsed === "object" && !Array.isArray(parsed)
    ? parsed as Record<string, unknown>
    : {};
}

function normalizeSlideMetadata(record: Record<string, unknown>): SlideMetadata {
  const allowedKeys = new Set(["layout", "title", "class", "background", "transition", "hide"]);
  return {
    ...(typeof record.layout === "string" ? { layout: record.layout } : {}),
    ...(typeof record.title === "string" ? { title: record.title } : {}),
    ...(typeof record.class === "string" ? { class: record.class } : {}),
    ...(typeof record.background === "string" ? { background: record.background } : {}),
    ...(typeof record.transition === "string" ? { transition: record.transition } : {}),
    ...(typeof record.hide === "boolean" ? { hide: record.hide } : {}),
    unknownKeys: Object.keys(record).filter((key) => !allowedKeys.has(key)).sort()
  };
}

function emptySlideMetadata(): SlideMetadata {
  return { unknownKeys: [] };
}

function extractFinalHtmlComment(body: string): { start: number; body: string } | undefined {
  const match = /\n?\s*<!--\s*([\s\S]*?)\s*-->\s*$/.exec(body);
  if (!match || match.index === undefined) {
    return undefined;
  }
  const note = match[1]?.trim() ?? "";
  if (!note || /^notes:/i.test(note)) {
    return undefined;
  }
  return { start: match.index, body: note };
}

function splitNoteSections(notes: string): Array<NoteSection> {
  if (notes.trim().length === 0) {
    return [];
  }

  return notes
    .split(/^\s*\[click\]\s*$/gim)
    .map((section) => section.trim())
    .filter((section) => section.length > 0)
    .map((body, index) => ({ index, body }));
}

function normalizeDeckMetadata(value: Frontmatter["deck"]): DeckMetadata {
  if (!value || typeof value !== "object") {
    return {};
  }

  const record = value as Record<string, unknown>;
  return {
    ...(typeof record.theme === "string" ? { theme: record.theme } : {}),
    ...(record.aspectRatio === "16:9" || record.aspectRatio === "4:3"
      ? { aspectRatio: record.aspectRatio }
      : {}),
    ...(typeof record.presenterNotes === "boolean" ? { presenterNotes: record.presenterNotes } : {})
  };
}

function uniquifySlideIds(slides: Array<Slide>): Array<Slide> {
  const seen = new Map<string, number>();
  return slides.map((slide) => {
    const count = seen.get(slide.id) ?? 0;
    seen.set(slide.id, count + 1);
    if (count === 0) {
      return slide;
    }
    return {
      ...slide,
      id: `${slide.id}-${count + 1}`
    };
  });
}

function normalizeLink(
  root: string,
  sourcePath: RepoPath,
  label: string,
  href: string,
  existingMarkdown: ReadonlySet<RepoPath>
): DocLink {
  if (href.startsWith("#")) {
    return {
      kind: "anchor",
      href,
      label,
      sourcePath,
      anchor: href.slice(1)
    };
  }

  if (/^[a-z][a-z0-9+.-]*:/i.test(href)) {
    return {
      kind: "external",
      href,
      label,
      sourcePath
    };
  }

  const { hrefPath, anchor } = stripAnchor(href);
  const sourceDirectory = path.dirname(toAbsolute(root, sourcePath));
  const targetAbsolute = path.resolve(sourceDirectory, hrefPath);
  const targetRepoPath = isInsidePath(targetAbsolute, root) ? toRepoPath(path.relative(root, targetAbsolute)) : undefined;

  if (targetRepoPath?.startsWith(".context/")) {
    return {
      kind: "source-context",
      href,
      label,
      sourcePath,
      targetPath: targetRepoPath,
      ...(anchor ? { anchor } : {})
    };
  }

  if (!isMarkdownPath(hrefPath)) {
    return {
      kind: "asset",
      href,
      label,
      sourcePath,
      ...(targetRepoPath ? { targetPath: targetRepoPath } : {}),
      ...(anchor ? { anchor } : {})
    };
  }

  if (targetRepoPath && existingMarkdown.has(targetRepoPath)) {
    return {
      kind: "local-doc",
      href,
      label,
      sourcePath,
      targetPath: targetRepoPath,
      ...(anchor ? { anchor } : {})
    };
  }

  return {
    kind: "broken-local",
    href,
    label,
    sourcePath,
    ...(targetRepoPath ? { targetPath: targetRepoPath } : {}),
    ...(anchor ? { anchor } : {})
  };
}
