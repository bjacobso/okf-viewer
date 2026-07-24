export interface TocHeading {
  readonly id: string;
  readonly text: string;
  readonly depth: number;
  readonly line: number;
}

/**
 * Extract ATX headings (`#` .. `######`) from Markdown source, skipping fenced
 * code blocks. Slugs are GitHub-style and de-duplicated in document order, so
 * the returned ids are stable and unique.
 */
export function extractHeadings(markdown: string): ReadonlyArray<TocHeading> {
  const lines = markdown.split(/\r?\n/);
  const found: Array<{ text: string; depth: number; line: number }> = [];
  let fenceMarker: string | null = null;

  lines.forEach((rawLine, index) => {
    const fence = /^\s*(`{3,}|~{3,})/.exec(rawLine);
    if (fence) {
      const marker = fence[1]![0]!;
      if (fenceMarker === null) {
        fenceMarker = marker;
      } else if (fenceMarker === marker) {
        fenceMarker = null;
      }
      return;
    }
    if (fenceMarker !== null) {
      return;
    }
    const heading = /^ {0,3}(#{1,6})\s+(.*?)(?:\s+#+)?\s*$/.exec(rawLine);
    if (heading) {
      const text = stripInlineMarkdown(heading[2]!.trim());
      if (text) {
        found.push({ text, depth: heading[1]!.length, line: index + 1 });
      }
    }
  });

  const seen = new Map<string, number>();
  return found.map((entry) => {
    const base = slugify(entry.text) || "section";
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return {
      id: count === 0 ? base : `${base}-${count}`,
      text: entry.text,
      depth: entry.depth,
      line: entry.line
    };
  });
}

/** Map each heading's source line number to its anchor id. */
export function headingIdByLine(markdown: string): ReadonlyMap<number, string> {
  return new Map(extractHeadings(markdown).map((heading) => [heading.line, heading.id]));
}

export function slugify(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function stripInlineMarkdown(text: string): string {
  return text
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/_([^_]+)_/g, "$1")
    .replace(/~~([^~]+)~~/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .trim();
}
