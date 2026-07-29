import ArticleIcon from "@mui/icons-material/Article";
import TheatersIcon from "@mui/icons-material/Theaters";
import Box from "@mui/material/Box";
import Breadcrumbs from "@mui/material/Breadcrumbs";
import Button from "@mui/material/Button";
import Link from "@mui/material/Link";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Typography from "@mui/material/Typography";
import { Suspense, lazy, useEffect } from "react";
import { useLocation } from "react-router-dom";

import type {
  Concept,
  ConceptDetail,
  ValidationFinding
} from "../../../domain/schemas.js";
import { breadcrumbs } from "../repoTree.js";
import type { ExplorerView } from "../state.js";
import { documentHref } from "../state.js";
import { useScrollContainer } from "../scroll.js";
import { Markdown } from "./Markdown.js";
import { SiblingNav } from "./SiblingNav.js";
import { SidePanelTabs } from "./SidePanelTabs.js";
import { TableOfContents } from "./TableOfContents.js";
import { ValidationList } from "./ValidationView.js";

const LazySlidesView = lazy(async () => {
  const module = await import("./SlidesView.js");
  return { default: module.SlidesView };
});

export function DocumentView({
  detail,
  siblings,
  contentView,
  slideIndex,
  theaterMode,
  onSelect,
  onContentViewChange,
  onSlideChange,
  onTheaterModeChange,
  onConvertToDeck,
  canEdit
}: {
  readonly detail: ConceptDetail;
  readonly siblings: ReadonlyArray<Concept>;
  readonly contentView: ExplorerView;
  readonly slideIndex: number;
  readonly theaterMode: boolean;
  readonly onSelect: (path: string) => void;
  readonly onContentViewChange: (view: ExplorerView) => void;
  readonly onSlideChange: (slide: number) => void;
  readonly onTheaterModeChange: (theater: boolean) => void;
  readonly onConvertToDeck: (path: string) => Promise<void>;
  readonly canEdit: boolean;
}) {
  const concept = detail.concept;
  const showDocument = !(concept.deck && contentView === "slides");
  const location = useLocation();
  const scroll = useScrollContainer();

  useEffect(() => {
    if (!showDocument || !location.hash) {
      return;
    }

    const rawId = location.hash.slice(1);
    let id = rawId;
    try {
      id = decodeURIComponent(rawId);
    } catch {
      // Keep malformed fragments usable as literal element IDs.
    }

    const frame = requestAnimationFrame(() => {
      const element = document.getElementById(id);
      const container = scroll?.element.current;
      if (!element || !container) {
        return;
      }
      const top =
        element.getBoundingClientRect().top -
        container.getBoundingClientRect().top +
        container.scrollTop -
        24;
      container.scrollTo({ top, behavior: "auto" });
    });

    return () => cancelAnimationFrame(frame);
  }, [concept.body, concept.path, location.hash, scroll, showDocument]);

  return (
    <Stack spacing={2.5} sx={{ p: { xs: 2, md: 3 } }}>
      <PathCrumbs path={concept.path} />
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "1fr",
            lg: "220px minmax(0, 1fr) 300px",
            xl: "240px minmax(0, 920px) 320px"
          },
          gap: 2.5,
          alignItems: "start",
          justifyContent: "center"
        }}
      >
        <Box sx={{ position: { lg: "sticky" }, top: 16 }}>
          <SiblingNav
            selectedPath={concept.path}
            siblings={siblings}
            onSelect={onSelect}
          />
        </Box>

        <Stack spacing={1.25} minWidth={0}>
          {concept.deck && contentView === "document" ? (
            <Button
              variant="contained"
              startIcon={<TheatersIcon />}
              onClick={() => onTheaterModeChange(true)}
              sx={{ width: "100%", minHeight: 40 }}
            >
              View deck
            </Button>
          ) : null}
          <Paper variant="outlined" sx={{ minWidth: 0, overflow: "hidden" }}>
            {concept.deck ? (
              <Tabs
                value={contentView}
                onChange={(_event, value: ExplorerView) =>
                  onContentViewChange(value)
                }
                sx={{ borderBottom: 1, borderColor: "divider", px: 2 }}
              >
                <Tab value="document" label="Document" />
                <Tab
                  value="slides"
                  label={`Slides ${concept.deck.slides.length}`}
                />
              </Tabs>
            ) : null}
            <Box sx={{ p: { xs: 2, md: 3.5 } }}>
              {concept.deck && contentView === "slides" ? (
                <Suspense
                  fallback={
                    <Typography color="text.secondary">
                      Loading slides...
                    </Typography>
                  }
                >
                  <LazySlidesView
                    concept={concept}
                    slideIndex={slideIndex}
                    theaterMode={theaterMode}
                    onSlideChange={onSlideChange}
                    onTheaterModeChange={onTheaterModeChange}
                    onSelect={onSelect}
                  />
                </Suspense>
              ) : (
                <Markdown
                  markdown={concept.body}
                  sourcePath={concept.path}
                />
              )}
            </Box>
          </Paper>
        </Stack>

        <Box sx={{ width: "100%", alignSelf: { lg: "stretch" } }}>
          <Stack
            spacing={1.5}
            sx={{ position: { lg: "sticky" }, top: 16 }}
          >
            <SidePanelTabs
              detail={detail}
              onConvertToDeck={onConvertToDeck}
              canEdit={canEdit}
            />
            {showDocument ? (
              <TableOfContents
                key={concept.path}
                markdown={concept.body}
                path={concept.path}
              />
            ) : null}
            {detail.validation.length > 0 ? (
              <ValidationList
                findings={detail.validation as ValidationFinding[]}
                onSelect={onSelect}
              />
            ) : null}
          </Stack>
        </Box>
      </Box>
    </Stack>
  );
}

function PathCrumbs({
  path
}: {
  readonly path: string;
}) {
  const crumbs = breadcrumbs(path);
  return (
    <Breadcrumbs aria-label="Document path">
      {crumbs.map((crumb, index) =>
        index === crumbs.length - 1 ? (
          <Stack
            key={crumb.path || "root"}
            direction="row"
            spacing={0.75}
            alignItems="center"
            minWidth={0}
          >
            <ArticleIcon fontSize="small" color="action" />
            <Typography color="text.primary" fontWeight={750} noWrap>
              {crumb.label}
            </Typography>
          </Stack>
        ) : (
          <Link
            key={crumb.path || "root"}
            href={documentHref(crumb.path)}
            underline="hover"
            color="inherit"
          >
            {crumb.label}
          </Link>
        )
      )}
    </Breadcrumbs>
  );
}
