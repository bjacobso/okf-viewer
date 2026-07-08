import SearchIcon from "@mui/icons-material/Search";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import InputAdornment from "@mui/material/InputAdornment";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemText from "@mui/material/ListItemText";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useEffect, useState } from "react";

import type {
  BundleSummary,
  Concept,
  CreateConceptInput,
  RepoIndex,
  SearchResult
} from "../../../domain/schemas.js";
import { ExplorerClient } from "../api.js";
import { AuthoringForm } from "./AuthoringForm.js";

export function Sidebar({
  index,
  selectedPath,
  selectedBundle,
  onSelect,
  onCreate
}: {
  readonly index: RepoIndex;
  readonly selectedPath: string | null;
  readonly selectedBundle: string;
  readonly onSelect: (path: string) => void;
  readonly onCreate: (input: CreateConceptInput) => Promise<void>;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ReadonlyArray<SearchResult>>([]);

  useEffect(() => {
    let cancelled = false;
    const handle = window.setTimeout(() => {
      if (query.trim().length < 2) {
        setResults([]);
        return;
      }
      void ExplorerClient.search(query).then((search) => {
        if (!cancelled) {
          setResults(search.results);
        }
      });
    }, 150);
    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [query]);

  return (
    <Box
      className="ExplorerSidebar"
      sx={{
        width: 340,
        flexShrink: 0,
        borderRight: 1,
        borderColor: "divider",
        bgcolor: "#fbfbf8",
        p: 2,
        overflow: "auto"
      }}
    >
      <Stack spacing={2}>
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Box
            sx={{
              display: "grid",
              placeItems: "center",
              width: 44,
              height: 44,
              border: 1,
              borderColor: "#b8c0b0",
              bgcolor: "#e1efe9",
              color: "primary.main",
              fontWeight: 800
          }}
        >
            OKF
          </Box>
          <Box minWidth={0}>
            <Typography variant="h3" fontSize={18}>
              OKF Viewer
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {index.concepts.length} docs · {findingSummary(index.validation)}
            </Typography>
          </Box>
        </Stack>

        <TextField
          label="Search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" />
              </InputAdornment>
            )
          }}
        />
        {results.length > 0 ? (
          <Paper variant="outlined">
            <List dense disablePadding>
              {results.map((result) => (
                <ListItemButton key={result.path} onClick={() => onSelect(result.path)}>
                  <ListItemText primary={result.title} secondary={result.bundle ?? result.path} />
                </ListItemButton>
              ))}
            </List>
          </Paper>
        ) : null}

        <AuthoringForm bundles={index.bundles} selectedBundle={selectedBundle} onCreate={onCreate} />

        <Stack spacing={1}>
          {index.bundles.map((bundle) => (
            <BundleSection
              key={bundle.name}
              bundle={bundle}
              concepts={index.concepts.filter((concept) => concept.bundle === bundle.name)}
              selectedPath={selectedPath}
              onSelect={onSelect}
            />
          ))}
        </Stack>
      </Stack>
    </Box>
  );
}

function BundleSection({
  bundle,
  concepts,
  selectedPath,
  onSelect
}: {
  readonly bundle: BundleSummary;
  readonly concepts: ReadonlyArray<Concept>;
  readonly selectedPath: string | null;
  readonly onSelect: (path: string) => void;
}) {
  return (
    <Box>
      <ListItemButton selected={selectedPath === bundle.indexPath} onClick={() => onSelect(bundle.indexPath)}>
        <ListItemText primary={bundle.title} secondary={bundle.name} />
        <Chip label={bundle.conceptCount} size="small" />
      </ListItemButton>
      <List dense disablePadding>
        {concepts
          .filter((concept) => !concept.isIndex)
          .map((concept) => (
            <ListItemButton
              key={concept.path}
              selected={selectedPath === concept.path}
              onClick={() => onSelect(concept.path)}
              sx={{ pl: 3 }}
            >
              <ListItemText
                primary={concept.title}
                secondary={concept.tags.slice(0, 2).join(", ") || undefined}
              />
              {concept.deck ? <Chip label="Deck" size="small" variant="outlined" /> : null}
            </ListItemButton>
          ))}
      </List>
    </Box>
  );
}

function findingSummary(findings: RepoIndex["validation"]): string {
  const errors = findings.filter((finding) => finding.severity === "error").length;
  const warnings = findings.filter((finding) => finding.severity === "warning").length;
  return `${errors} errors · ${warnings} warnings`;
}
