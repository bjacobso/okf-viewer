import Box from "@mui/material/Box";
import Checkbox from "@mui/material/Checkbox";
import Alert from "@mui/material/Alert";
import Link from "@mui/material/Link";
import Paper from "@mui/material/Paper";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import hljs from "highlight.js/lib/core";
import bash from "highlight.js/lib/languages/bash";
import css from "highlight.js/lib/languages/css";
import javascript from "highlight.js/lib/languages/javascript";
import json from "highlight.js/lib/languages/json";
import markdown from "highlight.js/lib/languages/markdown";
import typescript from "highlight.js/lib/languages/typescript";
import xml from "highlight.js/lib/languages/xml";
import yaml from "highlight.js/lib/languages/yaml";
import { useEffect, useId, useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import type { Components } from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { loadMermaidRenderer } from "../mermaid.js";
import { useScrollContainer } from "../scroll.js";
import { headingIdByLine } from "../toc.js";

hljs.registerLanguage("bash", bash);
hljs.registerLanguage("css", css);
hljs.registerLanguage("html", xml);
hljs.registerLanguage("javascript", javascript);
hljs.registerLanguage("js", javascript);
hljs.registerLanguage("json", json);
hljs.registerLanguage("markdown", markdown);
hljs.registerLanguage("md", markdown);
hljs.registerLanguage("sh", bash);
hljs.registerLanguage("tsx", typescript);
hljs.registerLanguage("typescript", typescript);
hljs.registerLanguage("ts", typescript);
hljs.registerLanguage("xml", xml);
hljs.registerLanguage("yaml", yaml);
hljs.registerLanguage("yml", yaml);

const MONO_FONT =
  'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace';

// highlight.js token colors, matching GitHub's light ("github") and dark
// ("github-dark") syntax themes.
const LIGHT_HLJS = {
  ".hljs-doctag, .hljs-keyword, .hljs-meta .hljs-keyword, .hljs-template-tag, .hljs-template-variable, .hljs-type, .hljs-variable.language_":
    { color: "#d73a49" },
  ".hljs-title, .hljs-title.class_, .hljs-title.function_": { color: "#6f42c1" },
  ".hljs-attr, .hljs-attribute, .hljs-literal, .hljs-meta, .hljs-number, .hljs-operator, .hljs-variable, .hljs-selector-attr, .hljs-selector-class, .hljs-selector-id":
    { color: "#005cc5" },
  ".hljs-regexp, .hljs-string, .hljs-meta .hljs-string": { color: "#032f62" },
  ".hljs-built_in, .hljs-symbol": { color: "#e36209" },
  ".hljs-comment, .hljs-code, .hljs-formula": { color: "#6a737d" },
  ".hljs-name, .hljs-quote, .hljs-selector-tag, .hljs-selector-pseudo": { color: "#22863a" },
  ".hljs-subst": { color: "#24292e" },
  ".hljs-section": { color: "#005cc5", fontWeight: 700 },
  ".hljs-bullet": { color: "#735c0f" },
  ".hljs-emphasis": { color: "#24292e", fontStyle: "italic" },
  ".hljs-strong": { color: "#24292e", fontWeight: 700 }
} as const;

const DARK_HLJS = {
  ".hljs-doctag, .hljs-keyword, .hljs-meta .hljs-keyword, .hljs-template-tag, .hljs-template-variable, .hljs-type, .hljs-variable.language_":
    { color: "#ff7b72" },
  ".hljs-title, .hljs-title.class_, .hljs-title.function_": { color: "#d2a8ff" },
  ".hljs-attr, .hljs-attribute, .hljs-literal, .hljs-meta, .hljs-number, .hljs-operator, .hljs-variable, .hljs-selector-attr, .hljs-selector-class, .hljs-selector-id":
    { color: "#79c0ff" },
  ".hljs-regexp, .hljs-string, .hljs-meta .hljs-string": { color: "#a5d6ff" },
  ".hljs-built_in, .hljs-symbol": { color: "#ffa657" },
  ".hljs-comment, .hljs-code, .hljs-formula": { color: "#8b949e" },
  ".hljs-name, .hljs-quote, .hljs-selector-tag, .hljs-selector-pseudo": { color: "#7ee787" },
  ".hljs-subst": { color: "#c9d1d9" },
  ".hljs-section": { color: "#1f6feb", fontWeight: 700 },
  ".hljs-bullet": { color: "#f2cc60" },
  ".hljs-emphasis": { color: "#c9d1d9", fontStyle: "italic" },
  ".hljs-strong": { color: "#c9d1d9", fontWeight: 700 }
} as const;

// GitHub's canvas.subtle surface, used behind code blocks and zebra rows.
const codeSurface = (mode: "light" | "dark") => (mode === "dark" ? "#161b22" : "#f6f8fa");

// Rendered document body, styled to match a GitHub markdown page.
const GITHUB_SX = {
  color: "text.primary",
  fontSize: 16,
  lineHeight: 1.6,
  wordBreak: "break-word",
  "& > :first-child": { mt: 0 },
  "& > :last-child": { mb: 0 },
  "& p, & blockquote, & ul, & ol, & dl, & table, & pre": { mt: 0, mb: 2 },
  "& p, & li": { fontSize: 16, lineHeight: 1.6 },
  "& ul, & ol": { pl: 3 },
  "& li + li": { mt: 0.25 },
  "& li > ul, & li > ol": { mt: 0, mb: 0 },
  "& h1, & h2, & h3, & h4, & h5, & h6": { fontWeight: 600, lineHeight: 1.25, mt: 3, mb: 2 },
  "& h1": { fontSize: "2em", pb: "0.3em", borderBottom: "1px solid", borderColor: "divider" },
  "& h2": { fontSize: "1.5em", pb: "0.3em", borderBottom: "1px solid", borderColor: "divider" },
  "& h3": { fontSize: "1.25em" },
  "& h4": { fontSize: "1em" },
  "& h5": { fontSize: "0.875em" },
  "& h6": { fontSize: "0.85em", color: "text.secondary" },
  "& blockquote": {
    borderLeft: "0.25em solid",
    borderColor: "divider",
    color: "text.secondary",
    px: 2,
    py: 0,
    mx: 0,
    "& > :first-child": { mt: 0 },
    "& > :last-child": { mb: 0 }
  },
  "& hr": { height: "0.25em", border: 0, bgcolor: "divider", my: 3 },
  "& a": {
    color: "primary.main",
    textDecoration: "none",
    "&:hover": { textDecoration: "underline" }
  },
  "& img": {
    display: "block",
    maxWidth: "100%",
    maxHeight: 520,
    objectFit: "contain"
  },
  "& pre code": { bgcolor: "transparent", px: 0 }
} as const;

// Slide rendering keeps its larger, borderless typography.
const SLIDE_SX = {
  "& > :first-child": { mt: 0 },
  "& > :last-child": { mb: 0 },
  "& p": { my: 1.25, lineHeight: 1.45, fontSize: 22 },
  "& li": { lineHeight: 1.45, fontSize: 22 },
  "& ul, & ol": { my: 1.25, pl: 4 },
  "& blockquote": {
    borderLeft: 4,
    borderColor: "divider",
    color: "text.secondary",
    my: 2,
    mx: 0,
    pl: 2
  },
  "& img": {
    display: "block",
    maxWidth: "100%",
    maxHeight: "100%",
    objectFit: "contain"
  },
  "& pre code": { bgcolor: "transparent", px: 0 }
} as const;

export function Markdown({
  markdown,
  sourcePath,
  slide = false,
  onSelect
}: {
  readonly markdown: string;
  readonly sourcePath?: string;
  readonly slide?: boolean;
  readonly onSelect?: (path: string) => void;
}) {
  useEffect(() => {
    if (hasMathMarkdown(markdown)) {
      void import("katex/dist/katex.min.css");
    }
  }, [markdown]);

  const headingIds = useMemo(() => (slide ? new Map<number, string>() : headingIdByLine(markdown)), [markdown, slide]);

  return (
    <Box
      className={slide ? "Markdown MarkdownSlide" : "Markdown"}
      sx={slide ? SLIDE_SX : GITHUB_SX}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={markdownComponents(sourcePath, slide, onSelect, headingIds)}
      >
        {markdown}
      </ReactMarkdown>
    </Box>
  );
}

export function hasMathMarkdown(markdown: string): boolean {
  return /(^|[^\\$])\$[^$\n]+?\$/.test(markdown) || /^\s*\$\$\s*$/m.test(markdown);
}

function markdownComponents(
  sourcePath: string | undefined,
  slide: boolean,
  onSelect: ((path: string) => void) | undefined,
  headingIds: ReadonlyMap<number, string>
): Components {
  return {
    h1: ({ node, children }) => (
      <Typography id={headingId(headingIds, node)} component="h1" variant="h1" sx={{ mt: 3, mb: 1, scrollMarginTop: 24, fontSize: slide ? 38 : undefined }}>
        {children}
      </Typography>
    ),
    h2: ({ node, children }) => (
      <Typography id={headingId(headingIds, node)} component="h2" variant="h2" sx={{ mt: 2.5, mb: 1, scrollMarginTop: 24, fontSize: slide ? 34 : undefined }}>
        {children}
      </Typography>
    ),
    h3: ({ node, children }) => (
      <Typography id={headingId(headingIds, node)} component="h3" variant="h3" sx={{ mt: 2, mb: 1, scrollMarginTop: 24, fontSize: slide ? 26 : undefined }}>
        {children}
      </Typography>
    ),
    h4: ({ node, children }) => (
      <Typography id={headingId(headingIds, node)} component="h4" variant="h3" sx={{ mt: 2, mb: 1, scrollMarginTop: 24, fontSize: slide ? 24 : 16 }}>
        {children}
      </Typography>
    ),
    p: ({ children }) => (
      <Typography component="p" sx={{ fontSize: slide ? 22 : undefined }}>
        {children}
      </Typography>
    ),
    a: ({ href, children }) => renderLink(sourcePath, href, children, onSelect),
    img: ({ src, alt }) => {
      const resolvedSrc = resolveAssetSrc(sourcePath, src);
      return <Box component="img" src={resolvedSrc} alt={alt ?? ""} />;
    },
    pre: ({ children }) => <>{children}</>,
    code: ({ className, children }) => renderCode(className, children, slide),
    blockquote: ({ children }) => <Box component="blockquote">{children}</Box>,
    table: ({ children }) => (
      <TableContainer
        component={Paper}
        variant="outlined"
        sx={{ my: 2, display: "inline-block", width: "auto", maxWidth: "100%" }}
      >
        <Table
          size="small"
          sx={(theme) => ({
            "& td, & th": { border: "1px solid", borderColor: "divider", px: "13px", py: "6px" },
            "& tbody tr:nth-of-type(2n)": { bgcolor: codeSurface(theme.palette.mode) }
          })}
        >
          {children}
        </Table>
      </TableContainer>
    ),
    thead: ({ children }) => <TableHead>{children}</TableHead>,
    tbody: ({ children }) => <TableBody>{children}</TableBody>,
    tr: ({ children }) => <TableRow>{children}</TableRow>,
    th: ({ children, align }) => (
      <TableCell component="th" align={muiTableAlign(align)} sx={{ fontWeight: 600 }}>
        {children}
      </TableCell>
    ),
    td: ({ children, align }) => <TableCell align={muiTableAlign(align)}>{children}</TableCell>,
    input: ({ checked, type }) =>
      type === "checkbox" ? <Checkbox size="small" checked={Boolean(checked)} disabled sx={{ p: 0, mr: 0.75 }} /> : null
  };
}

function renderCode(className: string | undefined, children: React.ReactNode, slide: boolean) {
  const code = String(children).replace(/\n$/, "");
  const language = languageFromClassName(className);
  const isBlock = Boolean(language) || code.includes("\n");

  if (!isBlock) {
    return (
      <Box
        component="code"
        className={className}
        sx={(theme) => ({
          fontFamily: MONO_FONT,
          fontSize: "85%",
          bgcolor: theme.palette.mode === "dark" ? "rgba(110,118,129,0.4)" : "rgba(129,139,152,0.12)",
          borderRadius: "6px",
          px: "0.4em",
          py: "0.2em"
        })}
      >
        {children}
      </Box>
    );
  }

  if (language === "mermaid") {
    return <MermaidDiagram source={code} slide={slide} />;
  }

  const highlighted = highlightCode(code, language);
  return (
    <Box
      component="pre"
      className={className}
      sx={(theme) => ({
        overflow: "auto",
        borderRadius: "6px",
        bgcolor: codeSurface(theme.palette.mode),
        color: "text.primary",
        fontFamily: MONO_FONT,
        fontSize: slide ? 17 : "85%",
        lineHeight: 1.45,
        p: 0,
        my: 2,
        "& code": {
          display: "grid",
          gridTemplateColumns: "auto 1fr",
          minWidth: "100%",
          py: 2
        },
        ".CodeLineNumber": {
          color: theme.palette.mode === "dark" ? "#6e7681" : "#8c959f",
          userSelect: "none",
          textAlign: "right",
          minWidth: "3ch",
          px: 2,
          borderRight: "1px solid",
          borderColor: "divider"
        },
        ".CodeLineContent": {
          px: 2,
          whiteSpace: "pre"
        },
        ...(theme.palette.mode === "dark" ? DARK_HLJS : LIGHT_HLJS)
      })}
    >
      <Box
        component="code"
        aria-label={language ? `${language} code` : "code"}
        dangerouslySetInnerHTML={{ __html: withLineNumbers(highlighted) }}
      />
    </Box>
  );
}

function headingId(headingIds: ReadonlyMap<number, string>, node: unknown): string | undefined {
  const line = (node as { position?: { start?: { line?: number } } } | undefined)?.position?.start?.line;
  return typeof line === "number" ? headingIds.get(line) : undefined;
}

export function languageFromClassName(className: string | undefined): string | undefined {
  const match = /language-([a-z0-9_-]+)/i.exec(className ?? "");
  return match?.[1]?.toLowerCase();
}

export function highlightCode(code: string, language: string | undefined): string {
  if (!language || !hljs.getLanguage(language)) {
    return escapeHtml(code);
  }

  try {
    return hljs.highlight(code, { language, ignoreIllegals: true }).value;
  } catch {
    return escapeHtml(code);
  }
}

export function withLineNumbers(html: string): string {
  const lines = html.split("\n");
  return lines
    .map((line, index) => [
      `<span class="CodeLineNumber">${index + 1}</span>`,
      `<span class="CodeLineContent">${line || " "}</span>`
    ].join(""))
    .join("");
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function MermaidDiagram({ source, slide }: { readonly source: string; readonly slide: boolean }) {
  const reactId = useId();
  const diagramId = useMemo(() => `mermaid-${reactId.replace(/[^a-zA-Z0-9_-]/g, "")}`, [reactId]);
  const [svg, setSvg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void loadMermaidRenderer().then(async (mermaid) => {
      try {
        const result = await mermaid.render(diagramId, source);
        if (!cancelled) {
          setSvg(result.svg);
          setError(null);
        }
      } catch (cause) {
        if (!cancelled) {
          setSvg(null);
          setError(cause instanceof Error ? cause.message : "Unable to render Mermaid diagram");
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [diagramId, source]);

  if (error) {
    return <Alert severity="warning">Invalid Mermaid diagram: {error}</Alert>;
  }

  if (!svg) {
    return <Typography color="text.secondary">Rendering diagram...</Typography>;
  }

  return (
    <Box
      className="MermaidDiagram"
      sx={{ my: slide ? 2 : 1.5, "& svg": { display: "block", maxWidth: "100%", height: "auto" } }}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

function renderLink(
  sourcePath: string | undefined,
  href: string | undefined,
  children: React.ReactNode,
  onSelect: ((path: string) => void) | undefined
) {
  if (!href) {
    return <>{children}</>;
  }

  // In-page anchors must scroll within the content region. Letting the browser
  // apply the `#id` would overwrite the app's `#path=...` router hash and bounce
  // the reader back to the repository root, so we scroll manually instead.
  if (href.startsWith("#")) {
    return <InPageLink targetId={decodeURIComponent(href.slice(1))}>{children}</InPageLink>;
  }

  if (isExternalHref(href)) {
    return (
      <Link href={href} target="_blank" rel="noreferrer">
        {children}
      </Link>
    );
  }

  const targetPath = resolveRelativePath(sourcePath, href);
  if (isMarkdownPath(targetPath) && onSelect) {
    return (
      <Link
        component="button"
        type="button"
        underline="hover"
        onClick={() => onSelect(targetPath)}
        sx={{ font: "inherit", verticalAlign: "baseline" }}
      >
        {children}
      </Link>
    );
  }

  const localHref = isMarkdownPath(targetPath)
    ? `#path=${encodeURIComponent(targetPath)}`
    : `/api/file?path=${encodeURIComponent(targetPath)}`;
  return <Link href={localHref}>{children}</Link>;
}

const ANCHOR_SCROLL_MARGIN = 24;

function InPageLink({ targetId, children }: { readonly targetId: string; readonly children: React.ReactNode }) {
  const scroll = useScrollContainer();

  const scrollToTarget = () => {
    const element = document.getElementById(targetId);
    if (!element) {
      return;
    }
    const container = scroll?.element.current;
    if (container) {
      const top =
        element.getBoundingClientRect().top -
        container.getBoundingClientRect().top +
        container.scrollTop -
        ANCHOR_SCROLL_MARGIN;
      container.scrollTo({ top, behavior: "smooth" });
    } else {
      element.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <Link
      component="button"
      type="button"
      underline="hover"
      onClick={scrollToTarget}
      sx={{ font: "inherit", verticalAlign: "baseline" }}
    >
      {children}
    </Link>
  );
}

function resolveAssetSrc(sourcePath: string | undefined, src: string | undefined): string | undefined {
  if (!src || isExternalHref(src) || src.startsWith("data:")) {
    return src;
  }
  return `/api/file?path=${encodeURIComponent(resolveRelativePath(sourcePath, src))}`;
}

function resolveRelativePath(sourcePath: string | undefined, href: string): string {
  const cleanHref = href.split("#")[0] ?? "";
  if (!sourcePath || cleanHref.startsWith("/")) {
    return cleanHref.replace(/^\/+/, "");
  }
  const parts = sourcePath.split("/");
  parts.pop();
  for (const part of cleanHref.split("/")) {
    if (!part || part === ".") {
      continue;
    }
    if (part === "..") {
      parts.pop();
      continue;
    }
    parts.push(part);
  }
  return parts.join("/");
}

function isExternalHref(href: string): boolean {
  return /^(https?:)?\/\//.test(href) || /^(mailto|tel):/.test(href);
}

function isMarkdownPath(path: string): boolean {
  return /\.mdx?$/i.test(path);
}

function muiTableAlign(align: string | undefined): "inherit" | "left" | "center" | "right" | "justify" {
  return align === "center" || align === "right" || align === "justify" ? align : "left";
}
