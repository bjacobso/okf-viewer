import { useEffect, useSyncExternalStore } from "react";

// Captured before the app renders, so an empty title falls back to the document
// title shipped in index.html rather than a hard-coded duplicate of it.
const baseDocumentTitle = document.title;

/** Keeps the browser tab title in sync with `title`. */
export function useDocumentTitle(title: string): void {
  useEffect(() => {
    document.title = title || baseDocumentTitle;
  }, [title]);
}

// External store for the window size, consumed via useSyncExternalStore. This is the
// sanctioned place the resize subscription lives; components read a reactive value
// instead of wiring their own resize listeners.
function subscribeResize(onChange: () => void): () => void {
  window.addEventListener("resize", onChange);
  return () => {
    window.removeEventListener("resize", onChange);
  };
}

function sizeSnapshot(): string {
  return `${window.innerWidth}x${window.innerHeight}`;
}

/**
 * Returns a value that changes whenever the window is resized. Depend on it to
 * recompute layout-sensitive derived state.
 */
export function useWindowSize(): string {
  return useSyncExternalStore(subscribeResize, sizeSnapshot, () => "0x0");
}

const darkSchemeQuery = "(prefers-color-scheme: dark)";

// External store for the OS color-scheme preference, consumed via
// useSyncExternalStore — the sanctioned home for the media-query subscription.
function subscribeColorScheme(onChange: () => void): () => void {
  const media = window.matchMedia(darkSchemeQuery);
  media.addEventListener("change", onChange);
  return () => {
    media.removeEventListener("change", onChange);
  };
}

function colorSchemeSnapshot(): "light" | "dark" {
  return window.matchMedia(darkSchemeQuery).matches ? "dark" : "light";
}

/** Returns the OS `prefers-color-scheme`, updating reactively when it changes. */
export function useSystemColorScheme(): "light" | "dark" {
  return useSyncExternalStore(subscribeColorScheme, colorSchemeSnapshot, () => "light");
}
