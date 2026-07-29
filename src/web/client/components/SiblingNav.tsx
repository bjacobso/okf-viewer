import ArticleIcon from "@mui/icons-material/Article";
import FolderIcon from "@mui/icons-material/Folder";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useEffect, useRef } from "react";

import type { Concept } from "../../../domain/schemas.js";
import { basename, dirname } from "../repoTree.js";
import { revealDelta } from "../scroll.js";

const REVEAL_MARGIN = 8;

export function SiblingNav({
  selectedPath,
  siblings,
  onSelect
}: {
  readonly selectedPath: string;
  readonly siblings: ReadonlyArray<Concept>;
  readonly onSelect: (path: string) => void;
}) {
  const directory = dirname(selectedPath) || "Repository root";
  const listRef = useRef<HTMLUListElement | null>(null);
  const selectedRef = useRef<HTMLDivElement | null>(null);

  // Reveal the current document inside the scrollable list — both when
  // navigation moves the selection out of view and when a deep link mounts the
  // pane with the selected file already past the visible window. Scrolls the
  // list alone, never the page, so it cannot fight the document scroll.
  useEffect(() => {
    const list = listRef.current;
    const item = selectedRef.current;
    if (!list || !item) {
      return;
    }
    const delta = revealDelta(list.getBoundingClientRect(), item.getBoundingClientRect(), REVEAL_MARGIN);
    if (delta !== 0) {
      list.scrollTop += delta;
    }
  }, [selectedPath, siblings]);

  return (
    <Paper variant="outlined" sx={{ overflow: "hidden" }}>
      <Stack spacing={0.75} sx={{ px: 1.5, py: 1.25, borderBottom: 1, borderColor: "divider" }}>
        <Stack direction="row" spacing={0.75} alignItems="center" minWidth={0}>
          <FolderIcon fontSize="small" color="action" />
          <Typography fontWeight={800} noWrap>
            {directory}
          </Typography>
        </Stack>
        <Typography variant="caption" color="text.secondary">
          {siblings.length} files
        </Typography>
      </Stack>
      {/* The pane is sticky, so the list scrolls on its own to keep every
          sibling reachable in directories with many files. */}
      <List ref={listRef} dense disablePadding sx={{ maxHeight: "min(60vh, 520px)", overflowY: "auto" }}>
        {siblings.map((concept) => (
          <ListItemButton
            key={concept.path}
            ref={concept.path === selectedPath ? selectedRef : undefined}
            selected={concept.path === selectedPath}
            onClick={() => onSelect(concept.path)}
          >
            <ListItemIcon sx={{ minWidth: 30 }}>
              <ArticleIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText
              primary={basename(concept.path)}
              secondary={concept.deck ? "Deck" : concept.frontmatter.type ?? undefined}
              primaryTypographyProps={{ noWrap: true }}
              secondaryTypographyProps={{ noWrap: true }}
            />
          </ListItemButton>
        ))}
      </List>
    </Paper>
  );
}
