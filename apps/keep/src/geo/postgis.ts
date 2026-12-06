import { randomBytes } from "node:crypto";
import { docker, REPO_ROOT, sleep } from "../docker.ts";

const IMAGE = "gallants-postgis:dev";
const DOCKERFILE_DIR = `${REPO_ROOT}infra/postgis`;
const READY_ATTEMPTS = 60;
const READY_WAIT_MS = 500;
const PORT = 5432;
const PASSWORD_BYTES = 24;

/**
 * A throwaway PostgreSQL with PostGIS (infra/postgis). Without `publish` (EXP-006) no
 * port is published and psql runs inside the container, so trust auth is safe. With
 * `publish` (EXP-005) it listens on a loopback port behind a random password.
 */
export class PostgisContainer {
  readonly name: string;
  /** Connection URL to the `postgres` database; null when not published. */
  readonly url: string | null;

  private constructor(name: string, url: string | null) {
    this.name = name;
    this.url = url;
  }

  static start(name: string, options = { publish: false }): PostgisContainer {
    const password = randomBytes(PASSWORD_BYTES).toString("hex");
    const access = options.publish
      ? ["-e", `POSTGRES_PASSWORD=${password}`, "-p", `127.0.0.1::${PORT}`]
      : ["-e", "POSTGRES_HOST_AUTH_METHOD=trust"];
    docker(["build", "-q", "-t", IMAGE, DOCKERFILE_DIR]);
    docker(["rm", "-f", name]);
    docker(["run", "-d", "--rm", "--name", name, ...access, IMAGE]);
    const url = options.publish
      ? `postgres://postgres:${password}@${
          docker(["port", name, String(PORT)])
            .trim()
            .split("\n")[0]
        }`
      : null;
    const container = new PostgisContainer(name, url);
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
