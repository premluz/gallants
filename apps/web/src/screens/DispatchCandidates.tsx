import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { List, ListItem } from "@astryxdesign/core/List";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type {
  Candidate,
  Excluded,
  Hex,
  Relaxable,
  RosterEntry,
} from "@gallants/protocol";
import { useContext, useState } from "react";
import { CraftListContext } from "../account/useCraftList.ts";
import { nameOf } from "../circles/roster.ts";
import { candidatesOf, regulatedIn } from "../dispatch/candidates.ts";
import { DISPATCH_COPY } from "../dispatch/dispatchCopy.ts";
import type { CallView, CircleView } from "../store/circleMessages.ts";
import { personaLabel } from "./CircleMembers.tsx";

const copy = DISPATCH_COPY.candidates;
const RELAXABLE: readonly Relaxable[] = ["out_of_reach", "unavailable"];
/** A Chapter of thousands is ranked whole; the page draws the head of each list. */
const SHOWN = 20;

/** Name or alias from the card; never a precise place (REQ-087). */
export function memberName(entry: RosterEntry, me: Hex): string {
  return nameOf(entry) ?? personaLabel(entry.persona, me);
}

/** Why they matched and how the score is composed (REQ-086). */
function explained({ score, band, parts }: Candidate): string {
  const composed = parts
    .filter((part) => part.points !== 0)
    .map((part) => `${copy.signals[part.signal]} ${part.points}`);
  return [copy.score(score), copy.bands[band], ...composed].join(" · ");
}

const reasonsOf = ({ reasons }: Excluded) =>
  reasons.map((reason) => copy.reasons[reason]).join(", ");

interface CandidatesProps {
  view: CircleView;
  call: CallView;
  me: Hex;
  now: number;
  onSummon: (gallant: Hex) => void;
}

interface RankedProps {
  candidates: readonly Candidate[];
  me: Hex;
  onSummon: (gallant: Hex) => void;
}

function Ranked({ candidates, me, onSummon }: RankedProps) {
  if (candidates.length === 0) {
    return <Text type="supporting">{copy.none}</Text>;
  }
  return (
    <List hasDividers aria-label={copy.list}>
      {candidates.slice(0, SHOWN).map((candidate) => (
        <ListItem
          key={candidate.entry.persona}
          label={memberName(candidate.entry, me)}
          description={explained(candidate)}
          endContent={
            <Button
              label={copy.summon(memberName(candidate.entry, me))}
              size="sm"
              onClick={() => onSummon(candidate.entry.persona)}
            />
          }
        />
      ))}
    </List>
  );
}

/** Who was filtered out and why, so a Marshal sees what a relaxed filter adds. */
function LeftOut({ excluded, me }: { excluded: readonly Excluded[]; me: Hex }) {
  return (
    <>
      <Text type="supporting">{copy.excluded(excluded.length)}</Text>
      {excluded.length > 0 && (
        <List hasDividers aria-label={copy.excludedList}>
          {excluded.slice(0, SHOWN).map((left) => (
            <ListItem
              key={left.entry.persona}
              label={memberName(left.entry, me)}
              description={reasonsOf(left)}
            />
          ))}
        </List>
      )}
    </>
  );
}

/** The ranked candidates for one Call, from the roster this device holds. */
export function DispatchCandidates(props: CandidatesProps) {
  const { view, call, me, now, onSummon } = props;
  const crafts = useContext(CraftListContext);
  const [relax, setRelax] = useState<readonly Relaxable[]>([]);
  const match = candidatesOf(view, call, regulatedIn(crafts), now, relax);
  const toggle = (filter: Relaxable, isOn: boolean) =>
    setRelax(isOn ? [...relax, filter] : relax.filter((f) => f !== filter));
  return (
    <VStack gap={3}>
      <Heading level={3}>{copy.heading}</Heading>
      {RELAXABLE.map((filter) => (
        <Switch
          key={filter}
          label={copy.relax[filter]}
          value={relax.includes(filter)}
          onChange={(isOn) => toggle(filter, isOn)}
        />
      ))}
      <Ranked candidates={match.candidates} me={me} onSummon={onSummon} />
      <LeftOut excluded={match.excluded} me={me} />
    </VStack>
  );
}
