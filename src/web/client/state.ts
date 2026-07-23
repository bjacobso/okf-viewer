export type ExplorerView = "document" | "slides";

export interface HashState {
  readonly path: string | null;
  readonly view: ExplorerView;
  readonly slide: number;
  readonly theater: boolean;
}

export function readHashState(): HashState {
  return parseHashState(window.location.hash);
}

export function parseHashState(hash: string): HashState {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const view = params.get("view");
  const slide = Number(params.get("slide") ?? "0");
  return {
    path: params.get("path"),
    view: isExplorerView(view) ? view : "document",
    slide: Number.isSafeInteger(slide) ? Math.max(0, slide) : 0,
    theater: params.get("theater") === "1"
  };
}

export function writeHashState(next: {
  readonly path: string | null;
  readonly view: ExplorerView;
  readonly slide: number;
  readonly theater: boolean;
}, update: "push" | "replace" = "replace"): void {
  const hash = formatHashState(next);
  const url = `${window.location.pathname}${window.location.search}${hash}`;
  const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;

  if (url === currentUrl) {
    return;
  }

  window.history[`${update}State`](window.history.state, "", url);
}

export function formatHashState(next: {
  readonly path: string | null;
  readonly view: ExplorerView;
  readonly slide: number;
  readonly theater: boolean;
}): string {
  if (!next.path) {
    return "";
  }

  const params = new URLSearchParams();
  params.set("path", next.path);
  if (next.view !== "document") {
    params.set("view", next.view);
  }
  if (next.view === "slides") {
    params.set("slide", String(next.slide));
    if (next.theater) {
      params.set("theater", "1");
    }
  }
  return `#${params.toString()}`;
}

function isExplorerView(value: string | null): value is ExplorerView {
  return value === "document" || value === "slides";
}
