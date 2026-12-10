import { HStack } from "@astryxdesign/core/HStack";
import { Selector } from "@astryxdesign/core/Selector";
import { type CraftList, craftLabel } from "../account/craftList.ts";
import { CIRCLE_COPY } from "../circles/circleCopy.ts";
import { choicesOf, type RosterFilter } from "../circles/roster.ts";
import type { RosterView } from "../store/circleMessages.ts";
import { areaLabel } from "./profileInputs.tsx";

const copy = CIRCLE_COPY.roster;

interface FiltersProps {
  roster: readonly RosterView[];
  list: CraftList;
  filter: RosterFilter;
  onChange: (filter: RosterFilter) => void;
}

/** Each filter offers only what some card on the roster says (REQ-072). */
export function RosterFilters({
  roster,
  list,
  filter,
  onChange,
}: FiltersProps) {
  const choices = choicesOf(roster);
  const options = (values: string[], label: (value: string) => string) =>
    values.map((value) => ({ value, label: label(value) }));
  return (
    <HStack gap={2} wrap="wrap">
      <Selector
        hasClear
        isOptional
        label={copy.craft}
        options={options(choices.crafts, (craft) => craftLabel(list, craft))}
        value={filter.craft}
        onChange={(craft) => onChange({ ...filter, craft })}
      />
      <Selector
        hasClear
        isOptional
        label={copy.language}
        options={options(choices.languages, (language) => language)}
        value={filter.language}
        onChange={(language) => onChange({ ...filter, language })}
      />
      <Selector
        hasClear
        isOptional
        label={copy.area}
        options={options(choices.areas, areaLabel)}
        value={filter.area}
        onChange={(area) => onChange({ ...filter, area })}
      />
    </HStack>
  );
}
