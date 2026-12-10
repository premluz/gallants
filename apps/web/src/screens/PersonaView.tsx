import { Avatar } from "@astryxdesign/core/Avatar";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import {
  MetadataList,
  MetadataListItem,
} from "@astryxdesign/core/MetadataList";
import { Text } from "@astryxdesign/core/Text";
import { Token } from "@astryxdesign/core/Token";
import { VStack } from "@astryxdesign/core/VStack";
import type { PersonaKind } from "@gallants/protocol";
import { type ReactNode, useContext, useState } from "react";
import type {
  Availability,
  AvailabilityChange,
} from "../account/availabilityFields.ts";
import { type CraftList, craftLabel, craftOf } from "../account/craftList.ts";
import type {
  ProfileChange,
  ProfileSummary,
} from "../account/profileFields.ts";
import { CraftListContext } from "../account/useCraftList.ts";
import { COPY } from "../copy.ts";
import { AvailabilityCard } from "./AvailabilityCard.tsx";
import { CoatOfArmsEditor } from "./CoatOfArmsEditor.tsx";
import { areaLabel } from "./profileInputs.tsx";
import { WeeklyPatternEditor } from "./WeeklyPatternEditor.tsx";

const AVATAR_SIZE = "xl";
const VISOR_TEXT = {
  masked: COPY.profile.visorDown,
  named: COPY.profile.visorUp,
} as const;

type HeldCraft = ProfileSummary["crafts"][number];

/** REQ-067: a regulated craft says it is unconfirmed until a Steward has seen a credential. */
function craftText(list: CraftList, { craft, level }: HeldCraft): string {
  const text = `${craftLabel(list, craft)}: ${COPY.register.levels[level]}`;
  return craftOf(list, craft)?.isRegulated === true
    ? `${text}, ${COPY.profile.unconfirmed}`
    : text;
}

interface CoatOfArmsProps {
  kind: PersonaKind;
  profile: ProfileSummary;
  onEdit: () => void;
}

function CoatOfArms({ kind, profile, onEdit }: CoatOfArmsProps) {
  const copy = COPY.profile;
  const list = useContext(CraftListContext);
  return (
    <VStack gap={4}>
      <HStack gap={4} vAlign="center">
        <Avatar name={profile.alias} size={AVATAR_SIZE} tooltip={false} />
        <Heading level={2}>{profile.alias}</Heading>
      </HStack>
      <Card>
        <MetadataList>
          <MetadataListItem label={copy.crafts}>
            <HStack gap={1} wrap="wrap">
              {profile.crafts.map((held) => (
                <Token
                  key={held.craft}
                  label={craftText(list, held)}
                  size="sm"
                />
              ))}
            </HStack>
          </MetadataListItem>
          {profile.cell !== null && (
            <MetadataListItem label={copy.area}>
              {areaLabel(profile.cell)}
            </MetadataListItem>
          )}
          {profile.languages.length > 0 && (
            <MetadataListItem label={COPY.reach.spoken}>
              {profile.languages.join(", ")}
            </MetadataListItem>
          )}
          {profile.radius !== null && (
            <MetadataListItem label={COPY.reach.travels}>
              {COPY.reach.km(profile.radius)}
            </MetadataListItem>
          )}
          <MetadataListItem label={copy.visor}>
            {VISOR_TEXT[kind]}
          </MetadataListItem>
        </MetadataList>
      </Card>
      <Text type="supporting" color="secondary">
        {copy.keptHere}
      </Text>
      <HStack hAlign="end">
        <Button label={COPY.editor.open} onClick={onEdit} />
      </HStack>
    </VStack>
  );
}

interface PersonaViewProps {
  kind: PersonaKind;
  profile: ProfileSummary;
  availability: Availability;
  onEdit: (wanted: ProfileChange) => Promise<void>;
  onAvailability: (change: AvailabilityChange) => Promise<void>;
  /** Shown above and below the view, not while an editor is open. */
  before: ReactNode;
  after: ReactNode;
}

/** One persona's coat of arms: the view, or one of its two editors. */
export function PersonaView(props: PersonaViewProps) {
  const { kind, profile, availability, onEdit, onAvailability } = props;
  const [mode, setMode] = useState<"view" | "coatOfArms" | "week">("view");
  const close = () => setMode("view");
  if (mode === "coatOfArms") {
    return (
      <CoatOfArmsEditor
        kind={kind}
        profile={profile}
        onCancel={close}
        onSave={(wanted) => onEdit(wanted).then(close)}
      />
    );
  }
  if (mode === "week") {
    return (
      <WeeklyPatternEditor
        week={availability.week}
        onCancel={close}
        onSave={(week) => onAvailability({ kind: "week", week }).then(close)}
      />
    );
  }
  return (
    <VStack gap={4}>
      {props.before}
      <CoatOfArms
        kind={kind}
        profile={profile}
        onEdit={() => setMode("coatOfArms")}
      />
      <AvailabilityCard
        availability={availability}
        onChange={onAvailability}
        onEditWeek={() => setMode("week")}
      />
      {props.after}
    </VStack>
  );
}
