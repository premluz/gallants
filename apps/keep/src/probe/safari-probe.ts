import { execFileSync } from "node:child_process";
import { startProbeServer } from "./probe-server.ts";

/**
 * Runs the EXP-004 storage probe in the real Safari, which Playwright cannot drive.
 * `safaridriver` sessions timed out on the build machine (PROG-020), so the page is
 * opened in the user's Safari and posts its result back to this server.
 * Usage: test:safari [events] [app], default 50,000 events in Safari. Any installed
 * desktop browser can be named as `app` (for example Firefox), to measure persistence
 * in a real profile rather than a test runner's.
 */
const MAX_WAIT_MS = 30 * 60_000;
const DEFAULT_EVENTS = 50_000;
const DEFAULT_APP = "Safari";

async function main(): Promise<void> {
  const events = Number(process.argv[2] ?? DEFAULT_EVENTS);
  const app = process.argv[3] ?? DEFAULT_APP;
  let deliver: (result: string) => void = () => {
    throw new Error("result delivered before the server started");
  };
  const result = new Promise<string>((resolve) => {
    deliver = resolve;
  });
  const server = await startProbeServer({
    host: "127.0.0.1",
    port: 0,
    onResult: (body) => deliver(body),
  });
  const base = server.urls[0];
  if (base === undefined) throw new Error("no URL to open");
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
