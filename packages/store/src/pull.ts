// Pulling one scope from one Keep, page by page (SPEC-005, step 2).
import type { Hex, Verifier } from "@gallants/protocol";
import { claimCursor } from "./cursorReader.ts";
import { followLineage } from "./lineage.ts";
import { cursorFor, ingest } from "./log.ts";
import { awaitsAdmission, noteBaseline } from "./notices.ts";
import type { ReadModels } from "./read-models.ts";
import type { SqlDriver } from "./sql.ts";
import { restand, type Session } from "./standing.ts";
import type { Pass } from "./sync-report.ts";
import type { KeepTransport, PullPage } from "./wire.ts";

export type PullDeps = {
  db: SqlDriver;
  models: ReadModels;
  verifier: Verifier;
  now: () => number;
};

/** `awaited` is the persona whose admission this device asked for, if it did. */
type Flags = { mayRestart: boolean; baseline: boolean; awaited: Hex | null };

/**
 * Stores a page; true when it changed the session's own standing and the scope's
 * cursor was dropped for it (ADR-023, decision 16).
 */
async function take(
  deps: PullDeps,
  session: Session,
  page: PullPage,
  report: Pass,
  flags: Flags,
): Promise<boolean> {
  const { db, models } = deps;
  const verdicts = await deps.verifier.check(page.events);
  const { events, cursor } = page;
  const { result, touched, fresh } = ingest(
    db,
    { ...session, events, cursor, at: deps.now() },
    verdicts,
  );
  models.invalidate(touched);
  report.pulled.push(result);
  if (flags.baseline) noteBaseline(db, fresh, flags.awaited);
  const readers = () => models.readers(session.scope);
  if (!flags.mayRestart || !restand(db, session, fresh, readers)) return false;
  models.invalidate([session.scope]);
  return true;
}

/** `scopes` are all the scopes of this sync, re-queued when the Keep was restored. */
export async function pullScope(
  deps: PullDeps,
  transport: KeepTransport,
  scope: string,
  scopes: readonly string[],
  report: Pass,
): Promise<void> {
  const { keep, persona } = transport;
  claimCursor(deps.db, keep, scope, persona);
  // What a pull from no cursor brings is the baseline (ADR-029, decision 3), as is
  // what a restarted pull brings again once the standing changed.
  const flags: Flags = {
    mayRestart: true,
    baseline: cursorFor(deps.db, keep, scope) === null,
    awaited: awaitsAdmission(deps.db, scope, persona) ? persona : null,
  };
  // One restart a pull: a Keep serving what this device deletes must not spin it.
  for (let first = true; ; first = false) {
    const page = await transport.pull(scope, cursorFor(deps.db, keep, scope));
    if (first) {
      const followed = followLineage(deps.db, keep, page.lineage, scopes);
      if (followed.changed) {
        // The page answered a cursor from the old lineage; start over instead.
        report.replayed = followed.requeued;
        report.restart = true;
        return;
      }
    }
    const session = { keep, scope, persona };
    if (await take(deps, session, page, report, flags)) {
      flags.mayRestart = false;
      flags.baseline = true;
    } else if (!page.more) return;
  }
}
