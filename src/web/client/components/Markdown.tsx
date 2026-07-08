import Box from "@mui/material/Box";
import Checkbox from "@mui/material/Checkbox";
import Link from "@mui/material/Link";
import Paper from "@mui/material/Paper";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import ReactMarkdown from "react-markdown";
import type { Components } from "react-markdown";
import remarkGfm from "remark-gfm";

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
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents(sourcePath, slide, onSelect)}>
        {markdown}
      </ReactMarkdown>
    </Box>
  );
}

function markdownComponents(
  sourcePath: string | undefined,
  slide: boolean,
  onSelect: ((path: string) => void) | undefined
): Components {
  return {
    h1: ({ children }) => (
      <Typography component="h1" variant="h1" sx={{ mt: 3, mb: 1, fontSize: slide ? 38 : undefined }}>
        {children}
      </Typography>
    ),
    h2: ({ children }) => (
      <Typography component="h2" variant="h2" sx={{ mt: 2.5, mb: 1, fontSize: slide ? 34 : undefined }}>
        {children}
      </Typography>
    ),
    h3: ({ children }) => (
      <Typography component="h3" variant="h3" sx={{ mt: 2, mb: 1, fontSize: slide ? 26 : undefined }}>
        {children}
      </Typography>
    ),
    h4: ({ children }) => (
      <Typography component="h4" variant="h3" sx={{ mt: 2, mb: 1, fontSize: slide ? 24 : 16 }}>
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
    pre: ({ children }) => (
      <Box component="pre" sx={{ overflow: "auto", borderRadius: 1, bgcolor: "#eef3ef", color: "#16313b", p: 2 }}>
        {children}
      </Box>
    ),
    code: ({ className, children }) => (
      <Box component="code" className={className} sx={{ borderRadius: 0.5, bgcolor: "#eef3ef", color: "#16313b", px: 0.5 }}>
        {children}
      </Box>
    ),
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
