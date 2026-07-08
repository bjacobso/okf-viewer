import { Context, Effect, Layer } from "effect";

import {
  type Backlink,
  type Concept,
  type Relationship,
  type RepoIndex,
  type RepoPath
} from "../domain/schemas.js";
import { ExplorerError } from "./errors.js";
import { RepositoryIndex } from "./RepositoryIndex.js";

export interface KnowledgeGraphService {
  readonly backlinks: (path: RepoPath) => Effect.Effect<ReadonlyArray<Backlink>, ExplorerError>;
  readonly relationships: Effect.Effect<ReadonlyArray<Relationship>, ExplorerError>;
}

export class KnowledgeGraph extends Context.Tag("KnowledgeGraph")<
  KnowledgeGraph,
  KnowledgeGraphService
>() {}

export const KnowledgeGraphLive = Layer.effect(
  KnowledgeGraph,
  Effect.gen(function* () {
    const repositoryIndex = yield* RepositoryIndex;
    const index = yield* repositoryIndex.load.pipe(
      Effect.mapError((cause) => new ExplorerError({ message: cause.message, cause }))
    );
    return makeKnowledgeGraph(index);
  })
);

export const makeKnowledgeGraph = (index: RepoIndex): KnowledgeGraphService => {
  const conceptByPath = new Map(index.concepts.map((concept) => [concept.path, concept]));
  const relationships = buildRelationships(index.concepts, conceptByPath);

  return {
    backlinks: (targetPath) =>
      Effect.succeed(
        relationships
          .filter((relationship) => relationship.targetPath === targetPath)
          .map((relationship) => ({
            sourcePath: relationship.sourcePath,
            sourceTitle: relationship.sourceTitle,
            label: relationship.label,
            href: relationship.targetPath
          }))
      ),
    relationships: Effect.succeed(relationships)
  };
};

function buildRelationships(
  concepts: ReadonlyArray<Concept>,
  conceptByPath: Map<RepoPath, Concept>
): Array<Relationship> {
  return concepts.flatMap((concept) =>
    concept.links.flatMap((link) => {
      if (!link.targetPath || link.kind !== "local-doc") {
        return [];
      }

      const target = conceptByPath.get(link.targetPath);
      if (!target) {
        return [];
      }

      return [
        {
          sourcePath: concept.path,
          sourceTitle: concept.title,
          targetPath: target.path,
          targetTitle: target.title,
          label: link.label || link.href,
          kind: link.kind
        }
      ];
    })
  );
}

