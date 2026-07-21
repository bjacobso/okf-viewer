import { useSyncExternalStore } from "react";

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
