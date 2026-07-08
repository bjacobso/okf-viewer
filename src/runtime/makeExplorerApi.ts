import { Effect } from "effect";

import { type ExplorerApiService } from "../services/ExplorerApi.js";
import { makeKnowledgeGraph } from "../services/KnowledgeGraph.js";
import { makeRepositoryIndex } from "../services/RepositoryIndex.js";
import { makeSearchIndex } from "../services/SearchIndex.js";
import { ExplorerError } from "../services/errors.js";

export const makeExplorerApi = (root: string): Effect.Effect<ExplorerApiService, ExplorerError> =>
  Effect.gen(function* () {
    const repositoryIndex = makeRepositoryIndex(root);
    const repoIndex = yield* repositoryIndex.load.pipe(
      Effect.mapError((cause) => new ExplorerError({ message: cause.message, cause }))
    );
    const graph = makeKnowledgeGraph(repoIndex);
    const searchIndex = makeSearchIndex(repoIndex);

    return {
      index: Effect.succeed(repoIndex),
      bundles: Effect.succeed(repoIndex.bundles),
      validation: Effect.succeed(repoIndex.validation),
      relationships: graph.relationships,
      concept: (repoPath) =>
        Effect.gen(function* () {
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
  });

