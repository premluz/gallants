import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { Hex } from "@gallants/protocol";
import { can } from "../circles/circlePermissions.ts";
import { DISPATCH_COPY } from "../dispatch/dispatchCopy.ts";
import { INTAKE_COPY } from "../intake/intakeCopy.ts";
import { isWaiting } from "../intake/intakeQueue.ts";
import { REPORT_COPY } from "../reports/reportCopy.ts";
import type { CircleView, ReportView } from "../store/circleMessages.ts";

const copy = REPORT_COPY.member;
const { states } = REPORT_COPY.status;

/** A Chapter takes Reports from the people it has admitted (ADR-021, decision 9). */
function mayReportTo(view: CircleView, me: Hex): boolean {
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

/** What the Chapter's page is showing: itself, the Report form or the console. */
export type ChapterMode = "page" | "report" | "intake" | "dispatch";

interface ChapterWorkProps {
  view: CircleView;
  me: Hex;
  onOpen: (mode: ChapterMode) => void;
}

/** A Chapter's work with Reports: a member's own, and the console for its Wardens. */
export function ChapterWork({ view, me, onOpen }: ChapterWorkProps) {
  if (view.kind !== "chapter") return null;
  const waiting = view.reports.filter(isWaiting).length;
  const open = view.calls.filter((call) => call.isOpen).length;
  return (
    <>
      {mayReportTo(view, me) && (
        <CircleReports view={view} me={me} onReport={() => onOpen("report")} />
      )}
      {can(view, me, "qualify_reports") && (
        <HStack>
          <Button
            label={INTAKE_COPY.open(waiting)}
            onClick={() => onOpen("intake")}
          />
        </HStack>
      )}
      {can(view, me, "dispatch_calls") && (
        <HStack>
          <Button
            label={DISPATCH_COPY.open(open)}
            onClick={() => onOpen("dispatch")}
          />
        </HStack>
      )}
    </>
  );
}

/** The member's own Reports to this Chapter, and the way into a new one. */
function CircleReports({ view, me, onReport }: CircleReportsProps) {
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
