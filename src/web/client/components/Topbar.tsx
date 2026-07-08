import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

import type { Concept } from "../../../domain/schemas.js";
import type { ExplorerView } from "../state.js";

export function Topbar({
  concept,
  bundleName,
  activeView,
  validationCount,
  relationshipCount,
  onViewChange
}: {
  readonly concept: Concept | null;
  readonly bundleName: string;
  readonly activeView: ExplorerView;
  readonly validationCount: number;
  readonly relationshipCount: number;
  readonly onViewChange: (view: ExplorerView) => void;
}) {
  return (
    <Stack
      className="ExplorerTopbar"
      direction={{ xs: "column", md: "row" }}
      spacing={2}
      justifyContent="space-between"
      alignItems={{ xs: "stretch", md: "center" }}
      sx={{ borderBottom: 1, borderColor: "divider", bgcolor: "background.paper", px: 3, py: 2 }}
    >
      <Stack minWidth={0}>
        <Typography variant="caption" color="text.secondary" fontWeight={900} textTransform="uppercase">
          {bundleName || "repository"}
        </Typography>
        <Typography variant="h1" noWrap>
          {concept?.title ?? "OKF Viewer"}
        </Typography>
        <Typography variant="body2" color="text.secondary" noWrap>
          {concept?.path ?? ""}
        </Typography>
      </Stack>
      <Tabs value={activeView} onChange={(_event, value: ExplorerView) => onViewChange(value)} variant="scrollable">
        <Tab value="document" label="Document" />
        {concept?.deck ? <Tab value="slides" label={`Slides ${concept.deck.slides.length}`} /> : null}
        <Tab value="validation" label={`Validation ${validationCount}`} />
        <Tab value="relationships" label={`Relations ${relationshipCount}`} />
      </Tabs>
    </Stack>
  );
}
