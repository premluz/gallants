// A member's Report to a Chapter they belong to (REQ-075). It is signed by the persona
// that joined there and kept on the device first (REQ-046); the ordinary sync sends it,
// and the Keep asks a member for no stamp (ADR-021, decision 9).
import type { Hex, ReportForm } from "@gallants/protocol";
import { randomId } from "../account/profileEvent.ts";
import {
  type CircleDeps,
  createCircleWriter,
} from "../circles/circleWriter.ts";
import { submittedEvent } from "./reportEvents.ts";

export interface MemberReports {
  /** Returns the new Report's entity; it waits on the device until the next sync. */
  submit(scope: string, form: ReportForm): Promise<Hex>;
}

export function createMemberReports(deps: CircleDeps): MemberReports {
  const writer = createCircleWriter(deps);
  return {
    async submit(scope, form) {
      const by = await writer.actor(scope);
      const fresh = { now: deps.now(), id: randomId };
      const event = submittedEvent(by, scope, form, fresh);
      await (await deps.store()).record(event);
      return event.header.entity;
    },
  };
}
