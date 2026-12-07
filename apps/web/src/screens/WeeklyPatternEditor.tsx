import { Button } from "@astryxdesign/core/Button";
import { FormLayout } from "@astryxdesign/core/FormLayout";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { MultiSelector } from "@astryxdesign/core/MultiSelector";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { useState } from "react";
import {
  DAY_PARTS,
  orderedParts,
  WEEK_DAYS,
  type WeeklyPattern,
} from "../account/availabilityFields.ts";
import { COPY } from "../copy.ts";

const copy = COPY.availability;
const PART_OPTIONS = DAY_PARTS.map((part) => ({
  value: part,
  label: copy.parts[part],
}));

interface WeeklyPatternEditorProps {
  week: WeeklyPattern;
  onSave: (week: WeeklyPattern) => Promise<void>;
  onCancel: () => void;
}

export function WeeklyPatternEditor(props: WeeklyPatternEditorProps) {
  const { week, onSave, onCancel } = props;
  const [draft, setDraft] = useState(week);
  return (
    <VStack gap={4}>
      <Heading level={2}>{copy.weekHeading}</Heading>
      <Text>{copy.weekIntro}</Text>
      <FormLayout defaultOptionality="optional">
        {WEEK_DAYS.map((day) => (
          <MultiSelector
            key={day}
            label={copy.days[day]}
            options={PART_OPTIONS}
            placeholder={copy.notAvailable}
            triggerDisplay="labels"
            value={[...draft[day]]}
            onChange={(parts) =>
              setDraft((current) => ({
                ...current,
                [day]: orderedParts(parts),
              }))
            }
          />
        ))}
      </FormLayout>
      <HStack gap={2} hAlign="end">
        <Button label={copy.cancel} onClick={onCancel} />
        <Button
          label={copy.save}
          variant="primary"
          clickAction={() => onSave(draft)}
        />
      </HStack>
    </VStack>
  );
}
