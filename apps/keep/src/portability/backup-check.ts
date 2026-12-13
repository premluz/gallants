import { ALDA } from "@gallants/protocol/testing";
import { HttpTransport } from "@gallants/store";
import { ROOT, seneschal } from "../testing/scenario.ts";
import { fetchTrusting } from "./https-fetch.ts";
import { operatorKeys } from "./operator.ts";
import { checkSite } from "./site-check.ts";
import { StackHost } from "./stack-host.ts";

/**
 * TASK-076 on one local host: the stack's daily backup runs at its set time without
 * anyone asking, a backup on demand moves its recorded time on, and the Keep's status
 * shows that time to its console; and TASK-075: the site serves the web app and the Keep
 * from one origin under the table's headers. Runs the committed stack, as an operator
 * would check it out. Usage: test:backup.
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

/** The time the Keep's status gives its console, read by a Seneschal the root names. */
async function statusTime(host: StackHost): Promise<unknown> {
  const fetcher = fetchTrusting([host.authority()]);
  const [granted] = await new HttpTransport(host.url, ROOT, fetcher).push([
    seneschal,
  ]);
  if (granted?.status !== "accepted") {
    throw new Error(`the Seneschal's grant was ${JSON.stringify(granted)}`);
  }
  const status = await new HttpTransport(host.url, ALDA, fetcher).keepStatus();
  return typeof status === "object" && status !== null
    ? Reflect.get(status, "lastBackup")
    : undefined;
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
    const site = await checkSite(host, fetchTrusting([host.authority()]));
    if (Date.now() >= due) {
      throw new Error(`the stack took ${upMs} ms and missed ${backupAt}`);
    }
    const { scheduled, stamps } = await dailyBackup(host, due, backupAt);
    const asked = host.backup();
    const after = host.lastBackup();
    if (after === null || after <= scheduled) {
      throw new Error(`a backup on demand left the time at ${after}`);
    }
    const shown = await statusTime(host);
    if (shown !== after) {
      throw new Error(`the Keep's status shows ${String(shown)}, not ${after}`);
    }
    console.log(
      `BACKUP-CHECK ${JSON.stringify({ upMs, site, backupAt, scheduled, stamps, asked, after, shown })}`,
    );
  } finally {
    host.wipe();
  }
}

await main();
