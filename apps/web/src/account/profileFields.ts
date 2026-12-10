// How the registration answers are written into a `profile.set` event (SPEC-007). The
// payload is a map of text fields merged last-write-wins per field, so each craft is its
// own field: changing one level later never overwrites another craft.
import {
  AREA_FIELD,
  CRAFT_FIELD_PREFIX,
  type CraftLevel,
  isCraftLevel,
  LANGUAGES_FIELD,
  listOf,
  type PersonaKind,
  RADIUS_FIELD,
  radiusOf,
} from "@gallants/protocol";

export {
  AREA_FIELD,
  CRAFT_FIELD_PREFIX,
  CRAFT_LEVELS,
  type CraftLevel,
  isCraftLevel,
} from "@gallants/protocol";

export const ALIAS_FIELD = "alias";
export const NAME_FIELD = "name";
// What a persona is called travels under a different field on each (SPEC-007): the
// masked one has an alias, the named one a real name.
const DISPLAY_NAME_FIELD: Readonly<Record<PersonaKind, string>> = {
  masked: ALIAS_FIELD,
  named: NAME_FIELD,
};
export const ALIAS_MAX_LENGTH = 40;

export interface RegistrationInput {
  /** What the persona is called: an alias when masked, the real name when named. */
  alias: string;
  craft: string;
  level: CraftLevel;
  /** The coarse cell of the chosen place; the place itself is never stored (REQ-068). */
  cell: string;
}

export interface ProfileSummary {
  alias: string;
  cell: string | null;
  crafts: readonly { craft: string; level: CraftLevel }[];
  /** Language tags, such as `pl` (ADR-023, decision 2). */
  languages: readonly string[];
  /** How far the member travels, in kilometres; null when not said. */
  radius: number | null;
}

export type AliasProblem = "empty" | "too_long";

export function aliasProblem(alias: string): AliasProblem | null {
  const trimmed = alias.trim();
  if (trimmed.length === 0) return "empty";
  if (trimmed.length > ALIAS_MAX_LENGTH) return "too_long";
  return null;
}

export function registrationFields(
  kind: PersonaKind,
  input: RegistrationInput,
): { [name: string]: string } {
  const problem = aliasProblem(input.alias);
  if (problem !== null) {
    throw new Error(`Registration: the alias is ${problem}`);
  }
  if (input.craft.length === 0 || input.cell.length === 0) {
    throw new Error("Registration: a craft and an area are required");
  }
  return {
    [DISPLAY_NAME_FIELD[kind]]: input.alias.trim(),
    [AREA_FIELD]: input.cell,
    [CRAFT_FIELD_PREFIX + input.craft]: input.level,
  };
}

export function summarize(
  kind: PersonaKind,
  fields: { readonly [name: string]: string },
): ProfileSummary {
  const alias = fields[DISPLAY_NAME_FIELD[kind]];
  if (alias === undefined) {
    throw new Error(
      `Profile: the stored profile has no ${DISPLAY_NAME_FIELD[kind]}`,
    );
  }
  const crafts = Object.entries(fields).flatMap(([name, level]) =>
    name.startsWith(CRAFT_FIELD_PREFIX) && isCraftLevel(level)
      ? [{ craft: name.slice(CRAFT_FIELD_PREFIX.length), level }]
      : [],
  );
  return {
    alias,
    cell: fields[AREA_FIELD] ?? null,
    crafts,
    languages: listOf(fields[LANGUAGES_FIELD]),
    radius: radiusOf(fields),
  };
}

/** The coat of arms as the member wants it after an edit. */
export interface ProfileChange {
  alias: string;
  cell: string;
  crafts: readonly { craft: string; level: CraftLevel }[];
  languages: readonly string[];
  radius: number | null;
}

function fieldsOf(
  kind: PersonaKind,
  profile: ProfileSummary,
): { [name: string]: string } {
  const fields: { [name: string]: string } = {
    [DISPLAY_NAME_FIELD[kind]]: profile.alias.trim(),
  };
  if (profile.cell !== null) fields[AREA_FIELD] = profile.cell;
  for (const { craft, level } of profile.crafts) {
    fields[CRAFT_FIELD_PREFIX + craft] = level;
  }
  if (profile.languages.length > 0) {
    fields[LANGUAGES_FIELD] = profile.languages.join(LIST_SEPARATOR);
  }
  if (profile.radius !== null) fields[RADIUS_FIELD] = String(profile.radius);
  return fields;
}

function check(wanted: ProfileChange): void {
  const problem = aliasProblem(wanted.alias);
  if (problem !== null) throw new Error(`Profile: the alias is ${problem}`);
  if (wanted.crafts.length === 0 || wanted.cell.length === 0) {
    throw new Error("Profile: at least one craft and an area are required");
  }
}

// Fields merge last-write-wins and are never deleted, so a craft, the languages or the
// radius given up are written empty, which `summarize` leaves out.
const NO_LEVEL = "";
const LIST_SEPARATOR = " ";

/** Only the fields that differ, so an edit never rewrites what it did not touch. */
export function changedFields(
  kind: PersonaKind,
  current: ProfileSummary,
  wanted: ProfileChange,
): { [name: string]: string } {
  check(wanted);
  const before = fieldsOf(kind, current);
  const after = fieldsOf(kind, wanted);
  for (const name of Object.keys(before)) {
    if (!(name in after)) after[name] = NO_LEVEL;
  }
  return Object.fromEntries(
    Object.entries(after).filter(([name, value]) => before[name] !== value),
  );
}
