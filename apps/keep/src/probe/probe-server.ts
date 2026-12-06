import type { IncomingMessage } from "node:http";
import { createViteServer } from "vitest/node";
import { REPO_ROOT } from "../docker.ts";

const RESULT_PATH = "/__probe-result";

async function bodyOf(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) {
    if (!(chunk instanceof Buffer)) throw new Error("unexpected request body");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export type ProbeServer = { urls: string[]; close: () => Promise<void> };

/**
 * Serves `packages/store`'s probe pages with Vite (through `vitest/node`, no extra
 * dependency) and hands every result a page posts to `onResult`.
 */
export async function startProbeServer(options: {
  host: string;
  port: number;
  https?: { key: string; cert: string };
  onResult: (body: string) => void;
}): Promise<ProbeServer> {
  const server = await createViteServer({
    configFile: false,
    root: `${REPO_ROOT}packages/store`,
    logLevel: "warn",
    server: {
      host: options.host,
      port: options.port,
      strictPort: options.port !== 0,
      ...(options.https === undefined ? {} : { https: options.https }),
    },
    // SQLite's WebAssembly build must not be pre-bundled (its README).
    optimizeDeps: { exclude: ["@sqlite.org/sqlite-wasm"] },
    plugins: [
      {
        name: "probe-result",
        configureServer(vite) {
          vite.middlewares.use(RESULT_PATH, (request, response) => {
            bodyOf(request).then(
              (body) => {
                response.end("ok");
                options.onResult(body);
              },
              (error: unknown) => {
                response.statusCode = 400;
                response.end(String(error));
              },
            );
          });
        },
      },
    ],
  });
  await server.listen();
  const urls = [
    ...(server.resolvedUrls?.local ?? []),
    ...(server.resolvedUrls?.network ?? []),
  ];
  if (urls.length === 0) throw new Error("Vite did not report a URL");
  return { urls, close: () => server.close() };
}
