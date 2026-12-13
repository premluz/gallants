import { rmSync } from "node:fs";
import { dirname } from "node:path";
import { verifyEvent } from "@gallants/protocol";
import { DARA } from "@gallants/protocol/testing";
import { HttpTransport } from "@gallants/store";
import { CIRCLE, founding, ROOT, report, roles } from "../testing/scenario.ts";
import { fetchTrusting } from "./https-fetch.ts";
import { type StandIn, startStandIn } from "./offsite-standin.ts";
import { operatorKeys } from "./operator.ts";
import { checkSealed, keepPayloadKey, sealedNeed } from "./sealed-drill.ts";
import { StackHost } from "./stack-host.ts";

/**
 * TASK-076 on one local host: every backup is copied to a bucket outside the stack,
 * backups past their keeping time are removed there, and a Keep is restored from that
 * bucket alone, with nothing of the lost host but the payload key the operator kept
 * (REQ-056, REQ-057; TEST-010's restore). The bucket is a stand-in: the real one is the
 * owner's to choose. Runs the committed stack. Usage: test:offsite.
 */
const PORT = 8443;
const REPORTS = 50;
const OLD_STAMP = "20000101T000000Z";

const authorities: string[] = [];
const fetcher = fetchTrusting(authorities);
const partsOf = (stamp: string) => [
  `keep-${stamp}.pgdump.age`,
  `objects-${stamp}.tar.age`,
];

/** Pulls everything the Keep holds for the Circle and verifies each event. */
async function verifiedOn(host: StackHost): Promise<number> {
  const reader = new HttpTransport(host.url, DARA, fetcher);
  let cursor: string | null = null;
  let count = 0;
  for (;;) {
    const page = await reader.pull(CIRCLE, cursor);
    for (const input of page.events) {
      if (verifyEvent(input).status !== "valid") {
        throw new Error("an event fails to verify");
      }
      count += 1;
    }
    if (!page.more) return count;
    cursor = page.cursor;
  }
}

/** A fresh Keep with a Circle, one restricted Report and some plain ones. */
async function seeded(host: StackHost): Promise<number> {
  host.up();
  authorities.push(host.authority());
  const reports = Array.from({ length: REPORTS }, (_, n) =>
    report(`offsite-${n}`, n + 1),
  );
  const events = [...founding, ...roles, sealedNeed, ...reports];
  const refused = (
    await new HttpTransport(host.url, DARA, fetcher).push(events)
  ).filter((outcome) => outcome.status !== "accepted");
  if (refused.length > 0) {
    throw new Error(`the Keep refused: ${JSON.stringify(refused)}`);
  }
  return verifiedOn(host);
}

/** The backup reaches the bucket whole, and what is past its keeping time goes. */
function copiedAndPruned(host: StackHost, bucket: StandIn): string {
  bucket.plantOld(OLD_STAMP);
  const planted = bucket.list();
  if (!partsOf(OLD_STAMP).every((part) => planted.includes(part))) {
    throw new Error(`the old backup was not planted: ${planted.join(" ")}`);
  }
  const stamp = host.backup();
  const held = bucket.list().sort();
  if (held.join(" ") !== partsOf(stamp).sort().join(" ")) {
    throw new Error(`after ${stamp} the bucket holds: ${held.join(" ")}`);
  }
  return stamp;
}

async function main(): Promise<void> {
  const keys = operatorKeys();
  const scratch = new StackHost("offsite-drill", {
    context: "colima",
    port: PORT,
    settings: { root: ROOT.publicKey, ...keys },
  });
  scratch.checkout();
  const bucket = startStandIn(scratch);
  const settings = { root: ROOT.publicKey, ...keys, offsite: bucket.settings };
  const host = new StackHost("offsite-drill", {
    context: "colima",
    port: PORT,
    settings,
  });
  try {
    const expected = await seeded(host);
    const stamp = copiedAndPruned(host, bucket);
    const payloadKey = keepPayloadKey(host);
    // The host is lost with everything on it, its own copies of the backups included.
    host.wipe();
    rmSync(`${dirname(host.payloadKeyFile)}/backups`, { recursive: true });
    const restoreMs = host.restore(stamp, payloadKey);
    authorities.push(host.authority());
    checkSealed(host);
    const restored = await verifiedOn(host);
    const result = {
      stamp,
      expected,
      restored,
      restoreMs,
      held: bucket.list(),
    };
    console.log(`OFFSITE-DRILL ${JSON.stringify(result)}`);
    if (restored !== expected) {
      throw new Error(
        "the Keep restored from the bucket lost or doubled events",
      );
    }
  } finally {
    try {
      host.wipe();
    } finally {
      bucket.remove();
    }
  }
}

await main();
