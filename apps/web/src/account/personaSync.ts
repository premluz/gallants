import {
  type KeyPair,
  ORDER_SCOPE,
  type PersonaKind,
  personaScopeOf,
} from "@gallants/protocol";
import type { SyncSummary } from "../store/messages.ts";
import type { StoreClient } from "../store/storeClient.ts";

const PERSONA_KINDS = ["masked", "named"] as const;
// The Order's own scope (the skill list) is the same for everyone, so reading it says
// nothing about the reader. One session fetches it; the masked one always exists.
const ALSO_READS: Readonly<Record<PersonaKind, readonly string[]>> = {
  masked: [ORDER_SCOPE],
  named: [],
};

/** `waiting` counts the whole outbox, so the latest exchange has the current figure. */
function combined(summaries: readonly SyncSummary[]): SyncSummary {
  return {
    pushed: summaries.reduce((sum, { pushed }) => sum + pushed, 0),
    pulled: summaries.reduce((sum, { pulled }) => sum + pulled, 0),
    waiting: summaries.at(-1)?.waiting ?? 0,
    failed: summaries.find(({ failed }) => failed !== null)?.failed ?? null,
  };
}

/**
 * The Circles a persona follows once a Seneschal's recognition reached this device;
 * before that their events wait here (ADR-020, decision 2). The masked persona syncs
 * first and brings the Order's recognitions with it.
 */
async function recognizedCircles(
  store: StoreClient,
  persona: KeyPair,
): Promise<{ circles: string[]; left: string[] }> {
  const recognized = (await store.circles(persona.publicKey)).filter(
    (circle) => circle.kind !== null,
  );
  return {
    circles: recognized.map((circle) => circle.scope),
    left: recognized
      .filter((circle) => circle.status === "gone")
      .map((circle) => circle.scope),
  };
}

/**
 * One exchange with the Keep per persona. Each says its own hello for its own scope, so
 * no request names both keys (REQ-034). The Keep can still tie the two by address and
 * timing: SPEC-004 states that limit of stage D0. The named persona syncs even before
 * it has a profile, because a restored device cannot know yet whether it has one.
 */
export async function syncPersonas(
  store: StoreClient,
  keys: Readonly<Record<PersonaKind, KeyPair>>,
  options: { keep: string; isRetry: boolean },
): Promise<SyncSummary> {
  const summaries: SyncSummary[] = [];
  for (const kind of PERSONA_KINDS) {
    const identity = keys[kind];
    summaries.push(
      await store.sync({
        ...options,
        identity,
        scopes: [personaScopeOf(identity.publicKey), ...ALSO_READS[kind]],
        ...(await recognizedCircles(store, identity)),
      }),
    );
  }
  return combined(summaries);
}
