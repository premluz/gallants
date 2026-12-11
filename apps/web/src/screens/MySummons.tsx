import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import {
  MetadataList,
  MetadataListItem,
} from "@astryxdesign/core/MetadataList";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { useContext, useState } from "react";
import { craftLabel } from "../account/craftList.ts";
import { dispatchService } from "../account/service.ts";
import { CraftListContext } from "../account/useCraftList.ts";
import { DISPATCH_COPY } from "../dispatch/dispatchCopy.ts";
import { type Shown, shownAs } from "../dispatch/dispatchRules.ts";
import type { MySummons as Mine } from "../dispatch/dispatchService.ts";
import { INTAKE_COPY } from "../intake/intakeCopy.ts";
import { areaLabel } from "./profileInputs.tsx";
import { SummonsNotes } from "./SummonsNotes.tsx";

const copy = DISPATCH_COPY.mine;
const { states } = DISPATCH_COPY.summonses;
/** A late acceptance still counts while a place is free (ADR-023, decision 11). */
const ANSWERABLE: readonly Shown[] = ["sent", "expired"];

type Fields = { readonly [field: string]: string };

function FieldList({ fields, labels }: { fields: Fields; labels: Fields }) {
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
      {Object.entries(fields).map(([field, value]) => (
        <MetadataListItem key={field} label={labels[field] ?? field}>
          {shown(field, value)}
        </MetadataListItem>
      ))}
    </MetadataList>
  );
}

interface StepProps {
  item: Mine;
  run: (work: () => Promise<unknown>) => void;
}

/** Accepting releases only what the Gallant types here (REQ-037, REQ-089). */
function Answer({ item, run }: StepProps) {
  const [contact, setContact] = useState("");
  const { scope, summons } = item;
  const dispatch = dispatchService();
  return (
    <VStack gap={2}>
      <TextInput
        label={copy.contact}
        description={copy.contactHint}
        value={contact}
        onChange={setContact}
        isOptional
      />
      <HStack gap={2} hAlign="end">
        <Button
          label={copy.decline}
          onClick={() => run(() => dispatch.decline(scope, summons.entity))}
        />
        <Button
          label={copy.accept}
          variant="primary"
          onClick={() =>
            run(() => dispatch.accept(scope, summons.entity, contact))
          }
        />
      </HStack>
    </VStack>
  );
}

/** The address, handed over by a Marshal's confirmation, and the way to end it. */
function Confirmed({ item, run }: StepProps) {
  const [note, setNote] = useState("");
  const { scope, summons } = item;
  const dispatch = dispatchService();
  return (
    <VStack gap={2}>
      <Heading level={4}>{copy.brief}</Heading>
      <FieldList fields={summons.brief ?? {}} labels={INTAKE_COPY.fields} />
      <TextArea
        label={copy.doneNote}
        value={note}
        onChange={setNote}
        isOptional
      />
      <HStack gap={2} hAlign="end">
        <Button
          label={copy.declineAfter}
          onClick={() => run(() => dispatch.decline(scope, summons.entity))}
        />
        <Button
          label={copy.done}
          variant="primary"
          onClick={() => run(() => dispatch.done(scope, summons.entity, note))}
        />
      </HStack>
    </VStack>
  );
}

/** One Summons as its Gallant reads it: the summary, then what their answer opened. */
export function MySummons({ item, run }: StepProps) {
  const { scope, summons, circle } = item;
  // A Gallant's device is served no Call, so the place count is not read here.
  const shown = shownAs(summons, undefined, Date.now());
  return (
    <Card>
      <VStack gap={3}>
        <Heading level={3}>
          {circle === "" ? copy.fromAssisted : copy.from(circle)}
        </Heading>
        <Text>{shown === "superseded" ? copy.thanks : states[shown]}</Text>
        <FieldList fields={summons.summary} labels={DISPATCH_COPY.summary} />
        {ANSWERABLE.includes(shown) && <Answer item={item} run={run} />}
        {shown === "accepted" && (
          <HStack hAlign="end">
            <Button
              label={copy.declineAfter}
              onClick={() =>
                run(() => dispatchService().decline(scope, summons.entity))
              }
            />
          </HStack>
        )}
        {shown === "confirmed" && <Confirmed item={item} run={run} />}
        <SummonsNotes
          summons={summons}
          me={summons.subject}
          onSend={(text) =>
            run(() => dispatchService().note(scope, summons.entity, text))
          }
        />
      </VStack>
    </Card>
  );
}
