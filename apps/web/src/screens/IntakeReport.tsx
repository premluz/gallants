import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { foundingKeyOf, type Hex } from "@gallants/protocol";
import { INTAKE_COPY } from "../intake/intakeCopy.ts";
import type { Lookalike } from "../intake/intakeQueue.ts";
import type { CircleView, ReportView } from "../store/circleMessages.ts";
import { Assessment, Merge, WrittenStep } from "./IntakeActions.tsx";
import { Fields, Log, reportTitle } from "./IntakeReportParts.tsx";

const copy = INTAKE_COPY;
/** States a Report cannot be merged into (ADR-022, decision 5). */
const GONE: ReadonlySet<string> = new Set([
  "merged",
  "withdrawn",
  "rejected",
  "transferred",
]);
/** What the console reads: a Chapter, or the Order's queue, which has no Charter. */
export type IntakeView = Pick<
  CircleView,
  "scope" | "reports" | "calls" | "charter"
>;

/** What a Warden may do to one Report; each is kept on the device at once. */
export interface IntakeSteps {
  review: () => void;
  assess: (changes: Record<string, string>) => void;
  ask: (question: string) => void;
  qualify: () => void;
  merge: (into: string) => void;
  refer: (to: string) => void;
  /** To the Chapter whose Circle code this is; its reporter follows it there. */
  passOn: (code: string) => void;
  reject: (reason: string) => void;
}

interface IntakeReportProps {
  view: IntakeView;
  report: ReportView;
  me: Hex;
  lookalikes: readonly Lookalike[];
  steps: IntakeSteps;
  onBack: () => void;
}

/** Reports this one may be merged into: lookalikes first, then the others that stand. */
function mergeTargets(
  view: IntakeView,
  report: ReportView,
  lookalikes: readonly Lookalike[],
) {
  const flagged = new Set(lookalikes.map((other) => other.entity));
  const rank = (other: ReportView) => (flagged.has(other.entity) ? 0 : 1);
  return view.reports
    .filter((other) => other.entity !== report.entity)
    .filter((other) => !GONE.has(other.status))
    .sort((a, b) => rank(a) - rank(b))
    .map((other) => ({ value: other.entity, label: reportTitle(other) }));
}

function Decisions(props: IntakeReportProps) {
  const { view, report, steps, lookalikes } = props;
  const targets = mergeTargets(view, report, lookalikes);
  return (
    <VStack gap={4}>
      <Assessment report={report} onAssess={steps.assess} />
      <WrittenStep
        label={copy.ask.label}
        missing={copy.ask.missing}
        submit={copy.ask.submit}
        onSubmit={steps.ask}
      />
      <Heading level={3}>{copy.decide.heading}</Heading>
      {/* A Call needs a Chapter to dispatch it (ADR-022, decision 9). */}
      {foundingKeyOf(view.scope) !== null && (
        <HStack hAlign="end">
          <Button
            label={copy.decide.qualify}
            variant="primary"
            onClick={steps.qualify}
          />
        </HStack>
      )}
      <Merge targets={targets} onMerge={steps.merge} />
      <WrittenStep
        label={copy.decide.referTo}
        missing={copy.decide.referMissing}
        submit={copy.decide.refer}
        onSubmit={steps.refer}
      />
      <WrittenStep
        label={copy.decide.passTo}
        missing={copy.decide.passMissing}
        submit={copy.decide.pass}
        onSubmit={steps.passOn}
      />
      <WrittenStep
        label={copy.decide.reason}
        missing={copy.decide.reasonMissing}
        submit={copy.decide.reject}
        variant="destructive"
        onSubmit={steps.reject}
      />
    </VStack>
  );
}

function CallNote({ view, report }: { view: IntakeView; report: ReportView }) {
  if (report.status !== "qualified") return null;
  const isOpen = view.calls.some((call) => call.entity === report.call);
  return (
    <VStack gap={2}>
      <Heading level={3}>{copy.call.heading}</Heading>
      <Text>{isOpen ? copy.call.open : copy.call.pending}</Text>
    </VStack>
  );
}

function Lookalikes({ view, lookalikes }: IntakeReportProps) {
  if (lookalikes.length === 0) return null;
  const titleOf = (entity: string) => {
    const other = view.reports.find((r) => r.entity === entity);
    return other === undefined ? entity : reportTitle(other);
  };
  const lines = lookalikes.map(
    ({ entity, reasons }) =>
      `${titleOf(entity)} (${reasons.map((r) => copy.reasons[r]).join(", ")})`,
  );
  return (
    <Banner
      status="warning"
      title={copy.lookalikes}
      description={lines.join("; ")}
    />
  );
}

/** One Report for a Warden: what was reported, the log, and the steps open now. */
export function IntakeReport(props: IntakeReportProps) {
  const { view, report, me, steps, onBack } = props;
  const emergency = view.charter.emergency ?? "";
  return (
    <VStack gap={4}>
      <HStack>
        <Button label={copy.backToList} variant="ghost" onClick={onBack} />
      </HStack>
      <Heading level={2}>{reportTitle(report)}</Heading>
      <Text>{copy.states[report.status] ?? report.status}</Text>
      <Banner
        status="info"
        title={
          emergency === "" ? copy.emergencyGeneric : copy.emergency(emergency)
        }
      />
      <Lookalikes {...props} />
      <Fields report={report} />
      <CallNote view={view} report={report} />
      {report.status === "submitted" ? (
        <HStack hAlign="end">
          <Button
            label={copy.review}
            variant="primary"
            onClick={steps.review}
          />
        </HStack>
      ) : null}
      {report.status === "in_review" ? <Decisions {...props} /> : null}
      <Log report={report} me={me} />
    </VStack>
  );
}
