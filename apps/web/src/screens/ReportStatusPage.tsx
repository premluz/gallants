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

const copy = REPORT_COPY.status;
/** The states a creator may still act in (ADR-021, decision 8). */
const OPEN_STATES: ReadonlySet<string> = new Set([
  "submitted",
  "in_review",
  "needs_info",
]);

function stepText(step: ReportStep): string {
  const what = copy.steps[step.type] ?? step.type;
  return step.text === null || step.text === ""
    ? what
    : `${what}: ${step.text}`;
}

function Log({ report }: { report: Followed }) {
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

function Actions({ isSending, onAdd, onWithdraw }: ActionsProps) {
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

/** The private status page (REQ-081): the code in the fragment is the reporter's key. */
export function ReportStatusPage({ code }: { code: string }) {
  const { state, action, reload, add, withdraw } = useFollowedReport(code);
  if (state.status === "loading") return <Spinner label={copy.loading} />;
  if (state.status !== "found") {
    return (
      <VStack gap={4}>
        <Heading level={2}>{copy.heading}</Heading>
        <Banner status="error" title={PROBLEMS[state.status]} />
        <HStack>
          <Button label={copy.refresh} onClick={() => void reload()} />
        </HStack>
      </VStack>
    );
  }
  const { report } = state;
  return (
    <VStack gap={4}>
      <Heading level={2}>{copy.heading}</Heading>
      <Text>
        {copy.state}: {copy.states[report.status] ?? report.status}
      </Text>
      <Log report={report} />
      {action === "failed" ? (
        <Banner status="error" title={copy.actionFailed} />
      ) : null}
      {OPEN_STATES.has(report.status) ? (
        <Actions
          isSending={action === "sending"}
          onAdd={(info) => void add(info)}
          onWithdraw={() => void withdraw()}
        />
      ) : null}
      <HStack>
        <Button
          label={copy.refresh}
          variant="ghost"
          onClick={() => void reload()}
        />
      </HStack>
    </VStack>
  );
}
