// One entry of the Order's skill list as a Seneschal writes it (SPEC-007, ADR-028
// decision 13): a `skill.set` whose fields the device's craft list reads. An entry
// without a group is a group.
import { isSkillKey, type JsonObject } from "@gallants/protocol";
import { FIELD, YES } from "../account/craftList.ts";

export type SkillDraft = {
  key: string;
  label: string;
  group: string;
  isRegulated: boolean;
  isRetired: boolean;
};

export const EMPTY_SKILL: SkillDraft = {
  key: "",
  label: "",
  group: "",
  isRegulated: false,
  isRetired: false,
};

export class SkillError extends Error {
  constructor(what: string) {
    super(`Skill list: ${what}`);
    this.name = "SkillError";
  }
}

const yesOrEmpty = (isSet: boolean) => (isSet ? YES : "");

/** The `skill.set` payload, or a SkillError naming what is wrong. */
export function skillPayload(draft: SkillDraft): JsonObject {
  const key = draft.key.trim();
  const label = draft.label.trim();
  const group = draft.group.trim();
  if (!isSkillKey(key)) {
    throw new SkillError(`"${key}" is not a key: lower case words and hyphens`);
  }
  if (label === "") throw new SkillError("an entry needs a label");
  if (group !== "" && !isSkillKey(group)) {
    throw new SkillError(`"${group}" is not a group's key`);
  }
  return {
    skill: key,
    fields: {
      [FIELD.label]: label,
      [FIELD.group]: group,
      [FIELD.regulated]: yesOrEmpty(draft.isRegulated),
      [FIELD.retired]: yesOrEmpty(draft.isRetired),
    },
  };
}
