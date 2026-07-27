import Alert from "@mui/material/Alert";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import type { ConceptDetail, RepoIndex } from "../../domain/schemas.js";
import { ExplorerClient } from "./api.js";
import { useAuth } from "./auth.js";
import { DirectoryView } from "./components/DirectoryView.js";
import { DocumentView } from "./components/DocumentView.js";
import { Header } from "./components/Header.js";
import { LoadingShell, Shell } from "./components/Shell.js";
import { useDocumentTitle } from "./hooks.js";
import { conceptByPath, normalizePath, pageTitle, siblingConcepts } from "./repoTree.js";
import type { ExplorerView } from "./state.js";
import { parseRoute, routeToPath } from "./state.js";

type RuntimeStatus = Awaited<ReturnType<typeof ExplorerClient.status>>;

export function App() {
  const authentication = useAuth();
  const [repoIndex, setRepoIndex] = useState<RepoIndex | null>(null);
  const [status, setStatus] = useState<RuntimeStatus | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<ConceptDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  const location = useLocation();
  const navigate = useNavigate();
  const route = useMemo(
    () => parseRoute(location.pathname, location.search),
    [location.pathname, location.search]
  );

  const loadIndex = useCallback(async () => {
    const [nextIndex, nextStatus] = await Promise.all([
      ExplorerClient.index(),
      ExplorerClient.status()
    ]);
    setRepoIndex(nextIndex);
    setStatus(nextStatus);
    return nextIndex;
  }, []);

  useEffect(() => {
    void loadIndex().catch((cause) => {
      setError(cause instanceof Error ? cause.message : "Unable to load explorer");
    });
  }, [loadIndex]);

  // Resolve the routed path to a concept and fetch its detail. Runs on the
  // initial index load and whenever the URL path or the index changes (the
  // latter covers external file edits picked up by the status poll below).
  useEffect(() => {
    if (!repoIndex) {
      return;
    }
    const concept = conceptByPath(repoIndex, route.path);
    if (!concept) {
      setSelectedDetail(null);
      return;
    }
    let cancelled = false;
    void ExplorerClient.concept(concept.path)
      .then((detail) => {
        if (!cancelled) {
          setSelectedDetail(detail);
        }
      })
      .catch((cause) => {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : "Unable to load path");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [repoIndex, route.path]);

  // Poll for external changes; a new index identity re-runs the load effect.
  useEffect(() => {
    const interval = window.setInterval(() => {
      void ExplorerClient.status()
        .then(async (nextStatus) => {
          if (status && nextStatus.lastUpdated !== status.lastUpdated) {
            await loadIndex();
          } else {
            setStatus(nextStatus);
          }
        })
        .catch(() => undefined);
    }, 3000);
    return () => window.clearInterval(interval);
  }, [loadIndex, status]);

  const selectPath = useCallback(
    (path: string, view: ExplorerView = "document", slide = 0) => {
      navigate(routeToPath({ path, view, slide, theater: false }));
    },
    [navigate]
  );

  // The concept the URL points at, resolved synchronously from the index. Route
  // state derives from this (not the async-loaded detail) so navigation never
  // flashes the directory view while the next document is being fetched.
  const routedConcept = useMemo(
    () => (repoIndex ? conceptByPath(repoIndex, route.path) ?? null : null),
    [repoIndex, route.path]
  );
  const activeView: ExplorerView =
    route.view === "slides" && routedConcept?.deck ? "slides" : "document";
  const lastSlide = Math.max(0, (routedConcept?.deck?.slides.length ?? 1) - 1);
  const slideIndex =
    activeView === "slides" ? Math.min(Math.max(0, route.slide), lastSlide) : 0;
  const theaterMode = activeView === "slides" && route.theater;
  const selectedPath = routedConcept?.path ?? normalizePath(route.path);

  // Derived from the routed concept rather than the async detail so the tab
  // title changes with navigation instead of lagging the fetch.
  useDocumentTitle(repoIndex ? pageTitle(repoIndex, selectedPath) : "");

  const changeView = useCallback(
    (view: ExplorerView) => {
      if (!routedConcept) {
        return;
      }
      const nextView =
        view === "slides" && routedConcept.deck ? "slides" : "document";
      const slide = nextView === "slides" ? slideIndex : 0;
      navigate(
        routeToPath({
          path: routedConcept.path,
          view: nextView,
          slide,
          theater: false
        })
      );
    },
    [navigate, routedConcept, slideIndex]
  );

  const changeSlide = useCallback(
    (slide: number) => {
      if (!routedConcept) {
        return;
      }
      navigate(
        routeToPath({
          path: routedConcept.path,
          view: "slides",
          slide,
          theater: theaterMode
        })
      );
    },
    [navigate, routedConcept, theaterMode]
  );

  const changeTheaterMode = useCallback(
    (theater: boolean) => {
      if (!routedConcept?.deck) {
        return;
      }
      navigate(
        routeToPath({
          path: routedConcept.path,
          view: "slides",
          slide: slideIndex,
          theater
        })
      );
    },
    [navigate, routedConcept, slideIndex]
  );

  const convertToDeck = useCallback(
    async (path: string) => {
      const converted = await ExplorerClient.convertToDeck(path);
      await loadIndex();
      navigate(
        routeToPath({
          path: converted.path,
          view: "slides",
          slide: 0,
          theater: false
        })
      );
    },
    [loadIndex, navigate]
  );

  const content = useMemo(() => {
    if (!repoIndex) {
      return null;
    }

    if (!routedConcept) {
      return (
        <DirectoryView
          index={repoIndex}
          directory={selectedPath}
          onSelect={selectPath}
        />
      );
    }

    if (!selectedDetail || selectedDetail.concept.path !== routedConcept.path) {
      return (
        <Stack alignItems="center" sx={{ p: 6 }}>
          <Typography color="text.secondary">Loading document…</Typography>
        </Stack>
      );
    }

    return (
      <DocumentView
        detail={selectedDetail}
        siblings={siblingConcepts(repoIndex, routedConcept.path)}
        contentView={activeView}
        slideIndex={slideIndex}
        theaterMode={theaterMode}
        onSelect={selectPath}
        onContentViewChange={changeView}
        onSlideChange={changeSlide}
        onTheaterModeChange={changeTheaterMode}
        onConvertToDeck={convertToDeck}
        canEdit={authentication.canEdit}
      />
    );
  }, [
    activeView,
    authentication.canEdit,
    changeSlide,
    changeTheaterMode,
    changeView,
    convertToDeck,
    repoIndex,
    routedConcept,
    selectPath,
    selectedDetail,
    selectedPath,
    slideIndex,
    theaterMode
  ]);

  if (error) {
    return (
      <Stack
        minHeight="100vh"
        alignItems="center"
        justifyContent="center"
        sx={{ p: 3 }}
      >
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
          selectedPath={selectedPath}
          onSelect={selectPath}
          authentication={authentication}
        />
      }
    >
      {content}
    </Shell>
  );
}
