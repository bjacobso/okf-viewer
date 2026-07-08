import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

import type { Relationship } from "../../../domain/schemas.js";

export function RelationshipsView({
  relationships,
  onSelect
}: {
  readonly relationships: ReadonlyArray<Relationship>;
  readonly onSelect: (path: string) => void;
}) {
  const grouped = relationships.reduce<Record<string, Array<Relationship>>>((groups, relationship) => {
    const entries = groups[relationship.sourcePath] ?? [];
    entries.push(relationship);
    groups[relationship.sourcePath] = entries;
    return groups;
  }, {});
  return (
    <Stack spacing={2} sx={{ p: 3 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="baseline">
        <Typography variant="h2">Relationships</Typography>
        <Typography color="text.secondary">{relationships.length} local document links</Typography>
      </Stack>
      <Stack direction="row" useFlexGap flexWrap="wrap" spacing={2}>
        {Object.entries(grouped).map(([sourcePath, entries]) => {
          const group = entries ?? [];
          const first = group[0];
          if (!first) {
            return null;
          }
          return (
            <Paper key={sourcePath} variant="outlined" sx={{ p: 2, width: 360 }}>
              <Stack spacing={1}>
                <Button onClick={() => onSelect(sourcePath)}>{first.sourceTitle}</Button>
                {group.map((relationship) => (
                  <Stack
                    key={`${relationship.sourcePath}-${relationship.targetPath}-${relationship.label}`}
                    direction="row"
                    spacing={1}
                    alignItems="center"
                    justifyContent="space-between"
                    sx={{ borderTop: 1, borderColor: "divider", pt: 1 }}
                  >
                    <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
                      {relationship.label}
                    </Typography>
                    <Button onClick={() => onSelect(relationship.targetPath)}>{relationship.targetTitle}</Button>
                  </Stack>
                ))}
              </Stack>
            </Paper>
          );
        })}
      </Stack>
    </Stack>
  );
}
