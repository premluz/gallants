import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { verifyEvent } from "@gallants/protocol";
import { DARA } from "@gallants/protocol/testing";
import { FailoverTransport, HttpTransport, LocalStore } from "@gallants/store";
import { openMemoryDriver } from "@gallants/store/wasm";
import { docker, REPO_ROOT } from "../docker.ts";
import { syncUntilSettled } from "../testing/harness.ts";
import { CIRCLE, ROOT, report, steward, warden } from "../testing/scenario.ts";
import { fetchTrusting } from "./https-fetch.ts";
import { StackHost } from "./stack-host.ts";

/**
 * EXP-005 on two local hosts (Colima machines): one command brings up a Keep on a
 * clean host; a Keep is restored on the second host from an encrypted backup; devices
 * fail over to it and re-push what the backup missed. Usage: exp005.
 */
const PROFILE_B = "gallants-b";
const BEFORE_BACKUP = 1_000;
const AFTER_BACKUP = 300;
const OPERATOR = `${REPO_ROOT}.exp005/operator`;
const BACKUP_IMAGE = "gallants-backup:stack";

function timed<T>(work: () => T): { ms: number; value: T } {
  const started = performance.now();
  const value = work();
  return { ms: Math.round(performance.now() - started), value };
}

/** The operator's age key pair; the secret stays here, off both hosts. */
function operatorKeys(): { identityFile: string; recipient: string } {
  docker(["build", "-q", "-t", BACKUP_IMAGE, `${REPO_ROOT}infra/backup`]);
  const identity = docker([
    "run",
    "--rm",
    "--entrypoint",
    "age-keygen",
    BACKUP_IMAGE,
  ]);
  const recipient = /# public key: (\S+)/.exec(identity)?.[1];
  if (recipient === undefined)
    throw new Error("age-keygen printed no public key");
  mkdirSync(OPERATOR, { recursive: true });
  const identityFile = `${OPERATOR}/identity.txt`;
  writeFileSync(identityFile, identity, { mode: 0o600 });
  return { identityFile, recipient };
}

const authorities: string[] = [];
const fetcher = fetchTrusting(authorities);

async function device(hosts: readonly StackHost[]) {
  const clock = { now: 0 };
  const store = new LocalStore(
    await openMemoryDriver(),
    ROOT.publicKey,
    () => clock.now,
  );
  const transport = new FailoverTransport(
    "keep:exp005",
    hosts.map((host) => new HttpTransport(host.url, DARA, fetcher)),
  );
  return { clock, store, transport };
}

type Device = Awaited<ReturnType<typeof device>>;

async function write(devices: readonly Device[], label: string, count: number) {
  devices.forEach((d, n) => {
    for (let i = 0; i < count / devices.length; i += 1) {
      d.store.record(report(`${label}-${n}-${i}`, i + 1));
    }
  });
  for (const d of devices)
    await syncUntilSettled(d.store, d.transport, d.clock);
  // A second round so each device also holds what the other wrote.
  for (const d of devices)
    await syncUntilSettled(d.store, d.transport, d.clock);
}

/** Pulls everything the Keep holds for the Circle and verifies each event. */
async function verifiedOn(host: StackHost): Promise<number> {
  const reader = new HttpTransport(host.url, DARA, fetcher);
  let cursor: string | null = null;
  let count = 0;
  for (;;) {
    const page = await reader.pull(CIRCLE, cursor);
    for (const input of page.events) {
      if (verifyEvent(input).status !== "valid")
        throw new Error("an event fails to verify");
      count += 1;
    }
    if (!page.more) return count;
    cursor = page.cursor;
  }
}

function hosts() {
  const keys = operatorKeys();
  const settings = { root: ROOT.publicKey, ...keys };
  return {
    hostA: new StackHost("host-a", { context: "colima", port: 8443, settings }),
    hostB: new StackHost("host-b", {
      context: `colima-${PROFILE_B}`,
      port: 9443,
      settings,
    }),
  };
}

/** Devices write, A is backed up, more is written, then A is lost and B restored. */
async function disaster(hostA: StackHost, hostB: StackHost) {
  const devices = [await device([hostA, hostB]), await device([hostA, hostB])];
  devices[0]?.store.record(steward);
  devices[0]?.store.record(warden);
  await write(devices, "before", BEFORE_BACKUP);
  const backup = timed(() => hostA.backup());
  hostA.sendBackup(backup.value, hostB);
  await write(devices, "gap", AFTER_BACKUP);
  hostA.wipe();
  const restoreMs = hostB.restore(backup.value);
  authorities.push(hostB.authority());
  const refill = performance.now();
  for (const d of devices)
    await syncUntilSettled(d.store, d.transport, d.clock);
  return {
    devices,
    backupMs: backup.ms,
    restoreMs,
    refillMs: Math.round(performance.now() - refill),
  };
}

async function main(): Promise<void> {
  const { hostA, hostB } = hosts();
  const machineB = timed(() =>
    execFileSync(
      "colima",
      ["start", "--profile", PROFILE_B, "--cpu", "2", "--memory", "4"],
      { stdio: "pipe" },
    ),
  );
  try {
    hostA.checkout();
    hostB.checkout();
    const cleanHostUpMs = hostB.up();
    hostB.wipe();
    hostA.up();
    authorities.push(hostA.authority());
    const { devices, ...timings } = await disaster(hostA, hostB);
    const expected = 2 + BEFORE_BACKUP + AFTER_BACKUP;
    const onB = await verifiedOn(hostB);
    const held = devices.map((d) => d.store.countEvents(CIRCLE));
    const answering = devices.map((d) => d.transport.answering());
    console.log(
      `EXP005 ${JSON.stringify({ machineStartMs: machineB.ms, cleanHostUpMs, ...timings, expected, verifiedOnRestored: onB, heldByDevices: held, answering, stats: hostB.stats() })}`,
    );
    if (onB !== expected || held.some((n) => n !== expected)) {
      throw new Error("events were lost or doubled across the restore");
    }
    if (answering.some((url) => url !== hostB.url)) {
      throw new Error("a device did not fail over to the restored Keep");
    }
  } finally {
    hostA.wipe();
    execFileSync("colima", ["delete", "--profile", PROFILE_B, "--force"], {
      stdio: "pipe",
    });
  }
}

await main();
