import DescriptionIcon from "@mui/icons-material/Description";
import FolderIcon from "@mui/icons-material/Folder";
import KeyboardReturnIcon from "@mui/icons-material/KeyboardReturn";
import Box from "@mui/material/Box";
import Breadcrumbs from "@mui/material/Breadcrumbs";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Link from "@mui/material/Link";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";

import type { RepoIndex } from "../../../domain/schemas.js";
import { breadcrumbs, directoryReadme, listDirectory, normalizePath } from "../repoTree.js";
import { Markdown } from "./Markdown.js";

export function DirectoryView({
  index,
  directory,
  onSelect
}: {
  readonly index: RepoIndex;
  readonly directory: string;
  readonly onSelect: (path: string) => void;
}) {
  const normalized = normalizePath(directory);
  const entries = listDirectory(index, normalized);
  const readme = directoryReadme(index, normalized);

  return (
    <Stack spacing={2.5} sx={{ width: "min(100%, 1024px)", mx: "auto", px: { xs: 2, md: 3 }, py: 3 }}>
      <PathCrumbs path={normalized} onSelect={onSelect} />

      <Paper variant="outlined" sx={{ overflow: "hidden" }}>
        <Table size="small" aria-label={`Files in ${normalized || "repository root"}`}>
          <TableBody>
            {entries.map((entry) => (
              <TableRow
                key={`${entry.type}:${entry.path}`}
                hover
                sx={{ cursor: "pointer" }}
                onClick={() => onSelect(entry.path)}
              >
                <TableCell sx={{ width: 42, color: entry.type === "directory" ? "primary.main" : "text.secondary" }}>
                  {entry.type === "parent" ? (
                    <KeyboardReturnIcon fontSize="small" />
                  ) : entry.type === "directory" ? (
                    <FolderIcon fontSize="small" />
                  ) : (
                    <DescriptionIcon fontSize="small" />
                  )}
                </TableCell>
                <TableCell>
                  <Typography fontWeight={entry.type === "directory" ? 750 : 600}>
                    {entry.name}
                  </Typography>
                </TableCell>
                <TableCell align="right" sx={{ color: "text.secondary", display: { xs: "none", sm: "table-cell" } }}>
                  {entry.type === "file" ? (
                    <Stack direction="row" spacing={0.75} justifyContent="flex-end">
                      {entry.concept.deck ? <Chip label="Deck" size="small" variant="outlined" /> : null}
                      <Chip label={entry.concept.frontmatter.type ?? "doc"} size="small" variant="outlined" />
                    </Stack>
                  ) : (
                    <Typography variant="caption">directory</Typography>
                  )}
                </TableCell>
              </TableRow>
            ))}
            {entries.length === 0 ? (
              <TableRow>
                <TableCell colSpan={3}>
                  <Typography color="text.secondary">No markdown documents were indexed in this directory.</Typography>
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </Paper>

      {readme ? (
        <Box>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.25 }}>
            <DescriptionIcon fontSize="small" color="action" />
            <Typography fontWeight={800}>
              {readme.path.toLowerCase().endsWith("readme.md") ? "README.md" : "index.md"}
            </Typography>
          </Stack>
          <Paper variant="outlined" sx={{ p: { xs: 2, md: 3.5 } }}>
            <Markdown markdown={readme.body} sourcePath={readme.path} onSelect={onSelect} />
          </Paper>
        </Box>
      ) : null}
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
    <Breadcrumbs aria-label="Repository path">
      {crumbs.map((crumb, index) =>
        index === crumbs.length - 1 ? (
          <Typography key={crumb.path || "root"} color="text.primary" fontWeight={750}>
            {crumb.label}
          </Typography>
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
