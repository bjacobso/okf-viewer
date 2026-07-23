export type ExplorerView = "document" | "slides";

export interface RouteState {
  /** Repository-relative concept/directory path (no leading slash). */
  readonly path: string;
  readonly view: ExplorerView;
  readonly slide: number;
}

/**
 * Derive the explorer's route from the browser location. The document path is
 * carried in the URL pathname (so the `#` fragment stays free for in-page
 * anchors); view/slide ride in the query string.
 */
export function parseRoute(pathname: string, search: string): RouteState {
  const path = pathname
    .split("/")
    .filter(Boolean)
    .map(decodeURIComponent)
    .join("/");
  const params = new URLSearchParams(search);
  const slide = Number(params.get("slide") ?? "0");
  return {
    path,
    view: params.get("view") === "slides" ? "slides" : "document",
    slide: Number.isFinite(slide) ? Math.max(0, slide) : 0
  };
}

/** Build the `pathname?query` string for a route, for use with `navigate`. */
export function routeToPath(state: RouteState): string {
  const encoded = state.path
    .split("/")
    .filter(Boolean)
    .map(encodeURIComponent)
    .join("/");
  const params = new URLSearchParams();
  if (state.view === "slides") {
    params.set("view", "slides");
    params.set("slide", String(state.slide));
  }
  const query = params.toString();
  return `/${encoded}${query ? `?${query}` : ""}`;
}
