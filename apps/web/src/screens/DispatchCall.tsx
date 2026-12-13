import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import {
  MetadataList,
  MetadataListItem,
} from "@astryxdesign/core/MetadataList";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import {
  CALL_OUTCOMES,
  type CallOutcome,
  type Hex,
  isCallOutcome,
  placesOf,
} from "@gallants/protocol";
import { useContext, useState } from "react";
import { craftLabel } from "../account/craftList.ts";
import { dispatchService } from "../account/service.ts";
import { CraftListContext } from "../account/useCraftList.ts";
import { DISPATCH_COPY } from "../dispatch/dispatchCopy.ts";
import { isUnassigned } from "../dispatch/dispatchRules.ts";
import { INTAKE_COPY } from "../intake/intakeCopy.ts";
import type { CallView, CircleView } from "../store/circleMessages.ts";
import { DispatchCandidates } from "./DispatchCandidates.tsx";
import { DispatchSummonses } from "./DispatchSummonses.tsx";
import { areaLabel } from "./profileInputs.tsx";

const copy = DISPATCH_COPY;
/** The order a Marshal reads a Call in; fields it lacks are left out. */
const FIELD_ORDER = [
  "description",
  "crafts",
  "gallants",
  "urgency",
  "sensitive",
  "language",
  "cell",
  "place",
  "when",
  "when_detail",
  "contact",
  "contact_time",
  "notes",
] as const;
const OUTCOME_OPTIONS = CALL_OUTCOMES.map((value) => ({
  value,
  label: copy.outcomes[value],
}));
const LABELS: Readonly<Record<string, string>> = {
  ...INTAKE_COPY.fields,
  ...copy.fields,
};

export function callTitle(call: CallView): string {
  return call.fields.description ?? call.entity;
}

/** Whether it is open and how far it is filled, in words (REQ-138). */
export function callLine(call: CallView, now: number): string {
  if (!call.isOpen) {
    const outcome = call.outcome ?? "";
    return copy.callState.closed(
      isCallOutcome(outcome) ? copy.outcomes[outcome] : outcome,
    );
  }
  const line = copy.callState.open(call.taken, placesOf(call.fields));
  return isUnassigned(call, now)
    ? `${line} · ${copy.callState.unassigned}`
    : line;
}

function Need({ call }: { call: CallView }) {
  const crafts = useContext(CraftListContext);
  const shown = (field: string, value: string) => {
    if (field === "cell") return areaLabel(value);
    if (field !== "crafts") return value;
    return value
      .split(" ")
      .map((craft) => craftLabel(crafts, craft))
      .join(", ");
  };
  return (
    <MetadataList>
      {FIELD_ORDER.flatMap((field) => {
        const value = call.fields[field];
        if (value === undefined || value === "") return [];
        return [
          <MetadataListItem key={field} label={LABELS[field] ?? field}>
            {shown(field, value)}
          </MetadataListItem>,
        ];
      })}
    </MetadataList>
  );
}

function Closing({ onClose }: { onClose: (outcome: CallOutcome) => void }) {
  const [outcome, setOutcome] = useState<CallOutcome>("done");
  return (
    <VStack gap={2}>
      <Heading level={3}>{copy.close.heading}</Heading>
      <Selector
        label={copy.close.outcome}
        options={OUTCOME_OPTIONS}
        value={outcome}
        onChange={(value) => isCallOutcome(value) && setOutcome(value)}
      />
      <HStack hAlign="end">
        <Button label={copy.close.submit} onClick={() => onClose(outcome)} />
      </HStack>
    </VStack>
  );
}

interface DispatchCallProps {
  view: CircleView;
  call: CallView;
  me: Hex;
  now: number;
  run: (work: () => Promise<unknown>) => void;
  onBack: () => void;
}

/** One Call: the need, who could help and why, the Summons sent, and its closure. */
export function DispatchCall(props: DispatchCallProps) {
  const { view, call, me, now, run, onBack } = props;
  const dispatch = dispatchService();
  const { scope } = view;
  return (
    <VStack gap={5}>
      <HStack>
        <Button label={copy.backToList} variant="ghost" onClick={onBack} />
      </HStack>
      <Heading level={2}>{callTitle(call)}</Heading>
      <Text>{callLine(call, now)}</Text>
      <Need call={call} />
      <DispatchSummonses view={view} call={call} me={me} now={now} run={run} />
      {call.isOpen && (
        <DispatchCandidates
          view={view}
          call={call}
          me={me}
          now={now}
          onSummon={(gallant, fellowship) =>
            run(() => dispatch.summon(scope, call.entity, gallant, fellowship))
          }
          onSummonSeveral={(who) =>
            run(async () => {
              // One after the other: each Summons takes the next clock value.
              for (const { gallant, fellowship } of who) {
                await dispatch.summon(scope, call.entity, gallant, fellowship);
              }
            })
          }
        />
      )}
      {call.isOpen && (
        <Closing
          onClose={(outcome) =>
            run(() => dispatch.close(scope, call.entity, outcome))
          }
        />
      )}
    </VStack>
  );
}
