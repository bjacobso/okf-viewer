import CloseFullscreenIcon from "@mui/icons-material/CloseFullscreen";
import FullscreenIcon from "@mui/icons-material/Fullscreen";
import NavigateBeforeIcon from "@mui/icons-material/NavigateBefore";
import NavigateNextIcon from "@mui/icons-material/NavigateNext";
import TheatersIcon from "@mui/icons-material/Theaters";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { useEffect, useRef, useState } from "react";
import type {
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent
} from "react";

import type { Concept, Slide } from "../../../domain/schemas.js";
import { Markdown } from "./Markdown.js";

export function SlidesView({
  concept,
  slideIndex,
  theaterMode,
  onSlideChange,
  onTheaterModeChange,
  onSelect
}: {
  readonly concept: Concept;
  readonly slideIndex: number;
  readonly theaterMode: boolean;
  readonly onSlideChange: (slide: number) => void;
  readonly onTheaterModeChange: (theater: boolean) => void;
  readonly onSelect: (path: string) => void;
}) {
  const deck = concept.deck;
  const rootRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const swipeStartRef = useRef<{ readonly pointerId: number; readonly x: number; readonly y: number } | null>(null);
  const [noteStep, setNoteStep] = useState(0);

  // Focus the deck container on mount so arrow/space navigation works without a
  // click; keyboard handling then lives on the container's onKeyDown prop.
  useEffect(() => {
    rootRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    setNoteStep(0);
  }, [slideIndex]);

  useEffect(() => {
    if (!theaterMode) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [theaterMode]);

  if (!deck) {
    return (
      <Box sx={{ p: 3 }}>
        <Typography color="text.secondary">This document does not have slide data.</Typography>
      </Box>
    );
  }

  const selectedIndex = clamp(slideIndex, 0, deck.slides.length - 1);
  const slide = deck.slides[selectedIndex]!;
  const layout = supportedLayout(slide.metadata.layout);
  const aspectRatio = deck.metadata.aspectRatio === "4:3" ? "4 / 3" : "16 / 9";
  const theaterWidth =
    deck.metadata.aspectRatio === "4:3"
      ? "min(100%, calc((100vh - 112px) * 4 / 3))"
      : "min(100%, calc((100vh - 112px) * 16 / 9))";

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) {
      return;
    }
    const noteCount = slide.noteSections.length;
    if ((event.key === " " || event.key === "Enter") && noteCount > 1) {
      event.preventDefault();
      setNoteStep((value) => clamp(value + 1, 0, noteCount - 1));
      return;
    }
    if (event.key === "ArrowRight" || event.key === "PageDown") {
      onSlideChange(clamp(selectedIndex + 1, 0, deck.slides.length - 1));
    }
    if (event.key === "ArrowLeft" || event.key === "PageUp") {
      onSlideChange(clamp(selectedIndex - 1, 0, deck.slides.length - 1));
    }
    if (event.key === "Escape" && theaterMode) {
      onTheaterModeChange(false);
    }
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary || (event.pointerType !== "touch" && event.pointerType !== "pen")) {
      return;
    }
    swipeStartRef.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY
    };
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start || start.pointerId !== event.pointerId) {
      return;
    }

    const offset = slideOffsetForSwipe(start.x, start.y, event.clientX, event.clientY);
    if (offset !== 0) {
      onSlideChange(clamp(selectedIndex + offset, 0, deck.slides.length - 1));
    }
  };

  return (
    <Stack
      ref={rootRef}
      className={theaterMode ? "SlidesView SlidesViewTheater" : "SlidesView"}
      spacing={2}
      tabIndex={-1}
      onKeyDown={handleKeyDown}
      sx={{
        outline: "none",
        ...(theaterMode
          ? {
              position: "fixed",
              inset: 0,
              zIndex: (theme) => theme.zIndex.modal + 1,
              bgcolor: "#111511",
              color: "#f6f7f2",
              p: {
                xs: "max(10px, env(safe-area-inset-top)) max(10px, env(safe-area-inset-right)) max(10px, env(safe-area-inset-bottom)) max(10px, env(safe-area-inset-left))",
                md: 2.5
              },
              overflow: "hidden"
            }
          : {})
      }}
    >
      <Stack className="SlideToolbar" direction="row" justifyContent="space-between" alignItems="center">
        <Stack direction="row" spacing={1.5} alignItems="baseline" minWidth={0}>
          <Typography fontWeight={800} noWrap>{deck.title}</Typography>
          <Typography color={theaterMode ? "#cfd6cc" : "text.secondary"}>
            {selectedIndex + 1} / {deck.slides.length}
          </Typography>
        </Stack>
        <Stack direction="row" spacing={1}>
          <Tooltip title="Previous slide">
            <span>
              <IconButton
                aria-label="Previous slide"
                disabled={selectedIndex === 0}
                onClick={() => onSlideChange(clamp(selectedIndex - 1, 0, deck.slides.length - 1))}
                sx={{ display: { xs: "none", sm: "inline-flex" } }}
              >
                <NavigateBeforeIcon />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="Next slide">
            <span>
              <IconButton
                aria-label="Next slide"
                disabled={selectedIndex === deck.slides.length - 1}
                onClick={() => onSlideChange(clamp(selectedIndex + 1, 0, deck.slides.length - 1))}
                sx={{ display: { xs: "none", sm: "inline-flex" } }}
              >
                <NavigateNextIcon />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title={theaterMode ? "Exit theater mode" : "Theater mode"}>
            <IconButton
              aria-label={theaterMode ? "Exit theater mode" : "Enter theater mode"}
              aria-pressed={theaterMode}
              onClick={() => onTheaterModeChange(!theaterMode)}
              {...(theaterMode ? { sx: { color: "inherit" } } : {})}
            >
              {theaterMode ? <CloseFullscreenIcon /> : <TheatersIcon />}
            </IconButton>
          </Tooltip>
          <Tooltip title="Fullscreen">
            <IconButton
              aria-label="Toggle fullscreen"
              {...(theaterMode ? { sx: { color: "inherit" } } : {})}
              onClick={() => {
                if (!document.fullscreenElement) {
                  void stageRef.current?.requestFullscreen();
                } else {
                  void document.exitFullscreen();
                }
              }}
            >
              <FullscreenIcon />
            </IconButton>
          </Tooltip>
        </Stack>
      </Stack>

      <Stack
        className="SlideLayout"
        spacing={2}
        alignItems="stretch"
        {...(theaterMode ? { sx: { flex: 1, minHeight: 0 } } : {})}
      >
        <Box
          ref={stageRef}
          className="SlideStage"
          sx={{
            display: "grid",
            placeItems: "center",
            width: "100%",
            border: 1,
            borderColor: "divider",
            borderRadius: { xs: 3, sm: 1 },
            bgcolor: theaterMode ? "#111511" : "#e9ece4",
            p: theaterMode ? { xs: 0.75, sm: 0 } : { xs: 1, sm: 2.25 },
            minHeight: theaterMode ? 0 : undefined,
            height: theaterMode ? "100%" : undefined,
            overflow: "hidden",
            "&:fullscreen": { bgcolor: "#111511", p: 4 }
          }}
        >
          <Paper
            className={["SlidePaper", slide.metadata.class].filter(Boolean).join(" ")}
            variant="outlined"
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            onPointerCancel={() => {
              swipeStartRef.current = null;
            }}
            sx={{
              width: theaterMode ? { xs: "100%", sm: theaterWidth } : "min(100%, 1100px)",
              height: theaterMode ? { xs: "100%", sm: "auto" } : { xs: "min(64dvh, 560px)", sm: "auto" },
              maxHeight: theaterMode ? "calc(100vh - 112px)" : undefined,
              aspectRatio: { xs: "auto", sm: aspectRatio },
              overflow: "hidden",
              borderRadius: { xs: 2.5, sm: 1 },
              boxShadow: theaterMode
                ? "0 22px 64px rgb(0 0 0 / 38%)"
                : "0 16px 44px rgb(34 37 31 / 18%)",
              touchAction: "pan-y",
              ...(slide.metadata.background
                ? {
                    backgroundImage: `linear-gradient(rgb(255 255 255 / 88%), rgb(255 255 255 / 88%)), url(${assetUrl(concept.path, slide.metadata.background)})`,
                    backgroundPosition: "center",
                    backgroundRepeat: "no-repeat",
                    backgroundSize: "cover"
                  }
                : {}),
              ...(slide.metadata.transition
                ? {
                    animation: "okfSlideFade 180ms ease-out",
                    "@keyframes okfSlideFade": {
                      from: { opacity: 0.84, transform: "translateY(4px)" },
                      to: { opacity: 1, transform: "translateY(0)" }
                    }
                  }
                : {}),
              ".SlideStage:fullscreen &": { width: "min(92vw, 1500px)" }
            }}
          >
            <Box
              className="SlideScrollArea"
              sx={{
                height: "100%",
                overflow: "auto",
                overscrollBehavior: "contain",
                WebkitOverflowScrolling: "touch",
                p: slidePadding(layout)
              }}
            >
              <SlideContent slide={slide} sourcePath={concept.path} onSelect={onSelect} />
            </Box>
          </Paper>
        </Box>

        <Stack
          className="SlideSide"
          spacing={1.5}
          {...(theaterMode ? { sx: { display: "none" } } : {})}
        >
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Typography variant="h3" fontSize={14} mb={1}>
              Overview
            </Typography>
            <Stack spacing={0.75}>
              {deck.slides.map((entry, index) => (
                <Button
                  key={entry.id}
                  variant={index === selectedIndex ? "contained" : "outlined"}
                  onClick={() => onSlideChange(index)}
                  sx={{ justifyContent: "flex-start" }}
                >
                  {index + 1}. {entry.title}
                </Button>
              ))}
            </Stack>
          </Paper>
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Typography variant="h3" fontSize={14} mb={1}>
              Notes
            </Typography>
            {slide.noteSections.length > 0 ? (
              <Stack spacing={1}>
                {slide.noteSections.map((section) => (
                  <Paper
                    key={section.index}
                    variant="outlined"
                    sx={{
                      p: 1.25,
                      bgcolor: section.index === noteStep ? "#f4f7ef" : "background.default",
                      borderColor: section.index === noteStep ? "primary.main" : "divider"
                    }}
                  >
                    <Typography whiteSpace="pre-wrap">{section.body}</Typography>
                  </Paper>
                ))}
                {slide.noteSections.length > 1 ? (
                  <Typography variant="caption" color="text.secondary">
                    Press Space or Enter to advance note sections.
                  </Typography>
                ) : null}
              </Stack>
            ) : (
              <Typography whiteSpace="pre-wrap" color={slide.notes ? "text.primary" : "text.secondary"}>
                {slide.notes ?? "No presenter notes."}
              </Typography>
            )}
          </Paper>
        </Stack>
      </Stack>

      <Stack
        className="SlideMobileControls"
        direction="row"
        spacing={1}
        alignItems="center"
        sx={{ display: { xs: "flex", sm: "none" }, flexShrink: 0 }}
      >
        <Button
          aria-label="Previous slide"
          variant="outlined"
          size="large"
          startIcon={<NavigateBeforeIcon />}
          disabled={selectedIndex === 0}
          onClick={() => onSlideChange(clamp(selectedIndex - 1, 0, deck.slides.length - 1))}
          sx={{
            flex: 1,
            minHeight: 48,
            ...(theaterMode ? { color: "inherit", borderColor: "rgb(255 255 255 / 42%)" } : {})
          }}
        >
          Previous
        </Button>
        <Typography
          variant="caption"
          color={theaterMode ? "#cfd6cc" : "text.secondary"}
          textAlign="center"
          sx={{ width: 52, flexShrink: 0 }}
        >
          Swipe
        </Typography>
        <Button
          aria-label="Next slide"
          variant="contained"
          size="large"
          endIcon={<NavigateNextIcon />}
          disabled={selectedIndex === deck.slides.length - 1}
          onClick={() => onSlideChange(clamp(selectedIndex + 1, 0, deck.slides.length - 1))}
          sx={{ flex: 1, minHeight: 48 }}
        >
          Next
        </Button>
      </Stack>
    </Stack>
  );
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function slideOffsetForSwipe(
  startX: number,
  startY: number,
  endX: number,
  endY: number
): -1 | 0 | 1 {
  const deltaX = endX - startX;
  const deltaY = endY - startY;
  if (Math.abs(deltaX) < 48 || Math.abs(deltaX) < Math.abs(deltaY) * 1.25) {
    return 0;
  }
  return deltaX < 0 ? 1 : -1;
}

