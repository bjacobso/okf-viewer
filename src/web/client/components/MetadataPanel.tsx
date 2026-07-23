import AutoStoriesIcon from "@mui/icons-material/AutoStories";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Link from "@mui/material/Link";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

import type { Concept } from "../../../domain/schemas.js";

export function MetadataPanel({
  concept,
  onConvertToDeck,
  canEdit
}: {
  readonly concept: Concept;
  readonly onConvertToDeck: (path: string) => Promise<void>;
  readonly canEdit: boolean;
}) {
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Stack spacing={1.25}>
        <Typography variant="h3" fontSize={14}>
          Metadata
        </Typography>
        <Meta label="Path" value={concept.path} />
        {canEdit ? (
          <Meta
            label="Edit"
            value={
              <Link href={concept.editorUrl} underline="hover">
                Open in editor <OpenInNewIcon sx={{ fontSize: 13, verticalAlign: "text-bottom" }} />
              </Link>
            }
          />
        ) : null}
        <Meta label="Type" value={concept.frontmatter.type ?? "index"} />
        <Meta label="Status" value={concept.frontmatter.status ?? "unset"} />
        <Box>
          <Typography variant="caption" color="text.secondary" fontWeight={800}>
            Tags
          </Typography>
          <Stack direction="row" spacing={0.5} useFlexGap flexWrap="wrap" mt={0.5}>
            {concept.tags.length > 0 ? (
              concept.tags.map((tag) => <Chip key={tag} label={tag} size="small" />)
            ) : (
              <Typography variant="body2" color="text.secondary">
                none
              </Typography>
            )}
          </Stack>
        </Box>
        {canEdit && !concept.deck && !concept.isIndex ? (
          <Button
            variant="outlined"
            startIcon={<AutoStoriesIcon />}
            onClick={() => void onConvertToDeck(concept.path)}
          >
            Convert to deck
          </Button>
        ) : null}
      </Stack>
    </Paper>
  );
}

function Meta({ label, value }: { readonly label: string; readonly value: React.ReactNode }) {
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: "72px minmax(0, 1fr)", gap: 1 }}>
      <Typography variant="caption" color="text.secondary" fontWeight={800}>
        {label}
      </Typography>
      <Typography variant="body2" sx={{ overflowWrap: "anywhere" }} component="div">
        {value}
      </Typography>
    </Box>
  );
}
