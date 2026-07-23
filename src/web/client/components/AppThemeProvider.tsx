import CssBaseline from "@mui/material/CssBaseline";
import { ThemeProvider } from "@mui/material/styles";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

import { useSystemColorScheme } from "../hooks.js";
import {
  DEFAULT_DARK_THEME,
  DEFAULT_LIGHT_THEME,
  THEMES,
  createExplorerTheme,
  themeById
} from "../theme.js";
import type { ResolvedMode, ThemeId, ThemePreference } from "../theme.js";

const STORAGE_KEY = "okf-viewer:theme";
// Superseded key from the light/dark/system era, migrated on first read.
const LEGACY_STORAGE_KEY = "okf-viewer:color-mode";

interface ThemePreferenceContextValue {
  /** The stored preference, including "system". */
  readonly preference: ThemePreference;
  /** The concrete theme currently applied. */
  readonly themeId: ThemeId;
  /** The concrete palette mode currently applied. */
  readonly resolvedMode: ResolvedMode;
  readonly setPreference: (preference: ThemePreference) => void;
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

function isThemeId(value: string): value is ThemeId {
  return THEMES.some((theme) => theme.id === value);
}

function isPreference(value: string): value is ThemePreference {
  return value === "system" || isThemeId(value);
}

function readStoredPreference(): ThemePreference {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored !== null && isPreference(stored)) {
      return stored;
    }
    // Migrate the legacy light/dark/system key when the new one is absent.
    if (stored === null) {
      const legacy = window.localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacy === "light") {
        return DEFAULT_LIGHT_THEME;
      }
      if (legacy === "dark") {
        return DEFAULT_DARK_THEME;
      }
      if (legacy === "system") {
        return "system";
      }
    }
  } catch {
    // Ignore storage access errors (private mode, disabled storage).
  }
  return "system";
}

export function AppThemeProvider({ children }: { readonly children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>(readStoredPreference);
  const systemMode = useSystemColorScheme();

  const themeId: ThemeId =
    preference === "system"
      ? systemMode === "dark"
        ? DEFAULT_DARK_THEME
        : DEFAULT_LIGHT_THEME
      : preference;
  const resolvedMode: ResolvedMode = themeById(themeId).mode;

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage access errors.
    }
  }, []);

  const theme = useMemo(() => createExplorerTheme(themeId), [themeId]);

  // Keep native form controls and scrollbars in step with the active palette.
  useEffect(() => {
    document.documentElement.style.colorScheme = resolvedMode;
  }, [resolvedMode]);

  const contextValue = useMemo<ThemePreferenceContextValue>(
    () => ({ preference, themeId, resolvedMode, setPreference }),
    [preference, themeId, resolvedMode, setPreference]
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
