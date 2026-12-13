import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import type { Band } from "@gallants/protocol";
import { DISPATCH_COPY } from "../dispatch/dispatchCopy.ts";
import { bandOf, FARTHEST } from "../dispatch/withinBand.ts";

const copy = DISPATCH_COPY.candidates;
const OPTIONS = FARTHEST.map((band) => ({
  value: String(band),
  label: copy.farthestOptions[band],
}));

interface DistanceFilterProps {
  value: Band;
  /** How many ranked candidates the filter leaves out, so none vanish unsaid. */
  beyond: number;
  onChange: (farthest: Band) => void;
}

/** How far from the Call's area a Marshal looks; it reads the device's own roster. */
export function DistanceFilter(props: DistanceFilterProps) {
  const { value, beyond, onChange } = props;
  const choose = (chosen: string | null) => {
    const band = bandOf(chosen);
    if (band !== null) onChange(band);
  };
  return (
    <>
      <Selector
        label={copy.farthest}
        options={OPTIONS}
        value={String(value)}
        onChange={choose}
      />
      {beyond > 0 && <Text type="supporting">{copy.beyond(beyond)}</Text>}
    </>
  );
}
