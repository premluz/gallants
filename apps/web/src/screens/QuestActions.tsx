// What this device's persona may do with one Quest or Muster, offered by the same
// table the Keep enforces: publish as a Steward, join a Quest, answer a Muster, take
// its calendar file. Each step is kept on the device and sent with the next sync.
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { MUSTER_ANSWERS } from "@gallants/protocol";
import { questService } from "../account/service.ts";
import { calendarHref, musterCalendar } from "../quests/calendar.ts";
import { QUEST_COPY } from "../quests/questCopy.ts";
import type { QuestItem, QuestRights } from "../store/questMessages.ts";
import type { Act } from "./ChronicleParts.tsx";

const copy = QUEST_COPY;
const CALENDAR_FILE = "muster.ics";

interface ActionsProps {
  item: QuestItem;
  rights: QuestRights;
  act: Act;
}

function Publish({ item, rights, act }: ActionsProps) {
  const publish = (order: boolean) =>
    act(() => questService().publish(item, rights, order));
  return (
    <HStack gap={2} wrap="wrap">
      <Button label={copy.publish} onClick={() => void publish(false)} />
      {item.asked && (
        <Button
          variant="secondary"
          label={copy.publishOrder}
          onClick={() => void publish(true)}
        />
      )}
    </HStack>
  );
}

function Answer({ item, rights, act }: ActionsProps) {
  return (
    <SegmentedControl
      label={copy.answer}
      value={item.answer ?? ""}
      onChange={(value) => {
        const answer = MUSTER_ANSWERS.find((known) => known === value);
        if (answer === undefined) return;
        void act(() => questService().answer(item, rights, answer));
      }}
    >
      {MUSTER_ANSWERS.map((value) => (
        <SegmentedControlItem
          key={value}
          value={value}
          label={copy.answers[value]}
        />
      ))}
    </SegmentedControl>
  );
}

export function QuestActions({ item, rights, act }: ActionsProps) {
  const isOpen = item.outcome === null && !item.cancelled;
  if (!item.published) {
    return rights.stewardGrant === null ? null : (
      <Publish item={item} rights={rights} act={act} />
    );
  }
  const joined = item.seat !== null;
  return (
    <HStack gap={3} wrap="wrap" vAlign="end">
      {isOpen && rights.mayJoin && item.kind === "quest" && (
        <Button
          variant={joined ? "secondary" : "primary"}
          label={joined ? copy.leave : copy.join}
          onClick={() =>
            void act(() => questService().join(item, rights, !joined))
          }
        />
      )}
      {isOpen && rights.mayJoin && item.kind === "muster" && (
        <Answer item={item} rights={rights} act={act} />
      )}
      {item.kind === "muster" && item.starts !== null && (
        <Link
          href={calendarHref(musterCalendar(item, Date.now()))}
          download={CALENDAR_FILE}
        >
          {copy.calendar}
        </Link>
      )}
    </HStack>
  );
}
