// The audit log, export and overview for holders of `view_audit_log` (ADR-028,
// decisions 7, 8, 12 and 14). It reads offline as the log last synced; a sync pages
// what is new from the Keep (decision 15; PRIN-002).
import { Banner } from "@astryxdesign/core/Banner";
import { Heading } from "@astryxdesign/core/Heading";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { auditService } from "../account/consoleServices.ts";
import { useDeviceView } from "../account/useDeviceView.ts";
import { AUDIT_COPY } from "../audit/auditCopy.ts";
import type { AuditView } from "../store/auditMessages.ts";
import { AuditCircle } from "./AuditCircle.tsx";
import { AuditLog } from "./AuditLog.tsx";
import type { Act } from "./ChronicleParts.tsx";

const copy = AUDIT_COPY;
const loadView = () => auditService().view();

function Found({ view, act }: { view: AuditView; act: Act }) {
  if (view.scopes.length === 0) return <Text as="p">{copy.none}</Text>;
  return (
    <VStack gap={4}>
      {view.scopes.map((rights) => (
        <AuditCircle
          key={rights.scope}
          rights={rights}
          overview={view.overviews.find((o) => o.scope === rights.scope)}
          act={act}
        />
      ))}
      <AuditLog entries={view.entries} />
    </VStack>
  );
}

export function AuditScreen() {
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
      {state.status === "ready" && <Found view={state.view} act={run} />}
    </VStack>
  );
}
