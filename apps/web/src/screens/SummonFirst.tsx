import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { Candidate, Hex } from "@gallants/protocol";
import { DISPATCH_COPY } from "../dispatch/dispatchCopy.ts";

const copy = DISPATCH_COPY.candidates;

/** `fellowship` is the assisting Fellowship's scope for a member lent by one. */
export type Summoned = { gallant: Hex; fellowship: string | null };

interface SummonFirstProps {
  /** The best candidates, as many as the Call has places nobody is summoned for. */
  first: readonly Candidate[];
  from: ReadonlyMap<Hex, string>;
  onSummonSeveral: (who: readonly Summoned[]) => void;
}

/** One tap for a Call that needs several Gallants; one Summons needs no such button. */
export function SummonFirst({
  first,
  from,
  onSummonSeveral,
}: SummonFirstProps) {
  if (first.length < 2) return null;
  const who = first.map(({ entry }) => ({
    gallant: entry.persona,
    fellowship: from.get(entry.persona) ?? null,
  }));
  return (
    <VStack gap={1}>
      <HStack>
        <Button
          label={copy.summonFirst(first.length)}
          onClick={() => onSummonSeveral(who)}
        />
      </HStack>
      <Text type="supporting">{copy.summonFirstHint}</Text>
    </VStack>
  );
}
