// A Marshal's filter by distance on the dispatch scenario's own ranking (REQ-086).
// Everyone here is invented.
import { BAND, type Candidate } from "@gallants/protocol";
import { expect, test } from "vitest";
import { BUNDLED_CRAFT_LIST } from "../account/craftList.ts";
import { candidatesOf, regulatedIn } from "./candidates.ts";
import { chapter, NOW } from "./testing/chapterCall.ts";
import { ANY_DISTANCE, bandOf, withinBand } from "./withinBand.ts";

test("the filter keeps the ranked order and only those no further than asked", async () => {
  const { marshal, call } = await chapter(["Alda", "Dara", "Edda"]);
  const view = await marshal.view();
  const held = view.calls.find((c) => c.entity === call);
  if (held === undefined) throw new Error("the Marshal holds no Call");
  const regulated = regulatedIn(BUNDLED_CRAFT_LIST);
  const { candidates } = candidatesOf(view, held, regulated, NOW, []);
  expect(candidates.length).toBeGreaterThanOrEqual(3);
  // The scenario's members all live in the Call's area; put each in another band.
  const bands = [BAND.further, BAND.sameCell, BAND.neighbor];
  const spread: Candidate[] = candidates
    .slice(0, bands.length)
    .map((candidate, index) => ({
      ...candidate,
      band: bands[index] ?? BAND.further,
    }));
  const names = (list: readonly Candidate[]) =>
    list.map((candidate) => candidate.entry.persona);
  const [far, same, next] = names(spread);

  expect(names(withinBand(spread, ANY_DISTANCE))).toEqual([far, same, next]);
  expect(names(withinBand(spread, BAND.neighbor))).toEqual([same, next]);
  expect(names(withinBand(spread, BAND.sameCell))).toEqual([same]);
});

test("a choice that is no band changes nothing", () => {
  expect(bandOf("1")).toBe(BAND.neighbor);
  expect(bandOf("3")).toBeNull();
  expect(bandOf(null)).toBeNull();
});
