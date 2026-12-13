import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname } from "node:path";
import { docker, sleep } from "../docker.ts";
import type { StackHost } from "./stack-host.ts";

/**
 * A stand-in for the off-site bucket (REQ-056): a second object store outside the
 * stack, with its own keys, as a bucket at another company would be. It is the same
 * Garage the stack pins, so the drill pulls no other image. Its keys are made when it
 * starts and go with it.
 */
const NAME = "gallants-offsite-standin";
const BUCKET = "keep-backups";
const KEY = "keep-backups-key";
const S3_PORT = 3900;
const PUBLISHED = 3999;
const BACKUP_IMAGE = "gallants-backup:stack";
const SECRET_BYTES = 32;
const READY_TRIES = 60;
const READY_POLL_MS = 1_000;
const PLANTED_AGE_DAYS = 40;
const KEEP_FOREVER_DAYS = 36_500;

export type StandIn = {
  /** The BACKUP_S3_* settings an operator would give up.sh for this bucket. */
  settings: Readonly<Record<string, string>>;
  /** The files the bucket holds. */
  list(): string[];
  /** Puts a backup of this stamp in the bucket, dated 40 days ago. */
  plantOld(stamp: string): void;
  remove(): void;
};

const garage = (...args: readonly string[]) =>
  docker(["exec", NAME, "/garage", ...args]);

function image(stack: string): string {
  const pinned = /image: (dxflrs\/garage\S+)/.exec(
    readFileSync(`${stack}/compose.yaml`, "utf8"),
  )?.[1];
  if (pinned === undefined) throw new Error("the stack pins no Garage image");
  return pinned;
}

function ready(): void {
  let last: unknown = null;
  for (let tries = 0; tries < READY_TRIES; tries += 1) {
    try {
      garage("status");
      return;
    } catch (error) {
      // Not up yet; the last refusal is reported if it never comes up.
      last = error;
      sleep(READY_POLL_MS);
    }
  }
  throw new Error("the stand-in bucket's store did not start", { cause: last });
}

/** Makes the bucket and a key allowed to read and write it; returns the key. */
function bucketKey(): { id: string; secret: string } {
  const node = garage("node", "id", "-q").trim().split("@")[0] ?? "";
  garage("layout", "assign", "-z", "offsite", "-c", "1G", node);
  garage("layout", "apply", "--version", "1");
  garage("bucket", "create", BUCKET);
  const made = garage("key", "create", KEY);
  garage("bucket", "allow", "--read", "--write", BUCKET, "--key", KEY);
  const id = /Key ID:\s*(\S+)/.exec(made)?.[1];
  const secret = /Secret key:\s*(\S+)/.exec(made)?.[1];
  if (id === undefined || secret === undefined) {
    throw new Error("the stand-in bucket's store printed no key");
  }
  return { id, secret };
}

/** One command of the backup image's off-site tool, as the stack would run it. */
function offsite(settings: Readonly<Record<string, string>>, script: string) {
  const env = Object.entries(settings).flatMap(([name, value]) => [
    "-e",
    `${name}=${value}`,
  ]);
  const run = ["run", "--rm", ...env, "--entrypoint", "bash", BACKUP_IMAGE];
  return docker([...run, "-c", script]);
}

const plantScript = (stamp: string) => `set -euo pipefail
mkdir -p /backups
for part in keep-${stamp}.pgdump.age objects-${stamp}.tar.age; do
  echo "an invented old backup" > "/backups/$part"
  touch -d "${PLANTED_AGE_DAYS} days ago" "/backups/$part"
done
keep-offsite send ${stamp} ${KEEP_FOREVER_DAYS}`;

export function startStandIn(host: StackHost): StandIn {
  const stack = dirname(host.payloadKeyFile);
  const secret = () => randomBytes(SECRET_BYTES).toString("hex");
  const env = [
    `GARAGE_RPC_SECRET=${secret()}`,
    `GARAGE_ADMIN_TOKEN=${secret()}`,
  ];
  const mount = `${stack}/garage.toml:/etc/garage.toml:ro`;
  const publish = `${PUBLISHED}:${S3_PORT}`;
  const args = ["-e", env[0] ?? "", "-e", env[1] ?? "", "-v", mount];
  // One left by a run that was cut short would hold the name and the port.
  docker(["rm", "-f", "-v", NAME]);
  docker(["run", "-d", "--name", NAME, "-p", publish, ...args, image(stack)]);
  ready();
  const key = bucketKey();
  // Containers on any network reach the machine, and so the published port, here.
  const gateway = docker([
    "network",
    "inspect",
    "bridge",
    "--format",
    "{{(index .IPAM.Config 0).Gateway}}",
  ]).trim();
  const settings = {
    BACKUP_S3_BUCKET: BUCKET,
    BACKUP_S3_ENDPOINT: `http://${gateway}:${PUBLISHED}`,
    BACKUP_S3_REGION: "garage",
    BACKUP_S3_ACCESS_KEY_ID: key.id,
    BACKUP_S3_SECRET_ACCESS_KEY: key.secret,
  };
  return {
    settings,
    list: () =>
      offsite(settings, "keep-offsite list").trim().split("\n").filter(Boolean),
    plantOld: (stamp) => void offsite(settings, plantScript(stamp)),
    remove: () => void docker(["rm", "-f", "-v", NAME]),
  };
}
