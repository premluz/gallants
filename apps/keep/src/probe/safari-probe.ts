import { execFileSync } from "node:child_process";
import type { IncomingMessage } from "node:http";
import { createViteServer } from "vitest/node";
import { REPO_ROOT } from "../docker.ts";

/**
 * Runs the EXP-004 storage probe in the real Safari, which Playwright cannot drive.
 * `safaridriver` sessions timed out on the build machine (PROG-020), so the page is
 * opened in the user's Safari and posts its result back to this server.
 * Usage: test:safari [events] [app], default 50,000 events in Safari. Any installed
 * desktop browser can be named as `app` (for example Firefox), to measure persistence
 * in a real profile rather than a test runner's.
 */
const RESULT_PATH = "/__probe-result";
const MAX_WAIT_MS = 30 * 60_000;
const DEFAULT_EVENTS = 50_000;
const DEFAULT_APP = "Safari";

async function bodyOf(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) {
    if (!(chunk instanceof Buffer)) throw new Error("unexpected request body");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

async function main(): Promise<void> {
  const events = Number(process.argv[2] ?? DEFAULT_EVENTS);
  const app = process.argv[3] ?? DEFAULT_APP;
  let deliver: (result: string) => void = () => {
    throw new Error("result delivered before the server started");
  };
  const result = new Promise<string>((resolve) => {
    deliver = resolve;
  });
  const server = await createViteServer({
    configFile: false,
    root: `${REPO_ROOT}packages/store`,
    logLevel: "warn",
    server: { host: "127.0.0.1", port: 0 },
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
                deliver(body);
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
  const base = server.resolvedUrls?.local[0];
  if (base === undefined) throw new Error("Vite did not report a URL");
  try {
    execFileSync("open", [
      "-a",
      app,
      `${base}probe.html?events=${events}&report=1`,
    ]);
    const timeout = new Promise<never>((_, reject) => {
      setTimeout(
        () => reject(new Error(`${app} probe did not finish in time`)),
        MAX_WAIT_MS,
      ).unref();
    });
    console.log(
      `BROWSER_PROBE ${app} ${await Promise.race([result, timeout])}`,
    );
  } finally {
    await server.close();
  }
}

await main();
