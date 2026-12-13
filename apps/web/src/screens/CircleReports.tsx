import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { Hex } from "@gallants/protocol";
import { useState } from "react";
import { memberReports } from "../account/service.ts";
import { can } from "../circles/circlePermissions.ts";
import { DISPATCH_COPY } from "../dispatch/dispatchCopy.ts";
import { INTAKE_COPY } from "../intake/intakeCopy.ts";
import { isWaiting } from "../intake/intakeQueue.ts";
import { REPORT_COPY } from "../reports/reportCopy.ts";
import type { CircleView, ReportView } from "../store/circleMessages.ts";
import type { Act } from "./ChronicleParts.tsx";
import { MemberReport } from "./MemberReport.tsx";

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
  act: Act;
  onReport: () => void;
}

/** What the Chapter's page is showing: itself, the Report form or the console. */
export type ChapterMode = "page" | "report" | "intake" | "dispatch";

interface ChapterWorkProps {
  view: CircleView;
  me: Hex;
  act: Act;
  onOpen: (mode: ChapterMode) => void;
}

/** A Chapter's work with Reports: a member's own, and the console for its Wardens. */
export function ChapterWork({ view, me, act, onOpen }: ChapterWorkProps) {
  if (view.kind !== "chapter") return null;
  const waiting = view.reports.filter(isWaiting).length;
  const open = view.calls.filter((call) => call.isOpen).length;
  return (
    <>
      {mayReportTo(view, me) && (
        <CircleReports
          view={view}
          me={me}
          act={act}
          onReport={() => onOpen("report")}
        />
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

/** One of the member's Reports, opened; each step is kept and the page read again. */
function OwnReport(props: {
  scope: string;
  report: ReportView;
  act: Act;
  onBack: () => void;
}) {
  const { scope, report, act, onBack } = props;
  const reports = memberReports();
  const { entity } = report;
  return (
    <MemberReport
      report={report}
      onBack={onBack}
      onAdd={(info) =>
        void act(() => reports.addInformation(scope, entity, info))
      }
      onWithdraw={() => void act(() => reports.withdraw(scope, entity))}
    />
  );
}

/** The member's own Reports to this Chapter, and the way into a new one. */
function CircleReports({ view, me, act, onReport }: CircleReportsProps) {
  const [open, setOpen] = useState<Hex | null>(null);
  // A Report passed on from another Chapter names its reporter (ADR-022, decision 7).
  const mine = view.reports.filter(
    (report) => report.creator === me || report.reporter === me,
  );
  const opened = mine.find((report) => report.entity === open);
  if (opened !== undefined) {
    const close = () => setOpen(null);
    return (
      <OwnReport scope={view.scope} report={opened} act={act} onBack={close} />
    );
  }
  return (
    <VStack gap={2}>
      <Heading level={3}>{copy.yours}</Heading>
      {mine.length === 0 ? (
        <Text type="supporting">{copy.none}</Text>
      ) : (
        <List hasDividers>
          {mine.map((report) => (
            <ListItem
              key={report.entity}
              label={stateText(report)}
              onClick={() => setOpen(report.entity)}
            />
          ))}
        </List>
      )}
      <HStack hAlign="end">
        <Button label={copy.open} onClick={onReport} />
      </HStack>
    </VStack>
  );
}
