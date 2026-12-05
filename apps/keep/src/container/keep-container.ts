import { docker, REPO_ROOT, sleep } from "../docker.ts";

const IMAGE = "gallants-keep:dev";
const CONTAINER_PORT = 8080;
const READY_ATTEMPTS = 60;
const READY_WAIT_MS = 500;

/** Builds `apps/keep/Dockerfile` once per run; later starts reuse the image. */
export function buildKeepImage(): void {
  docker([
    "build",
    "-q",
    "-f",
    `${REPO_ROOT}apps/keep/Dockerfile`,
    "-t",
    IMAGE,
    REPO_ROOT,
  ]);
}

/**
 * One Keep in its own container, published on a random loopback port. Each scenario
 * gets a fresh one, so counts never mix between scenarios.
 */
export class KeepContainer {
  readonly name: string;
  readonly url: string;

  private constructor(name: string, url: string) {
    this.name = name;
    this.url = url;
  }

  static async start(name: string, root: string): Promise<KeepContainer> {
    docker(["rm", "-f", name]);
    const publish = `127.0.0.1::${CONTAINER_PORT}`;
    docker([
      "run",
      "-d",
      "--rm",
      "--name",
      name,
      "-e",
      `KEEP_ROOT=${root}`,
      "-p",
      publish,
      IMAGE,
    ]);
    const mapped = docker(["port", name, String(CONTAINER_PORT)])
      .trim()
      .split("\n")[0];
    if (mapped === undefined || !mapped.includes(":")) {
      throw new Error(`no published port for ${name}: ${mapped}`);
    }
    const keep = new KeepContainer(name, `http://${mapped}`);
    await keep.waitUntilReady();
    return keep;
  }

  /** The port Docker published, for the cutting proxy to forward to. */
  port(): number {
    return Number(new URL(this.url).port);
  }

  logs(): string {
    return docker(["logs", this.name]);
  }

  stop(): void {
    docker(["rm", "-f", this.name]);
  }

  private async waitUntilReady(): Promise<void> {
    let last: unknown = null;
    for (let attempt = 0; attempt < READY_ATTEMPTS; attempt += 1) {
      try {
        if ((await fetch(`${this.url}/hello`)).ok) return;
      } catch (error) {
        last = error;
      }
      sleep(READY_WAIT_MS);
    }
    throw new Error(
      `Keep ${this.name} never became ready: ${String(last)}\n${this.logs()}`,
    );
  }
}
