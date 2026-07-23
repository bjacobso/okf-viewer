import Alert from "@mui/material/Alert";
import Stack from "@mui/material/Stack";
import { useCallback, useEffect, useMemo, useState } from "react";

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
  const [error, setError] = useState<string | null>(null);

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
    async (index: RepoIndex, path: string | null, view: ExplorerView, slide: number) => {
      const normalized = normalizePath(path);
      const concept = conceptByPath(index, normalized);

      if (!concept) {
        setSelectedPath(normalized);
        setSelectedDetail(null);
        setActiveView("document");
        setSelectedSlideIndex(0);
        writeHashState({ path: normalized, view: "document", slide: 0 });
        return;
      }

      const detail = await ExplorerClient.concept(concept.path);
      const nextView = view === "slides" && detail.concept.deck ? "slides" : "document";
      const nextSlide = nextView === "slides" ? slide : 0;

      setSelectedPath(concept.path);
      setSelectedDetail(detail);
      setActiveView(nextView);
      setSelectedSlideIndex(nextSlide);
      writeHashState({ path: concept.path, view: nextView, slide: nextSlide });
    },
    []
  );

  useEffect(() => {
    void (async () => {
      try {
        const hash = readHashState();
        const nextIndex = await loadIndex();
        await loadPath(nextIndex, hash.path ?? "", hash.view, hash.slide);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Unable to load explorer");
      }
    })();
  }, [loadIndex, loadPath]);

  useEffect(() => {
    const onHashChange = () => {
      if (!repoIndex) {
        return;
      }
      const hash = readHashState();
      void loadPath(repoIndex, hash.path ?? "", hash.view, hash.slide).catch((cause) => {
        setError(cause instanceof Error ? cause.message : "Unable to load path");
      });
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, [loadPath, repoIndex]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      void ExplorerClient.status()
        .then(async (nextStatus) => {
          if (status && nextStatus.lastUpdated !== status.lastUpdated) {
            const nextIndex = await loadIndex();
            await loadPath(nextIndex, selectedPath, activeView, selectedSlideIndex);
          } else {
            setStatus(nextStatus);
          }
        })
        .catch(() => undefined);
    }, 3000);
    return () => window.clearInterval(interval);
  }, [activeView, loadIndex, loadPath, selectedPath, selectedSlideIndex, status]);

  const selectPath = useCallback(
    (path: string, view: ExplorerView = "document", slide = 0) => {
      if (!repoIndex) {
        return;
      }
      void loadPath(repoIndex, path, view, slide).catch((cause) => {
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
      writeHashState({ path: concept.path, view: nextView, slide });
    },
    [selectedDetail, selectedSlideIndex]
  );

  const changeSlide = useCallback(
    (slide: number) => {
      if (!selectedDetail) {
        return;
      }
      setSelectedSlideIndex(slide);
      writeHashState({ path: selectedDetail.concept.path, view: "slides", slide });
    },
    [selectedDetail]
  );

  const convertToDeck = useCallback(
    async (path: string) => {
      const converted = await ExplorerClient.convertToDeck(path);
      const nextIndex = await loadIndex();
      await loadPath(nextIndex, converted.path, "slides", 0);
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
        onSelect={selectPath}
        onContentViewChange={changeView}
        onSlideChange={changeSlide}
        onConvertToDeck={convertToDeck}
        canEdit={authentication.canEdit}
      />
    );
  }, [activeView, authentication.canEdit, changeSlide, changeView, convertToDeck, repoIndex, selectPath, selectedDetail, selectedPath, selectedSlideIndex]);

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
