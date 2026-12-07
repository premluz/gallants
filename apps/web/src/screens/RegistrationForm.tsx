import { Button } from "@astryxdesign/core/Button";
import { FormLayout } from "@astryxdesign/core/FormLayout";
import { HStack } from "@astryxdesign/core/HStack";
import type { PersonaKind } from "@gallants/protocol";
import { useContext, useState } from "react";
import {
  aliasProblem,
  isCraftLevel,
  type RegistrationInput,
} from "../account/profileFields.ts";
import { CraftListContext } from "../account/useCraftList.ts";
import { COPY } from "../copy.ts";
import {
  Choice,
  cellOfPlace,
  craftSections,
  DisplayNameField,
  LEVEL_OPTIONS,
  PLACE_OPTIONS,
} from "./profileInputs.tsx";

const copy = COPY.register;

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

/** Null until every answer is present; the place is reduced to its cell here. */
function inputOf(draft: RegistrationDraft): RegistrationInput | null {
  const cell = cellOfPlace(draft.placeId);
  const { craft, level } = draft;
  if (aliasProblem(draft.alias) !== null || craft === null) return null;
  if (level === null || !isCraftLevel(level) || cell === null) return null;
  return { alias: draft.alias, craft, level, cell };
}

interface FieldsProps {
  kind: PersonaKind;
  draft: RegistrationDraft;
  showProblems: boolean;
  onChange: (change: Partial<RegistrationDraft>) => void;
}

function Fields(props: FieldsProps) {
  const { kind, draft, showProblems, onChange } = props;
  const craftList = useContext(CraftListContext);
  return (
    <FormLayout defaultOptionality="required">
      <DisplayNameField
        kind={kind}
        value={draft.alias}
        showProblems={showProblems}
        onChange={(alias) => onChange({ alias })}
      />
      <Choice
        label={copy.craft}
        missing={copy.craftMissing}
        options={craftSections(craftList, [])}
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
  /** Whose first coat of arms this is: it decides what the name field asks for. */
  kind: PersonaKind;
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
        kind={props.kind}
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
