import { createTheme } from "@mui/material/styles";
import type { Theme } from "@mui/material/styles";

/** The concrete palette mode a theme resolves to. */
export type Mode = "light" | "dark";

/** User-facing mode preference. "system" follows the OS. */
export type ModePreference = "system" | Mode;

/** Identifier of a palette family in the registry. */
export type PaletteId = "github" | "solarized" | "dracula";

/**
 * The palette portion of a theme — the object shape passed to createTheme's
 * `palette`, minus `mode` (which comes from the resolved mode).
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

/** A palette family defining both a light and a dark variant. */
export interface PaletteFamily {
  readonly id: PaletteId;
  readonly label: string;
  readonly light: ThemePalette;
  readonly dark: ThemePalette;
}

// The registry, in menu order. GitHub Primer palettes lead so the viewer reads
// like a rendered GitHub page; the rest are self-contained alternatives. Each
// family carries both a light and a dark variant so mode × palette composes.
export const PALETTES: ReadonlyArray<PaletteFamily> = [
  {
    id: "github",
    label: "GitHub",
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
  },
  {
    id: "solarized",
    label: "Solarized",
    light: {
      background: { default: "#fdf6e3", paper: "#fdf6e3" },
      primary: { main: "#268bd2" },
      text: { primary: "#586e75", secondary: "#657b83" },
      divider: "#eee8d5",
      warning: { main: "#b58900", light: "#faf3d6" },
      error: { main: "#dc322f", light: "#fbe3e0" },
      success: { main: "#859900" }
    },
    dark: {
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
    light: {
      background: { default: "#fffbeb", paper: "#fffbeb" },
      primary: { main: "#644ac9" },
      text: { primary: "#1f1f1f", secondary: "#635d46" },
      divider: "#e8e4d0",
      warning: { main: "#a34d14", light: "#f6ecd0" },
      error: { main: "#cb3a2a", light: "#f6ddd8" },
      success: { main: "#14710a" }
    },
    dark: {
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

/** The palette family "system" resolves to by default. */
export const DEFAULT_PALETTE: PaletteId = "github";

/** Look up a palette family by id, falling back to github if unknown. */
export function paletteById(id: PaletteId): PaletteFamily {
  const found = PALETTES.find((family) => family.id === id);
  if (found) {
    return found;
  }
  const fallback = PALETTES.find((family) => family.id === DEFAULT_PALETTE);
  if (!fallback) {
    throw new Error("palette registry is missing the default palette");
  }
  return fallback;
}

export function createExplorerTheme(paletteId: PaletteId, mode: Mode): Theme {
  return createTheme({
    palette: {
      mode,
      ...paletteById(paletteId)[mode]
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
