import type { ScopeState } from "@gallants/protocol";
import { isRecord } from "./messages.ts";

/** The Order's skill list as reduced from its events, by skill key. */
export type SkillsView = ScopeState["skills"];

export function parseSkills(value: unknown): SkillsView {
  if (!isRecord(value)) {
    throw new Error("store client: the worker sent a malformed skill list");
  }
  const skills: SkillsView = {};
  for (const [key, skill] of Object.entries(value)) {
    if (!isRecord(skill) || !isRecord(skill.fields)) {
      throw new Error(`store client: skill ${key} is malformed`);
    }
    const fields: { [name: string]: string } = {};
    for (const [name, text] of Object.entries(skill.fields)) {
      if (typeof text !== "string") {
        throw new Error(
          `store client: field ${name} of skill ${key} is not text`,
        );
      }
      fields[name] = text;
    }
    skills[key] = { fields };
  }
  return skills;
}
