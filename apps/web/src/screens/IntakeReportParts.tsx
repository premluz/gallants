import { Heading } from "@astryxdesign/core/Heading";
import { List, ListItem } from "@astryxdesign/core/List";
import {
  MetadataList,
  MetadataListItem,
} from "@astryxdesign/core/MetadataList";
import { VStack } from "@astryxdesign/core/VStack";
import type { Hex, ReportStep } from "@gallants/protocol";
import { useContext } from "react";
import { craftLabel } from "../account/craftList.ts";
import { CraftListContext } from "../account/useCraftList.ts";
import { INTAKE_COPY } from "../intake/intakeCopy.ts";
import type { ReportView } from "../store/circleMessages.ts";

const copy = INTAKE_COPY;
const SHOWN_KEY = 8;
/** The order a Warden reads a Report in; fields it lacks are left out. */
const FIELD_ORDER = [
  "description",
  "craft",
  "crafts",
  "gallants",
  "urgency",
  "sensitive",
  "place",
  "when",
  "when_detail",
  "contact",
  "contact_time",
  "subject",
  "subject_knows",
  "reporter_contact",
  "notes",
] as const;

export function reportTitle(report: ReportView): string {
  return report.fields.description ?? report.entity;
}

/** What was reported, with Wardens' corrections and marks laid over it. */
export function Fields({ report }: { report: ReportView }) {
  const crafts = useContext(CraftListContext);
  const shown = (field: string, value: string) =>
    field === "craft" ? craftLabel(crafts, value) : value;
  return (
    <MetadataList>
      {FIELD_ORDER.flatMap((field) => {
        const value = report.fields[field];
        if (value === undefined || value === "") return [];
        return [
          <MetadataListItem key={field} label={copy.fields[field] ?? field}>
            {shown(field, value)}
          </MetadataListItem>,
        ];
      })}
    </MetadataList>
  );
}

function stepText(step: ReportStep): string {
  const what = copy.steps[step.type] ?? step.type;
  if (step.changes !== null) {
    const changed = Object.entries(step.changes).map(
      ([field, value]) => `${copy.fields[field] ?? field}: ${value}`,
    );
    return `${what}. ${changed.join("; ")}`;
  }
  return step.text === null || step.text === ""
    ? what
    : `${what}: ${step.text}`;
}

/** Every step with who took it and when (REQ-078). */
export function Log({ report, me }: { report: ReportView; me: Hex }) {
  const who = (author: string) =>
    author === me ? copy.you : `${author.slice(0, SHOWN_KEY)}…`;
  return (
    <VStack gap={2}>
      <Heading level={3}>{copy.log}</Heading>
      <List hasDividers>
        {report.steps.map((step) => (
          <ListItem
            key={step.id}
            label={stepText(step)}
            description={`${who(step.author)} · ${new Date(step.at).toLocaleString()}`}
          />
        ))}
      </List>
    </VStack>
  );
}
