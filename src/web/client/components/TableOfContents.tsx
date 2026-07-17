import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import ListAltIcon from "@mui/icons-material/ListAlt";
import Box from "@mui/material/Box";
import Collapse from "@mui/material/Collapse";
import IconButton from "@mui/material/IconButton";
import Link from "@mui/material/Link";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useEffect, useMemo, useState } from "react";

import { extractHeadings } from "../toc.js";

const ACTIVE_OFFSET = 120;
const SCROLL_MARGIN = 24;

export function TableOfContents({ markdown }: { readonly markdown: string }) {
  const headings = useMemo(() => extractHeadings(markdown), [markdown]);
  const minDepth = useMemo(() => headings.reduce((min, heading) => Math.min(min, heading.depth), 6), [headings]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [open, setOpen] = useState(true);

  useEffect(() => {
    if (headings.length < 2) {
      return;
    }
    const readElements = () =>
      headings
        .map((heading) => document.getElementById(heading.id))
        .filter((element): element is HTMLElement => element !== null);

    const initial = readElements();
    if (initial.length === 0) {
      return;
    }
    const scroller = scrollParentOf(initial[0]!);
    const target: HTMLElement | Window = isWindowScroller(scroller) ? window : scroller;

    let frame = 0;
    const update = () => {
      frame = 0;
      const elements = readElements();
      if (elements.length === 0) {
        return;
      }
      let current = elements[0]!.id;
      for (const element of elements) {
        if (element.getBoundingClientRect().top - ACTIVE_OFFSET <= 0) {
          current = element.id;
        } else {
          break;
        }
      }
      if (isAtBottom(scroller)) {
        current = elements[elements.length - 1]!.id;
      }
      setActiveId(current);
    };
    const onScroll = () => {
      if (frame === 0) {
        frame = window.requestAnimationFrame(update);
      }
    };

    update();
    target.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      if (frame !== 0) {
        window.cancelAnimationFrame(frame);
      }
      target.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [headings]);

  if (headings.length < 2) {
    return null;
  }

  const goTo = (id: string) => {
    const element = document.getElementById(id);
    if (!element) {
      return;
    }
    const scroller = scrollParentOf(element);
    if (isWindowScroller(scroller)) {
      const top = element.getBoundingClientRect().top + window.scrollY - SCROLL_MARGIN;
      window.scrollTo({ top, behavior: "smooth" });
    } else {
      const top = element.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - SCROLL_MARGIN;
      scroller.scrollTo({ top, behavior: "smooth" });
    }
    setActiveId(id);
  };

  return (
    <Paper
      variant="outlined"
      className="DocumentToc"
      sx={{
        display: { xs: "none", lg: "block" },
        position: "sticky",
        top: 16,
        zIndex: 2,
        maxHeight: "calc(100vh - 32px)",
        bgcolor: "background.paper",
        overflow: "hidden"
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        spacing={1}
        sx={{ px: 2, py: 1.25, borderBottom: open ? 1 : 0, borderColor: "divider" }}
      >
        <ListAltIcon fontSize="small" color="primary" />
        <Typography
          variant="h3"
          fontSize={12}
          sx={{ flex: 1, textTransform: "uppercase", letterSpacing: 0.7, color: "text.secondary" }}
        >
          On this page
        </Typography>
        <IconButton
          size="small"
          onClick={() => setOpen((value) => !value)}
          aria-label={open ? "Collapse table of contents" : "Expand table of contents"}
        >
          <ChevronRightIcon
            fontSize="small"
            sx={{ transform: open ? "rotate(90deg)" : "none", transition: "transform 150ms" }}
          />
        </IconButton>
      </Stack>
      <Collapse in={open}>
        <Box component="nav" aria-label="Table of contents" sx={{ maxHeight: "min(60vh, 520px)", overflowY: "auto", py: 0.75 }}>
          {headings.map((heading) => {
            const active = heading.id === activeId;
            return (
              <Link
                key={heading.id}
                component="button"
                type="button"
                underline="none"
                onClick={() => goTo(heading.id)}
                title={heading.text}
                sx={{
                  display: "block",
                  width: "100%",
                  textAlign: "left",
                  pl: 2 + (heading.depth - minDepth) * 1.25,
                  pr: 2,
                  py: 0.5,
                  fontSize: 13,
                  lineHeight: 1.4,
                  color: active ? "primary.main" : "text.secondary",
                  fontWeight: active ? 700 : 500,
                  borderLeft: 2,
                  borderColor: active ? "primary.main" : "transparent",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  transition: "color 120ms, border-color 120ms",
                  "&:hover": { color: "text.primary", bgcolor: "action.hover" }
                }}
              >
                {heading.text}
              </Link>
            );
          })}
        </Box>
      </Collapse>
    </Paper>
  );
}

function scrollParentOf(element: HTMLElement): HTMLElement {
  let node = element.parentElement;
  while (node) {
    const overflowY = getComputedStyle(node).overflowY;
    if (/(auto|scroll|overlay)/.test(overflowY) && node.scrollHeight > node.clientHeight) {
      return node;
    }
    node = node.parentElement;
  }
  return (document.scrollingElement as HTMLElement | null) ?? document.documentElement;
}

function isWindowScroller(scroller: HTMLElement): boolean {
  return scroller === document.scrollingElement || scroller === document.documentElement || scroller === document.body;
}

function isAtBottom(scroller: HTMLElement): boolean {
  if (isWindowScroller(scroller)) {
    const doc = document.scrollingElement ?? document.documentElement;
    return window.scrollY + window.innerHeight >= doc.scrollHeight - 2;
  }
  return scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2;
}
