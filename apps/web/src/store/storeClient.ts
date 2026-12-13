import type { Hex } from "@gallants/protocol";
import { parseScopes } from "./assistMessages.ts";
import { parseAudit } from "./auditMessages.ts";
import { parseChronicle } from "./chronicleMessages.ts";
import { parseCircle, parseCircles } from "./circleMessages.ts";
import { parseOwnPayloads } from "./departureCalls.ts";
import { parseImage } from "./imageMessages.ts";
import {
  parseKeepConsole,
  parseKeepStatus,
  parseOrderQueue,
} from "./keepMessages.ts";
import {
  parseHead,
  parseProfile,
  parseReply,
  parseSyncSummary,
  type StoreCall,
  type StoreRequest,
  UNADDRESSED,
} from "./messages.ts";
import { parseModeration } from "./moderationParse.ts";
import { parseNotices } from "./noticeMessages.ts";
import { parseListings, parseQuests } from "./questMessages.ts";
import { parseSkills } from "./skillMessages.ts";
import type { StoreClient } from "./storeApi.ts";

export type { StoreClient, SyncRequest } from "./storeApi.ts";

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
    async audit(personas) {
      return parseAudit(await send({ kind: "audit", personas: [...personas] }));
    },
    async syncAudit(keep, identity, scope) {
      const kept = await send({ kind: "auditSync", keep, identity, scope });
      if (typeof kept !== "number") throw new Error("malformed audit sync");
      return kept;
    },
    async exportCircle(scope) {
      const lines = await send({ kind: "export", scope });
      if (typeof lines !== "string") throw new Error("malformed export");
      return lines;
    },
    async keepConsole(personas) {
      const call = { kind: "keepConsole" as const, personas: [...personas] };
      return parseKeepConsole(await send(call));
    },
    async orderQueue(personas) {
      const call = { kind: "orderQueue" as const, personas: [...personas] };
      return parseOrderQueue(await send(call));
    },
    async keepStatus(keep, identity) {
      return parseKeepStatus(
        await send({ kind: "keepStatus", keep, identity }),
      );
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
    async notices(personas) {
      return parseNotices(
        await send({ kind: "notices", personas: [...personas] }),
      );
    },
    async readNotices(keys) {
      await send({ kind: "readNotices", keys: [...keys] });
    },
    async pushDevice(keep, identity, how) {
      return send({ kind: "pushDevice", keep, identity, ...how });
    },
    async summoned(persona) {
      return parseScopes(await send({ kind: "summoned", persona }));
    },
    async chapters() {
      return parseScopes(await send({ kind: "chapters" }));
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
    async ownPayloads(author) {
      return parseOwnPayloads(await send({ kind: "ownPayloads", author }));
    },
    async wipe() {
      await send({ kind: "wipe" });
      worker.terminate();
    },
    async close() {
      await send({ kind: "close" });
      worker.terminate();
    },
  };
}
