import { Context, Effect, Layer } from "effect";

import {
  type Concept,
  type RepoIndex,
  type SearchQuery,
  type SearchResult,
  type SearchResults
} from "../domain/schemas.js";
import { ExplorerError } from "./errors.js";
import { RepositoryIndex } from "./RepositoryIndex.js";

export interface SearchIndexService {
  readonly search: (query: SearchQuery) => Effect.Effect<SearchResults, ExplorerError>;
}

export class SearchIndex extends Context.Tag("SearchIndex")<SearchIndex, SearchIndexService>() {}

export const SearchIndexLive = Layer.effect(
  SearchIndex,
  Effect.gen(function* () {
    const repositoryIndex = yield* RepositoryIndex;
    const index = yield* repositoryIndex.load.pipe(
      Effect.mapError((cause) => new ExplorerError({ message: cause.message, cause }))
    );
    return makeSearchIndex(index);
  })
);

export const makeSearchIndex = (index: RepoIndex): SearchIndexService => ({
  search: (query) =>
    Effect.succeed({
      query: query.q,
      results: searchConcepts(index.concepts, query)
    })
});

function searchConcepts(concepts: ReadonlyArray<Concept>, query: SearchQuery): Array<SearchResult> {
  const terms = tokenize(query.q);
  if (terms.length === 0) {
    return [];
  }

  const limit = query.limit ?? 20;

  return concepts
    .flatMap((concept) => {
      const searchable = searchableText(concept);
      const matches: Array<string> = [];
      let score = 0;

      for (const term of terms) {
        if (concept.title.toLowerCase().includes(term)) {
          score += 20;
          matches.push(`title: ${concept.title}`);
        }
        if (concept.description?.toLowerCase().includes(term)) {
          score += 10;
          matches.push(`description: ${concept.description}`);
        }
        if (concept.tags.some((tag) => tag.toLowerCase().includes(term))) {
          score += 8;
          matches.push(`tags: ${concept.tags.join(", ")}`);
        }
        for (const heading of concept.headings) {
          if (heading.text.toLowerCase().includes(term)) {
            score += 6;
            matches.push(`heading: ${heading.text}`);
          }
        }
        for (const slide of concept.deck?.slides ?? []) {
          if (slide.title.toLowerCase().includes(term)) {
            score += 12;
            matches.push(`slide: ${slide.title}`);
          }
          if (slide.notes?.toLowerCase().includes(term)) {
            score += 4;
            matches.push(`notes: ${slide.title}`);
          }
        }
        if (searchable.includes(term)) {
          score += 1;
        }
      }

      if (score === 0) {
        return [];
      }

      return [
        {
          path: concept.path,
          title: concept.title,
          ...(concept.bundle ? { bundle: concept.bundle } : {}),
          ...(concept.description ? { description: concept.description } : {}),
          score,
          matches: [...new Set(matches)].slice(0, 5)
        }
      ];
    })
    .sort((a, b) => b.score - a.score || a.path.localeCompare(b.path))
    .slice(0, limit);
}

function searchableText(concept: Concept): string {
  return [
    concept.title,
    concept.description ?? "",
    concept.tags.join(" "),
    concept.headings.map((heading) => heading.text).join(" "),
    concept.deck?.slides
      .map((slide) => [slide.title, slide.body, slide.notes ?? ""].join("\n"))
      .join("\n") ?? "",
    concept.body
  ]
    .join("\n")
    .toLowerCase();
}

function tokenize(value: string): Array<string> {
  return value
    .toLowerCase()
    .split(/[^a-z0-9]+/g)
    .map((term) => term.trim())
    .filter((term) => term.length > 1);
}
