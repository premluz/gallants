import {
  type KeyPair,
  ORDER_SCOPE,
  type PersonaKind,
  personaScopeOf,
} from "@gallants/protocol";
import type { SyncSummary } from "../store/messages.ts";
import type { StoreClient } from "../store/storeClient.ts";

const PERSONA_KINDS = ["masked", "named"] as const;

/**
 * The Order's scope is pulled by the persona that is a member of the Order, the one
 * the Keep serves its `members` news to (ADR-025, decision 1). Until one is, the
 * masked persona pulls it: it always exists, and the recognitions and grants that
 * make a member arrive there with the `order` audience, which says nothing about
 * who reads it. Reading the device's state again before each persona lets a member
 * admitted by the first exchange read the Order in the second.
 */
async function orderReader(
  store: StoreClient,
  keys: Readonly<Record<PersonaKind, KeyPair>>,
): Promise<string> {
  const view = await store.chronicle([
    keys.named.publicKey,
    keys.masked.publicKey,
  ]);
  const member = view.scopes.find((s) => s.scope === ORDER_SCOPE)?.persona;
  return member ?? keys.masked.publicKey;
}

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
  isLeaving: boolean,
): Promise<{ circles: string[]; left: string[] }> {
  // A device deleting its account sends to every Circle it wrote in, so that the
  // Keep settles each event, and reads none of them again (ADR-034, decision 6).
  const recognized = (await store.circles(persona.publicKey)).filter(
    (circle) => isLeaving || circle.kind !== null,
  );
  return {
    circles: recognized.map((circle) => circle.scope),
    left: recognized
      .filter((circle) => isLeaving || circle.status === "gone")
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
  options: { keep: string; isRetry: boolean; isLeaving?: boolean },
): Promise<SyncSummary> {
  const { keep, isRetry, isLeaving = false } = options;
  const summaries: SyncSummary[] = [];
  for (const kind of PERSONA_KINDS) {
    const identity = keys[kind];
    const reader = await orderReader(store, keys);
    const order = reader === identity.publicKey ? [ORDER_SCOPE] : [];
    summaries.push(
      await store.sync({
        keep,
        isRetry,
        identity,
        scopes: [personaScopeOf(identity.publicKey), ...order],
        ...(await recognizedCircles(store, identity, isLeaving)),
      }),
    );
  }
  return combined(summaries);
}
