import { isRecord } from "../canonical.ts";
import type { SignedEvent } from "../envelope.ts";
import type { Action } from "../permissions.ts";
import { EVENT, readText } from "../schemas.ts";
import type { Authority } from "./authority.ts";

export type SkillState = { fields: { [name: string]: string } };

/** The one scope whose skills are the shared list (SPEC-003, entity `skill`). */
export const ORDER_SCOPE = "order";

const LISTING_ACTION: Action = "manage_order";
// The key is also the tail of a profile field name (`craft:<key>`, SPEC-007).
const SKILL_KEY = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function textFields(event: SignedEvent): [string, string][] {
  const fields = event.payload?.fields;
  if (!isRecord(fields)) return [];
  return Object.entries(fields).flatMap(([name, value]) =>
    typeof value === "string" ? [[name, value] satisfies [string, string]] : [],
  );
}

/**
 * Last write wins by authority, per field: only an author who held a role that may
 * manage the Order when writing counts. Skills are keyed by the key in the payload,
 * not by entity, so two Seneschals adding the same skill meet in one entry.
 * `ordered` must already be in protocol order.
 */
export function reduceSkills(
  ordered: readonly SignedEvent[],
  authority: Authority,
  skip: (event: SignedEvent, reason: "unauthorized" | "bad_key") => void,
): { [key: string]: SkillState } {
  const skills = new Map<string, SkillState>();
  for (const event of ordered) {
    if (event.header.type !== EVENT.skillSet) continue;
    if (!authority.allows(event, LISTING_ACTION)) {
      skip(event, "unauthorized");
      continue;
    }
    if (event.payload === null) continue;
    const key = readText(event.payload, "skill");
    if (!SKILL_KEY.test(key)) {
      skip(event, "bad_key");
      continue;
    }
    const skill = skills.get(key) ?? { fields: {} };
    skills.set(key, skill);
    for (const [name, value] of textFields(event)) skill.fields[name] = value;
  }
  return Object.fromEntries(skills);
}
