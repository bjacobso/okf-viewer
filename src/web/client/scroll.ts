import { createContext, useContext } from "react";
import type { RefObject } from "react";

/**
 * Shared handle for the app's scrolling content region. Shell owns the scroll
 * container (an `onScroll` prop on the rendered element) and exposes it here so
 * deeply-nested consumers (e.g. the table of contents) can observe scrolling and
 * drive the container without wiring their own DOM listeners. Fan-out happens
 * through a plain listener set, so notifying does not re-render the subtree.
 */
export interface ScrollContainer {
  readonly element: RefObject<HTMLDivElement | null>;
  subscribe(listener: () => void): () => void;
}

const ScrollContainerContext = createContext<ScrollContainer | null>(null);

export const ScrollContainerProvider = ScrollContainerContext.Provider;

export function useScrollContainer(): ScrollContainer | null {
  return useContext(ScrollContainerContext);
}
