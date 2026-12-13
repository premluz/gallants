// The Order's queue for a Warden of the Order (ADR-022, decision 9): Reports for
// places no Chapter covers. Read from this device, so it opens offline; anyone who is
// no such Warden sees nothing here.
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { VStack } from "@astryxdesign/core/VStack";
import { ORDER_SCOPE } from "@gallants/protocol";
import { useState } from "react";
import { intakeService } from "../account/service.ts";
import { useDeviceView } from "../account/useDeviceView.ts";
import { INTAKE_COPY } from "../intake/intakeCopy.ts";
import { isWaiting } from "../intake/intakeQueue.ts";
import { IntakeConsole } from "./IntakeConsole.tsx";

const copy = INTAKE_COPY.order;
const loadQueue = () => intakeService().orderQueue();
// The Order has no Charter and opens no Call.
const NO_CHARTER = {};
const NO_CALLS: never[] = [];

export function OrderQueue() {
  const { state, failed, run } = useDeviceView(loadQueue);
  const [isOpen, setOpen] = useState(false);
  if (state.status === "failed") {
    return (
      <Banner status="error" title={copy.failed} description={state.message} />
    );
  }
  if (state.status !== "ready" || state.view.rights === null) return null;
  const { rights, reports } = state.view;
  if (!isOpen) {
    const waiting = reports.filter(isWaiting).length;
    return (
      <HStack>
        <Button label={copy.open(waiting)} onClick={() => setOpen(true)} />
      </HStack>
    );
  }
  const view = {
    scope: ORDER_SCOPE,
    reports,
    calls: NO_CALLS,
    charter: NO_CHARTER,
  };
  return (
    <VStack gap={4}>
      {failed !== null && <Banner status="error" title={failed} />}
      <IntakeConsole
        view={view}
        me={rights.persona}
        act={run}
        onBack={() => setOpen(false)}
      />
    </VStack>
  );
}
