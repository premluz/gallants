// In-memory stand-ins for the vault and the store worker, so the account service is
// tested in Node.js. The fake store reduces events with the real protocol reducer.
import {
  compareEvents,
  type Hex,
  ORDER_SCOPE,
  reduceEvents,
  type SignedEvent,
} from "@gallants/protocol";
import { ROOT } from "@gallants/protocol/testing";
import type { RootSecretVault } from "../../platform/rootSecretVault.ts";
import type { StoreClient } from "../../store/storeClient.ts";
import { createAccountService } from "../accountService.ts";

export const NOW = 1_800_000_000_000;
export const KEEP_URL = "https://keep.example";

function memoryVault(): RootSecretVault {
  let secret: Hex | null = null;
  return {
    hasSecret: async () => secret !== null,
    seal: async (rootSecret) => {
      if (secret !== null) throw new Error("already holds a root secret");
      secret = rootSecret;
    },
    open: async () => {
      if (secret === null) throw new Error("holds no root secret");
      return secret;
    },
  };
}

function memoryStore() {
  const events: SignedEvent[] = [];
  const syncs: {
    keep: string;
    persona: Hex;
    scopes: string[];
    isRetry: boolean;
  }[] = [];
  const client: StoreClient = {
    record: async (event) => {
      events.push(event);
    },
    profile: async (scope, persona) =>
      reduceEvents(
        events.filter((event) => event.header.scope === scope),
        ROOT.publicKey,
      ).profiles[persona] ?? null,
    skills: async () =>
      reduceEvents(
        events.filter((event) => event.header.scope === ORDER_SCOPE),
        ROOT.publicKey,
      ).skills,
    head: async (scope, type, author) => {
      const mine = events
        .filter(({ header }) => header.scope === scope)
        .sort(compareEvents);
      const latest = mine.findLast(
        ({ header }) => header.type === type && header.author === author,
      );
      return {
        lamport: mine.at(-1)?.header.lamport ?? 0,
        latest:
          latest === undefined
            ? null
            : { id: latest.id, entity: latest.header.entity },
      };
    },
    sync: async ({ keep, identity, scopes, isRetry }) => {
      syncs.push({ keep, persona: identity.publicKey, scopes, isRetry });
      return { pushed: 0, pulled: 0, waiting: 0, failed: null };
    },
    close: async () => {},
  };
  return { client, events, syncs };
}

export function service() {
  const store = memoryStore();
  let opens = 0;
  const accounts = createAccountService({
    vault: memoryVault(),
    openStore: async () => {
      opens += 1;
      return store.client;
    },
    now: () => NOW,
    keepUrl: KEEP_URL,
  });
  return {
    accounts,
    events: store.events,
    syncs: store.syncs,
    opens: () => opens,
  };
}
