import type { SignedEvent } from "../envelope.ts";
import { isRole, type Role } from "../permissions.ts";

export function groupBy(
  events: readonly SignedEvent[],
  keyOf: (event: SignedEvent) => string | null,
): Map<string, SignedEvent[]> {
  const groups = new Map<string, SignedEvent[]>();
  for (const event of events) {
    const key = keyOf(event);
    if (key === null) continue;
    const group = groups.get(key) ?? [];
    group.push(event);
    groups.set(key, group);
  }
  return groups;
}

export function roleOf(grant: SignedEvent): Role | null {
  const role = grant.payload?.role;
  return isRole(role) ? role : null;
}

export function granteeOf(grant: SignedEvent): string | null {
  const grantee = grant.payload?.grantee;
  return typeof grantee === "string" ? grantee : null;
}
