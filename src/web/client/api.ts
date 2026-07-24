import type {
  ConceptDetail,
  CreateConceptInput,
  CreateConceptResult,
  Relationship,
  RepoIndex,
  RepoPath,
  SearchResults
} from "../../domain/schemas.js";

async function get<T>(url: string): Promise<T> {
  const response = await fetch(url);
  const body = await response.json();
  notifyAuthenticationRequired(response);
  if (!response.ok) {
    throw new Error(body.error ?? `Request failed: ${url}`);
  }
  return body as T;
}

async function post<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  });
  const result = await response.json();
  notifyAuthenticationRequired(response);
  if (!response.ok) {
    throw new Error(result.error ?? `Request failed: ${url}`);
  }
  return result as T;
}

function notifyAuthenticationRequired(response: Response): void {
  if (response.status === 401) {
    window.dispatchEvent(new Event("okf-auth-required"));
  }
}

export const ExplorerClient = {
  index: () => get<RepoIndex>("/api/index"),
  status: () =>
    get<{
      root: string;
      lastUpdated: string;
      isRebuilding: boolean;
      watchEnabled: boolean;
    }>("/api/status"),
  concept: (path: RepoPath | string) =>
    get<ConceptDetail>(`/api/concept?path=${encodeURIComponent(path)}`),
  search: (q: string, limit = 20) =>
    get<SearchResults>(`/api/search?q=${encodeURIComponent(q)}&limit=${limit}`),
  relationships: () => get<ReadonlyArray<Relationship>>("/api/relationships"),
  createConcept: (input: CreateConceptInput) =>
    post<CreateConceptResult>("/api/concepts", input),
  convertToDeck: (path: RepoPath | string) =>
    post<CreateConceptResult>("/api/convert-to-deck", { path })
};
