import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { useState } from "react";
import { rosterService } from "../account/service.ts";
import { CIRCLE_COPY } from "../circles/circleCopy.ts";

const copy = CIRCLE_COPY.leave;

interface LeaveCircleProps {
  scope: string;
  act: (work: () => Promise<unknown>) => Promise<void>;
  onLeft: () => void;
}

/** Leaving empties the member's card first (ADR-023, decision 1), so it is asked twice. */
export function LeaveCircle({ scope, act, onLeft }: LeaveCircleProps) {
  const [isAsking, setIsAsking] = useState(false);
  const leave = async () => {
    await act(() => rosterService().leave(scope));
    setIsAsking(false);
    onLeft();
  };
  return (
    <HStack hAlign="end">
      <Button label={copy.open} onClick={() => setIsAsking(true)} />
      <AlertDialog
        isOpen={isAsking}
        onOpenChange={setIsAsking}
        title={copy.title}
        description={copy.text}
        actionLabel={copy.action}
        onAction={leave}
      />
    </HStack>
  );
}
