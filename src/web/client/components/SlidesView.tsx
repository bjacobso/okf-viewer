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

import type { Concept } from "../../../domain/schemas.js";
import { Markdown } from "./Markdown.js";

export function SlidesView({
  concept,
  slideIndex,
  onSlideChange,
  onSelect
}: {
  readonly concept: Concept;
  readonly slideIndex: number;
  readonly onSlideChange: (slide: number) => void;
  readonly onSelect: (path: string) => void;
}) {
  const deck = concept.deck;
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [isTheaterMode, setIsTheaterMode] = useState(false);

  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) {
        return;
      }
      if (event.key === "ArrowRight" || event.key === "PageDown") {
        onSlideChange(clamp(slideIndex + 1, 0, (deck?.slides.length ?? 1) - 1));
      }
      if (event.key === "ArrowLeft" || event.key === "PageUp") {
        onSlideChange(clamp(slideIndex - 1, 0, (deck?.slides.length ?? 1) - 1));
      }
      if (event.key === "Escape" && isTheaterMode) {
        setIsTheaterMode(false);
      }
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [deck?.slides.length, isTheaterMode, onSlideChange, slideIndex]);

  useEffect(() => {
    if (!isTheaterMode) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isTheaterMode]);

  if (!deck) {
    return (
      <Box sx={{ p: 3 }}>
        <Typography color="text.secondary">This document does not have slide data.</Typography>
      </Box>
    );
  }

  const selectedIndex = clamp(slideIndex, 0, deck.slides.length - 1);
  const slide = deck.slides[selectedIndex]!;
  const aspectRatio = deck.metadata.aspectRatio === "4:3" ? "4 / 3" : "16 / 9";
  const theaterWidth =
    deck.metadata.aspectRatio === "4:3"
      ? "min(100%, calc((100vh - 112px) * 4 / 3))"
      : "min(100%, calc((100vh - 112px) * 16 / 9))";

  return (
    <Stack
      className={isTheaterMode ? "SlidesView SlidesViewTheater" : "SlidesView"}
      spacing={2}
      {...(isTheaterMode
        ? {
            sx: {
              position: "fixed",
              inset: 0,
              zIndex: (theme) => theme.zIndex.modal + 1,
              bgcolor: "#111511",
              color: "#f6f7f2",
              p: { xs: 1.5, md: 2.5 },
              overflow: "hidden"
            }
          }
        : {})}
    >
      <Stack className="SlideToolbar" direction="row" justifyContent="space-between" alignItems="center">
        <Stack direction="row" spacing={1.5} alignItems="baseline">
          <Typography fontWeight={800}>{deck.title}</Typography>
          <Typography color={isTheaterMode ? "#cfd6cc" : "text.secondary"}>
            {selectedIndex + 1} / {deck.slides.length}
          </Typography>
        </Stack>
        <Stack direction="row" spacing={1}>
          <Tooltip title="Previous slide">
            <span>
              <IconButton
                disabled={selectedIndex === 0}
                onClick={() => onSlideChange(clamp(selectedIndex - 1, 0, deck.slides.length - 1))}
              >
                <NavigateBeforeIcon />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="Next slide">
            <span>
              <IconButton
                disabled={selectedIndex === deck.slides.length - 1}
                onClick={() => onSlideChange(clamp(selectedIndex + 1, 0, deck.slides.length - 1))}
              >
                <NavigateNextIcon />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title={isTheaterMode ? "Exit theater mode" : "Theater mode"}>
            <IconButton
              aria-pressed={isTheaterMode}
              onClick={() => setIsTheaterMode((value) => !value)}
              {...(isTheaterMode ? { sx: { color: "inherit" } } : {})}
            >
              {isTheaterMode ? <CloseFullscreenIcon /> : <TheatersIcon />}
            </IconButton>
          </Tooltip>
          <Tooltip title="Fullscreen">
            <IconButton
              {...(isTheaterMode ? { sx: { color: "inherit" } } : {})}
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
        {...(isTheaterMode ? { sx: { flex: 1, minHeight: 0 } } : {})}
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
            borderRadius: 1,
            bgcolor: isTheaterMode ? "#111511" : "#e9ece4",
            p: isTheaterMode ? 0 : 2.25,
            minHeight: isTheaterMode ? 0 : undefined,
            height: isTheaterMode ? "100%" : undefined,
            "&:fullscreen": { bgcolor: "#111511", p: 4 }
          }}
        >
          <Paper
            className="SlidePaper"
            variant="outlined"
            sx={{
              width: isTheaterMode ? theaterWidth : "min(100%, 1100px)",
              maxHeight: isTheaterMode ? "calc(100vh - 112px)" : undefined,
              aspectRatio,
              overflow: "hidden",
              boxShadow: "0 18px 44px rgb(34 37 31 / 14%)",
              ".SlideStage:fullscreen &": { width: "min(92vw, 1500px)" }
            }}
          >
            <Box sx={{ height: "100%", overflow: "auto", p: { xs: 3, md: 6.5 } }}>
              <Markdown markdown={slide.body} sourcePath={concept.path} slide onSelect={onSelect} />
            </Box>
          </Paper>
        </Box>

        <Stack
          className="SlideSide"
          spacing={1.5}
          {...(isTheaterMode ? { sx: { display: "none" } } : {})}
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
            <Typography whiteSpace="pre-wrap" color={slide.notes ? "text.primary" : "text.secondary"}>
              {slide.notes ?? "No presenter notes."}
            </Typography>
          </Paper>
        </Stack>
      </Stack>
    </Stack>
  );
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
