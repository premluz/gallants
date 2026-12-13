import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { REPORT_COPY } from "../reports/reportCopy.ts";
import type { ReportView } from "../store/circleMessages.ts";
import { Actions, Log, OPEN_STATES } from "./ReportStatusPage.tsx";

const copy = REPORT_COPY.status;
const own = REPORT_COPY.member;

interface MemberReportProps {
  report: ReportView;
  onAdd: (info: string) => void;
  onWithdraw: () => void;
  onBack: () => void;
}

/**
 * A member's own Report to their Chapter: its log, and while no Warden has decided,
 * a way to add to it or withdraw it (ADR-021, decision 8). Each step is kept on the
 * device first, so nothing here waits on a connection.
 */
export function MemberReport(props: MemberReportProps) {
  const { report, onAdd, onWithdraw, onBack } = props;
  return (
    <VStack gap={4}>
      <HStack>
        <Button label={own.backToYours} variant="ghost" onClick={onBack} />
      </HStack>
      <Heading level={2}>{copy.heading}</Heading>
      <Text>
        {copy.state}: {copy.states[report.status] ?? report.status}
      </Text>
      <Log report={report} />
      {OPEN_STATES.has(report.status) ? (
        <>
          <Text type="supporting">{own.own}</Text>
          <Actions isSending={false} onAdd={onAdd} onWithdraw={onWithdraw} />
        </>
      ) : null}
    </VStack>
  );
}
