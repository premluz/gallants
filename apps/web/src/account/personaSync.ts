import {
  type KeyPair,
  type PersonaKind,
  personaScopeOf,
} from "@gallants/protocol";
import type { SyncSummary } from "../store/messages.ts";
import type { StoreClient } from "../store/storeClient.ts";

const PERSONA_KINDS = ["masked", "named"] as const;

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
        scopes: [personaScopeOf(identity.publicKey)],
      }),
    );
  }
  return combined(summaries);
}
