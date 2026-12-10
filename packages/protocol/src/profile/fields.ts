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

export const CARD_AUDIENCES = ["circle", "role:marshal"] as const;
export type CardAudience = (typeof CARD_AUDIENCES)[number];
/** Every availability field starts with this (`profile/availability.ts`). */
export const AVAILABILITY_FIELD_PREFIX = "availability:";

/**
 * Who reads a field of a profile or a card (SPEC-007; ADR-023, decision 1): how far
 * and when a member can help is for Marshals, the rest for the Circle.
 */
export function cardAudienceOf(field: string): CardAudience {
  const isForMarshals =
    field === RADIUS_FIELD || field.startsWith(AVAILABILITY_FIELD_PREFIX);
  return isForMarshals ? "role:marshal" : "circle";
}

export type AudienceFields = {
  audience: CardAudience;
  fields: { [name: string]: string };
};

/** A change as the events that carry it, one per audience that has a field in it. */
export function splitByAudience(fields: Fields): AudienceFields[] {
  return CARD_AUDIENCES.map((audience) => ({
    audience,
    fields: Object.fromEntries(
      Object.entries(fields).filter(
        ([name]) => cardAudienceOf(name) === audience,
      ),
    ),
  })).filter((part) => Object.keys(part.fields).length > 0);
}

const UNSET_FIELD = "";

/**
 * What to write so that a Circle's card says what the profile says (ADR-023,
 * decision 1): the fields that differ, and a field the profile lost written empty.
 * An empty profile empties the card, as on leaving.
 */
export function cardWrites(profile: Fields, card: Fields): AudienceFields[] {
  const names = new Set([...Object.keys(profile), ...Object.keys(card)]);
  const changed: { [name: string]: string } = {};
  for (const name of names) {
    const wanted = profile[name] ?? UNSET_FIELD;
    if (wanted !== (card[name] ?? UNSET_FIELD)) changed[name] = wanted;
  }
  return splitByAudience(changed);
}
