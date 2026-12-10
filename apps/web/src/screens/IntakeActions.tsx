import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Selector } from "@astryxdesign/core/Selector";
import { Switch } from "@astryxdesign/core/Switch";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { URGENCIES } from "@gallants/protocol";
import { useState } from "react";
import {
  type AssessmentDraft,
  changesOf,
  draftOf,
  GALLANT_COUNTS,
  isUrgency,
} from "../intake/assessmentDraft.ts";
import { INTAKE_COPY } from "../intake/intakeCopy.ts";
import type { ReportView } from "../store/circleMessages.ts";
import { fieldError } from "./profileInputs.tsx";

const copy = INTAKE_COPY;
const URGENCY_OPTIONS = URGENCIES.map((value) => ({
  value,
  label: copy.urgency[value],
}));

interface DraftProps {
  draft: AssessmentDraft;
  onChange: (change: Partial<AssessmentDraft>) => void;
}

/** What the reporter wrote, for the Warden to put right. */
function Corrections({ draft, onChange: set }: DraftProps) {
  return (
    <>
      <TextArea
        label={copy.fields.description ?? ""}
        value={draft.description}
        onChange={(description) => set({ description })}
      />
      <TextInput
        label={copy.fields.place ?? ""}
        value={draft.place}
        onChange={(place) => set({ place })}
      />
      <TextInput
        label={copy.fields.contact ?? ""}
        value={draft.contact}
        onChange={(contact) => set({ contact })}
      />
    </>
  );
}

/** Urgency, the number of Gallants and the sensitive mark (REQ-039). */
function Marks({ draft, onChange: set }: DraftProps) {
  return (
    <>
      <Selector
        label={copy.fields.urgency ?? ""}
        options={URGENCY_OPTIONS}
        value={draft.urgency}
        onChange={(urgency) => isUrgency(urgency) && set({ urgency })}
      />
      <Selector
        label={copy.fields.gallants ?? ""}
        options={[...GALLANT_COUNTS]}
        value={draft.gallants}
        onChange={(gallants) => gallants !== null && set({ gallants })}
      />
      <Switch
        label={copy.assessment.sensitive}
        description={copy.assessment.sensitiveHint}
        value={draft.isSensitive}
        onChange={(isSensitive) => set({ isSensitive })}
      />
    </>
  );
}

interface AssessmentProps {
  report: ReportView;
  onAssess: (changes: Record<string, string>) => void;
}

/** Corrections, marks and a note, for Wardens only (ADR-022, decision 1). */
export function Assessment({ report, onAssess }: AssessmentProps) {
  const [draft, setDraft] = useState(() => draftOf(report));
  const [isEmpty, setEmpty] = useState(false);
  const set = (change: Partial<AssessmentDraft>) =>
    setDraft((now) => ({ ...now, ...change }));
  const save = () => {
    const changes = changesOf(report, draft);
    setEmpty(Object.keys(changes).length === 0);
    if (Object.keys(changes).length > 0) onAssess(changes);
  };
  const noteStatus = isEmpty
    ? { status: fieldError(copy.assessment.nothing) }
    : {};
  return (
    <VStack gap={3}>
      <Heading level={3}>{copy.assessment.heading}</Heading>
      <Corrections draft={draft} onChange={set} />
      <Marks draft={draft} onChange={set} />
      <TextArea
        label={copy.assessment.note}
        description={copy.assessment.noteHint}
        value={draft.note}
        onChange={(note) => set({ note })}
        {...noteStatus}
      />
      <HStack hAlign="end">
        <Button label={copy.assessment.save} onClick={save} />
      </HStack>
    </VStack>
  );
}

interface WrittenStepProps {
  label: string;
  missing: string;
  submit: string;
  variant?: "primary" | "destructive";
  onSubmit: (text: string) => void;
}

/** One step that needs a sentence from the Warden: a question, a referral, a reason. */
export function WrittenStep(props: WrittenStepProps) {
  const [text, setText] = useState("");
  const [showProblem, setShowProblem] = useState(false);
  const isMissing = text.trim() === "";
  const submit = () => {
    setShowProblem(true);
    if (!isMissing) props.onSubmit(text.trim());
  };
  const status =
    showProblem && isMissing ? { status: fieldError(props.missing) } : {};
  return (
    <VStack gap={2}>
      <TextInput
        label={props.label}
        value={text}
        onChange={setText}
        {...status}
      />
      <HStack hAlign="end">
        {props.variant === undefined ? (
          <Button label={props.submit} onClick={submit} />
        ) : (
          <Button
            label={props.submit}
            variant={props.variant}
            onClick={submit}
          />
        )}
      </HStack>
    </VStack>
  );
}

interface MergeProps {
  /** The Reports this one may be merged into, with a label each. */
  targets: { value: string; label: string }[];
  onMerge: (into: string) => void;
}

export function Merge({ targets, onMerge }: MergeProps) {
  const [into, setInto] = useState<string | null>(null);
  const [showProblem, setShowProblem] = useState(false);
  const merge = () => {
    setShowProblem(true);
    if (into !== null) onMerge(into);
  };
  const status =
    showProblem && into === null
      ? { status: fieldError(copy.decide.mergeMissing) }
      : {};
  return (
    <VStack gap={2}>
      <Selector
        label={copy.decide.mergeInto}
        options={targets}
        value={into}
        hasClear
        onChange={setInto}
        {...status}
      />
      <HStack hAlign="end">
        <Button label={copy.decide.merge} onClick={merge} />
      </HStack>
    </VStack>
  );
}
