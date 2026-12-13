import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { Hex } from "@gallants/protocol";
import { useState } from "react";
import { dispatchService } from "../account/service.ts";
import { nameOf } from "../circles/roster.ts";
import { withLent } from "../dispatch/candidates.ts";
import { DISPATCH_COPY } from "../dispatch/dispatchCopy.ts";
import { isFull, type Shown, shownAs } from "../dispatch/dispatchRules.ts";
import type {
  CallView,
  CircleView,
  SummonsView,
} from "../store/circleMessages.ts";
import { personaLabel } from "./CircleMembers.tsx";
import { SummonsNotes } from "./SummonsNotes.tsx";

const copy = DISPATCH_COPY.summonses;
/** A Marshal may end a Summons in any of these, before its Deed (decision 11). */
const WITHDRAWABLE: readonly Shown[] = [
  "sent",
  "expired",
  "accepted",
  "confirmed",
];

interface SummonsesProps {
  view: CircleView;
  call: CallView;
  me: Hex;
  now: number;
  run: (work: () => Promise<unknown>) => void;
}

function lineOf(summons: SummonsView, shown: Shown): string {
  const parts: string[] = [copy.states[shown]];
  if (shown === "sent") {
    parts.push(copy.replyBy(new Date(summons.replyBy).toLocaleTimeString()));
  }
  if (summons.contact !== null) parts.push(copy.contact(summons.contact));
  if (summons.doneNote !== null) parts.push(copy.doneNote(summons.doneNote));
  if (summons.deed !== null) parts.push(copy.deed);
  if (summons.isWaiting) parts.push(copy.waiting);
  return parts.join(" · ");
}

interface StepsProps extends SummonsesProps {
  summons: SummonsView;
  name: string;
  onOpen: () => void;
}

/** What a Marshal may do by hand; the summoning device does two of them by itself. */
function Steps({ view, call, now, run, summons, name, onOpen }: StepsProps) {
  const { scope } = view;
  const { entity } = summons;
  const shown = shownAs(summons, call, now);
  const dispatch = dispatchService();
  return (
    <HStack gap={2} wrap="wrap" hAlign="end">
      <Button
        label={copy.open(name)}
        size="sm"
        variant="ghost"
        onClick={onOpen}
      />
      {shown === "accepted" && call.isOpen && !isFull(call) && (
        <Button
          label={copy.confirm(name)}
          size="sm"
          onClick={() => run(() => dispatch.confirm(scope, entity))}
        />
      )}
      {shown === "done" && summons.deed === null && (
        <Button
          label={copy.recordDeed(name)}
          size="sm"
          onClick={() => run(() => dispatch.recordDeed(scope, entity))}
        />
      )}
      {WITHDRAWABLE.includes(shown) && (
        <Button
          label={copy.withdraw(name)}
          size="sm"
          variant="destructive"
          onClick={() => run(() => dispatch.withdraw(scope, entity))}
        />
      )}
    </HStack>
  );
}

/** A member of an assisting Fellowship is named from the roster it lends. */
function nameFor(view: CircleView, persona: Hex, me: Hex): string {
  const entry = withLent(view).roster.find((e) => e.persona === persona);
  const name = entry === undefined ? null : nameOf(entry);
  return name ?? personaLabel(persona, me);
}

/** Every Summons of one Call with its state, and the notes of the one opened. */
export function DispatchSummonses(props: SummonsesProps) {
  const { view, call, me, now, run } = props;
  const [open, setOpen] = useState<Hex | null>(null);
  const sent = view.summonses.filter((summons) => summons.call === call.entity);
  const thread = sent.find((summons) => summons.entity === open);
  const sendTo = (to: SummonsView) => (text: string) =>
    run(() => dispatchService().note(view.scope, to.entity, text));
  return (
    <VStack gap={3}>
      <Heading level={3}>{copy.heading}</Heading>
      <Text type="supporting">{copy.automatic}</Text>
      {sent.length === 0 ? (
        <Text type="supporting">{copy.none}</Text>
      ) : (
        <List hasDividers aria-label={copy.list}>
          {sent.map((summons) => (
            <ListItem
              key={summons.entity}
              label={nameFor(view, summons.subject, me)}
              description={lineOf(summons, shownAs(summons, call, now))}
              endContent={
                <Steps
                  {...props}
                  summons={summons}
                  name={nameFor(view, summons.subject, me)}
                  onOpen={() => setOpen(summons.entity)}
                />
              }
            />
          ))}
        </List>
      )}
      {thread !== undefined && (
        <SummonsNotes summons={thread} me={me} onSend={sendTo(thread)} />
      )}
    </VStack>
  );
}
