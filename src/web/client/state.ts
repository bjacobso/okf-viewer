export type ExplorerView = "document" | "slides";

export interface RouteState {
  /** Repository-relative concept/directory path (no leading slash). */
  readonly path: string;
  readonly view: ExplorerView;
  readonly slide: number;
  readonly theater: boolean;
}

/**
 * Derive the explorer's route from the browser location. The document path is
 * carried in the URL pathname (so the `#` fragment stays free for in-page
 * anchors); view, slide, and theater state ride in the query string.
 */
export function parseRoute(pathname: string, search: string): RouteState {
  const path = pathname
    .split("/")
    .filter(Boolean)
    .map(decodePathSegment)
    .join("/");
  const params = new URLSearchParams(search);
  const view: ExplorerView = params.get("view") === "slides" ? "slides" : "document";
  const parsedSlide = Number(params.get("slide") ?? "0");
  const slide = Number.isSafeInteger(parsedSlide) ? Math.max(0, parsedSlide) : 0;

  return {
    path,
    view,
    slide,
    theater: view === "slides" && params.get("theater") === "1"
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
    params.set("slide", String(Math.max(0, Math.trunc(state.slide))));
    if (state.theater) {
      params.set("theater", "1");
    }
  }
  const query = params.toString();
  return `/${encoded}${query ? `?${query}` : ""}`;
}

/** Build a document URL, optionally retaining an in-document heading anchor. */
export function documentHref(path: string, anchor?: string): string {
  const route = routeToPath({
    path,
    view: "document",
    slide: 0,
    theater: false
  });
  return anchor === undefined ? route : `${route}#${anchor.replace(/^#/, "")}`;
}

function decodePathSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}
