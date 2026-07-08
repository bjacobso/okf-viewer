import { Data } from "effect";

export class RepoIndexError extends Data.TaggedError("RepoIndexError")<{
  readonly message: string;
  readonly cause?: unknown;
}> {}

export class ExplorerError extends Data.TaggedError("ExplorerError")<{
  readonly message: string;
  readonly cause?: unknown;
}> {}