function SlideContent({
  slide,
  sourcePath,
  onSelect
}: {
  readonly slide: Slide;
  readonly sourcePath: string;
  readonly onSelect: (path: string) => void;
}) {
  const layout = supportedLayout(slide.metadata.layout);

  if (layout === "cover" || layout === "center") {
    return (
      <Box
        sx={{
          minHeight: "100%",
          display: "grid",
          placeItems: "center",
          textAlign: layout === "cover" ? "center" : "left",
          ".Markdown": { width: "min(100%, 820px)" }
        }}
      >
        <Markdown markdown={slide.body} sourcePath={sourcePath} slide onSelect={onSelect} />
      </Box>
    );
  }

  if (layout === "two-cols") {
    const [left, right] = splitColumns(slide.body);
    return (
      <Box
        sx={{
          minHeight: "100%",
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: "minmax(0, 1fr) minmax(0, 1fr)" },
          gap: { xs: 2.5, md: 5 },
          alignItems: "start"
        }}
      >
        <Markdown markdown={left} sourcePath={sourcePath} slide onSelect={onSelect} />
        <Markdown markdown={right} sourcePath={sourcePath} slide onSelect={onSelect} />
      </Box>
    );
  }

  if (layout === "image-left" || layout === "image-right") {
    const image = extractFirstMarkdownImage(slide.body);
    if (image) {
      const imageNode = (
        <Box
          component="img"
          src={assetUrl(sourcePath, image.href)}
          alt={image.alt}
          sx={{ width: "100%", maxHeight: "100%", objectFit: "contain" }}
        />
      );
      const contentNode = <Markdown markdown={image.body} sourcePath={sourcePath} slide onSelect={onSelect} />;
      return (
        <Box
          sx={{
            minHeight: "100%",
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "minmax(0, 0.9fr) minmax(0, 1.1fr)" },
            gap: { xs: 2.5, md: 5 },
            alignItems: "center"
          }}
        >
          {layout === "image-left" ? imageNode : contentNode}
          {layout === "image-left" ? contentNode : imageNode}
        </Box>
      );
    }
  }

  return <Markdown markdown={slide.body} sourcePath={sourcePath} slide onSelect={onSelect} />;
}

