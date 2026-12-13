// The Keep console for holders of `manage_order` (ADR-028, decisions 13 and 15). What
// this device holds of the Order reads offline; approvals and skill entries queue and
// show as waiting until the Keep accepts them; the status needs a connection.
import { Banner } from "@astryxdesign/core/Banner";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { VStack } from "@astryxdesign/core/VStack";
import type { Hex } from "@gallants/protocol";
import { keepService } from "../account/consoleServices.ts";
import { useDeviceView } from "../account/useDeviceView.ts";
import { KEEP_COPY } from "../keep/keepCopy.ts";
import type { KeepConsoleView } from "../store/keepMessages.ts";
import type { Act } from "./ChronicleParts.tsx";
import { KeepRecognition } from "./KeepRecognition.tsx";
import { KeepSkills } from "./KeepSkills.tsx";
import { KeepStatusCard } from "./KeepStatusCard.tsx";

const copy = KEEP_COPY;
const loadView = async () => ({
  view: await keepService().view(),
  code: await keepService().personaCode(),
});

/** What someone who is not a Seneschal sees: the code that would make them one. */
function NotSeneschal({ code }: { code: Hex }) {
  return (
    <VStack gap={2}>
      <Text as="p">{copy.none}</Text>
      <Heading level={3}>{copy.yourCode}</Heading>
      <Text type="supporting">{copy.yourCodeText}</Text>
      <TextArea label={copy.yourCode} value={code} isReadOnly />
    </VStack>
  );
}

type ConsoleProps = { view: KeepConsoleView; code: Hex; act: Act };

function Console({ view, code, act }: ConsoleProps) {
  if (view.rights === null) return <NotSeneschal code={code} />;
  return (
    <VStack gap={4}>
      {view.waiting > 0 && (
        <Banner status="info" title={copy.waiting(view.waiting)} />
      )}
      <Card>
        <KeepStatusCard act={act} />
      </Card>
      <Card>
        <KeepRecognition recognized={view.recognized} act={act} />
      </Card>
      <Card>
        <KeepSkills skills={view.skills} act={act} />
      </Card>
    </VStack>
  );
}

export function KeepScreen() {
  const { state, failed, run } = useDeviceView(loadView);
  return (
    <VStack gap={4}>
      <Heading level={2}>{copy.heading}</Heading>
      <Text as="p" type="supporting">
        {copy.intro}
      </Text>
      {failed !== null && <Banner status="error" title={failed} />}
      {state.status === "loading" && <Spinner label={copy.loading} />}
      {state.status === "no_account" && <Text as="p">{copy.noAccount}</Text>}
      {state.status === "failed" && (
        <Banner
          status="error"
          title={copy.failed}
          description={state.message}
        />
      )}
      {state.status === "ready" && (
        <Console view={state.view.view} code={state.view.code} act={run} />
      )}
    </VStack>
  );
}
