import { execFileSync } from "node:child_process";
import { verifyEvent } from "@gallants/protocol";
import { DARA } from "@gallants/protocol/testing";
import { FailoverTransport, HttpTransport, LocalStore } from "@gallants/store";
import { openMemoryDriver } from "@gallants/store/wasm";
import { docker } from "../docker.ts";
import { syncUntilSettled } from "../testing/harness.ts";
import { CIRCLE, founding, ROOT, report, roles } from "../testing/scenario.ts";
import { fetchTrusting } from "./https-fetch.ts";
import { operatorKeys } from "./operator.ts";
import {
  checkSealed,
  keepPayloadKey,
  replacePayloadKey,
  sealedNeed,
} from "./sealed-drill.ts";
import { StackHost } from "./stack-host.ts";

/**
 * EXP-005 on two local hosts (Colima machines): one command brings up a Keep on a
 * clean host; a Keep is restored on the second host from an encrypted backup; devices
 * fail over to it and re-push what the backup missed. Usage: exp005.
 */
const PROFILE_B = "gallants-b";
const BEFORE_BACKUP = 1_000;
const AFTER_BACKUP = 300;

function timed<T>(work: () => T): { ms: number; value: T } {
  const started = performance.now();
  const value = work();
  return { ms: Math.round(performance.now() - started), value };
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
  // The Circle must be recognized and open before host A accepts anything in it. The
  // Order's events must reach the Keep before the Circle's (ADR-020), which a device's
  // outbox does not promise, so they are pushed in their order; devices pull them.
  const founder = new HttpTransport(hostA.url, DARA, fetcher);
  const outcomes = await founder.push([...founding, ...roles, sealedNeed]);
  const refused = outcomes.filter((outcome) => outcome.status !== "accepted");
  if (refused.length > 0) {
    throw new Error(`host A refused the founding: ${JSON.stringify(refused)}`);
  }
  checkSealed(hostA);
  const payloadKey = keepPayloadKey(hostA);
  await write(devices, "before", BEFORE_BACKUP);
  const backup = timed(() => hostA.backup());
  hostA.sendBackup(backup.value, hostB);
  await write(devices, "gap", AFTER_BACKUP);
  hostA.wipe();
  const restoreMs = hostB.restore(backup.value, payloadKey);
  checkSealed(hostB);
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

/**
 * Every step is tried and a failure is reported, not thrown: thrown from `finally` it
 * would replace the drill's own error, and skip the steps after it. The machine goes
 * with its data, which `colima delete` alone keeps for the next run to trip over.
 */
function cleanUp(hostA: StackHost, context: string): void {
  const steps: readonly [string, () => unknown][] = [
    ["wiping host A", () => hostA.wipe()],
    [
      "deleting the second machine",
      () =>
        execFileSync(
          "colima",
          ["delete", "--profile", PROFILE_B, "--data", "--force"],
          { stdio: "pipe" },
        ),
    ],
    ["restoring the Docker context", () => docker(["context", "use", context])],
  ];
  for (const [what, step] of steps) {
    try {
      step();
    } catch (error) {
      console.error(`EXP005 cleanup: ${what} failed: ${String(error)}`);
    }
  }
}

async function main(): Promise<void> {
  // Deleting a Colima machine resets the Docker context; it is put back afterwards.
  const context = docker(["context", "show"]).trim();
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
    const founded = [...founding, ...roles, sealedNeed].filter(
      (event) => event.header.scope === CIRCLE,
    ).length;
    const expected = founded + BEFORE_BACKUP + AFTER_BACKUP;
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
    console.log(`EXP005 ${replacePayloadKey(hostB)}`);
    if ((await verifiedOn(hostB)) !== expected)
      throw new Error("events were lost when the payload key was replaced");
  } finally {
    cleanUp(hostA, context);
  }
}

await main();