function supportedLayout(value: string | undefined): "default" | "cover" | "center" | "two-cols" | "image-left" | "image-right" {
  switch (value) {
    case "cover":
    case "center":
    case "two-cols":
    case "image-left":
    case "image-right":
      return value;
    default:
      return "default";
  }
}

function slidePadding(layout: ReturnType<typeof supportedLayout>) {
  return layout === "cover" || layout === "center"
    ? { xs: 3, md: 6.5 }
    : { xs: 3, md: 5 };
}

export function splitColumns(body: string): [string, string] {
  const parts = body.split(/^\s*::\s*$/m);
  if (parts.length >= 2) {
    return [parts[0]?.trim() ?? "", parts.slice(1).join("\n::\n").trim()];
  }

  const headingSplit = body.split(/^##\s+/m);
  if (headingSplit.length >= 3) {
    return [`## ${headingSplit[1]?.trim() ?? ""}`, `## ${headingSplit.slice(2).join("\n## ").trim()}`];
  }

  return [body, ""];
}

export function extractFirstMarkdownImage(body: string): { alt: string; href: string; body: string } | undefined {
  const match = /!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/.exec(body);
  if (!match) {
    return undefined;
  }
  return {
    alt: match[1] ?? "",
    href: match[2] ?? "",
    body: body.replace(match[0], "").trim()
  };
}

export function assetUrl(sourcePath: string, href: string): string {
  if (/^(https?:)?\/\//.test(href) || href.startsWith("data:")) {
    return href;
  }
  return `/api/file?path=${encodeURIComponent(resolveRelativePath(sourcePath, href))}`;
}

export function resolveRelativePath(sourcePath: string, href: string): string {
  const cleanHref = href.split("#")[0] ?? "";
  if (cleanHref.startsWith("/")) {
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
