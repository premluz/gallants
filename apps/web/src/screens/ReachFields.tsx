import { Selector } from "@astryxdesign/core/Selector";
import { TextInput } from "@astryxdesign/core/TextInput";
import { listOf, RADIUS_CHOICES_KM } from "@gallants/protocol";
import { COPY } from "../copy.ts";

const copy = COPY.reach;
const RADIUS_OPTIONS = RADIUS_CHOICES_KM.map((km) => ({
  value: String(km),
  label: copy.km(km),
}));

/** Language tags as typed: lower case, each once, in the order given. */
export function languagesOf(text: string): string[] {
  return [...new Set(listOf(text.toLowerCase()))];
}

export function radiusOfChoice(choice: string | null): number | null {
  const km = RADIUS_CHOICES_KM.find((option) => String(option) === choice);
  return km ?? null;
}

export interface Reach {
  /** As typed, separated by spaces. */
  languages: string;
  radius: string | null;
}

interface ReachFieldsProps extends Reach {
  onChange: (change: Partial<Reach>) => void;
}

/** What helps a Marshal match: the languages spoken and how far the member travels. */
export function ReachFields({ languages, radius, onChange }: ReachFieldsProps) {
  return (
    <>
      <TextInput
        label={copy.languages}
        description={copy.languagesHint}
        isOptional
        value={languages}
        onChange={(typed) => onChange({ languages: typed })}
      />
      <Selector
        label={copy.radius}
        description={copy.radiusHint}
        options={RADIUS_OPTIONS}
        hasClear
        isOptional
        value={radius}
        onChange={(choice) => onChange({ radius: choice })}
      />
    </>
  );
}
