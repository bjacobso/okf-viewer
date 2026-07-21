export type ExplorerView = "document" | "slides";

export interface HashState {
  readonly path: string | null;
  readonly view: ExplorerView;
  readonly slide: number;
}

export function readHashState(): HashState {
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const view = params.get("view");
  const slide = Number(params.get("slide") ?? "0");
  return {
    path: params.get("path"),
    view: isExplorerView(view) ? view : "document",
    slide: Number.isFinite(slide) ? Math.max(0, slide) : 0
  };
}

export function writeHashState(next: {
  readonly path: string | null;
  readonly view: ExplorerView;
  readonly slide: number;
}): void {
  if (!next.path) {
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
    return;
  }
  const params = new URLSearchParams();
  params.set("path", next.path);
  if (next.view !== "document") {
    params.set("view", next.view);
  }
  if (next.view === "slides") {
    params.set("slide", String(next.slide));
  }
  window.history.replaceState(null, "", `#${params.toString()}`);
}

function isExplorerView(value: string | null): value is ExplorerView {
  return value === "document" || value === "slides";
}

// External store for the URL hash, consumed via useSyncExternalStore. This is the
// one sanctioned place the hashchange subscription lives; components stay declarative.
export function subscribeHash(onChange: () => void): () => void {
  window.addEventListener("hashchange", onChange);
  return () => {
    window.removeEventListener("hashchange", onChange);
  };
}

export function hashSnapshot(): string {
  return window.location.hash;
}
