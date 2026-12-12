import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { REPO_ROOT } from "../docker.ts";

const MAX_OUTPUT_BYTES = 64 * 1024 * 1024;
const STACK = "infra/keep";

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

  get url(): string {
    return `https://localhost:${this.port}`;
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
    const out = this.run("docker", [
      "compose",
      "-f",
      `${STACK}/compose.yaml`,
      "--profile",
      "backup",
      "run",
      "--rm",
      "backup",
    ]);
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
    const value = this.run("docker", [
      "compose",
      "-f",
      `${STACK}/compose.yaml`,
      "exec",
      "-T",
      "db",
      "psql",
      "-U",
      "postgres",
      "-d",
      "keep",
      "-qtA",
      "-c",
      "select value from keep_meta where key = 'last_backup'",
    ]).trim();
    return value === "" ? null : Number(value);
  }

  restore(stamp: string): number {
    return this.timed(() => this.run(`${STACK}/restore.sh`, [stamp]));
  }

  /** Removes the stack and its data from this host; images stay cached. */
  wipe(): void {
    this.run("docker", [
      "compose",
      "-f",
      `${STACK}/compose.yaml`,
      "down",
      "-v",
    ]);
  }

  authority(): string {
    return this.run("docker", [
      "compose",
      "-f",
      `${STACK}/compose.yaml`,
      "exec",
      "-T",
      "proxy",
      "cat",
      "/data/caddy/pki/authorities/local/root.crt",
    ]);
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

  private run(command: string, args: readonly string[]): string {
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
          BACKUP_RECIPIENT: this.settings.recipient,
          AGE_IDENTITY: this.settings.identityFile,
          ...(this.settings.backupAt === undefined
            ? {}
            : { BACKUP_AT_UTC: this.settings.backupAt }),
        },
      });
    } catch (error) {
      throw new Error(`${this.name}: ${command} ${args.join(" ")} failed`, {
        cause: error,
      });
    }
  }
}
