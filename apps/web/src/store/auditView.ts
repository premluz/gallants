// Builds the audit log a device shows (ADR-028, decisions 7, 8 and 14): in each Circle
// where the persona holds `view_audit_log`, every header the device last synced, with
// who the Keep first delivered it to, newest first, and the overview counted from them.
// Names come from the Circle's cards; a header never carries one.
import type { Hex, SignedEvent } from "@gallants/protocol";
import type { AuditLog } from "@gallants/store";
import type { AuditEntry, AuditRights, AuditView } from "./auditMessages.ts";
import { heldGrant, type Joined } from "./chronicleRights.ts";
import { nameIn } from "./chronicleView.ts";
import type { CircleSource } from "./circleView.ts";
import { overviewOf } from "./overview.ts";

export type LogOf = (scope: string) => AuditLog;

function rightsOf(
  source: CircleSource,
  { scope, persona }: Joined,
  logOf: LogOf,
): AuditRights | null {
  const state = source.state(scope);
  const readers = source.readers(scope);
  const auditGrant = heldGrant(state, readers, persona, "view_audit_log");
  if (auditGrant === null) return null;
  const name = state.charter.name ?? "";
  return { scope, name, persona, auditGrant, syncedAt: logOf(scope).syncedAt };
}

function entriesIn(source: CircleSource, scope: string, log: AuditLog) {
  const state = source.state(scope);
  const named = (persona: Hex) => nameIn(state, persona);
  const delivered = new Map<string, AuditEntry["deliveredTo"]>();
  for (const { event, persona, at } of log.deliveries) {
    const list = delivered.get(event) ?? [];
    list.push({ persona, name: named(persona), at });
    delivered.set(event, list);
  }
  return log.headers.map(
    ({ id, header }: SignedEvent): AuditEntry => ({
      id,
      scope,
      type: header.type,
      author: header.author,
      authorName: named(header.author),
      entity: header.entity,
      createdAt: header.created_at,
      deliveredTo: delivered.get(id) ?? [],
    }),
  );
}

/** `joined` lists each Circle once, with the persona that is a member there. */
export function auditView(
  source: CircleSource,
  joined: readonly Joined[],
  logOf: LogOf,
  now: number,
): AuditView {
  const scopes = joined.flatMap((circle) => {
    const rights = rightsOf(source, circle, logOf);
    return rights === null ? [] : [rights];
  });
  const entries = scopes
    .flatMap(({ scope }) => entriesIn(source, scope, logOf(scope)))
    .sort((a, b) => b.createdAt - a.createdAt);
  const overviews = scopes.map(({ scope }) =>
    overviewOf(
      scope,
      logOf(scope).headers,
      Object.values(source.state(scope).deeds),
      now,
    ),
  );
  return { scopes, entries, overviews };
}

/** Newline-delimited JSON: events held in full, then headers not among them (decision 12). */
export function exportLines(
  readable: readonly SignedEvent[],
  headers: readonly SignedEvent[],
): string {
  const held = new Set(readable.map((event) => event.id));
  const rest = headers.filter((header) => !held.has(header.id));
  return [...readable, ...rest]
    .map((event) => JSON.stringify(event))
    .join("\n");
}
