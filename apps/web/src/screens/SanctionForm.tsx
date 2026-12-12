// Imposes a sanction on the author of a flagged item, closing its flags (ADR-028,
// decision 4). A suspension runs for whole days from now; the Keep judges its end by
// its own clock (decision 5).
import { Button } from "@astryxdesign/core/Button";
import { NumberInput } from "@astryxdesign/core/NumberInput";
import { Selector } from "@astryxdesign/core/Selector";
import { TextArea } from "@astryxdesign/core/TextArea";
import { VStack } from "@astryxdesign/core/VStack";
import {
  type Hex,
  SANCTION_KINDS,
  type SanctionKind,
} from "@gallants/protocol";
import { useState } from "react";
import { moderationService } from "../account/consoleServices.ts";
import { MODERATION_COPY } from "../moderation/moderationCopy.ts";
import type {
  FlagGroup,
  ModerationRights,
} from "../store/moderationMessages.ts";
import type { Act } from "./ChronicleParts.tsx";

const copy = MODERATION_COPY;
const DAY_MS = 86_400_000;
const FIRST_KIND: SanctionKind = "warning";
const MIN_DAYS = 1;
const OPTIONS = SANCTION_KINDS.map((value) => ({
  value,
  label: copy.kinds[value],
}));

interface SanctionFormProps {
  group: FlagGroup;
  member: Hex;
  rights: ModerationRights;
  act: Act;
}

export function SanctionForm({
  group,
  member,
  rights,
  act,
}: SanctionFormProps) {
  const [kind, setKind] = useState<SanctionKind>(FIRST_KIND);
  const [days, setDays] = useState(MIN_DAYS);
  const [reason, setReason] = useState("");
  const impose = () =>
    act(() =>
      moderationService().impose(rights, {
        member,
        kind,
        reason,
        until: kind === "suspension" ? Date.now() + days * DAY_MS : null,
        flags: group.flags.map((flag) => flag.id),
      }),
    );
  return (
    <VStack gap={2}>
      <Selector
        label={copy.sanction.kind}
        options={OPTIONS}
        value={kind}
        onChange={(value) => {
          const next = SANCTION_KINDS.find((known) => known === value);
          if (next !== undefined) setKind(next);
        }}
      />
      {kind === "suspension" && (
        <NumberInput
          label={copy.sanction.days}
          min={MIN_DAYS}
          value={days}
          onChange={setDays}
        />
      )}
      <TextArea
        label={copy.sanction.reason}
        value={reason}
        onChange={setReason}
      />
      <Button
        variant="destructive"
        label={copy.sanction.impose}
        onClick={() => void impose()}
      />
    </VStack>
  );
}
