import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { PersonaKind } from "@gallants/protocol";
import { type ReactNode, useCallback, useState } from "react";
import type { Account } from "../account/accountService.ts";
import { accountService, recoveryBundles } from "../account/service.ts";
import { type SyncState, useAccount } from "../account/useAccount.ts";
import { CraftListContext, useCraftList } from "../account/useCraftList.ts";
import { COPY } from "../copy.ts";
import type { SyncSummary } from "../store/messages.ts";
import { DeleteAccountCard } from "./DeleteAccountCard.tsx";
import { PersonaView } from "./PersonaView.tsx";
import { RecoveryBundleCard } from "./RecoveryBundleCard.tsx";
import { RegistrationFlow } from "./RegistrationFlow.tsx";
import { EMPTY_DRAFT, RegistrationForm } from "./RegistrationForm.tsx";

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

function isPersonaKind(value: string): value is PersonaKind {
  return value === "masked" || value === "named";
}

interface VisorChoiceProps {
  kind: PersonaKind;
  onChange: (kind: PersonaKind) => void;
}

/** Which of the member's two coats of arms is on the screen (REQ-033). */
function VisorChoice({ kind, onChange }: VisorChoiceProps) {
  const copy = COPY.visor;
  return (
    <SegmentedControl
      label={copy.label}
      value={kind}
      onChange={(value) => isPersonaKind(value) && onChange(value)}
    >
      <SegmentedControlItem value="masked" label={copy.down} />
      <SegmentedControlItem value="named" label={copy.up} />
    </SegmentedControl>
  );
}

type Actions = Pick<
  ReturnType<typeof useAccount>,
  "edit" | "setAvailability" | "raiseVisor"
>;

interface PersonasProps {
  account: Account;
  actions: Actions;
  syncLine: ReactNode;
}

/** Both coats of arms, one at a time; a change to one never touches the other (REQ-070). */
function Personas({ account, actions, syncLine }: PersonasProps) {
  const [kind, setKind] = useState<PersonaKind>("masked");
  const { profile, availability } = account[kind];
  const choice = <VisorChoice kind={kind} onChange={setKind} />;
  if (profile === null) {
    return (
      <VStack gap={4}>
        {choice}
        <Heading level={2}>{COPY.visor.raiseHeading}</Heading>
        <Text>{COPY.visor.raiseIntro}</Text>
        <RegistrationForm
          kind="named"
          initial={EMPTY_DRAFT}
          submitLabel={COPY.visor.save}
          onSubmit={(input) => actions.raiseVisor(input)}
        />
        {syncLine}
      </VStack>
    );
  }
  return (
    <PersonaView
      // A fresh view per persona, so an open editor never carries over to the other.
      key={kind}
      kind={kind}
      profile={profile}
      availability={availability}
      onEdit={(wanted) => actions.edit(kind, wanted)}
      onAvailability={(change) => actions.setAvailability(kind, change)}
      before={choice}
      after={syncLine}
    />
  );
}

/** Every picker and label below reads the craft list the device holds after its last sync. */
export function ProfileScreen() {
  const service = accountService();
  const crafts = useCraftList(service);
  const { reload } = crafts;
  // A replaced bundle the Keep was out of reach to delete goes at the next sync.
  const afterSync = useCallback(async () => {
    await reload();
    await recoveryBundles().retryRetired();
  }, [reload]);
  const account = useAccount(service, afterSync);
  return (
    <CraftListContext value={crafts.list}>
      <Profile {...account} />
    </CraftListContext>
  );
}

function Profile(props: ReturnType<typeof useAccount>) {
  const copy = COPY.profile;
  const { state, sync, save, restore, syncNow, ...actions } = props;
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
  const { profile } = state.account.masked;
  if (profile !== null) {
    return (
      <VStack gap={6}>
        <Personas
          account={state.account}
          actions={actions}
          syncLine={syncLine}
        />
        <RecoveryBundleCard alias={profile.alias} />
        <DeleteAccountCard />
      </VStack>
    );
  }
  return (
    <VStack gap={4}>
      <Heading level={2}>{copy.unfinishedHeading}</Heading>
      <Text>{copy.unfinishedIntro}</Text>
      <RegistrationForm
        kind="masked"
        initial={EMPTY_DRAFT}
        submitLabel={copy.save}
        onSubmit={(input) => save(input, null)}
      />
      {syncLine}
    </VStack>
  );
}
