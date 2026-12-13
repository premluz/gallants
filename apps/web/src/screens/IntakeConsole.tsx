import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { type Hex, ORDER_SCOPE } from "@gallants/protocol";
import { useState } from "react";
import { intakeService } from "../account/service.ts";
import { INTAKE_COPY } from "../intake/intakeCopy.ts";
import {
  type Lookalike,
  lookalikesOf,
  queueOf,
  urgencyOf,
} from "../intake/intakeQueue.ts";
import type { ReportView } from "../store/circleMessages.ts";
import {
  IntakeReport,
  type IntakeSteps,
  type IntakeView,
} from "./IntakeReport.tsx";
import { reportTitle } from "./IntakeReportParts.tsx";

const copy = INTAKE_COPY;
const NO_LOOKALIKES: readonly Lookalike[] = [];

interface IntakeConsoleProps {
  view: IntakeView;
  me: Hex;
  /** Runs a step, then reads the Chapter again; rejects when the step was not kept. */
  act: (work: () => Promise<unknown>) => Promise<void>;
  onBack: () => void;
}

function lineOf(report: ReportView, isFlagged: boolean): string {
  const parts = [
    copy.urgency[urgencyOf(report)],
    copy.states[report.status] ?? report.status,
    copy.written(new Date(report.written).toLocaleString()),
  ];
  return (isFlagged ? [...parts, copy.lookalike] : parts).join(" · ");
}

/** The steps of one Report, each kept on the device by the intake service. */
function stepsFor(
  scope: string,
  report: Hex,
  run: (work: () => Promise<unknown>) => void,
): IntakeSteps {
  const intake = intakeService();
  return {
    review: () => run(() => intake.startReview(scope, report)),
    assess: (changes) => run(() => intake.assess(scope, report, changes)),
    ask: (question) => run(() => intake.ask(scope, report, question)),
    qualify: () => run(() => intake.qualify(scope, report)),
    merge: (into) => run(() => intake.merge(scope, report, into)),
    refer: (to) => run(() => intake.refer(scope, report, to)),
    passOn: (code) => run(() => intake.passOn(scope, report, code)),
    reject: (reason) => run(() => intake.reject(scope, report, reason)),
  };
}

interface QueueProps {
  view: IntakeView;
  flags: ReadonlyMap<string, readonly Lookalike[]>;
  onOpen: (report: Hex) => void;
}

function Queue({ view, flags, onOpen: setOpen }: QueueProps) {
  return view.reports.length === 0 ? (
    <Text type="supporting">{copy.none}</Text>
  ) : (
    <List hasDividers>
      {queueOf(view.reports).map((item) => (
        <ListItem
          key={item.entity}
          label={reportTitle(item)}
          description={lineOf(item, flags.has(item.entity))}
          onClick={() => setOpen(item.entity)}
        />
      ))}
    </List>
  );
}

/** Runs a step; a step that could not be kept is told, and the page stays. */
function useSteps(act: IntakeConsoleProps["act"]) {
  const [failed, setFailed] = useState<string | null>(null);
  const run = (work: () => Promise<unknown>) => {
    setFailed(null);
    void act(async () => {
      try {
        await work();
      } catch (error) {
        setFailed(error instanceof Error ? error.message : String(error));
      }
    });
  };
  return { failed, run };
}

/** The intake console (REQ-078): the Chapter's Reports by urgency and age. */
export function IntakeConsole({ view, me, act, onBack }: IntakeConsoleProps) {
  const [open, setOpen] = useState<Hex | null>(null);
  const { failed, run } = useSteps(act);
  const flags = lookalikesOf(view.reports);
  const report = view.reports.find((r) => r.entity === open);
  const words = view.scope === ORDER_SCOPE ? copy.order : copy;
  const problem =
    failed === null ? null : (
      <Banner status="error" title={copy.failedTitle} description={failed} />
    );
  if (report !== undefined) {
    return (
      <VStack gap={4}>
        {problem}
        <IntakeReport
          // The forms start again from what each step left.
          key={`${report.entity}-${report.steps.length}`}
          view={view}
          report={report}
          me={me}
          lookalikes={flags.get(report.entity) ?? NO_LOOKALIKES}
          steps={stepsFor(view.scope, report.entity, run)}
          onBack={() => setOpen(null)}
        />
      </VStack>
    );
  }
  return (
    <VStack gap={4}>
      <HStack>
        <Button label={words.back} variant="ghost" onClick={onBack} />
      </HStack>
      <Heading level={2}>{words.heading}</Heading>
      <Text>{words.intro}</Text>
      <Queue view={view} flags={flags} onOpen={setOpen} />
    </VStack>
  );
}
