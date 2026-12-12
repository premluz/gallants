// Moderation: the queue for holders of `handle_flags`, sanctions as their member, a
// Warden or a Steward reads them, removals, and the flags this device raised (ADR-028,
// decisions 1 to 6). All of it reads offline from what this device holds; each step
// is kept and shows as pending until the Keep accepts it (decision 15; PRIN-002).
import { Banner } from "@astryxdesign/core/Banner";
import { Heading } from "@astryxdesign/core/Heading";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { moderationService } from "../account/consoleServices.ts";
import { useDeviceView } from "../account/useDeviceView.ts";
import { MODERATION_COPY } from "../moderation/moderationCopy.ts";
import type {
  ModerationRights,
  ModerationView,
} from "../store/moderationMessages.ts";
import type { Act } from "./ChronicleParts.tsx";
import { FlagGroupCard } from "./FlagGroupCard.tsx";
import { ModerationRecords } from "./ModerationRecords.tsx";
import { SanctionCard } from "./SanctionCard.tsx";

const copy = MODERATION_COPY;
const loadView = () => moderationService().view();

function rightsIn(view: ModerationView, scope: string): ModerationRights {
  const rights = view.scopes.find((s) => s.scope === scope);
  if (rights === undefined) throw new Error(`no persona of yours in ${scope}`);
  return rights;
}

function Queue({ view, act }: { view: ModerationView; act: Act }) {
  if (!view.scopes.some((s) => s.flagsGrant !== null)) return null;
  return (
    <VStack gap={2}>
      <Heading level={3}>{copy.queue.heading}</Heading>
      {view.queue.length === 0 && (
        <Text type="supporting">{copy.queue.empty}</Text>
      )}
      {view.queue.map((group) => (
        <FlagGroupCard
          key={`${group.scope}:${group.target}`}
          group={group}
          rights={rightsIn(view, group.scope)}
          act={act}
        />
      ))}
    </VStack>
  );
}

function Sanctions({ view, act }: { view: ModerationView; act: Act }) {
  if (view.sanctions.length === 0) return null;
  return (
    <VStack gap={2}>
      <Heading level={3}>{copy.sanction.heading}</Heading>
      {view.sanctions.map((sanction) => (
        <SanctionCard
          key={sanction.id}
          sanction={sanction}
          rights={rightsIn(view, sanction.scope)}
          act={act}
        />
      ))}
    </VStack>
  );
}

export function ModerationScreen() {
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
      {state.status === "ready" && (
        <VStack gap={4}>
          <Queue view={state.view} act={run} />
          <Sanctions view={state.view} act={run} />
          <ModerationRecords view={state.view} />
        </VStack>
      )}
    </VStack>
  );
}
