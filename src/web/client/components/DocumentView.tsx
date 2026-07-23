import ArticleIcon from "@mui/icons-material/Article";
import TheatersIcon from "@mui/icons-material/Theaters";
import Button from "@mui/material/Button";
import Breadcrumbs from "@mui/material/Breadcrumbs";
import Box from "@mui/material/Box";
import Link from "@mui/material/Link";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Typography from "@mui/material/Typography";
import { Suspense, lazy } from "react";

import type { Concept, ConceptDetail, ValidationFinding } from "../../../domain/schemas.js";
import type { ExplorerView } from "../state.js";
import { breadcrumbs } from "../repoTree.js";
import { Markdown } from "./Markdown.js";
import { MetadataPanel } from "./MetadataPanel.js";
import { SiblingNav } from "./SiblingNav.js";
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
  return (
    <Stack spacing={2.5} sx={{ p: { xs: 2, md: 3 } }}>
      <PathCrumbs path={concept.path} onSelect={onSelect} />
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", lg: "220px minmax(0, 1fr) 300px", xl: "240px minmax(0, 920px) 320px" },
          gap: 2.5,
          alignItems: "start",
          justifyContent: "center"
        }}
      >
        <Box sx={{ position: { lg: "sticky" }, top: 16 }}>
          <SiblingNav selectedPath={concept.path} siblings={siblings} onSelect={onSelect} />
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
                onChange={(_event, value: ExplorerView) => onContentViewChange(value)}
                sx={{ borderBottom: 1, borderColor: "divider", px: 2 }}
              >
                <Tab value="document" label="Document" />
                <Tab value="slides" label={`Slides ${concept.deck.slides.length}`} />
              </Tabs>
            ) : null}
            <Box sx={{ p: { xs: 2, md: 3.5 } }}>
              {concept.deck && contentView === "slides" ? (
                <Suspense fallback={<Typography color="text.secondary">Loading slides...</Typography>}>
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
                <Markdown markdown={concept.body} sourcePath={concept.path} onSelect={onSelect} />
              )}
            </Box>
          </Paper>
        </Stack>

        <Stack spacing={1.5} sx={{ width: "100%", position: { lg: "sticky" }, top: 16 }}>
          <MetadataPanel concept={concept} onConvertToDeck={onConvertToDeck} canEdit={canEdit} />
          <LinksPanel title="Backlinks" empty="No backlinks yet.">
            {detail.backlinks.map((link) => (
              <Button key={`${link.sourcePath}-${link.href}`} onClick={() => onSelect(link.sourcePath)}>
                {link.sourceTitle}
              </Button>
            ))}
          </LinksPanel>
          <LinksPanel title="Links" empty="No document links.">
            {concept.links
              .filter((link) => link.kind !== "asset")
              .map((link) =>
                link.targetPath && link.kind === "local-doc" ? (
                  <Button key={`${link.href}-${link.targetPath}`} onClick={() => onSelect(link.targetPath!)}>
                    {link.label || link.href}
                  </Button>
                ) : (
                  <Button key={link.href} href={link.href} target="_blank" rel="noreferrer">
                    {link.label || link.href}
                  </Button>
                )
              )}
          </LinksPanel>
          {detail.validation.length > 0 ? (
            <ValidationList findings={detail.validation as ValidationFinding[]} onSelect={onSelect} />
          ) : null}
        </Stack>
      </Box>
    </Stack>
  );
}

function PathCrumbs({
  path,
  onSelect
}: {
  readonly path: string;
  readonly onSelect: (path: string) => void;
}) {
  const crumbs = breadcrumbs(path);
  return (
    <Breadcrumbs aria-label="Document path">
      {crumbs.map((crumb, index) =>
        index === crumbs.length - 1 ? (
          <Stack key={crumb.path || "root"} direction="row" spacing={0.75} alignItems="center" minWidth={0}>
            <ArticleIcon fontSize="small" color="action" />
            <Typography color="text.primary" fontWeight={750} noWrap>
              {crumb.label}
            </Typography>
          </Stack>
        ) : (
          <Link
            key={crumb.path || "root"}
            component="button"
            underline="hover"
            color="inherit"
            onClick={() => onSelect(crumb.path)}
          >
            {crumb.label}
          </Link>
        )
      )}
    </Breadcrumbs>
  );
}

function LinksPanel({
  title,
  empty,
  children
}: {
  readonly title: string;
  readonly empty: string;
  readonly children: React.ReactNode;
}) {
  const content = Array.isArray(children) ? children.filter(Boolean) : children;
  const hasContent = Array.isArray(content) ? content.length > 0 : Boolean(content);

  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Typography variant="h3" fontSize={14} mb={1}>
        {title}
      </Typography>
      {hasContent ? (
        <Stack spacing={1}>{content}</Stack>
      ) : (
        <Typography color="text.secondary" variant="body2">
          {empty}
        </Typography>
      )}
    </Paper>
  );
}
