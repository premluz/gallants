// A Fellowship's Steward agrees to assist a Chapter and ends that (ADR-023, decision
// 15), as signed events kept on the device first (REQ-046).
import { EVENT, foundingKeyOf } from "@gallants/protocol";
import { parseCircleCode } from "../circles/circleEvents.ts";
import {
  type CircleDeps,
  createCircleWriter,
} from "../circles/circleWriter.ts";
import type { AssistView } from "../store/circleMessages.ts";

const ENDED = "ended";

/** The code names no Chapter other than this Circle. */
export class NotAChapterError extends Error {
  constructor() {
    super("Assist: this is not another Chapter's Circle code");
    this.name = "NotAChapterError";
  }
}

export interface AssistService {
  /** `code` is the Chapter's Circle code, as its Steward reads it on their page. */
  agree(scope: string, code: string): Promise<void>;
  /** Only the Steward who agreed ends it: nobody else may redact that event. */
  end(scope: string, assist: AssistView): Promise<void>;
}

export function createAssistService(deps: CircleDeps): AssistService {
  const writer = createCircleWriter(deps);
  return {
    async agree(scope, code) {
      const named = parseCircleCode(code);
      const isChapter =
        named?.kind === "chapter" && named.foundingKey !== foundingKeyOf(scope);
      if (named === null || !isChapter) throw new NotAChapterError();
      const what = { type: EVENT.assistAgreed, auth: null };
      const payload = { chapter: named.foundingKey };
      await writer.act(scope, "manage_members", what, payload);
    },
    async end(scope, assist) {
      const by = await writer.actor(scope);
      if (assist.by !== by.publicKey) {
        throw new Error("Assist: another Steward made this agreement");
      }
      const what = { type: EVENT.redacted, auth: null };
      const payload = { target: assist.event, reason: ENDED };
      await writer.record(by, scope, what, payload);
    },
  };
}
