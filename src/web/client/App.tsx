import Alert from "@mui/material/Alert";
import Stack from "@mui/material/Stack";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { ConceptDetail, RepoIndex } from "../../domain/schemas.js";
import { ExplorerClient } from "./api.js";
import { useAuth } from "./auth.js";
import { DirectoryView } from "./components/DirectoryView.js";
import { DocumentView } from "./components/DocumentView.js";
import { Header } from "./components/Header.js";
import { LoadingShell, Shell } from "./components/Shell.js";
import { conceptByPath, normalizePath, siblingConcepts } from "./repoTree.js";
import type { ExplorerView } from "./state.js";
import { readHashState, writeHashState } from "./state.js";

type RuntimeStatus = Awaited<ReturnType<typeof ExplorerClient.status>>;

export function App() {
  const authentication = useAuth();
  const [repoIndex, setRepoIndex] = useState<RepoIndex | null>(null);
  const [status, setStatus] = useState<RuntimeStatus | null>(null);
  const [selectedPath, setSelectedPath] = useState("");
  const [selectedDetail, setSelectedDetail] = useState<ConceptDetail | null>(null);
  const [activeView, setActiveView] = useState<ExplorerView>("document");
  const [selectedSlideIndex, setSelectedSlideIndex] = useState(0);
  const [isTheaterMode, setIsTheaterMode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigationSequence = useRef(0);
  const activeLocation = useRef(window.location.href);

  const loadIndex = useCallback(async () => {
    const [nextIndex, nextStatus] = await Promise.all([
      ExplorerClient.index(),
      ExplorerClient.status()
    ]);
    setRepoIndex(nextIndex);
    setStatus(nextStatus);
    return nextIndex;
  }, []);

  const loadPath = useCallback(
    async (
      index: RepoIndex,
      path: string | null,
      view: ExplorerView,
      slide: number,
      theater: boolean,
      historyUpdate: "push" | "replace" = "replace"
    ) => {
      const navigation = ++navigationSequence.current;
      const normalized = normalizePath(path);
      const concept = conceptByPath(index, normalized);

      if (!concept) {
        setSelectedPath(normalized);
        setSelectedDetail(null);
        setActiveView("document");
        setSelectedSlideIndex(0);
        setIsTheaterMode(false);
        writeHashState(
          { path: normalized, view: "document", slide: 0, theater: false },
          historyUpdate
        );
        activeLocation.current = window.location.href;
        return;
      }

      const detail = await ExplorerClient.concept(concept.path);
      if (navigation !== navigationSequence.current) {
        return;
      }

      const nextView = view === "slides" && detail.concept.deck ? "slides" : "document";
      const lastSlide = Math.max(0, (detail.concept.deck?.slides.length ?? 1) - 1);
      const nextSlide = nextView === "slides" ? Math.min(Math.max(0, slide), lastSlide) : 0;
      const nextTheater = nextView === "slides" && theater;

      setSelectedPath(concept.path);
      setSelectedDetail(detail);
      setActiveView(nextView);
      setSelectedSlideIndex(nextSlide);
      setIsTheaterMode(nextTheater);
      writeHashState(
        { path: concept.path, view: nextView, slide: nextSlide, theater: nextTheater },
        historyUpdate
      );
      activeLocation.current = window.location.href;
    },
    []
  );

  useEffect(() => {
    void (async () => {
      try {
        const hash = readHashState();
        const nextIndex = await loadIndex();
        await loadPath(nextIndex, hash.path ?? "", hash.view, hash.slide, hash.theater);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Unable to load explorer");
      }
    })();
  }, [loadIndex, loadPath]);

  useEffect(() => {
    const onLocationChange = () => {
      if (!repoIndex) {
        return;
      }
      if (activeLocation.current === window.location.href) {
        return;
      }

      activeLocation.current = window.location.href;
      const hash = readHashState();
      void loadPath(
        repoIndex,
        hash.path ?? "",
        hash.view,
        hash.slide,
        hash.theater,
        "replace"
      ).catch((cause) => {
        setError(cause instanceof Error ? cause.message : "Unable to load path");
      });
    };
    window.addEventListener("popstate", onLocationChange);
    window.addEventListener("hashchange", onLocationChange);
    return () => {
      window.removeEventListener("popstate", onLocationChange);
      window.removeEventListener("hashchange", onLocationChange);
    };
  }, [loadPath, repoIndex]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      void ExplorerClient.status()
        .then(async (nextStatus) => {
          if (status && nextStatus.lastUpdated !== status.lastUpdated) {
            const nextIndex = await loadIndex();
            await loadPath(
              nextIndex,
              selectedPath,
              activeView,
              selectedSlideIndex,
              isTheaterMode
            );
          } else {
            setStatus(nextStatus);
          }
        })
        .catch(() => undefined);
    }, 3000);
    return () => window.clearInterval(interval);
  }, [activeView, isTheaterMode, loadIndex, loadPath, selectedPath, selectedSlideIndex, status]);

  const selectPath = useCallback(
    (path: string, view: ExplorerView = "document", slide = 0) => {
      if (!repoIndex) {
        return;
      }
      void loadPath(repoIndex, path, view, slide, false, "push").catch((cause) => {
        setError(cause instanceof Error ? cause.message : "Unable to load path");
      });
    },
    [loadPath, repoIndex]
  );

  const changeView = useCallback(
    (view: ExplorerView) => {
      if (!selectedDetail) {
        return;
      }
      const concept = selectedDetail.concept;
      const nextView = view === "slides" && concept.deck ? "slides" : "document";
      const slide = nextView === "slides" ? selectedSlideIndex : 0;
      setActiveView(nextView);
      setSelectedSlideIndex(slide);
      setIsTheaterMode(false);
      writeHashState({ path: concept.path, view: nextView, slide, theater: false }, "push");
      activeLocation.current = window.location.href;
    },
    [selectedDetail, selectedSlideIndex]
  );

  const changeSlide = useCallback(
    (slide: number) => {
      if (!selectedDetail) {
        return;
      }
      setSelectedSlideIndex(slide);
      writeHashState(
        {
          path: selectedDetail.concept.path,
          view: "slides",
          slide,
          theater: isTheaterMode
        },
        "push"
      );
      activeLocation.current = window.location.href;
    },
    [isTheaterMode, selectedDetail]
  );

  const changeTheaterMode = useCallback(
    (theater: boolean) => {
      if (!selectedDetail?.concept.deck) {
        return;
      }
      setActiveView("slides");
      setIsTheaterMode(theater);
      writeHashState(
        {
          path: selectedDetail.concept.path,
          view: "slides",
          slide: selectedSlideIndex,
          theater
        },
        "push"
      );
      activeLocation.current = window.location.href;
    },
    [selectedDetail, selectedSlideIndex]
  );

  const convertToDeck = useCallback(
    async (path: string) => {
      const converted = await ExplorerClient.convertToDeck(path);
      const nextIndex = await loadIndex();
      await loadPath(nextIndex, converted.path, "slides", 0, false, "push");
    },
    [loadIndex, loadPath]
  );

  const content = useMemo(() => {
    if (!repoIndex) {
      return null;
    }

    if (!selectedDetail) {
      return <DirectoryView index={repoIndex} directory={selectedPath} onSelect={selectPath} />;
    }

    return (
      <DocumentView
        detail={selectedDetail}
        siblings={siblingConcepts(repoIndex, selectedDetail.concept.path)}
        contentView={activeView}
        slideIndex={selectedSlideIndex}
        theaterMode={isTheaterMode}
        onSelect={selectPath}
        onContentViewChange={changeView}
        onSlideChange={changeSlide}
        onTheaterModeChange={changeTheaterMode}
        onConvertToDeck={convertToDeck}
        canEdit={authentication.canEdit}
      />
    );
  }, [activeView, authentication.canEdit, changeSlide, changeTheaterMode, changeView, convertToDeck, isTheaterMode, repoIndex, selectPath, selectedDetail, selectedPath, selectedSlideIndex]);

  if (error) {
    return (
      <Stack minHeight="100vh" alignItems="center" justifyContent="center" sx={{ p: 3 }}>
        <Alert severity="error">{error}</Alert>
      </Stack>
    );
  }

  if (!repoIndex) {
    return <LoadingShell />;
  }

  return (
    <Shell
      header={
        <Header
          index={repoIndex}
          onSelect={selectPath}
          authentication={authentication}
        />
      }
    >
      {content}
    </Shell>
  );
}
