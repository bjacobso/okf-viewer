import SearchIcon from "@mui/icons-material/Search";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import InputAdornment from "@mui/material/InputAdornment";
import Link from "@mui/material/Link";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemText from "@mui/material/ListItemText";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useEffect, useState } from "react";

import type { RepoIndex, SearchResult } from "../../../domain/schemas.js";
import { ExplorerClient } from "../api.js";
import type { useAuth } from "../auth.js";
import { ModeSelector } from "./ModeSelector.js";
import { PaletteSelector } from "./PaletteSelector.js";

export function Header({
  index,
  selectedPath,
  onSelect,
  authentication
}: {
  readonly index: RepoIndex;
  readonly selectedPath: string;
  readonly onSelect: (path: string) => void;
  readonly authentication: ReturnType<typeof useAuth>;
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
    <Stack
      component="header"
      className="ExplorerHeader"
      direction={{ xs: "column", md: "row" }}
      spacing={2}
      alignItems={{ xs: "stretch", md: "center" }}
      justifyContent="space-between"
      sx={{
        borderBottom: 1,
        borderColor: "divider",
        bgcolor: "background.paper",
        px: 3,
        py: 1.5
      }}
    >
      <Stack direction="row" spacing={1.5} alignItems="center" minWidth={0}>
        <Box
          sx={{
            display: "grid",
            placeItems: "center",
            width: 36,
            height: 36,
            borderRadius: 1,
            bgcolor: "#24292f",
            color: "#ffffff",
            fontWeight: 900
          }}
        >
          OKF
        </Box>
        <Box minWidth={0}>
          <Typography fontWeight={850} lineHeight={1.2}>
            {index.title}
          </Typography>
          <Typography variant="caption" color="text.secondary" noWrap>
            {selectedPath || "Repository root"}
          </Typography>
        </Box>
      </Stack>

      <Stack
        direction="row"
        spacing={1.25}
        alignItems="center"
        useFlexGap
        flexWrap="wrap"
        justifyContent={{ md: "flex-end" }}
      >
        <ModeSelector />
        <PaletteSelector />
        <Chip
          label={`${index.concepts.length} docs`}
          size="small"
          variant="outlined"
        />
        <Link
          href="https://github.com/GoogleCloudPlatform/knowledge-catalog/blob/main/okf/SPEC.md"
          target="_blank"
          rel="noreferrer"
          underline="hover"
          variant="body2"
          color="text.secondary"
          sx={{ whiteSpace: "nowrap" }}
        >
          OKF spec
        </Link>
        {authentication.enabled && authentication.user ? (
          <>
            <Chip
              label={`${authentication.user.displayName} · ${authentication.user.scope}`}
              size="small"
            />
            <Button size="small" onClick={() => void authentication.logout()}>
              Sign out
            </Button>
          </>
        ) : null}
        <Box sx={{ position: "relative", width: { xs: "100%", sm: 360 } }}>
          <TextField
            fullWidth
            placeholder="Search docs"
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
            <Paper
              variant="outlined"
              sx={{
                position: "absolute",
                zIndex: 10,
                top: "calc(100% + 6px)",
                right: 0,
                left: 0,
                maxHeight: 360,
                overflow: "auto"
              }}
            >
              <List dense disablePadding>
                {results.map((result) => (
                  <ListItemButton
                    key={result.path}
                    onClick={() => {
                      setQuery("");
                      setResults([]);
                      onSelect(result.path);
                    }}
                  >
                    <ListItemText
                      primary={result.title}
                      secondary={result.path}
                    />
                  </ListItemButton>
                ))}
              </List>
            </Paper>
          ) : null}
        </Box>
      </Stack>
    </Stack>
  );
}
