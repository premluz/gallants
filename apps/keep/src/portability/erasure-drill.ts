import { EVENT, parseEvent, type SignedEvent } from "@gallants/protocol";
import {
  ALDA,
  BRAN,
  CATO,
  DARA,
  entityId,
  makeEvent,
} from "@gallants/protocol/testing";
import { HttpTransport, LocalStore } from "@gallants/store";
import { openMemoryDriver } from "@gallants/store/wasm";
import {
  callOf,
  dispatchRoles,
  marshal,
  summon,
} from "../testing/dispatchEvents.ts";
import { redaction } from "../testing/erasure-scenario.ts";
import { syncUntilSettled } from "../testing/harness.ts";
import { CIRCLE, founding, ROOT, report } from "../testing/scenario.ts";
import { fetchTrusting } from "./https-fetch.ts";
import { operatorKeys } from "./operator.ts";
import { keepPayloadKey } from "./sealed-drill.ts";
import { StackHost } from "./stack-host.ts";

/**
 * TEST-025 on the stack, the backup cycle included (ADR-034, decisions 9 and 11;
 * ADR-036): a member's redaction and the retention rule erase payloads from the
 * database, the next backup holds none of them, and a Keep restored from a backup
 * taken before the erasure ends in the same state: the rule runs when it starts and
 * the member's device sends its redaction again. Runs the committed stack.
 * Usage: test:erasure.
 */
const PORT = 8443;
const DAY_MS = 86_400_000;
/** A day past the default period of 90 days. */
const CLOSED_DAYS_AGO = 91;
const CALL = entityId("drill-kept-call");
const POLL_MS = 2_000;
const START_SWEEP_MS = 60_000;

const closed = makeEvent({
  type: EVENT.callClosed,
  by: CATO,
  entity: CALL,
  lamport: 12,
  auth: marshal,
  createdAt: Date.now() - CLOSED_DAYS_AGO * DAY_MS,
  fields: { outcome: "done" },
});
const call = callOf(CALL);
const sent = summon(entityId("drill-kept-summons"), CALL, ALDA);
/** What the member wrote, and deletes as an account deletion would. */
const words = report("erasure-drill", 1);
const deleted = redaction(DARA, words, "erasure-drill-redaction");

const authorities: string[] = [];
const fetcher = fetchTrusting(authorities);

/** Whether the database's copy of the event still has a payload. */
function holds(dump: string, event: SignedEvent): boolean {
  const row = dump
    .split("\n")
    .find((line) => line.includes(`"id":"${event.id}"`));
  if (row === undefined) throw new Error(`the dump holds no ${event.id}`);
  return !row.includes('"payload":null');
}

/** The events the retention rule empties: the Report, the Call's form, the Summons. */
function byRule(): SignedEvent[] {
  const personal = [call[0], call[3], sent].filter((e) => e !== undefined);
  if (personal.length !== 3) throw new Error("the drill lost an event");
  return personal;
}

function check(host: StackHost, when: string, isErased: boolean): void {
  const dump = host.dump();
  for (const event of [...byRule(), words]) {
    if (holds(dump, event) === isErased) {
      throw new Error(
        `${when}: ${event.header.type} ${isErased ? "kept" : "lost"} its payload`,
      );
    }
  }
  if (!holds(dump, closed)) throw new Error(`${when}: the closing went too`);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** The rule runs when a Keep starts; waits for it to have emptied what is due. */
async function sweptAtStart(host: StackHost): Promise<number> {
  const started = Date.now();
  while (byRule().some((event) => holds(host.dump(), event))) {
    if (Date.now() - started > START_SWEEP_MS) {
      throw new Error("the restored Keep did not apply the retention rule");
    }
    await sleep(POLL_MS);
  }
  return Date.now() - started;
}

/** What a device that never synced before is served of the erased events. */
async function servedWithPayload(host: StackHost): Promise<number> {
  const reader = new HttpTransport(host.url, BRAN, fetcher);
  const erased = new Set([...byRule(), words].map((event) => event.id));
  let cursor: string | null = null;
  let withPayload = 0;
  for (;;) {
    const page = await reader.pull(CIRCLE, cursor);
    for (const input of page.events) {
      const event = parseEvent(input);
      if (event !== null && erased.has(event.id) && event.payload !== null) {
        withPayload += 1;
      }
    }
    if (!page.more) return withPayload;
    cursor = page.cursor;
  }
}

function restored(host: StackHost, stamp: string, payloadKey: string): void {
  host.wipe();
  host.restore(stamp, payloadKey);
  authorities.push(host.authority());
}

const dara = (host: StackHost) => new HttpTransport(host.url, DARA, fetcher);

/** A fresh Keep holding the finished help and the member's words, all with payloads. */
async function seeded(host: StackHost): Promise<void> {
  host.up();
  authorities.push(host.authority());
  const events = [...founding, ...dispatchRoles, ...call, sent, closed, words];
  const refused = (await dara(host).push(events)).filter(
    (outcome) => outcome.status !== "accepted",
  );
  if (refused.length > 0) {
    throw new Error(`the Keep refused: ${JSON.stringify(refused)}`);
  }
  check(host, "before any erasure", false);
}

/** The member's device: it holds the words and the redaction that deletes them. */
async function memberDevice() {
  const clock = { now: 0 };
  const driver = await openMemoryDriver();
  const store = new LocalStore(driver, ROOT.publicKey, () => clock.now);
  store.record(words);
  store.record(deleted);
  return { store, clock };
}

async function main(): Promise<void> {
  const settings = { root: ROOT.publicKey, ...operatorKeys() };
  const host = new StackHost("erasure-drill", {
    context: "colima",
    port: PORT,
    settings,
  });
  host.checkout();
  try {
    await seeded(host);
    const payloadKey = keepPayloadKey(host);
    const before = host.backup();
    // The device's pull is also the Keep's first look at the rule for this Circle.
    const { store, clock } = await memberDevice();
    await syncUntilSettled(store, dara(host), clock);
    check(host, "after the erasure", true);
    const after = host.backup();

    restored(host, after, payloadKey);
    check(host, "restored from the next backup", true);

    restored(host, before, payloadKey);
    const sweepMs = await sweptAtStart(host);
    if (!holds(host.dump(), words)) {
      throw new Error("the backup from before the erasure held no payload");
    }
    await syncUntilSettled(store, dara(host), clock);
    check(host, "restored from before the erasure, then synced", true);
    const served = await servedWithPayload(host);
    if (served !== 0) throw new Error(`a new device was served ${served}`);
    const report = { before, after, sweepMs, servedWithPayload: served };
    console.log(`ERASURE-DRILL ${JSON.stringify(report)}`);
  } finally {
    host.wipe();
  }
}

await main();
