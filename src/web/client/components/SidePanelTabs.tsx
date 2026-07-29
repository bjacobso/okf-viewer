import Box from "@mui/material/Box";
import Collapse from "@mui/material/Collapse";
import Link from "@mui/material/Link";
import Paper from "@mui/material/Paper";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Typography from "@mui/material/Typography";
import { useState } from "react";

import type { ConceptDetail } from "../../../domain/schemas.js";
import { documentHref } from "../state.js";
import { MetadataContent } from "./MetadataPanel.js";

type PanelTab = "metadata" | "backlinks" | "links";

const tabSx = {
  minHeight: 40,
  px: 1,
  fontSize: 12,
  letterSpacing: 0.5,
  fontWeight: 700
} as const;

export function SidePanelTabs({
  detail,
  onConvertToDeck,
  canEdit
}: {
  readonly detail: ConceptDetail;
  readonly onConvertToDeck: (path: string) => Promise<void>;
  readonly canEdit: boolean;
}) {
  const [active, setActive] = useState<PanelTab | null>(null);
  const concept = detail.concept;
  const docLinks = concept.links.filter((link) => link.kind !== "asset");
  const toggle = (tab: PanelTab) => setActive((current) => (current === tab ? null : tab));

  return (
    <Paper variant="outlined" sx={{ overflow: "hidden" }}>
      <Tabs value={active ?? false} variant="fullWidth" sx={{ minHeight: 40 }}>
        <Tab value="metadata" label="Metadata" onClick={() => toggle("metadata")} sx={tabSx} />
        <Tab value="backlinks" label="Backlinks" onClick={() => toggle("backlinks")} sx={tabSx} />
        <Tab value="links" label="Links" onClick={() => toggle("links")} sx={tabSx} />
      </Tabs>
      <Collapse in={active !== null}>
        <Box sx={{ p: 2, borderTop: 1, borderColor: "divider", maxHeight: "40vh", overflowY: "auto" }}>
          {active === "metadata" ? (
            <MetadataContent
              concept={concept}
              onConvertToDeck={onConvertToDeck}
              canEdit={canEdit}
            />
          ) : null}
          {active === "backlinks" ? (
            <LinkList empty="No backlinks yet.">
              {detail.backlinks.map((link) => (
                <li key={`${link.sourcePath}-${link.href}`}>
                  <Link
                    variant="body2"
                    underline="hover"
                    href={documentHref(link.sourcePath)}
                  >
                    {link.sourceTitle}
                  </Link>
                </li>
              ))}
            </LinkList>
          ) : null}
          {active === "links" ? (
            <LinkList empty="No document links.">
              {docLinks.map((link) =>
                link.targetPath && link.kind === "local-doc" ? (
                  <li key={`${link.href}-${link.targetPath}`}>
                    <Link
                      variant="body2"
                      underline="hover"
                      href={documentHref(link.targetPath!, link.anchor)}
                    >
                      {link.label || link.href}
                    </Link>
                  </li>
                ) : (
                  <li key={link.href}>
                    <Link
                      variant="body2"
                      underline="hover"
                      href={
                        link.kind === "anchor"
                          ? documentHref(concept.path, link.anchor)
                          : link.href
                      }
                    >
                      {link.label || link.href}
                    </Link>
                  </li>
                )
              )}
            </LinkList>
          ) : null}
        </Box>
      </Collapse>
    </Paper>
  );
}

function LinkList({ empty, children }: { readonly empty: string; readonly children: React.ReactNode }) {
  const content = Array.isArray(children) ? children.filter(Boolean) : children;
  const hasContent = Array.isArray(content) ? content.length > 0 : Boolean(content);

  return hasContent ? (
    <Box
      component="ul"
      sx={{
        m: 0,
        pl: 2.5,
        display: "flex",
        flexDirection: "column",
        gap: 0.75,
        "& li": { textAlign: "left" },
        "& a, & button": { textAlign: "left", overflowWrap: "anywhere" }
      }}
    >
      {content}
    </Box>
  ) : (
    <Typography color="text.secondary" variant="body2">
      {empty}
    </Typography>
  );
}
