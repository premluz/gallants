// A Muster's exact place (ADR-026, decision 7): shown only where this persona may see
// it, and set by an organizer or a Steward, kept for those holding a place if they
// choose. Kept on the device and sent with the next sync.
import { Button } from "@astryxdesign/core/Button";
import {
  MetadataList,
  MetadataListItem,
} from "@astryxdesign/core/MetadataList";
import { Switch } from "@astryxdesign/core/Switch";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { useState } from "react";
import { questService } from "../account/service.ts";
import { QUEST_COPY } from "../quests/questCopy.ts";
import type { QuestItem, QuestRights } from "../store/questMessages.ts";
import type { Act } from "./ChronicleParts.tsx";

const copy = QUEST_COPY.place;

interface PlaceProps {
  item: QuestItem;
  rights: QuestRights;
  act: Act;
}

function PlaceForm({ item, rights, act }: PlaceProps) {
  const [address, setAddress] = useState("");
  const [point, setPoint] = useState("");
  const [forAttendees, setForAttendees] = useState(true);
  const save = () =>
    act(() =>
      questService().place(item, rights, { address, point, forAttendees }),
    );
  return (
    <VStack gap={2}>
      <TextInput label={copy.address} value={address} onChange={setAddress} />
      <TextInput
        label={copy.point}
        description={copy.pointHint}
        value={point}
        onChange={setPoint}
      />
      <Switch
        label={copy.forAttendees}
        value={forAttendees}
        onChange={setForAttendees}
      />
      <Button label={copy.save} onClick={() => void save()} />
    </VStack>
  );
}

export function QuestPlace({ item, rights, act }: PlaceProps) {
  const mayPlace = item.isOrganizer || rights.stewardGrant !== null;
  const isOpen = !item.cancelled;
  return (
    <VStack gap={2}>
      {item.place !== null && (
        <MetadataList>
          <MetadataListItem label={copy.heading}>
            {item.place.address}
          </MetadataListItem>
        </MetadataList>
      )}
      {mayPlace && isOpen && (
        <PlaceForm item={item} rights={rights} act={act} />
      )}
    </VStack>
  );
}
