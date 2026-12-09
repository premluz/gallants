import { createHash } from "node:crypto";
import { type KeyPair, publicKeyOf } from "@gallants/protocol";
import { HttpTransport } from "@gallants/store";
import {
  CIRCLE,
  founding,
  member as joined,
  ROOT,
  reportBy,
  steward,
  warden,
} from "../testing/scenario.ts";
import { fetchTrusting } from "./https-fetch.ts";
import { counts, measured, sampleStats, summary } from "./load-metrics.ts";
import { operatorKeys } from "./operator.ts";
import { StackHost } from "./stack-host.ts";

/**
 * Synthetic load at the REQ-006 scale against the Compose stack on the default Colima
 * machine (2 CPUs, 2 GB): 2,000 members sync once, then 20 Marshals push and pull
 * every 2 s while 200 members poll every 15 s. Usage: load [steadySeconds].
 */
const MEMBERS = 2_000;
const OPEN_CALLS = 200;
const MARSHALS = 20;
const POLLING_MEMBERS = 200;
const BURST_CONCURRENCY = 50;
const MARSHAL_EVERY_MS = 2_000;
const MEMBER_EVERY_MS = 15_000;
const SEED_BATCH = 100;
const steadySeconds = Number(process.argv[2] ?? 60);

function member(n: number): KeyPair {
  const secretKey = createHash("sha256")
    .update(`load-member-${n}`)
    .digest("hex");
  return { secretKey, publicKey: publicKeyOf(secretKey) };
}

/** Reads the whole Circle from `cursor`, page by page; returns the new cursor. */
async function pullAll(transport: HttpTransport, cursor: string | null) {
  let at = cursor;
  for (;;) {
    const page = await measured("pull", () => transport.pull(CIRCLE, at));
    if (page === null) return at;
    at = page.cursor;
    if (!page.more) return at;
  }
}

/** Every member reports once and reads the Circle: the morning after an outage. */
async function burst(
  transports: HttpTransport[],
  members: KeyPair[],
): Promise<number> {
  const started = performance.now();
  let next = 0;
  const worker = async () => {
    for (let n = next++; n < transports.length; n = next++) {
      const transport = transports[n];
      const by = members[n];
      if (transport === undefined || by === undefined)
        throw new Error(`no member ${n}`);
      await measured("push", () =>
        transport.push([reportBy(by, `load-${n}`, 1)]),
      );
      await pullAll(transport, null);
    }
  };
  await Promise.all(Array.from({ length: BURST_CONCURRENCY }, worker));
  return Math.round(performance.now() - started);
}

async function steady(
  transports: HttpTransport[],
  members: KeyPair[],
): Promise<void> {
  const end = performance.now() + steadySeconds * 1_000;
  const loop = async (n: number, every: number, writes: boolean) => {
    const transport = transports[n];
    const by = members[n];
    if (transport === undefined || by === undefined)
      throw new Error(`no member ${n}`);
    let cursor: string | null = null;
    for (let round = 2; performance.now() < end; round += 1) {
      if (writes)
        await measured("push", () =>
          transport.push([reportBy(by, `steady-${n}-${round}`, round)]),
        );
      cursor = await pullAll(transport, cursor);
      await new Promise((resolve) => setTimeout(resolve, every));
    }
  };
  const marshals = Array.from({ length: MARSHALS }, (_, n) =>
    loop(n, MARSHAL_EVERY_MS, true),
  );
  const polling = Array.from({ length: POLLING_MEMBERS }, (_, n) =>
    loop(MARSHALS + n, MEMBER_EVERY_MS, false),
  );
  await Promise.all([...marshals, ...polling]);
}

async function main(): Promise<void> {
  const host = new StackHost("load", {
    context: "colima",
    port: 8443,
    settings: { root: ROOT.publicKey, ...operatorKeys() },
  });
  host.checkout();
  host.up();
  try {
    const fetcher = fetchTrusting([host.authority()]);
    const members = Array.from({ length: MEMBERS }, (_, n) => member(n));
    const transports = members.map(
      (m) => new HttpTransport(host.url, m, fetcher),
    );
    const seeder = transports[0];
    const first = members[0];
    if (seeder === undefined || first === undefined)
      throw new Error("no members");
    const calls = Array.from({ length: OPEN_CALLS }, (_, n) =>
      reportBy(first, `open-call-${n}`, n + 1),
    );
    // Members read the Circle only once they have joined it (ADR-020, decision 9).
    const seed = [
      ...founding,
      ...members.map((m) => joined(m)),
      steward,
      warden,
      ...calls,
    ];
    for (let i = 0; i < seed.length; i += SEED_BATCH) {
      await seeder.push(seed.slice(i, i + SEED_BATCH));
    }
    const samples: string[][] = [];
    let done = false;
    const sampling = sampleStats("colima", samples, () => done);
    const burstMs = await burst(transports, members);
    await steady(transports, members);
    done = true;
    await sampling;
    console.log(
      `LOAD ${JSON.stringify({ members: MEMBERS, burstMs, steadySeconds, failures: counts.failures, latencyMs: summary(), samples })}`,
    );
  } finally {
    host.wipe();
  }
}

await main();
