import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { Hex } from "@gallants/protocol";
import { REPORT_COPY } from "../reports/reportCopy.ts";
import type { CircleView, ReportView } from "../store/circleMessages.ts";

const copy = REPORT_COPY.member;
const { states } = REPORT_COPY.status;

/** A Chapter takes Reports from the people it has admitted (ADR-021, decision 9). */
export function mayReportTo(view: CircleView, me: Hex): boolean {
  const mine = view.members.find((member) => member.persona === me);
  return view.kind === "chapter" && mine?.status === "member";
}

function stateText(report: ReportView): string {
  if (report.status === "submitted") return copy.written;
  return states[report.status] ?? report.status;
}

interface CircleReportsProps {
  view: CircleView;
  me: Hex;
  onReport: () => void;
}

/** The member's own Reports to this Chapter, and the way into a new one. */
export function CircleReports({ view, me, onReport }: CircleReportsProps) {
  const mine = view.reports.filter((report) => report.creator === me);
  return (
    <VStack gap={2}>
      <Heading level={3}>{copy.yours}</Heading>
      {mine.length === 0 ? (
        <Text type="supporting">{copy.none}</Text>
      ) : (
        <List hasDividers>
          {mine.map((report) => (
            <ListItem key={report.entity} label={stateText(report)} />
          ))}
        </List>
      )}
      <HStack hAlign="end">
        <Button label={copy.open} onClick={onReport} />
      </HStack>
    </VStack>
  );
}
