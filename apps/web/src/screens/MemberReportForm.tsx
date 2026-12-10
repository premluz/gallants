import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { ReportForm } from "@gallants/protocol";
import { useState } from "react";
import { REPORT_COPY } from "../reports/reportCopy.ts";
import {
  EMPTY_REPORT,
  formOf,
  type ProblemField,
  problemsOf,
} from "../reports/reportDraft.ts";
import { cellOfPlace } from "./profileInputs.tsx";
import { ReportFields } from "./ReportFields.tsx";
import { ReportNotices } from "./ReportNotices.tsx";

const copy = REPORT_COPY.member;
const NO_PROBLEMS: ReadonlySet<ProblemField> = new Set();

interface MemberReportFormProps {
  chapter: string;
  /** The Charter's emergency number, or empty. */
  emergency: string;
  onSubmit: (form: ReportForm) => void;
  onCancel: () => void;
}

/** A member's Report to their own Chapter (REQ-075): written offline, sent on sync. */
export function MemberReportForm(props: MemberReportFormProps) {
  const [draft, setDraft] = useState(EMPTY_REPORT);
  const [showProblems, setShowProblems] = useState(false);
  const handleSave = () => {
    setShowProblems(true);
    const form = formOf(draft, cellOfPlace(draft.placeId));
    if (form !== null) props.onSubmit(form);
  };
  return (
    <VStack gap={4}>
      <HStack>
        <Button label={copy.cancel} variant="ghost" onClick={props.onCancel} />
      </HStack>
      <Heading level={2}>{copy.heading(props.chapter)}</Heading>
      <Text>{copy.intro}</Text>
      <ReportNotices emergency={props.emergency} />
      <ReportFields
        draft={draft}
        problems={showProblems ? problemsOf(draft) : NO_PROBLEMS}
        onChange={(change) =>
          setDraft((current) => ({ ...current, ...change }))
        }
      />
      <HStack hAlign="end">
        <Button label={copy.submit} variant="primary" onClick={handleSave} />
      </HStack>
    </VStack>
  );
}
