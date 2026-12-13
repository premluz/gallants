// Who signs a Warden's step and which Reports they hold, in a Chapter or in the Order
// (ADR-022, decisions 1 and 9). A Chapter's Warden joined it and is found by that; the
// Order is joined by nobody, so its Warden is the persona whose grant there stands.
import { type Hex, type KeyPair, ORDER_SCOPE } from "@gallants/protocol";
import type {
  CircleDeps,
  createCircleWriter,
} from "../circles/circleWriter.ts";
import type { ReportView } from "../store/circleMessages.ts";

type Writer = ReturnType<typeof createCircleWriter>;

export type Desk = {
  by: KeyPair;
  /** The grant that allows `qualify_reports` here, cited by every step. */
  grant: Hex;
  reports: ReportView[];
};

export class NotAWarden extends Error {
  constructor() {
    super("Intake: no persona of yours is a Warden of the Order");
    this.name = "NotAWarden";
  }
}

async function orderDesk(deps: CircleDeps, writer: Writer): Promise<Desk> {
  const { named, masked } = await writer.personas();
  const personas = [named.publicKey, masked.publicKey];
  const { rights, reports } = await (await deps.store()).orderQueue(personas);
  if (rights === null) throw new NotAWarden();
  return {
    by: await writer.keysOf(rights.persona),
    grant: rights.grant,
    reports,
  };
}

export async function deskOf(
  deps: CircleDeps,
  writer: Writer,
  scope: string,
): Promise<Desk> {
  if (scope === ORDER_SCOPE) return orderDesk(deps, writer);
  const { by, grant } = await writer.authority(scope, "qualify_reports");
  const { reports } = await (await deps.store()).circle(scope);
  return { by, grant: grant.id, reports };
}
