import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { Token } from "@astryxdesign/core/Token";
import { VStack } from "@astryxdesign/core/VStack";
import {
  AREA_FIELD,
  type Hex,
  LANGUAGES_FIELD,
  listOf,
} from "@gallants/protocol";
import { useState } from "react";
import { type CraftList, craftLabel, craftOf } from "../account/craftList.ts";
import { accountService, rosterService } from "../account/service.ts";
import { useCraftList } from "../account/useCraftList.ts";
import { CIRCLE_COPY } from "../circles/circleCopy.ts";
import {
  type CraftMark,
  craftMarks,
  filterRoster,
  NO_FILTER,
  nameOf,
  type RosterFilter,
  stewardWork,
} from "../circles/roster.ts";
import { COPY } from "../copy.ts";
import type { CircleView, RosterView } from "../store/circleMessages.ts";
import { personaLabel } from "./CircleMembers.tsx";
import { areaLabel } from "./profileInputs.tsx";
import { RosterFilters } from "./RosterFilters.tsx";

const copy = CIRCLE_COPY.roster;

type Act = (work: () => Promise<unknown>) => Promise<void>;

/** REQ-067: a regulated craft says whether a Steward has seen a credential for it. */
function craftText(list: CraftList, mark: CraftMark): string {
  const text = `${craftLabel(list, mark.craft)}: ${COPY.register.levels[mark.level]}`;
  if (mark.isConfirmed) return `${text}, ${copy.confirmed}`;
  const isRegulated = craftOf(list, mark.craft)?.isRegulated === true;
  return isRegulated ? `${text}, ${COPY.profile.unconfirmed}` : text;
}

/** The trust marks of REQ-071, as far as this Circle's events show them. */
function trustText(entry: RosterView): string {
  return [
    entry.isGallant ? copy.gallant : copy.squire,
    CIRCLE_COPY.persona[entry.visor],
    `${entry.vouches} ${CIRCLE_COPY.page.vouchers}`,
    `${entry.deeds} ${copy.deeds}`,
  ].join(" · ");
}

function CardLine({ entry, list }: { entry: RosterView; list: CraftList }) {
  const area = entry.fields[AREA_FIELD];
  const languages = listOf(entry.fields[LANGUAGES_FIELD]);
  return (
    <VStack gap={1}>
      <Text type="supporting">{trustText(entry)}</Text>
      {Object.keys(entry.fields).length === 0 && (
        <Text type="supporting">{copy.noCard}</Text>
      )}
      <HStack gap={1} wrap="wrap">
        {craftMarks(entry).map((mark) => (
          <Token key={mark.craft} label={craftText(list, mark)} size="sm" />
        ))}
        {area !== undefined && <Token label={areaLabel(area)} size="sm" />}
        {languages.length > 0 && (
          <Token label={`${copy.speaks} ${languages.join(", ")}`} size="sm" />
        )}
      </HStack>
    </VStack>
  );
}

interface RosterProps {
  view: CircleView;
  me: Hex;
  act: Act;
}

/** A Steward's confirmations for one member; nothing for anyone else. */
function StewardButtons({
  view,
  me,
  act,
  entry,
  list,
}: RosterProps & {
  entry: RosterView;
  list: CraftList;
}) {
  const isRegulated = (craft: string) =>
    craftOf(list, craft)?.isRegulated === true;
  const work = stewardWork(view, me, entry, isRegulated);
  const { scope } = view;
  return (
    <HStack gap={2} wrap="wrap" hAlign="end">
      {work.confirm.map((craft) => (
        <Button
          key={craft}
          label={copy.confirm(craftLabel(list, craft))}
          size="sm"
          onClick={() =>
            void act(() =>
              rosterService().confirmCraft(scope, entry.persona, craft),
            )
          }
        />
      ))}
      {work.withdraw.map(({ id, craft }) => (
        <Button
          key={id}
          label={copy.withdraw(craftLabel(list, craft))}
          size="sm"
          onClick={() =>
            void act(() => rosterService().withdrawConfirmation(scope, id))
          }
        />
      ))}
    </HStack>
  );
}

/** The Circle's standing members by name or alias, filtered offline (REQ-072). */
export function CircleRoster({ view, me, act }: RosterProps) {
  const { list } = useCraftList(accountService());
  const [filter, setFilter] = useState<RosterFilter>(NO_FILTER);
  const shown = filterRoster(view.roster, filter);
  return (
    <VStack gap={4}>
      <Heading level={3}>{copy.heading}</Heading>
      <Text type="supporting">{copy.intro}</Text>
      <RosterFilters
        roster={view.roster}
        list={list}
        filter={filter}
        onChange={setFilter}
      />
      {shown.length === 0 ? (
        <Text type="supporting">{copy.noMatch}</Text>
      ) : (
        <List hasDividers aria-label={copy.heading}>
          {shown.map((entry) => (
            <ListItem
              key={entry.persona}
              label={nameOf(entry) ?? personaLabel(entry.persona, me)}
              description={<CardLine entry={entry} list={list} />}
              endContent={
                <StewardButtons
                  view={view}
                  me={me}
                  act={act}
                  entry={entry}
                  list={list}
                />
              }
            />
          ))}
        </List>
      )}
    </VStack>
  );
}
