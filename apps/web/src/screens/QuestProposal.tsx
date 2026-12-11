// Proposing a Quest or a Muster (ADR-026, decision 2), offered only in Circles where
// the table lets this persona propose. The area is the persona's own coarse cell; the
// proposal is kept on the device and a Steward publishes it after the next sync.
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import {
  DateTimeInput,
  type ISODateTimeString,
} from "@astryxdesign/core/DateTimeInput";
import { Heading } from "@astryxdesign/core/Heading";
import { MultiSelector } from "@astryxdesign/core/MultiSelector";
import { NumberInput } from "@astryxdesign/core/NumberInput";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { Selector } from "@astryxdesign/core/Selector";
import { Switch } from "@astryxdesign/core/Switch";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { LISTING_KINDS, type ListingKind } from "@gallants/protocol";
import { useState } from "react";
import { type CraftList, pickableByGroup } from "../account/craftList.ts";
import { questService } from "../account/service.ts";
import { QUEST_COPY } from "../quests/questCopy.ts";
import type { Proposal } from "../quests/questService.ts";
import type { QuestRights } from "../store/questMessages.ts";
import type { Act } from "./ChronicleParts.tsx";

const copy = QUEST_COPY.propose;

type Draft = {
  kind: ListingKind;
  title: string;
  description: string;
  crafts: string[];
  capacity: number;
  starts: ISODateTimeString | undefined;
  order: boolean;
};

const EMPTY: Draft = {
  kind: "quest",
  title: "",
  description: "",
  crafts: [],
  capacity: 0,
  starts: undefined,
  order: false,
};

/** The device's own zone, for the Muster's calendar file. */
const zoneHere = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** A persona with no area set cannot propose: the cell is all a proposal shares. */
function proposalOf(rights: QuestRights, draft: Draft): Proposal {
  const { cell } = rights;
  if (cell === null) throw new Error(QUEST_COPY.noDistance);
  const starts = draft.starts === undefined ? null : Date.parse(draft.starts);
  return {
    ...draft,
    cell,
    starts,
    ends: null,
    zone: draft.kind === "muster" ? zoneHere() : null,
    quest: null,
  };
}

interface ProposalProps {
  scopes: readonly QuestRights[];
  list: CraftList;
  act: Act;
}

function KindField({ draft, set }: FieldProps) {
  return (
    <SegmentedControl
      label={copy.kind}
      value={draft.kind}
      onChange={(value) => {
        const kind = LISTING_KINDS.find((known) => known === value);
        if (kind !== undefined) set({ kind });
      }}
    >
      {LISTING_KINDS.map((value) => (
        <SegmentedControlItem
          key={value}
          value={value}
          label={QUEST_COPY.kinds[value]}
        />
      ))}
    </SegmentedControl>
  );
}

type FieldProps = { draft: Draft; set: (change: Partial<Draft>) => void };

export function QuestProposal({ scopes, list, act }: ProposalProps) {
  const proposing = scopes.filter((s) => s.mayPropose);
  const [scope, setScope] = useState(proposing[0]?.scope ?? "");
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [sent, setSent] = useState(false);
  const rights = proposing.find((s) => s.scope === scope) ?? proposing[0];
  if (rights === undefined) return null;
  const set = (change: Partial<Draft>) => setDraft({ ...draft, ...change });
  const crafts = pickableByGroup(list, []).flatMap((section) =>
    section.crafts.map((craft) => ({ value: craft.id, label: craft.label })),
  );
  const propose = () =>
    act(async () => {
      setSent(false);
      await questService().propose(rights, proposalOf(rights, draft));
      setDraft(EMPTY);
      setSent(true);
    });
  return (
    <Card>
      <VStack gap={3}>
        <Heading level={3}>{copy.heading}</Heading>
        <Selector
          label={QUEST_COPY.filters.circle}
          options={proposing.map((s) => ({ value: s.scope, label: s.name }))}
          value={rights.scope}
          onChange={setScope}
        />
        <KindField draft={draft} set={set} />
        <TextInput
          label={copy.title}
          value={draft.title}
          onChange={(title) => set({ title })}
        />
        <TextArea
          label={copy.description}
          value={draft.description}
          onChange={(description) => set({ description })}
        />
        <MultiSelector
          isOptional
          label={copy.crafts}
          options={crafts}
          value={draft.crafts}
          onChange={(chosen) => set({ crafts: chosen })}
        />
        <NumberInput
          label={copy.capacity}
          description={copy.capacityHint}
          min={0}
          value={draft.capacity}
          onChange={(capacity) => set({ capacity })}
        />
        <DateTimeInput
          label={copy.starts}
          isOptional={draft.kind === "quest"}
          isRequired={draft.kind === "muster"}
          {...(draft.starts === undefined ? {} : { value: draft.starts })}
          onChange={(starts) => set({ starts })}
        />
        <Switch
          label={copy.order}
          value={draft.order}
          onChange={(order) => set({ order })}
        />
        <Button
          variant="primary"
          label={copy.send}
          onClick={() => void propose()}
        />
        {sent && <Banner status="success" title={copy.sent} />}
      </VStack>
    </Card>
  );
}
