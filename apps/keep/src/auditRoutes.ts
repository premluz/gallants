// `GET /audit` and `GET /keep/status` (ADR-028, decisions 7 and 13).
import type { Hex } from "@gallants/protocol";
import { NotAllowed } from "./audit.ts";
import { HttpError, STATUS } from "./http-util.ts";
import type { Keep } from "./keep.ts";
import type { Sender } from "./push/senders.ts";

const AUDIT_ROUTE = "GET /audit";
const STATUS_ROUTE = "GET /keep/status";
export const ADMIN_ROUTES: ReadonlySet<string> = new Set([
  AUDIT_ROUTE,
  STATUS_ROUTE,
]);

/** What the server keeps for the Keep's status. */
export type AdminContext = {
  keep: Keep;
  sessions: { count(): number };
  /** Pushed events refused since the process started. */
  refusals: { count: number };
  version: string | null;
  /** The push channels configured, by platform (ADR-029, decision 8). */
  senders: readonly Sender[];
};

const CURSOR = /^\d+$/;

async function refusedAs403<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof NotAllowed) {
      throw new HttpError(STATUS.forbidden, error.message);
    }
    throw error;
  }
}

function auditPage(keep: Keep, url: URL, persona: Hex) {
  const scope = url.searchParams.get("scope");
  const cursor = url.searchParams.get("cursor");
  if (scope === null) {
    throw new HttpError(STATUS.badRequest, "scope is required");
  }
  if (cursor !== null && !CURSOR.test(cursor)) {
    throw new HttpError(STATUS.badRequest, "cursor is a position");
  }
  return refusedAs403(() => keep.audit.page(scope, cursor, persona));
}

export function adminRoute(
  context: AdminContext,
  where: string,
  url: URL,
  persona: Hex,
): Promise<unknown> {
  const { keep, sessions, refusals, version, senders } = context;
  if (where === AUDIT_ROUTE) return auditPage(keep, url, persona);
  const operations = {
    sessions: sessions.count(),
    refusals: refusals.count,
    version,
    senders: senders.map((sender) => sender.platform),
  };
  return refusedAs403(() => keep.audit.status(persona, operations));
}
