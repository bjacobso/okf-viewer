import { describe, expect, it } from "vitest";

import { escapeHtml, hasMathMarkdown, highlightCode, languageFromClassName, withLineNumbers } from "../src/web/client/components/Markdown.js";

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

  it("escapes HTML entities before fallback code rendering", () => {
    expect(escapeHtml("<tag attr=\"value\">&</tag>")).toBe("&lt;tag attr=&quot;value&quot;&gt;&amp;&lt;/tag&gt;");
  });

  it("wraps highlighted code with stable line-number markup", () => {
    expect(withLineNumbers("one\ntwo")).toBe([
      '<span class="CodeLineNumber">1</span><span class="CodeLineContent">one</span>',
      '<span class="CodeLineNumber">2</span><span class="CodeLineContent">two</span>'
    ].join(""));
  });

  it("detects Markdown math before lazy-loading KaTeX styles", () => {
    expect(hasMathMarkdown("Inline $a + b$ math")).toBe(true);
    expect(hasMathMarkdown(["$$", "x = 1", "$$"].join("\n"))).toBe(true);
    expect(hasMathMarkdown("Price is \\$10 and no math")).toBe(false);
  });
});
