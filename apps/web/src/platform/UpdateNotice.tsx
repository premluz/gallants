import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { useEffect, useMemo, useState } from "react";
import { COPY } from "../copy.ts";
import { browserUpdate } from "./appUpdate.ts";

/** "An update is ready": shown while a new version waits for the member's word. */
export function UpdateNotice() {
  const update = useMemo(() => browserUpdate(), []);
  const [isReady, setReady] = useState(false);
  useEffect(() => update?.watch(() => setReady(true)), [update]);
  if (update === null || !isReady) return null;
  return (
    <Banner
      status="info"
      title={COPY.update.ready}
      description={COPY.update.detail}
      endContent={
        <Button
          label={COPY.update.now}
          variant="secondary"
          onClick={() => update.apply()}
        />
      }
    />
  );
}
