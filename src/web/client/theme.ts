import { createTheme } from "@mui/material/styles";
import type { Theme } from "@mui/material/styles";

/** The concrete palette a theme resolves to. */
export type ResolvedMode = "light" | "dark";

/** Identifier of a named theme in the registry. */
export type ThemeId =
  | "github-light"
  | "github-dark"
  | "solarized-light"
  | "solarized-dark"
  | "dracula";

/** User-facing preference. "system" follows the OS between the GitHub defaults. */
export type ThemePreference = "system" | ThemeId;

/**
 * The palette portion of a theme — the object shape passed to createTheme's
 * `palette`, minus `mode` (which comes from the theme's intrinsic mode).
 */
export interface ThemePalette {
  readonly background: { readonly default: string; readonly paper: string };
  readonly primary: { readonly main: string };
  readonly text: { readonly primary: string; readonly secondary: string };
  readonly divider: string;
  readonly warning: { readonly main: string; readonly light: string };
  readonly error: { readonly main: string; readonly light: string };
  readonly success: { readonly main: string };
}

/** A self-contained named palette with an intrinsic light/dark mode. */
export interface ThemeDefinition {
  readonly id: ThemeId;
  readonly label: string;
  readonly mode: ResolvedMode;
  readonly palette: ThemePalette;
}

// The registry, in menu order. GitHub Primer palettes lead so the viewer reads
// like a rendered GitHub page; the rest are self-contained alternatives.
export const THEMES: ReadonlyArray<ThemeDefinition> = [
  {
    id: "github-light",
    label: "GitHub Light",
    mode: "light",
    palette: {
      background: { default: "#ffffff", paper: "#ffffff" },
      primary: { main: "#0969da" },
      text: { primary: "#1f2328", secondary: "#59636e" },
      divider: "#d1d9e0",
      warning: { main: "#9a6700", light: "#fff8c5" },
      error: { main: "#cf222e", light: "#ffebe9" },
      success: { main: "#1a7f37" }
    }
  },
  {
    id: "github-dark",
    label: "GitHub Dark",
    mode: "dark",
    palette: {
      background: { default: "#0d1117", paper: "#0d1117" },
      primary: { main: "#2f81f7" },
      text: { primary: "#e6edf3", secondary: "#7d8590" },
      divider: "#30363d",
      warning: { main: "#d29922", light: "#272115" },
      error: { main: "#f85149", light: "#341a1c" },
      success: { main: "#3fb950" }
    }
  },
  {
    id: "solarized-light",
    label: "Solarized Light",
    mode: "light",
    palette: {
      background: { default: "#fdf6e3", paper: "#fdf6e3" },
      primary: { main: "#268bd2" },
      text: { primary: "#586e75", secondary: "#657b83" },
      divider: "#eee8d5",
      warning: { main: "#b58900", light: "#faf3d6" },
      error: { main: "#dc322f", light: "#fbe3e0" },
      success: { main: "#859900" }
    }
  },
  {
    id: "solarized-dark",
    label: "Solarized Dark",
    mode: "dark",
    palette: {
      background: { default: "#002b36", paper: "#073642" },
      primary: { main: "#268bd2" },
      text: { primary: "#93a1a1", secondary: "#839496" },
      divider: "#0e4b59",
      warning: { main: "#b58900", light: "#17323a" },
      error: { main: "#dc322f", light: "#33262a" },
      success: { main: "#859900" }
    }
  },
  {
    id: "dracula",
    label: "Dracula",
    mode: "dark",
    palette: {
      background: { default: "#282a36", paper: "#282a36" },
      primary: { main: "#bd93f9" },
      text: { primary: "#f8f8f2", secondary: "#6272a4" },
      divider: "#44475a",
      warning: { main: "#ffb86c", light: "#3a3324" },
      error: { main: "#ff5555", light: "#3a2530" },
      success: { main: "#50fa7b" }
    }
  }
];

/** The theme "Sync with system" resolves to when the OS is in light mode. */
export const DEFAULT_LIGHT_THEME: ThemeId = "github-light";
/** The theme "Sync with system" resolves to when the OS is in dark mode. */
export const DEFAULT_DARK_THEME: ThemeId = "github-dark";

/** Look up a theme definition by id, falling back to github-light if unknown. */
export function themeById(id: ThemeId): ThemeDefinition {
  const found = THEMES.find((theme) => theme.id === id);
  if (found) {
    return found;
  }
  const fallback = THEMES.find((theme) => theme.id === DEFAULT_LIGHT_THEME);
  if (!fallback) {
    throw new Error("theme registry is missing the default light theme");
  }
  return fallback;
}

export function createExplorerTheme(id: ThemeId): Theme {
  const def = themeById(id);
  return createTheme({
    palette: {
      mode: def.mode,
      ...def.palette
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
