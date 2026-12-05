import { execFileSync } from "node:child_process";

const IMAGE = "gallants-postgis:dev";
const DOCKERFILE_DIR = new URL("../../../../infra/postgis", import.meta.url)
  .pathname;
const READY_ATTEMPTS = 60;
const READY_WAIT_MS = 500;
const MAX_OUTPUT_BYTES = 256 * 1024 * 1024;

function docker(args: readonly string[], input?: string): string {
  return execFileSync("docker", args, {
    encoding: "utf8",
    maxBuffer: MAX_OUTPUT_BYTES,
    // Captured, not printed: a failure carries stderr in its error message.
    stdio: ["pipe", "pipe", "pipe"],
    ...(input === undefined ? {} : { input }),
  });
}

function sleep(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/**
 * A throwaway PostgreSQL with PostGIS (infra/postgis) for EXP-006. Trust auth is safe
 * here: no port is published, and psql runs inside the container.
 */
export class PostgisContainer {
  readonly name: string;

  private constructor(name: string) {
    this.name = name;
  }

  static start(name: string): PostgisContainer {
    docker(["build", "-q", "-t", IMAGE, DOCKERFILE_DIR]);
    docker(["rm", "-f", name]);
    docker([
      "run",
      "-d",
      "--rm",
      "--name",
      name,
      "-e",
      "POSTGRES_HOST_AUTH_METHOD=trust",
      IMAGE,
    ]);
    const container = new PostgisContainer(name);
    for (let attempt = 0; attempt < READY_ATTEMPTS; attempt += 1) {
      try {
        container.sql("select 1");
        return container;
      } catch {
        // The server is still initializing; a later attempt reports the real error.
        sleep(READY_WAIT_MS);
      }
    }
    container.sql("select 1");
    return container;
  }

  /** Runs a script in one session; returns unaligned, comma-separated rows. */
  sql(script: string): string[][] {
    const out = docker(
      [
        "exec",
        "-i",
        this.name,
        "psql",
        "-U",
        "postgres",
        "-v",
        "ON_ERROR_STOP=1",
        "-qtA",
        "-F",
        ",",
      ],
      script,
    );
    return out
      .split("\n")
      .filter((line) => line.length > 0)
      .map((line) => line.split(","));
  }

  stop(): void {
    docker(["rm", "-f", this.name]);
  }
}

export function quote(text: string): string {
  return `'${text.replaceAll("'", "''")}'`;
}
