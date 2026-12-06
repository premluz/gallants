import { Button } from "@astryxdesign/core/Button";
import { FormLayout } from "@astryxdesign/core/FormLayout";
import { HStack } from "@astryxdesign/core/HStack";
import { Selector } from "@astryxdesign/core/Selector";
import { TextInput } from "@astryxdesign/core/TextInput";
import { AREA_PRECISION, encodeCell } from "@gallants/protocol";
import { useState } from "react";
import {
  aliasProblem,
  CRAFT_LEVELS,
  isCraftLevel,
  type RegistrationInput,
} from "../account/profileFields.ts";
import { COPY } from "../copy.ts";
import { CRAFTS, PLACES } from "../fixtures.ts";

const copy = COPY.register;
const CRAFT_OPTIONS = CRAFTS.map(({ id, label }) => ({ value: id, label }));
const PLACE_OPTIONS = PLACES.map(({ id, label }) => ({ value: id, label }));
const LEVEL_OPTIONS = CRAFT_LEVELS.map((level) => ({
  value: level,
  label: copy.levels[level],
}));
const ALIAS_MESSAGES = { empty: copy.aliasEmpty, too_long: copy.aliasTooLong };

export interface RegistrationDraft {
  alias: string;
  craft: string | null;
  level: string | null;
  placeId: string | null;
}

export const EMPTY_DRAFT: RegistrationDraft = {
  alias: "",
  craft: null,
  level: null,
  placeId: null,
};

function error(message: string) {
  return { type: "error", message } as const;
}

/** Null until every answer is present; the place is reduced to its cell here. */
function inputOf(draft: RegistrationDraft): RegistrationInput | null {
  const place = PLACES.find(({ id }) => id === draft.placeId);
  const { craft, level } = draft;
  if (aliasProblem(draft.alias) !== null || craft === null) return null;
  if (level === null || !isCraftLevel(level) || place === undefined)
    return null;
  const cell = encodeCell(place, AREA_PRECISION);
  return { alias: draft.alias, craft, level, cell };
}

interface FieldsProps {
  draft: RegistrationDraft;
  showProblems: boolean;
  onChange: (change: Partial<RegistrationDraft>) => void;
}

function AliasField({ draft, showProblems, onChange }: FieldsProps) {
  const problem = showProblems ? aliasProblem(draft.alias) : null;
  const shared = {
    label: copy.alias,
    description: copy.aliasDescription,
    value: draft.alias,
    onChange: (alias: string) => onChange({ alias }),
    autoComplete: "nickname",
  };
  return problem === null ? (
    <TextInput {...shared} />
  ) : (
    <TextInput {...shared} status={error(ALIAS_MESSAGES[problem])} />
  );
}

interface ChoiceProps {
  label: string;
  description?: string;
  missing: string;
  options: { value: string; label: string }[];
  value: string | null;
  showProblems: boolean;
  onChange: (value: string | null) => void;
}

function Choice({ missing, showProblems, description, ...rest }: ChoiceProps) {
  const shared = { ...rest, hasClear: true as const };
  const described =
    description === undefined ? shared : { ...shared, description };
  return showProblems && rest.value === null ? (
    <Selector {...described} status={error(missing)} />
  ) : (
    <Selector {...described} />
  );
}

function Fields(props: FieldsProps) {
  const { draft, showProblems, onChange } = props;
  return (
    <FormLayout defaultOptionality="required">
      <AliasField {...props} />
      <Choice
        label={copy.craft}
        missing={copy.craftMissing}
        options={CRAFT_OPTIONS}
        value={draft.craft}
        showProblems={showProblems}
        onChange={(craft) => onChange({ craft })}
      />
      <Choice
        label={copy.level}
        missing={copy.levelMissing}
        options={LEVEL_OPTIONS}
        value={draft.level}
        showProblems={showProblems}
        onChange={(level) => onChange({ level })}
      />
      <Choice
        label={copy.place}
        description={copy.placeDescription}
        missing={copy.placeMissing}
        options={PLACE_OPTIONS}
        value={draft.placeId}
        showProblems={showProblems}
        onChange={(placeId) => onChange({ placeId })}
      />
    </FormLayout>
  );
}

interface RegistrationFormProps {
  initial: RegistrationDraft;
  submitLabel: string;
  onSubmit: (input: RegistrationInput, draft: RegistrationDraft) => void;
}

export function RegistrationForm(props: RegistrationFormProps) {
  const [draft, setDraft] = useState(props.initial);
  const [showProblems, setShowProblems] = useState(false);
  const handleSubmit = () => {
    const input = inputOf(draft);
    if (input === null) setShowProblems(true);
    else props.onSubmit(input, draft);
  };
  return (
    <>
      <Fields
        draft={draft}
        showProblems={showProblems}
        onChange={(change) =>
          setDraft((current) => ({ ...current, ...change }))
        }
      />
      <HStack hAlign="end">
        <Button
          label={props.submitLabel}
          variant="primary"
          onClick={handleSubmit}
        />
      </HStack>
    </>
  );
}
