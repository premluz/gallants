import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { VStack } from "@astryxdesign/core/VStack";
import type { ReportStep } from "@gallants/protocol";
import { useState } from "react";
import { REPORT_COPY } from "../reports/reportCopy.ts";
import { useFollowedReport } from "../reports/useVisitorReport.ts";
import type { Followed } from "../reports/visitorReports.ts";
import { fieldError } from "./profileInputs.tsx";
import { ReportFeedback } from "./ReportFeedback.tsx";

const copy = REPORT_COPY.status;
/** The states a creator may still act in (ADR-021, decision 8). */
export const OPEN_STATES: ReadonlySet<string> = new Set([
  "submitted",
  "in_review",
  "needs_info",
]);

/** Feedback is taken while the Report stands qualified (ADR-023, decision 13). */
const QUALIFIED = "qualified";

function stepText(step: ReportStep): string {
  const what = copy.steps[step.type] ?? step.type;
  return step.text === null || step.text === ""
    ? what
    : `${what}: ${step.text}`;
}

export function Log({ report }: { report: Pick<Followed, "steps"> }) {
  return (
    <VStack gap={2}>
      <Heading level={3}>{copy.log}</Heading>
      <List hasDividers>
        {report.steps.map((step) => (
          <ListItem
            key={step.id}
            label={stepText(step)}
            description={new Date(step.at).toLocaleString()}
          />
        ))}
      </List>
    </VStack>
  );
}

interface ActionsProps {
  isSending: boolean;
  onAdd: (info: string) => void;
  onWithdraw: () => void;
}

export function Actions({ isSending, onAdd, onWithdraw }: ActionsProps) {
  const [info, setInfo] = useState("");
  const [showProblem, setShowProblem] = useState(false);
  const isEmpty = info.trim() === "";
  const add = () => {
    setShowProblem(true);
    if (isEmpty) return;
    onAdd(info.trim());
    setInfo("");
    setShowProblem(false);
  };
  const status =
    showProblem && isEmpty ? { status: fieldError(copy.addMissing) } : {};
  return (
    <VStack gap={3}>
      <TextArea
        label={copy.add}
        description={copy.addHint}
        value={info}
        onChange={setInfo}
        {...status}
      />
      <HStack gap={3} hAlign="between" wrap="wrap">
        <Button
          label={copy.withdraw}
          variant="destructive"
          isDisabled={isSending}
          onClick={onWithdraw}
        />
        <Button
          label={copy.addSubmit}
          variant="primary"
          isLoading={isSending}
          onClick={add}
        />
      </HStack>
    </VStack>
  );
}

const PROBLEMS = {
  not_a_code: copy.notACode,
  not_found: copy.notFound,
  offline: copy.offline,
} as const;

function Missing(props: { title: string; onRefresh: () => Promise<void> }) {
  return (
    <VStack gap={4}>
      <Heading level={2}>{copy.heading}</Heading>
      <Banner status="error" title={props.title} />
      <HStack>
        <Button label={copy.refresh} onClick={() => void props.onRefresh()} />
      </HStack>
    </VStack>
  );
}

function Refresh({ onRefresh }: { onRefresh: () => Promise<void> }) {
  return (
    <HStack>
      <Button
        label={copy.refresh}
        variant="ghost"
        onClick={() => void onRefresh()}
      />
    </HStack>
  );
}

/** The private status page (REQ-081): the code in the fragment is the reporter's key. */
export function ReportStatusPage({ code }: { code: string }) {
  const followed = useFollowedReport(code);
  const { state, action, reload } = followed;
  if (state.status === "loading") return <Spinner label={copy.loading} />;
  if (state.status !== "found") {
    return <Missing title={PROBLEMS[state.status]} onRefresh={reload} />;
  }
  const { report } = state;
  return (
    <VStack gap={4}>
      <Heading level={2}>{copy.heading}</Heading>
      <Text>
        {copy.state}: {copy.states[report.status] ?? report.status}
      </Text>
      <Log report={report} />
      {action === "failed" && (
        <Banner status="error" title={copy.actionFailed} />
      )}
      {OPEN_STATES.has(report.status) ? (
        <Actions
          isSending={action === "sending"}
          onAdd={(info) => void followed.add(info)}
          onWithdraw={() => void followed.withdraw()}
        />
      ) : null}
      {report.status === QUALIFIED ? (
        <ReportFeedback
          isSending={action === "sending"}
          onSend={(given) => void followed.feedback(given)}
        />
      ) : null}
      <Refresh onRefresh={reload} />
    </VStack>
  );
}
