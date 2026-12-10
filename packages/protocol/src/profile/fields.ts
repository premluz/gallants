// The text fields of a profile and of a member's card that every reader must read
// alike (SPEC-007; ADR-023, decisions 1 and 2). Each craft is its own field, so
// changing one level never overwrites another.
export const CRAFT_LEVELS = ["learning", "capable", "expert"] as const;
export type CraftLevel = (typeof CRAFT_LEVELS)[number];

export const CRAFT_FIELD_PREFIX = "craft:";
export const AREA_FIELD = "area";
/** Language tags separated by spaces. */
export const LANGUAGES_FIELD = "languages";
/** How far the member travels, in kilometres; read by Marshals only. */
export const RADIUS_FIELD = "radius";
export const RADIUS_CHOICES_KM = [5, 10, 25] as const;

const LIST_SEPARATOR = /\s+/;

type Fields = { readonly [name: string]: string };

export function isCraftLevel(value: string): value is CraftLevel {
  return (CRAFT_LEVELS as readonly string[]).includes(value);
}

/** Each craft with its level; a level this version does not know is left out. */
export function craftsOf(fields: Fields): Map<string, CraftLevel> {
  const crafts = new Map<string, CraftLevel>();
  for (const [name, level] of Object.entries(fields)) {
    if (name.startsWith(CRAFT_FIELD_PREFIX) && isCraftLevel(level)) {
      crafts.set(name.slice(CRAFT_FIELD_PREFIX.length), level);
    }
  }
  return crafts;
}

/** The words of a space-separated field, such as languages or a Call's crafts. */
export function listOf(value: string | undefined): string[] {
  return (value ?? "").split(LIST_SEPARATOR).filter((word) => word !== "");
}

/** The travel radius in kilometres; null when none was given or it is not a number. */
export function radiusOf(fields: Fields): number | null {
  const radius = Number(fields[RADIUS_FIELD]);
  return fields[RADIUS_FIELD] !== undefined && radius > 0 ? radius : null;
}
