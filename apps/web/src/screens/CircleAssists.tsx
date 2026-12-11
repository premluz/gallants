import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import type { Hex } from "@gallants/protocol";
import { useState } from "react";
import { assistService } from "../account/service.ts";
import { circleCode } from "../circles/circleEvents.ts";
import { can } from "../circles/circlePermissions.ts";
import { NotAChapterError } from "../dispatch/assistService.ts";
import { DISPATCH_COPY } from "../dispatch/dispatchCopy.ts";
import type { AssistView, CircleView } from "../store/circleMessages.ts";

const copy = DISPATCH_COPY.assist;

type Act = (work: () => Promise<unknown>) => Promise<void>;
interface AssistsProps {
  view: CircleView;
  me: Hex;
  act: Act;
}

/** The code a Fellowship's Steward needs, and how many Fellowships lend a roster. */
function ChapterSide({ view }: { view: CircleView }) {
  return (
    <VStack gap={2}>
      <Heading level={3}>{copy.chapterHeading}</Heading>
      <Text type="supporting">{copy.chapterText}</Text>
      <TextArea
        label={copy.chapterCode}
        value={circleCode("chapter", view.foundingKey)}
        isReadOnly
      />
      <Text>{copy.lent(view.lent.length)}</Text>
    </VStack>
  );
}

interface StandingProps {
  assists: readonly AssistView[];
  me: Hex;
  onEnd: (assist: AssistView) => void;
}

function Standing({ assists, me, onEnd }: StandingProps) {
  if (assists.length === 0) return <Text type="supporting">{copy.none}</Text>;
  return (
    <List hasDividers aria-label={copy.list}>
      {assists.map((assist) => (
        <ListItem
          key={assist.event}
          label={circleCode("chapter", assist.chapter)}
          description={assist.by === me ? copy.byYou : copy.byAnother}
          endContent={
            assist.by === me && (
              <Button
                label={copy.end}
                size="sm"
                variant="secondary"
                onClick={() => onEnd(assist)}
              />
            )
          }
        />
      ))}
    </List>
  );
}

/** A Steward agrees to assist a Chapter by its Circle code, and ends what they agreed. */
function FellowshipSide({ view, me, act }: AssistsProps) {
  const [code, setCode] = useState("");
  const [isBad, setIsBad] = useState(false);
  const agree = () =>
    act(async () => {
      try {
        await assistService().agree(view.scope, code);
      } catch (error) {
        if (!(error instanceof NotAChapterError)) throw error;
        setIsBad(true);
        return;
      }
      setIsBad(false);
      setCode("");
    });
  return (
    <VStack gap={3}>
      <Heading level={3}>{copy.heading}</Heading>
      <Text type="supporting">{copy.intro}</Text>
      <Standing
        assists={view.assists}
        me={me}
        onEnd={(assist) =>
          void act(() => assistService().end(view.scope, assist))
        }
      />
      {isBad && <Banner status="error" title={copy.bad} />}
      <TextInput label={copy.code} value={code} onChange={setCode} />
      <HStack hAlign="end">
        <Button label={copy.agree} onClick={() => void agree()} />
      </HStack>
    </VStack>
  );
}

/** ADR-023, decision 15, on a Circle's page: either side of an agreement to assist. */
export function CircleAssists({ view, me, act }: AssistsProps) {
  if (view.kind === "fellowship" && can(view, me, "manage_members")) {
    return <FellowshipSide view={view} me={me} act={act} />;
  }
  const leads =
    can(view, me, "manage_members") || can(view, me, "dispatch_calls");
  return view.kind === "chapter" && leads ? <ChapterSide view={view} /> : null;
}
