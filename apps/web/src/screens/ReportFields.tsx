import { FormLayout } from "@astryxdesign/core/FormLayout";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { REPORT_SUBJECTS, REPORT_TIMES } from "@gallants/protocol";
import { useContext } from "react";
import { CraftListContext } from "../account/useCraftList.ts";
import { REPORT_COPY } from "../reports/reportCopy.ts";
import {
  isSubject,
  isTiming,
  type ProblemField,
  type ReportDraft,
} from "../reports/reportDraft.ts";
import {
  Choice,
  craftSections,
  fieldError,
  PLACE_OPTIONS,
} from "./profileInputs.tsx";

const copy = REPORT_COPY;
const KNOWS_OPTIONS = (["yes", "no", "unknown"] as const).map((value) => ({
  value,
  label: copy.knows[value],
}));

export interface ReportFieldsProps {
  draft: ReportDraft;
  /** Empty until the reporter has tried to send. */
  problems: ReadonlySet<ProblemField>;
  onChange: (change: Partial<ReportDraft>) => void;
}

/** The status a text field shows when its answer is missing. */
function problem(props: ReportFieldsProps, field: ProblemField, text: string) {
  return props.problems.has(field) ? { status: fieldError(text) } : {};
}

function WhoFields(props: ReportFieldsProps) {
  const { draft, onChange } = props;
  return (
    <>
      <SegmentedControl
        label={copy.subject}
        value={draft.subject}
        onChange={(value) => isSubject(value) && onChange({ subject: value })}
      >
        {REPORT_SUBJECTS.map((value) => (
          <SegmentedControlItem
            key={value}
            value={value}
            label={copy.subjects[value]}
          />
        ))}
      </SegmentedControl>
      {draft.subject === "other" ? (
        <Choice
          label={copy.subjectKnows}
          missing={copy.subjectKnowsMissing}
          options={KNOWS_OPTIONS}
          value={draft.subjectKnows}
          showProblems={props.problems.has("subjectKnows")}
          onChange={(subjectKnows) => onChange({ subjectKnows })}
        />
      ) : null}
    </>
  );
}

function WhatFields(props: ReportFieldsProps) {
  const { draft, onChange } = props;
  const craftList = useContext(CraftListContext);
  return (
    <>
      <Choice
        label={copy.craft}
        missing={copy.craftMissing}
        options={craftSections(craftList, [])}
        value={draft.craft}
        showProblems={props.problems.has("craft")}
        onChange={(craft) => onChange({ craft })}
      />
      <TextArea
        label={copy.description}
        description={copy.descriptionHint}
        value={draft.description}
        onChange={(description) => onChange({ description })}
        {...problem(props, "description", copy.descriptionMissing)}
      />
    </>
  );
}

function WhereFields(props: ReportFieldsProps) {
  const { draft, onChange } = props;
  return (
    <>
      <Choice
        label={copy.place}
        description={copy.placeHint}
        missing={copy.placeMissing}
        options={PLACE_OPTIONS}
        value={draft.placeId}
        showProblems={props.problems.has("placeId")}
        onChange={(placeId) => onChange({ placeId })}
      />
      <TextInput
        label={copy.address}
        autoComplete="street-address"
        value={draft.address}
        onChange={(address) => onChange({ address })}
        {...problem(props, "address", copy.addressMissing)}
      />
    </>
  );
}

function WhenFields(props: ReportFieldsProps) {
  const { draft, onChange } = props;
  return (
    <>
      <SegmentedControl
        label={copy.when}
        value={draft.when}
        onChange={(value) => isTiming(value) && onChange({ when: value })}
      >
        {REPORT_TIMES.map((value) => (
          <SegmentedControlItem
            key={value}
            value={value}
            label={copy.times[value]}
          />
        ))}
      </SegmentedControl>
      {draft.when === "now" ? null : (
        <TextInput
          label={copy.whenDetail[draft.when]}
          value={draft.whenDetail}
          onChange={(whenDetail) => onChange({ whenDetail })}
          {...problem(props, "whenDetail", copy.whenDetailMissing)}
        />
      )}
    </>
  );
}

function ContactFields(props: ReportFieldsProps) {
  const { draft, onChange } = props;
  return (
    <>
      <TextInput
        label={copy.contact}
        description={copy.contactHint}
        value={draft.contact}
        onChange={(contact) => onChange({ contact })}
        {...problem(props, "contact", copy.contactMissing)}
      />
      <TextInput
        label={copy.contactTime}
        isOptional
        value={draft.contactTime}
        onChange={(contactTime) => onChange({ contactTime })}
      />
      <TextInput
        label={copy.reporterContact}
        description={copy.reporterContactHint}
        isOptional
        value={draft.reporterContact}
        onChange={(reporterContact) => onChange({ reporterContact })}
      />
      <TextArea
        label={copy.notes}
        description={copy.notesHint}
        isOptional
        value={draft.notes}
        onChange={(notes) => onChange({ notes })}
      />
    </>
  );
}

/** The form of SPEC-008, in the order its table lists the questions. */
export function ReportFields(props: ReportFieldsProps) {
  return (
    <FormLayout defaultOptionality="required">
      <WhoFields {...props} />
      <WhatFields {...props} />
      <WhereFields {...props} />
      <WhenFields {...props} />
      <ContactFields {...props} />
    </FormLayout>
  );
}
