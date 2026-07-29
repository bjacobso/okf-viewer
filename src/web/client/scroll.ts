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

export interface VerticalSpan {
  readonly top: number;
  readonly bottom: number;
}

/**
 * How far a scroll box must move vertically for `item` to sit fully inside
 * `view` (both in the same coordinate space, e.g. client rects), leaving
 * `margin` of breathing room. Returns 0 when the item is already visible, a
 * negative delta to scroll up, positive to scroll down. An item taller than
 * the view aligns to the top rather than the bottom.
 */
export function revealDelta(view: VerticalSpan, item: VerticalSpan, margin = 0): number {
  const above = item.top - margin - view.top;
  const below = item.bottom + margin - view.bottom;
  if (above < 0) {
    return above;
  }
  if (below > 0) {
    return Math.min(below, above);
  }
  return 0;
}
