// Quiet hours (ADR-029, decision 9; REQ-146): a daily window in this device's time, and
// whether a Summons may break it.
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { TimeInput } from "@astryxdesign/core/TimeInput";
import { createISOTimeString } from "@astryxdesign/core/utils";
import { VStack } from "@astryxdesign/core/VStack";
import { NOTICE_COPY } from "../notices/noticeCopy.ts";
import type { NoticePrefs, QuietHours } from "../notices/noticePrefs.ts";
import type { PrefsChange } from "../notices/noticeService.ts";

const copy = NOTICE_COPY.quiet;
/** Where a new window starts: a night, which the member then moves. */
export const DEFAULT_QUIET: QuietHours = { start: "22:00", end: "07:00" };
const CLOCK_DIGITS = 5;

/** Kept times are checked HH:MM when read, so a refusal here is a broken record. */
function isoTime(time: string) {
  const iso = createISOTimeString(time);
  if (iso === null) throw new Error(`quiet hours: ${time} is not a time`);
  return iso;
}

type Props = { prefs: NoticePrefs; onChange: (change: PrefsChange) => void };

export function QuietHoursCard({ prefs, onChange }: Props) {
  const quiet = prefs.quietHours;
  const setTime = (part: keyof QuietHours, value: string | undefined) => {
    if (quiet === null || value === undefined) return;
    const time = value.slice(0, CLOCK_DIGITS);
    onChange((stored) => ({
      ...stored,
      quietHours: { ...(stored.quietHours ?? quiet), [part]: time },
    }));
  };
  return (
    <VStack gap={3}>
      <Heading level={3}>{copy.heading}</Heading>
      <Text type="supporting">{copy.hint}</Text>
      <Switch
        label={copy.isOn}
        value={quiet !== null}
        onChange={(isOn) =>
          onChange((stored) => ({
            ...stored,
            quietHours: isOn ? DEFAULT_QUIET : null,
          }))
        }
      />
      {quiet !== null && (
        <HStack gap={3} wrap="wrap">
          <TimeInput
            label={copy.start}
            value={isoTime(quiet.start)}
            onChange={(value) => setTime("start", value)}
          />
          <TimeInput
            label={copy.end}
            value={isoTime(quiet.end)}
            onChange={(value) => setTime("end", value)}
          />
        </HStack>
      )}
      <Switch
        label={copy.summons}
        value={prefs.summonsBreaksQuiet}
        onChange={(summonsBreaksQuiet) =>
          onChange((stored) => ({ ...stored, summonsBreaksQuiet }))
        }
      />
    </VStack>
  );
}
