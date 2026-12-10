// What the roster shows and how its filters choose (REQ-072; ADR-023, decision 4).
// Pure, over the roster the device holds, so it works offline.
import {
  AREA_FIELD,
  type CraftLevel,
  craftsOf,
  type Hex,
  LANGUAGES_FIELD,
  listOf,
} from "@gallants/protocol";
import { ALIAS_FIELD, NAME_FIELD } from "../account/profileFields.ts";
import type {
  CircleView,
  ConfirmationView,
  RosterView,
} from "../store/circleMessages.ts";
import { can } from "./circlePermissions.ts";

export type RosterFilter = {
  craft: string | null;
  language: string | null;
  area: string | null;
};
export const NO_FILTER: RosterFilter = {
  craft: null,
  language: null,
  area: null,
};

/** The card's name, or alias for a masked member; null until a card has arrived. */
export function nameOf(entry: RosterView): string | null {
  return entry.fields[NAME_FIELD] ?? entry.fields[ALIAS_FIELD] ?? null;
}

const languagesOf = (entry: RosterView) =>
  listOf(entry.fields[LANGUAGES_FIELD]);

export function filterRoster(
  roster: readonly RosterView[],
  filter: RosterFilter,
): RosterView[] {
  const { craft, language, area } = filter;
  return roster.filter(
    (entry) =>
      (craft === null || craftsOf(entry.fields).has(craft)) &&
      (language === null || languagesOf(entry).includes(language)) &&
      (area === null || entry.fields[AREA_FIELD] === area),
  );
}

const distinct = (values: readonly string[]) => [...new Set(values)].sort();

/** What the filters offer: only what some card on this roster says. */
export function choicesOf(roster: readonly RosterView[]) {
  return {
    crafts: distinct(roster.flatMap((e) => [...craftsOf(e.fields).keys()])),
    languages: distinct(roster.flatMap(languagesOf)),
    areas: distinct(roster.flatMap((e) => e.fields[AREA_FIELD] ?? [])),
  };
}

export type CraftMark = {
  craft: string;
  level: CraftLevel;
  isConfirmed: boolean;
};

export function craftMarks(entry: RosterView): CraftMark[] {
  return [...craftsOf(entry.fields)].map(([craft, level]) => ({
    craft,
    level,
    isConfirmed: entry.confirmed.includes(craft),
  }));
}

export type StewardWork = {
  /** Regulated crafts on the card that no confirmation covers yet (REQ-067). */
  confirm: string[];
  /** This Steward's own confirmations: a redaction is its author's. */
  withdraw: ConfirmationView[];
};

export function stewardWork(
  view: CircleView,
  me: Hex,
  entry: RosterView,
  isRegulated: (craft: string) => boolean,
): StewardWork {
  if (!can(view, me, "manage_members")) return { confirm: [], withdraw: [] };
  return {
    confirm: craftMarks(entry)
      .filter((mark) => !mark.isConfirmed && isRegulated(mark.craft))
      .map((mark) => mark.craft),
    withdraw: view.confirmations.filter(
      (c) => c.member === entry.persona && c.by === me,
    ),
  };
}
