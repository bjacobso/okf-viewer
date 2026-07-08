import { describe, expect, it } from "vitest";

import { highlightCode, languageFromClassName } from "../src/web/client/components/Markdown.js";

describe("Markdown code rendering helpers", () => {
  it("preserves language classes from fenced code blocks", () => {
    expect(languageFromClassName("language-ts")).toBe("ts");
    expect(languageFromClassName("hljs language-mermaid")).toBe("mermaid");
    expect(languageFromClassName(undefined)).toBeUndefined();
  });

  it("highlights known languages and falls back safely for unknown languages", () => {
    expect(highlightCode("const value = 1;", "ts")).toContain("hljs-keyword");
    expect(highlightCode("<unsafe>", "unknown-language")).toBe("&lt;unsafe&gt;");
  });
});
