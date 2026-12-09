import { type Hex, parseEvent } from "@gallants/protocol";
import { BACKOFF, type KeepTransport, type LocalStore } from "@gallants/store";
import type { Keep } from "../keep.ts";
import { founding, SCOPES } from "./scenario.ts";

const MAX_ROUNDS = 500;

/** A test clock, so backoff waits pass instantly and runs replay exactly. */
export type Clock = { now: number };

/** Syncs until the outbox is empty and a full pull succeeded, as a device would. */
export async function syncUntilSettled(
  device: LocalStore,
  transport: KeepTransport,
  clock: Clock,
): Promise<number> {
  for (let round = 0; round < MAX_ROUNDS; round += 1) {
    clock.now += BACKOFF.maxMs;
    const result = await device.sync(transport, SCOPES);
    if (result.failed === null && device.status().waiting === 0) return round;
  }
  throw new Error(`still not settled after ${MAX_ROUNDS} rounds`);
}

/** Pushes `founding`, which every test that writes to the test Circle needs first. */
export async function found(keep: Keep): Promise<void> {
  const refused = (await keep.push(founding)).filter(
    (outcome) => outcome.status !== "accepted",
  );
  if (refused.length > 0) {
    throw new Error(
      `the Keep refused the founding: ${JSON.stringify(refused)}`,
    );
  }
}

/** Every event id `reader` gets from a scope, following the cursor to the end. */
export async function allIds(
  keep: Keep,
  scope: string,
  reader: Hex,
): Promise<string[]> {
  const ids: string[] = [];
  let cursor: string | null = null;
  for (;;) {
    const page = await keep.pull(scope, cursor, reader);
    for (const input of page.events) {
      const event = parseEvent(input);
      if (event === null) throw new Error("the Keep served a malformed event");
      ids.push(event.id);
    }
    if (!page.more) return ids;
    cursor = page.cursor;
  }
}
