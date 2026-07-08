import CssBaseline from "@mui/material/CssBaseline";
import { ThemeProvider } from "@mui/material/styles";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "katex/dist/katex.min.css";

import { App } from "./App.js";
import { explorerTheme } from "./theme.js";
import "./styles/print.css";

const root = document.getElementById("root");
if (!root) {
  throw new Error("Missing #root element");
}

createRoot(root).render(
  <StrictMode>
    <ThemeProvider theme={explorerTheme}>
      <CssBaseline />
      <App />
    </ThemeProvider>
  </StrictMode>
);
