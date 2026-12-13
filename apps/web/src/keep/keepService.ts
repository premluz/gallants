// The Keep console for a holder of `manage_order` (ADR-028, decisions 13 and 15).
// Recognitions and skill entries are Order events: signed, kept on the device and
// pending until the Keep accepts them. The status is read from the Keep, so it needs a
// connection; nothing else does.
import {
  EVENT,
  type Hex,
  type JsonObject,
  type KeyPair,
  ORDER_SCOPE,
} from "@gallants/protocol";
import { parseCircleCode } from "../circles/circleEvents.ts";
import {
  type CircleDeps,
  createCircleWriter,
} from "../circles/circleWriter.ts";
import type {
  KeepConsoleView,
  KeepStatus,
  OrderRights,
} from "../store/keepMessages.ts";
import { type SkillDraft, skillPayload } from "./skillEntry.ts";

export type KeepDeps = CircleDeps & { keepUrl: string };

// Every signed-in member reads recognitions and the skill list (SPEC-003).
const ORDER_VISIBILITY = "order";

export class KeepConsoleError extends Error {
  constructor(what: string) {
    super(`Keep console: ${what}`);
    this.name = "KeepConsoleError";
  }
}

export function createKeepService(deps: KeepDeps) {
  const writer = createCircleWriter(deps);

  async function view(): Promise<KeepConsoleView> {
    const { named, masked } = await writer.personas();
    return (await deps.store()).keepConsole([
      named.publicKey,
      masked.publicKey,
    ]);
  }

  async function held(): Promise<{ rights: OrderRights; by: KeyPair }> {
    const { rights } = await view();
    if (rights === null) {
      throw new KeepConsoleError("no persona of yours holds manage_order");
    }
    return { rights, by: await writer.keysOf(rights.persona) };
  }

  async function sign(type: string, payload: JsonObject): Promise<void> {
    const { rights, by } = await held();
    const what = { type, auth: rights.grant, visibility: ORDER_VISIBILITY };
    await writer.record(by, ORDER_SCOPE, what, payload);
  }

  return {
    view,
    /** The named persona's key, which the founding key grants a Seneschal to (DOC-019). */
    async personaCode(): Promise<Hex> {
      return (await writer.personas()).named.publicKey;
    },
    async status(): Promise<KeepStatus> {
      const { by } = await held();
      return (await deps.store()).keepStatus(deps.keepUrl, by);
    },
    /** Approves a founding from the code its founder handed over. */
    async recognize(code: string): Promise<Hex> {
      const circle = parseCircleCode(code);
      if (circle === null) {
        throw new KeepConsoleError("that is not a recognition code");
      }
      const { kind, foundingKey } = circle;
      await sign(EVENT.circleRecognized, { circle: foundingKey, kind });
      return foundingKey;
    },
    async setSkill(draft: SkillDraft): Promise<void> {
      await sign(EVENT.skillSet, skillPayload(draft));
    },
  };
}

export type KeepService = ReturnType<typeof createKeepService>;
