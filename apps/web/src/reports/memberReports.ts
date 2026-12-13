// A member's Report to a Chapter they belong to (REQ-075). It is signed by the persona
// that joined there and kept on the device first (REQ-046); the ordinary sync sends it,
// and the Keep asks a member for no stamp (ADR-021, decision 9).
import { EVENT, type Hex, type ReportForm } from "@gallants/protocol";
import { randomId } from "../account/profileEvent.ts";
import {
  type CircleDeps,
  createCircleWriter,
} from "../circles/circleWriter.ts";
import { REPORT_STEP_VISIBILITY, submittedEvent } from "./reportEvents.ts";

export class NotYourReport extends Error {
  constructor() {
    super("Reports: this device holds no such Report of yours");
    this.name = "NotYourReport";
  }
}

export interface MemberReports {
  /** Returns the new Report's entity; it waits on the device until the next sync. */
  submit(scope: string, form: ReportForm): Promise<Hex>;
  /** An answer to a Warden, or what was forgotten (ADR-021, decision 8). */
  addInformation(scope: string, report: Hex, info: string): Promise<void>;
  withdraw(scope: string, report: Hex): Promise<void>;
}

export function createMemberReports(deps: CircleDeps): MemberReports {
  const writer = createCircleWriter(deps);

  /** One step by the Report's creator, or by whom a Report passed on names. */
  async function step(
    scope: string,
    report: Hex,
    type: string,
    payload: { info?: string },
  ): Promise<void> {
    const by = await writer.actor(scope);
    const { reports } = await (await deps.store()).circle(scope);
    const mine = reports.find((r) => r.entity === report);
    const isMine =
      mine?.creator === by.publicKey || mine?.reporter === by.publicKey;
    if (!isMine) throw new NotYourReport();
    const what = {
      type,
      auth: null,
      entity: report,
      visibility: REPORT_STEP_VISIBILITY,
    };
    await writer.record(by, scope, what, payload);
  }

  return {
    addInformation: (scope, report, info) =>
      step(scope, report, EVENT.reportInfoAdded, { info }),
    withdraw: (scope, report) => step(scope, report, EVENT.reportWithdrawn, {}),
    async submit(scope, form) {
      const by = await writer.actor(scope);
      const fresh = { now: deps.now(), id: randomId };
      const event = submittedEvent(by, scope, form, fresh);
      await (await deps.store()).record(event);
      return event.header.entity;
    },
  };
}
