// One Quest or Muster: what it is, when and how far, how many places are taken and
// where this persona stands, then what they may do with it.
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { Timestamp } from "@astryxdesign/core/Timestamp";
import { Token } from "@astryxdesign/core/Token";
import { VStack } from "@astryxdesign/core/VStack";
import { type CraftList, craftLabel } from "../account/craftList.ts";
import { kmBetween } from "../quests/distance.ts";
import { QUEST_COPY } from "../quests/questCopy.ts";
import type { QuestItem, QuestRights } from "../store/questMessages.ts";
import type { Act } from "./ChronicleParts.tsx";
import { isoOf } from "./ChronicleThread.tsx";
import { FlagButton } from "./FlagButton.tsx";
import { QuestActions } from "./QuestActions.tsx";
import { QuestPlace } from "./QuestPlace.tsx";

const copy = QUEST_COPY;

interface CardProps {
  item: QuestItem;
  rights: QuestRights;
  list: CraftList;
  act: Act;
}

/** How far, from the persona's area cell; nothing without one. */
export function distanceText(item: QuestItem, from: string | null): string {
  return from === null
    ? copy.noDistance
    : copy.distance(kmBetween(from, item.cell));
}

function Status({ item }: { item: QuestItem }) {
  const seat = item.seat === null ? null : copy.seats[item.seat];
  return (
    <HStack gap={2} wrap="wrap" vAlign="center">
      <Token label={copy.kinds[item.kind]} size="sm" />
      {item.listed && <Token label={copy.listed} size="sm" color="blue" />}
      {item.outcome !== null && (
        <Token label={copy.closed(item.outcome)} size="sm" color="gray" />
      )}
      {item.cancelled && (
        <Token label={copy.cancelled} size="sm" color="gray" />
      )}
      {seat !== null && <Token label={seat} size="sm" color="green" />}
    </HStack>
  );
}

function Facts({ item, rights, list }: Omit<CardProps, "act">) {
  const crafts = item.crafts.map((craft) => craftLabel(list, craft));
  return (
    <VStack gap={1}>
      {item.starts !== null && (
        <HStack gap={2} wrap="wrap" vAlign="center">
          <Timestamp value={isoOf(item.starts)} format="auto" />
          {item.zone !== null && (
            <Text type="supporting">{copy.zone(item.zone)}</Text>
          )}
        </HStack>
      )}
      <Text type="supporting">{distanceText(item, rights.cell)}</Text>
      {crafts.length > 0 && <Text type="supporting">{crafts.join(", ")}</Text>}
      <Text type="supporting">
        {copy.places(item.places, item.capacity)}
        {item.waiting > 0 ? ` · ${copy.waitingCount(item.waiting)}` : ""}
      </Text>
    </VStack>
  );
}

export function QuestCard({ item, rights, list, act }: CardProps) {
  return (
    <Card>
      <VStack gap={3}>
        <Status item={item} />
        <Heading level={3}>{item.title}</Heading>
        {item.description !== "" && <Text as="p">{item.description}</Text>}
        <Facts item={item} rights={rights} list={list} />
        {item.kind === "muster" && (
          <QuestPlace item={item} rights={rights} act={act} />
        )}
        <QuestActions item={item} rights={rights} act={act} />
        {!item.isOrganizer && (
          <FlagButton at={rights} target={item.event} act={act} />
        )}
      </VStack>
    </Card>
  );
}
