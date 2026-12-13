// One push-then-pull pass of a sync (SPEC-005): push first so the Keep sees this
// device's changes, then pull each scope.
import { drainOutbox } from "./outbox.ts";
import { type PullDeps, pullScope } from "./pull.ts";
import { rejectedScopes } from "./queries.ts";
import { asError, type Pass } from "./sync-report.ts";
import type { KeepTransport } from "./wire.ts";

export async function syncPass(
  deps: PullDeps,
  transport: KeepTransport,
  scopes: readonly string[],
  pull: readonly string[],
): Promise<Pass> {
  const pushed = await drainOutbox(deps.db, transport, scopes, deps.now);
  deps.models.invalidate(rejectedScopes(deps.db));
  const report: Pass = {
    pushed,
    pulled: [],
    failed: pushed.failed,
    replayed: 0,
    restart: false,
  };
  if (pushed.failed !== null) return report;
  for (const scope of pull) {
    try {
      await pullScope(deps, transport, scope, scopes, report);
    } catch (error) {
      report.failed = asError(error);
      return report;
    }
    if (report.restart) return report;
  }
  return report;
}
