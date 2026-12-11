// In-memory stand-ins for the vault and the store worker, so the account service is
// tested in Node.js. The fake store reduces events with the real protocol reducer.
import {
  compareEvents,
  EVENT,
  type Hex,
  ORDER_SCOPE,
  reduceEvents,
  type SignedEvent,
  scopeReaders,
} from "@gallants/protocol";
import { ROOT } from "@gallants/protocol/testing";
import { createChronicleService } from "../../chronicle/chronicleService.ts";
import { createCircleService } from "../../circles/circleService.ts";
import { createRosterService } from "../../circles/rosterService.ts";
import { createAssistService } from "../../dispatch/assistService.ts";
import { createDispatchService } from "../../dispatch/dispatchService.ts";
import { createIntakeService } from "../../intake/intakeService.ts";
import type { RootSecretVault } from "../../platform/rootSecretVault.ts";
import { createMemberReports } from "../../reports/memberReports.ts";
import { chronicleView, membersOf } from "../../store/chronicleView.ts";
import {
  type CircleSource,
  circleSummaries,
  circleView,
  summonedElsewhere,
} from "../../store/circleView.ts";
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

function sourceOf(events: readonly SignedEvent[]): CircleSource {
  const inScope = (scope: string) =>
    events.filter((event) => event.header.scope === scope);
  return {
    state: (scope) => reduceEvents(inScope(scope), ROOT.publicKey),
    readers: (scope) => scopeReaders(inScope(scope), scope, ROOT.publicKey),
    order: () => reduceEvents(inScope(ORDER_SCOPE), ROOT.publicKey),
    holding: (type) => [
      ...new Set(
        events
          .filter((event) => event.header.type === type)
          .map((event) => event.header.scope),
      ),
    ],
  };
}

function joinedBy(events: readonly SignedEvent[], persona: Hex): string[] {
  const scopes = events
    .filter(
      ({ header }) =>
        header.type === EVENT.membershipJoined && header.author === persona,
    )
    .map(({ header }) => header.scope);
  return [...new Set(scopes)].sort();
}

/** Events this device would push and pull, and the Circles it was asked to follow. */
export type SyncCall = {
  keep: string;
  persona: Hex;
  scopes: string[];
  circles: string[];
  left: string[];
  isRetry: boolean;
};

function memoryStore() {
  const events: SignedEvent[] = [];
  const syncs: SyncCall[] = [];
  const images = new Map<string, string>();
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
    circles: async (persona) =>
      circleSummaries(sourceOf(events), persona, joinedBy(events, persona)),
    summoned: async (persona) =>
      summonedElsewhere(sourceOf(events), persona, joinedBy(events, persona)),
    circle: async (scope) => circleView(sourceOf(events), scope),
    chronicle: async (personas) => {
      const source = sourceOf(events);
      const joined = membersOf(source, personas, (p) => joinedBy(events, p));
      return chronicleView(source, joined, personas);
    },
    keepImage: async (name, data) => {
      images.set(name, data);
    },
    image: async (name) => images.get(name) ?? null,
    sync: async ({ keep, identity, scopes, circles, left, isRetry }) => {
      syncs.push({
        keep,
        persona: identity.publicKey,
        scopes,
        circles,
        left,
        isRetry,
      });
      return { pushed: 0, pulled: 0, waiting: 0, failed: null };
    },
    close: async () => {},
  };
  return { client, events, syncs };
}

export function service() {
  const store = memoryStore();
  const vault = memoryVault();
  let opens = 0;
  const accounts = createAccountService({
    vault,
    openStore: async () => {
      opens += 1;
      return store.client;
    },
    now: () => NOW,
    keepUrl: KEEP_URL,
    followUp: async () =>
      (await roster.syncCards()) + (await dispatch.settle()),
  });
  const circles = createCircleService({
    vault,
    store: async () => store.client,
    now: () => NOW,
  });
  const shared = { vault, store: async () => store.client, now: () => NOW };
  const roster = createRosterService(shared);
  const reports = createMemberReports(shared);
  const intake = createIntakeService(shared);
  const dispatch = createDispatchService(shared);
  const assists = createAssistService(shared);
  const chronicle = createChronicleService({ ...shared, keepUrl: KEEP_URL });
  return {
    assists,
    chronicle,
    accounts,
    circles,
    reports,
    intake,
    dispatch,
    roster,
    events: store.events,
    syncs: store.syncs,
    opens: () => opens,
  };
}
