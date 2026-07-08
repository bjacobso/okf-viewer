import AddIcon from "@mui/icons-material/Add";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useState } from "react";

import type { BundleSummary, CreateConceptInput } from "../../../domain/schemas.js";

export function AuthoringForm({
  bundles,
  selectedBundle,
  onCreate
}: {
  readonly bundles: ReadonlyArray<BundleSummary>;
  readonly selectedBundle: string;
  readonly onCreate: (input: CreateConceptInput) => Promise<void>;
}) {
  const [bundle, setBundle] = useState(selectedBundle);
  const [type, setType] = useState("Note");
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [deck, setDeck] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <Box
      component="form"
      onSubmit={async (event) => {
        event.preventDefault();
        setError(null);
        try {
          await onCreate({
            bundle,
            type,
            title,
            slug,
            ...(description.trim() ? { description } : {}),
            deck
          });
          setTitle("");
          setSlug("");
          setDescription("");
          setDeck(false);
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : "Unable to create concept");
        }
      }}
      sx={{ borderBlock: 1, borderColor: "divider", py: 1.5 }}
    >
      <Stack spacing={1}>
        <Stack direction="row" spacing={1}>
          <Select value={bundle} onChange={(event) => setBundle(event.target.value)} fullWidth>
            {bundles.map((entry) => (
              <MenuItem key={entry.name} value={entry.name}>
                {entry.name}
              </MenuItem>
            ))}
          </Select>
          <TextField value={type} onChange={(event) => setType(event.target.value)} sx={{ width: 92 }} />
        </Stack>
        <FormControlLabel
          control={<Checkbox size="small" checked={deck} onChange={(event) => setDeck(event.target.checked)} />}
          label="Deck"
        />
        <TextField
          label="Title"
          value={title}
          onChange={(event) => {
            setTitle(event.target.value);
            if (!slug) {
              setSlug(slugify(event.target.value));
            }
          }}
        />
        <TextField label="Slug" value={slug} onChange={(event) => setSlug(slugify(event.target.value))} />
        <TextField label="Description" value={description} onChange={(event) => setDescription(event.target.value)} />
        <Button type="submit" variant="contained" startIcon={<AddIcon />}>
          Create
        </Button>
        {error ? (
          <Typography color="error" variant="caption">
            {error}
          </Typography>
        ) : null}
      </Stack>
    </Box>
  );
}

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

