import {
  type PooledVerifier,
  reduceEvents,
  verifyEvent,
} from "@gallants/protocol";
import { benchEvents } from "@gallants/protocol/bench";
import { ROOT } from "@gallants/protocol/testing";
import { insertMembers, insertQuests, migrateGeo } from "../geo/geo-tables.ts";
import { matchCandidates } from "../geo/matching.ts";
import { CRAFTS, seedCity } from "../geo/testing/seed.ts";
import { browserVerifierPool, workerCount } from "../verify/browser-pool.ts";
import { openMemoryDriver } from "../wasm-driver.ts";

/** EXP-003's sizes and budget (TASK-008). */
const BENCH_EVENTS = 10_000;
/** EXP-006's sizes and budget (TASK-011, FACT-026). */
const MEMBERS = 2_000;
const QUESTS = 500;
const CALLS = 200;
const CITY_SEED = 6;
const P95 = 0.95;

function since(start: number): number {
  return Math.round(performance.now() - start);
}

/** Signing, verifying and reducing 10,000 events on this device (TASK-008). */
export function protocolBench() {
  let start = performance.now();
  const events = benchEvents(BENCH_EVENTS);
  const signMs = since(start);
  start = performance.now();
  const valid = events.filter((e) => verifyEvent(e).status === "valid").length;
  const verifyMs = since(start);
  start = performance.now();
  reduceEvents(events, ROOT.publicKey);
  const reduceMs = since(start);
  if (valid !== events.length) {
    throw new Error(`only ${valid} of ${events.length} events verified`);
  }
  return { events: events.length, signMs, verifyMs, reduceMs, budgetMs: 5_000 };
}

async function timedCheck(pool: PooledVerifier, events: readonly unknown[]) {
  const start = performance.now();
  const verdicts = await pool.check(events);
  const ms = since(start);
  const valid = verdicts.filter((v) => v.kind === "valid").length;
  if (valid !== events.length) {
    throw new Error(`only ${valid} of ${events.length} events verified`);
  }
  return ms;
}

/**
 * The same 10,000 events verified on one Web Worker per core (TASK-026): first on a
 * new pool, as at a first sync, then again on the running pool, as at every later one.
 */
export async function pooledVerify() {
  const events = benchEvents(BENCH_EVENTS);
  const workers = workerCount();
  const pool = browserVerifierPool(workers, (error) => {
    throw error;
  });
  try {
    const coldMs = await timedCheck(pool, events);
    const warmMs = await timedCheck(pool, events);
    return { events: events.length, workers, coldMs, warmMs, budgetMs: 5_000 };
  } finally {
    await pool.close();
  }
}

/** Matching 200 Calls against 2,000 members in local SQLite (TASK-011). */
export async function matchingTiming() {
  const db = await openMemoryDriver();
  migrateGeo(db);
  const seeded = seedCity(CITY_SEED, { members: MEMBERS, quests: QUESTS });
  insertMembers(db, seeded.members);
  insertQuests(db, seeded.quests);
  const ms: number[] = [];
  for (let i = 0; i < CALLS; i += 1) {
    const craft = CRAFTS[i % CRAFTS.length];
    if (craft === undefined) throw new Error("no craft");
    const start = performance.now();
    matchCandidates(db, { point: seeded.randomPoint(), craft });
    ms.push(performance.now() - start);
  }
  db.close();
  const sorted = [...ms].sort((a, b) => a - b);
  const p95 = sorted[Math.floor(sorted.length * P95)];
  if (p95 === undefined) throw new Error("no timings");
  return {
    calls: CALLS,
    p95Ms: Number(p95.toFixed(1)),
    maxMs: Number(Math.max(...ms).toFixed(1)),
    budgetMs: 1_000,
  };
}
