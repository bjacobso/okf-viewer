import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { Effect, Schema } from "effect";

import { toRepoPath } from "../domain/paths.js";
import { SearchQuery } from "../domain/schemas.js";
import { createExplorerRuntime } from "../runtime/createExplorerRuntime.js";
import { repoRootFromArgs } from "../runtime/root.js";
import { convertConceptToDeck, createConcept } from "../services/Authoring.js";
import { ExplorerError } from "../services/errors.js";

const repoRoot = repoRootFromArgs(process.argv.slice(2));
const port = Number(process.env.PORT ?? "4173");
const clientDistDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../dist/client");
const runtime = await Effect.runPromise(createExplorerRuntime(repoRoot));

const server = http.createServer((request, response) => {
  void handleRequest(request, response).catch((error: unknown) => {
    writeJson(response, 500, {
      error: error instanceof Error ? error.message : "Unexpected OKF Viewer server error"
    });
  });
});

server.listen(port, "127.0.0.1", () => {
  process.stdout.write(`OKF Viewer running at http://127.0.0.1:${port}\n`);
  process.stdout.write(`Indexed root: ${repoRoot}\n`);
});

async function handleRequest(
  request: http.IncomingMessage,
  response: http.ServerResponse
): Promise<void> {
  const url = new URL(request.url ?? "/", `http://${request.headers.host ?? "127.0.0.1"}`);

  if (url.pathname.startsWith("/api/")) {
    if (request.method === "POST" && url.pathname === "/api/concepts") {
      await handleCreateConcept(request, response);
      return;
    }
    if (request.method === "POST" && url.pathname === "/api/convert-to-deck") {
      await handleConvertToDeck(request, response);
      return;
    }

    await handleApi(url, response);
    return;
  }

  await serveStatic(url.pathname, response);
}

async function handleApi(url: URL, response: http.ServerResponse): Promise<void> {
  const api = runtime.api();
  const run = <A>(program: Effect.Effect<A, ExplorerError>) =>
    Effect.runPromise(program).then(
      (value) => writeJson(response, 200, value),
      (error) => writeJson(response, 404, { error: error.message })
    );

  if (url.pathname === "/api/index") {
    await run(api.index);
    return;
  }

  if (url.pathname === "/api/file") {
    await serveRepoFile(url, response);
    return;
  }

  if (url.pathname === "/api/status") {
    writeJson(response, 200, runtime.status());
    return;
  }

  if (url.pathname === "/api/bundles") {
    await run(api.bundles);
    return;
  }

  if (url.pathname === "/api/validation") {
    await run(api.validation);
    return;
  }

  if (url.pathname === "/api/relationships") {
    await run(api.relationships);
    return;
  }

  if (url.pathname === "/api/concept") {
    const repoPath = url.searchParams.get("path");
    if (!repoPath) {
      writeJson(response, 400, { error: "Missing path query param" });
      return;
    }
    await run(api.concept(toRepoPath(repoPath)));
    return;
  }

  if (url.pathname === "/api/search") {
    const q = url.searchParams.get("q") ?? "";
    const limit = Number(url.searchParams.get("limit") ?? "20");
    await run(api.search(Schema.decodeUnknownSync(SearchQuery)({ q, limit })));
    return;
  }

  writeJson(response, 404, { error: "Unknown OKF Viewer API route" });
}

async function serveRepoFile(url: URL, response: http.ServerResponse): Promise<void> {
  const repoPath = url.searchParams.get("path");
  if (!repoPath) {
    writeJson(response, 400, { error: "Missing path query param" });
    return;
  }

  const absolutePath = path.resolve(repoRoot, repoPath);
  const relativePath = path.relative(repoRoot, absolutePath);
  if (relativePath.startsWith("..") || path.isAbsolute(relativePath) || !fs.existsSync(absolutePath)) {
    writeJson(response, 404, { error: "File not found" });
    return;
  }

  const stat = await fs.promises.stat(absolutePath);
  if (!stat.isFile()) {
    writeJson(response, 404, { error: "File not found" });
    return;
  }

  const body = await fs.promises.readFile(absolutePath);
  response.writeHead(200, {
    "content-type": contentType(absolutePath),
    "cache-control": "no-store"
  });
  response.end(body);
}

async function handleCreateConcept(
  request: http.IncomingMessage,
  response: http.ServerResponse
): Promise<void> {
  const body = await readJsonBody(request);
  const result = await Effect.runPromise(createConcept(repoRoot, body));
  await Effect.runPromise(runtime.refresh);
  writeJson(response, 201, result);
}

async function handleConvertToDeck(
  request: http.IncomingMessage,
  response: http.ServerResponse
): Promise<void> {
  const body = await readJsonBody(request);
  const result = await Effect.runPromise(convertConceptToDeck(repoRoot, body));
  await Effect.runPromise(runtime.refresh);
  writeJson(response, 200, result);
}

async function serveStatic(pathname: string, response: http.ServerResponse): Promise<void> {
  if (!fs.existsSync(clientDistDir)) {
    response.writeHead(200, {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store"
    });
    response.end(
      [
        "<!doctype html>",
        "<html><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">",
        "<title>OKF Viewer</title></head>",
        "<body style=\"font-family: system-ui, sans-serif; padding: 32px;\">",
        "<h1>OKF Viewer API is running</h1>",
        "<p>The React frontend has not been built yet.</p>",
        "<p>Run <code>npm run dev:web</code> for Vite development, or <code>npm run build:web</code> before using this server for static frontend serving.</p>",
        "</body></html>"
      ].join("")
    );
    return;
  }

  const requestedPath = pathname === "/" ? "/index.html" : pathname;
  const absolutePath = path.resolve(clientDistDir, `.${requestedPath}`);
  const relativePath = path.relative(clientDistDir, absolutePath);

  if (relativePath.startsWith("..") || path.isAbsolute(relativePath)) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }

  const filePath = fs.existsSync(absolutePath) ? absolutePath : path.join(clientDistDir, "index.html");
  const body = await fs.promises.readFile(filePath);
  response.writeHead(200, {
    "content-type": contentType(filePath),
    "cache-control": "no-store"
  });
  response.end(body);
}

function writeJson(response: http.ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store"
  });
  response.end(`${JSON.stringify(body, null, 2)}\n`);
}

async function readJsonBody(request: http.IncomingMessage): Promise<any> {
  const chunks: Array<Buffer> = [];
  for await (const chunk of request) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }

  if (chunks.length === 0) {
    return {};
  }

  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function contentType(filePath: string): string {
  switch (path.extname(filePath)) {
    case ".css":
      return "text/css; charset=utf-8";
    case ".js":
      return "text/javascript; charset=utf-8";
    case ".html":
      return "text/html; charset=utf-8";
    case ".png":
      return "image/png";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".gif":
      return "image/gif";
    case ".webp":
      return "image/webp";
    case ".svg":
      return "image/svg+xml";
    default:
      return "application/octet-stream";
  }
}
