import CssBaseline from "@mui/material/CssBaseline";
import { ThemeProvider } from "@mui/material/styles";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

import { useSystemColorScheme } from "../hooks.js";
import { createExplorerTheme } from "../theme.js";
import type { ColorMode, ResolvedMode } from "../theme.js";

const STORAGE_KEY = "okf-viewer:color-mode";

interface ColorModeContextValue {
  /** The stored preference, including "system". */
  readonly mode: ColorMode;
  /** The concrete palette currently applied. */
  readonly resolvedMode: ResolvedMode;
  readonly setMode: (mode: ColorMode) => void;
}

const ColorModeContext = createContext<ColorModeContextValue | null>(null);

/** Read/change the color-mode preference. Must be used within AppThemeProvider. */
export function useColorMode(): ColorModeContextValue {
  const value = useContext(ColorModeContext);
  if (!value) {
    throw new Error("useColorMode must be used within AppThemeProvider");
  }
  return value;
}

function readStoredMode(): ColorMode {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "light" || stored === "dark" || stored === "system") {
      return stored;
    }
  } catch {
    // Ignore storage access errors (private mode, disabled storage).
  }
  return "system";
}

export function AppThemeProvider({ children }: { readonly children: ReactNode }) {
  const [mode, setModeState] = useState<ColorMode>(readStoredMode);
  const systemMode = useSystemColorScheme();
  const resolvedMode: ResolvedMode = mode === "system" ? systemMode : mode;

  const setMode = useCallback((next: ColorMode) => {
    setModeState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage access errors.
    }
  }, []);

  const theme = useMemo(() => createExplorerTheme(resolvedMode), [resolvedMode]);

  // Keep native form controls and scrollbars in step with the active palette.
  useEffect(() => {
    document.documentElement.style.colorScheme = resolvedMode;
  }, [resolvedMode]);

  const contextValue = useMemo<ColorModeContextValue>(
    () => ({ mode, resolvedMode, setMode }),
    [mode, resolvedMode, setMode]
  );

  return (
    <ColorModeContext.Provider value={contextValue}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </ColorModeContext.Provider>
  );
}
