import CssBaseline from "@mui/material/CssBaseline";
import { ThemeProvider } from "@mui/material/styles";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

import { useSystemColorScheme } from "../hooks.js";
import { DEFAULT_PALETTE, PALETTES, createExplorerTheme } from "../theme.js";
import type { Mode, ModePreference, PaletteId } from "../theme.js";

const MODE_STORAGE_KEY = "okf-viewer:mode";
const PALETTE_STORAGE_KEY = "okf-viewer:palette";
// Superseded key from the whole-theme-selector era, migrated on first read.
const LEGACY_THEME_KEY = "okf-viewer:theme";
// Superseded key from the light/dark/system era, migrated on first read.
const LEGACY_COLOR_MODE_KEY = "okf-viewer:color-mode";

interface ThemePreferenceContextValue {
  /** The stored mode preference, including "system". */
  readonly mode: ModePreference;
  /** The stored palette family. */
  readonly paletteId: PaletteId;
  /** The concrete palette mode currently applied. */
  readonly resolvedMode: Mode;
  readonly setMode: (mode: ModePreference) => void;
  readonly setPalette: (paletteId: PaletteId) => void;
}

const ThemePreferenceContext = createContext<ThemePreferenceContextValue | null>(null);

/** Read/change the theme preference. Must be used within AppThemeProvider. */
export function useThemePreference(): ThemePreferenceContextValue {
  const value = useContext(ThemePreferenceContext);
  if (!value) {
    throw new Error("useThemePreference must be used within AppThemeProvider");
  }
  return value;
}

function isMode(value: string): value is Mode {
  return value === "light" || value === "dark";
}

function isModePreference(value: string): value is ModePreference {
  return value === "system" || isMode(value);
}

function isPaletteId(value: string): value is PaletteId {
  return PALETTES.some((family) => family.id === value);
}

// The R1 whole-theme ids, mapped to their (mode, palette) decomposition.
const LEGACY_THEME_MAP: Record<string, { mode: ModePreference; paletteId: PaletteId }> = {
  system: { mode: "system", paletteId: "github" },
  "github-light": { mode: "light", paletteId: "github" },
  "github-dark": { mode: "dark", paletteId: "github" },
  "solarized-light": { mode: "light", paletteId: "solarized" },
  "solarized-dark": { mode: "dark", paletteId: "solarized" },
  dracula: { mode: "dark", paletteId: "dracula" }
};

function readStoredPreference(): { mode: ModePreference; paletteId: PaletteId } {
  try {
    const storedMode = window.localStorage.getItem(MODE_STORAGE_KEY);
    const storedPalette = window.localStorage.getItem(PALETTE_STORAGE_KEY);
    // Honor the new keys once either is present.
    if (storedMode !== null || storedPalette !== null) {
      return {
        mode: storedMode !== null && isModePreference(storedMode) ? storedMode : "system",
        paletteId:
          storedPalette !== null && isPaletteId(storedPalette) ? storedPalette : DEFAULT_PALETTE
      };
    }
    // Migrate the whole-theme key when the new ones are absent.
    const legacyTheme = window.localStorage.getItem(LEGACY_THEME_KEY);
    if (legacyTheme !== null) {
      const mapped = LEGACY_THEME_MAP[legacyTheme];
      if (mapped) {
        return mapped;
      }
    }
    // Fall back to the older light/dark/system key.
    const legacyColorMode = window.localStorage.getItem(LEGACY_COLOR_MODE_KEY);
    if (legacyColorMode !== null && isModePreference(legacyColorMode)) {
      return { mode: legacyColorMode, paletteId: DEFAULT_PALETTE };
    }
  } catch {
    // Ignore storage access errors (private mode, disabled storage).
  }
  return { mode: "system", paletteId: DEFAULT_PALETTE };
}

export function AppThemeProvider({ children }: { readonly children: ReactNode }) {
  const [initial] = useState(readStoredPreference);
  const [mode, setModeState] = useState<ModePreference>(initial.mode);
  const [paletteId, setPaletteState] = useState<PaletteId>(initial.paletteId);
  const systemMode = useSystemColorScheme();

  const resolvedMode: Mode = mode === "system" ? systemMode : mode;

  const setMode = useCallback((next: ModePreference) => {
    setModeState(next);
    try {
      window.localStorage.setItem(MODE_STORAGE_KEY, next);
    } catch {
      // Ignore storage access errors.
    }
  }, []);

  const setPalette = useCallback((next: PaletteId) => {
    setPaletteState(next);
    try {
      window.localStorage.setItem(PALETTE_STORAGE_KEY, next);
    } catch {
      // Ignore storage access errors.
    }
  }, []);

  const theme = useMemo(
    () => createExplorerTheme(paletteId, resolvedMode),
    [paletteId, resolvedMode]
  );

  // Keep native form controls and scrollbars in step with the active palette.
  useEffect(() => {
    document.documentElement.style.colorScheme = resolvedMode;
  }, [resolvedMode]);

  const contextValue = useMemo<ThemePreferenceContextValue>(
    () => ({ mode, paletteId, resolvedMode, setMode, setPalette }),
    [mode, paletteId, resolvedMode, setMode, setPalette]
  );

  return (
    <ThemePreferenceContext.Provider value={contextValue}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </ThemePreferenceContext.Provider>
  );
}
