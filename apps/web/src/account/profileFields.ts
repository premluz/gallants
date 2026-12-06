// How the registration answers are written into a `profile.set` event (SPEC-007). The
// payload is a map of text fields merged last-write-wins per field, so each craft is its
// own field: changing one level later never overwrites another craft.
export const CRAFT_LEVELS = ["learning", "capable", "expert"] as const;
export type CraftLevel = (typeof CRAFT_LEVELS)[number];

export const ALIAS_FIELD = "alias";
export const AREA_FIELD = "area";
export const CRAFT_FIELD_PREFIX = "craft:";
export const ALIAS_MAX_LENGTH = 40;

export interface RegistrationInput {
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
}

export function isCraftLevel(value: string): value is CraftLevel {
  return (CRAFT_LEVELS as readonly string[]).includes(value);
}

export type AliasProblem = "empty" | "too_long";

export function aliasProblem(alias: string): AliasProblem | null {
  const trimmed = alias.trim();
  if (trimmed.length === 0) return "empty";
  if (trimmed.length > ALIAS_MAX_LENGTH) return "too_long";
  return null;
}

export function registrationFields(input: RegistrationInput): {
  [name: string]: string;
} {
  const problem = aliasProblem(input.alias);
  if (problem !== null) {
    throw new Error(`Registration: the alias is ${problem}`);
  }
  if (input.craft.length === 0 || input.cell.length === 0) {
    throw new Error("Registration: a craft and an area are required");
  }
  return {
    [ALIAS_FIELD]: input.alias.trim(),
    [AREA_FIELD]: input.cell,
    [CRAFT_FIELD_PREFIX + input.craft]: input.level,
  };
}

export function summarize(fields: {
  readonly [name: string]: string;
}): ProfileSummary {
  const alias = fields[ALIAS_FIELD];
  if (alias === undefined) {
    throw new Error("Profile: the stored profile has no alias");
  }
  const crafts = Object.entries(fields).flatMap(([name, level]) =>
    name.startsWith(CRAFT_FIELD_PREFIX) && isCraftLevel(level)
      ? [{ craft: name.slice(CRAFT_FIELD_PREFIX.length), level }]
      : [],
  );
  return { alias, cell: fields[AREA_FIELD] ?? null, crafts };
}
