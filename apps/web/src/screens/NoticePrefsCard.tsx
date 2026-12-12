// Per Circle and per type: on, quiet or off (ADR-029, decision 9). Kept on the device;
// with push on, the Keep learns only which types may wake it.
import { Heading } from "@astryxdesign/core/Heading";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { NOTIFICATION_TYPES, type NotificationType } from "@gallants/protocol";
import { useState } from "react";
import { NOTICE_COPY } from "../notices/noticeCopy.ts";
import {
  type NoticePrefs,
  SETTINGS,
  settingFor,
} from "../notices/noticePrefs.ts";
import type { CircleName } from "../notices/noticeService.ts";

const copy = NOTICE_COPY.prefs;

type Props = {
  prefs: NoticePrefs;
  circles: CircleName[];
  onSave: (prefs: NoticePrefs) => void;
};

export function NoticePrefsCard({ prefs, circles, onSave }: Props) {
  const [scope, setScope] = useState(circles[0]?.scope ?? null);
  const set = (type: NotificationType, value: string) => {
    const setting = SETTINGS.find((known) => known === value);
    if (scope === null || setting === undefined) return;
    const circle = { ...prefs.byCircle[scope], [type]: setting };
    onSave({ ...prefs, byCircle: { ...prefs.byCircle, [scope]: circle } });
  };
  const options = circles.map((c) => ({ value: c.scope, label: c.name }));
  return (
    <VStack gap={3}>
      <Heading level={3}>{copy.heading}</Heading>
      <Text type="supporting">{copy.hint}</Text>
      {scope === null ? (
        <Text as="p">{copy.noCircles}</Text>
      ) : (
        <>
          <Selector
            label={copy.circle}
            options={options}
            value={scope}
            onChange={(value) => value !== null && setScope(value)}
          />
          {NOTIFICATION_TYPES.map((type) => (
            <SegmentedControl
              key={type}
              label={NOTICE_COPY.text[type]}
              value={settingFor(prefs, scope, type)}
              onChange={(value) => set(type, value)}
            >
              {SETTINGS.map((setting) => (
                <SegmentedControlItem
                  key={setting}
                  value={setting}
                  label={copy.settings[setting]}
                />
              ))}
            </SegmentedControl>
          ))}
        </>
      )}
    </VStack>
  );
}
