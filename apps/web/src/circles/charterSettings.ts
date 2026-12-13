// The Charter fields a Steward edits (ADR-028, decision 10). Each is a text field of
// `charter.set`, merged last write wins per field (ADR-020, decision 4), so only what
// changed is signed. A choice field takes one of its listed values.
import {
  CHARTER_YES,
  DEED_NOTICES,
  JOIN_MODES,
  type JsonObject,
  QUESTS_DIRECT,
  RETENTION_FIELD,
  SQUIRES_POST,
} from "@gallants/protocol";

export const CHARTER_NO = "no";
const YES_NO = [CHARTER_YES, CHARTER_NO] as const;
/** Who may send this Chapter a Report (ADR-021): anyone, or its members only. */
export const INTAKE_MODES = ["public", "members"] as const;

/**
 * Days after which a closed Call loses its personal payloads (ADR-034, decision 7),
 * within the protocol's bounds. Unset, the protocol's 90 days hold.
 */
export const RETENTION_CHOICES = ["30", "60", "90", "180", "365"] as const;

export const TEXT_SETTINGS = [
  "name",
  "description",
  "rules",
  "area",
  "emergency",
] as const;

export const CHOICE_SETTINGS = {
  join: JOIN_MODES,
  intake: INTAKE_MODES,
  [SQUIRES_POST]: YES_NO,
  [DEED_NOTICES]: YES_NO,
  [QUESTS_DIRECT]: YES_NO,
  [RETENTION_FIELD]: RETENTION_CHOICES,
} as const satisfies Readonly<Record<string, readonly string[]>>;

export type TextSetting = (typeof TEXT_SETTINGS)[number];
export type ChoiceSetting = keyof typeof CHOICE_SETTINGS;
export type Choice = (typeof CHOICE_SETTINGS)[ChoiceSetting][number];

export const isChoiceSetting = (field: string): field is ChoiceSetting =>
  Object.hasOwn(CHOICE_SETTINGS, field);

export type Settings = { [field: string]: string };

export class SettingsError extends Error {
  constructor(what: string) {
    super(`Charter: ${what}`);
    this.name = "SettingsError";
  }
}

const isSetting = (field: string) =>
  TEXT_SETTINGS.some((known) => known === field) || isChoiceSetting(field);

/** The `charter.set` payload for what `draft` changes from `current`. */
export function settingsPayload(
  current: Settings,
  draft: Settings,
): JsonObject {
  const fields: { [field: string]: string } = {};
  for (const [field, raw] of Object.entries(draft)) {
    if (!isSetting(field)) throw new SettingsError(`${field} is not a setting`);
    const value = raw.trim();
    const isUnchanged = value === (current[field] ?? "");
    if (isUnchanged) continue;
    if (isChoiceSetting(field)) {
      const choices: readonly string[] = CHOICE_SETTINGS[field];
      if (!choices.includes(value)) {
        throw new SettingsError(`${field} cannot be ${value}`);
      }
    }
    fields[field] = value;
  }
  if (fields.name === "") throw new SettingsError("a Circle needs a name");
  if (Object.keys(fields).length === 0) {
    throw new SettingsError("nothing changed");
  }
  return { fields };
}
