import { execFileSync } from "node:child_process";

const MAX_OUTPUT_BYTES = 256 * 1024 * 1024;

/** Runs the Docker CLI and returns its output; throws with stderr on failure. */
export function docker(args: readonly string[], input?: string): string {
  return execFileSync("docker", args, {
    encoding: "utf8",
    maxBuffer: MAX_OUTPUT_BYTES,
    // Captured, not printed: a failure carries stderr in its error message.
    stdio: ["pipe", "pipe", "pipe"],
    ...(input === undefined ? {} : { input }),
  });
}

/** Blocks the thread; only for scripts polling a container that is starting. */
export function sleep(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/** The repository root, for build contexts. */
export const REPO_ROOT = new URL("../../../", import.meta.url).pathname;
