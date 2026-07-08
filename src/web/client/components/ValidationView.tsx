import Alert from "@mui/material/Alert";
import ButtonBase from "@mui/material/ButtonBase";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

import type { ValidationFinding } from "../../../domain/schemas.js";

export function ValidationView({
  findings,
  onSelect
}: {
  readonly findings: ReadonlyArray<ValidationFinding>;
  readonly onSelect: (path: string) => void;
}) {
  const errors = findings.filter((finding) => finding.severity === "error").length;
  const warnings = findings.filter((finding) => finding.severity === "warning").length;
  return (
    <Stack spacing={2} sx={{ p: 3 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="baseline">
        <Typography variant="h2">Validation</Typography>
        <Typography color="text.secondary">
          {errors} errors · {warnings} warnings
        </Typography>
      </Stack>
      <ValidationList findings={findings} onSelect={onSelect} />
    </Stack>
  );
}

export function ValidationList({
  findings,
  onSelect
}: {
  readonly findings: ReadonlyArray<ValidationFinding>;
  readonly onSelect: (path: string) => void;
}) {
  if (findings.length === 0) {
    return <Alert severity="success">No validation findings.</Alert>;
  }

  return (
    <Stack spacing={1}>
      {findings.map((finding, index) => (
        <Paper
          key={`${finding.path}-${finding.code}-${index}`}
          component={ButtonBase}
          onClick={() => onSelect(finding.path)}
          variant="outlined"
          sx={{
            display: "block",
            width: "100%",
            p: 1.5,
            textAlign: "left",
            borderColor: finding.severity === "error" ? "error.light" : "warning.light",
            bgcolor: finding.severity === "error" ? "error.light" : "warning.light"
          }}
        >
          <Typography variant="caption" color={finding.severity === "error" ? "error.main" : "warning.main"} fontWeight={900}>
            {finding.code}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {finding.path}
          </Typography>
          <Typography>{finding.message}</Typography>
          {finding.detail ? (
            <Typography variant="caption" color="text.secondary">
              {finding.detail}
            </Typography>
          ) : null}
        </Paper>
      ))}
    </Stack>
  );
}

