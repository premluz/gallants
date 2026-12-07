// The inputs and lookups the registration form and the coat of arms editor share.
import { Selector } from "@astryxdesign/core/Selector";
import { TextInput } from "@astryxdesign/core/TextInput";
import {
  AREA_PRECISION,
  encodeCell,
  type PersonaKind,
} from "@gallants/protocol";
import { aliasProblem, CRAFT_LEVELS } from "../account/profileFields.ts";
import { COPY } from "../copy.ts";
import { CRAFT_GROUPS, CRAFTS, PLACES } from "../fixtures.ts";

const copy = COPY.register;
// What a persona is called: an alias under the visor, the real name with it up.
const DISPLAY_NAME = {
  masked: {
    label: copy.alias,
    description: copy.aliasDescription,
    autoComplete: "nickname",
    messages: { empty: copy.aliasEmpty, too_long: copy.aliasTooLong },
  },
  named: {
    label: copy.name,
    description: copy.nameDescription,
    autoComplete: "name",
    messages: { empty: copy.nameEmpty, too_long: copy.aliasTooLong },
  },
} as const;

type Option = { value: string; label: string };

export const PLACE_OPTIONS: Option[] = PLACES.map(({ id, label }) => ({
  value: id,
  label,
}));
export const LEVEL_OPTIONS: Option[] = CRAFT_LEVELS.map((level) => ({
  value: level,
  label: copy.levels[level],
}));

/** The Order's crafts by group, without the ones in `held`. */
export function craftSections(held: readonly string[]) {
  return CRAFT_GROUPS.map((group) => ({
    type: "section" as const,
    title: group.label,
    options: CRAFTS.filter(
      (craft) => craft.group === group.id && !held.includes(craft.id),
    ).map(({ id, label }) => ({ value: id, label })),
  })).filter((section) => section.options.length > 0);
}

export function craftLabel(id: string): string {
  return CRAFTS.find((craft) => craft.id === id)?.label ?? id;
}

/** The place is reduced to its coarse cell on the device (REQ-068). */
export function cellOfPlace(placeId: string | null): string | null {
  const place = PLACES.find(({ id }) => id === placeId);
  return place === undefined ? null : encodeCell(place, AREA_PRECISION);
}

/** Only the cell is stored, so a cell shared by two listed places gives the first. */
export function placeOfCell(cell: string | null): string | null {
  return PLACES.find(({ id }) => cellOfPlace(id) === cell)?.id ?? null;
}

export function areaLabel(cell: string): string {
  const placeId = placeOfCell(cell);
  return PLACES.find(({ id }) => id === placeId)?.label ?? cell;
}

export function fieldError(message: string) {
  return { type: "error", message } as const;
}

interface DisplayNameFieldProps {
  kind: PersonaKind;
  value: string;
  showProblems: boolean;
  onChange: (alias: string) => void;
}

export function DisplayNameField(props: DisplayNameFieldProps) {
  const { kind, value, showProblems, onChange } = props;
  const { messages, ...texts } = DISPLAY_NAME[kind];
  const problem = showProblems ? aliasProblem(value) : null;
  const shared = { ...texts, value, onChange };
  return problem === null ? (
    <TextInput {...shared} />
  ) : (
    <TextInput {...shared} status={fieldError(messages[problem])} />
  );
}

interface ChoiceProps {
  label: string;
  description?: string;
  missing: string;
  options: Parameters<typeof Selector>[0]["options"];
  value: string | null;
  showProblems: boolean;
  onChange: (value: string | null) => void;
}

/** A required single choice that names what is missing once problems are shown. */
export function Choice(props: ChoiceProps) {
  const { missing, showProblems, description, ...rest } = props;
  const shared = { ...rest, hasClear: true as const };
  const described =
    description === undefined ? shared : { ...shared, description };
  return showProblems && rest.value === null ? (
    <Selector {...described} status={fieldError(missing)} />
  ) : (
    <Selector {...described} />
  );
}
