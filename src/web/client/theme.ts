import { createTheme } from "@mui/material/styles";
import type { Theme } from "@mui/material/styles";

/** User-facing color preference. "system" follows the OS `prefers-color-scheme`. */
export type ColorMode = "light" | "dark" | "system";

/** The concrete palette a `ColorMode` resolves to. */
export type ResolvedMode = "light" | "dark";

// GitHub Primer palettes, so the viewer reads like a rendered GitHub page in
// either theme.
const PALETTES = {
  light: {
    background: { default: "#ffffff", paper: "#ffffff" },
    primary: { main: "#0969da" },
    text: { primary: "#1f2328", secondary: "#59636e" },
    divider: "#d1d9e0",
    warning: { main: "#9a6700", light: "#fff8c5" },
    error: { main: "#cf222e", light: "#ffebe9" },
    success: { main: "#1a7f37" }
  },
  dark: {
    background: { default: "#0d1117", paper: "#0d1117" },
    primary: { main: "#2f81f7" },
    text: { primary: "#e6edf3", secondary: "#7d8590" },
    divider: "#30363d",
    warning: { main: "#d29922", light: "#272115" },
    error: { main: "#f85149", light: "#341a1c" },
    success: { main: "#3fb950" }
  }
} as const;

export function createExplorerTheme(mode: ResolvedMode): Theme {
  return createTheme({
    palette: {
      mode,
      ...PALETTES[mode]
    },
    shape: {
      borderRadius: 6
    },
    typography: {
      fontFamily:
        '-apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif, "Apple Color Emoji", "Segoe UI Emoji"',
      h1: { fontSize: 24, fontWeight: 600, lineHeight: 1.25 },
      h2: { fontSize: 20, fontWeight: 600, lineHeight: 1.25 },
      h3: { fontSize: 16, fontWeight: 600, lineHeight: 1.25 },
      button: { textTransform: "none", fontWeight: 600 }
    },
    components: {
      MuiButton: {
        defaultProps: {
          size: "small"
        }
      },
      MuiTextField: {
        defaultProps: {
          size: "small"
        }
      },
      MuiSelect: {
        defaultProps: {
          size: "small"
        }
      },
      MuiPaper: {
        styleOverrides: {
          root: {
            backgroundImage: "none"
          }
        }
      }
    }
  });
}
