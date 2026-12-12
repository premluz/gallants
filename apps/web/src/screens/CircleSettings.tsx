// A Steward edits the Charter fields that exist (ADR-028, decision 10). Only what
// changed is signed, kept on the device, and read by the Circle after the next sync.
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { VStack } from "@astryxdesign/core/VStack";
import { useState } from "react";
import { adminService } from "../account/consoleServices.ts";
import {
  CHOICE_SETTINGS,
  isChoiceSetting,
  type Settings,
  TEXT_SETTINGS,
} from "../circles/charterSettings.ts";
import { CIRCLE_COPY } from "../circles/circleCopy.ts";
import type { CircleView } from "../store/circleMessages.ts";
import type { Act } from "./ChronicleParts.tsx";

const copy = CIRCLE_COPY.settings;
const CHOICE_FIELDS = Object.keys(CHOICE_SETTINGS).filter(isChoiceSetting);

const draftOf = (charter: Settings): Settings =>
  Object.fromEntries(
    [...TEXT_SETTINGS, ...CHOICE_FIELDS].map((field) => [
      field,
      charter[field] ?? "",
    ]),
  );

interface SettingsProps {
  view: CircleView;
  act: Act;
}

export function CircleSettings({ view, act }: SettingsProps) {
  const [draft, setDraft] = useState<Settings>(() => draftOf(view.charter));
  const set = (field: string, value: string) =>
    setDraft({ ...draft, [field]: value });
  const save = () => act(() => adminService().settings(view.scope, draft));
  return (
    <VStack gap={3}>
      <Heading level={3}>{copy.heading}</Heading>
      <Text type="supporting">{copy.hint}</Text>
      {TEXT_SETTINGS.map((field) => (
        <TextArea
          key={field}
          label={copy.fields[field]}
          value={draft[field] ?? ""}
          onChange={(value) => set(field, value)}
        />
      ))}
      {CHOICE_FIELDS.map((field) => (
        <Selector
          key={field}
          label={copy.fields[field]}
          options={CHOICE_SETTINGS[field].map((value) => ({
            value,
            label: copy.choices[value],
          }))}
          value={draft[field] ?? ""}
          onChange={(value) => {
            if (value !== null) set(field, value);
          }}
        />
      ))}
      <HStack hAlign="end">
        <Button label={copy.save} onClick={() => void save()} />
      </HStack>
    </VStack>
  );
}
