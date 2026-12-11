// The Quest filters, kept in the address (REQ-105). Each offers only what some item on
// this device names, as the roster's filters do.
import { HStack } from "@astryxdesign/core/HStack";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { Selector } from "@astryxdesign/core/Selector";
import { Switch } from "@astryxdesign/core/Switch";
import { TextInput } from "@astryxdesign/core/TextInput";
import { LISTING_KINDS } from "@gallants/protocol";
import { type CraftList, craftLabel } from "../account/craftList.ts";
import { QUEST_COPY } from "../quests/questCopy.ts";
import {
  type QuestFilters as Filters,
  QUEST_LAYOUTS,
} from "../quests/questRoute.ts";
import type { QuestsView } from "../store/questMessages.ts";

const copy = QUEST_COPY.filters;

interface FiltersProps {
  view: QuestsView;
  list: CraftList;
  filters: Filters;
  onChange: (filters: Filters) => void;
}

export function QuestFilters({ view, list, filters, onChange }: FiltersProps) {
  const crafts = [...new Set(view.items.flatMap((item) => item.crafts))].sort();
  const set = (change: Partial<Filters>) => onChange({ ...filters, ...change });
  return (
    <HStack gap={2} wrap="wrap" vAlign="end">
      <Selector
        hasClear
        isOptional
        label={copy.kind}
        options={LISTING_KINDS.map((kind) => ({
          value: kind,
          label: QUEST_COPY.kinds[kind],
        }))}
        value={filters.kind}
        onChange={(kind) =>
          set({ kind: LISTING_KINDS.find((k) => k === kind) ?? null })
        }
      />
      <Selector
        hasClear
        isOptional
        label={copy.craft}
        options={crafts.map((craft) => ({
          value: craft,
          label: craftLabel(list, craft),
        }))}
        value={filters.craft}
        onChange={(craft) => set({ craft })}
      />
      <Selector
        hasClear
        isOptional
        label={copy.circle}
        options={view.scopes.map((s) => ({ value: s.scope, label: s.name }))}
        value={filters.circle}
        onChange={(circle) => set({ circle })}
      />
      <TextInput
        label={copy.text}
        value={filters.text}
        onChange={(text) => set({ text })}
      />
      <Switch
        label={copy.places}
        value={filters.hasPlaces}
        onChange={(hasPlaces) => set({ hasPlaces })}
      />
      <SegmentedControl
        label={QUEST_COPY.layout}
        value={filters.layout}
        onChange={(value) => {
          const layout = QUEST_LAYOUTS.find((known) => known === value);
          if (layout !== undefined) set({ layout });
        }}
      >
        {QUEST_LAYOUTS.map((value) => (
          <SegmentedControlItem
            key={value}
            value={value}
            label={QUEST_COPY.layouts[value]}
          />
        ))}
      </SegmentedControl>
    </HStack>
  );
}
