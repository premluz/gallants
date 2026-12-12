// The audit log, export and overview on the device (ADR-028, decisions 7, 12 and 14).
// The log syncs from the Keep as the persona holding `view_audit_log` and reads offline
// as it last synced; the export is built from what the device holds.
import type { CircleDeps } from "../circles/circleWriter.ts";
import { createCircleWriter } from "../circles/circleWriter.ts";
import type { AuditRights, AuditView } from "../store/auditMessages.ts";

export type AuditDeps = CircleDeps & { keepUrl: string };

export function createAuditService(deps: AuditDeps) {
  const writer = createCircleWriter(deps);
  return {
    async view(): Promise<AuditView> {
      const { named, masked } = await writer.personas();
      return (await deps.store()).audit([named.publicKey, masked.publicKey]);
    },
    /** Pages the Circle's log from the Keep; returns the headers kept. */
    async sync(rights: AuditRights): Promise<number> {
      const identity = await writer.keysOf(rights.persona);
      const store = await deps.store();
      return store.syncAudit(deps.keepUrl, identity, rights.scope);
    },
    async exportCircle(rights: AuditRights): Promise<string> {
      return (await deps.store()).exportCircle(rights.scope);
    },
  };
}

export type AuditService = ReturnType<typeof createAuditService>;
