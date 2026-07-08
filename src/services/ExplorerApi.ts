import { Context, Effect, Layer } from "effect";

import {
  type BundleSummary,
  type ConceptDetail,
  type Relationship,
  type RepoIndex,
  type RepoPath,
  type SearchQuery,
  type SearchResults,
  type ValidationFinding
} from "../domain/schemas.js";
import { ExplorerError } from "./errors.js";
import { KnowledgeGraph } from "./KnowledgeGraph.js";
import { RepositoryIndex } from "./RepositoryIndex.js";
import { SearchIndex } from "./SearchIndex.js";

export interface ExplorerApiService {
  readonly index: Effect.Effect<RepoIndex, ExplorerError>;
  readonly bundles: Effect.Effect<ReadonlyArray<BundleSummary>, ExplorerError>;
  readonly validation: Effect.Effect<ReadonlyArray<ValidationFinding>, ExplorerError>;
  readonly relationships: Effect.Effect<ReadonlyArray<Relationship>, ExplorerError>;
  readonly concept: (path: RepoPath) => Effect.Effect<ConceptDetail, ExplorerError>;
  readonly search: (query: SearchQuery) => Effect.Effect<SearchResults, ExplorerError>;
}

export class ExplorerApi extends Context.Tag("ExplorerApi")<ExplorerApi, ExplorerApiService>() {}

export const ExplorerApiLive = Layer.effect(
  ExplorerApi,
  Effect.gen(function* () {
    const repositoryIndex = yield* RepositoryIndex;
    const graph = yield* KnowledgeGraph;
    const searchIndex = yield* SearchIndex;

    const index = repositoryIndex.load.pipe(
      Effect.mapError((cause) => new ExplorerError({ message: cause.message, cause }))
    );

    return {
      index,
      bundles: index.pipe(Effect.map((repoIndex) => repoIndex.bundles)),
      validation: index.pipe(Effect.map((repoIndex) => repoIndex.validation)),
      relationships: graph.relationships,
      concept: (repoPath) =>
        Effect.gen(function* () {
          const repoIndex = yield* index;
          const concept = repoIndex.concepts.find((entry) => entry.path === repoPath);
          if (!concept) {
            return yield* Effect.fail(
              new ExplorerError({ message: `No concept found at ${repoPath}` })
            );
          }

          const backlinks = yield* graph.backlinks(repoPath);
          return {
            concept,
            backlinks: [...backlinks],
            validation: repoIndex.validation.filter((finding) => finding.path === repoPath)
          };
        }),
      search: searchIndex.search
    };
  })
);
