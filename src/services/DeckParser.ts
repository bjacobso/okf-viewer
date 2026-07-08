import path from "node:path";

import { Context, Effect, Layer } from "effect";

import {
  type Deck,
  type DeckMetadata,
  type DocLink,
  type Frontmatter,
  type Heading,
  type RepoPath,
  type Slide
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
  const slides = slideBodies.map((body, index) =>
    parseSlide({
      root: input.root,
      sourcePath: input.path,
      existingMarkdown: input.existingMarkdown,
      body,
      index
    })
  );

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
  const slides: Array<Array<string>> = [[]];
  let inFence = false;

  for (const line of body.split("\n")) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
    }

    if (!inFence && /^\s*---\s*$/.test(line)) {
      slides.push([]);
      continue;
    }

    slides[slides.length - 1]?.push(line);
  }

  return slides.map((lines) => lines.join("\n").trim()).filter((slide) => slide.length > 0);
}

export function extractSlideNotes(body: string): {
  readonly body: string;
  readonly notes?: string;
  readonly hasUnclosedNotes: boolean;
} {
  const notesPattern = /<!--\s*notes:\s*([\s\S]*?)-->/gi;
  const notes: Array<string> = [];
  const cleaned = body.replace(notesPattern, (_match, note: string) => {
    notes.push(note.trim());
    return "";
  });

  return {
    body: cleaned.trim(),
    ...(notes.length > 0 ? { notes: notes.join("\n\n") } : {}),
    hasUnclosedNotes: /<!--\s*notes:/i.test(cleaned)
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
  const notesResult = extractSlideNotes(input.body);
  const headings = extractHeadings(notesResult.body);
  const title = headings[0]?.text ?? `Slide ${input.index + 1}`;
  const id = headings[0]?.slug ?? `slide-${input.index + 1}`;
  const links = extractLinks(input.root, input.sourcePath, notesResult.body, input.existingMarkdown);

  return {
    id,
    index: input.index,
    title,
    body: notesResult.body,
    ...(notesResult.notes ? { notes: notesResult.notes } : {}),
    headings,
    links
  };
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
