// Signs one Chronicle event as the persona that may write it in that scope, with the
// audience the scope's Chronicle carries (ADR-025, decision 1), kept on the device
// first so writing works offline (REQ-099).
import {
  chronicleVisibility,
  EVENT,
  type Hex,
  type JsonObject,
  type KeyPair,
} from "@gallants/protocol";
import { randomId } from "../account/profileEvent.ts";
import {
  type CircleDeps,
  createCircleWriter,
} from "../circles/circleWriter.ts";

const DELETED = "deleted";

/** A post or comment with no words is not kept. */
export class EmptyTextError extends Error {
  constructor() {
    super("Chronicle: write something first");
    this.name = "EmptyTextError";
  }
}

export function words(body: string): string {
  const trimmed = body.trim();
  if (trimmed === "") throw new EmptyTextError();
  return trimmed;
}

type What = { type: string; entity: Hex; auth: Hex | null };

export function createChronicleWriter(deps: CircleDeps) {
  const writer = createCircleWriter(deps);

  async function keysOf(persona: Hex): Promise<KeyPair> {
    const { named, masked } = await writer.personas();
    const keys = [named, masked].find((k) => k.publicKey === persona);
    if (keys === undefined) {
      throw new Error("Chronicle: not a persona of this device");
    }
    return keys;
  }

  async function write(
    persona: Hex,
    scope: string,
    what: What,
    payload: JsonObject,
    after: number,
  ): Promise<void> {
    const visibility = chronicleVisibility(scope);
    if (visibility === null) {
      throw new Error(`Chronicle: ${scope} has no Chronicle`);
    }
    const by = await keysOf(persona);
    await writer.record(by, scope, { ...what, visibility }, payload, after);
  }

  /** Deleting is the author's redaction of every event that holds the words. */
  async function redact(persona: Hex, scope: string, ids: readonly string[]) {
    for (const target of ids) {
      const what = { type: EVENT.redacted, entity: randomId(), auth: null };
      await write(persona, scope, what, { target, reason: DELETED }, 0);
    }
  }

  return { personas: writer.personas, write, redact };
}

export type ChronicleWriter = ReturnType<typeof createChronicleWriter>;
