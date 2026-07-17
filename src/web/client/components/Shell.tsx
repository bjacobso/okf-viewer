import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { ReactNode } from "react";

export function Shell({
  header,
  children
}: {
  readonly header: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <Box
      className="ExplorerShell"
      sx={{ height: "100vh", display: "flex", flexDirection: "column", bgcolor: "background.default" }}
    >
      <Box className="ExplorerWorkspace" sx={{ display: "flex", flexDirection: "column", minWidth: 0, flex: 1, minHeight: 0 }}>
        {header}
        <Box className="ExplorerContent" sx={{ minWidth: 0, flex: 1, overflow: "auto", minHeight: 0 }}>
          {children}
        </Box>
      </Box>
    </Box>
  );
}

export function LoadingShell() {
  return (
    <Stack minHeight="100vh" alignItems="center" justifyContent="center" spacing={2}>
      <CircularProgress />
      <Typography color="text.secondary">Loading OKF Viewer...</Typography>
    </Stack>
  );
}
