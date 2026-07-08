import fs from "node:fs";

import { Effect } from "effect";

import { type ExplorerApiService } from "../services/ExplorerApi.js";
import { ExplorerError } from "../services/errors.js";
import { makeExplorerApi } from "./makeExplorerApi.js";

export interface ExplorerRuntime {
  readonly api: () => ExplorerApiService;
  readonly status: () => {
    readonly root: string;
    readonly lastUpdated: string;
    readonly isRebuilding: boolean;
    readonly watchEnabled: boolean;
  };
  readonly refresh: Effect.Effect<void, ExplorerError>;
  readonly close: () => void;
}

export const createExplorerRuntime = (root: string): Effect.Effect<ExplorerRuntime, ExplorerError> =>
  Effect.gen(function* () {
    let api = yield* makeExplorerApi(root);
    let lastUpdated = new Date().toISOString();
    let isRebuilding = false;
    let timer: NodeJS.Timeout | undefined;

    const refresh = Effect.gen(function* () {
      isRebuilding = true;
      const nextApi = yield* makeExplorerApi(root);
      api = nextApi;
      lastUpdated = new Date().toISOString();
    }).pipe(Effect.ensuring(Effect.sync(() => {
      isRebuilding = false;
    })));

    let watcher: fs.FSWatcher | undefined;
    try {
      watcher = fs.watch(root, { recursive: true }, (_event, filename) => {
        if (!shouldRefresh(String(filename ?? ""))) {
          return;
        }
        if (timer) {
          clearTimeout(timer);
        }
        timer = setTimeout(() => {
          void Effect.runPromise(refresh).catch((error) => {
            console.error(error);
          });
        }, 150);
      });
    } catch {
      watcher = undefined;
    }

    return {
      api: () => api,
      status: () => ({
        root,
        lastUpdated,
        isRebuilding,
        watchEnabled: Boolean(watcher)
      }),
      refresh,
      close: () => {
        if (timer) {
          clearTimeout(timer);
        }
        watcher?.close();
      }
    };
  });

function shouldRefresh(filename: string): boolean {
  const normalized = filename.split("\\").join("/");
  return (
    normalized.endsWith(".md") &&
    !normalized.startsWith(".context/") &&
    !normalized.includes("/node_modules/") &&
    !normalized.startsWith("node_modules/")
  );
}
