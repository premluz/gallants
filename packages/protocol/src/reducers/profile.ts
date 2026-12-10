import { isRecord } from "../canonical.ts";
import { foundingKeyOf } from "../circles/scope.ts";
import type { SignedEvent } from "../envelope.ts";
import { EVENT } from "../schemas.ts";

export type ProfileState = {
  fields: { [name: string]: string };
  removed: boolean;
};

const PERSONA_SCOPE_PREFIX = "persona:";

/** The scope a persona's own events live in, its profile first of all. */
export function personaScopeOf(publicKey: string): string {
  return PERSONA_SCOPE_PREFIX + publicKey;
}

/** The text entries of a `fields` map; anything else in it is ignored. */
export function textFields(event: SignedEvent): [string, string][] {
  const fields = event.payload?.fields;
  if (!isRecord(fields)) return [];
  return Object.entries(fields).flatMap(([name, value]) =>
    typeof value === "string" ? [[name, value] satisfies [string, string]] : [],
  );
}

/**
 * Single writer, per-field last write wins. `ordered` must already be in protocol
 * order. A profile whose every event was redacted is "removed".
 */
export function reduceProfiles(
  ordered: readonly SignedEvent[],
  skip: (event: SignedEvent, reason: "not_owner") => void,
): { [persona: string]: ProfileState } {
  const profiles = new Map<string, ProfileState>();
  const readable = new Set<string>();
  for (const event of ordered) {
    if (event.header.type !== EVENT.profileSet) continue;
    const { author, scope } = event.header;
    // In a Circle the same event is a member's card (ADR-023, decision 1).
    if (foundingKeyOf(scope) !== null) continue;
    if (scope !== personaScopeOf(author)) {
      skip(event, "not_owner");
      continue;
    }
    const profile = profiles.get(author) ?? { fields: {}, removed: false };
    profiles.set(author, profile);
    if (event.payload === null) continue;
    readable.add(author);
    for (const [name, value] of textFields(event)) profile.fields[name] = value;
  }
  for (const [persona, profile] of profiles) {
    profile.removed = !readable.has(persona);
  }
  return Object.fromEntries(profiles);
}
