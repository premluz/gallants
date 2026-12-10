import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { ORDER_SCOPE } from "@gallants/protocol";
import type { ChapterListing } from "@gallants/store";
import { useState } from "react";
import { REPORT_COPY } from "../reports/reportCopy.ts";
import {
  EMPTY_REPORT,
  formOf,
  type ProblemField,
  problemsOf,
} from "../reports/reportDraft.ts";
import { statusLinkOf } from "../reports/statusLink.ts";
import { type Sending, useReportSending } from "../reports/useReportSending.ts";
import {
  type CoverageState,
  useCoverage,
} from "../reports/useVisitorReport.ts";
import { cellOfPlace } from "./profileInputs.tsx";
import { ReportFields } from "./ReportFields.tsx";

const copy = REPORT_COPY;
const NO_PROBLEMS: ReadonlySet<ProblemField> = new Set();

/** Until TASK-017 shares a Report among overlapping Chapters, the first one listed. */
function chapterOf(coverage: CoverageState): ChapterListing | null {
  return coverage.status === "found"
    ? (coverage.coverage.chapters[0] ?? null)
    : null;
}

function emergencyText(coverage: CoverageState): string {
  const keeps = coverage.status === "found" ? coverage.coverage.emergency : "";
  const number = chapterOf(coverage)?.emergency || keeps;
  return number === ""
    ? copy.emergency.generic
    : copy.emergency.withNumber(number);
}

/** Where the Report will go, said before it is sent. */
function Destination({ coverage }: { coverage: CoverageState }) {
  if (coverage.status === "idle") return null;
  if (coverage.status === "looking") {
    return <Spinner size="sm" label={copy.coverage.looking} />;
  }
  if (coverage.status === "offline") {
    return <Banner status="error" title={copy.coverage.offline} />;
  }
  const chapter = chapterOf(coverage);
  if (chapter === null) return <Text>{copy.coverage.order}</Text>;
  if (chapter.intake === "members") {
    return (
      <Banner
        status="warning"
        title={copy.coverage.membersOnly(chapter.name)}
      />
    );
  }
  return <Text>{copy.coverage.chapter(chapter.name)}</Text>;
}

function Outcome({ sending }: { sending: Sending }) {
  if (sending.status === "failed") {
    return <Banner status="error" title={copy.failed} />;
  }
  if (sending.status !== "refused") return null;
  const { reason } = sending;
  return (
    <Banner
      status="error"
      title={copy.refused.title}
      description={copy.refused.reasons[reason] ?? copy.refused.other(reason)}
    />
  );
}

function SentView({
  code,
  onAnother,
}: {
  code: string;
  onAnother: () => void;
}) {
  const link = statusLinkOf(window.location.href, code);
  return (
    <VStack gap={4}>
      <Heading level={2}>{copy.sent.heading}</Heading>
      <Text>{copy.sent.intro}</Text>
      <TextInput label={copy.sent.link} value={link} isReadOnly />
      <HStack gap={3} wrap="wrap">
        <Link href={link} isStandalone>
          {copy.sent.open}
        </Link>
        <Button label={copy.sent.another} variant="ghost" onClick={onAnother} />
      </HStack>
    </VStack>
  );
}

/** What every reporter must read before writing (REQ-079, REQ-040). */
function Notices({ coverage }: { coverage: CoverageState }) {
  return (
    <>
      <Banner
        status="warning"
        title={copy.emergency.title}
        description={emergencyText(coverage)}
      />
      <Banner
        status="info"
        title={copy.sensitive.title}
        description={copy.sensitive.description}
      />
    </>
  );
}

/** The public form (REQ-075): no account, a connection to the Keep required. */
export function ReportPage() {
  const [draft, setDraft] = useState(EMPTY_REPORT);
  const [showProblems, setShowProblems] = useState(false);
  const { sending, send, reset } = useReportSending();
  const cell = cellOfPlace(draft.placeId);
  const coverage = useCoverage(cell);
  const chapter = chapterOf(coverage);
  const canSend = coverage.status === "found" && chapter?.intake !== "members";

  const handleSend = () => {
    setShowProblems(true);
    const form = formOf(draft, cell);
    if (form !== null && canSend)
      void send(form, chapter?.scope ?? ORDER_SCOPE);
  };
  if (sending.status === "sent") {
    const again = () => {
      setDraft(EMPTY_REPORT);
      setShowProblems(false);
      reset();
    };
    return <SentView code={sending.code} onAnother={again} />;
  }
  return (
    <VStack gap={4}>
      <Heading level={2}>{copy.heading}</Heading>
      <Text>{copy.intro}</Text>
      <Notices coverage={coverage} />
      <ReportFields
        draft={draft}
        problems={showProblems ? problemsOf(draft) : NO_PROBLEMS}
        onChange={(change) =>
          setDraft((current) => ({ ...current, ...change }))
        }
      />
      <Destination coverage={coverage} />
      <Outcome sending={sending} />
      {sending.status === "sending" ? <Text>{copy.sending}</Text> : null}
      <HStack hAlign="end">
        <Button
          label={copy.submit}
          variant="primary"
          isLoading={sending.status === "sending"}
          onClick={handleSend}
        />
      </HStack>
    </VStack>
  );
}
