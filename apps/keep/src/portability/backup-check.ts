import { ROOT } from "../testing/scenario.ts";
import { operatorKeys } from "./operator.ts";
import { StackHost } from "./stack-host.ts";

/**
 * TASK-076 on one local host: the stack's daily backup runs at its set time without
 * anyone asking, records its time where the Keep's status reads it, and a backup on
 * demand moves that time on. Runs the committed stack, as an operator would check it
 * out. Usage: test:backup.
 */
const PORT = 8443;
const MINUTE_MS = 60_000;
/** The stack must be up before the set minute; a cold image build takes a while. */
const LEAD_MINUTES = 6;
const WAIT_AFTER_MS = 2 * MINUTE_MS;
const POLL_MS = 5_000;
const HH_MM_START = 11;
const HH_MM_END = 16;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Waits for the stack's own backup after `due` and returns what it recorded. */
async function dailyBackup(host: StackHost, due: number, backupAt: string) {
  if (host.lastBackup() !== null) {
    throw new Error("a fresh Keep already records a backup");
  }
  while (host.lastBackup() === null) {
    if (Date.now() > due + WAIT_AFTER_MS) {
      throw new Error(`no backup was recorded after ${backupAt} UTC`);
    }
    await sleep(POLL_MS);
  }
  const scheduled = host.lastBackup();
  const stamps = host.backupStamps();
  if (scheduled === null || scheduled < due || stamps.length !== 1) {
    throw new Error(
      `the daily backup recorded ${scheduled} with stamps ${stamps.join(" ")}, due ${due}`,
    );
  }
  return { scheduled, stamps };
}

async function main(): Promise<void> {
  const due = Math.ceil(Date.now() / MINUTE_MS + LEAD_MINUTES) * MINUTE_MS;
  const backupAt = new Date(due).toISOString().slice(HH_MM_START, HH_MM_END);
  const settings = { root: ROOT.publicKey, ...operatorKeys(), backupAt };
  const host = new StackHost("backup-check", {
    context: "colima",
    port: PORT,
    settings,
  });
  host.checkout();
  try {
    const upMs = host.up();
    if (Date.now() >= due) {
      throw new Error(`the stack took ${upMs} ms and missed ${backupAt}`);
    }
    const { scheduled, stamps } = await dailyBackup(host, due, backupAt);
    const asked = host.backup();
    const after = host.lastBackup();
    if (after === null || after <= scheduled) {
      throw new Error(`a backup on demand left the time at ${after}`);
    }
    console.log(
      `BACKUP-CHECK ${JSON.stringify({ upMs, backupAt, scheduled, stamps, asked, after })}`,
    );
  } finally {
    host.wipe();
  }
}

await main();
