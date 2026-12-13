// The store worker as an in-memory stand-in, reducing events with the real protocol
// reducer, so services are tested in Node.js.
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
import type { AuditLog } from "@gallants/store";
import { auditView, exportLines } from "../../store/auditView.ts";
import { chronicleView, membersOf } from "../../store/chronicleView.ts";
import {
  type CircleSource,
  circleSummaries,
  circleView,
  recognizedChapters,
  summonedElsewhere,
} from "../../store/circleView.ts";
import { keepConsoleView } from "../../store/keepConsoleView.ts";
import { moderationView } from "../../store/moderationView.ts";
import { noticesView } from "../../store/noticeView.ts";
import { orderQueueView } from "../../store/orderQueueView.ts";
import { questsView } from "../../store/questView.ts";
import type { StoreClient } from "../../store/storeClient.ts";
import { awaitingIn } from "./memoryAwaiting.ts";
import { unredacted } from "./memoryDeparture.ts";
import { memoryNotices } from "./memoryNotices.ts";

export function sourceOf(events: readonly SignedEvent[]): CircleSource {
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

/** `now` is the clock the overview counts Deeds from. */
export function memoryStore(now: () => number) {
  const events: SignedEvent[] = [];
  const syncs: SyncCall[] = [];
  const images = new Map<string, string>();
  /** Recorded here and not yet accepted by a Keep, as the outbox holds them. */
  const pending = new Set<string>();
  /** What `GET /audit` would have served, by scope; tests fill it. */
  const auditLogs = new Map<string, AuditLog>();
  const notices = memoryNotices(events, now);
  const logOf = (scope: string): AuditLog =>
    auditLogs.get(scope) ?? { headers: [], deliveries: [], syncedAt: null };
  const client: StoreClient = {
    record: async (event) => {
      events.push(event);
      pending.add(event.id);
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
    chapters: async () => recognizedChapters(sourceOf(events)),
    circle: async (scope) =>
      circleView(sourceOf(events), scope, awaitingIn(events, pending, scope)),
    chronicle: async (personas) => {
      const source = sourceOf(events);
      const joined = membersOf(source, personas, (p) => joinedBy(events, p));
      return chronicleView(source, joined, personas);
    },
    quests: async (personas) => {
      const source = sourceOf(events);
      return questsView(
        source,
        membersOf(source, personas, (p) => joinedBy(events, p)),
      );
    },
    moderation: async (personas) => {
      const source = sourceOf(events);
      const joined = membersOf(source, personas, (p) => joinedBy(events, p));
      return moderationView(source, joined, personas, (id) => pending.has(id));
    },
    audit: async (personas) => {
      const source = sourceOf(events);
      const joined = membersOf(source, personas, (p) => joinedBy(events, p));
      return auditView(source, joined, logOf, now());
    },
    syncAudit: async () => {
      throw new Error("fake store: there is no Keep to sync the log from");
    },
    exportCircle: async (scope) => {
      const held = events.filter(
        (e) => e.header.scope === scope && e.payload !== null,
      );
      return exportLines(held.sort(compareEvents), logOf(scope).headers);
    },
    orderQueue: async (personas) => orderQueueView(sourceOf(events), personas),
    keepConsole: async (personas) =>
      keepConsoleView(sourceOf(events), personas, pending.size),
    keepStatus: async () => {
      throw new Error("fake store: there is no Keep to read the status of");
    },
    searchKeep: async () => {
      throw new Error("fake store: there is no Keep to search");
    },
    notices: async (personas) =>
      noticesView(
        {
          circles: sourceOf(events),
          joined: (p) => joinedBy(events, p),
          list: notices.list,
        },
        personas,
      ),
    readNotices: async (keys) => notices.read(keys),
    pushDevice: async () => {
      throw new Error("fake store: there is no Keep to register push with");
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
    ownPayloads: async (author) => unredacted(events, author),
    wipe: async () => {
      events.length = 0;
      pending.clear();
    },
    close: async () => {},
  };
  /** A Keep accepted everything this device recorded. */
  const accept = () => pending.clear();
  return { client, events, syncs, accept, auditLogs };
}
