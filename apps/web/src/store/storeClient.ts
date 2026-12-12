import type { Hex, KeyPair, Listing, SignedEvent } from "@gallants/protocol";
import type { EntityHead } from "@gallants/store";
import { parseScopes } from "./assistMessages.ts";
import { type ChronicleView, parseChronicle } from "./chronicleMessages.ts";
import {
  type CircleSummary,
  type CircleView,
  parseCircle,
  parseCircles,
} from "./circleMessages.ts";
import { parseImage } from "./imageMessages.ts";
import {
  type ProfileView,
  parseHead,
  parseProfile,
  parseReply,
  parseSyncSummary,
  type StoreCall,
  type StoreRequest,
  type SyncSummary,
  UNADDRESSED,
} from "./messages.ts";
import type { ModerationView } from "./moderationMessages.ts";
import { parseModeration } from "./moderationParse.ts";
import {
  parseListings,
  parseQuests,
  type QuestsView,
} from "./questMessages.ts";
import { parseSkills, type SkillsView } from "./skillMessages.ts";

export type SyncRequest = Omit<Extract<StoreCall, { kind: "sync" }>, "kind">;

export interface StoreClient {
  /** REQ-046: kept on the device at once; syncing to a Keep comes later. */
  record(event: SignedEvent): Promise<void>;
  profile(scope: string, persona: Hex): Promise<ProfileView | null>;
  /** The Order's skill list as this device holds it; empty before the first sync. */
  skills(): Promise<SkillsView>;
  /** What the next event `author` writes for its entity of `type` needs. */
  head(scope: string, type: string, author: Hex): Promise<EntityHead>;
  /** The Circles `persona` asked to join, as this device holds them. */
  circles(persona: Hex): Promise<CircleSummary[]>;
  /** Circles the persona never joined where a Summons names them. */
  summoned(persona: Hex): Promise<string[]>;
  /** The Order's and these personas' Circles' Chronicle (ADR-025). */
  chronicle(personas: readonly Hex[]): Promise<ChronicleView>;
  /** Quests and Musters in these personas' Circles (ADR-026). */
  quests(personas: readonly Hex[]): Promise<QuestsView>;
  /** The queue, sanctions and removals in these personas' Circles (ADR-028). */
  moderation(personas: readonly Hex[]): Promise<ModerationView>;
  /** The Keep's `GET /quests` as `identity`, with the address's filters. */
  searchKeep(
    keep: string,
    identity: KeyPair,
    query: URLSearchParams,
  ): Promise<Listing[]>;
  /** A Chronicle image made here, base64 under its SHA-256, uploaded on the next sync. */
  keepImage(name: Hex, data: string): Promise<void>;
  /** From the device, else fetched from the Keep as `identity` and kept; null if neither. */
  image(name: Hex, keep: string, identity: KeyPair): Promise<string | null>;
  circle(scope: string): Promise<CircleView>;
  /**
   * One push-then-pull with the Keep, saying hello as `identity`. A Keep that cannot
   * be reached is reported in the summary, not thrown: the outbox keeps the events.
   */
  sync(request: SyncRequest): Promise<SyncSummary>;
  close(): Promise<void>;
}

export interface StoreOptions {
  filename: string;
  /** The Order's founding key, where every chain of role grants ends. */
  root: Hex;
}

type Waiting = {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
};

function connect(worker: Worker) {
  const waiting = new Map<number, Waiting>();
  let nextId = UNADDRESSED + 1;

  const failAll = (error: Error) => {
    for (const call of waiting.values()) call.reject(error);
    waiting.clear();
  };
  worker.addEventListener("message", (event) => {
    try {
      const reply = parseReply(event.data);
      const call = waiting.get(reply.id);
      if (call === undefined) {
        throw new Error(`store client: no call is waiting for ${reply.id}`);
      }
      waiting.delete(reply.id);
      if (reply.ok) call.resolve(reply.value);
      else call.reject(new Error(`Local store: ${reply.message}`));
    } catch (error) {
      failAll(error instanceof Error ? error : new Error(String(error)));
    }
  });
  worker.addEventListener("error", (event) => {
    failAll(new Error(`Local store worker failed: ${event.message}`));
  });

  return (call: StoreCall): Promise<unknown> =>
    new Promise((resolve, reject) => {
      const request: StoreRequest = { ...call, id: nextId++ };
      waiting.set(request.id, { resolve, reject });
      worker.postMessage(request);
    });
}

export async function openStoreClient(
  options: StoreOptions,
): Promise<StoreClient> {
  const worker = new Worker(new URL("./store.worker.ts", import.meta.url), {
    type: "module",
  });
  const send = connect(worker);
  try {
    await send({ kind: "open", ...options });
  } catch (error) {
    worker.terminate();
    throw error;
  }
  return {
    async record(event) {
      await send({ kind: "record", event });
    },
    async profile(scope, persona) {
      return parseProfile(await send({ kind: "profile", scope, persona }));
    },
    async skills() {
      return parseSkills(await send({ kind: "skills" }));
    },
    async head(scope, type, author) {
      return parseHead(await send({ kind: "head", scope, type, author }));
    },
    async chronicle(personas) {
      const value = await send({ kind: "chronicle", personas: [...personas] });
      return parseChronicle(value);
    },
    async quests(personas) {
      return parseQuests(
        await send({ kind: "quests", personas: [...personas] }),
      );
    },
    async moderation(personas) {
      const value = await send({ kind: "moderation", personas: [...personas] });
      return parseModeration(value);
    },
    async searchKeep(keep, identity, query) {
      const call = {
        kind: "keepQuests" as const,
        keep,
        identity,
        query: `${query}`,
      };
      return parseListings(await send(call));
    },
    async keepImage(name, data) {
      await send({ kind: "keepImage", name, data });
    },
    async image(name, keep, identity) {
      return parseImage(await send({ kind: "image", name, keep, identity }));
    },
    async summoned(persona) {
      return parseScopes(await send({ kind: "summoned", persona }));
    },
    async circles(persona) {
      return parseCircles(await send({ kind: "circles", persona }));
    },
    async circle(scope) {
      return parseCircle(await send({ kind: "circle", scope }));
    },
    async sync(request) {
      return parseSyncSummary(await send({ kind: "sync", ...request }));
    },
    async close() {
      await send({ kind: "close" });
      worker.terminate();
    },
  };
}
