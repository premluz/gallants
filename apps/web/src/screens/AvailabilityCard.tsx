import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { DateInput } from "@astryxdesign/core/DateInput";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import {
  MetadataList,
  MetadataListItem,
} from "@astryxdesign/core/MetadataList";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import type { ISODateString } from "@astryxdesign/core/utils";
import { VStack } from "@astryxdesign/core/VStack";
import {
  type Availability,
  type AvailabilityChange,
  awayUntilOn,
  calendarDate,
  dayAfter,
  isCalendarDate,
  WEEK_DAYS,
  type WeeklyPattern,
} from "../account/availabilityFields.ts";
import { COPY } from "../copy.ts";

const copy = COPY.availability;
const PART_JOIN = ", ";
// The weekly pattern runs Monday to Sunday, so the calendar does too.
const WEEK_STARTS_ON = "mon";

function isIsoDate(value: string): value is ISODateString {
  return isCalendarDate(value);
}

function isoDate(value: string): ISODateString {
  if (!isIsoDate(value)) {
    throw new Error(`Availability: "${value}" is not a calendar date`);
  }
  return value;
}

function WeekSummary({ week }: { week: WeeklyPattern }) {
  const days = WEEK_DAYS.filter((day) => week[day].length > 0);
  if (days.length === 0) {
    return (
      <Text type="supporting" color="secondary">
        {copy.noWeek}
      </Text>
    );
  }
  return (
    <MetadataList>
      {days.map((day) => (
        <MetadataListItem key={day} label={copy.days[day]}>
          {week[day].map((part) => copy.parts[part]).join(PART_JOIN)}
        </MetadataListItem>
      ))}
    </MetadataList>
  );
}

interface AwayUntilProps {
  until: string | null;
  today: Date;
  onChange: (until: string | null) => Promise<void>;
}

function AwayUntil({ until, today, onChange }: AwayUntilProps) {
  const shared = {
    label: copy.away,
    description: copy.awayDescription,
    min: isoDate(calendarDate(dayAfter(today))),
    weekStartsOn: WEEK_STARTS_ON,
    hasClear: true,
    isOptional: true,
    changeAction: (next: ISODateString | undefined) => onChange(next ?? null),
  } as const;
  return until === null ? (
    <DateInput {...shared} />
  ) : (
    <DateInput {...shared} value={isoDate(until)} />
  );
}

interface AvailabilityCardProps {
  availability: Availability;
  /** Each switch is one action, written and kept at once (REQ-069). */
  onChange: (change: AvailabilityChange) => Promise<void>;
  onEditWeek: () => void;
}

export function AvailabilityCard(props: AvailabilityCardProps) {
  const { availability, onChange, onEditWeek } = props;
  const today = new Date();
  return (
    <Card>
      <VStack gap={4}>
        <Heading level={3}>{copy.heading}</Heading>
        <Text type="supporting" color="secondary">
          {copy.seenBy}
        </Text>
        <Switch
          label={copy.now}
          description={copy.nowDescription}
          value={availability.nowSince !== null}
          changeAction={(isOn) => onChange({ kind: "now", isOn })}
        />
        <AwayUntil
          until={awayUntilOn(availability, today)}
          today={today}
          onChange={(until) => onChange({ kind: "away", until })}
        />
        <Heading level={4}>{copy.week}</Heading>
        <WeekSummary week={availability.week} />
        <HStack hAlign="end">
          <Button label={copy.editWeek} onClick={onEditWeek} />
        </HStack>
      </VStack>
    </Card>
  );
}
