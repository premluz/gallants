import { Avatar } from "@astryxdesign/core/Avatar";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import {
  MetadataList,
  MetadataListItem,
} from "@astryxdesign/core/MetadataList";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import { Token } from "@astryxdesign/core/Token";
import { VStack } from "@astryxdesign/core/VStack";
import { useState } from "react";
import type { Account } from "../account/accountService.ts";
import type { AvailabilityChange } from "../account/availabilityFields.ts";
import type {
  ProfileChange,
  ProfileSummary,
} from "../account/profileFields.ts";
import { accountService } from "../account/service.ts";
import { type SyncState, useAccount } from "../account/useAccount.ts";
import { COPY } from "../copy.ts";
import type { SyncSummary } from "../store/messages.ts";
import { AvailabilityCard } from "./AvailabilityCard.tsx";
import { CoatOfArmsEditor } from "./CoatOfArmsEditor.tsx";
import { areaLabel, craftLabel } from "./profileInputs.tsx";
import { RegistrationFlow } from "./RegistrationFlow.tsx";
import { EMPTY_DRAFT, RegistrationForm } from "./RegistrationForm.tsx";
import { WeeklyPatternEditor } from "./WeeklyPatternEditor.tsx";

const AVATAR_SIZE = "xl";

interface CoatOfArmsProps {
  profile: ProfileSummary;
  onEdit: () => void;
}

function CoatOfArms({ profile, onEdit }: CoatOfArmsProps) {
  const copy = COPY.profile;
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
              {profile.crafts.map(({ craft, level }) => (
                <Token
                  key={craft}
                  label={`${craftLabel(craft)}: ${COPY.register.levels[level]}`}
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
          <MetadataListItem label={copy.visor}>
            {copy.visorDown}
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

function syncText(summary: SyncSummary): string {
  if (summary.failed !== null) return COPY.sync.failed;
  return summary.waiting > 0 ? COPY.sync.waiting : COPY.sync.done;
}

/** REQ-053: whether this device has reached its Keep is always in view. */
function SyncLine({ sync, onSync }: { sync: SyncState; onSync: () => void }) {
  const copy = COPY.sync;
  if (sync.status === "idle") return null;
  if (sync.status === "syncing")
    return <Spinner size="sm" label={copy.syncing} />;
  return (
    <HStack gap={2} vAlign="center" hAlign="between" wrap="wrap">
      <Text type="supporting" color="secondary">
        {syncText(sync.summary)}
      </Text>
      <Button label={copy.now} variant="ghost" size="sm" onClick={onSync} />
    </HStack>
  );
}

interface MemberProps {
  profile: ProfileSummary;
  availability: Account["availability"];
  onEdit: (wanted: ProfileChange) => Promise<void>;
  onAvailability: (change: AvailabilityChange) => Promise<void>;
  syncLine: React.ReactNode;
}

/** A member with a coat of arms: the view, or one of its two editors. */
function Member(props: MemberProps) {
  const { profile, availability, onEdit, onAvailability, syncLine } = props;
  const [mode, setMode] = useState<"view" | "coatOfArms" | "week">("view");
  const close = () => setMode("view");
  if (mode === "coatOfArms") {
    return (
      <CoatOfArmsEditor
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
      <CoatOfArms profile={profile} onEdit={() => setMode("coatOfArms")} />
      <AvailabilityCard
        availability={availability}
        onChange={onAvailability}
        onEditWeek={() => setMode("week")}
      />
      {syncLine}
    </VStack>
  );
}

export function ProfileScreen() {
  const copy = COPY.profile;
  const { state, sync, save, edit, setAvailability, restore, syncNow } =
    useAccount(accountService());
  const syncLine = <SyncLine sync={sync} onSync={() => syncNow(true)} />;
  if (state.status === "loading") return <Spinner label={copy.loading} />;
  if (state.status === "failed") {
    return (
      <Banner
        status="error"
        title={copy.failedTitle}
        description={state.message}
        collapsible={false}
      />
    );
  }
  if (state.account === null) {
    return <RegistrationFlow onRegister={save} onRestore={restore} />;
  }
  const { profile, availability } = state.account;
  if (profile !== null) {
    return (
      <Member
        profile={profile}
        availability={availability}
        onEdit={edit}
        onAvailability={setAvailability}
        syncLine={syncLine}
      />
    );
  }
  return (
    <VStack gap={4}>
      <Heading level={2}>{copy.unfinishedHeading}</Heading>
      <Text>{copy.unfinishedIntro}</Text>
      <RegistrationForm
        initial={EMPTY_DRAFT}
        submitLabel={copy.save}
        onSubmit={(input) => save(input, null)}
      />
      {syncLine}
    </VStack>
  );
}
