// The worker's side of the audit log (ADR-028, decisions 7, 12 and 14). A sync pages
// the Circle's headers from the Keep as the persona holding `view_audit_log`; the view
// and the export read what the device kept.
import type { Hex, KeyPair } from "@gallants/protocol";
import type { HttpTransport, LocalStore } from "@gallants/store";
import type { AuditCall } from "./auditCalls.ts";
import { auditView, exportLines } from "./auditView.ts";
import type { Joined } from "./chronicleRights.ts";
import type { CircleSource } from "./circleView.ts";

export type AuditDeps = {
  store: LocalStore;
  source: CircleSource;
  joined: (personas: readonly Hex[]) => Joined[];
  transportFor: (keep: string, identity: KeyPair) => HttpTransport;
  now: number;
};

export async function answerAudit(
  deps: AuditDeps,
  call: AuditCall,
): Promise<unknown> {
  const audit = deps.store.audit();
  if (call.kind === "auditSync") {
    return audit.sync(deps.transportFor(call.keep, call.identity), call.scope);
  }
  if (call.kind === "export") {
    return exportLines(
      audit.readable(call.scope),
      audit.log(call.scope).headers,
    );
  }
  return auditView(
    deps.source,
    deps.joined(call.personas),
    (scope) => audit.log(scope),
    deps.now,
  );
}
