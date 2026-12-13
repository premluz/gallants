import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { REPO_ROOT } from "../docker.ts";

const MAX_OUTPUT_BYTES = 64 * 1024 * 1024;
const STACK = "infra/keep";
const PAYLOAD_KEY = "payload.key";

export type StackSettings = {
  root: string;
  recipient: string;
  identityFile: string;
  /** When the stack's daily backup runs, as HH:MM in UTC; the stack's default if absent. */
  backupAt?: string;
};

/**
 * One host of EXP-005: a Colima virtual machine with its own Docker, and its own copy
 * of the repository at HEAD, as an operator would check it out. The copy lives under
 * the home folder because Colima shares only that with its machines.
 */
export class StackHost {
  readonly name: string;
  readonly port: number;
  private readonly context: string;
  private readonly dir: string;
  private readonly settings: StackSettings;

  constructor(
    name: string,
    options: { context: string; port: number; settings: StackSettings },
  ) {
    this.name = name;
    this.port = options.port;
    this.context = options.context;
    this.settings = options.settings;
    this.dir = `${REPO_ROOT}.exp005/${name}`;
  }

  /** The site: the web app, with the Keep under it (ADR-033). */
  get site(): string {
    return `https://localhost:${this.port}`;
  }

  /** The Keep's address. */
  get url(): string {
    return `${this.site}/keep`;
  }

  /** A fresh checkout of HEAD; anything from an earlier run is removed first. */
  checkout(): void {
    rmSync(this.dir, { recursive: true, force: true });
    mkdirSync(this.dir, { recursive: true });
    const archive = execFileSync("git", ["archive", "--format=tar", "HEAD"], {
      cwd: REPO_ROOT,
      maxBuffer: MAX_OUTPUT_BYTES,
    });
    execFileSync("tar", ["-x", "-C", this.dir], { input: archive });
  }

  /** The documented one command (REQ-055); returns how long it took. */
  up(): number {
    return this.timed(() => this.run(`${STACK}/up.sh`, []));
  }

  backup(): string {
    const out = this.compose("--profile", "backup", "run", "--rm", "backup");
    const stamp = out.trim().split("\n").at(-1);
    if (stamp === undefined || !/^\d{8}T\d{6}Z$/.test(stamp)) {
      throw new Error(`backup printed no stamp: ${out}`);
    }
    return stamp;
  }

  /** Copies one backup to another host: the off-site copy (REQ-056). */
  sendBackup(stamp: string, to: StackHost): void {
    const target = `${to.dir}/${STACK}/backups`;
    mkdirSync(target, { recursive: true });
    for (const file of readdirSync(`${this.dir}/${STACK}/backups`)) {
      if (file.includes(stamp)) {
        copyFileSync(
          `${this.dir}/${STACK}/backups/${file}`,
          `${target}/${file}`,
        );
      }
    }
  }

  /** The stamps of the backups this host holds, oldest first. */
  backupStamps(): string[] {
    const stamps = readdirSync(`${this.dir}/${STACK}/backups`)
      .map((file) => /^keep-(\d{8}T\d{6}Z)\.pgdump\.age$/.exec(file)?.[1])
      .filter((stamp) => stamp !== undefined);
    return stamps.sort();
  }

  /** What the database holds as the time of the last backup, in UTC milliseconds. */
  lastBackup(): number | null {
    const query = "select value from keep_meta where key = 'last_backup'";
    const value = this.database("psql", "-qtA", "-c", query).trim();
    return value === "" ? null : Number(value);
  }

  /** The database as plain SQL text: what a copy of it shows (ADR-031). */
  dump(): string {
    return this.database("pg_dump", "--data-only");
  }

  /** The file holding this host's payload key, which no backup holds (ADR-031). */
  get payloadKeyFile(): string {
    return `${this.dir}/${STACK}/${PAYLOAD_KEY}`;
  }

  /** Restores with the payload key of the lost Keep, supplied from outside. */
  restore(stamp: string, payloadKey: string): number {
    return this.timed(() =>
      this.run(`${STACK}/restore.sh`, [stamp], { PAYLOAD_KEY: payloadKey }),
    );
  }

  /** Removes the stack, its data and its payload key from this host; images stay. */
  wipe(): void {
    this.compose("down", "-v");
    rmSync(this.payloadKeyFile, { force: true });
  }

  authority(): string {
    const root = "/data/caddy/pki/authorities/local/root.crt";
    return this.compose("exec", "-T", "proxy", "cat", root);
  }

  /** Memory and CPU per container, as `docker stats` reports them once. */
  stats(): string[] {
    return this.run("docker", [
      "stats",
      "--no-stream",
      "--format",
      "{{.Name}} {{.CPUPerc}} {{.MemUsage}}",
    ])
      .trim()
      .split("\n");
  }

  private timed(work: () => unknown): number {
    const started = performance.now();
    work();
    return Math.round(performance.now() - started);
  }

  /** One `docker compose` command on this host's stack. */
  compose(...args: readonly string[]): string {
    return this.run("docker", [
      "compose",
      "-f",
      `${STACK}/compose.yaml`,
      ...args,
    ]);
  }

  private database(tool: string, ...args: readonly string[]): string {
    const on = ["-U", "postgres", "-d", "keep"];
    return this.compose("exec", "-T", "db", tool, ...on, ...args);
  }

  private run(
    command: string,
    args: readonly string[],
    extra: Readonly<Record<string, string>> = {},
  ): string {
    try {
      return execFileSync(command, args, {
        cwd: this.dir,
        encoding: "utf8",
        maxBuffer: MAX_OUTPUT_BYTES,
        stdio: ["ignore", "pipe", "pipe"],
        env: {
          ...process.env,
          DOCKER_CONTEXT: this.context,
          KEEP_ROOT: this.settings.root,
          KEEP_SITE: `localhost:${this.port}`,
          KEEP_HTTPS_PORT: String(this.port),
          // The development Order's app; a release build refuses its key (ADR-032).
          KEEP_APP_BUILD: "build",
          BACKUP_RECIPIENT: this.settings.recipient,
          AGE_IDENTITY: this.settings.identityFile,
          ...(this.settings.backupAt === undefined
            ? {}
            : { BACKUP_AT_UTC: this.settings.backupAt }),
          ...extra,
        },
      });
    } catch (error) {
      throw new Error(`${this.name}: ${command} ${args.join(" ")} failed`, {
        cause: error,
      });
    }
  }
}
