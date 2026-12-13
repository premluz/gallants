import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { List, ListItem } from "@astryxdesign/core/List";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type {
  Band,
  Candidate,
  Excluded,
  Hex,
  Relaxable,
  RosterEntry,
} from "@gallants/protocol";
import { useContext, useState } from "react";
import { CraftListContext } from "../account/useCraftList.ts";
import { nameOf } from "../circles/roster.ts";
import {
  candidatesOf,
  fellowshipsOf,
  regulatedIn,
  withLent,
} from "../dispatch/candidates.ts";
import { DISPATCH_COPY } from "../dispatch/dispatchCopy.ts";
import { unfilledPlaces } from "../dispatch/dispatchRules.ts";
import { ANY_DISTANCE, withinBand } from "../dispatch/withinBand.ts";
import type { CallView, CircleView } from "../store/circleMessages.ts";
import { personaLabel } from "./CircleMembers.tsx";
import { DistanceFilter } from "./DistanceFilter.tsx";
import { type Summoned, SummonFirst } from "./SummonFirst.tsx";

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
  onSummon: Summon;
  /** Each is sent its own Summons, one after the other, in one step. */
  onSummonSeveral: (who: readonly Summoned[]) => void;
}

/** `fellowship` is the assisting Fellowship's scope for a member lent by one. */
type Summon = (gallant: Hex, fellowship: string | null) => void;

interface RankedProps {
  candidates: readonly Candidate[];
  me: Hex;
  from: ReadonlyMap<Hex, string>;
  onSummon: Summon;
}

function Ranked({ candidates, me, from, onSummon }: RankedProps) {
  const described = (candidate: Candidate) =>
    from.has(candidate.entry.persona)
      ? `${explained(candidate)} · ${copy.fromFellowship}`
      : explained(candidate);
  const summon = ({ persona }: RosterEntry) =>
    onSummon(persona, from.get(persona) ?? null);
  if (candidates.length === 0) {
    return <Text type="supporting">{copy.none}</Text>;
  }
  return (
    <List hasDividers aria-label={copy.list}>
      {candidates.slice(0, SHOWN).map((candidate) => (
        <ListItem
          key={candidate.entry.persona}
          label={memberName(candidate.entry, me)}
          description={described(candidate)}
          endContent={
            <Button
              label={copy.summon(memberName(candidate.entry, me))}
              size="sm"
              onClick={() => summon(candidate.entry)}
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

interface LentProps {
  isSensitive: boolean;
  value: boolean;
  onChange: (isOn: boolean) => void;
}

/** Whether the rosters lent by assisting Fellowships join the match (decision 15). */
function Lent({ isSensitive, value, onChange }: LentProps) {
  if (isSensitive) return <Text type="supporting">{copy.lentSensitive}</Text>;
  return <Switch label={copy.lent} value={value} onChange={onChange} />;
}

interface RelaxProps {
  relax: readonly Relaxable[];
  onChange: (relax: readonly Relaxable[]) => void;
}

/** The filters a Marshal may lift to see who else there is (REQ-086). */
function Relax({ relax, onChange }: RelaxProps) {
  const toggle = (filter: Relaxable, isOn: boolean) =>
    onChange(isOn ? [...relax, filter] : relax.filter((f) => f !== filter));
  return (
    <>
      {RELAXABLE.map((filter) => (
        <Switch
          key={filter}
          label={copy.relax[filter]}
          value={relax.includes(filter)}
          onChange={(isOn) => toggle(filter, isOn)}
        />
      ))}
    </>
  );
}

/** The ranked candidates for one Call, from the roster this device holds. */
export function DispatchCandidates(props: CandidatesProps) {
  const { view, call, me, now, onSummon, onSummonSeveral } = props;
  const crafts = useContext(CraftListContext);
  const [relax, setRelax] = useState<readonly Relaxable[]>([]);
  const [hasLent, setHasLent] = useState(false);
  const [farthest, setFarthest] = useState<Band>(ANY_DISTANCE);
  const isSensitive = call.fields.sensitive === "yes";
  const matched = hasLent && !isSensitive ? withLent(view) : view;
  const match = candidatesOf(matched, call, regulatedIn(crafts), now, relax);
  const near = withinBand(match.candidates, farthest);
  const from = fellowshipsOf(view);
  const places = Math.min(unfilledPlaces(view, call, now), SHOWN);
  return (
    <VStack gap={3}>
      <Heading level={3}>{copy.heading}</Heading>
      <Relax relax={relax} onChange={setRelax} />
      {view.lent.length > 0 && (
        <Lent isSensitive={isSensitive} value={hasLent} onChange={setHasLent} />
      )}
      <DistanceFilter
        value={farthest}
        beyond={match.candidates.length - near.length}
        onChange={setFarthest}
      />
      <SummonFirst
        first={near.slice(0, places)}
        from={from}
        onSummonSeveral={onSummonSeveral}
      />
      <Ranked candidates={near} me={me} from={from} onSummon={onSummon} />
      <LeftOut excluded={match.excluded} me={me} />
    </VStack>
  );
}
