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
      sx={{
        "& > :first-child": { mt: 0 },
        "& > :last-child": { mb: 0 },
        "& p": { my: slide ? 1.25 : 1, lineHeight: slide ? 1.45 : 1.62, fontSize: slide ? 22 : 16 },
        "& li": { lineHeight: slide ? 1.45 : 1.62, fontSize: slide ? 22 : 16 },
        "& ul, & ol": { my: slide ? 1.25 : 1.25, pl: slide ? 4 : 3 },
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
          maxHeight: slide ? "100%" : 520,
          objectFit: "contain"
        },
        "& pre code": {
          bgcolor: "transparent",
          px: 0
        }
      }}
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
      <TableContainer component={Paper} variant="outlined" sx={{ my: 2 }}>
        <Table size="small">{children}</Table>
      </TableContainer>
    ),
    thead: ({ children }) => <TableHead>{children}</TableHead>,
    tbody: ({ children }) => <TableBody>{children}</TableBody>,
    tr: ({ children }) => <TableRow>{children}</TableRow>,
    th: ({ children, align }) => (
      <TableCell component="th" align={muiTableAlign(align)} sx={{ fontWeight: 800 }}>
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
      <Box component="code" className={className} sx={{ borderRadius: 0.5, bgcolor: "#eef3ef", color: "#16313b", px: 0.5 }}>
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
      sx={{
        overflow: "auto",
        borderRadius: 1,
        bgcolor: "#101820",
        color: "#dfe7e7",
        fontSize: slide ? 17 : 14,
        lineHeight: 1.55,
        p: 0,
        my: slide ? 2 : 1.5,
        "& code": {
          display: "grid",
          gridTemplateColumns: "auto 1fr",
          minWidth: "100%",
          py: 1.5
        },
        ".CodeLineNumber": {
          color: "#7d8f94",
          userSelect: "none",
          textAlign: "right",
          minWidth: "3ch",
          px: 1.5,
          borderRight: "1px solid rgb(255 255 255 / 10%)"
        },
        ".CodeLineContent": {
          px: 1.5,
          whiteSpace: "pre"
        },
        ".hljs-keyword, .hljs-selector-tag, .hljs-title.function_": { color: "#8fc7ff" },
        ".hljs-string, .hljs-attr": { color: "#a8d977" },
        ".hljs-number, .hljs-literal": { color: "#f0b47b" },
        ".hljs-comment": { color: "#819197", fontStyle: "italic" },
        ".hljs-built_in, .hljs-type": { color: "#d8b4fe" }
      }}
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

  if (isExternalHref(href) || href.startsWith("#")) {
    return (
      <Link href={href} target={isExternalHref(href) ? "_blank" : undefined} rel={isExternalHref(href) ? "noreferrer" : undefined}>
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
