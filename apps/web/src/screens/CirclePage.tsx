import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import {
  MetadataList,
  MetadataListItem,
} from "@astryxdesign/core/MetadataList";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { VStack } from "@astryxdesign/core/VStack";
import { type Hex, joinModeOf } from "@gallants/protocol";
import { useState } from "react";
import { circleService, memberReports } from "../account/service.ts";
import { CIRCLE_COPY } from "../circles/circleCopy.ts";
import { circleCode } from "../circles/circleEvents.ts";
import { can } from "../circles/circlePermissions.ts";
import { useCircleView } from "../circles/useCircles.ts";
import type { CircleView } from "../store/circleMessages.ts";
import { CircleAssists } from "./CircleAssists.tsx";
import { CircleMembers } from "./CircleMembers.tsx";
import { type ChapterMode, ChapterWork } from "./CircleReports.tsx";
import { CircleRoster } from "./CircleRoster.tsx";
import { DispatchConsole } from "./DispatchConsole.tsx";
import { IntakeConsole } from "./IntakeConsole.tsx";
import { LeaveCircle } from "./LeaveCircle.tsx";
import { MemberReportForm } from "./MemberReportForm.tsx";

const copy = CIRCLE_COPY.page;

interface CirclePageProps {
  scope: string;
  me: Hex;
  onBack: () => void;
}

/** The Circle page (REQ-115): Charter, members and role holders, and the Steward's work. */
export function CirclePage({ scope, me, onBack }: CirclePageProps) {
  const { state, act } = useCircleView(scope);
  const [mode, setMode] = useState<ChapterMode>("page");
  const back = <Button label={copy.back} variant="ghost" onClick={onBack} />;
  if (state.status === "loading")
    return <Spinner label={CIRCLE_COPY.loading} />;
  if (state.status === "failed") {
    return (
      <VStack gap={4}>
        {back}
        <Banner
          status="error"
          title={CIRCLE_COPY.failedTitle}
          description={state.message}
        />
      </VStack>
    );
  }
  const { view } = state;
  const toPage = () => setMode("page");
  if (mode === "report") {
    return <Reporting view={view} scope={scope} act={act} onDone={toPage} />;
  }
  if (mode === "intake") {
    return <IntakeConsole view={view} me={me} act={act} onBack={toPage} />;
  }
  if (mode === "dispatch") {
    return <DispatchConsole view={view} me={me} act={act} onBack={toPage} />;
  }
  return (
    <VStack gap={6}>
      <HStack>{back}</HStack>
      <Charter view={view} />
      <ChapterWork view={view} me={me} onOpen={setMode} />
      <CircleRoster view={view} me={me} act={act} />
      <Members view={view} scope={scope} me={me} act={act} />
      {isIn(view, me) && (
        <LeaveCircle scope={scope} act={act} onLeft={onBack} />
      )}
    </VStack>
  );
}

type Act = (work: () => Promise<unknown>) => Promise<void>;

/** Whether this persona asked to join or stands as a member, so can still leave. */
const isIn = (view: CircleView, me: Hex) =>
  view.members.some((m) => m.persona === me && m.status !== "gone");

interface ReportingProps {
  view: CircleView;
  scope: string;
  act: Act;
  onDone: () => void;
}

/** The Report is kept on the device, then the page reads the Chapter again. */
function Reporting({ view, scope, act, onDone }: ReportingProps) {
  return (
    <MemberReportForm
      chapter={view.charter.name ?? ""}
      emergency={view.charter.emergency ?? ""}
      onCancel={onDone}
      onSubmit={(form) =>
        void act(() => memberReports().submit(scope, form)).then(onDone)
      }
    />
  );
}

interface MembersProps {
  view: CircleView;
  scope: string;
  me: Hex;
  act: Act;
}

/** Members and role holders, the Steward's invite, and the persona's own code. */
function Members({ view, scope, me, act }: MembersProps) {
  return (
    <>
      <CircleMembers view={view} me={me} act={act} />
      {can(view, me, "manage_members") && <InviteCard scope={scope} />}
      <CircleAssists view={view} me={me} act={act} />
      <VStack gap={2}>
        <Heading level={3}>{copy.yourCode}</Heading>
        <Text type="supporting">{copy.yourCodeText}</Text>
        <TextArea label={copy.yourCode} value={me} isReadOnly />
      </VStack>
      <Text type="supporting" color="secondary">
        {copy.offline}
      </Text>
    </>
  );
}

function Charter({ view }: { view: CircleView }) {
  const { charter, kind, foundingKey } = view;
  const kindText =
    kind === null ? CIRCLE_COPY.unrecognized : CIRCLE_COPY.kinds[kind];
  const pendingKind = charter.kind === "fellowship" ? "fellowship" : "chapter";
  return (
    <VStack gap={3}>
      <Heading level={2}>{charter.name ?? ""}</Heading>
      {kind === null && (
        <Banner
          status="info"
          title={CIRCLE_COPY.unrecognized}
          description={copy.recognitionText}
        />
      )}
      {kind === null && (
        <TextArea
          label={copy.recognitionCode}
          value={circleCode(pendingKind, foundingKey)}
          isReadOnly
        />
      )}
      {charter.description !== undefined && charter.description !== "" && (
        <Text>{charter.description}</Text>
      )}
      <MetadataList>
        <MetadataListItem label={CIRCLE_COPY.found.kind}>
          {kindText}
        </MetadataListItem>
        <MetadataListItem label={copy.joinMode}>
          {CIRCLE_COPY.found.joinModes[joinModeOf(charter)]}
        </MetadataListItem>
      </MetadataList>
    </VStack>
  );
}

function InviteCard({ scope }: { scope: string }) {
  const [code, setCode] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const create = () =>
    circleService()
      .invite(scope)
      .then(setCode, (error: unknown) =>
        setFailed(error instanceof Error ? error.message : String(error)),
      );
  return (
    <VStack gap={2}>
      <Heading level={3}>{copy.inviteCode}</Heading>
      <Text type="supporting">{copy.inviteText}</Text>
      {failed !== null && (
        <Banner
          status="error"
          title={CIRCLE_COPY.failedTitle}
          description={failed}
        />
      )}
      {code !== null && (
        <TextArea label={copy.inviteCode} value={code} isReadOnly />
      )}
      <HStack hAlign="end">
        <Button label={copy.invite} onClick={() => void create()} />
      </HStack>
    </VStack>
  );
}
